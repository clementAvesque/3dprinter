<script setup>
// Visuel 3D d'une pièce publiée, en grand, sur la page d'un projet (pages/Projet.vue).
//
// La galerie n'a aucune photo : ce sont des pièces imprimées pour des clients, personne ne les
// photographie. Le modèle 3D est donc le seul vrai visuel disponible — et il a un avantage sur une photo :
// le visiteur le tourne pour voir la forme sous tous les angles.
//
// Différence avec la vignette de la galerie (components/ApercuProjet.vue) : là-bas une seule scène WebGL
// sert 120 vignettes recopiées en 2D, parce qu'un navigateur ferme les contextes au-delà d'une quinzaine.
// Ici il n'y a qu'un visuel sur la page : il a son propre contexte, donc la souris peut le manipuler
// (OrbitControls) et il se redessine en continu.
//
// Économies : le maillage n'est téléchargé que lorsque le visuel approche de l'écran, et la boucle de rendu
// ne tourne que lorsqu'il est visible et que l'onglet est au premier plan.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { chargerGeometrie } from '../lib/apercu3d.js';

const props = defineProps({
  projet: { type: String, required: true },   // uuid de la publication
  piece: { type: Number, default: 1 },        // numéro de la pièce à montrer (1 = la première)
  nom: { type: String, default: '' },         // nom de la pièce, pour la description du visuel
});

const cadre = ref(null);
const toile = ref(null);
const etat = ref('attente');                  // attente | chargement | pret | absent

let rendu = null;
let scene = null;
let camera = null;
let controles = null;
let assiette = null;
let maille = null;
let geo = null;
let anim = 0;
let jeton = 0;                                // invalide un chargement dont on n'a plus besoin
let observateur = null;
let tailles = null;
let visible = false;

const anime = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- scène

function creer() {
  try {
    rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true, canvas: toile.value });
  } catch {
    return false;                             // pas de WebGL : le visiteur garde le cube générique
  }
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 4 / 3, 0.1, 10000);
  scene.add(new THREE.AmbientLight(0xffffff, 1.7));
  const lampe = new THREE.DirectionalLight(0xffffff, 2.2);
  lampe.position.set(1, 2, 2);
  scene.add(lampe);
  assiette = new THREE.Group();               // le Z du STL vers le haut (three.js est en Y vers le haut)
  assiette.rotation.x = -Math.PI / 2;
  scene.add(assiette);

  controles = new OrbitControls(camera, rendu.domElement);
  controles.enablePan = false;
  controles.enableDamping = true;
  controles.rotateSpeed = 0.9;
  controles.autoRotate = anime();             // tourne doucement tant que personne n'y touche
  controles.autoRotateSpeed = 1.1;
  // dès que le visiteur prend la main, la pièce cesse de tourner toute seule : c'est lui qui la place
  controles.addEventListener('start', () => { controles.autoRotate = false; });
  mesurer();
  return true;
}

function mesurer() {
  if (!rendu || !cadre.value) return;
  const l = cadre.value.clientWidth;
  const h = Math.round((l * 3) / 4);
  rendu.setSize(l, h, false);
  camera.aspect = l / h;
  camera.updateProjectionMatrix();
}

// Pose la géométrie, centrée sur son encombrement, et recule la caméra pour la cadrer en entier.
function poser(g) {
  if (maille) {
    assiette.remove(maille);
    maille.material.dispose();
  }
  const couleur = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2563eb';
  maille = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: couleur, shininess: 20, flatShading: true }));
  const b = g.boundingBox;
  maille.position.set(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
  assiette.add(maille);
  const rayon = g.boundingSphere?.radius || 1;
  const recul = (rayon / Math.tan((camera.fov * Math.PI) / 360)) * 1.25;
  camera.position.set(0, recul * 0.45, recul);
  controles.target.set(0, 0, 0);
  controles.minDistance = rayon * 0.6;
  controles.maxDistance = recul * 3;
  controles.update();
}

function boucler() {
  anim = requestAnimationFrame(boucler);
  if (!visible || document.hidden) return;    // hors écran ou onglet en arrière-plan : rien à dessiner
  controles.update();
  rendu.render(scene, camera);
}

// ---------------------------------------------------------------- chargement

function liberer() {
  if (maille) {
    assiette?.remove(maille);
    maille.material.dispose();
    maille = null;
  }
  geo?.dispose();
  geo = null;
}

async function charger() {
  const mien = ++jeton;
  etat.value = 'chargement';
  let g;
  try {
    g = await chargerGeometrie(props.projet, props.piece);
  } catch {
    if (mien === jeton) etat.value = 'absent';
    return;
  }
  if (mien !== jeton) { g.dispose(); return; }
  if (!rendu && !creer()) { g.dispose(); etat.value = 'absent'; return; }
  liberer();
  geo = g;
  poser(geo);
  etat.value = 'pret';
  if (!anim) boucler();
}

watch(() => props.piece, () => { if (etat.value !== 'attente') charger(); });

onMounted(() => {
  // le maillage ne part qu'une fois le visuel proche de l'écran, et la boucle ne tourne que s'il est visible
  observateur = new IntersectionObserver((entrees) => {
    visible = entrees.some((e) => e.isIntersecting);
    if (visible && etat.value === 'attente') charger();
  }, { rootMargin: '200px' });
  observateur.observe(cadre.value);
  tailles = new ResizeObserver(mesurer);
  tailles.observe(cadre.value);
});

onBeforeUnmount(() => {
  observateur?.disconnect();
  tailles?.disconnect();
  jeton += 1;
  if (anim) cancelAnimationFrame(anim);
  anim = 0;
  liberer();
  controles?.dispose();
  rendu?.dispose();
  rendu = null;
});
</script>

<template>
  <div class="visuel" ref="cadre">
    <canvas ref="toile" :class="{ vu: etat === 'pret' }"
            :aria-label="nom ? `Modèle 3D de la pièce ${nom}, à faire tourner avec la souris` : 'Modèle 3D de la pièce'"></canvas>
    <div v-if="etat !== 'pret'" class="attente">
      <svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">
        <path d="M32 6l22 12v28L32 58 10 46V18z M32 6v52 M10 18l22 12 22-12" fill="none"
              stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
      </svg>
      <small v-if="etat === 'chargement'">chargement du modèle…</small>
      <small v-else-if="etat === 'absent'">modèle 3D indisponible</small>
    </div>
    <p v-if="etat === 'pret'" class="aide">Glisse pour tourner · molette pour approcher</p>
  </div>
</template>

<style scoped>
.visuel {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 16px;
  border: 1px solid var(--bord);
  background: var(--fond-vue);
  overflow: hidden;
  display: grid;
  place-items: center;
}
canvas { width: 100%; height: 100%; display: block; opacity: 0; transition: opacity .3s; touch-action: none; }
canvas.vu { opacity: 1; cursor: grab; }
canvas.vu:active { cursor: grabbing; }
.attente { position: absolute; display: flex; flex-direction: column; align-items: center; gap: 8px; color: var(--bord-fort); }
.attente small { font-size: 12px; color: var(--discret); }
.aide {
  position: absolute; bottom: 10px; right: 12px; margin: 0;
  font-size: 12px; color: var(--discret); background: color-mix(in srgb, var(--fond-carte) 80%, transparent);
  padding: 4px 8px; border-radius: 999px; pointer-events: none;
}
@media (prefers-reduced-motion: reduce) { canvas { transition: none; } }
</style>
