'use strict';
// La vue d'une pièce, dessinée à partir de son STL (src/vue-stl.js).
//
// Les images ne se relisent pas à l'œil dans un test : le décodeur PNG minimal ci-dessous les rouvre
// pixel par pixel. Il vérifie aussi les sommes de contrôle avec zlib.crc32 (celui de node, pas le mien) :
// un PNG dont les CRC sont faux s'affiche encore chez moi et nulle part ailleurs.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { rendreVueStl, rendreVuePartage, LARGEUR, HAUTEUR, PARTAGE } = require('../src/vue-stl');
const { StlInvalide } = require('../src/stl');

// pavé binaire de x * y * z mm (12 triangles), posé en 0
function pave(x, y, z) {
  const s = [[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0], [0, 0, z], [x, 0, z], [x, y, z], [0, y, z]];
  const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4],
    [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  const buf = Buffer.alloc(84 + faces.length * 50);
  buf.writeUInt32LE(faces.length, 80);
  faces.forEach((f, i) => f.forEach((v, k) => s[v].forEach((c, d) => buf.writeFloatLE(c, 84 + i * 50 + 12 + k * 12 + d * 4))));
  return buf;
}

function lirePng(png) {
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'signature PNG');
  let i = 8;
  let tete = null;
  const donnees = [];
  while (i < png.length) {
    const taille = png.readUInt32BE(i);
    const type = png.toString('latin1', i + 4, i + 8);
    const corps = png.subarray(i + 8, i + 8 + taille);
    assert.equal(png.readUInt32BE(i + 8 + taille), zlib.crc32(png.subarray(i + 4, i + 8 + taille)), `CRC du bloc ${type}`);
    if (type === 'IHDR') tete = { largeur: corps.readUInt32BE(0), hauteur: corps.readUInt32BE(4), bits: corps[8], type: corps[9] };
    if (type === 'IDAT') donnees.push(corps);
    i += 12 + taille;
  }
  assert.equal(tete.bits, 8);
  assert.equal(tete.type, 6, 'RGBA');
  const brut = zlib.inflateSync(Buffer.concat(donnees));
  const parLigne = tete.largeur * 4;
  assert.equal(brut.length, (parLigne + 1) * tete.hauteur, 'une ligne filtrée par rangée de pixels');
  const px = new Uint8Array(parLigne * tete.hauteur);
  for (let y = 0; y < tete.hauteur; y++) {
    const filtre = brut[y * (parLigne + 1)];
    for (let x = 0; x < parLigne; x++) {
      const v = brut[y * (parLigne + 1) + 1 + x];
      const gauche = x >= 4 ? px[y * parLigne + x - 4] : 0;
      const dessus = y > 0 ? px[(y - 1) * parLigne + x] : 0;
      const coin = x >= 4 && y > 0 ? px[(y - 1) * parLigne + x - 4] : 0;
      let predit = 0;
      if (filtre === 4) {
        const p = gauche + dessus - coin;
        const pa = Math.abs(p - gauche); const pb = Math.abs(p - dessus); const pc = Math.abs(p - coin);
        predit = pa <= pb && pa <= pc ? gauche : pb <= pc ? dessus : coin;
      } else {
        assert.equal(filtre, 0, `filtre ${filtre} non prévu`);
      }
      px[y * parLigne + x] = (v + predit) & 0xff;
    }
  }
  return { ...tete, px, pixel: (x, y) => [...px.subarray((y * tete.largeur + x) * 4, (y * tete.largeur + x) * 4 + 4)] };
}

test('vue : un PNG relisible, à la taille annoncée, la pièce au milieu et le fond transparent', () => {
  const img = lirePng(rendreVueStl(pave(40, 40, 40)));
  assert.equal(img.largeur, LARGEUR);
  assert.equal(img.hauteur, HAUTEUR);
  assert.equal(img.pixel(Math.round(LARGEUR / 2), Math.round(HAUTEUR / 2))[3], 255, 'la pièce occupe le centre');
  for (const [x, y] of [[0, 0], [LARGEUR - 1, 0], [0, HAUTEUR - 1], [LARGEUR - 1, HAUTEUR - 1]]) {
    assert.equal(img.pixel(x, y)[3], 0, `coin (${x}, ${y}) transparent : pas de cadre autour de l'image`);
  }

  // la pièce remplit le cadre sans le toucher : une marge, mais pas la moitié de l'image
  let haut = HAUTEUR; let bas = 0; let gauche = LARGEUR; let droite = 0;
  for (let y = 0; y < HAUTEUR; y++) {
    for (let x = 0; x < LARGEUR; x++) {
      if (img.pixel(x, y)[3] > 8) {
        if (y < haut) haut = y;
        if (y > bas) bas = y;
        if (x < gauche) gauche = x;
        if (x > droite) droite = x;
      }
    }
  }
  assert.ok(haut > 1 && gauche > 1 && bas < HAUTEUR - 2 && droite < LARGEUR - 2, `marge gardée (${gauche},${haut})-(${droite},${bas})`);
  assert.ok(bas - haut > HAUTEUR * 0.8, `la pièce occupe la hauteur : ${bas - haut} px sur ${HAUTEUR}`);
});

test('vue : les trois faces d\'un cube sortent dans trois gris différents (la lumière éclaire)', () => {
  const img = lirePng(rendreVueStl(pave(40, 40, 40)));
  // les pixels d'une arete melangent deux faces : on ne garde que les teintes qui couvrent une vraie surface
  const compte = new Map();
  let opaques = 0;
  for (let y = 0; y < HAUTEUR; y += 3) {
    for (let x = 0; x < LARGEUR; x += 3) {
      const p = img.pixel(x, y);
      if (p[3] !== 255) continue;
      opaques++;
      compte.set(p[0], (compte.get(p[0]) || 0) + 1);
    }
  }
  const gris = [...compte].filter(([, n]) => n > opaques * 0.05).map(([v]) => v).sort((a, b) => a - b);
  assert.equal(gris.length, 3, `trois faces visibles, trois teintes : ${gris}`);
  const [sombre, , clair] = gris;
  assert.ok(clair - sombre > 60, 'le relief se voit : du simple au double entre la face du dessus et celle de l\'ombre');
});

test('vue : une pièce plate garde son épaisseur de zéro sans faire planter le rendu', () => {
  // un carré sans épaisseur : vu de trois-quarts il reste une surface, donc une image
  const img = lirePng(rendreVueStl(pave(50, 50, 0)));
  assert.equal(img.pixel(Math.round(LARGEUR / 2), Math.round(HAUTEUR / 2))[3], 255);
});

test('vue : un fichier qui n\'est pas un STL est refusé, pas dessiné', () => {
  assert.throws(() => rendreVueStl(Buffer.alloc(200)), StlInvalide);
  assert.throws(() => rendreVueStl(Buffer.from('ceci n\'est pas un STL')), StlInvalide);
});

test('vue de partage : rien de transparent, le format des réseaux, le bandeau du site', () => {
  const img = lirePng(rendreVuePartage(pave(40, 40, 40)));
  assert.equal(img.largeur, PARTAGE.largeur);
  assert.equal(img.hauteur, PARTAGE.hauteur, '1,91:1 : le format que les réseaux découpent le moins');

  // les réseaux aplatissent la transparence sur du blanc, où une pièce claire disparaîtrait : il ne doit
  // pas rester un seul pixel transparent dans cette image-là
  for (let y = 0; y < img.hauteur; y += 7) {
    for (let x = 0; x < img.largeur; x += 7) {
      assert.equal(img.pixel(x, y)[3], 255, `pixel (${x}, ${y}) opaque`);
    }
  }
  assert.deepEqual(img.pixel(600, 2).slice(0, 3), PARTAGE.bande, 'bandeau en haut, comme l\'image d\'accueil');
  assert.deepEqual(img.pixel(3, Math.round(PARTAGE.hauteur / 2)).slice(0, 3), PARTAGE.fond, 'la pièce ne touche pas le bord');
});

test('vue : deux rendus du même fichier donnent exactement la même image (cache sûr)', () => {
  const stl = pave(30, 20, 10);
  assert.ok(rendreVueStl(stl).equals(rendreVueStl(stl)), 'rendu déterministe');
});
