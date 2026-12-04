'use strict';
// Maillage allégé d'un STL, pour les vignettes de la galerie.
//
// Méthode : regroupement des sommets par cellules d'une grille régulière (vertex clustering). Tous les
// sommets qui tombent dans la même cellule deviennent un seul point — leur barycentre, plus fidèle que le
// centre de la cellule — et un triangle dont deux coins ont fusionné disparaît. C'est un seul passage sur
// les sommets, donc linéaire, sans voisinage ni tas.
//
// Pourquoi pas src/maillage.js (effondrement d'arêtes, erreur quadratique) : il coûte des dizaines de
// secondes et des centaines de Mo sur un million de faces, et il est fait pour alléger un fichier qu'on va
// IMPRIMER, où le relief compte. Ici l'image fait 320 x 240 px : sur une pièce de 13 cm qui occupe 200 px,
// une erreur d'un millimètre vaut deux pixels. Payer cent fois plus cher pour ça n'aurait pas de sens.
//
// Mesuré sur « panda roux amovible » (galerie de production, 767 116 triangles, 36,6 Mo) :
//   -> 27 520 triangles, 1,31 Mo, en 180 ms et 7 Mo de tas, écart maximal 1,6 mm pour une pièce de 128,8 mm.
//
// /!\ Ce qu'on gagne dépend du SUR-MAILLAGE, pas du nombre de triangles. Un maillage dont les triangles sont
// déjà plus grands qu'une cellule ne perd presque rien — c'est voulu : il n'y a rien à retirer. Une sphère
// de 60 mm à 170 segments (57 800 triangles) ne descend qu'à 41 725, tandis que le panda, dont les triangles
// font quelques dixièmes de millimètre, tombe à 3,6 % des siens.

const { lire, StlInvalide } = require('./stl');

const RESOLUTION = 96;                     // cellules sur la plus grande dimension de la pièce
const SEUIL_OCTETS = 2 * 1024 * 1024;      // en dessous, le fichier est déjà assez léger : on n'y touche pas

/**
 * Rend un STL binaire allégé, ou le tampon d'origine s'il n'y a rien à gagner.
 * stl : Buffer d'un STL binaire ou texte (lire() accepte les deux).
 */
function reduirePourApercu(stl, { resolution = RESOLUTION, seuilOctets = SEUIL_OCTETS } = {}) {
  if (stl.length <= seuilOctets) return stl;
  const { n, sommet } = lire(stl);

  // --- positions et encombrement, en un passage ---
  const pts = new Float32Array(n * 9);
  const mn = [Infinity, Infinity, Infinity];
  const mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const p = sommet(i, k);
      for (let d = 0; d < 3; d++) {
        const v = p[d];
        // Les anciens fichiers, déposés avant que stl.js ne contrôle les coordonnées, peuvent contenir NaN.
        // Le test doit être ici, pas sur l'encombrement : toute comparaison avec NaN est fausse, donc un NaN
        // n'entre jamais dans un min ni dans un max, et l'encombrement resterait parfaitement fini.
        if (!Number.isFinite(v)) throw new StlInvalide('coordonnée invalide');
        pts[i * 9 + k * 3 + d] = v;
        if (v < mn[d]) mn[d] = v;
        if (v > mx[d]) mx[d] = v;
      }
    }
  }

  const cote = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / resolution;
  if (!(cote > 0)) return stl;             // pièce de taille nulle : rien à regrouper

  // --- numéro de cellule de chaque sommet, et barycentre par cellule ---
  const nx = Math.ceil((mx[0] - mn[0]) / cote) + 1;
  const ny = Math.ceil((mx[1] - mn[1]) / cote) + 1;
  const cellules = new Int32Array(n * 3);
  const sommes = new Map();                // cellule -> [x, y, z, compte]
  for (let s = 0; s < n * 3; s++) {
    const x = pts[s * 3];
    const y = pts[s * 3 + 1];
    const z = pts[s * 3 + 2];
    const c = Math.min(nx - 1, Math.floor((x - mn[0]) / cote))
      + Math.min(ny - 1, Math.floor((y - mn[1]) / cote)) * nx
      + Math.floor((z - mn[2]) / cote) * nx * ny;
    cellules[s] = c;
    let acc = sommes.get(c);
    if (!acc) { acc = [0, 0, 0, 0]; sommes.set(c, acc); }
    acc[0] += x; acc[1] += y; acc[2] += z; acc[3] += 1;
  }
  const points = new Map();
  for (const [c, a] of sommes) points.set(c, [a[0] / a[3], a[1] / a[3], a[2] / a[3]]);

  // --- triangles survivants : ceux dont les trois coins sont dans trois cellules différentes ---
  const gardes = [];
  for (let i = 0; i < n; i++) {
    const a = cellules[i * 3];
    const b = cellules[i * 3 + 1];
    const c = cellules[i * 3 + 2];
    if (a !== b && b !== c && a !== c) gardes.push(i);
  }
  // pièce trop fine pour la grille (une plaque d'un dixième de millimètre, par exemple) : tout a fusionné
  if (!gardes.length) return stl;

  // --- STL binaire : en-tête de 80 octets, nombre de triangles, puis 50 octets par triangle ---
  const out = Buffer.alloc(84 + gardes.length * 50);
  out.write('apercu galerie - maillage allege', 0, 'latin1');
  out.writeUInt32LE(gardes.length, 80);
  for (let j = 0; j < gardes.length; j++) {
    const f = gardes[j];
    const o = 84 + j * 50 + 12;            // les 12 premiers octets sont la normale, laissée à zéro
    for (let k = 0; k < 3; k++) {
      const p = points.get(cellules[f * 3 + k]);
      out.writeFloatLE(p[0], o + k * 12);
      out.writeFloatLE(p[1], o + k * 12 + 4);
      out.writeFloatLE(p[2], o + k * 12 + 8);
    }
  }
  // un « allègement » qui alourdit (fichier texte très compact, par exemple) ne sert à rien
  return out.length < stl.length ? out : stl;
}

module.exports = { reduirePourApercu, RESOLUTION, SEUIL_OCTETS };
