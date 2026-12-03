'use strict';
// Simplification d'un maillage STL par effondrement d'arêtes, avec la métrique d'erreur quadratique
// (Garland & Heckbert, 1997). Sert à alléger les fichiers trop lourds : espace disque, envois, aperçu 3D.
//
// Principe : on supprime un SOMMET, pas une face. Effondrer l'arête (u, v) en un seul sommet fait
// disparaître les deux triangles qui la partageaient : -2 faces, -1 sommet à chaque fois.
// Chaque sommet porte une matrice 4x4 symétrique Q qui accumule les plans de ses faces ; l'erreur d'un
// point p vaut p^T Q p, soit la somme des carrés de ses distances à ces plans. Le coût d'un effondrement
// est le minimum de cette erreur, atteint en résolvant un système 3x3 ; on effondre toujours l'arête la
// moins chère. Le relief est donc préservé : une arête au fond d'un cratère coûte cher et passe en dernier.
//
// L'arrêt se fait sur un budget d'écart (en mm), pas seulement sur une cible de faces : au-delà du budget
// on s'arrête, même si la cible n'est pas atteinte. Mieux vaut un fichier encore gros qu'une pièce déformée.
//
// /!\ Coûteux (plusieurs dizaines de secondes et quelques centaines de Mo sur un million de faces) :
// à lancer dans un processus séparé (voir scripts/simplifier-stl.js), jamais dans le serveur web.

const { lire, StlInvalide } = require('./stl');

// Deux sommets plus proches que ça sont le même point. Un STL ne partage pas ses sommets : chaque triangle
// répète ses trois coins, il faut les souder avant tout effondrement, sinon le maillage est une poussière
// de triangles sans voisins et aucune arête n'est effondrable.
const SOUDURE_MM = 1e-4;

// ------------------------------------------------------------------ soudure

// { pos: Float64Array(3*nv), idx: Int32Array(3*nf), nv, nf, degenerees }
function souder(n, sommet) {
  const cle = new Map();
  const pos = new Float64Array(n * 9);        // au pire 3 sommets distincts par triangle
  const idx = new Int32Array(n * 3);
  let nv = 0, nf = 0, degenerees = 0;
  const q = 1 / SOUDURE_MM;
  for (let i = 0; i < n; i++) {
    const t = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const p = sommet(i, k);
      const c = `${Math.round(p[0] * q)},${Math.round(p[1] * q)},${Math.round(p[2] * q)}`;
      let j = cle.get(c);
      if (j === undefined) {
        j = nv++;
        cle.set(c, j);
        pos[j * 3] = p[0]; pos[j * 3 + 1] = p[1]; pos[j * 3 + 2] = p[2];
      }
      t[k] = j;
    }
    // triangle dégénéré (deux coins confondus) : il ne porte aucune surface, on le jette
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) { degenerees++; continue; }
    idx[nf * 3] = t[0]; idx[nf * 3 + 1] = t[1]; idx[nf * 3 + 2] = t[2];
    nf++;
  }
  return { pos: pos.subarray(0, nv * 3), idx: idx.subarray(0, nf * 3), nv, nf, degenerees };
}

// ------------------------------------------------------------------ quadriques

// Q symétrique 4x4 d'un plan [a,b,c,d], rangée en 10 nombres :
// 0:aa 1:ab 2:ac 3:ad 4:bb 5:bc 6:bd 7:cc 8:cd 9:dd
function quadriques(pos, idx, nv, nf) {
  const Q = new Float64Array(nv * 10);
  const poids = new Float64Array(nv);   // aire totale incidente : sert a ramener le cout a une distance
  for (let f = 0; f < nf; f++) {
    const a = idx[f * 3], b = idx[f * 3 + 1], c = idx[f * 3 + 2];
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const ux = pos[b * 3] - ax, uy = pos[b * 3 + 1] - ay, uz = pos[b * 3 + 2] - az;
    const vx = pos[c * 3] - ax, vy = pos[c * 3 + 1] - ay, vz = pos[c * 3 + 2] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const aire2 = Math.hypot(nx, ny, nz);
    if (aire2 < 1e-20) continue;
    nx /= aire2; ny /= aire2; nz /= aire2;
    const d = -(nx * ax + ny * ay + nz * az);
    // pondéré par l'aire : une grande face pèse plus qu'une petite dans l'erreur
    const w = aire2 / 2;
    const k = [nx * nx, nx * ny, nx * nz, nx * d, ny * ny, ny * nz, ny * d, nz * nz, nz * d, d * d];
    for (const s of [a, b, c]) { poids[s] += w; for (let j = 0; j < 10; j++) Q[s * 10 + j] += w * k[j]; }
  }
  return { Q, poids };
}

const erreur = (Q, o, x, y, z) =>
  Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x
  + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y
  + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9];

// position qui minimise p^T Q p : résout le système 3x3 formé des dérivées. Renvoie null si singulier
// (sommet sur une arête vive ou un plan unique : pas de minimum isolé, on retombe sur les candidats simples).
function optimum(q) {
  const [a, b, c, d, e, f, g, h, i] = [q[0], q[1], q[2], q[1], q[4], q[5], q[2], q[5], q[7]];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-12) return null;
  const [r0, r1, r2] = [-q[3], -q[6], -q[8]];
  return [
    (r0 * (e * i - f * h) - b * (r1 * i - f * r2) + c * (r1 * h - e * r2)) / det,
    (a * (r1 * i - f * r2) - r0 * (d * i - f * g) + c * (d * r2 - r1 * g)) / det,
    (a * (e * r2 - r1 * h) - b * (d * r2 - r1 * g) + r0 * (d * h - e * g)) / det,
  ];
}

// ------------------------------------------------------------------ tas binaire (coût croissant)

class Tas {
  constructor(cap) {
    this.u = new Int32Array(cap); this.v = new Int32Array(cap);
    this.c = new Float64Array(cap); this.s = new Int32Array(cap);
    this.n = 0; this.cap = cap;
  }
  pousser(u, v, c, s) {
    if (this.n === this.cap) {
      if (this.cap > 24e6) return false;                      // garde-fou mémoire
      const nc = Math.min(this.cap * 2, 24e6 + 1);
      for (const nom of ['u', 'v', 's']) { const t = new Int32Array(nc); t.set(this[nom]); this[nom] = t; }
      const t = new Float64Array(nc); t.set(this.c); this.c = t;
      this.cap = nc;
    }
    let i = this.n++;
    this.u[i] = u; this.v[i] = v; this.c[i] = c; this.s[i] = s;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.c[p] <= this.c[i]) break;
      this.echanger(p, i); i = p;
    }
    return true;
  }
  echanger(i, j) {
    for (const nom of ['u', 'v', 'c', 's']) { const t = this[nom][i]; this[nom][i] = this[nom][j]; this[nom][j] = t; }
  }
  retirer() {
    if (!this.n) return null;
    const haut = { u: this.u[0], v: this.v[0], c: this.c[0], s: this.s[0] };
    this.n--;
    if (this.n) {
      for (const nom of ['u', 'v', 'c', 's']) this[nom][0] = this[nom][this.n];
      let i = 0;
      for (;;) {
        const g = i * 2 + 1, d = g + 1;
        let m = i;
        if (g < this.n && this.c[g] < this.c[m]) m = g;
        if (d < this.n && this.c[d] < this.c[m]) m = d;
        if (m === i) break;
        this.echanger(m, i); i = m;
      }
    }
    return haut;
  }
}

// ------------------------------------------------------------------ simplification

/**
 * Simplifie un maillage soudé. Modifie pos/idx sur place ; les faces supprimées sont marquées mortes.
 * cible    : nombre de faces visé (0 = pas de cible, on va jusqu'au budget)
 * ecartMax : écart maximal toléré, en mm. L'effondrement s'arrête dès que le moins cher le dépasse.
 */
function reduire({ pos, idx, nv, nf }, { cible = 0, ecartMax = 0.05 } = {}) {
  const { Q, poids } = quadriques(pos, idx, nv, nf);
  const mortF = new Uint8Array(nf);
  const mortV = new Uint8Array(nv);
  const ver = new Int32Array(nv);                 // version d'un sommet : invalide les entrées du tas
  const faces = Array.from({ length: nv }, () => []);
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) faces[idx[f * 3 + k]].push(f);

  // Le coût brut est une somme de carrés de distances pondérée par les aires (mm^4). Divisé par l'aire
  // totale incidente il redevient un carré de distance : sa racine est un écart moyen en mm, comparable
  // au budget. Sans cette normalisation le seuil n'a aucun sens dimensionnel.

  const cout = (u, v) => {
    const q = new Float64Array(10);
    for (let j = 0; j < 10; j++) q[j] = Q[u * 10 + j] + Q[v * 10 + j];
    const candidats = [];
    const o = optimum(q);
    // l'optimum quadratique peut tomber loin hors de la surface et faire GROSSIR la piece (boite
    // englobante elargie de 0,4 mm sur un taquet de 5 mm lors des essais). On ne le garde que s'il reste
    // dans le voisinage immediat de l'arete : la piece ne peut alors plus depasser son enveloppe d'origine.
    if (o) {
      const lx = pos[v * 3] - pos[u * 3], ly = pos[v * 3 + 1] - pos[u * 3 + 1], lz = pos[v * 3 + 2] - pos[u * 3 + 2];
      const len = Math.hypot(lx, ly, lz) || 1e-9;
      const du = Math.hypot(o[0] - pos[u * 3], o[1] - pos[u * 3 + 1], o[2] - pos[u * 3 + 2]);
      const dv = Math.hypot(o[0] - pos[v * 3], o[1] - pos[v * 3 + 1], o[2] - pos[v * 3 + 2]);
      if (du <= len && dv <= len) candidats.push(o);
    }
    candidats.push([pos[u * 3], pos[u * 3 + 1], pos[u * 3 + 2]]);
    candidats.push([pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]);
    candidats.push([(pos[u * 3] + pos[v * 3]) / 2, (pos[u * 3 + 1] + pos[v * 3 + 1]) / 2,
      (pos[u * 3 + 2] + pos[v * 3 + 2]) / 2]);
    let meilleur = null, min = Infinity;
    for (const p of candidats) {
      const e = erreur(q, 0, p[0], p[1], p[2]);
      if (e < min) { min = e; meilleur = p; }
    }
    const pd = poids[u] + poids[v];
    return { c: Math.sqrt(Math.max(0, min) / (pd > 0 ? pd : 1)), p: meilleur };   // ecart en mm
  };

  const tas = new Tas(Math.max(1024, nf * 2));
  const vues = new Set();
  for (let f = 0; f < nf; f++) {
    for (let k = 0; k < 3; k++) {
      let a = idx[f * 3 + k], b = idx[f * 3 + (k + 1) % 3];
      if (a > b) { const t = a; a = b; b = t; }
      const c = a * nv + b;
      if (vues.has(c)) continue;
      vues.add(c);
      const r = cout(a, b);
      tas.pousser(a, b, r.c, 0);
    }
  }
  vues.clear();

  const anneau = (s) => {
    const r = new Set();
    for (const f of faces[s]) {
      if (mortF[f]) continue;
      for (let k = 0; k < 3; k++) { const w = idx[f * 3 + k]; if (w !== s) r.add(w); }
    }
    return r;
  };

  let vivantes = nf, effondrements = 0, ecartVu = 0, arret = 'cible';
  while (vivantes > (cible || 0)) {
    const e = tas.retirer();
    if (!e) { arret = 'plus d arete'; break; }
    const { u, v } = e;
    if (mortV[u] || mortV[v]) continue;
    if (e.s !== ver[u] + ver[v]) continue;                    // entrée périmée
    if (e.c > ecartMax) { arret = 'budget d ecart atteint'; break; }

    // condition de lien : les deux voisinages ne doivent partager que les sommets opposés à l'arête,
    // sinon l'effondrement pince la surface ou crée un trou.
    const au = anneau(u), av = anneau(v);
    const communs = [...au].filter((w) => av.has(w));
    const partagees = faces[u].filter((f) => !mortF[f] && faces[v].includes(f));
    if (communs.length !== partagees.length) continue;

    const p = e.c === 0 ? [pos[u * 3], pos[u * 3 + 1], pos[u * 3 + 2]] : cout(u, v).p;

    // pas de retournement de normale sur les faces qui survivent
    let retourne = false;
    for (const s of [u, v]) {
      for (const f of faces[s]) {
        if (mortF[f] || partagees.includes(f)) continue;
        const t = [idx[f * 3], idx[f * 3 + 1], idx[f * 3 + 2]];
        const avant = normale(pos, t, -1, null);
        const apres = normale(pos, t, u === s || v === s ? s : -1, p, u, v);
        if (avant && apres && (avant[0] * apres[0] + avant[1] * apres[1] + avant[2] * apres[2]) < 0) { retourne = true; break; }
      }
      if (retourne) break;
    }
    if (retourne) continue;

    // --- effondrement ---
    pos[u * 3] = p[0]; pos[u * 3 + 1] = p[1]; pos[u * 3 + 2] = p[2];
    for (let j = 0; j < 10; j++) Q[u * 10 + j] += Q[v * 10 + j];
    for (const f of partagees) { if (!mortF[f]) { mortF[f] = 1; vivantes--; } }
    for (const f of faces[v]) {
      if (mortF[f]) continue;
      for (let k = 0; k < 3; k++) if (idx[f * 3 + k] === v) idx[f * 3 + k] = u;
      faces[u].push(f);
    }
    faces[v] = [];
    mortV[v] = 1;
    ver[u]++; ver[v]++;
    effondrements++;
    if (e.c > ecartVu) ecartVu = e.c;

    for (const w of anneau(u)) {
      if (mortV[w]) continue;
      ver[w]++;
      const r = cout(u, w);
      if (!tas.pousser(u, w, r.c, ver[u] + ver[w])) { arret = 'memoire'; break; }
    }
  }

  return { vivantes, effondrements, ecartEstime: ecartVu, arret, mortF };
}

// normale d'une face, éventuellement en remplaçant u et v par p
function normale(pos, t, _s, p, u, v) {
  const pt = (i) => (p && (i === u || i === v) ? p : [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
  const [a, b, c] = [pt(t[0]), pt(t[1]), pt(t[2])];
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const l = Math.hypot(n[0], n[1], n[2]);
  return l < 1e-20 ? null : [n[0] / l, n[1] / l, n[2] / l];
}

// ------------------------------------------------------------------ sortie

function ecrireStl(pos, idx, mortF, nf, titre) {
  let vivantes = 0;
  for (let f = 0; f < nf; f++) if (!mortF[f]) vivantes++;
  const out = Buffer.alloc(84 + vivantes * 50);
  out.write(String(titre || 'simplifie').slice(0, 79), 0, 'latin1');
  out.writeUInt32LE(vivantes, 80);
  let j = 0;
  for (let f = 0; f < nf; f++) {
    if (mortF[f]) continue;
    const o = 84 + j * 50;                                     // normale à 0 : recalculée par le slicer
    for (let k = 0; k < 3; k++) {
      const s = idx[f * 3 + k];
      for (let d = 0; d < 3; d++) out.writeFloatLE(pos[s * 3 + d], o + 12 + k * 12 + d * 4);
    }
    j++;
  }
  return out;
}

/**
 * STL (binaire ou texte) -> { buffer, stats }. Ne simplifie que si le maillage dépasse `seuil` faces.
 * stats : { trianglesAvant, trianglesApres, ecartEstime, arret, simplifie }
 */
function simplifierStl(buf, { seuil = 300000, cible = 0, ecartMax = 0.05 } = {}) {
  const { n, sommet } = lire(buf);
  if (n <= seuil) return { buffer: buf, stats: { trianglesAvant: n, trianglesApres: n, simplifie: false } };
  const m = souder(n, sommet);
  if (!m.nf) throw new StlInvalide('maillage vide après soudure');
  const r = reduire(m, { cible: cible || Math.floor(seuil * 0.8), ecartMax });
  return {
    buffer: ecrireStl(m.pos, m.idx, r.mortF, m.nf, `simplifie ${m.nf}->${r.vivantes} faces`),
    stats: {
      trianglesAvant: n, sommetsSoudes: m.nv, degenerees: m.degenerees,
      trianglesApres: r.vivantes, effondrements: r.effondrements,
      ecartEstime: r.ecartEstime, arret: r.arret, simplifie: true,
    },
  };
}

module.exports = { simplifierStl, souder, reduire, ecrireStl, quadriques, SOUDURE_MM };
