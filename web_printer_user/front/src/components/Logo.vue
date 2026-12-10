<script setup>
// Le logo : une imprimante 3D vue de face, en aplats sur une grille de 32 × 32.
// Il remplace l'ancienne buse à l'envers, qu'on lisait comme un cône.
//   cadre (montants, traverse, plateau) : barres de 3 unités, encre
//   tête d'impression : bloc 10 × 6 et buse trapézoïdale, accent
//   pièce en cours : deux couches empilées sur le plateau, encre
// L'encre est « currentColor » : le logo suit la couleur du texte, donc le thème clair comme le sombre.
defineProps({ taille: { type: Number, default: 30 } });
</script>

<template>
  <svg :width="taille" :height="taille" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <!-- cadre -->
    <path d="M2 2h28v3H2zM2 27h28v3H2zM2 2h3v28H2zM27 2h3v28h-3z" fill="currentColor" />
    <!-- tête d'impression et buse -->
    <path d="M11 8h10v6H11z" fill="#FF5A1F" />
    <path d="M13 14h6l-2 4h-2z" fill="#FF5A1F" />
    <!-- pièce en cours, posée sur le plateau -->
    <path d="M13 19h6v2.5h-6zM11 21.5h10V24H11zM8 24h16v2H8z" fill="currentColor" />
  </svg>
</template>
