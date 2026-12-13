'use strict';
// Faux OrcaSlicer pour les tests : mêmes arguments que le vrai (voir src/orca.js), écrit un petit gcode
// réaliste dans --outputdir. Le remplissage demandé choisit le scénario :
//   99 %  -> Orca échoue (code 1)       98 % -> pièces sur 2 plateaux (2 gcodes)
//   97 %  -> tué faute de mémoire (code 137)     95 % -> pièce hors du plateau (code 206)    sinon -> 1 gcode

const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
const valeur = (nom) => args[args.indexOf(nom) + 1];
const [machine, process_] = valeur('--load-settings').split(';').map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const sortie = valeur('--outputdir');
const options = new Set(['--arrange', '--orient', '--slice', '--load-settings', '--load-filaments', '--outputdir', '--export-stls']);
const entrees = args.filter((a, i) => !a.startsWith('--') && !options.has(args[i - 1]));
const remplissage = process_.sparse_infill_density;

// Étape d'orientation : pièces « orientées » rendues telles quelles, obj_<rang>_<nom>. Le serveur ne la
// demande plus depuis le 02/12 (orca-noyau.js respecte l'orientation du fichier) ; gardée ici parce que
// le faux Orca imite le vrai CLI, et que la relancer un jour ne doit pas demander de rouvrir ce fichier.
if (args.includes('--export-stls')) {
  if (remplissage === '94%') { console.error('[error] export impossible : test'); process.exit(3); }
  entrees.forEach((f, i) => fs.copyFileSync(f, path.join(valeur('--export-stls'), `obj_${i + 1}_${path.basename(f)}`)));
  fs.writeFileSync('orient-fait', '');                  // dossier de travail du devis : vu par la 2e étape
  process.exit(0);
}

// 2e étape : projet 3MF (src/troismf.js, zip sans compression) -> une pièce par exemplaire, avec son contour
function lire3mf(f) {
  const buf = fs.readFileSync(f), fichiers = {};
  for (let o = 0; buf.readUInt32LE(o) === 0x04034b50;) {
    const taille = buf.readUInt32LE(o + 18), n = buf.readUInt16LE(o + 26), extra = buf.readUInt16LE(o + 28);
    const nom = buf.toString('utf8', o + 30, o + 30 + n);
    fichiers[nom] = buf.subarray(o + 30 + n + extra, o + 30 + n + extra + taille).toString('utf8');
    o += 30 + n + extra + taille;
  }
  const modele = fichiers['3D/3dmodel.model'], config = fichiers['Metadata/model_settings.config'];
  const objets = {};
  for (const m of modele.matchAll(/<object id="(\d+)"[^>]*>(.*?)<\/object>/g)) {
    const xs = [...m[2].matchAll(/<vertex x="([-\d.e]+)"/g)].map((v) => Number(v[1]));
    const ys = [...m[2].matchAll(/ y="([-\d.e]+)"/g)].map((v) => Number(v[1]));
    const zs = [...m[2].matchAll(/ z="([-\d.e]+)"/g)].map((v) => Number(v[1]));
    // sommets du maillage : la matrice de l'exemplaire les tourne et les pose sur le plateau
    objets[m[1]] = { largeur: Math.max(...xs) - Math.min(...xs),
      sommets: xs.map((x, k) => [x, ys[k], zs[k]]) };
  }
  for (const m of config.matchAll(/<object id="(\d+)">(.*?)<\/object>/g)) {
    const meta = Object.fromEntries([...m[2].matchAll(/<metadata key="([^"]+)" value="([^"]*)"\/>/g)].map((v) => [v[1], v[2]]));
    Object.assign(objets[m[1]], { nom: meta.name, brim: meta.brim_type });
  }
  // place de chaque exemplaire : le vrai Orca applique la matrice du build item (12 nombres, matrice 4 x 3
  // en vecteur-ligne). Ici on l'applique a tous les sommets, de quoi verifier qu'un agencement impose
  // arrive bien jusqu'au plateau — position, orientation et hauteur comprises.
  return [...modele.matchAll(/<item objectid="(\d+)" transform="([^"]*)"/g)].map((m) => {
    const o = objets[m[1]];
    const t = m[2].split(' ').map(Number);
    const pose = o.sommets.map(([x, y, z]) => [0, 1, 2].map((d) => x * t[d] + y * t[3 + d] + z * t[6 + d] + t[9 + d]));
    const borne = (d, f) => f(...pose.map((p) => p[d]));
    const milieu = (d) => (borne(d, Math.min) + borne(d, Math.max)) / 2;
    // angles relus dans la matrice, dans l'ordre X, Y, Z de src/stl.js
    return { ...o, x: milieu(0), y: milieu(1), bas: borne(2, Math.min),
      hauteur: borne(2, Math.max) - borne(2, Math.min),
      rot: [Math.atan2(t[5], t[8]), Math.asin(-t[2]), Math.atan2(t[1], t[0])]
        .map((a) => Math.round((a * 180) / Math.PI)) };
  });
}
const projet = entrees.find((f) => f.endsWith('.3mf'));
const exemplaires = projet ? lire3mf(projet) : null;
const stls = projet ? [] : entrees;

for (const f of stls) {
  const t = fs.readFileSync(f);
  if (t.length < 84) { console.error(`STL illisible : ${f}`); process.exit(2); }
}
if (!machine.printable_area || machine.thumbnails !== '') { console.error('profil machine inattendu'); process.exit(2); }

if (remplissage === '99%') { console.error('[error] slicing failed: test'); process.exit(1); }
if (remplissage === '97%') { console.error('Killed'); process.exit(137); }      // tué par le système (mémoire)
if (remplissage === '95%') {                                                    // pièce hors du plateau une fois rangée
  console.error('plate 1: No object is fully inside the print volume. Arrange ran without rotations.'); process.exit(206);
}
if (remplissage === '96%') setTimeout(() => {}, 60e3);                          // très lent : arrêté en cours de route

// taille (x) de la première pièce reçue : vérifie la mise à l'échelle faite par le serveur
let largeur1 = exemplaires?.[0]?.largeur;
if (!projet) {
  const premier = fs.readFileSync(stls[0]);
  let xmin = Infinity, xmax = -Infinity;
  if (premier.length === 84 + premier.readUInt32LE(80) * 50) {
    for (let i = 0; i < premier.readUInt32LE(80); i++) {
      for (let s = 0; s < 3; s++) { const x = premier.readFloatLE(84 + i * 50 + 12 + s * 12); xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); }
    }
  }
  largeur1 = xmax - xmin;
}
// orientation : demandée pendant la découpe (STL bruts) ou déjà faite à la 1re étape (projet 3MF)
const orient = projet ? (fs.existsSync('orient-fait') ? 1 : 0) : valeur('--orient');
const noms = projet ? exemplaires.map((e) => e.nom) : stls.map((f) => path.basename(f));
const couches = 3;
let g = `; generated by faux-orca\n; HEADER_BLOCK_START\n; total layer number: ${couches}\n; HEADER_BLOCK_END\n`
  + `; layer_height = ${process_.layer_height}\n; ironing_type = ${process_.ironing_type}\n; sparse_infill_density = ${remplissage}\n`
  + `; top_shell_layers = ${process_.top_shell_layers}\n; pieces = ${noms.length}\n; piece1_x = ${Math.round(largeur1 * 100) / 100}\n`
  + `; orient = ${orient}\n; support_threshold_angle = ${process_.support_threshold_angle}\n`
  + `; brims = ${projet ? exemplaires.map((e) => `${e.nom}:${e.brim}`).join(',') : process_.brim_type}\n`;
// comme le vrai Orca : un objet par exemplaire (nom de la pièce, contour sur le plateau). Avec --arrange 0
// les exemplaires restent là où le projet 3MF les a posés ; sinon ils sont rangés côte à côte.
const range = valeur('--arrange') !== '0';
noms.forEach((nom, i) => {
  const place = exemplaires?.[i];
  const x = range || !place ? 30 + (i % 8) * 25 : Math.round(place.x * 100) / 100;
  const y = range || !place ? 30 + Math.floor(i / 8) * 25 : Math.round(place.y * 100) / 100;
  // orientation et hauteur reportees telles quelles : le test verifie que la matrice du 3MF les a portees
  g += `EXCLUDE_OBJECT_DEFINE NAME=${nom}_id_${i}_copy_0 CENTER=${x},${y} POLYGON=[[${x - 10},${y - 10}],[${x + 10},${y - 10}],[${x + 10},${y + 10}],[${x - 10},${y + 10}]]`
    + `${!range && place ? ` ROT=${place.rot.join('/')} BAS=${Math.round(place.bas * 100) / 100} HAUT=${Math.round(place.hauteur * 100) / 100}` : ''}\n`;
});
g += 'G90\nM83\n';
for (let c = 1; c <= couches; c++) {
  const z = (c * 0.2).toFixed(2);
  g += `;LAYER_CHANGE\nG1 Z${z} F600\nG0 X100 Y100\n;TYPE:Outer wall\n`
    + 'G1 X120 Y100 E1\nG1 X120 Y120 E1\nG1 X100 Y120 E1\nG1 X100 Y100 E1\n;TYPE:Sparse infill\nG1 X120 Y120 E1.4\n';
}
g += '; filament used [mm] = 4032.26\n; total filament weight [g] : 12.5\n; estimated printing time (normal mode) = 1h 2m 3s\n';

fs.writeFileSync(path.join(sortie, 'plate_1.gcode'), g);
if (remplissage === '98%') fs.writeFileSync(path.join(sortie, 'plate_2.gcode'), g);
