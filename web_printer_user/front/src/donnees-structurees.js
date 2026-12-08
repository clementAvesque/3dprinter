// Données structurées propres à chaque page, en plus du graphe commun écrit une fois pour toutes dans
// index.html (le site, son éditeur, le service et son prix) — celui-là est vrai partout.
//
// Elles sont posées aux deux moments où elles comptent : à la préfiguration au build
// (scripts/prefigurer.js), pour qui ne lit que le HTML servi, et pendant la visite (router.js), pour que
// passer de l'accueil aux CGV n'y laisse pas les questions de l'accueil.
//
// Règle à ne pas perdre de vue : un balisage doit décrire ce que la page montre vraiment. D'où la source
// unique des questions (contenu/questions.js) et un prix repris de serveur/src/config.js (prixGrammeCts).
import { QUESTIONS } from './contenu/questions.js';
import { useGalerie } from './stores/galerie.js';
import { jour, plusGrande } from './contenu/formats.js';

const SITE = 'https://printable-3d.fr';

// L'éditeur n'est pas redécrit ici : il est déjà dans le graphe commun d'index.html, et ce renvoi à
// son identifiant suffit pour dire « c'est lui qui signe ».
const EDITEUR = { '@id': `${SITE}/#editeur` };

// Fil d'Ariane : le chemin qui mène à la page. Google s'en sert pour remplacer, sous le titre d'un
// résultat, l'adresse brute par « printable-3d.fr › Galerie › le projet ». L'accueil n'en a pas : il
// est le début du chemin, pas une étape.
const fil = (chemin, etapes) => ({
  '@type': 'BreadcrumbList',
  '@id': `${SITE}${chemin}#fil`,
  itemListElement: etapes.map(([nom, vers], i) => ({ '@type': 'ListItem', position: i + 1, name: nom, item: SITE + vers })),
});

// Images d'un projet : les photos de l'auteur, et à défaut la vue dessinée par le serveur d'après le
// fichier d'impression (serveur/src/vue-stl.js). Les dimensions sont annoncées parce que la recherche
// d'images ne retient pas une image dont elle ne connaît pas le format.
function imagesDuProjet(p) {
  const sources = p.photos?.length ? p.photos.map((ph) => [ph.adresse, ph.taille])
    : (p.vue ? [[p.vue, p.vue_taille]] : []);
  return sources.map(([adresse, taille]) => ({
    '@type': 'ImageObject', url: SITE + adresse, width: taille?.[0], height: taille?.[1],
  }));
}

// galerie : le magasin à interroger, comme pour enTete (router.js) — le rendu côté serveur en a un par
// page rendue et le passe, plutôt que de se fier à celui qui se trouve être actif.
//
// Le résultat est toujours un @graph : une page porte souvent plusieurs choses (ce qu'elle est, et le
// chemin qui y mène), et les rassembler dans un seul bloc permet de les relier entre elles.
export function donneesDePage(route, galerie = useGalerie()) {
  const noeuds = [];

  // Les questions fréquentes sont sur l'accueil, et nulle part ailleurs.
  if (route.name === 'accueil') {
    noeuds.push({
      '@type': 'FAQPage',
      '@id': `${SITE}/#questions`,
      inLanguage: 'fr-FR',
      isPartOf: { '@id': `${SITE}/#site` },
      mainEntity: QUESTIONS.map(({ q, r }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: r },
      })),
    });
  }

  // Projet de la galerie : une œuvre publiée par son auteur, décrite par ce que la page montre.
  // Rien d'inventé — ni note, ni avis, ni prix de vente : le projet n'est pas un article en vente,
  // c'est une pièce que quelqu'un a fait imprimer et dont il a choisi de montrer le résultat.
  if (route.name === 'projet') {
    const p = galerie.parId[route.params.id];
    if (!p) return null;
    const [x, y, z] = plusGrande(p);
    const images = imagesDuProjet(p);
    noeuds.push({
      '@type': 'CreativeWork',
      '@id': `${SITE}/galerie/${p.id}#projet`,
      url: `${SITE}/galerie/${p.id}`,
      name: p.titre,
      inLanguage: 'fr-FR',
      isPartOf: { '@id': `${SITE}/#site` },
      datePublished: jour(p.cree_le),
      creator: { '@type': 'Person', name: p.auteur },
      material: 'PLA',
      ...(images.length ? { image: images } : {}),
      width: { '@type': 'QuantitativeValue', value: x, unitCode: 'MMT' },
      depth: { '@type': 'QuantitativeValue', value: y, unitCode: 'MMT' },
      height: { '@type': 'QuantitativeValue', value: z, unitCode: 'MMT' },
      weight: { '@type': 'QuantitativeValue', value: p.poids_g, unitCode: 'GRM' },
    });
    noeuds.push(fil(`/galerie/${p.id}`, [['Accueil', '/'], ['Galerie', '/galerie'], [p.titre, `/galerie/${p.id}`]]));
  }

  // Liste de la galerie : une page de recueil, et ce qu'elle recueille. La liste dit l'ordre réel de
  // la page (du projet le plus récent au plus ancien), pas un classement inventé.
  if (route.name === 'galerie') {
    const liste = galerie.liste || [];
    noeuds.push({
      '@type': 'CollectionPage',
      '@id': `${SITE}/galerie#page`,
      url: `${SITE}/galerie`,
      name: route.meta?.titre,
      description: route.meta?.description,
      inLanguage: 'fr-FR',
      isPartOf: { '@id': `${SITE}/#site` },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: liste.length,
        itemListElement: liste.map((p, i) => ({
          '@type': 'ListItem', position: i + 1, name: p.titre, url: `${SITE}/galerie/${p.id}`,
        })),
      },
    });
    noeuds.push(fil('/galerie', [['Accueil', '/'], ['Galerie', '/galerie']]));
  }

  // Pages écrites : les guides sont des articles (ils sont lus pour eux-mêmes et arrivent par la
  // recherche), les pages légales sont des pages. Une seule date, celle du plan du site : c'est la
  // dernière modification, et je ne garde nulle part la date de première publication. L'accueil est
  // écrit lui aussi mais reste dehors : il est déjà le site (`#site`), et un fil d'Ariane qui ne
  // contient que lui n'apprend rien à personne.
  if (route.meta?.ecrite && route.name !== 'accueil') {
    const article = !!route.meta.article;
    noeuds.push({
      '@type': article ? 'Article' : 'WebPage',
      '@id': `${SITE}${route.path}#page`,
      url: SITE + route.path,
      [article ? 'headline' : 'name']: route.meta.titre,
      description: route.meta.description,
      inLanguage: 'fr-FR',
      isPartOf: { '@id': `${SITE}/#site` },
      ...(route.meta.plan ? { dateModified: route.meta.plan } : {}),
      ...(article ? { author: EDITEUR, publisher: EDITEUR } : {}),
    });
    noeuds.push(fil(route.path, [['Accueil', '/'], [route.meta.titre, route.path]]));
  }

  if (!noeuds.length) return null;
  return { '@context': 'https://schema.org', '@graph': noeuds };
}

// JSON prêt à être écrit dans une balise <script> : chaque « < » devient la séquence d'échappement
// JSON \u003c — les six caractères, pas le caractère lui-même, sinon le remplacement ne remplace
// rien — faute de quoi un « </script> » dans un titre de projet fermerait la balise au milieu des
// données et la suite serait lue comme du HTML. Les titres et les pseudonymes viennent des clients :
// c'est leur texte qui passe par ici.
export const enScript = (donnees) => JSON.stringify(donnees).replace(/</g, '\\u003c');
