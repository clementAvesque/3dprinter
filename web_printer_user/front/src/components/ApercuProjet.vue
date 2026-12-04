<script setup>
// Vignette d'un projet de la galerie : le STL de sa première pièce, dessiné en 3D.
//
// Les clients nomment mal leurs fichiers : sur une carte, seule la forme permet de reconnaître une pièce.
// Au repos la vignette montre le modèle immobile, de trois quarts ; tant que la souris reste sur la carte
// (ou qu'elle a le focus clavier), il tourne lentement — comme l'aperçu du panneau d'administration.
//
// Deux économies, parce qu'une galerie peut contenir 120 projets dont les STL pèsent des dizaines de Mo :
//  - le STL n'est téléchargé que lorsque la carte approche de l'écran (IntersectionObserver) ;
//  - la géométrie est libérée dès l'image peinte, et rechargée au survol (le navigateur la garde en cache
//    10 min). Les pixels, eux, restent dans le canevas : une vignette immobile ne coûte plus rien.
//
// Le chargement automatique est plafonné (MAX_AUTO_OCTETS), le survol ne l'est pas : pointer une carte est
// un geste volontaire. Un très gros projet n'a donc pas d'aperçu tant qu'on ne l'a pas survolé une fois ;
// ensuite ses pixels restent et la vignette l'affiche immobile, comme les autres.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { HAUTEUR, LARGEUR, MAX_AUTO_OCTETS, chargerGeometrie, dessiner, oublier } from '../lib/apercu3d.js';

const props = defineProps({
  projet: { type: String, required: true },   // uuid de la publication
  piece: { type: Number, default: 1 },        // numéro de la pièce à montrer (1 = la première)
  tourne: Boolean,                            // la carte est survolée, ou a le focus clavier
});

const ANGLE_REPOS = 0.6;                      // de trois quarts, comme sur le plateau
const canevas = ref(null);
const dessine = ref(false);                   // une image a été peinte : le cube générique s'efface
const chargement = ref(false);                // téléchargement demandé par un survol : il peut durer

let geo = null;
let angle = ANGLE_REPOS;
let anim = 0;
let jeton = 0;                                // invalide un chargement dont on n'a plus besoin
let lance = false;
let observateur = null;

const animable = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function liberer() {
  if (!geo) return;
  oublier(geo);
  geo.dispose();
  geo = null;
}

function peindre() {
  if (!canevas.value || !geo) return;
  dessiner(canevas.value, geo, angle);
  dessine.value = true;
}

function boucler() {
  anim = requestAnimationFrame(boucler);
  angle += 0.012;
  peindre();
}

function arreter() {
  if (anim) cancelAnimationFrame(anim);
  anim = 0;
}

// garder : on conserve la géométrie pour animer ; sinon une seule image, puis la mémoire est rendue.
// Un aperçu impossible (STL trop gros, fichier retiré, réseau) laisse simplement le cube générique.
async function montrer(garder) {
  lance = true;
  const mien = ++jeton;
  if (!geo) {
    let g;
    // le survol ne plafonne pas : un gros projet vaut la seconde d'attente qu'on lui a accordée
    chargement.value = garder;
    try {
      g = await chargerGeometrie(props.projet, props.piece, garder ? 0 : MAX_AUTO_OCTETS);
    } catch {
      return;
    } finally {
      if (mien === jeton) chargement.value = false;
    }
    if (mien !== jeton) { g.dispose(); return; }
    geo = g;
  }
  peindre();
  if (garder && animable()) boucler();
  else liberer();
}

watch(() => props.tourne, (t) => {
  if (t) { montrer(true); return; }
  arreter();
  angle = ANGLE_REPOS;
  peindre();                                  // revient à la pose de départ, immobile
  jeton += 1;                                 // un chargement encore en vol ne servira plus
  chargement.value = false;                   // son « finally » ne s'en chargera plus : le jeton a changé
  liberer();
});

onMounted(() => {
  observateur = new IntersectionObserver((entrees) => {
    if (!entrees.some((e) => e.isIntersecting)) return;
    observateur.disconnect();
    observateur = null;
    if (!lance) montrer(props.tourne);
  }, { rootMargin: '200px' });
  observateur.observe(canevas.value);
});

onBeforeUnmount(() => {
  observateur?.disconnect();
  arreter();
  jeton += 1;
  liberer();
});
</script>

<template>
  <span class="apercu">
    <canvas ref="canevas" :width="LARGEUR" :height="HAUTEUR" :class="{ vu: dessine }"></canvas>
    <span v-if="!dessine" class="attente">
      <svg class="cube" viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
        <path d="M32 6l22 12v28L32 58 10 46V18z M32 6v52 M10 18l22 12 22-12" fill="none"
              stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
      </svg>
      <small v-if="chargement">aperçu…</small>
    </span>
  </span>
</template>

<style scoped>
.apercu { position: absolute; inset: 0; display: grid; place-items: center; }
canvas { width: 100%; height: 100%; opacity: 0; transition: opacity .3s; }
canvas.vu { opacity: 1; }
.attente { position: absolute; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.attente small { font-size: 11px; color: var(--discret); }
@media (prefers-reduced-motion: reduce) { canvas { transition: none; } }
</style>
