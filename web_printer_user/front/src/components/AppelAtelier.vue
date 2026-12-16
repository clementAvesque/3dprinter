<script setup>
// Appel vers l'atelier posé au milieu d'une page de contenu.
//
// Pourquoi : chaque page de contenu n'avait qu'un seul lien vers l'atelier, dans sa bande finale, à 97 %
// du gabarit. Ces pages font 800 à 1 400 mots et cinq à sept sections ; quelqu'un qui s'arrête à la
// troisième n'a jamais été invité nulle part. L'atelier est pourtant le seul endroit du site où l'on
// fait quelque chose.
//
// Pourquoi un composant plutôt que le même bloc recopié sept fois : le texte, lui, n'est PAS le même
// d'une page à l'autre. Un bouton identique répété au milieu de chaque page se lit comme un bandeau de
// publicité et se saute comme tel. Celui-ci reprend le sujet de la page d'où on le lit — le prix sur la
// page des prix, les cotes sur celle des boîtiers — et reste donc une suite de ce qu'on vient de lire.
// Le composant tient la forme, chaque page écrit ses deux phrases.
//
// La forme est volontairement plus discrète que `.bande final` : un filet, un liseré d'accent à gauche,
// une ligne de texte, un bouton. La bande finale reste la conclusion de la page ; celui-ci n'est qu'une
// porte ouverte en passant, et ne doit pas lui voler son rôle.
defineProps({
  // ce que le lecteur vient d'apprendre, retourné en invitation — une phrase courte
  titre: { type: String, required: true },
  // pourquoi ça vaut le coup d'y aller maintenant, en une phrase
  texte: { type: String, required: true },
  // libellé du bouton : « Déposer mes fichiers » sauf quand la page appelle autre chose
  bouton: { type: String, default: 'Déposer mes fichiers' },
});
</script>

<template>
  <aside class="appel-atelier">
    <div class="mot">
      <strong>{{ titre }}</strong>
      <p>{{ texte }}</p>
    </div>
    <RouterLink to="/atelier" class="appel">{{ bouton }}</RouterLink>
  </aside>
</template>

<style scoped>
.appel-atelier {
  display: flex; align-items: center; justify-content: space-between; gap: 20px 32px; flex-wrap: wrap;
  border: 1px solid var(--filet); border-left: 2px solid var(--accent);
  padding: 20px 24px; margin: 0 0 clamp(40px, 5vw, 64px);
}
/* la colonne de texte peut rétrécir, le bouton non : sous 520 px le bouton passe à la ligne entier
   plutôt que de se couper en deux */
.mot { display: flex; flex-direction: column; gap: 5px; flex: 1 1 260px; min-width: 0; }
.mot strong { font-size: 16px; line-height: 1.35; color: var(--encre); }
.mot p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--texte); }
</style>
