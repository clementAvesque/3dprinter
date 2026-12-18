'use strict';
// Atelier du gérant (src/boutique.js, section « atelier du gérant ») : il dépose ses propres STL, les fait
// découper par la même file qu'un devis de client, et les publie dans la galerie du site.
//
// Ce que ces tests tiennent, et qui se déferait en silence autrement :
//  - un objet du gérant n'a ni commande ni compte client, et il doit quand même apparaître dans
//    /api/client/galerie — c'est tout l'enjeu du client « maison » ;
//  - la tâche horaire efface les devis de plus de 30 jours sans commande, et publications.devis_id est en
//    ON DELETE CASCADE : sans l'exclusion des devis maison, la vitrine du site se viderait toute seule ;
//  - OrcaSlicer n'est pas installé sur la machine de développement (voir le commit 77a4b7a). Un serveur
//    sans découpe doit le DIRE au lieu de laisser un devis dormir en « attente » : c'est le second serveur
//    de ce fichier, celui qui n'a aucune commande Orca.
//
// La découpe est faite par le faux Orca (test/faux-orca.js), comme partout ailleurs dans ces tests :
// aucune vraie découpe n'est vérifiée ici.
//   npm test

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { genererPki } = require('../scripts/pki');
const { charger } = require('../src/config');
const { demarrer } = require('../src/index');
const S = require('../src/securite');

const JOUR = 864e5;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-test-'));
let srv, base, totp;                 // serveur avec le faux Orca
let srvMuet, baseMuet, totpMuet;     // serveur SANS commande Orca (découpe impossible)

// ------------------------------------------------------------------ outils

class Appelant {
  constructor(adresse, prefixe) { this.adresse = adresse; this.prefixe = prefixe; this.cookie = ''; this.csrf = ''; }
  async req(methode, chemin, corps, entetes = {}) {
    const h = { ...entetes };
    if (this.cookie) h.cookie = this.cookie;
    if (this.csrf) h['x-csrf-token'] = this.csrf;
    if (corps !== undefined && !(corps instanceof FormData)) h['content-type'] = 'application/json';
    const res = await fetch(this.adresse + this.prefixe + chemin, { method: methode, headers: h,
      body: corps === undefined ? undefined : corps instanceof FormData ? corps : JSON.stringify(corps) });
    for (const c of res.headers.getSetCookie()) this.cookie = c.split(';')[0];
    const type = res.headers.get('content-type') || '';
    return { statut: res.status, json: type.includes('json') ? await res.json() : null, res };
  }
}

// pavé binaire de x * y * z mm (12 triangles)
function pave(x, y, z) {
  const s = [[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0], [0, 0, z], [x, 0, z], [x, y, z], [0, y, z]];
  const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  const buf = Buffer.alloc(84 + faces.length * 50);
  buf.writeUInt32LE(faces.length, 80);
  faces.forEach((f, i) => f.forEach((v, k) => s[v].forEach((x2, d) => buf.writeFloatLE(x2, 84 + i * 50 + 12 + k * 12 + d * 4))));
  return buf;
}

function envoiStl(nom, octets) {
  const fd = new FormData();
  fd.append('fichier', new Blob([octets]), nom);
  return fd;
}

// un serveur complet, avec ou sans OrcaSlicer
async function demarrerServeur(nom, avecOrca) {
  const sous = path.join(dir, nom);
  genererPki({ fichiersServeur: { ca: path.join(sous, 'ca.pem'), cert: path.join(sous, 'c.pem'), cle: path.join(sous, 'k.pem') },
    dossierAgent: path.join(sous, 'agent'), agentId: `atelier-${nom}`, bits: 2048 });
  const fichier = path.join(sous, 'config.json');
  fs.writeFileSync(fichier, JSON.stringify({
    api: { port: 0, cookieSecure: false },
    agent: { port: 0, hote: '127.0.0.1', id: `atelier-${nom}` },
    pki: { ca: path.join(sous, 'ca.pem'), cert: path.join(sous, 'c.pem'), cle: path.join(sous, 'k.pem') },
    donnees: path.join(sous, 'data'),
    boutique: { urlSite: 'https://printable-3d.fr', courriel: { mode: 'memoire' } },
    siteClient: '',
    // faux Orca : même interface que le vrai (test/faux-orca.js). Sans commande, la file est inerte,
    // exactement comme sur la machine du gérant où OrcaSlicer n'est pas installé.
    orca: avecOrca ? { commande: [process.execPath, path.join(__dirname, 'faux-orca.js')], intervalleMs: 100 } : {},
  }));
  const s = await demarrer(charger(fichier));
  const secret = S.nouveauSecretTotp();
  s.db.prepare('INSERT INTO utilisateurs (email, nom, role, hash, totp_secret, cree) VALUES (?, ?, ?, ?, ?, ?)')
    .run('patron@test.local', 'Patron', 'admin', await S.hacher('mot-de-passe-de-test!'), secret, Date.now());
  return { s, adresse: `http://127.0.0.1:${s.serveurApi.address().port}`, secret };
}

async function connecter(adresse, secret) {
  const a = new Appelant(adresse, '/api/v1');
  const r1 = await a.req('POST', '/auth/login', { email: 'patron@test.local', motdepasse: 'mot-de-passe-de-test!' });
  a.csrf = r1.json.csrf;
  const r2 = await a.req('POST', '/auth/2fa', { code: S.codeTotp(secret, Math.floor(Date.now() / 30000)) });
  a.csrf = r2.json.csrf;
  return a;
}

// attend la fin de la découpe d'un objet de l'atelier
async function objetDecoupe(admin, id) {
  for (let i = 0; i < 300; i++) {
    const o = (await admin.req('GET', `/boutique/atelier/objets/${id}`)).json;
    if (!['attente', 'decoupe'].includes(o.statut)) return o;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`objet ${id} jamais découpé`);
}

let patron, patronMuet;
let fichierId, objetId, projetId;

before(async () => {
  const avec = await demarrerServeur('orca', true);
  srv = avec.s; base = avec.adresse; totp = avec.secret;
  const sans = await demarrerServeur('muet', false);
  srvMuet = sans.s; baseMuet = sans.adresse; totpMuet = sans.secret;
  patron = await connecter(base, totp);
  patronMuet = await connecter(baseMuet, totpMuet);
});

after(async () => {
  await srv.arreter();
  await srvMuet.arreter();
  fs.rmSync(dir, { recursive: true, force: true });
});

// ------------------------------------------------------------------ l'atelier n'est pas ouvert à tous

test('atelier : fermé aux visiteurs et aux clients, c\'est une page d\'administration', async () => {
  const inconnu = new Appelant(base, '/api/v1');
  for (const chemin of ['/boutique/atelier/etat', '/boutique/atelier/fichiers', '/boutique/atelier/objets']) {
    assert.equal((await inconnu.req('GET', chemin)).statut, 401, chemin);
  }
  // et rien de tout ça n'existe du côté client du site
  assert.equal((await new Appelant(base, '/api/client').req('GET', '/atelier/objets')).statut, 404);
});

// ------------------------------------------------------------------ dépôt et aperçu

test('atelier : un STL déposé se relit, se regarde en 3D, et le 3MF est refusé franchement', async () => {
  const etat = await patron.req('GET', '/boutique/atelier/etat');
  assert.equal(etat.statut, 200, JSON.stringify(etat.json));
  assert.equal(etat.json.pseudo, 'L\'atelier', 'les objets du gérant sont signés du pseudo de l\'atelier');
  assert.equal(etat.json.publication_possible, true);
  assert.equal(etat.json.decoupe.possible, true, 'le faux Orca est configuré sur ce serveur');
  assert.ok(etat.json.imprimantes.length, 'au moins une machine proposée');
  // ni marque ni modèle ne sortent de l'API, pas même pour l'atelier du gérant
  assert.ok(!JSON.stringify(etat.json).toLowerCase().match(/kobra|anycubic/), JSON.stringify(etat.json.imprimantes));

  const depot = await patron.req('POST', '/boutique/atelier/fichiers', envoiStl('lampe de bureau.stl', pave(40, 30, 60)));
  assert.equal(depot.statut, 201, JSON.stringify(depot.json));
  assert.equal(depot.json.nom, 'lampe de bureau.stl');
  assert.deepEqual(depot.json.dims_mm, [40, 30, 60]);
  fichierId = depot.json.id;

  // 3MF : src/troismf.js en écrit pour Orca, le serveur n'en lit pas le maillage. Dit plutôt que subi.
  const troisMf = await patron.req('POST', '/boutique/atelier/fichiers', envoiStl('lampe.3mf', pave(10, 10, 10)));
  assert.equal(troisMf.statut, 400);
  assert.equal(troisMf.json.erreur, 'stl_attendu');

  const liste = await patron.req('GET', '/boutique/atelier/fichiers');
  assert.deepEqual(liste.json.map((f) => f.id), [fichierId]);
  assert.equal(liste.json[0].objets, 0, 'pas encore utilisé par un objet');

  // le STL lui-même : c'est ce que l'aperçu 3D de la page va chercher (apercu-stl.js)
  const stl = await patron.req('GET', `/boutique/atelier/fichiers/${fichierId}/stl`);
  assert.equal(stl.statut, 200);
  assert.equal(stl.res.headers.get('content-type'), 'model/stl');
  assert.equal((await stl.res.arrayBuffer()).byteLength, pave(40, 30, 60).length, 'le STL revient tel qu\'il est parti');

  // un STL de l'atelier n'expire pas : c'est la vitrine, pas un devis en attente
  const f = srv.db.prepare('SELECT cree_le, expire_le FROM fichiers_stl WHERE uuid = ?').get(fichierId);
  assert.ok(f.expire_le - f.cree_le > 365 * JOUR, `expiration à ${Math.round((f.expire_le - f.cree_le) / JOUR)} jours`);
});

// ------------------------------------------------------------------ découpe

test('atelier : publier avant la découpe est refusé, puis la file d\'Orca donne poids, durée et prix', async () => {
  const objet = await patron.req('POST', '/boutique/atelier/objets', {
    imprimante_id: (await patron.req('GET', '/boutique/atelier/etat')).json.imprimantes[0].id,
    remplissage_pct: 15,
    pieces: [{ fichier_id: fichierId, quantite: 2 }],
  });
  assert.equal(objet.statut, 201, JSON.stringify(objet.json));
  objetId = objet.json.id;
  assert.equal(objet.json.statut, 'attente');
  assert.equal(objet.json.publication, null);
  assert.deepEqual(objet.json.pieces.map((p) => p.quantite), [2]);

  // les chiffres de la fiche publique viennent du gcode : sans découpe, il n'y a rien à montrer
  const tot = await patron.req('POST', `/boutique/atelier/objets/${objetId}/publier`, { titre: 'Trop tôt' });
  assert.equal(tot.statut, 409);
  assert.equal(tot.json.erreur, 'pas_decoupe');

  const fini = await objetDecoupe(patron, objetId);
  assert.equal(fini.statut, 'pret', JSON.stringify(fini.erreur));
  assert.ok(fini.poids_g > 0, `poids ${fini.poids_g}`);
  assert.ok(fini.duree_s > 0, `durée ${fini.duree_s}`);
  assert.ok(fini.nb_couches > 0, `couches ${fini.nb_couches}`);
  assert.ok(fini.prix_matiere_cts > 0, `prix matière ${fini.prix_matiere_cts}`);

  // aperçu 3D du gcode, au même format que celui d'une commande (apercu3d.js du panneau)
  const meta = await patron.req('GET', `/boutique/atelier/objets/${objetId}/toolpath`);
  assert.equal(meta.statut, 200);
  assert.ok(meta.json.segments > 0, 'trajets de l\'aperçu absents');
  assert.equal((await patron.req('GET', `/boutique/atelier/objets/${objetId}/toolpath-bin`)).statut, 200);

  // le fichier est désormais tenu par un objet : il ne s'efface plus tout seul
  assert.equal((await patron.req('GET', '/boutique/atelier/fichiers')).json[0].objets, 1);
  const refus = await patron.req('DELETE', `/boutique/atelier/fichiers/${fichierId}`);
  assert.equal(refus.statut, 409);
  assert.equal(refus.json.erreur, 'fichier_utilise');
});

// ------------------------------------------------------------------ publication dans la galerie

test('atelier : publié, l\'objet est dans la galerie publique avec ses vrais chiffres, sans commande ni client', async () => {
  const pub = await patron.req('POST', `/boutique/atelier/objets/${objetId}/publier`,
    { titre: 'Lampe de bureau « Agate »', partage_stl: true });
  assert.equal(pub.statut, 201, JSON.stringify(pub.json));
  assert.equal(pub.json.publication.visible, true);
  projetId = pub.json.publication.id;
  assert.match(pub.json.publication.adresse_publique, new RegExp(`^https://printable-3d\\.fr/galerie/${projetId}$`));

  // la galerie du site, telle qu'un visiteur sans compte la reçoit
  const visiteur = new Appelant(base, '/api/client');
  const galerie = await visiteur.req('GET', '/galerie');
  const projet = galerie.json.find((p) => p.id === projetId);
  assert.ok(projet, `objet absent de la galerie : ${JSON.stringify(galerie.json.map((p) => p.titre))}`);
  assert.equal(projet.titre, 'Lampe de bureau « Agate »');
  assert.equal(projet.auteur, 'L\'atelier', 'un projet de la galerie est toujours signé : celui-ci l\'est par l\'atelier');
  assert.equal(projet.ajustable, true, 'STL partagés : les visiteurs peuvent l\'ouvrir dans leur atelier');
  const objet = (await patron.req('GET', `/boutique/atelier/objets/${objetId}`)).json;
  assert.equal(projet.poids_g, objet.poids_g, 'le poids de la fiche est celui du gcode');
  assert.equal(projet.duree_s, objet.duree_s);
  assert.equal(projet.prix_matiere_cts, objet.prix_matiere_cts);
  assert.deepEqual(projet.pieces.map((p) => p.dims_mm), [[40, 30, 60]]);

  // la page du projet et son aperçu 3D, servis comme ceux d'un projet de client
  assert.equal((await visiteur.req('GET', `/galerie/${projetId}`)).json.titre, 'Lampe de bureau « Agate »');
  assert.equal((await visiteur.req('GET', `/galerie/${projetId}/trajets`)).statut, 200);
  assert.equal((await visiteur.req('GET', `/galerie/${projetId}/pieces/1`)).statut, 200, 'STL ouvrable dans l\'atelier');

  // c'est bien la même source que /galerie et /galerie/<id> rendues par le serveur (src/api.js, servirGalerie)
  assert.ok(srv.app.locals.boutique.projetsPublies().some((p) => p.id === projetId));
  assert.equal(srv.app.locals.boutique.projetPublie(projetId).auteur, 'L\'atelier');

  // aucune commande, aucun paiement : c'est tout l'intérêt du client « maison »
  assert.equal(srv.db.prepare('SELECT count(*) n FROM commandes').get().n, 0);
  const auteur = srv.db.prepare(`SELECT c.maison, c.email FROM publications pu JOIN clients c ON c.id = pu.client_id
    WHERE pu.uuid = ?`).get(projetId);
  assert.equal(auteur.maison, 1);
  assert.equal(auteur.email, 'maison@local');
});

// ------------------------------------------------------------------ envoi sur l'imprimante

// Le gcode part dans « perso/ » sur la machine, le dossier qui n'est ni « a_faire/ » (les plaques des
// commandes) ni « imprimees/ ». Le hub est celui du vrai serveur, sans agent connecté : le premier essai
// éprouve donc pour de bon ce qui arrive quand le Raspberry est éteint. Ensuite seulement on lui met un
// faux agent, parce qu'un agent qui répond, c'est tout le protocole mTLS qu'il faudrait monter ici.
test('atelier : le gcode part dans « perso/ » sur l\'imprimante, et sans agent le serveur le dit', async () => {
  const chemin = `/boutique/atelier/objets/${objetId}/envoyer`;

  const eteint = await patron.req('POST', chemin);
  assert.equal(eteint.statut, 503);
  assert.equal(eteint.json.erreur, 'agent_hors_ligne');
  assert.equal((await patron.req('GET', `/boutique/atelier/objets/${objetId}`)).json.fichier_machine, null,
    'rien n\'est noté tant que la machine n\'a pas le fichier');

  // faux agent : il accepte le fichier et garde ce qu'il a reçu
  const vrai = { commande: srv.hub.commande.bind(srv.hub), machine: srv.hub.machine.bind(srv.hub) };
  const appels = [];
  let recu = null;
  let fichiers = [];
  srv.hub.lien = {};
  srv.hub.machine = (id) => ({ id, enLigne: true, fichiers });
  srv.hub.envoyerFichier = async (c, p) => { recu = fs.readFileSync(p); };
  srv.hub.rafraichirFichiers = async () => ({ ok: true });
  srv.hub.commande = async (machine, action, params, opts = {}) => {
    appels.push({ machine, action, params });
    if (opts.envoi) await opts.envoi({});
    return srv.hub.refus ? { ok: false, erreur: 'refusee', detail: 'plus de place' } : { ok: true, resultat: null };
  };

  const envoi = await patron.req('POST', chemin);
  assert.equal(envoi.statut, 200);
  assert.equal(envoi.json.fichier_machine, 'perso/Lampe-de-bureau-Agate.gcode',
    'nommé d\'après le titre publié, sans accent ni espace : c\'est un nom de fichier sur la machine');
  assert.equal(appels.length, 1);
  assert.equal(appels[0].action, 'file.upload');
  assert.equal(appels[0].params.fichier, 'perso/Lampe-de-bureau-Agate.gcode');
  assert.equal(appels[0].machine, srv.db.prepare('SELECT imprimante_id i FROM devis WHERE uuid = ?').get(objetId).i);

  // ce que l'agent a reçu est bien le gcode décompressé, et son empreinte est celle annoncée
  const sur = srv.db.prepare('SELECT gcode_chemin g FROM devis WHERE uuid = ?').get(objetId).g;
  const attendu = zlib.gunzipSync(fs.readFileSync(path.join(srv.config.donnees, sur)));
  assert.deepEqual(recu, attendu, 'le gcode arrive tel quel, décompressé');
  assert.equal(appels[0].params.taille, attendu.length);
  assert.equal(appels[0].params.sha256, crypto.createHash('sha256').update(attendu).digest('hex'));

  // deuxième envoi : le fichier d'avant est sur la machine, on ne l'écrase pas (l'aperçu montrerait l'ancien)
  fichiers = [{ nom: 'perso/Lampe-de-bureau-Agate.gcode' }];
  assert.equal((await patron.req('POST', chemin)).json.fichier_machine, 'perso/Lampe-de-bureau-Agate-2.gcode');

  // l'agent refuse (carte pleine, machine occupée) : dit tel quel, et rien n'est noté de travers
  srv.hub.refus = true;
  const refuse = await patron.req('POST', chemin);
  assert.equal(refuse.statut, 502);
  assert.equal(refuse.json.erreur, 'refusee');
  assert.equal((await patron.req('GET', `/boutique/atelier/objets/${objetId}`)).json.fichier_machine,
    'perso/Lampe-de-bureau-Agate-2.gcode', 'le dernier envoi réussi reste celui qu\'on affiche');

  // pas découpé : rien à envoyer. Statut « erreur » et non « attente », que la file d'Orca reprendrait.
  srv.db.prepare('UPDATE devis SET statut = \'erreur\' WHERE uuid = ?').run(objetId);
  assert.equal((await patron.req('POST', chemin)).json.erreur, 'pas_decoupe');
  srv.db.prepare('UPDATE devis SET statut = \'pret\' WHERE uuid = ?').run(objetId);

  srv.hub.refus = false;
  srv.hub.commande = vrai.commande;
  srv.hub.machine = vrai.machine;
  srv.hub.lien = null;
});

test('atelier : le gcode se télécharge tel quel, et seulement pour un administrateur', async () => {
  const chemin = `/boutique/atelier/objets/${objetId}/gcode`;
  assert.equal((await new Appelant(base, '/api/v1').req('GET', chemin)).statut, 401);

  const r = await patron.req('GET', chemin);
  assert.equal(r.statut, 200);
  const sur = srv.db.prepare('SELECT gcode_chemin g FROM devis WHERE uuid = ?').get(objetId).g;
  assert.deepEqual(Buffer.from(await r.res.arrayBuffer()),
    zlib.gunzipSync(fs.readFileSync(path.join(srv.config.donnees, sur))));
  assert.match(r.res.headers.get('content-disposition'), /attachment; filename="atelier-[A-Z0-9-]+\.gcode"/);
});

// ------------------------------------------------------------------ plateau posé à la main

// Poser les pièces soi-même, c'est écrire devis_places, et devis_places coupe le rangement d'Orca
// (--arrange 0, voir src/orca.js et orca-noyau.js). Un exemplaire sans place se poserait alors à
// l'origine, dans les autres : d'où le compte exact exigé, et le test qui le tient.
test('atelier : un plateau posé à la main est gardé tel quel pour la découpe', async () => {
  const f = (await patron.req('GET', '/boutique/atelier/fichiers')).json[0].id;
  const imp = (await patron.req('GET', '/boutique/atelier/etat')).json.imprimantes[0].id;
  const corps = (places) => ({ imprimante_id: imp, remplissage_pct: 15,
    pieces: [{ fichier_id: f, quantite: 2, places }] });

  // une place par exemplaire, ni plus ni moins
  assert.equal((await patron.req('POST', '/boutique/atelier/objets', corps([{ x: 50, y: 50, rot: {} }])))
    .json.erreur, 'places_invalides', 'deux exemplaires, une seule place');
  assert.equal((await patron.req('POST', '/boutique/atelier/objets', corps('ailleurs'))).json.erreur, 'places_invalides');
  assert.equal((await patron.req('POST', '/boutique/atelier/objets',
    corps([{ x: 50, y: 50, rot: {} }, { x: 9999, y: 50, rot: {} }]))).json.erreur, 'places_invalides');
  assert.equal((await patron.req('POST', '/boutique/atelier/objets',
    corps([{ x: 50, y: 50, rot: {} }, { x: 80, y: 50, rot: { z: 900 } }]))).json.erreur, 'places_invalides');
  assert.equal((await patron.req('POST', '/boutique/atelier/objets',
    corps([{ x: 50, y: 50, rot: {}, hauteur: 3 }, { x: 80, y: 50, rot: {} }]))).json.erreur, 'champ_inconnu');
  assert.equal(srv.db.prepare('SELECT count(*) n FROM devis_places').get().n, 0, 'rien n\'est posé quand c\'est refusé');

  const r = await patron.req('POST', '/boutique/atelier/objets',
    corps([{ x: 60, y: 70, rot: { z: 45 } }, { x: 140, y: 70, rot: { x: 90, y: 0, z: 0 } }]));
  assert.equal(r.statut, 201);
  assert.equal(r.json.plateau_a_la_main, true);

  const places = srv.db.prepare(`SELECT pl.* FROM devis_places pl JOIN devis d ON d.id = pl.devis_id
    WHERE d.uuid = ? ORDER BY pl.exemplaire`).all(r.json.id);
  assert.equal(places.length, 2);
  assert.deepEqual(places.map((p) => [p.exemplaire, p.pos_x_mm, p.pos_y_mm, p.rotation_deg, p.bascule_x_deg, p.bascule_y_deg]),
    [[1, 60, 70, 45, 0, 0], [2, 140, 70, 0, 90, 0]], 'rot.z est la rotation à plat, rot.x et rot.y les bascules');

  // et la découpe aboutit quand même : c'est le même chemin qu'un devis de client avec agencement imposé
  const fini = await objetDecoupe(patron, r.json.id);
  assert.equal(fini.statut, 'pret', fini.erreur || '');
  assert.ok(fini.poids_g > 0);
  assert.equal(fini.plateau_a_la_main, true);

  await patron.req('DELETE', `/boutique/atelier/objets/${r.json.id}`);
  assert.equal(srv.db.prepare('SELECT count(*) n FROM devis_places').get().n, 0,
    'les places partent avec le devis (ON DELETE CASCADE)');
});

// sans places, rien ne change : Orca range le plateau comme il l'a toujours fait pour un devis de client
test('atelier : sans plateau posé, aucune place n\'est écrite et Orca range', async () => {
  const f = (await patron.req('GET', '/boutique/atelier/fichiers')).json[0].id;
  const imp = (await patron.req('GET', '/boutique/atelier/etat')).json.imprimantes[0].id;
  const r = await patron.req('POST', '/boutique/atelier/objets',
    { imprimante_id: imp, remplissage_pct: 15, pieces: [{ fichier_id: f, quantite: 2 }] });
  assert.equal(r.statut, 201);
  assert.equal(r.json.plateau_a_la_main, false);
  assert.equal(srv.db.prepare('SELECT count(*) n FROM devis_places').get().n, 0);

  const fini = await objetDecoupe(patron, r.json.id);
  assert.equal(fini.statut, 'pret', fini.erreur || '');
  await patron.req('DELETE', `/boutique/atelier/objets/${r.json.id}`);
});

// ------------------------------------------------------------------ le compte maison

// Le client « maison » n'est pas un client : il n'a pas de mot de passe utilisable, il ne doit pas
// apparaître dans la liste des clients du panneau, et personne ne doit pouvoir s'y connecter. C'est un
// support pour que les objets du gérant aient un propriétaire, pas un compte.
test('atelier : le compte maison n\'est pas un client et ne se connecte pas', async () => {
  const m = srv.db.prepare('SELECT * FROM clients WHERE maison = 1').get();
  assert.ok(m, 'le client maison existe une fois l\'atelier utilisé');
  assert.equal(m.hash, 'aucun-mot-de-passe', 'aucun argon2 : rien ne peut vérifier contre ça');

  // la liste des clients du panneau l'écarte (WHERE cl.maison = 0) : ce n'est pas une clientèle
  const clients = (await patron.req('GET', '/boutique/clients')).json;
  assert.ok(!clients.some((c) => c.id === m.id), JSON.stringify(clients.map((c) => c.email)));

  // et la porte du site lui est fermée, quel que soit le mot de passe essayé
  const essai = await new Appelant(base, '/api/v1').req('POST', '/client/connexion',
    { email: m.email, mot_de_passe: 'aucun-mot-de-passe' });
  assert.ok(!essai.ok, `connexion refusée, reçu ${essai.statut}`);
});

// ------------------------------------------------------------------ la purge horaire

// Le piège que ce test garde : la tâche horaire efface les devis de plus de 30 jours qui n'ont jamais été
// commandés, et publications.devis_id est en ON DELETE CASCADE. Or un objet du gérant n'a JAMAIS de
// commande. Sans l'exclusion des clients maison, la vitrine du site se viderait toute seule au bout d'un
// mois, gcode, chiffres et photos compris — sans rien dans les journaux pour le dire.
test('atelier : la purge horaire n\'emporte pas la vitrine du site', async () => {
  const etat = (await patron.req('GET', '/boutique/atelier/etat')).json;
  const f = (await patron.req('POST', '/boutique/atelier/fichiers', envoiStl('vitrine.stl', pave(30, 20, 15)))).json;
  const o = (await patron.req('POST', '/boutique/atelier/objets', { imprimante_id: etat.imprimantes[0].id,
    remplissage_pct: 15, pieces: [{ fichier_id: f.id }] })).json;
  await objetDecoupe(patron, o.id);
  await patron.req('POST', `/boutique/atelier/objets/${o.id}/publier`, { titre: 'Vitrine' });

  // un devis de client du même âge, lui, doit bien partir : sinon le test passerait même purge cassée
  const tiers = srv.db.prepare(`INSERT INTO clients (email, hash, nom, cree_le) VALUES ('vieux@test.local', 'x', 'Vieux', ?)`)
    .run(Date.now()).lastInsertRowid;
  const vieux = srv.db.prepare(`INSERT INTO devis (client_id, imprimante_id, remplissage_pct, couches_surface,
    proprete_mm, statut, cree_le) SELECT ?, id, 15, 4, 0.2, 'pret', ? FROM imprimantes LIMIT 1`)
    .run(tiers, Date.now()).lastInsertRowid;

  const bilan = await srv.app.locals.boutique.tacheHoraire(Date.now() + 400 * JOUR);
  assert.ok(bilan.devis_supprimes >= 1, 'la purge a bien tourné');
  assert.equal(srv.db.prepare('SELECT count(*) n FROM devis WHERE id = ?').get(vieux).n, 0, 'le devis du client est parti');

  // l'objet de l'atelier, lui, est toujours là, et toujours dans la galerie publique
  const d = srv.db.prepare('SELECT * FROM devis WHERE uuid = ?').get(o.id);
  assert.ok(d, 'le devis maison a survécu à la purge');
  assert.equal(srv.db.prepare('SELECT count(*) n FROM publications WHERE devis_id = ? AND retiree_le IS NULL').get(d.id).n, 1);
  const galerie = await new Appelant(base, '/api/client').req('GET', '/galerie');
  assert.ok(galerie.json.some((p) => p.titre === 'Vitrine'), 'toujours dans la vitrine');

  await patron.req('DELETE', `/boutique/atelier/objets/${o.id}`);
});

// ------------------------------------------------------------------ retirer, supprimer

// Deux gestes à ne pas confondre : retirer de la galerie (le projet quitte la vitrine, rien n'est effacé,
// on peut le remettre) et supprimer l'objet (le devis et son gcode s'en vont). Dans les deux cas le STL
// déposé reste : c'est le fichier du gérant, il l'a mis là, ce n'est pas au panneau de le jeter.
test('atelier : retirer de la galerie ne détruit rien, supprimer l\'objet garde les fichiers déposés', async () => {
  const etat = (await patron.req('GET', '/boutique/atelier/etat')).json;
  const f = (await patron.req('POST', '/boutique/atelier/fichiers', envoiStl('garde.stl', pave(25, 25, 25)))).json;
  const o = (await patron.req('POST', '/boutique/atelier/objets', { imprimante_id: etat.imprimantes[0].id,
    remplissage_pct: 15, pieces: [{ fichier_id: f.id }] })).json;
  await objetDecoupe(patron, o.id);
  await patron.req('POST', `/boutique/atelier/objets/${o.id}/publier`, { titre: 'À retirer' });
  const d = srv.db.prepare('SELECT * FROM devis WHERE uuid = ?').get(o.id);
  const pu = srv.db.prepare('SELECT * FROM publications WHERE devis_id = ?').get(d.id);

  // retrait : la publication reste en base, seulement datée, et la galerie ne la montre plus
  assert.equal((await patron.req('POST', `/boutique/publications/${pu.uuid}/retrait`, { retire: true })).statut, 200);
  assert.ok(srv.db.prepare('SELECT retiree_le FROM publications WHERE id = ?').get(pu.id).retiree_le);
  let galerie = await new Appelant(base, '/api/client').req('GET', '/galerie');
  assert.ok(!galerie.json.some((p) => p.titre === 'À retirer'), 'retiré de la vitrine');

  // et on peut l'y remettre : rien n'a été détruit
  await patron.req('POST', `/boutique/publications/${pu.uuid}/retrait`, { retire: false });
  galerie = await new Appelant(base, '/api/client').req('GET', '/galerie');
  assert.ok(galerie.json.some((p) => p.titre === 'À retirer'), 'remis dans la vitrine');

  // suppression de l'objet : le devis et son gcode partent, le STL déposé reste
  const gcode = path.join(srv.config.donnees, d.gcode_chemin);
  assert.ok(fs.existsSync(gcode));
  assert.equal((await patron.req('DELETE', `/boutique/atelier/objets/${o.id}`)).statut, 200);
  assert.equal(srv.db.prepare('SELECT count(*) n FROM devis WHERE id = ?').get(d.id).n, 0);
  assert.equal(fs.existsSync(gcode), false, 'le gcode est effacé avec le devis');
  const restants = (await patron.req('GET', '/boutique/atelier/fichiers')).json;
  assert.ok(restants.some((x) => x.id === f.id), 'le STL déposé est toujours là');
});

// ------------------------------------------------------------------ serveur sans OrcaSlicer

test('atelier : sans OrcaSlicer, le serveur le dit au lieu de laisser un devis dormir en « attente »', async () => {
  // C'est l'état de la machine de développement : OrcaSlicer n'y est pas installé (commit 77a4b7a).
  const etat = await patronMuet.req('GET', '/boutique/atelier/etat');
  assert.equal(etat.statut, 200, JSON.stringify(etat.json));
  assert.equal(etat.json.decoupe.possible, false);
  assert.match(etat.json.decoupe.reglage, /ORCA_CMD/, 'le réglage à poser doit être nommé');

  // le dépôt, lui, marche toujours : on peut préparer ses fichiers sans découpeuse
  const depot = await patronMuet.req('POST', '/boutique/atelier/fichiers', envoiStl('cube.stl', pave(20, 20, 20)));
  assert.equal(depot.statut, 201, JSON.stringify(depot.json));

  const objet = await patronMuet.req('POST', '/boutique/atelier/objets', {
    imprimante_id: etat.json.imprimantes[0].id, remplissage_pct: 15,
    pieces: [{ fichier_id: depot.json.id, quantite: 1 }],
  });
  assert.equal(objet.statut, 409, JSON.stringify(objet.json));
  assert.equal(objet.json.erreur, 'orca_absent');
  assert.match(objet.json.detail, /ORCA_CMD/);
  assert.equal(srvMuet.db.prepare('SELECT count(*) n FROM devis').get().n, 0,
    'aucun devis ne doit être créé pour attendre une découpe impossible');
});

// ------------------------------------------------------------------ garde-fous de la création d'objet

test('atelier : réglages et pièces bornés comme ceux d\'un devis de client', async () => {
  const etat = (await patron.req('GET', '/boutique/atelier/etat')).json;
  const imp = etat.imprimantes[0].id;
  const grand = await patron.req('POST', '/boutique/atelier/fichiers', envoiStl('grand.stl', pave(40, 40, 40)));
  const f = grand.json.id;
  const essai = (corps) => patron.req('POST', '/boutique/atelier/objets', corps);

  assert.equal((await essai({ imprimante_id: 'inconnue', remplissage_pct: 15, pieces: [{ fichier_id: f }] })).json.erreur, 'imprimante_inconnue');
  assert.equal((await essai({ imprimante_id: imp, remplissage_pct: 200, pieces: [{ fichier_id: f }] })).json.erreur, 'reglages_invalides');
  assert.equal((await essai({ imprimante_id: imp, remplissage_pct: 15, pieces: [] })).json.erreur, 'pieces_invalides');
  assert.equal((await essai({ imprimante_id: imp, remplissage_pct: 15, pieces: [{ fichier_id: f, quantite: 99 }] })).json.erreur, 'quantite_invalide');
  // la place sur le plateau est rangée par Orca : l'atelier ne l'impose pas, et le champ n'existe donc pas
  assert.equal((await essai({ imprimante_id: imp, remplissage_pct: 15, pieces: [{ fichier_id: f, pos_mm: [10, 10] }] })).json.erreur, 'champ_inconnu');
  // multiplicateur de taille : le plateau est revérifié avec, comme pour un client
  assert.equal((await essai({ imprimante_id: imp, remplissage_pct: 15, pieces: [{ fichier_id: f, echelle: 20 }] })).json.erreur, 'piece_trop_grande');
  // un fichier d'un client n'est pas un fichier de l'atelier
  const autre = srv.db.prepare(`INSERT INTO clients (email, hash, nom, cree_le) VALUES ('tiers@test.local', 'x', 'Tiers', ?)`)
    .run(Date.now()).lastInsertRowid;
  const vole = srv.db.prepare(`INSERT INTO fichiers_stl (client_id, nom_origine, chemin, taille_octets, sha256, triangles,
    dim_x_mm, dim_y_mm, dim_z_mm, cree_le, expire_le) VALUES (?, 'tiers.stl', 'stl/x.gz', 1, 'x', 12, 10, 10, 10, ?, ?)`)
    .run(autre, Date.now(), Date.now() + 1e9).lastInsertRowid;
  const uuidVole = srv.db.prepare('SELECT uuid FROM fichiers_stl WHERE id = ?').get(vole).uuid;
  assert.equal((await essai({ imprimante_id: imp, remplissage_pct: 15, pieces: [{ fichier_id: uuidVole }] })).json.erreur, 'fichier_inconnu');
});
