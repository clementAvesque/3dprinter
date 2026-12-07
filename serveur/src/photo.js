'use strict';
// Photo d'un projet publié : vérifier le format, lire les dimensions, et RETIRER les métadonnées.
//
// Une photo prise au téléphone contient l'EXIF : marque de l'appareil, date, et très souvent les
// coordonnées GPS — donc l'adresse du domicile de celui qui a photographié sa pièce. La galerie est
// publique : ces octets ne doivent jamais arriver sur le disque, encore moins être servis.
//
// Le site réencode déjà la photo dans un canevas avant de l'envoyer (ce qui supprime tout), mais rien
// n'oblige un client à passer par le site : la requête peut être fabriquée à la main. Le nettoyage est
// donc fait ici, côté serveur, et c'est lui qui fait foi.
//
// Aucune dépendance : on ne décode pas l'image, on relit sa structure (segments JPEG, blocs PNG, blocs
// RIFF du WebP) et on recopie ce qui est nécessaire à l'affichage, rien d'autre.

class PhotoInvalide extends Error {}

const MAX_OCTETS = 4 * 1024 * 1024;        // au-delà, c'est une photo brute d'appareil : à réduire avant
const MAX_COTE = 6000;                     // px : garde-fou contre une image absurde (bombe de décompression)

// ---------------------------------------------------------------- JPEG

// Segments jetés : APP0 à APP15 (FFE0-FFEF : EXIF, XMP, ICC, vignette Flashpix...) et les commentaires.
// Tout le reste est recopié tel quel ; à partir de SOS, l'image compressée est copiée d'un bloc.
function jpeg(buf) {
  const sortie = [Buffer.from([0xff, 0xd8])];
  let largeur = 0;
  let hauteur = 0;
  let i = 2;
  while (i + 1 < buf.length) {
    if (buf[i] !== 0xff) throw new PhotoInvalide('JPEG abîmé');
    const marqueur = buf[i + 1];
    if (marqueur === 0xd8 || marqueur === 0x01 || (marqueur >= 0xd0 && marqueur <= 0xd7)) { i += 2; continue; }
    if (marqueur === 0xd9) break;                               // fin d'image
    if (i + 3 >= buf.length) throw new PhotoInvalide('JPEG tronqué');
    const taille = buf.readUInt16BE(i + 2);
    if (taille < 2 || i + 2 + taille > buf.length) throw new PhotoInvalide('JPEG tronqué');
    // dimensions : en-tête de trame (SOF), tous sauf les marqueurs de table (C4, C8, CC)
    if (marqueur >= 0xc0 && marqueur <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marqueur)) {
      hauteur = buf.readUInt16BE(i + 5);
      largeur = buf.readUInt16BE(i + 7);
    }
    const jete = (marqueur >= 0xe0 && marqueur <= 0xef) || marqueur === 0xfe;
    if (!jete) sortie.push(buf.subarray(i, i + 2 + taille));
    i += 2 + taille;
    if (marqueur === 0xda) { sortie.push(buf.subarray(i)); i = buf.length; break; }   // données compressées
  }
  if (!largeur || !hauteur) throw new PhotoInvalide('JPEG sans dimensions');
  return { octets: Buffer.concat(sortie), type: 'image/jpeg', ext: 'jpg', largeur, hauteur };
}

// ---------------------------------------------------------------- PNG

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// Blocs gardés : ceux dont l'affichage a besoin. Tout le reste est jeté, y compris eXIf, tEXt, zTXt,
// iTXt et tIME — c'est là que se logent les coordonnées GPS et les noms d'auteur.
const PNG_GARDES = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'pHYs', 'bKGD']);

function png(buf) {
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) throw new PhotoInvalide('PNG abîmé');
  const sortie = [PNG_SIGNATURE];
  let largeur = 0;
  let hauteur = 0;
  let i = 8;
  while (i + 8 <= buf.length) {
    const taille = buf.readUInt32BE(i);
    const nom = buf.toString('latin1', i + 4, i + 8);
    const fin = i + 12 + taille;
    if (taille > buf.length || fin > buf.length) throw new PhotoInvalide('PNG tronqué');
    if (nom === 'IHDR') {
      largeur = buf.readUInt32BE(i + 8);
      hauteur = buf.readUInt32BE(i + 12);
    }
    // un bloc inconnu dont le nom commence par une majuscule est « critique » : l'image ne s'affiche pas
    // sans lui, et on ne sait pas ce qu'il contient -> on refuse plutôt que de rendre un fichier cassé
    if (!PNG_GARDES.has(nom) && nom[0] === nom[0].toUpperCase()) throw new PhotoInvalide(`PNG : bloc ${nom} inconnu`);
    if (PNG_GARDES.has(nom)) sortie.push(buf.subarray(i, fin));
    i = fin;
    if (nom === 'IEND') break;
  }
  if (!largeur || !hauteur) throw new PhotoInvalide('PNG sans dimensions');
  return { octets: Buffer.concat(sortie), type: 'image/png', ext: 'png', largeur, hauteur };
}

// ---------------------------------------------------------------- WebP (conteneur RIFF)

// Blocs jetés : EXIF et XMP. S'il y a un en-tête étendu (VP8X), ses drapeaux annoncent ces blocs :
// il faut les éteindre, sinon un lecteur strict cherche des blocs qui ne sont plus là.
const WEBP_JETES = new Set(['EXIF', 'XMP ']);

function webp(buf) {
  if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') {
    throw new PhotoInvalide('WebP abîmé');
  }
  const blocs = [];
  let largeur = 0;
  let hauteur = 0;
  let i = 12;
  while (i + 8 <= buf.length) {
    const nom = buf.toString('latin1', i, i + 4);
    const taille = buf.readUInt32LE(i + 4);
    const fin = i + 8 + taille + (taille % 2);                  // les blocs sont alignés sur un octet pair
    if (taille > buf.length || i + 8 + taille > buf.length) throw new PhotoInvalide('WebP tronqué');
    const donnees = buf.subarray(i + 8, i + 8 + taille);
    if (nom === 'VP8X' && taille >= 10) {
      largeur = 1 + (donnees[4] | (donnees[5] << 8) | (donnees[6] << 16));
      hauteur = 1 + (donnees[7] | (donnees[8] << 8) | (donnees[9] << 16));
      const copie = Buffer.from(donnees);
      copie[0] &= ~0x0c;                                        // éteint les drapeaux EXIF (0x08) et XMP (0x04)
      blocs.push({ nom, donnees: copie });
    } else if (nom === 'VP8 ' && taille >= 10) {
      if (donnees.toString('latin1', 3, 6) !== '\x9d\x01\x2a') throw new PhotoInvalide('WebP abîmé');
      if (!largeur) { largeur = donnees.readUInt16LE(6) & 0x3fff; hauteur = donnees.readUInt16LE(8) & 0x3fff; }
      blocs.push({ nom, donnees });
    } else if (nom === 'VP8L' && taille >= 5) {
      const b = donnees.readUInt32LE(1);
      if (!largeur) { largeur = 1 + (b & 0x3fff); hauteur = 1 + ((b >> 14) & 0x3fff); }
      blocs.push({ nom, donnees });
    } else if (!WEBP_JETES.has(nom)) {
      blocs.push({ nom, donnees });
    }
    i = fin;
  }
  if (!largeur || !hauteur) throw new PhotoInvalide('WebP sans dimensions');
  const corps = [];
  for (const b of blocs) {
    const entete = Buffer.alloc(8);
    entete.write(b.nom, 0, 'latin1');
    entete.writeUInt32LE(b.donnees.length, 4);
    corps.push(entete, b.donnees);
    if (b.donnees.length % 2) corps.push(Buffer.from([0]));
  }
  const donnees = Buffer.concat(corps);
  const entete = Buffer.alloc(12);
  entete.write('RIFF', 0, 'latin1');
  entete.writeUInt32LE(4 + donnees.length, 4);
  entete.write('WEBP', 8, 'latin1');
  return { octets: Buffer.concat([entete, donnees]), type: 'image/webp', ext: 'webp', largeur, hauteur };
}

// ---------------------------------------------------------------- entrée

/**
 * Photo déposée -> photo propre, prête à écrire sur le disque.
 * Rend { octets, type, ext, largeur, hauteur }. Lève PhotoInvalide si ce n'est pas une image acceptée.
 */
function nettoyerPhoto(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) throw new PhotoInvalide('fichier vide');
  if (buf.length > MAX_OCTETS) throw new PhotoInvalide(`${Math.round(MAX_OCTETS / 1048576)} Mo maximum`);
  let r;
  if (buf[0] === 0xff && buf[1] === 0xd8) r = jpeg(buf);
  else if (buf.subarray(0, 8).equals(PNG_SIGNATURE)) r = png(buf);
  else if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') r = webp(buf);
  else throw new PhotoInvalide('format non accepté : JPEG, PNG ou WebP');
  if (r.largeur > MAX_COTE || r.hauteur > MAX_COTE) throw new PhotoInvalide(`${MAX_COTE} px maximum de côté`);
  return r;
}

module.exports = { nettoyerPhoto, PhotoInvalide, MAX_OCTETS, MAX_COTE };
