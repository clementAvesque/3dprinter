// Aperçu 3D d'un STL dans une vignette de la galerie.
//
// Une SEULE scène three.js sert toutes les vignettes : un contexte WebGL par vignette serait fermé par le
// navigateur au bout d'une quinzaine (voir web_printer_admin/en_ligne/apercu-stl.js). La scène est rendue
// dans un canevas unique, hors écran, puis l'image est recopiée (drawImage) dans le canevas 2D de chaque
// vignette. Une vignette immobile ne coûte donc rien du tout — ses pixels restent dessinés — et seule
// celle que la souris survole est redessinée à chaque image.
//
// Aucune géométrie n'est gardée ici : chaque appel à chargerGeometrie rend une géométrie neuve, que
// l'appelant libère dès qu'il a fini (dispose). C'est le cache HTTP du navigateur qui évite de retélécharger
// (le serveur répond « private, max-age=600 » sur /galerie/:id/pieces/:n) ; 120 projets d'un million de
// triangles ne peuvent ainsi jamais s'accumuler en mémoire.

import * as THREE from 'three';
import { telechargerStlProjet } from '../api.js';
import { lireOctets } from './stl.js';

export const LARGEUR = 320;                 // taille du rendu, en pixels ; même proportion que .vignette (4/3)
export const HAUTEUR = 240;

// Filet de sécurité du chargement AUTOMATIQUE, celui qui part tout seul quand la carte approche de l'écran.
// Il ne devrait plus servir : le serveur rend un maillage allégé (/galerie/:id/pieces/:n/apercu), qui pèse
// quelques centaines de Ko. Il ne joue que si cette route manque et qu'on retombe sur le fichier complet —
// imposer 38 Mo à un visiteur sur mobile pour une image de 230 px qu'il n'a pas demandée serait brutal.
// Au survol il n'y a pas de plafond : pointer une carte est un geste volontaire.
export const MAX_AUTO_OCTETS = 16 * 1024 * 1024;

const css = (n, d) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d;

let moteur = null;

function creerMoteur() {
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  rendu.setPixelRatio(1);                   // le canevas fait déjà LARGEUR px, recopié à la taille de la vignette
  rendu.setSize(LARGEUR, HAUTEUR, false);   // false : pas de style en ligne sur le canevas
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, LARGEUR / HAUTEUR, 0.1, 10000);
  scene.add(new THREE.AmbientLight(0xffffff, 1.7));
  const lampe = new THREE.DirectionalLight(0xffffff, 2.2);
  lampe.position.set(1, 2, 2);
  scene.add(lampe);
  const pivot = new THREE.Group();          // tourne sur l'axe vertical
  const assiette = new THREE.Group();       // Z du STL vers le haut (three.js est en Y vers le haut)
  assiette.rotation.x = -Math.PI / 2;
  pivot.add(assiette);
  scene.add(pivot);
  moteur = { rendu, scene, camera, pivot, assiette, maille: null, posee: null, couleur: '' };
  return moteur;
}

// Place la géométrie dans la scène et recadre la caméra dessus. La géométrie n'est pas modifiée (c'est
// l'appelant qui la possède) : la maille est décalée pour la centrer sur son encombrement.
function poser(m, geo, couleur) {
  if (m.posee === geo && m.couleur === couleur) return;
  if (m.maille) {
    m.assiette.remove(m.maille);
    m.maille.material.dispose();
  }
  const matiere = new THREE.MeshPhongMaterial({ color: couleur, shininess: 20, flatShading: true });
  m.maille = new THREE.Mesh(geo, matiere);
  const b = geo.boundingBox;
  m.maille.position.set(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
  m.assiette.add(m.maille);
  const rayon = geo.boundingSphere?.radius || 1;
  const recul = (rayon / Math.tan((m.camera.fov * Math.PI) / 360)) * 1.25;
  m.camera.position.set(0, recul * 0.45, recul);
  m.camera.lookAt(0, 0, 0);
  m.posee = geo;
  m.couleur = couleur;
}

/** Dessine `geo`, tournée de `angle` radians, dans le canevas 2D `cible`. */
export function dessiner(cible, geo, angle) {
  const ctx = cible.getContext('2d');
  if (!ctx) return;
  const m = moteur || creerMoteur();
  poser(m, geo, css('--accent', '#2563eb'));
  m.pivot.rotation.y = angle;
  m.rendu.render(m.scene, m.camera);
  ctx.clearRect(0, 0, cible.width, cible.height);
  ctx.drawImage(m.rendu.domElement, 0, 0, cible.width, cible.height);
}

/**
 * Géométrie de la pièce `n` du projet `id`, prête à être dessinée. Neuve à chaque appel : l'appelant
 * appelle dispose() dès qu'il n'en a plus besoin.
 * maxOctets : plafond de téléchargement ; 0 (par défaut) pour ne pas plafonner.
 */
export async function chargerGeometrie(id, n, maxOctets = 0) {
  // Le maillage d'aperçu du serveur d'abord : même forme, des dizaines de fois plus léger (36,6 Mo -> 1,3 Mo
  // sur « panda roux »). S'il manque — serveur plus ancien, ou fichier qu'il n'a pas su alléger — on retombe
  // sur le fichier complet, avec son plafond.
  let octets;
  try {
    octets = await telechargerStlProjet(id, n, { apercu: true });
  } catch {
    octets = await telechargerStlProjet(id, n, { maxOctets });
  }
  const { geometrie } = lireOctets(octets, `projet-${id}-${n}.stl`);
  geometrie.computeBoundingSphere();
  return geometrie;
}

/** La maille affichée pointe peut-être sur une géométrie que l'appelant vient de libérer : on l'enlève. */
export function oublier(geo) {
  if (!moteur || moteur.posee !== geo) return;
  moteur.assiette.remove(moteur.maille);
  moteur.maille.material.dispose();
  moteur.maille = null;
  moteur.posee = null;
}
