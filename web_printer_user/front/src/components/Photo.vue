<script setup>
// Un emplacement de photo dans une page. Tant que la photo n'existe pas, il montre ce que la page lui
// donne en contenu — l'illustration dessinée qui tenait la place jusque-là — ou rien du tout si elle
// ne lui donne rien. Les pages réservent donc leur place dès maintenant, et chaque photo ajoutée
// apparaît sans qu'aucune page ne soit retouchée. Ce qu'il faut savoir d'une photo : contenu/photos.js.
//
// Ce que la balise porte, et pourquoi :
//   width / height : les dimensions réelles, pour que le navigateur réserve la place avant d'avoir
//     l'image. Sans elles, le texte saute quand la photo arrive — le décalage de mise en page que
//     Google mesure, et qui coûte des positions.
//   srcset / sizes : plusieurs largeurs, le navigateur prend celle qui correspond à son écran. Un
//     téléphone ne télécharge pas l'image prévue pour un grand écran.
//   loading / decoding : chargée seulement quand elle approche de l'écran, décodée sans bloquer le
//     reste. Sauf « prioritaire », pour une photo visible d'emblée : la retarder abîmerait le LCP.
//   fetchpriority : dit au navigateur de la demander avant le reste quand elle est prioritaire.
import { computed } from 'vue';
import { photo } from '../contenu/photos.js';

const props = defineProps({
  nom: { type: String, required: true },
  // largeur que la photo occupera à l'écran, pour que le navigateur choisisse le bon fichier
  tailles: { type: String, default: '(max-width: 720px) 100vw, 480px' },
  // true pour une photo visible sans défiler : chargée tout de suite, en priorité
  prioritaire: { type: Boolean, default: false },
});

const p = computed(() => photo(props.nom));
</script>

<template>
  <figure v-if="p" class="photo">
    <img
      :src="p.src" :srcset="p.srcset" :sizes="tailles" :alt="p.alt"
      :width="p.largeur" :height="p.hauteur"
      :loading="prioritaire ? 'eager' : 'lazy'"
      :fetchpriority="prioritaire ? 'high' : 'auto'"
      decoding="async">
    <figcaption v-if="p.legende">{{ p.legende }}</figcaption>
  </figure>
  <!-- pas encore de photo : l'illustration que la page a prévue, s'il y en a une -->
  <figure v-else-if="$slots.default" class="photo attente"><slot /></figure>
</template>

<style scoped>
.photo { margin: 0; display: flex; flex-direction: column; gap: 8px; }
/* hauteur automatique à partir des attributs width et height : la place est réservée, rien ne saute */
.photo img { width: 100%; height: auto; display: block; border-radius: 14px; border: 1px solid var(--bord); }
.photo figcaption { font-size: 13px; color: var(--discret); }
</style>
