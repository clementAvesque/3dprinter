'use strict';
// Vue d'une pièce, dessinée à partir de son STL D'ORIGINE.
//
// Pourquoi le serveur dessine lui-même. La page d'un projet montrait le maillage allégé
// (src/apercu-maillage.js) : 96 cellules sur la plus grande dimension, de quoi faire une vignette de
// 230 px, mais affiché en grand c'est hideux — les facettes se voient, les arrondis deviennent des
// polygones, et une pièce de 128 mm se promène à 1,6 mm de sa vraie forme. Le fichier d'origine, lui,
// pèse des dizaines de Mo (« panda roux amovible » : 36,6 Mo) : le faire télécharger pour une image
// n'aurait aucun sens. Le serveur le lit donc une fois, en tire une image, et c'est l'image qui part —
// de l'ordre de 100 ko, calculée une seule fois puis gardée sur le volume.
//
// Trois étapes, et rien d'autre que node : projection orthographique des sommets, remplissage des
// triangles avec un tampon de profondeur, encodage PNG (zlib fait le gros du travail). Ni trois.js, ni
// GPU, ni dépendance — ce fichier marche partout où le serveur tourne.
//
// Le fond reste transparent : la page est claire ou sombre selon le réglage du visiteur, et une image
// sans fond s'y pose sans cadre gris au milieu de l'écran. Sauf pour l'image de partage (PARTAGE, plus
// bas) : les réseaux sociaux aplatissent la transparence sur du blanc, où une pièce claire disparaît.
// Celle-là est donc dessinée sur le fond sombre du site, à leur format, avec le même bandeau bleu que
// l'image d'accueil (public/og.png) — les deux cartes se ressemblent, c'est le même site.

const zlib = require('node:zlib');
const { lire, StlInvalide } = require('./stl');

const LARGEUR = 1100;
const HAUTEUR = 825;                   // 4:3, comme le cadre de la page
const SUR = 2;                         // rendu au double puis réduit : les bords ne sont pas en escalier
const MARGE = 0.94;                    // part de l'image occupée par la pièce
const AZIMUT = -38;                    // degrés : trois-quarts avant-gauche, comme on pose une pièce sur une table
const ELEVATION = 24;                  // degrés au-dessus de l'horizon : on voit le dessus sans écraser la hauteur
const LUMIERE = [-0.42, 0.58, 0.70];   // direction de la lumière, dans le repère de la caméra (en haut à gauche)
const MATIERE = [214, 219, 228];       // couleur de la pièce en pleine lumière
const AMBIANTE = 0.32;                 // part de lumière qui arrive partout : une face à l'ombre reste lisible

function normaliser(v) {
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
}

/**
 * Dessine un STL (binaire ou texte, décompressé) et rend un PNG RGBA.
 * Lève StlInvalide si le fichier n'est pas lisible ou si la pièce est plate au point de n'avoir aucune surface.
 */
function rendreVueStl(stl, { largeur = LARGEUR, hauteur = HAUTEUR, sur = SUR, marge = MARGE, fond = null, bande = null } = {}) {
  const { n, sommet } = lire(stl);
  const L = largeur * sur;
  const H = hauteur * sur;

  // --- repère de la caméra : d regarde la pièce, r va vers la droite de l'image, u vers le haut ---
  const a = (AZIMUT * Math.PI) / 180;
  const e = (ELEVATION * Math.PI) / 180;
  const d = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)];
  const r = normaliser([-d[1], d[0], 0]);                       // horizontal : l'image ne penche jamais
  const u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]];

  // --- projection de tous les sommets, et encombrement de la pièce vue d'ici ---
  // Les coordonnées sont gardées dans le repère de la caméra : la normale d'un triangle s'y calcule
  // directement, et la lumière y est définie une fois pour toutes.
  const pts = new Float32Array(n * 9);
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const p = sommet(i, k);
      if (!Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2])) {
        throw new StlInvalide('coordonnée invalide');
      }
      const x = p[0] * r[0] + p[1] * r[1] + p[2] * r[2];
      const y = p[0] * u[0] + p[1] * u[1] + p[2] * u[2];
      const z = p[0] * d[0] + p[1] * d[1] + p[2] * d[2];        // plus c'est grand, plus c'est près
      const o = i * 9 + k * 3;
      pts[o] = x; pts[o + 1] = y; pts[o + 2] = z;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const dx = maxX - minX;
  const dy = maxY - minY;
  if (!(dx > 0) && !(dy > 0)) throw new StlInvalide('pièce sans surface visible');
  const echelle = Math.min(dx > 0 ? (L * marge) / dx : Infinity, dy > 0 ? (H * marge) / dy : Infinity);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  // --- remplissage des triangles, du plus proche au plus loin selon le tampon de profondeur ---
  const couleur = new Uint8ClampedArray(L * H * 4);            // RGBA, 0 partout = transparent
  if (fond) {
    for (let i = 0; i < L * H; i++) {
      couleur[i * 4] = fond[0]; couleur[i * 4 + 1] = fond[1]; couleur[i * 4 + 2] = fond[2]; couleur[i * 4 + 3] = 255;
    }
  }
  const prof = new Float32Array(L * H).fill(-Infinity);
  const lum = normaliser(LUMIERE);

  for (let i = 0; i < n; i++) {
    const o = i * 9;
    const x0 = (pts[o] - cx) * echelle + L / 2;
    const y0 = H / 2 - (pts[o + 1] - cy) * echelle;
    const x1 = (pts[o + 3] - cx) * echelle + L / 2;
    const y1 = H / 2 - (pts[o + 4] - cy) * echelle;
    const x2 = (pts[o + 6] - cx) * echelle + L / 2;
    const y2 = H / 2 - (pts[o + 7] - cy) * echelle;
    const aire = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (!aire) continue;                                       // triangle vu par la tranche : rien à peindre

    // normale du triangle dans le repère de la caméra, puis éclairage de Lambert. La valeur absolue tient
    // lieu de face avant / face arrière : beaucoup de STL ont des triangles retournés, et une face noire
    // au milieu d'une pièce se verrait bien plus qu'une face éclairée à l'envers.
    const ax = pts[o + 3] - pts[o]; const ay = pts[o + 4] - pts[o + 1]; const az = pts[o + 5] - pts[o + 2];
    const bx = pts[o + 6] - pts[o]; const by = pts[o + 7] - pts[o + 1]; const bz = pts[o + 8] - pts[o + 2];
    const nx = ay * bz - az * by; const ny = az * bx - ax * bz; const nz = ax * by - ay * bx;
    const norme = Math.hypot(nx, ny, nz) || 1;
    const diffus = Math.abs((nx * lum[0] + ny * lum[1] + nz * lum[2]) / norme);
    const teinte = Math.min(1, AMBIANTE + (1 - AMBIANTE) * diffus);
    const cr = MATIERE[0] * teinte; const cg = MATIERE[1] * teinte; const cb = MATIERE[2] * teinte;

    const gauche = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const droite = Math.min(L - 1, Math.ceil(Math.max(x0, x1, x2)));
    const haut = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const bas = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let py = haut; py <= bas; py++) {
      for (let px = gauche; px <= droite; px++) {
        const sx = px + 0.5;
        const sy = py + 0.5;
        // coordonnées barycentriques : dedans si les trois sont du même signe que l'aire
        const w0 = ((x1 - sx) * (y2 - sy) - (x2 - sx) * (y1 - sy)) / aire;
        const w1 = ((x2 - sx) * (y0 - sy) - (x0 - sx) * (y2 - sy)) / aire;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * pts[o + 2] + w1 * pts[o + 5] + w2 * pts[o + 8];
        const idx = py * L + px;
        if (z <= prof[idx]) continue;
        prof[idx] = z;
        const q = idx * 4;
        couleur[q] = cr; couleur[q + 1] = cg; couleur[q + 2] = cb; couleur[q + 3] = 255;
      }
    }
  }

  // --- réduction : chaque pixel final est la moyenne de sur x sur pixels, transparence comprise ---
  // La couleur est pondérée par la transparence, sinon les pixels vides (noirs) salissent le bord.
  const sortie = new Uint8ClampedArray(largeur * hauteur * 4);
  const pixels = sur * sur;
  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      let sr = 0; let sg = 0; let sb = 0; let sa = 0;
      for (let j = 0; j < sur; j++) {
        for (let k = 0; k < sur; k++) {
          const q = ((y * sur + j) * L + x * sur + k) * 4;
          const alpha = couleur[q + 3];
          sr += couleur[q] * alpha; sg += couleur[q + 1] * alpha; sb += couleur[q + 2] * alpha; sa += alpha;
        }
      }
      const q = (y * largeur + x) * 4;
      if (sa) { sortie[q] = sr / sa; sortie[q + 1] = sg / sa; sortie[q + 2] = sb / sa; }
      sortie[q + 3] = sa / pixels;
    }
  }
  // bandeau du haut, posé après la réduction pour qu'il garde son bord net
  if (bande) {
    for (let y = 0; y < Math.max(1, Math.round(hauteur / 100)); y++) {
      for (let x = 0; x < largeur; x++) {
        const q = (y * largeur + x) * 4;
        sortie[q] = bande[0]; sortie[q + 1] = bande[1]; sortie[q + 2] = bande[2]; sortie[q + 3] = 255;
      }
    }
  }
  return encoderPng(sortie, largeur, hauteur);
}

// Image de partage d'un projet : format des réseaux sociaux (1,91:1), fond du site, bandeau bleu.
// la pièce y respire plus que sur la page : une carte sociale est petite, et son cadre est visible
const PARTAGE = { largeur: 1200, hauteur: 630, marge: 0.82, fond: [15, 17, 21], bande: [59, 130, 246] };
const rendreVuePartage = (stl) => rendreVueStl(stl, PARTAGE);

// ------------------------------------------------------------------ PNG

const TABLE_CRC = (() => {
  const t = new Int32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = TABLE_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function morceau(type, donnees) {
  const tete = Buffer.alloc(8);
  tete.writeUInt32BE(donnees.length, 0);
  tete.write(type, 4, 'latin1');
  const fin = Buffer.alloc(4);
  fin.writeUInt32BE(crc32(Buffer.concat([tete.subarray(4), donnees])), 0);
  return Buffer.concat([tete, donnees, fin]);
}

/** RGBA brut -> PNG. Chaque ligne est filtrée en Paeth : sur un rendu lisse, zlib y gagne beaucoup. */
function encoderPng(rgba, largeur, hauteur) {
  const parLigne = largeur * 4;
  const brut = Buffer.alloc((parLigne + 1) * hauteur);
  for (let y = 0; y < hauteur; y++) {
    const dep = y * (parLigne + 1);
    brut[dep] = 4;                                   // filtre Paeth
    for (let x = 0; x < parLigne; x++) {
      const v = rgba[y * parLigne + x];
      const gauche = x >= 4 ? rgba[y * parLigne + x - 4] : 0;
      const dessus = y > 0 ? rgba[(y - 1) * parLigne + x] : 0;
      const coin = x >= 4 && y > 0 ? rgba[(y - 1) * parLigne + x - 4] : 0;
      const p = gauche + dessus - coin;
      const pa = Math.abs(p - gauche); const pb = Math.abs(p - dessus); const pc = Math.abs(p - coin);
      const predit = pa <= pb && pa <= pc ? gauche : pb <= pc ? dessus : coin;
      brut[dep + 1 + x] = (v - predit) & 0xff;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largeur, 0);
  ihdr.writeUInt32BE(hauteur, 4);
  ihdr[8] = 8;                                       // 8 bits par canal
  ihdr[9] = 6;                                       // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    morceau('IHDR', ihdr),
    morceau('IDAT', zlib.deflateSync(brut, { level: 9 })),
    morceau('IEND', Buffer.alloc(0)),
  ]);
}

module.exports = { rendreVueStl, rendreVuePartage, LARGEUR, HAUTEUR, PARTAGE };
