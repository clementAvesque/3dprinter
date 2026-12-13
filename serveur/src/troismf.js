'use strict';
// Projet 3MF minimal pour OrcaSlicer : plusieurs pièces (STL), chacune avec ses propres réglages.
// En ligne de commande, Orca n'applique qu'un jeu de réglages à tout le plateau (--load-settings) ; seuls les
// réglages rangés DANS un projet 3MF peuvent changer d'une pièce à l'autre (ex. le contour d'adhérence).
//
// Format suivi : celui qu'écrivent Bambu Studio / Orca (3D/3dmodel.model pour les maillages,
// Metadata/model_settings.config pour les noms et réglages par pièce). Le zip est écrit sans compression.

const { lire } = require('./stl');

// ---------------------------------------------------------------- zip (méthode « stored »)

const TABLE_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = TABLE_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// fichiers : [[nom, Buffer]] -> archive zip (Buffer)
function zip(fichiers) {
  const locaux = [], centraux = [];
  let decalage = 0;
  for (const [nom, donnees] of fichiers) {
    const n = Buffer.from(nom, 'utf8');
    const crc = crc32(donnees);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);                 // version nécessaire
    local.writeUInt16LE(0x0800, 6);             // noms en UTF-8
    local.writeUInt16LE(0, 8);                  // stored
    local.writeUInt32LE(0, 10);                 // date / heure : sans importance
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(donnees.length, 18);
    local.writeUInt32LE(donnees.length, 22);
    local.writeUInt16LE(n.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(0, 12);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(donnees.length, 20);
    central.writeUInt32LE(donnees.length, 24);
    central.writeUInt16LE(n.length, 28);
    central.writeUInt32LE(decalage, 42);        // le reste (commentaire, attributs...) à 0
    locaux.push(local, n, donnees);
    centraux.push(central, n);
    decalage += 30 + n.length + donnees.length;
  }
  const taille = centraux.reduce((s, b) => s + b.length, 0);
  if (decalage > 0xffffffff) throw new Error('projet 3MF trop gros (plus de 4 Go)');
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(fichiers.length, 8);
  fin.writeUInt16LE(fichiers.length, 10);
  fin.writeUInt32LE(taille, 12);
  fin.writeUInt32LE(decalage, 16);
  return Buffer.concat([...locaux, ...centraux, fin]);
}

// ---------------------------------------------------------------- maillage

// STL -> { vertices: "<vertex .../>...", triangles: "<triangle .../>..." } avec des sommets partagés
// (un STL répète chaque sommet dans chaque triangle ; sans partage, Orca verrait une pièce « ouverte »)
function maillage(buf) {
  const { n, sommet } = lire(buf);
  const index = new Map();
  const sommets = [], triangles = [];
  const f = (v) => String(Math.fround(v));
  // boite englobante en x, y : son centre est le point qu'un agencement impose vient poser sur le plateau
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (let i = 0; i < n; i++) {
    const t = [];
    for (let k = 0; k < 3; k++) {
      const [x, y, z] = sommet(i, k);
      if (x < xmin) xmin = x;
      if (x > xmax) xmax = x;
      if (y < ymin) ymin = y;
      if (y > ymax) ymax = y;
      const cle = `${f(x)} ${f(y)} ${f(z)}`;
      let j = index.get(cle);
      if (j === undefined) {
        j = sommets.length;
        index.set(cle, j);
        sommets.push(`<vertex x="${f(x)}" y="${f(y)}" z="${f(z)}"/>`);
      }
      t.push(j);
    }
    // triangle dégénéré (deux sommets confondus) : ignoré, comme le ferait Orca
    if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) triangles.push(`<triangle v1="${t[0]}" v2="${t[1]}" v3="${t[2]}"/>`);
  }
  return { vertices: sommets.join(''), triangles: triangles.join(''),
    centre: [(xmin + xmax) / 2, (ymin + ymax) / 2] };
}

const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Matrice de placement d'un exemplaire, au format 3MF : 12 nombres, matrice 4 x 3 lue comme un
// vecteur-ligne (les trois premiers triplets sont les images de x, y, z ; le dernier, la translation).
// Sans place : l'identité, Orca range comme il l'entend.
// Avec place : rotation à plat de « rot » degrés autour du centre de l'empreinte, puis ce centre posé
// sur (x, y) du plateau. Les coordonnées du plateau sont celles d'Orca (origine au coin avant gauche,
// comme printable_area dans le profil machine) : ce sont aussi celles que le gcode rend dans
// EXCLUDE_OBJECT_DEFINE CENTER=, donc ce qu'on impose ici est ce qu'on relira.
// Z laissé à 0 : la pièce est déjà posée sur le plateau (tournerStl la repose après une bascule).
function matrice(place, centre) {
  if (!place) return '1 0 0 0 1 0 0 0 1 0 0 0';
  const a = ((place.rot || 0) * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  const [cx, cy] = centre;
  // translation = (x, y) - R . centre : la rotation tourne la pièce autour de son centre, pas de l'origine
  const tx = place.x - (cx * c - cy * s);
  const ty = place.y - (cx * s + cy * c);
  const n = (v) => String(Math.round(v * 1e6) / 1e6);
  return [c, s, 0, -s, c, 0, 0, 0, 1, tx, ty, 0].map(n).join(' ');
}

// objets : [{ nom: 'piece-1.stl', stl: Buffer, quantite: 2, reglages: { brim_type: 'no_brim' },
//             places: [{ x, y, rot }] }]
// Un objet par EXEMPLAIRE, comme quand Orca reçoit le même STL plusieurs fois : des copies d'un même objet
// n'auraient qu'une seule étiquette dans le gcode (EXCLUDE_OBJECT_DEFINE), et la validation pièce par pièce
// des plaques (src/plaques.js) ne les distinguerait plus.
//
// Sans « places », les positions sont provisoires : la découpe range le plateau (--arrange 1).
// Avec « places », une place par exemplaire impose où il est posé : le centre de l'empreinte de la pièce
// (boîte englobante en x, y) vient sur (x, y) du plateau, après une rotation à plat de « rot » degrés
// autour de ce centre. L'appelant coupe alors le rangement d'Orca (--arrange 0, voir orca-noyau.js) :
// sans ça Orca déplacerait tout et la matrice ne servirait à rien.
function creer3mf(objets) {
  const modeles = [], items = [], configs = [];
  let id = 0;
  for (const o of objets) {
    const { vertices, triangles, centre } = maillage(o.stl);
    const mesh = `<mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh>`;
    const reglages = Object.entries({ name: o.nom, extruder: '1', ...(o.reglages || {}) })
      .map(([k, v]) => `<metadata key="${attr(k)}" value="${attr(v)}"/>`).join('');
    const places = o.places || null;
    const exemplaires = places ? places.length : (o.quantite || 1);
    for (let k = 0; k < exemplaires; k++) {
      id++;
      modeles.push(`<object id="${id}" type="model">${mesh}</object>`);
      items.push(`<item objectid="${id}" transform="${matrice(places?.[k], centre)}" printable="1"/>`);
      configs.push(`<object id="${id}">${reglages}<part id="1" subtype="normal_part"><metadata key="name" value="${attr(o.nom)}"/></part></object>`);
    }
  }
  const modele = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
    + `<resources>${modeles.join('')}</resources><build>${items.join('')}</build></model>`;
  const config = `<?xml version="1.0" encoding="UTF-8"?>\n<config>${configs.join('')}</config>`;
  const types = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>'
    + '</Relationships>';
  return zip([
    ['[Content_Types].xml', Buffer.from(types)],
    ['_rels/.rels', Buffer.from(rels)],
    ['3D/3dmodel.model', Buffer.from(modele)],
    ['Metadata/model_settings.config', Buffer.from(config)],
  ]);
}

module.exports = { creer3mf, zip, crc32 };
