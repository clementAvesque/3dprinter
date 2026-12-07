<script setup>
// Un projet publié, avec son adresse à lui. Voir pages/Galerie.vue pour le pourquoi.
//
// Ce qui est montré est ce que la galerie montrait déjà : titre, pseudonyme de l'auteur, pièces, tailles,
// poids, durée, prix de la matière. Rien de privé, aucun nom, aucun fichier. Un projet retiré par son
// auteur cesse d'exister ici aussi : le serveur répond 404 (serveur/src/api.js) et l'adresse sort du plan
// du site.
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useGalerie } from '../stores/galerie.js';
import { euros, grammes, duree, dimensions, enFrancais, nbPieces, plusGrande } from '../contenu/formats.js';
import VisuelProjet from '../components/VisuelProjet.vue';

const route = useRoute();
const routeur = useRouter();
const galerie = useGalerie();
const projet = computed(() => galerie.parId[route.params.id] || null);
const absent = computed(() => galerie.absents.includes(route.params.id));

// Le titre, la description et les données structurées de cette page sont ceux du projet : ils ne sont
// connus qu'une fois les données arrivées. Au premier affichage elles sont déjà là (le serveur les a
// déposées dans la page) ; en navigation depuis une autre page du site, elles arrivent après.
const charger = async () => {
  montree.value = 1;
  await galerie.chargerProjet(route.params.id).catch(() => {});
  routeur.appliquerEnTete?.();
};

// pièce montrée en 3D (1 = la première). Le visuel n'existe que si l'auteur a partagé ses fichiers :
// sans eux le serveur ne sert aucune pièce, il n'y a rien à dessiner.
const montree = ref(1);
const nomMontree = computed(() => projet.value?.pieces.find((p) => p.n === montree.value)?.nom || '');
onMounted(charger);
watch(() => route.params.id, charger);
</script>

<template>
  <main class="page-contenu" v-if="projet">
    <section>
      <p class="discret"><RouterLink to="/galerie">Galerie</RouterLink></p>
      <h1>{{ projet.titre }}</h1>
      <p class="intro">
        Publié par {{ projet.auteur }} le {{ enFrancais(projet.cree_le) }}, après impression.
        {{ nbPieces(projet) }} pièce{{ nbPieces(projet) > 1 ? 's' : '' }} en PLA,
        {{ dimensions(plusGrande(projet)) }} mm pour la plus grande.
      </p>
    </section>

    <section v-if="projet.photo || projet.ajustable" class="visuel-piece">
      <figure v-if="projet.photo" class="photo-piece">
        <img :src="projet.photo" :alt="`${projet.titre}, pièce imprimée en 3D`"
             :width="projet.photo_taille?.[0]" :height="projet.photo_taille?.[1]">
        <figcaption class="discret">La pièce une fois imprimée, photographiée par {{ projet.auteur }}.</figcaption>
      </figure>

      <template v-if="projet.ajustable">
        <VisuelProjet :projet="projet.id" :piece="montree" :nom="nomMontree" />
        <div v-if="projet.pieces.length > 1" class="choix-piece" role="group" aria-label="pièce à regarder">
          <button v-for="piece in projet.pieces" :key="piece.n" type="button"
                  :class="{ actif: montree === piece.n }" @click="montree = piece.n">{{ piece.nom }}</button>
        </div>
        <p class="discret">
          <template v-if="projet.photo">Et le modèle 3D, à faire tourner : c'est le fichier qui a servi à l'imprimer.</template>
          <template v-else>Le modèle tel qu'il a été imprimé, à la taille choisie par son auteur. Aucune photo :
            les pièces partent chez leurs clients.</template>
        </p>
      </template>
    </section>

    <section class="chiffres">
      <div class="chiffre"><b>{{ grammes(projet.poids_g) }} g</b><span>de PLA</span></div>
      <div class="chiffre"><b>{{ duree(projet.duree_s) }}</b><span>d'impression</span></div>
      <div class="chiffre"><b>{{ euros(projet.prix_matiere_cts) }}</b><span>de matière</span></div>
      <div class="chiffre"><b>{{ projet.reglages.remplissage_pct }} %</b><span>de remplissage</span></div>
    </section>

    <section>
      <h2>Les pièces</h2>
      <table>
        <thead><tr><th>Pièce</th><th>Quantité</th><th>Dimensions</th></tr></thead>
        <tbody>
          <tr v-for="piece in projet.pieces" :key="piece.n">
            <td>{{ piece.nom }}</td>
            <td>{{ piece.quantite }}</td>
            <td>{{ dimensions(piece.dims_mm) }} mm</td>
          </tr>
        </tbody>
      </table>
      <p class="discret">
        Dimensions après mise à l'échelle choisie par l'auteur, bordures d'impression non comprises.
      </p>
    </section>

    <section class="bande">
      <h2>{{ projet.ajustable ? 'Faire imprimer la même pièce' : 'Faire imprimer ta pièce' }}</h2>
      <p v-if="projet.ajustable">
        Son auteur a partagé ses fichiers : tu peux ouvrir ce projet sur ton plateau, changer la taille et
        les quantités, puis le faire imprimer pour toi.
      </p>
      <p v-else>
        Les fichiers de ce projet ne sont pas partagés. Dépose les tiens dans l'atelier : le prix s'affiche
        en quelques secondes.
      </p>
      <div class="appels">
        <RouterLink v-if="projet.ajustable" :to="`/atelier?projet=${projet.id}`" class="appel">Ouvrir dans l'atelier</RouterLink>
        <RouterLink v-else to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir les autres projets</RouterLink>
      </div>
    </section>
  </main>

  <main class="page-texte" v-else-if="absent">
    <h1>Projet introuvable</h1>
    <p>
      Ce projet n'est plus dans la galerie : son auteur l'a retiré, ou la commande a été remboursée.
    </p>
    <p><RouterLink to="/galerie">Voir les projets publiés</RouterLink></p>
  </main>

  <main class="page-texte" v-else>
    <p class="discret">Chargement…</p>
  </main>
</template>

<style scoped>
.visuel-piece { gap: 10px; }
/* la photo garde ses proportions ; largeur et hauteur sont posées sur la balise pour que le navigateur
   réserve la place avant de l'avoir chargée (sinon la page saute sous les yeux du visiteur) */
.photo-piece { margin: 0; display: flex; flex-direction: column; gap: 8px; }
.photo-piece img { width: 100%; height: auto; max-height: 70vh; object-fit: contain;
  border-radius: 16px; border: 1px solid var(--bord); background: var(--fond-vue); }
.choix-piece { display: flex; flex-wrap: wrap; gap: 8px; }
.choix-piece button {
  border: 1px solid var(--bord); background: var(--fond-carte); color: var(--texte);
  padding: 7px 12px; border-radius: 999px; font-size: 14px; cursor: pointer;
}
.choix-piece button.actif { border-color: var(--accent); color: var(--accent); font-weight: 600; }
</style>
