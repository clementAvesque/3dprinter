<script setup>
// « À lire aussi » au bas des guides. Le pied de page relie déjà tout à tout, avec un mot par lien ; ici
// le lien dit de quoi parle la page d'arrivée, et ne mène qu'à celles qui prolongent la lecture. C'est
// ce qui manquait : /impression-3d-en-ligne n'était cité dans le texte que par l'accueil.
const props = defineProps({ page: { type: String, required: true } });

const GUIDES = {
  '/impression-3d-en-ligne': ['Impression 3D en ligne', "Les étapes d'une commande, les délais réels et ce qu'il faut vérifier avant d'envoyer un fichier."],
  '/prix-impression-3d': ["Prix d'une impression 3D", "Ce qui est compté dans le poids, des exemples chiffrés et cinq façons de payer moins."],
  '/prototype-petite-serie-3d': ['Prototype et petite série', "De la première version à cinquante exemplaires, sans moule."],
  '/figurine-maquette-a-peindre-3d': ['Figurine et maquette à peindre', "En PLA blanc ou noir : quelle taille choisir, comment poncer, apprêter et peindre."],
  '/precision-impression-3d': ['Précision et tolérances', "Les écarts à prévoir et le jeu à dessiner pour que les pièces s'emboîtent."],
  '/pla-impression-3d': ["Le PLA en impression 3D", "Chaleur, efforts, soleil, eau : ce que la matière supporte."],
  '/pieces-de-rechange-3d': ['Pièce de rechange en plastique', "Refaire une pièce cassée ou introuvable à partir d'un fichier STL."],
  '/boitier-sur-mesure-3d': ['Boîtier électronique sur mesure', "Pour ESP32, Arduino, Raspberry Pi ou ta propre carte."],
};
const SUITES = {
  '/impression-3d-en-ligne': ['/prix-impression-3d', '/prototype-petite-serie-3d', '/pieces-de-rechange-3d'],
  '/prix-impression-3d': ['/impression-3d-en-ligne', '/prototype-petite-serie-3d', '/pla-impression-3d'],
  '/prototype-petite-serie-3d': ['/impression-3d-en-ligne', '/precision-impression-3d', '/boitier-sur-mesure-3d'],
  '/precision-impression-3d': ['/prototype-petite-serie-3d', '/boitier-sur-mesure-3d', '/impression-3d-en-ligne'],
  '/pla-impression-3d': ['/pieces-de-rechange-3d', '/impression-3d-en-ligne', '/figurine-maquette-a-peindre-3d'],
  '/pieces-de-rechange-3d': ['/impression-3d-en-ligne', '/precision-impression-3d', '/prix-impression-3d'],
  '/boitier-sur-mesure-3d': ['/prototype-petite-serie-3d', '/pieces-de-rechange-3d', '/prix-impression-3d'],
  '/figurine-maquette-a-peindre-3d': ['/prix-impression-3d', '/pla-impression-3d', '/impression-3d-en-ligne'],
  '/impression-3d-haute-savoie': ['/impression-3d-en-ligne', '/prix-impression-3d', '/figurine-maquette-a-peindre-3d'],
  '/projets-iot': ['/boitier-sur-mesure-3d', '/prototype-petite-serie-3d', '/impression-3d-en-ligne'],
};
const suites = SUITES[props.page].map((adresse) => [adresse, ...GUIDES[adresse]]);
</script>

<template>
  <section>
    <div class="section-tete">
      <h2>À lire aussi</h2>
      <p class="etiquette">Guides</p>
    </div>
    <div class="references">
      <article v-for="[adresse, titre, texte] in suites" :key="adresse" class="reference">
        <h3><RouterLink :to="adresse">{{ titre }}</RouterLink></h3>
        <p>{{ texte }}</p>
      </article>
    </div>
  </section>
</template>
