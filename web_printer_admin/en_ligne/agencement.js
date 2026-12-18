// Plateau 3D pour poser et orienter les pièces à la main avant de régénérer une plaque.
//
//   const choix = await ouvrirAgencement(p);
//   // { agencement: [{ piece_id, exemplaire, x, y, rot: { x, y, z } }] }  le plateau rangé à la main
//   // { automatique: true }                                              laisser Orca ranger
//   // null                                                               annulé, rien ne bouge
//
// Pourquoi en 3D, et pas une vue de dessus : ce qui rend les supports pénibles à retirer, c'est la FACE
// POSÉE sur le plateau. Tourner une pièce à plat ne change rien à l'impression — mêmes couches, mêmes
// porte-à-faux, mêmes supports, le gcode est le même à la position près. La coucher sur un autre flanc
// change tout. D'où le vrai geste de cette vue : « poser cette face », on clique la face qu'on veut en bas.
//
// Ce qui est montré est le maillage que la découpe recevra : le STL du client, mis à l'échelle et orienté
// ici dans le même ordre que le serveur (serveur/src/stl.js, orienterStl), puis posé par la même matrice
// que le projet 3MF (serveur/src/troismf.js, matrice). Ce qu'on voit est donc posé là où ce sera découpé.
//
// three.js est copié dans vendor/ : la CSP n'autorise que les scripts du site.
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { STLLoader } from './vendor/three/STLLoader.js';

// Écart gardé entre deux pièces : en dessous, leurs bordures d'adhérence se rejoindraient et elles
// sortiraient soudées (même valeur que MARGE dans web_printer_user/front/src/lib/rangement.js).
const ECART_MM = 6;
const PAS_ROTATION = 15;                  // crans de rotation à plat (Maj : au degré près)
const PAS_EMPREINTE_MM = 0.5;             // finesse des empreintes au sol

const css = (nom) => getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const tour = (d) => Math.round((((d % 360) + 360) % 360) * 1e4) / 1e4;

// ----------------------------------------------------------------- géométrie (conventions du serveur)

// R = Rz . Ry . Rx, comme serveur/src/stl.js (rotation()). L'ordre « ZYX » de three.js nomme les matrices
// de gauche à droite dans le produit : X s'applique donc en premier, comme pour l'orientation du client.
function matriceRotation(rot) {
  return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(rot.x), rad(rot.y), rad(rot.z), 'ZYX'));
}

// Angles (ordre X, Y, Z) d'une rotation quelconque : c'est sous cette forme que le serveur les enregistre,
// et trois angles suffisent à décrire n'importe quelle face posée.
function anglesDe(m) {
  const e = new THREE.Euler().setFromRotationMatrix(m, 'ZYX');
  return { x: tour(deg(e.x)), y: tour(deg(e.y)), z: tour(deg(e.z)) };
}

// Enveloppe convexe d'un nuage de points (parcours monotone d'Andrew).
function enveloppe(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cote = (liste) => {
    const sortie = [];
    for (const q of liste) {
      while (sortie.length >= 2) {
        const a = sortie[sortie.length - 2], b = sortie[sortie.length - 1];
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
        sortie.pop();
      }
      sortie.push(q);
    }
    return sortie;
  };
  const bas = cote(p), haut = cote([...p].reverse());
  return [...bas.slice(0, -1), ...haut.slice(0, -1)];
}

// Boîte englobante et empreinte au sol du maillage une fois tourné.
//
// Le serveur mesure la même chose sur le vrai maillage pour écrire la matrice du 3MF (boiteOrientee) ; ici
// il faut en plus l'empreinte, pour signaler les chevauchements, et elle change à chaque bascule. D'où le
// cache par orientation : le calcul parcourt tous les sommets, et un maillage peut être gros.
//
// L'empreinte est réduite en colonnes de 0,5 mm dont on ne garde que les extrêmes en y avant l'enveloppe :
// un maillage de plusieurs millions de triangles reste alors une poignée de points à trier. Elle est rendue
// relative au centre de la boîte, le point que la matrice vient poser sur la position choisie.
function mesurer(forme, rot) {
  const cle = `${rot.x}/${rot.y}/${rot.z}`;
  const connu = forme.cache.get(cle);
  if (connu) return connu;
  const e = matriceRotation(rot).elements;          // colonne par colonne : e[0..2] est l'image de x
  const p = forme.points;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const colonnes = new Map();
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    const q = [e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z];
    for (let d = 0; d < 3; d++) {
      if (q[d] < min[d]) min[d] = q[d];
      if (q[d] > max[d]) max[d] = q[d];
    }
    const col = Math.round(q[0] / PAS_EMPREINTE_MM);
    const bornes = colonnes.get(col);
    if (!bornes) colonnes.set(col, [[q[0], q[1]], [q[0], q[1]]]);
    else {
      if (q[1] < bornes[0][1]) bornes[0] = [q[0], q[1]];
      if (q[1] > bornes[1][1]) bornes[1] = [q[0], q[1]];
    }
  }
  const centre = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2];
  const m = { min, max, hauteur: max[2] - min[2],
    dims: [max[0] - min[0], max[1] - min[1]],
    contour: enveloppe([...colonnes.values()].flat()).map(([x, y]) => [x - centre[0], y - centre[1]]) };
  forme.cache.set(cle, m);
  return m;
}

// Empreinte d'un exemplaire dans les coordonnées du plateau.
const contourPose = (place, forme) => mesurer(forme, place.rot).contour.map(([x, y]) => [x + place.x, y + place.y]);

// Deux empreintes convexes sont assez loin l'une de l'autre s'il existe un axe qui les sépare d'au moins
// `ecart` (théorème de l'axe séparateur). Un seul test pour « elles se chevauchent » et « leurs bordures se
// rejoindraient » : dans les deux cas la plaque sort soudée, dans les deux cas c'est rouge.
function assezLoin(A, B, ecart) {
  for (const [P, Q] of [[A, B], [B, A]]) {
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const nx = -(b[1] - a[1]), ny = b[0] - a[0];
      const n = Math.hypot(nx, ny);
      if (!n) continue;
      const proj = (pts) => pts.map(([x, y]) => (x * nx + y * ny) / n);
      const p = proj(P), q = proj(Q);
      if (Math.min(...q) - Math.max(...p) >= ecart || Math.min(...p) - Math.max(...q) >= ecart) return true;
    }
  }
  return false;
}

// ----------------------------------------------------------------- chargement des pièces

// Sommets du maillage tel que la découpe le recevra : STL du client mis à l'échelle, puis orienté — bascule
// autour de X d'abord, rotation à plat ensuite, et reposé sur le plateau s'il y a bascule. C'est mot pour
// mot ce que fait serveur/src/stl.js (echelonnerStl puis tournerStl) : la pièce montrée est la pièce
// découpée. Le nuage de mesure est dédoublonné, le STL répétant ses sommets d'un triangle à l'autre.
function orienter(geometrie, { echelle = 1, rotation_deg: rotation = 0, bascule_deg: bascule = 0 }) {
  const brut = geometrie.getAttribute('position').array;
  const cosA = Math.cos(rad(rotation)), sinA = Math.sin(rad(rotation));
  const cosB = Math.cos(rad(bascule)), sinB = Math.sin(rad(bascule));
  const points = new Float32Array(brut.length);
  let bas = Infinity;
  for (let i = 0; i < brut.length; i += 3) {
    const x = brut[i] * echelle, y = brut[i + 1] * echelle, z = brut[i + 2] * echelle;
    const y2 = y * cosB - z * sinB;
    points[i] = x * cosA - y2 * sinA;
    points[i + 1] = x * sinA + y2 * cosA;
    points[i + 2] = y * sinB + z * cosB;
    if (points[i + 2] < bas) bas = points[i + 2];
  }
  if (!bascule || !Number.isFinite(bas)) bas = 0;
  if (bas) for (let i = 2; i < points.length; i += 3) points[i] -= bas;

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(points, 3));
  g.computeVertexNormals();
  const vus = new Set(), uniques = [];
  for (let i = 0; i < points.length; i += 3) {
    const cle = `${Math.round(points[i] * 64)},${Math.round(points[i + 1] * 64)},${Math.round(points[i + 2] * 64)}`;
    if (vus.has(cle)) continue;
    vus.add(cle);
    uniques.push(points[i], points[i + 1], points[i + 2]);
  }
  return { geometrie: g, points: new Float32Array(uniques), cache: new Map() };
}

// `urlStl` : où aller chercher le STL d'une pièce. Une plaque les sert par leur devis, l'atelier par les
// fichiers déposés ; le reste du chargement est le même.
async function chargerFormes(urlStl, pieces) {
  const chargeur = new STLLoader();
  const formes = await Promise.all(pieces.map(async (p) => {
    const rep = await fetch(urlStl(p.piece_id), { credentials: AUTRE_ADRESSE ? 'include' : 'same-origin' });
    if (!rep.ok) throw new Error(`${p.nom} : STL illisible (${rep.status})`);
    return [p.piece_id, orienter(chargeur.parse(await rep.arrayBuffer()), p)];
  }));
  return new Map(formes);
}

// ----------------------------------------------------------------- rangement automatique

// Rangement en étagères, repris de web_printer_user/front/src/lib/rangement.js : les pièces sont posées en
// rangées, de la plus profonde à la plus courte, et le tout est recentré. Les orientations sont gardées —
// c'est le travail de l'admin, pas quelque chose à écraser en rangeant.
function ranger(places, formes, plateau, marge) {
  const utile = [plateau[0] - 2 * marge, plateau[1] - 2 * marge];
  const tries = [...places].sort((a, b) => mesurer(formes.get(b.piece_id), b.rot).dims[1]
    - mesurer(formes.get(a.piece_id), a.rot).dims[1]);
  let x = 0, y = 0, profondeurRangee = 0;
  for (const place of tries) {
    const [l, h] = mesurer(formes.get(place.piece_id), place.rot).dims;
    if (x > 0 && x + l > utile[0]) { x = 0; y += profondeurRangee + ECART_MM; profondeurRangee = 0; }
    place.x = marge + x + l / 2;
    place.y = marge + y + h / 2;
    x += l + ECART_MM;
    profondeurRangee = Math.max(profondeurRangee, h);
  }
  // le tas est posé au fond à gauche : on le recentre, c'est là qu'Orca travaille le mieux
  const decalage = Math.max(0, (utile[1] - (y + profondeurRangee)) / 2);
  for (const place of places) place.y += decalage;
}

// ----------------------------------------------------------------- la vue

// `choisis` : les exemplaires retenus dans « Réimprimer des pièces… », tels que /objets les donne
// ({ piece_id, exemplaire }). Ils sont renumérotés 1..n par pièce, comme ils le seront sur la nouvelle
// plaque — c'est cette numérotation-là que le serveur attend. Sans liste, toute la plaque est posée.
export async function ouvrirAgencement(p, choisis = null) {
  const r = await api('GET', `/boutique/plaques/${p.id}/agencement`);
  if (!r.ok) { toast(texteErreur(r.json), true); return null; }
  const { marge_mm: marge, source } = r.json;
  // hauteur absente (serveur d'une version précédente) : sans elle la caméra part en NaN et la vue n'est
  // plus qu'un rectangle noir. Mieux vaut une valeur plausible qu'un plateau invisible.
  const plateau = [r.json.plateau_mm[0], r.json.plateau_mm[1], r.json.plateau_mm[2] || 250];

  const compte = new Map();                       // pièce d'origine -> nombre d'exemplaires retenus
  const retenus = (choisis || r.json.places).map((o) => {
    const n = (compte.get(o.piece_id) || 0) + 1;
    compte.set(o.piece_id, n);
    return { piece_id: o.piece_id, origine: o.exemplaire, exemplaire: n };
  });
  const pieces = r.json.pieces.filter((x) => compte.has(x.piece_id))
    .map((x) => ({ ...x, quantite: compte.get(x.piece_id) }));
  if (!pieces.length) { toast('Aucune pièce à poser sur le plateau.', true); return null; }

  let formes;
  try {
    formes = await chargerFormes((pieceId) => `${API}/boutique/plaques/${p.id}/pieces/${pieceId}/stl`, pieces);
  } catch (e) {
    toast(`Plateau impossible à ouvrir — ${e.message}`, true);
    return null;
  }

  // chaque exemplaire retenu repart de sa position actuelle sur la plaque d'origine ; si elle est inconnue
  // (gcode sans définitions d'objets), on range le plateau une première fois
  const noms = new Map(pieces.map((x) => [x.piece_id, x.nom]));
  const connues = new Map(r.json.places.map((x) => [`${x.piece_id}/${x.exemplaire}`, x]));
  let toutesConnues = true;
  const places = retenus.map((t) => {
    const avant = connues.get(`${t.piece_id}/${t.origine}`);
    if (!avant) toutesConnues = false;
    return { piece_id: t.piece_id, exemplaire: t.exemplaire,
      x: avant?.x ?? 0, y: avant?.y ?? 0, rot: { ...(avant?.rot || { x: 0, y: 0, z: 0 }) } };
  });
  if (!toutesConnues) ranger(places, formes, plateau, marge);

  return ouvrirPlateau({
    titre: `Plaque ${r.json.numero} — poser les pièces`, plateau, marge, formes, noms, places,
    motValider: 'Confirmer et régénérer',
    motSans: { texte: 'Laisser Orca ranger',
      infobulle: 'Régénérer sans agencement : Orca range et oriente le plateau comme d\'habitude' },
    avertir: source === 'aucune' || !toutesConnues
      ? 'Le gcode de cette plaque ne dit pas où les pièces étaient posées : le plateau a été rangé une première fois.'
      : null,
  });
}

// ----------------------------------------------------------------- l'atelier du gérant

// Poser les pièces d'un objet de l'atelier AVANT sa découpe : il n'y a pas encore de devis, donc pas de
// pièces en base. Les « pièces » sont ici les fichiers déposés, et piece_id est l'identifiant du fichier
// (atelier.js renvoie les places au serveur dans le même ordre). Le plateau part rangé : rien n'a encore
// été posé nulle part.
export async function ouvrirPlateauAtelier({ plateau_mm: dims, marge_mm: marge, pieces }) {
  const plateau = [dims[0], dims[1], dims[2] || 250];
  let formes;
  try {
    formes = await chargerFormes((id) => `${API}/boutique/atelier/fichiers/${id}/stl`, pieces);
  } catch (e) {
    toast(`Plateau impossible à ouvrir — ${e.message}`, true);
    return null;
  }
  const noms = new Map(pieces.map((x) => [x.piece_id, x.nom]));
  const places = [];
  for (const x of pieces) for (let k = 1; k <= x.quantite; k++) {
    places.push({ piece_id: x.piece_id, exemplaire: k, x: 0, y: 0, rot: { x: 0, y: 0, z: 0 } });
  }
  ranger(places, formes, plateau, marge);

  return ouvrirPlateau({
    titre: 'Poser les pièces sur le plateau', plateau, marge, formes, noms, places,
    motValider: 'Confirmer et découper',
    motSans: { texte: 'Laisser Orca ranger', infobulle: 'Découper sans agencement : Orca range le plateau lui-même' },
  });
}

// ----------------------------------------------------------------- la vue

// Le plateau sert deux chemins : régénérer une plaque de commande (ouvrirAgencement, plus bas) et poser
// un objet de l'atelier avant sa découpe (ouvrirPlateauAtelier). Seules changent les données d'entrée et
// les mots des deux boutons de droite ; la vue 3D, elle, est la même — c'est tout l'intérêt de l'avoir
// détachée de la plaque.
//
//   plateau  [x, y, z] du plateau en mm     marge   bordure qu'Orca garde au bord
//   formes   piece_id -> maillage déjà mis à l'échelle et orienté (voir orienter())
//   noms     piece_id -> nom à afficher     places  [{ piece_id, exemplaire, x, y, rot }] déjà posées
//   motValider, motSans : les mots des deux boutons ; avertir : ce qu'on dit à l'ouverture, ou null
//
// Rendu : { agencement: [...] } posé à la main, { automatique: true } pour laisser Orca ranger, ou null.
async function ouvrirPlateau({ titre: motTitre, plateau, marge, formes, noms, places,
  motValider, motSans, avertir = null }) {
  const boite = document.createElement('dialog');
  boite.className = 'plaque-valider agencement';
  const titre = document.createElement('h3');
  titre.textContent = motTitre;
  const aide = document.createElement('p');
  aide.className = 'agencement-aide';
  aide.textContent = 'Clic gauche pour choisir et déplacer une pièce, clic droit pour tourner la vue, molette pour zoomer. '
    + 'Tourner une pièce à plat ne change rien à l\'impression : c\'est la face posée sur le plateau qui décide des '
    + 'supports, d\'où « Poser cette face » puis un clic sur la face à mettre en bas.';
  const vue = document.createElement('div');
  vue.className = 'agencement-vue';
  const canevas = document.createElement('canvas');
  vue.append(canevas);
  const outils = document.createElement('div');
  outils.className = 'agencement-outils';
  const etat = document.createElement('p');
  etat.className = 'agencement-ligne';
  const actions = document.createElement('div');
  actions.className = 'actions';
  boite.append(titre, aide, vue, outils, etat, actions);
  document.body.append(boite);

  // ---- scène
  let rendu;
  try {
    rendu = new THREE.WebGLRenderer({ antialias: true, canvas: canevas });
  } catch (e) {
    // sans WebGL, autant le dire : un canevas vide ne ressemble qu'à une vue cassée
    boite.remove();
    toast(`Plateau 3D impossible : ce navigateur n'a pas de WebGL (${e.message}).`, true);
    return null;
  }
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  rendu.setClearColor(new THREE.Color(css('--card') || '#ffffff'), 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 4000);
  camera.up.set(0, 0, 1);                               // Z vers le haut, comme le plateau
  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const lampe = new THREE.DirectionalLight(0xffffff, 1.8);
  lampe.position.set(-0.4, -1, 1.4);
  scene.add(lampe);

  // plateau : sol, quadrillage de 10 mm, et la marge qu'Orca garde au bord (bordure, supports)
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(plateau[0], plateau[1]),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(css('--input') || '#f8f9fa') }));
  sol.position.set(plateau[0] / 2, plateau[1] / 2, -0.05);
  scene.add(sol);
  const lignes = [];
  for (let x = 0; x <= plateau[0]; x += 10) lignes.push(x, 0, 0, x, plateau[1], 0);
  for (let y = 0; y <= plateau[1]; y += 10) lignes.push(0, y, 0, plateau[0], y, 0);
  const grille = new THREE.BufferGeometry();
  grille.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lignes), 3));
  scene.add(new THREE.LineSegments(grille, new THREE.LineBasicMaterial({
    color: new THREE.Color(css('--border') || '#e3e5e8'), transparent: true, opacity: 0.6 })));
  const cadre = (pts, couleur, z) => {
    const g = new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, y, z)));
    scene.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: new THREE.Color(couleur) })));
  };
  cadre([[marge, marge], [plateau[0] - marge, marge], [plateau[0] - marge, plateau[1] - marge],
    [marge, plateau[1] - marge], [marge, marge]], css('--muted') || '#6b7280', 0.02);
  // le bord avant du plateau, celui qui fait face à l'opérateur : sans lui on ne sait plus où on regarde
  cadre([[0, 0], [plateau[0], 0]], css('--accent') || '#2563eb', 0.03);

  const COULEURS = {
    posee: new THREE.Color(css('--accent') || '#2563eb'),
    choisie: new THREE.Color(css('--warn') || '#d97706'),   // ni bleu ni rouge : « celle que je tiens »
    genee: new THREE.Color(css('--danger') || '#dc2626'),
  };
  const mailles = places.map((place) => {
    const m = new THREE.Mesh(formes.get(place.piece_id).geometrie,
      new THREE.MeshPhongMaterial({ color: COULEURS.posee.clone(), shininess: 15, flatShading: true }));
    m.matrixAutoUpdate = false;
    m.userData.place = place;
    scene.add(m);
    return m;
  });

  const controles = new OrbitControls(camera, canevas);
  controles.target.set(plateau[0] / 2, plateau[1] / 2, 0);
  camera.position.set(plateau[0] / 2, -plateau[1] * 0.55, plateau[1] * 0.45);
  controles.update();

  // le canevas est dimensionné avant la première image : sans ça la vue reste à la taille par défaut de
  // <canvas> (300 x 150) étirée en plein cadre, le temps que l'observateur se réveille
  const taille = () => {
    const { width, height } = vue.getBoundingClientRect();
    if (!width || !height) return;
    rendu.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  // ---- état courant
  let choisie = places[0] || null;
  let modeFace = false;

  // Matrice d'un exemplaire : exactement celle du projet 3MF (serveur/src/troismf.js, matrice). Le centre
  // de l'empreinte de la pièce tournée vient sur (x, y), et son point le plus bas sur le plateau — une
  // pièce basculée passerait sinon sous le plateau.
  function poser(maille) {
    const place = maille.userData.place;
    const { min, max } = mesurer(formes.get(place.piece_id), place.rot);
    maille.matrix.copy(new THREE.Matrix4()
      .setPosition(place.x - (min[0] + max[0]) / 2, place.y - (min[1] + max[1]) / 2, -min[2])
      .multiply(matriceRotation(place.rot)));
  }

  // Pièce ramenée dans la zone utile : on borne son centre pour que son empreinte y tienne. Hors du
  // plateau, Orca refuserait la découpe ; dans la marge, la pièce sort mal (bordure rognée).
  function serrer(place) {
    const { dims } = mesurer(formes.get(place.piece_id), place.rot);
    ['x', 'y'].forEach((axe, d) => {
      const demi = dims[d] / 2;
      const bas = marge + demi, haut = plateau[d] - marge - demi;
      place[axe] = bas > haut ? plateau[d] / 2 : Math.min(haut, Math.max(bas, place[axe]));
    });
  }

  const tropHaute = (place) => mesurer(formes.get(place.piece_id), place.rot).hauteur > plateau[2];

  // Pièces qui se gênent : chevauchement ou bordures qui se rejoindraient, c'est le même défaut.
  function genees() {
    const contours = places.map((place) => contourPose(place, formes.get(place.piece_id)));
    const mauvaises = new Set();
    for (let i = 0; i < places.length; i++) {
      for (let j = i + 1; j < places.length; j++) {
        if (!assezLoin(contours[i], contours[j], ECART_MM)) { mauvaises.add(i); mauvaises.add(j); }
      }
    }
    return mauvaises;
  }

  let valider;
  function redessiner() {
    const mauvaises = genees();
    const hautes = places.filter(tropHaute);
    mailles.forEach((m, i) => {
      poser(m);
      const place = m.userData.place;
      const couleur = mauvaises.has(i) || tropHaute(place) ? COULEURS.genee
        : (place === choisie ? COULEURS.choisie : COULEURS.posee);
      m.material.color.copy(couleur);
      m.material.emissive.setHex(place === choisie ? 0x202020 : 0x000000);
    });
    const soucis = [];
    if (mauvaises.size) {
      soucis.push(`${mauvaises.size} pièce${mauvaises.size > 1 ? 's se gênent' : ' en gêne'} `
        + `(moins de ${ECART_MM} mm entre elles, les bordures se rejoindraient)`);
    }
    if (hautes.length) {
      soucis.push(`${hautes.length} pièce${hautes.length > 1 ? 's dépassent' : ' dépasse'} `
        + `la hauteur du plateau (${plateau[2]} mm)`);
    }
    etat.textContent = soucis.length ? `À corriger : ${soucis.join(' ; ')}.`
      : `${places.length} pièce${places.length > 1 ? 's posées' : ' posée'}, plateau bon à découper.`;
    etat.classList.toggle('mauvais', soucis.length > 0);
    if (valider) valider.disabled = soucis.length > 0;
    majOutils();
  }

  // ---- outils de la pièce choisie
  function majOutils() {
    outils.replaceChildren();
    if (!choisie) {
      outils.textContent = 'Cliquez une pièce pour la déplacer ou l\'orienter.';
      return;
    }
    const m = mesurer(formes.get(choisie.piece_id), choisie.rot);
    const quoi = document.createElement('span');
    quoi.className = 'agencement-pos';
    quoi.textContent = `${noms.get(choisie.piece_id)} n° ${choisie.exemplaire} — posée en `
      + `${choisie.x.toFixed(1)} x ${choisie.y.toFixed(1)} mm, encombrement `
      + `${m.dims[0].toFixed(1)} x ${m.dims[1].toFixed(1)} x ${m.hauteur.toFixed(1)} mm`;
    outils.append(quoi);

    const bouton = (texte, infobulle, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fantome';
      b.textContent = texte;
      b.title = infobulle;
      b.addEventListener('click', () => { fn(); serrer(choisie); redessiner(); });
      outils.append(b);
      return b;
    };
    // rotation composée sur celle en cours : enchaîner des quarts de tour reste prévisible
    const tourner = (axe, pas) => {
      choisie.rot = anglesDe(new THREE.Matrix4().makeRotationAxis(axe, rad(pas)).multiply(matriceRotation(choisie.rot)));
    };
    const face = bouton(modeFace ? 'Cliquez la face à poser' : 'Poser cette face…',
      'Choisir la face à mettre sur le plateau : c\'est elle qui décide des supports à retirer',
      () => { modeFace = !modeFace; });
    face.classList.toggle('actif', modeFace);
    bouton('Coucher vers l\'arrière', 'Un quart de tour autour de X : change la face posée',
      () => tourner(new THREE.Vector3(1, 0, 0), 90));
    bouton('Coucher sur le côté', 'Un quart de tour autour de Y : change la face posée',
      () => tourner(new THREE.Vector3(0, 1, 0), 90));
    bouton('Pivoter à plat', `${PAS_ROTATION}° autour de Z : ne change ni la face posée ni les supports`,
      () => tourner(new THREE.Vector3(0, 0, 1), PAS_ROTATION));
    bouton('Remettre d\'aplomb', 'Reprendre l\'orientation du fichier du client',
      () => { choisie.rot = { x: 0, y: 0, z: 0 }; });
  }

  // ---- souris
  const viseur = new THREE.Raycaster();
  const plateauPlan = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  let saisie = null;                       // { maille, ecart } pendant un déplacement

  const souris = (e) => {
    const r2 = canevas.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r2.left) / r2.width) * 2 - 1, -((e.clientY - r2.top) / r2.height) * 2 + 1);
  };
  const viser = (e) => {
    viseur.setFromCamera(souris(e), camera);
    return viseur.intersectObjects(mailles, false)[0] || null;
  };
  const surLeSol = (e) => {
    viseur.setFromCamera(souris(e), camera);
    const point = new THREE.Vector3();
    return viseur.ray.intersectPlane(plateauPlan, point) ? point : null;
  };

  // En phase de capture sur le conteneur : OrbitControls écoute le canevas lui-même, et c'est le seul
  // endroit d'où on peut le neutraliser avant qu'il ne prenne la main sur un clic qui saisit une pièce.
  vue.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const touche = viser(e);
    if (!touche) { choisie = null; modeFace = false; redessiner(); return; }
    choisie = touche.object.userData.place;
    if (modeFace) {
      // la normale de la face visée, ramenée dans le repère du plateau, doit regarder vers le bas
      const normale = touche.face.normal.clone()
        .applyMatrix4(new THREE.Matrix4().extractRotation(touche.object.matrix)).normalize();
      const vers = new THREE.Matrix4().makeRotationFromQuaternion(
        new THREE.Quaternion().setFromUnitVectors(normale, new THREE.Vector3(0, 0, -1)));
      choisie.rot = anglesDe(vers.multiply(matriceRotation(choisie.rot)));
      modeFace = false;
      serrer(choisie);
      redessiner();
      return;
    }
    const point = surLeSol(e);
    if (point) {
      controles.enabled = false;
      saisie = { maille: touche.object, ecart: [choisie.x - point.x, choisie.y - point.y] };
      canevas.setPointerCapture?.(e.pointerId);
    }
    redessiner();
  }, { capture: true });

  vue.addEventListener('pointermove', (e) => {
    if (!saisie) return;
    const point = surLeSol(e);
    if (!point) return;
    const place = saisie.maille.userData.place;
    place.x = point.x + saisie.ecart[0];
    place.y = point.y + saisie.ecart[1];
    serrer(place);
    redessiner();
  });
  const lacher = () => { saisie = null; controles.enabled = true; };
  vue.addEventListener('pointerup', lacher);
  vue.addEventListener('pointercancel', lacher);

  // ---- clavier : au millimètre, ce que la souris ne sait pas faire
  boite.addEventListener('keydown', (e) => {
    if (!choisie || e.target.tagName === 'INPUT') return;
    const pas = e.shiftKey ? 10 : 1;
    const fleches = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, pas], ArrowDown: [0, -pas] };
    if (fleches[e.key]) {
      choisie.x += fleches[e.key][0];
      choisie.y += fleches[e.key][1];
    } else if (e.key === 'r' || e.key === 'R') {
      const angle = (e.key === 'R' ? -1 : 1) * (e.shiftKey ? 1 : PAS_ROTATION);
      choisie.rot = anglesDe(new THREE.Matrix4().makeRotationZ(rad(angle)).multiply(matriceRotation(choisie.rot)));
    } else return;
    e.preventDefault();
    serrer(choisie);
    redessiner();
  });

  // ---- boutons
  let fini;
  const promesse = new Promise((r2) => { fini = r2; });
  let arreter = false;
  const observateur = new ResizeObserver(taille);
  const fermer = (choix) => {
    arreter = true;
    observateur.disconnect();
    controles.dispose();
    rendu.dispose();
    boite.close();
    boite.remove();
    fini(choix);
  };
  const action = (texte, classe, infobulle, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = classe;
    b.textContent = texte;
    if (infobulle) b.title = infobulle;
    b.addEventListener('click', fn);
    actions.append(b);
    return b;
  };
  action('Ranger automatiquement', 'fantome', 'Replacer les pièces en rangées, sans toucher à leur orientation', () => {
    ranger(places, formes, plateau, marge);
    places.forEach(serrer);
    redessiner();
  });
  action('Annuler', 'fantome', null, () => fermer(null));
  action(motSans.texte, 'fantome', motSans.infobulle, () => fermer({ automatique: true }));
  valider = action(motValider, 'primaire', null, () => fermer({
    agencement: places.map(({ piece_id, exemplaire, x, y, rot }) => ({ piece_id, exemplaire, x, y, rot })),
  }));

  // ---- boucle de rendu
  const image = () => {
    if (arreter) return;
    requestAnimationFrame(image);
    controles.update();
    rendu.render(scene, camera);
  };

  if (avertir) toast(avertir);
  boite.addEventListener('cancel', (e) => { e.preventDefault(); fermer(null); });
  boite.showModal();
  taille();
  observateur.observe(vue);
  redessiner();
  image();
  return promesse;
}
