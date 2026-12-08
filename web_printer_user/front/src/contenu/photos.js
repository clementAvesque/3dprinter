// Photos des pièces réellement sorties de l'imprimante : ce que chacune montre, et ce qu'en dit la
// page. C'est le seul fichier à remplir à la main quand une photo est ajoutée.
//
// POURQUOI DE VRAIES PHOTOS. Les illustrations du site sont des SVG dessinés à la main : propres,
// légères, mais génériques — aucune ne prouve qu'une machine existe. Une photo d'une pièce sortie de
// cette machine est une image que personne d'autre au monde n'a : elle est indexable dans Google Images,
// qui amène ses propres visiteurs, et c'est un signal d'expérience vécue, le premier E de E-E-A-T.
// C'est pour ça qu'aucune image de banque n'a sa place ici : une photo achetée dirait le contraire de
// ce qu'une photo est censée prouver, et un visiteur qui s'en aperçoit ne revient pas.
//
// COMMENT EN AJOUTER UNE (c'est volontairement court) :
//   1. photographie la pièce, nomme le fichier d'après l'emplacement visé — « couches.jpg » ;
//   2. python scripts/photos.py <le dossier où sont tes photos>
//      (il réduit, convertit en WebP et efface les métadonnées, GPS compris) ;
//   3. décris-la ci-dessous, dans TEXTES, sous le même nom ;
//   4. npm run build.
// Une photo sans texte, ou un texte sans photo, arrête la préfiguration : rien ne part à moitié.
//
// ÉCRIRE L'ALTERNATIVE (« alt »). Elle décrit ce qu'on voit, pour qui ne voit pas l'image — lecteur
// d'écran, connexion coupée, moteur de recherche. Donc : « gros plan sur les couches de 0,2 mm d'un
// support en PLA bleu », et non « photo impression 3D PLA pas cher ». Du bourrage de mots-clés ici est
// repéré comme tel, et il dessert une page qui n'en a pas besoin.
//
// LA LÉGENDE est facultative et visible à l'écran, sous la photo. Elle sert à dire ce que la photo
// prouve — un poids, une durée, une cote — pas à répéter l'alternative.
import { TAILLES } from './photos-tailles.js';

// Les emplacements que les pages réclament. Tant qu'un nom n'est pas ici ET dans public/photos/,
// l'emplacement reste vide et la page se lit sans lui : les illustrations SVG tiennent la place.
export const TEXTES = {
  // 'plateau':  { alt: '…', legende: '…' },
  // 'couches':  { alt: '…', legende: '…' },
  // 'mesure':   { alt: '…', legende: '…' },
  // 'pla':      { alt: '…', legende: '…' },
  // 'rechange': { alt: '…', legende: '…' },
  // 'boitier':  { alt: '…', legende: '…' },
};

/**
 * La photo `nom`, prête à être affichée, ou null si elle n'existe pas encore : son fichier et son
 * texte doivent être là tous les deux. Les pages n'ont donc rien à tester elles-mêmes.
 */
export function photo(nom) {
  const t = TAILLES[nom];
  const texte = TEXTES[nom];
  if (!t || !texte?.alt) return null;
  return {
    nom,
    alt: texte.alt,
    legende: texte.legende || '',
    largeur: t.l,
    hauteur: t.h,
    // la plus grande largeur disponible sert d'adresse par défaut ; srcset laisse le navigateur choisir
    src: `/photos/${nom}-${t.rendus[t.rendus.length - 1]}.webp`,
    srcset: t.rendus.map((w) => `/photos/${nom}-${w}.webp ${w}w`).join(', '),
  };
}

// Ce qui est déclaré d'un côté sans l'être de l'autre : la préfiguration s'arrête dessus plutôt que
// de publier une image sans alternative (une faute d'accessibilité) ou un trou dans une page.
export function photosIncompletes() {
  const sansTexte = Object.keys(TAILLES).filter((n) => !TEXTES[n]?.alt);
  const sansFichier = Object.keys(TEXTES).filter((n) => !TAILLES[n]);
  return { sansTexte, sansFichier };
}
