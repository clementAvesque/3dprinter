<script setup>
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useSession } from './stores/session.js';

const session = useSession();
const route = useRoute();
// atelier : le plateau 3D occupe tout l'écran, les liens légaux sont dans son panneau
const atelier = computed(() => route.name === 'atelier');
onMounted(() => session.charger());
</script>

<template>
  <header class="entete" :class="{ flottante: atelier }">
    <RouterLink to="/" class="marque">
      <img src="/favicon.svg" alt="" width="28" height="28">
      <span>Impression 3D</span>
    </RouterLink>
    <!-- « Découper » (atelier) puis l'espace compte, à côté -->
    <div id="actions-entete" class="actions-entete"></div>
    <nav>
      <!-- Les pages qui se lisent doivent être atteignables depuis n'importe où, en texte : elles
           n'étaient reliées que par le pied de page, donc presque pas depuis l'accueil. -->
      <RouterLink to="/galerie" class="lien-entete">Galerie</RouterLink>
      <RouterLink to="/projets-iot" class="lien-entete">Projets IoT</RouterLink>
      <RouterLink v-if="!atelier" to="/atelier" class="bouton-compte principal">Déposer mes fichiers</RouterLink>
      <RouterLink v-if="session.client" to="/compte" class="bouton-compte" title="Mon espace compte">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/>
          <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <span>Mon compte</span>
      </RouterLink>
      <RouterLink v-else-if="session.charge" to="/connexion" class="bouton-compte">Se connecter</RouterLink>
    </nav>
  </header>
  <RouterView />
  <!-- Toutes les pages qui se lisent sont ici, en texte : c'est ce qui les relie entre elles, et ce qui
       les rend atteignables depuis n'importe où — par un visiteur comme par un moteur de recherche.
       Deux rangs : ce qui se lit, puis les pages obligatoires. -->
  <footer v-if="!atelier" class="pied">
    <nav class="rang">
      <RouterLink to="/atelier">Atelier</RouterLink>
      <RouterLink to="/galerie">Galerie</RouterLink>
      <RouterLink to="/impression-3d-en-ligne">Commander en ligne</RouterLink>
      <RouterLink to="/prix-impression-3d">Prix</RouterLink>
      <RouterLink to="/precision-impression-3d">Précision</RouterLink>
      <RouterLink to="/pla-impression-3d">Le PLA</RouterLink>
      <RouterLink to="/pieces-de-rechange-3d">Pièces de rechange</RouterLink>
      <RouterLink to="/boitier-sur-mesure-3d">Boîtiers sur mesure</RouterLink>
      <RouterLink to="/projets-iot">Projets IoT</RouterLink>
    </nav>
    <nav class="rang">
      <RouterLink to="/cgv">CGV</RouterLink>
      <RouterLink to="/mentions-legales">Mentions légales</RouterLink>
      <RouterLink to="/confidentialite">Confidentialité</RouterLink>
    </nav>
  </footer>
</template>

<style scoped>
.pied { flex-direction: column; gap: 10px; }
.rang { display: flex; flex-wrap: wrap; justify-content: center; gap: 18px; }
</style>
