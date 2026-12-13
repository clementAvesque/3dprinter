'use strict';
// Lecture et VERIFICATION d'un fichier STL (binaire ou texte) : triangles, dimensions, volume, triangles
// degeneres, maillage ferme ou non.
// Sert à refuser ce qui n'est pas un STL, à vérifier que la pièce rentre sur un plateau, et à mettre une pièce
// à l'échelle avant la découpe (STL exporté en mètres par Blender, par ex. : multiplicateur choisi par le client).

// On ne se contente pas de l'en-tete : un fichier quelconque renomme .stl, un STL texte tronque ou un
// maillage vide passeraient. Les controles, du moins cher au plus cher :
//   1. binaire : la taille doit valoir EXACTEMENT 84 + 50 x triangles (un gcode ou un zip n'y arrive pas) ;
//   2. texte   : la structure facet / outer loop / 3 vertex / endloop / endfacet doit etre coherente, et
//      endsolid present -- compter les lignes « vertex » ne suffit pas ;
//   3. geometrie : coordonnees finies, encombrement plausible, au moins un triangle de surface non nulle ;
//   4. etancheite : dans un maillage ferme chaque arete est partagee par exactement deux triangles, donc le
//      XOR d'un condense de toutes les aretes vaut zero. Un XOR non nul PROUVE que le maillage est ouvert.
//      O(n) en temps, O(1) en memoire : une table d'aretes sur 3 millions de triangles couterait ~1 Go.
//      L'inverse n'est pas vrai (une arete vue 4 fois s'annule aussi), donc `ferme` est un indice et non une
//      preuve : on le rapporte sans refuser, un maillage un peu ouvert etant souvent repare par le slicer.

const TRIANGLES_MAX = 3_000_000;
const GRILLE = 10000;              // 1/10 000 de mm : deux sommets plus proches sont le meme point

class StlInvalide extends Error {}

// { n, sommet(i, k) -> [x, y, z] } pour un STL binaire ou texte
function lire(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 84) throw new StlInvalide('fichier trop petit pour être un STL');
  // binaire : en-tête de 80 octets, nombre de triangles, puis 50 octets par triangle.
  // (certains STL binaires commencent aussi par "solid" : la taille exacte départage)
  const n = buf.readUInt32LE(80);
  if (84 + n * 50 === buf.length) {
    if (n === 0) throw new StlInvalide('aucun triangle');
    if (n > TRIANGLES_MAX) throw new StlInvalide(`trop de triangles (${n}, maximum ${TRIANGLES_MAX})`);
    return { n, sommet: (i, k) => {
      const o = 84 + i * 50 + 12 + k * 12;
      return [buf.readFloatLE(o), buf.readFloatLE(o + 4), buf.readFloatLE(o + 8)];
    } };
  }
  const debut = buf.subarray(0, 512).toString('latin1').trimStart();
  if (!debut.toLowerCase().startsWith('solid')) throw new StlInvalide('ni STL binaire, ni STL texte');
  const texte = buf.toString('latin1');
  const sommets = [];
  const re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g;
  for (let m; (m = re.exec(texte));) {
    sommets.push([Number(m[1]), Number(m[2]), Number(m[3])]);
    if (sommets.length > TRIANGLES_MAX * 3) throw new StlInvalide('trop de triangles');
  }
  if (!sommets.length || sommets.length % 3) throw new StlInvalide('STL texte incomplet');
  // structure : un fichier qui contient « solid » et des lignes « vertex » n'est pas un STL pour autant.
  const compte = (motif) => (texte.match(motif) || []).length;
  const facettes = compte(/^[ 	]*facet\s+normal\b/gmi);
  const finFacettes = compte(/^[ 	]*endfacet\b/gmi);
  const boucles = compte(/^[ 	]*outer\s+loop\b/gmi);
  const finBoucles = compte(/^[ 	]*endloop\b/gmi);
  if (!facettes) throw new StlInvalide('STL texte sans facette (« facet normal » absent)');
  if (facettes !== finFacettes) throw new StlInvalide(`STL texte tronqué : ${facettes} facettes ouvertes, ${finFacettes} fermées`);
  if (boucles !== facettes || finBoucles !== facettes) {
    throw new StlInvalide(`STL texte mal formé : ${facettes} facettes pour ${boucles} boucles et ${finBoucles} fins de boucle`);
  }
  if (sommets.length !== facettes * 3) {
    throw new StlInvalide(`STL texte mal formé : ${facettes} facettes pour ${sommets.length} sommets (3 attendus par facette)`);
  }
  if (!/\bendsolid\b/i.test(texte)) throw new StlInvalide('STL texte tronqué : « endsolid » absent');
  return { n: sommets.length / 3, sommet: (i, k) => sommets[i * 3 + k] };
}

function analyserStl(buf) {
  const { n, sommet } = lire(buf);
  return mesurer(n, sommet);
}

// Condense 32 bits (FNV-1a) d'une arete, extremites rangees dans un ordre fixe pour que les deux triangles
// qui la partagent produisent le MEME condense -- c'est ce qui permet au XOR de s'annuler.
function hacheArete(x1, y1, z1, x2, y2, z2, germe) {
  if (x1 > x2 || (x1 === x2 && (y1 > y2 || (y1 === y2 && z1 > z2)))) {
    const tx = x1, ty = y1, tz = z1;
    x1 = x2; y1 = y2; z1 = z2; x2 = tx; y2 = ty; z2 = tz;
  }
  let h = germe;
  for (let k = 0; k < 6; k++) {
    const v = [x1, y1, z1, x2, y2, z2][k];
    h = Math.imul(h ^ (v & 0xffff), 0x01000193);
    h = Math.imul(h ^ ((v >>> 16) & 0xffff), 0x01000193);
  }
  return h >>> 0;
}

function mesurer(n, sommet) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let volume = 0;
  let degenerees = 0, valides = 0;
  let xor1 = 0, xor2 = 0;          // deux condenses independants : une collision fortuite devient negligeable
  for (let i = 0; i < n; i++) {
    const a = sommet(i, 0), b = sommet(i, 1), c = sommet(i, 2);
    for (const p of [a, b, c]) {
      for (let d = 0; d < 3; d++) {
        if (!Number.isFinite(p[d])) throw new StlInvalide('coordonnée invalide');
        if (p[d] < min[d]) min[d] = p[d];
        if (p[d] > max[d]) max[d] = p[d];
      }
    }
    // volume signé du tétraèdre (origine, a, b, c) : la somme donne le volume d'une pièce fermée
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;

    // sommets ramenés sur la grille : deux points plus proches que GRILLE sont le même, comme pour le slicer
    const ax = Math.round(a[0] * GRILLE) | 0, ay = Math.round(a[1] * GRILLE) | 0, az = Math.round(a[2] * GRILLE) | 0;
    const bx = Math.round(b[0] * GRILLE) | 0, by = Math.round(b[1] * GRILLE) | 0, bz = Math.round(b[2] * GRILLE) | 0;
    const cx = Math.round(c[0] * GRILLE) | 0, cy = Math.round(c[1] * GRILLE) | 0, cz = Math.round(c[2] * GRILLE) | 0;
    if ((ax === bx && ay === by && az === bz) || (bx === cx && by === cy && bz === cz)
      || (ax === cx && ay === cy && az === cz)) {
      degenerees++;                // deux coins confondus : surface nulle, aucune matière, et ses arêtes
      continue;                    // fausseraient le compte d'étanchéité
    }
    valides++;
    xor1 ^= hacheArete(ax, ay, az, bx, by, bz, 0x811c9dc5) ^ hacheArete(bx, by, bz, cx, cy, cz, 0x811c9dc5)
      ^ hacheArete(cx, cy, cz, ax, ay, az, 0x811c9dc5);
    xor2 ^= hacheArete(ax, ay, az, bx, by, bz, 0x01000193) ^ hacheArete(bx, by, bz, cx, cy, cz, 0x01000193)
      ^ hacheArete(cx, cy, cz, ax, ay, az, 0x01000193);
  }
  const dims = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  if (dims.some((d) => d > 10000)) throw new StlInvalide('pièce de plus de 10 m : unité incorrecte ?');
  // très petit (0,05 = 5 cm exportés en mètres) : accepté, le client règle le multiplicateur de taille
  if (dims.every((d) => d < 1e-4)) throw new StlInvalide('pièce vide');
  if (!valides) throw new StlInvalide(`aucun triangle utilisable : les ${n} triangles ont une surface nulle`);
  // XOR non nul = au moins une arête n'est pas partagée par deux triangles : le maillage est ouvert. Rapporté
  // et non refusé, le slicer réparant souvent les petits trous ; un maillage ouvert donne en revanche un
  // volume faux, donc un poids annoncé faux.
  return { triangles: n, dims, volume: Math.abs(volume), degenerees, ferme: xor1 === 0 && xor2 === 0 };
}

// STL (binaire ou texte) -> STL binaire dont toutes les coordonnées sont multipliées par k
function echelonnerStl(buf, k) {
  const { n, sommet } = lire(buf);
  const sortie = Buffer.alloc(84 + n * 50);
  sortie.write(`mis a l'echelle x${k}`.slice(0, 80), 0, 'latin1');
  sortie.writeUInt32LE(n, 80);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50;                      // normale laissée à 0 : recalculée par le slicer
    for (let s = 0; s < 3; s++) {
      const p = sommet(i, s);
      for (let d = 0; d < 3; d++) sortie.writeFloatLE(p[d] * k, o + 12 + s * 12 + d * 4);
    }
  }
  return sortie;
}

// STL -> STL binaire tourné de `deg` degrés autour de l'axe vertical (Z), dans le sens trigonométrique.
// C'est l'angle que le client choisit dans l'atelier : il change la face qui regarde l'avant, donc le
// placement des supports et la couture, mais jamais la hauteur de la pièce.
function tournerStl(buf, deg, bascule = 0) {
  const { n, sommet } = lire(buf);
  const a = (deg * Math.PI) / 180;
  const cosA = Math.cos(a);
  const sinA = Math.sin(a);
  const b = (bascule * Math.PI) / 180;
  const cosB = Math.cos(b);
  const sinB = Math.sin(b);
  // bascule autour de X d'abord, rotation à plat ensuite (même ordre que l'aperçu du site client)
  const tourner = ([x, y, z]) => {
    const y2 = y * cosB - z * sinB;
    const z2 = y * sinB + z * cosB;
    return [x * cosA - y2 * sinA, x * sinA + y2 * cosA, z2];
  };
  // basculée, la pièce passerait sous le plateau ou flotterait : on la repose dessus
  let bas = 0;
  if (bascule) {
    bas = Infinity;
    for (let i = 0; i < n; i++) for (let s = 0; s < 3; s++) bas = Math.min(bas, tourner(sommet(i, s))[2]);
    if (!Number.isFinite(bas)) bas = 0;
  }
  const sortie = Buffer.alloc(84 + n * 50);
  sortie.write(`tourne ${deg} deg, bascule ${bascule} deg`.slice(0, 80), 0, 'latin1');
  sortie.writeUInt32LE(n, 80);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50;                      // normale laissée à 0 : recalculée par le slicer
    for (let s = 0; s < 3; s++) {
      const p = tourner(sommet(i, s));
      sortie.writeFloatLE(p[0], o + 12 + s * 12);
      sortie.writeFloatLE(p[1], o + 12 + s * 12 + 4);
      sortie.writeFloatLE(p[2] - bas, o + 12 + s * 12 + 8);
    }
  }
  return sortie;
}

// Pièce telle que la découpe la recevra : STL mis à l'échelle choisie par le client, puis orienté
// (bascule autour de X d'abord — c'est elle qui choisit la face posée —, rotation à plat ensuite).
// Une seule fonction pour la découpe (src/orca.js) et pour l'empreinte montrée au panneau admin
// (src/plaques.js) : les deux doivent voir exactement la même pièce, sinon l'admin rangerait un plateau
// qui n'est pas celui qu'on découpe.
function orienterStl(buf, { echelle = 1, rotation_deg: rotation = 0, bascule_deg: bascule = 0 } = {}) {
  let stl = buf;
  if (echelle !== 1) stl = echelonnerStl(stl, echelle);
  if (rotation || bascule) stl = tournerStl(stl, rotation || 0, bascule || 0);
  return stl;
}

// Empreinte au sol d'une pièce, vue de dessus : l'enveloppe CONVEXE de ses sommets projetés sur le
// plateau, en coordonnées relatives au centre de sa boîte englobante (x, y). C'est ce que le panneau
// admin dessine pour laisser poser les pièces à la main, et c'est aussi ce centre-là que le projet 3MF
// vient mettre sur la position choisie (src/troismf.js, matrice()) : les deux doivent parler du même point.
//
// Convexe et non la silhouette exacte : c'est aussi ce qu'Orca prend pour ranger un plateau, et deux
// enveloppes convexes se testent avec un seul axe séparateur — un chevauchement se calcule alors à chaque
// mouvement de souris sans y penser. Une pièce en L occupe donc un peu plus de place qu'en vrai : on
// préfère une marge de trop à deux pièces qui se touchent.
//
// Les sommets sont d'abord ramenés sur des colonnes de PAS mm dont on ne garde que les y extrêmes : un
// maillage de trois millions de triangles descend à deux points par colonne avant le calcul de l'enveloppe,
// qui ne voit plus que quelques milliers de points.
const PAS_EMPREINTE_MM = 0.5;
const POINTS_EMPREINTE_MAX = 64;

function empreinteStl(buf) {
  const { n, sommet } = lire(buf);
  const colonnes = new Map();          // colonne -> [y min, y max]
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const [x, y] = sommet(i, k);
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new StlInvalide('coordonnée invalide');
      if (x < xmin) xmin = x;
      if (x > xmax) xmax = x;
      if (y < ymin) ymin = y;
      if (y > ymax) ymax = y;
      const c = Math.round(x / PAS_EMPREINTE_MM);
      const e = colonnes.get(c);
      if (!e) colonnes.set(c, [x, y, x, y]);
      else {
        if (y < e[1]) { e[0] = x; e[1] = y; }
        if (y > e[3]) { e[2] = x; e[3] = y; }
      }
    }
  }
  const centre = [(xmin + xmax) / 2, (ymin + ymax) / 2];
  const points = [];
  for (const [, e] of colonnes) points.push([e[0] - centre[0], e[1] - centre[1]], [e[2] - centre[0], e[3] - centre[1]]);
  return { contour: simplifier(enveloppe(points)), dims: [xmax - xmin, ymax - ymin], centre };
}

// enveloppe convexe (chaîne monotone d'Andrew), dans le sens trigonométrique
function enveloppe(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const croix = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const bas = [], haut = [];
  for (const q of p) {
    while (bas.length > 1 && croix(bas[bas.length - 2], bas[bas.length - 1], q) <= 0) bas.pop();
    bas.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (haut.length > 1 && croix(haut[haut.length - 2], haut[haut.length - 1], q) <= 0) haut.pop();
    haut.push(q);
  }
  bas.pop();
  haut.pop();
  return bas.concat(haut);
}

// enveloppe ramenée à POINTS_EMPREINTE_MAX sommets : un cercle approché par 400 segments ne sert à rien
// à l'écran, et chaque sommet est un axe de plus à tester à chaque mouvement de souris. Les sommets les
// moins marqués (angle le plus plat) partent les premiers.
function simplifier(contour) {
  const c = contour.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
  while (c.length > POINTS_EMPREINTE_MAX) {
    let pire = 1, aire = Infinity;
    for (let i = 0; i < c.length; i++) {
      const a = c[(i - 1 + c.length) % c.length], b = c[i], d = c[(i + 1) % c.length];
      const t = Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]));
      if (t < aire) { aire = t; pire = i; }
    }
    c.splice(pire, 1);
  }
  return c;
}

// Marge gardée de chaque côté du plateau (x, y) : bordure (brim 8 mm), bordure des supports arbre et écart avec
// le bord qu'Orca garde en rangeant. Sans elle, une pièce de 238 mm « tenait » sur 250 mm mais Orca la refusait
// (« No object is fully inside the print volume »). Même valeur dans le site client (lib/rangement.js).
const MARGE_PLATEAU_MM = 10;

// la pièce tient-elle sur le plateau, marges comprises ? (rotation de 90° autorisée sur le plateau)
function tientSur(dims, imp) {
  const [x, y, z] = dims;
  if (z > imp.plateau_z_mm) return false;
  const lx = imp.plateau_x_mm - 2 * MARGE_PLATEAU_MM, ly = imp.plateau_y_mm - 2 * MARGE_PLATEAU_MM;
  return (x <= lx && y <= ly) || (y <= lx && x <= ly);
}

module.exports = { analyserStl, echelonnerStl, tournerStl, orienterStl, empreinteStl, tientSur, lire, StlInvalide, MARGE_PLATEAU_MM };
