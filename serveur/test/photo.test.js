'use strict';
// Nettoyage des photos déposées sur un projet (src/photo.js) : ce qui compte est qu'aucune métadonnée
// ne survive — une photo de téléphone porte les coordonnées GPS de l'endroit où elle a été prise.
//   npm test

const { test } = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { nettoyerPhoto, PhotoInvalide } = require('../src/photo');

// ---------------------------------------------------------------- images fabriquées à la main

const GPS = Buffer.from('Exif\0\0GPSLatitude 44.8378 GPSLongitude -0.5792', 'latin1');

function jpegAvecExif() {
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), Buffer.alloc(2), GPS]);
  app1.writeUInt16BE(GPS.length + 2, 2);
  const commentaire = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.alloc(2), Buffer.from('photo de Clément', 'latin1')]);
  commentaire.writeUInt16BE(commentaire.length - 2, 2);
  // SOF0 : 8 bits, 480 de haut, 640 de large, 1 composante
  const sof = Buffer.from([0xff, 0xc0, 0, 11, 8, 0x01, 0xe0, 0x02, 0x80, 1, 1, 0x11, 0]);
  const sos = Buffer.from([0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0]);
  const image = Buffer.from([0x12, 0x34, 0x56, 0x78, 0xff, 0xd9]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app1, commentaire, sof, sos, image]);
}

function bloc(nom, donnees) {
  const taille = Buffer.alloc(4);
  taille.writeUInt32BE(donnees.length);
  const corps = Buffer.concat([Buffer.from(nom, 'latin1'), donnees]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32 ? zlib.crc32(corps) : 0);
  return Buffer.concat([taille, corps, crc]);
}

function pngAvecExif() {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(640, 0);
  ihdr.writeUInt32BE(480, 4);
  ihdr[8] = 8; ihdr[9] = 2;                       // 8 bits, couleur vraie
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', ihdr),
    bloc('eXIf', GPS),
    bloc('tEXt', Buffer.from('Author\0Clement Avesque', 'latin1')),
    bloc('IDAT', Buffer.from([0x78, 0x9c, 0x63, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01])),
    bloc('IEND', Buffer.alloc(0)),
  ]);
}

function webpAvecExif() {
  const vp8x = Buffer.alloc(10);
  vp8x[0] = 0x08 | 0x04;                          // annonce EXIF et XMP
  vp8x.writeUIntLE(639, 4, 3);                    // largeur - 1
  vp8x.writeUIntLE(479, 7, 3);                    // hauteur - 1
  const morceau = (nom, donnees) => {
    const e = Buffer.alloc(8);
    e.write(nom, 0, 'latin1');
    e.writeUInt32LE(donnees.length, 4);
    return Buffer.concat(donnees.length % 2 ? [e, donnees, Buffer.from([0])] : [e, donnees]);
  };
  const corps = Buffer.concat([
    morceau('VP8X', vp8x),
    morceau('VP8L', Buffer.from([0x2f, 0x00, 0x00, 0x00, 0x00, 0x11, 0x22])),
    morceau('EXIF', GPS),
    morceau('XMP ', Buffer.from('<x:xmpmeta>Clément</x:xmpmeta>', 'utf8')),
  ]);
  const entete = Buffer.alloc(12);
  entete.write('RIFF', 0, 'latin1');
  entete.writeUInt32LE(4 + corps.length, 4);
  entete.write('WEBP', 8, 'latin1');
  return Buffer.concat([entete, corps]);
}

const contient = (buf, texte) => buf.includes(Buffer.from(texte, 'latin1'));

// ---------------------------------------------------------------- essais

test('photo : le JPEG garde son image, perd son EXIF et ses commentaires', () => {
  const avant = jpegAvecExif();
  assert.ok(contient(avant, 'GPSLatitude'), 'la photo de départ porte bien des coordonnées');
  const r = nettoyerPhoto(avant);
  assert.equal(r.type, 'image/jpeg');
  assert.deepEqual([r.largeur, r.hauteur], [640, 480]);
  assert.ok(!contient(r.octets, 'GPSLatitude'), 'coordonnées GPS retirées');
  assert.ok(!contient(r.octets, 'Exif'), 'segment EXIF retiré');
  assert.ok(!contient(r.octets, 'Clément'), 'commentaire d\'auteur retiré');
  assert.deepEqual([...r.octets.subarray(0, 2)], [0xff, 0xd8], 'reste un JPEG');
  assert.ok(contient(r.octets, '\x12\x34\x56\x78'), 'les données de l\'image sont intactes');
});

test('photo : le PNG garde ses pixels, perd eXIf et tEXt', () => {
  const r = nettoyerPhoto(pngAvecExif());
  assert.equal(r.type, 'image/png');
  assert.deepEqual([r.largeur, r.hauteur], [640, 480]);
  assert.ok(!contient(r.octets, 'GPSLatitude'));
  assert.ok(!contient(r.octets, 'Clement Avesque'));
  assert.ok(contient(r.octets, 'IHDR') && contient(r.octets, 'IDAT') && contient(r.octets, 'IEND'));
});

test('photo : le WebP perd EXIF et XMP, et ne les annonce plus', () => {
  const r = nettoyerPhoto(webpAvecExif());
  assert.equal(r.type, 'image/webp');
  assert.deepEqual([r.largeur, r.hauteur], [640, 480]);
  assert.ok(!contient(r.octets, 'GPSLatitude'));
  assert.ok(!contient(r.octets, 'xmpmeta'));
  // les drapeaux EXIF (0x08) et XMP (0x04) du bloc VP8X sont éteints : sinon un lecteur strict
  // chercherait des blocs qui n'existent plus
  const vp8x = r.octets.indexOf(Buffer.from('VP8X', 'latin1'));
  assert.equal(r.octets[vp8x + 8] & 0x0c, 0, 'VP8X n\'annonce plus de métadonnées');
  assert.equal(r.octets.readUInt32LE(4), r.octets.length - 8, 'la taille RIFF suit le fichier raccourci');
});

test('photo : ce qui n\'est pas une image acceptée est refusé', () => {
  assert.throws(() => nettoyerPhoto(Buffer.from('GIF89a' + 'x'.repeat(40))), PhotoInvalide);
  assert.throws(() => nettoyerPhoto(Buffer.from('<svg onload=alert(1)></svg>')), PhotoInvalide);
  assert.throws(() => nettoyerPhoto(Buffer.alloc(4)), PhotoInvalide);
  assert.throws(() => nettoyerPhoto(Buffer.alloc(5 * 1024 * 1024)), PhotoInvalide, 'trop gros');
});

test('photo : une image démesurée est refusée (plateau de 250 mm, pas une affiche)', () => {
  const grand = jpegAvecExif();
  const sof = grand.indexOf(Buffer.from([0xff, 0xc0]));
  grand.writeUInt16BE(9000, sof + 5);
  assert.throws(() => nettoyerPhoto(grand), PhotoInvalide);
});
