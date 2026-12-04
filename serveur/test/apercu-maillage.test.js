'use strict';
// Maillage allege pour les vignettes de la galerie : il doit alleger un maillage SUR-MAILLE, garder la
// forme, et ne jamais rendre un fichier illisible ou vide — une vignette ratee vaut mieux qu'un plantage.
//
// Deux entrees d'essai, parce que ce qu'on gagne depend du sur-maillage et pas du nombre de triangles :
//  - un relief finement maille (triangles bien plus petits qu'une cellule) : doit fondre ;
//  - une sphere a 170 segments (triangles deja plus gros qu'une cellule) : ne doit presque rien perdre,
//    et c'est la bonne reponse. On y verifie plutot que la forme est conservee.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reduirePourApercu, SEUIL_OCTETS } = require('../src/apercu-maillage');
const { analyserStl, lire, StlInvalide } = require('../src/stl');

function binaire(faces) {
  const b = Buffer.alloc(84 + faces.length * 50);
  b.writeUInt32LE(faces.length, 80);
  faces.forEach((f, i) => f.forEach((s, k) => s.forEach((v, d) => b.writeFloatLE(v, 84 + i * 50 + 12 + k * 12 + d * 4))));
  return b;
}

// relief ondule de `cote` mm, maille en m x m carreaux : 2*m*m triangles, tres fins devant une cellule
function relief(m = 300, cote = 100, amplitude = 3) {
  const p = (i, j) => [(i / m) * cote, (j / m) * cote,
    amplitude * Math.sin((i / m) * 6) * Math.cos((j / m) * 6)];
  const faces = [];
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < m; j++) {
      faces.push([p(i, j), p(i + 1, j), p(i + 1, j + 1)], [p(i, j), p(i + 1, j + 1), p(i, j + 1)]);
    }
  }
  return binaire(faces);
}

// sphere UV fermee de rayon r
function sphere(r = 60, m = 170, n = 170) {
  const p = (i, j) => {
    const th = (i / m) * Math.PI;
    const ph = (j / n) * 2 * Math.PI;
    return [r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph), r * Math.cos(th)];
  };
  const faces = [];
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      faces.push([p(i, j), p(i + 1, j), p(i + 1, j + 1)], [p(i, j), p(i + 1, j + 1), p(i, j + 1)]);
    }
  }
  return binaire(faces);
}

const CUBE = (c) => {
  const s = [[0, 0, 0], [c, 0, 0], [c, c, 0], [0, c, 0], [0, 0, c], [c, 0, c], [c, c, c], [0, c, c]];
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return binaire(f.map((t) => t.map((v) => s[v])));
};

test('petit fichier : rendu tel quel, octet pour octet', () => {
  const c = CUBE(20);
  assert.ok(c.length < SEUIL_OCTETS, 'le cube d essai est bien sous le seuil');
  assert.equal(reduirePourApercu(c), c, 'meme tampon : aucun calcul inutile');
});

test('maillage sur-maille : fond, et reste un STL valide', () => {
  const s = relief();
  assert.ok(s.length > SEUIL_OCTETS, `le relief d essai depasse le seuil (${s.length} octets)`);
  const avant = analyserStl(s);
  const r = reduirePourApercu(s);
  const apres = analyserStl(r);

  assert.ok(r.length < s.length / 8, `au moins 8 fois plus leger (${s.length} -> ${r.length})`);
  assert.ok(apres.triangles > 2000, `il reste de quoi reconnaitre la forme (${apres.triangles} triangles)`);
  assert.equal(apres.degenerees, 0, 'aucun triangle plat produit');
  // la grille fait 96 cellules sur la plus grande dimension : l ecart ne peut pas depasser quelques cellules
  const cellule = Math.max(...avant.dims) / 96;
  apres.dims.forEach((d, i) => {
    assert.ok(Math.abs(d - avant.dims[i]) < 3 * cellule,
      `dimension ${i} conservee : ${avant.dims[i].toFixed(2)} -> ${d.toFixed(2)} mm`);
  });
});

test('maillage deja grossier : presque rien retire, et la forme est intacte', () => {
  const s = sphere();
  assert.ok(s.length > SEUIL_OCTETS, 'la sphere d essai depasse le seuil');
  const r = reduirePourApercu(s);
  assert.ok(r.length <= s.length, 'jamais plus lourd que l entree');

  const v = analyserStl(r).volume;
  const theorique = (4 / 3) * Math.PI * 60 ** 3;
  assert.ok(Math.abs(v / theorique - 1) < 0.08,
    `volume conserve a 8 % pres (${Math.round(v)} contre ${Math.round(theorique)} mm3)`);
});

test('STL texte volumineux : accepte, rendu en binaire', () => {
  const s = relief(100);                       // 20 000 triangles -> plusieurs Mo une fois ecrits en texte
  const { n, sommet } = lire(s);
  const l = ['solid essai'];
  for (let i = 0; i < n; i++) {
    l.push('facet normal 0 0 0', '  outer loop');
    for (let k = 0; k < 3; k++) l.push(`    vertex ${sommet(i, k).join(' ')}`);
    l.push('  endloop', 'endfacet');
  }
  l.push('endsolid essai');
  const texte = Buffer.from(`${l.join('\n')}\n`, 'latin1');
  assert.ok(texte.length > SEUIL_OCTETS, `le STL texte depasse le seuil (${texte.length} octets)`);

  const r = reduirePourApercu(texte);
  assert.ok(r.length < texte.length, 'plus leger que le texte');
  assert.equal(r.readUInt32LE(80) * 50 + 84, r.length, 'c est bien un STL binaire');
  assert.ok(analyserStl(r).triangles > 500);
});

test('coordonnee non finie : refuse, pas de maillage de travers', () => {
  // NaN n entre dans aucun min ni max : il doit etre vu sommet par sommet, pas sur l encombrement
  const s = relief();
  s.writeFloatLE(Number.NaN, 84 + 12);
  assert.throws(() => reduirePourApercu(s), StlInvalide);
  const t = relief();
  t.writeFloatLE(Number.POSITIVE_INFINITY, 84 + 50 * 500 + 12);
  assert.throws(() => reduirePourApercu(t), StlInvalide);
});

test('piece parfaitement plate : rendue telle quelle plutot que videe', () => {
  // toutes les faces dans le plan z = 0 : la grille ecrase une dimension entiere
  const f = [];
  for (let i = 0; i < 45000; i++) {
    const x = (i % 300) * 0.4;
    const y = Math.floor(i / 300) * 0.4;
    f.push([[x, y, 0], [x + 0.4, y, 0], [x, y + 0.4, 0]]);
  }
  const plat = binaire(f);
  assert.ok(plat.length > SEUIL_OCTETS);
  const r = reduirePourApercu(plat);
  assert.ok(r.length > 84, 'un fichier non vide est rendu');
  assert.ok(r.readUInt32LE(80) > 0, 'il reste des triangles');
});
