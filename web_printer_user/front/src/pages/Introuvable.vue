<script setup>
// Page servie pour toute adresse qui ne correspond à aucune route (src/router.js, route attrape-tout).
// Le serveur répond 404 sur ces adresses (serveur/src/api.js) : c'est ce qui compte pour les moteurs de
// recherche. Cette page est ce que voit le visiteur, et elle lui propose les deux chemins utiles plutôt
// que de le renvoyer à l'accueil sans explication — ce que faisait la version précédente.
</script>

<template>
  <main class="page-texte">
    <h1>Page introuvable</h1>
    <p>
      Cette adresse ne correspond à aucune page du site. Elle a peut-être été mal recopiée, ou la page
      a changé d'adresse depuis le lien que tu as suivi.
    </p>
    <div class="appels">
      <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
      <RouterLink to="/" class="appel discrete">Comment ça marche</RouterLink>
    </div>
    <p class="liens">
      <RouterLink to="/galerie">Voir la galerie</RouterLink>
      <RouterLink to="/prix-impression-3d">Les prix</RouterLink>
      <RouterLink to="/impression-3d-en-ligne">Commander en ligne</RouterLink>
    </p>
  </main>
</template>

<style scoped>
/* la règle générale .liens écarte ses enfants aux deux bords : ici, deux liens côte à côte */
.liens { display: flex; flex-wrap: wrap; justify-content: flex-start; gap: 18px; }
</style>
