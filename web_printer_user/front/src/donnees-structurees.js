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

// galerie : le magasin à interroger, comme pour enTete (router.js) — le rendu côté serveur en a un par
// page rendue et le passe, plutôt que de se fier à celui qui se trouve être actif.
export function donneesDePage(route, galerie = useGalerie()) {
  // Les questions fréquentes sont sur l'accueil, et nulle part ailleurs.
  if (route.name === 'accueil') {
    return {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': `${SITE}/#questions`,
      inLanguage: 'fr-FR',
      isPartOf: { '@id': `${SITE}/#site` },
      mainEntity: QUESTIONS.map(({ q, r }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: r },
      })),
    };
  }
  // Projet de la galerie : une œuvre publiée par son auteur, décrite par ce que la page montre.
  // Rien d'inventé — ni note, ni avis, ni prix de vente : le projet n'est pas un article en vente,
  // c'est une pièce que quelqu'un a fait imprimer et dont il a choisi de montrer le résultat.
  if (route.name === 'projet') {
    const p = galerie.parId[route.params.id];
    if (!p) return null;
    const [x, y, z] = plusGrande(p);
    return {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      '@id': `${SITE}/galerie/${p.id}#projet`,
      url: `${SITE}/galerie/${p.id}`,
      name: p.titre,
      inLanguage: 'fr-FR',
      isPartOf: { '@id': `${SITE}/#site` },
      datePublished: jour(p.cree_le),
      creator: { '@type': 'Person', name: p.auteur },
      material: 'PLA',
      width: { '@type': 'QuantitativeValue', value: x, unitCode: 'MMT' },
      depth: { '@type': 'QuantitativeValue', value: y, unitCode: 'MMT' },
      height: { '@type': 'QuantitativeValue', value: z, unitCode: 'MMT' },
      weight: { '@type': 'QuantitativeValue', value: p.poids_g, unitCode: 'GRM' },
    };
  }
  return null;
}

// JSON prêt à être écrit dans une balise <script> : chaque « < » devient la séquence d'échappement
// JSON \u003c — les six caractères, pas le caractère lui-même, sinon le remplacement ne remplace
// rien — faute de quoi un « </script> » dans un titre de projet fermerait la balise au milieu des
// données et la suite serait lue comme du HTML. Les titres et les pseudonymes viennent des clients :
// c'est leur texte qui passe par ici.
export const enScript = (donnees) => JSON.stringify(donnees).replace(/</g, '\\u003c');
