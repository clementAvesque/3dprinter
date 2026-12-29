'use strict';
// Adresses du site : ce que le serveur répond vraiment pour chaque forme d'URL.
//
// Ces règles existent pour le référencement, et elles sont invisibles à l'usage : un visiteur qui tape
// l'adresse exacte ne verra jamais la différence. Sans test, elles se déferaient à la première
// réorganisation du routeur — en silence, et on ne le saurait qu'en lisant la Search Console des
// semaines plus tard. La liste PAGES de src/api.js doit suivre web_printer_user/front/src/router.js :
// une route ajoutée là-bas et oubliée ici répondrait 404.
//   npm test

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { genererPki } = require('../scripts/pki');
const { charger } = require('../src/config');
const { demarrer } = require('../src/index');

const SITE = path.join(__dirname, '..', '..', 'web_printer_user', 'front', 'dist');
// le site compilé n'est pas toujours là (dépôt frais, serveur seul) : sans lui, rien à vérifier
const compile = fs.existsSync(path.join(SITE, 'index.html'));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-test-'));
let srv, port;

// fetch() de Node refuse en silence qu'on choisisse l'en-tête Host, or c'est précisément ce qui décide
// de la redirection vers l'adresse de référence : requête brute.
const demander = (chemin, hote = 'printable-3d.fr') => new Promise((ok, non) => {
  const r = http.request({ host: '127.0.0.1', port, path: chemin, method: 'GET', headers: { Host: hote } },
    (rep) => {
      let corps = '';
      rep.setEncoding('utf8');
      rep.on('data', (m) => { corps += m; });
      rep.on('end', () => ok({ code: rep.statusCode, entetes: rep.headers, corps }));
    });
  r.on('error', non);
  r.end();
});

// entités HTML rendues à leur caractère : un titre de projet écrit par un client peut contenir « < »
// ou « & », que le rendu échappe ; ce qui compte ici est le texte tel qu'il se lit. « &amp; » en
// dernier, sinon « &amp;lt; » se décoderait en deux fois.
const enClair = (t) => t.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"')
  .replaceAll('&#39;', "'").replaceAll('&amp;', '&');

// texte réellement servi, balises enlevées : ce qu'un moteur qui n'exécute pas de JavaScript peut lire
const texteServi = (corps) => enClair(corps.slice(corps.indexOf('<div id="app">'))
  .replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());

before(async () => {
  if (!compile) return;
  genererPki({ fichiersServeur: { ca: path.join(dir, 'ca.pem'), cert: path.join(dir, 'c.pem'), cle: path.join(dir, 'k.pem') },
    dossierAgent: path.join(dir, 'agent'), agentId: 'site-test', bits: 2048 });
  const fichier = path.join(dir, 'config.json');
  fs.writeFileSync(fichier, JSON.stringify({
    api: { port: 0, cookieSecure: false },
    agent: { port: 0, hote: '127.0.0.1', id: 'site-test' },
    pki: { ca: path.join(dir, 'ca.pem'), cert: path.join(dir, 'c.pem'), cle: path.join(dir, 'k.pem') },
    donnees: path.join(dir, 'data'),
    siteClient: SITE,
    boutique: { urlSite: 'https://printable-3d.fr' },
  }));
  srv = await demarrer(charger(fichier));
  port = srv.serveurApi.address().port;
  // projets de la galerie : posés en base ici même (voir poserProjet, plus bas)
  poserProjet({ uuid: PROJET_ID, titre: TITRE, cree_le: JOUR_1 });
  poserProjet({ uuid: RETIRE_ID, titre: 'Projet retiré par son auteur', cree_le: JOUR_1, retiree_le: Date.now() });
});

after(async () => {
  await srv?.arreter();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('site : les pages publiques répondent 200', { skip: !compile && 'site non compilé' }, async () => {
  for (const p of ['/', '/atelier', '/projets-iot', '/cgv', '/mentions-legales', '/confidentialite']) {
    assert.equal((await demander(p)).code, 200, p);
  }
});

test('site : une adresse inventée répond 404, pas 200', { skip: !compile && 'site non compilé' }, async () => {
  // le cœur du correctif : avant, n'importe quelle adresse renvoyait 200 avec la page d'accueil, soit
  // un nombre illimité de doublons de l'accueil pour les moteurs de recherche
  for (const p of ['/page-qui-nexiste-pas', '/impression-3d/en-plus', '/cgv/x/y']) {
    const r = await demander(p);
    assert.equal(r.code, 404, p);
    assert.equal(r.entetes['x-robots-tag'], 'noindex', p);
  }
});

test('site : une page a une seule adresse', { skip: !compile && 'site non compilé' }, async () => {
  const cas = [
    ['/projets-iot/', '/projets-iot'],           // barre oblique finale
    ['/Projets-IoT', '/projets-iot'],            // majuscules
    ['/index.html', '/'],                        // le fichier et la racine, c'est la même page
    ['/CGV/', '/cgv'],
    ['/projets-iot/?x=1', '/projets-iot?x=1'],   // la requête est conservée
    // /impression-3d est devenue l'accueil : l'ancienne adresse y mène, en un seul saut
    ['/impression-3d', '/'],
    ['/Impression-3D/', '/'],
    ['/impression-3d?x=1', '/?x=1'],
  ];
  for (const [demande, attendu] of cas) {
    const r = await demander(demande);
    assert.equal(r.code, 301, demande);
    assert.equal(r.entetes.location, attendu, demande);
  }
});

test('site : les formulaires de compte ne sont pas à indexer', { skip: !compile && 'site non compilé' }, async () => {
  for (const p of ['/connexion', '/inscription']) {
    const r = await demander(p);
    assert.equal(r.code, 200, p);
    assert.equal(r.entetes['x-robots-tag'], 'noindex', p);
  }
  // une page de contenu, elle, n'a surtout pas cet en-tête
  assert.equal((await demander('/projets-iot')).entetes['x-robots-tag'], undefined);
});

test('site : un devis garde son identifiant tel quel', { skip: !compile && 'site non compilé' }, async () => {
  // passer l'adresse en minuscules désignerait un autre devis, ou rien du tout
  const id = 'A1B2c3d4-5678-90ab-cdef-1234567890AB';
  assert.equal((await demander(`/devis/${id}`)).code, 200);
  assert.equal((await demander(`/commande/${id}`)).code, 200);
  const r = await demander(`/devis/${id}/`);
  assert.equal(r.code, 301);
  assert.equal(r.entetes.location, `/devis/${id}`);
});

test('site : www et l\'adresse technique renvoient vers l\'adresse de référence',
  { skip: !compile && 'site non compilé' }, async () => {
    for (const hote of ['www.printable-3d.fr', 'passerelle-printer-server.fly.dev']) {
      const r = await demander('/projets-iot', hote);
      assert.equal(r.code, 301, hote);
      assert.equal(r.entetes.location, 'https://printable-3d.fr/projets-iot', hote);
    }
    // l'adresse de référence elle-même ne boucle pas
    assert.equal((await demander('/projets-iot', 'printable-3d.fr')).code, 200);
  });

test('site : la sonde de l\'hébergeur et l\'API ne sont jamais redirigées',
  { skip: !compile && 'site non compilé' }, async () => {
    // un 301 sur /sante ferait passer la machine pour en panne, quel que soit le nom par lequel Fly l'appelle
    assert.equal((await demander('/sante', 'passerelle-printer-server.fly.dev')).code, 200);
    assert.equal((await demander('/sante', 'machine.internal')).code, 200);
    assert.notEqual((await demander('/api/v1/machines', 'www.printable-3d.fr')).code, 301);
  });

// ------------------------------------------------------------------ pages de contenu et plan du site

// adresses annoncées dans le plan du site, telles que le serveur le produit (il n'y a plus de fichier
// sitemap.xml écrit à la main : la liste vient du routeur, voir front/src/router.js -> planDesPages)
async function adressesDuPlan() {
  const { corps } = await demander('/sitemap.xml');
  return [...corps.matchAll(/<loc>https:\/\/printable-3d\.fr([^<]*)<\/loc>/g)].map((m) => m[1]);
}

const entre = (corps, avant, apres) => {
  const i = corps.indexOf(avant);
  return i === -1 ? null : corps.slice(i + avant.length, corps.indexOf(apres, i + avant.length));
};

test('site : les pages de longue traîne arrivent écrites, chacune sur son sujet',
  { skip: !compile && 'site non compilé' }, async () => {
    // Chaque sujet que l'accueil résume a sa page, qui le traite en entier. Si elles se contentaient de
    // répéter l'accueil, elles se disputeraient la même recherche sans qu'aucune la gagne : ce test
    // vérifie qu'elles existent, qu'elles sont servies écrites, et qu'elles disent chacune autre chose.
    const attendu = [
      ['/impression-3d-en-ligne', ['un prix ferme', 'Que devient ton fichier ?', 'une seule machine',
        '250 × 250 × 260 mm']],
      ['/prix-impression-3d', ['0,20 € par gramme', '50 g', 'franchise en base de TVA', 'supports']],
      ['/figurine-maquette-a-peindre-3d', ['blanc ou noir', 'Apprêter', '1,2 mm à l\'échelle']],
      ['/impression-3d-haute-savoie', ['Annecy', 'par colis uniquement']],
      ['/prototype-petite-serie-3d', ['11 € la version', '1 à 50 par fichier', 'injection']],
      ['/precision-impression-3d', ['ISO 2768-m', '0,4 mm', 'trois à quatre dixièmes', 'patte d\'éléphant']],
      ['/pla-impression-3d', ['55 à 60 °C', 'laiton', 'compostable', 'fatigue']],
      ['/pieces-de-rechange-3d', ['Printables', 'pied à coulisse', 'alimentaire']],
      ['/boitier-sur-mesure-3d', ['1,2 mm', 'insert fileté', 'ouïes de ventilation']],
    ];
    for (const [chemin, morceaux] of attendu) {
      const r = await demander(chemin);
      assert.equal(r.code, 200, chemin);
      assert.equal(r.entetes['x-robots-tag'], undefined, `${chemin} ne doit pas être en noindex`);
      const texte = texteServi(r.corps);
      assert.ok(texte.length > 3000, `${chemin} : ${texte.length} caractères servis, c'est trop peu`);
      for (const m of morceaux) assert.ok(texte.includes(m), `${chemin} : « ${m} » absent du HTML servi`);
    }
  });

test("site : l'accueil mène aux pages de longue traîne, en texte",
  { skip: !compile && 'site non compilé' }, async () => {
    // un lien construit par JavaScript ne relie rien pour un moteur qui ne l'exécute pas
    const { corps } = await demander('/');
    for (const p of ['/impression-3d-en-ligne', '/prix-impression-3d', '/prototype-petite-serie-3d', '/figurine-maquette-a-peindre-3d',
      '/impression-3d-haute-savoie', '/precision-impression-3d',
      '/pla-impression-3d', '/pieces-de-rechange-3d', '/boitier-sur-mesure-3d']) {
      assert.ok(corps.includes(`href="${p}"`), `l'accueil ne mène pas à ${p}`);
    }
  });

test('site : deux pages ne s\'annoncent jamais pareil', { skip: !compile && 'site non compilé' }, async () => {
  // Le défaut que P0-2 a corrigé entre l'accueil et /impression-3d, et qu'éclater l'accueil en cinq
  // pages pourrait réintroduire : deux adresses au même titre ou à la même description se disputent la
  // même recherche, et Google n'en garde qu'une — pas forcément celle qu'on voulait.
  const vus = { titre: new Map(), description: new Map() };
  for (const chemin of await adressesDuPlan()) {
    const { corps } = await demander(chemin);
    const champs = {
      titre: entre(corps, '<title>', '</title>'),
      description: entre(corps, '<meta name="description" content="', '"'),
    };
    for (const [quoi, valeur] of Object.entries(champs)) {
      assert.ok(valeur, `${chemin} : pas de ${quoi}`);
      const deja = vus[quoi].get(valeur);
      assert.equal(deja, undefined, `${chemin} et ${deja} ont le même ${quoi} : « ${valeur} »`);
      vus[quoi].set(valeur, chemin);
    }
  }
  assert.ok(vus.titre.size >= 9, `${vus.titre.size} pages dans le plan du site, c'est moins que prévu`);
});

test('site : tout ce que le plan du site annonce répond 200 et est indexable',
  { skip: !compile && 'site non compilé' }, async () => {
    // Le plan du site vient du routeur, servi par le serveur : ce test est ce qui garantit que les deux
    // ne peuvent plus diverger. Avant, trois listes écrites à la main disaient la même chose à trois
    // endroits, et une page oubliée dans l'une répondait 404 tout en étant réclamée par l'autre.
    const adresses = await adressesDuPlan();
    assert.ok(adresses.includes('/'), "l'accueil n'est pas dans le plan du site");
    for (const chemin of adresses) {
      const r = await demander(chemin);
      assert.equal(r.code, 200, `${chemin} est annoncé dans le plan du site`);
      assert.equal(r.entetes['x-robots-tag'], undefined, `${chemin} est annoncé puis marqué noindex`);
    }
    // et l'inverse : ce qui ne s'indexe pas n'y est pas réclamé
    for (const chemin of ['/connexion', '/inscription', '/compte', '/merci', '/atelier']) {
      assert.ok(!adresses.includes(chemin), `${chemin} n'a rien à faire dans le plan du site`);
    }
  });

test('site : chaque image servie réserve sa place et se décrit',
  { skip: !compile && 'site non compilé' }, async () => {
    // Deux choses qu'une image mal posée coûte, et qu'on ne voit pas en regardant la page :
    //   width et height absents -> le texte saute au moment où l'image arrive. C'est le « décalage de
    //     mise en page » que Google mesure (CLS), et il se paie sur le classement de la page entière ;
    //   alt vide sur une photo -> elle ne dit rien à un lecteur d'écran ni à Google Images, qui est
    //     justement le trafic qu'une photo de pièce va chercher.
    // Un alt vide reste correct pour une image décorative — le logo, dont le nom du site est à côté ;
    // ce qui est exigé ici, c'est qu'une photo, elle, soit décrite.
    for (const chemin of await adressesDuPlan()) {
      const { corps } = await demander(chemin);
      for (const [balise] of corps.matchAll(/<img[^>]*>/g)) {
        assert.match(balise, /\swidth="\d+"/, `${chemin} : image sans largeur -> ${balise}`);
        assert.match(balise, /\sheight="\d+"/, `${chemin} : image sans hauteur -> ${balise}`);
        if (!balise.includes('src="/photos/')) continue;
        assert.match(balise, /\salt="[^"]+"/, `${chemin} : photo sans alternative -> ${balise}`);
        assert.match(balise, /\ssrcset="[^"]+"/, `${chemin} : photo sans srcset -> ${balise}`);
        // chaque fichier annoncé dans srcset existe vraiment, et sous la largeur annoncée :
        // scripts/photos.py nomme chaque fichier d'après sa largeur réelle, parce que c'est ce
        // chiffre-là que le navigateur lit pour choisir lequel télécharger
        for (const [, adresse, vraie, annoncee] of balise.matchAll(/(\/photos\/[^\s"]+-(\d+)\.webp)\s+(\d+)w/g)) {
          assert.equal((await demander(adresse)).code, 200, `${adresse} est annoncée mais pas servie`);
          assert.equal(vraie, annoncee, `${adresse} est annoncée comme ${annoncee}w`);
        }
      }
    }
  });

test('site : robots.txt, sitemap.xml et l\'image de partage sont servis',
  { skip: !compile && 'site non compilé' }, async () => {
    for (const f of ['/robots.txt', '/sitemap.xml', '/og.png']) {
      assert.equal((await demander(f)).code, 200, f);
    }
  });

test('site : les pages publiques arrivent écrites, pas vides', { skip: !compile && 'site non compilé' }, async () => {
  // le cœur du second correctif : avant, le serveur renvoyait partout le même gabarit vide et tout le
  // texte était construit par le navigateur — illisible pour Bing, Qwant et les moteurs de réponse
  const attendu = [
    ['/', ['ISO 2768-m', '0,20 €', 'Questions fréquentes']],
    ['/projets-iot', ['objet connecté', 'boîtier']],
    ['/cgv', ['rétractation']],
    ['/mentions-legales', ['Éditeur du site']],
    ['/confidentialite', ['données']],
  ];
  for (const [chemin, morceaux] of attendu) {
    const texte = texteServi((await demander(chemin)).corps);
    assert.ok(texte.length > 1500, `${chemin} : ${texte.length} caractères servis, c'est trop peu`);
    for (const m of morceaux) assert.ok(texte.includes(m), `${chemin} : « ${m} » absent du HTML servi`);
  }
});

test('site : chaque page porte son propre titre et sa propre adresse de référence',
  { skip: !compile && 'site non compilé' }, async () => {
    // sinon les CGV s'annoncent comme l'accueil, et les deux pages se disputent la même recherche
    for (const [chemin, titre] of [['/', "Printable 3D : service d'impression 3D à la demande"], ['/cgv', 'Conditions générales de vente'],
      ['/projets-iot', 'Création de projets IoT'], ['/confidentialite', 'Confidentialité']]) {
      const { corps } = await demander(chemin);
      assert.match(corps, new RegExp(`<title>${titre} ?[^<]*</title>`), chemin);
      assert.ok(corps.includes(`<link rel="canonical" href="https://printable-3d.fr${chemin}">`), chemin);
    }
  });

test('site : les liens vers les pages de contenu sont dans le HTML servi',
  { skip: !compile && 'site non compilé' }, async () => {
    // un lien construit par JavaScript ne relie rien pour un moteur qui ne l'exécute pas
    const { corps } = await demander('/');
    for (const lien of ['href="/atelier"', 'href="/projets-iot"', 'href="/cgv"', 'href="/mentions-legales"']) {
      assert.ok(corps.includes(lien), `lien ${lien} absent de l'accueil`);
    }
  });

test("site : l'atelier reste une application, pas une page à lire", { skip: !compile && 'site non compilé' }, async () => {
  // il n'est pas préfiguré : son contenu est un plateau 3D, il n'y a rien à écrire d'avance
  assert.equal(texteServi((await demander('/atelier')).corps).length, 0);
});

// ------------------------------------------------------------------ données structurées

// Tous les nœuds déclarés par la page, les @graph dépaquetés : ce qui compte est ce qu'elle déclare,
// pas la façon dont les blocs les regroupent (le graphe commun d'index.html en est un, celui de la page
// aussi). JSON.parse rend les « < » échappés en \u003c par enScript (front/src/donnees-structurees.js) :
// rien à défaire ici.
const jsonLd = (corps) => [...corps.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
  .map((m) => JSON.parse(m[1]))
  .flatMap((d) => d['@graph'] || [d]);

test('site : le prix annoncé aux moteurs est celui de la page', { skip: !compile && 'site non compilé' }, async () => {
  const { corps } = await demander('/');
  const service = jsonLd(corps).find((n) => n['@type'] === 'Service');
  assert.ok(service, 'aucun nœud Service dans les données structurées');
  const prix = service.offers.priceSpecification;
  assert.equal(prix.price, '0.20');            // serveur/src/config.js : prixGrammeCts = 20
  assert.equal(prix.priceCurrency, 'EUR');
  assert.equal(prix.referenceQuantity.unitCode, 'GRM');
  // et la page dit la même chose, en toutes lettres
  assert.ok(texteServi(corps).includes('0,20 € par gramme'), 'le prix affiché a changé sans le balisage');
});

test("site : les questions balisées sont mot pour mot celles qui s'affichent",
  { skip: !compile && 'site non compilé' }, async () => {
    // un balisage qui s'écarte du texte visible est une faute aux yeux de Google : ce test est là pour
    // qu'une réponse modifiée dans la page ne puisse pas laisser l'ancienne dans les données
    const { corps } = await demander('/');
    const faq = jsonLd(corps).find((d) => d['@type'] === 'FAQPage');
    assert.ok(faq, "aucune FAQPage sur l'accueil");
    const affichees = [...corps.matchAll(/<summary[^>]*>([\s\S]*?)<\/summary>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/g)];
    assert.equal(affichees.length, faq.mainEntity.length);
    const lire = (t) => t.replaceAll('&#39;', "'").replaceAll('&amp;', '&').replaceAll('&quot;', '"').trim();
    affichees.forEach(([, q, r], i) => {
      assert.equal(lire(q), faq.mainEntity[i].name);
      assert.equal(lire(r), faq.mainEntity[i].acceptedAnswer.text);
    });
  });

test('site : les questions ne débordent pas sur les autres pages',
  { skip: !compile && 'site non compilé' }, async () => {
    // une FAQPage sur les CGV décrirait une page qui ne pose aucune question
    for (const p of ['/cgv', '/projets-iot', '/mentions-legales']) {
      const trouvee = jsonLd((await demander(p)).corps).find((d) => d['@type'] === 'FAQPage');
      assert.equal(trouvee, undefined, p);
    }
  });

test("site : chaque page écrite dit ce qu'elle est, et le chemin qui y mène",
  { skip: !compile && 'site non compilé' }, async () => {
    // Un guide est un article : il est lu pour lui-même, il est signé et daté. Les CGV sont une page,
    // pas un article. Le fil d'Ariane est ce qui remplace, sous le titre d'un résultat, l'adresse brute
    // par un chemin lisible.
    for (const [chemin, type, titre] of [
      ['/impression-3d-en-ligne', 'Article', 'Impression 3D en ligne : devis immédiat'],
      ['/prix-impression-3d', 'Article', "Prix d'une impression 3D au gramme"],
      ['/projets-iot', 'Article', 'Création de projets IoT'],
      ['/cgv', 'WebPage', 'Conditions générales de vente'],
    ]) {
      const noeuds = jsonLd((await demander(chemin)).corps);
      const page = noeuds.find((d) => d['@type'] === type);
      assert.ok(page, `${chemin} : aucun nœud ${type}`);
      assert.equal(page[type === 'Article' ? 'headline' : 'name'], titre);
      assert.equal(page.url, `https://printable-3d.fr${chemin}`);
      assert.match(page.dateModified, /^\d{4}-\d{2}-\d{2}$/);
      // l'auteur n'est pas redécrit à chaque page : il renvoie à l'éditeur du graphe commun
      if (type === 'Article') assert.equal(page.author['@id'], 'https://printable-3d.fr/#editeur');
      const fil = noeuds.find((d) => d['@type'] === 'BreadcrumbList');
      assert.ok(fil, `${chemin} : aucun fil d'Ariane`);
      assert.deepEqual(fil.itemListElement.map((e) => e.item),
        ['https://printable-3d.fr/', `https://printable-3d.fr${chemin}`]);
      assert.equal(fil.itemListElement[1].name, titre);
    }
    // l'accueil est le début du chemin, pas une étape : il n'a pas de fil, et il n'est pas un article
    const accueil = jsonLd((await demander('/')).corps);
    assert.equal(accueil.find((d) => d['@type'] === 'BreadcrumbList'), undefined);
    assert.equal(accueil.find((d) => d['@type'] === 'Article'), undefined);
  });

// ------------------------------------------------------------------ galerie (rendue à la demande)

// Les deux pages de galerie ne peuvent pas être écrites au build : leur contenu vient de la base. Le
// serveur les rend à la demande, avec le même code que la préfiguration. Un projet publié est donc posé
// ici directement en base — la chaîne complète (dépôt, découpe, commande, validation, publication) est
// testée dans boutique.test.js et demande OrcaSlicer, ce qui n'a rien à voir avec ce qui est vérifié ici.
const PROJET_ID = '7f3a1c20-4b8e-4d16-9a55-0c2e8b41df90';
const RETIRE_ID = 'b1c2d3e4-f5a6-4b7c-8d9e-0f1a2b3c4d5e';
const TITRE = 'Support de vélo « Topaze » <3';   // caractères que le HTML et le JSON doivent supporter
const JOUR_1 = Date.UTC(2026, 10, 18);           // 18 novembre 2026

function poserProjet({ uuid, titre, cree_le, retiree_le = null }) {
  const db = srv.db;
  const maintenant = Date.now();
  const imprimante = db.prepare('SELECT id FROM imprimantes LIMIT 1').get().id;
  let client = db.prepare("SELECT id FROM clients WHERE email = 'galerie@test.local'").get();
  if (!client) {
    client = { id: db.prepare(`INSERT INTO clients (email, hash, nom, pseudo, email_verifie, actif, cree_le)
      VALUES ('galerie@test.local', 'x', 'Nom Prive', 'Clem_3D', 1, 1, ?)`).run(maintenant).lastInsertRowid };
  }
  const fichier = db.prepare(`INSERT INTO fichiers_stl (client_id, nom_origine, chemin, taille_octets, sha256,
    triangles, dim_x_mm, dim_y_mm, dim_z_mm, cree_le, expire_le)
    VALUES (?, 'support-velo.stl', 'stl/essai.gz', 1, 'x', 12, 48.5, 30, 12, ?, ?)`)
    .run(client.id, maintenant, maintenant + 1e9).lastInsertRowid;
  const devis = db.prepare(`INSERT INTO devis (client_id, imprimante_id, remplissage_pct, couches_surface,
    proprete_mm, statut, poids_g, duree_s, prix_matiere_cts, cree_le)
    VALUES (?, ?, 20, 3, 0.2, 'pret', 41.7, 7380, 834, ?)`).run(client.id, imprimante, maintenant).lastInsertRowid;
  db.prepare('INSERT INTO devis_pieces (devis_id, fichier_id, quantite, echelle) VALUES (?, ?, 2, 1)')
    .run(devis, fichier);
  db.prepare(`INSERT INTO publications (uuid, client_id, devis_id, titre, cree_le, retiree_le, partage_stl)
    VALUES (?, ?, ?, ?, ?, ?, 1)`).run(uuid, client.id, devis, titre, cree_le, retiree_le);
}

// le bloc de données que le serveur dépose dans la page, pour que le navigateur reparte du même état
const precharge = (corps) => {
  const m = /<script type="application\/json" id="precharge">([\s\S]*?)<\/script>/.exec(corps);
  return m ? JSON.parse(m[1]) : null;
};

test('galerie : la liste arrive écrite, avec les chiffres réels du projet',
  { skip: !compile && 'site non compilé' }, async () => {
    const r = await demander('/galerie');
    assert.equal(r.code, 200);
    const texte = texteServi(r.corps);
    for (const m of [TITRE, 'Clem_3D', '41,7 g', '2 h 03', '8,34 €', '48,5']) {
      assert.ok(texte.includes(m), `« ${m} » absent du HTML servi pour /galerie`);
    }
    // le lien vers la page du projet doit être dans le HTML, sinon il ne relie rien
    assert.ok(r.corps.includes(`href="/galerie/${PROJET_ID}"`), 'lien vers le projet absent');
    // un projet retiré n'est plus là, ni son titre ni son adresse
    assert.ok(!texte.includes('retiré par son auteur'), 'un projet retiré reste affiché');
    assert.ok(!r.corps.includes(RETIRE_ID), 'un projet retiré garde un lien');
  });

test('galerie : la page d\'un projet porte son titre, sa description et son balisage',
  { skip: !compile && 'site non compilé' }, async () => {
    const r = await demander(`/galerie/${PROJET_ID}`);
    assert.equal(r.code, 200);
    // titre propre au projet : deux pages de galerie qui s'annoncent pareil se disputent la même recherche
    assert.match(r.corps, /<title>Support de v[^<]*imprimé en 3D[^<]*<\/title>/);
    assert.ok(r.corps.includes(`<link rel="canonical" href="https://printable-3d.fr/galerie/${PROJET_ID}">`));
    assert.match(r.corps, /<meta property="og:description" content="[^"]*41,7 g[^"]*"/);
    const oeuvre = jsonLd(r.corps).find((d) => d['@type'] === 'CreativeWork');
    assert.ok(oeuvre, 'aucun CreativeWork sur la page du projet');
    assert.equal(oeuvre.name, TITRE);
    assert.equal(oeuvre.creator.name, 'Clem_3D');
    assert.equal(oeuvre.datePublished, '2026-11-18');
    assert.equal(oeuvre.weight.value, 41.7);
    assert.equal(oeuvre.width.value, 48.5);
    // Les images annoncées sont celles que la page montre : les photos de l'auteur s'il en a déposé,
    // sinon la vue que le serveur dessine d'après son fichier d'impression (src/vue-stl.js). Adresses
    // absolues et dimensions annoncées : la recherche d'images ne retient pas une image sans format.
    assert.equal(oeuvre.image.length, 1);
    assert.equal(oeuvre.image[0].url,
      `https://printable-3d.fr/api/client/galerie/${PROJET_ID}/pieces/1/vue`);
    assert.ok(oeuvre.image[0].width > 0 && oeuvre.image[0].height > 0, 'image sans dimensions');
    const fil = jsonLd(r.corps).find((d) => d['@type'] === 'BreadcrumbList');
    assert.ok(fil, "aucun fil d'Ariane sur la page du projet");
    assert.deepEqual(fil.itemListElement.map((e) => e.name), ['Accueil', 'Galerie', TITRE]);
    assert.equal(fil.itemListElement[2].item, `https://printable-3d.fr/galerie/${PROJET_ID}`);
    // et la page montre bien ce que le balisage annonce
    const texte = texteServi(r.corps);
    for (const m of [TITRE, 'Clem_3D', '41,7', '18 novembre 2026']) assert.ok(texte.includes(m), m);
  });

test('galerie : la liste balisée est celle que la page affiche',
  { skip: !compile && 'site non compilé' }, async () => {
    const { corps } = await demander('/galerie');
    const noeuds = jsonLd(corps);
    const page = noeuds.find((d) => d['@type'] === 'CollectionPage');
    assert.ok(page, 'aucune CollectionPage sur /galerie');
    assert.equal(page.url, 'https://printable-3d.fr/galerie');
    const liste = page.mainEntity;
    assert.equal(liste['@type'], 'ItemList');
    // un projet retiré par son auteur n'y est pas : le balisage ne promet que ce que la page montre
    assert.equal(liste.numberOfItems, 1);
    assert.equal(liste.itemListElement.length, 1);
    assert.equal(liste.itemListElement[0].position, 1);
    assert.equal(liste.itemListElement[0].name, TITRE);
    assert.equal(liste.itemListElement[0].url, `https://printable-3d.fr/galerie/${PROJET_ID}`);
    const fil = noeuds.find((d) => d['@type'] === 'BreadcrumbList');
    assert.ok(fil, "aucun fil d'Ariane sur /galerie");
    assert.deepEqual(fil.itemListElement.map((e) => e.name), ['Accueil', 'Galerie']);
  });

test('galerie : un projet inconnu ou retiré répond 404', { skip: !compile && 'site non compilé' }, async () => {
  // sinon chaque projet supprimé laisse derrière lui une adresse qui répond 200 avec une page vide
  for (const id of [RETIRE_ID, '00000000-0000-4000-8000-000000000000', 'pas-un-identifiant']) {
    const r = await demander(`/galerie/${id}`);
    assert.equal(r.code, 404, id);
    assert.equal(r.entetes['x-robots-tag'], 'noindex', id);
  }
});

test('galerie : ses pages ont chacune une seule adresse', { skip: !compile && 'site non compilé' }, async () => {
  for (const [demande, attendu] of [['/galerie/', '/galerie'], ['/Galerie', '/galerie'],
    [`/galerie/${PROJET_ID}/`, `/galerie/${PROJET_ID}`]]) {
    const r = await demander(demande);
    assert.equal(r.code, 301, demande);
    assert.equal(r.entetes.location, attendu, demande);
  }
});

test('galerie : les projets sont déposés dans la page, le navigateur ne rappelle pas l\'API',
  { skip: !compile && 'site non compilé' }, async () => {
    const liste = precharge((await demander('/galerie')).corps);
    assert.equal(liste.liste.length, 1);
    assert.equal(liste.liste[0].titre, TITRE);
    assert.equal(liste.parId[PROJET_ID].auteur, 'Clem_3D');
    const projet = precharge((await demander(`/galerie/${PROJET_ID}`)).corps);
    assert.equal(projet.parId[PROJET_ID].titre, TITRE);
    // rien de privé ne part avec : ni e-mail, ni nom réel, ni chemin de fichier
    const brut = JSON.stringify(projet);
    for (const fuite of ['galerie@test.local', 'Nom Prive', 'stl/essai']) {
      assert.ok(!brut.includes(fuite), `« ${fuite} » part dans la page`);
    }
  });

test('galerie : un titre qui contient </script> ne casse pas la page',
  { skip: !compile && 'site non compilé' }, async () => {
    // les titres viennent des clients : écrit tel quel dans le bloc de données, « </script> » le
    // fermerait et la suite serait lue comme du HTML
    const piege = '</script><img src=x onerror=alert(1)>';
    srv.db.prepare('UPDATE publications SET titre = ? WHERE uuid = ?').run(piege, PROJET_ID);
    try {
      const { corps } = await demander(`/galerie/${PROJET_ID}`);
      // aucune balise ne peut naître du titre : chacun de ses « < » est échappé, dans le texte de la page
      // comme dans les deux blocs de données, donc ni l'image ni la fermeture du bloc n'existent
      assert.ok(!corps.includes('<img src=x'), 'le titre ouvre une balise dans la page');
      assert.ok(!corps.includes('</script><img'), 'le titre ferme le bloc de données');
      // et relu, il reste exactement ce que son auteur a écrit — échapper n'est pas mutiler
      assert.equal(precharge(corps).parId[PROJET_ID].titre, piege);
      assert.equal(jsonLd(corps).find((d) => d['@type'] === 'CreativeWork').name, piege);
      assert.ok(texteServi(corps).includes(piege), 'le titre doit rester lisible dans la page');
    } finally {
      srv.db.prepare('UPDATE publications SET titre = ? WHERE uuid = ?').run(TITRE, PROJET_ID);
    }
  });

test('galerie : le plan du site suit les projets publiés', { skip: !compile && 'site non compilé' }, async () => {
  // une liste écrite à la main ne peut pas suivre des pages qui apparaissent et disparaissent
  const r = await demander('/sitemap.xml');
  assert.equal(r.code, 200);
  assert.ok(r.corps.includes('<loc>https://printable-3d.fr/cgv</loc>'), 'les pages fixes restent');
  assert.ok(r.corps.includes(`<loc>https://printable-3d.fr/galerie/${PROJET_ID}</loc>`), 'le projet manque');
  assert.ok(r.corps.includes('<loc>https://printable-3d.fr/galerie</loc>'), 'la galerie manque');
  assert.ok(!r.corps.includes(RETIRE_ID), 'un projet retiré reste annoncé');
  assert.match(r.corps, /<loc>[^<]*\/galerie\/[^<]*<\/loc>\s*<lastmod>2026-11-18<\/lastmod>/);
  assert.equal(r.corps.split('<urlset').length, 2, 'le plan doit rester un seul document');
});
