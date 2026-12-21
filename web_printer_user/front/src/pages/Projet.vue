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
// Les mêmes catalogues que la fenêtre de l'atelier et la page des pièces de rechange : une seule liste
// (contenu/catalogues.js), sans quoi les trois endroits finiraient par ne plus dire la même chose.
import { CATALOGUES } from '../contenu/catalogues.js';

const route = useRoute();
const routeur = useRouter();
const galerie = useGalerie();
const projet = computed(() => galerie.parId[route.params.id] || null);
const absent = computed(() => galerie.absents.includes(route.params.id));

// Le titre, la description et les données structurées de cette page sont ceux du projet : ils ne sont
// connus qu'une fois les données arrivées. Au premier affichage elles sont déjà là (le serveur les a
// déposées dans la page) ; en navigation depuis une autre page du site, elles arrivent après.
const charger = async () => {
  montree.value = 0;
  vueN.value = 1;
  await galerie.chargerProjet(route.params.id).catch(() => {});
  routeur.appliquerEnTete?.();
};

// Photos de la pièce imprimée, déposées par son auteur (jusqu'à trois). Elles ont remplacé le modèle 3D
// qui tenait cette place : un maillage gris qui tourne ne montre ni la couleur, ni les couches, ni la
// taille de la pièce dans une main. La première est la grande ; les autres sont des vignettes à cliquer.
const montree = ref(0);
const grande = computed(() => projet.value?.photos?.[montree.value] || projet.value?.photos?.[0] || null);

// Faute de photo : la vue de la pièce, dessinée par le serveur à partir du fichier d'impression d'origine
// (serveur/src/vue-stl.js). Ce n'est pas le maillage allégé des vignettes — celui-là, affiché en grand,
// montre ses facettes. Une pièce par vue : le projet peut en compter plusieurs.
const vueN = ref(1);
const piecesVues = computed(() => projet.value?.pieces.filter((p) => p.vue) || []);
const vueMontree = computed(() => piecesVues.value.find((p) => p.n === vueN.value) || piecesVues.value[0] || null);
onMounted(charger);
watch(() => route.params.id, charger);
</script>

<template>
  <main class="page-contenu" v-if="projet">
    <section>
      <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span>
        <RouterLink to="/galerie">Galerie</RouterLink> <span>/</span> <span>{{ projet.titre }}</span></p>
      <h1>{{ projet.titre }}</h1>
      <p class="intro">
        Publié par {{ projet.auteur }} le {{ enFrancais(projet.cree_le) }}, après impression.
        {{ nbPieces(projet) }} pièce{{ nbPieces(projet) > 1 ? 's' : '' }} en PLA,
        {{ dimensions(plusGrande(projet)) }} mm pour la plus grande.
      </p>
    </section>

    <section v-if="grande" class="visuel-piece">
      <figure class="photo-piece">
        <img :src="grande.adresse" :alt="`${projet.titre}, pièce imprimée en 3D`"
             :width="grande.taille[0]" :height="grande.taille[1]">
        <figcaption class="discret">
          La pièce une fois imprimée, photographiée par {{ projet.auteur }}.
        </figcaption>
      </figure>
      <div v-if="projet.photos.length > 1" class="choix-photo" role="group" aria-label="photos de la pièce">
        <button v-for="(ph, i) in projet.photos" :key="ph.adresse" type="button"
                :class="{ actif: i === montree }" :aria-pressed="i === montree" @click="montree = i">
          <img :src="ph.adresse" :alt="`Photo ${i + 1} de ${projet.titre}`"
               :width="ph.taille[0]" :height="ph.taille[1]" loading="lazy">
        </button>
      </div>
    </section>

    <section v-else-if="vueMontree" class="visuel-piece">
      <figure class="photo-piece">
        <img :src="vueMontree.vue" :alt="`${vueMontree.nom}, pièce du projet ${projet.titre}`"
             :width="projet.vue_taille?.[0]" :height="projet.vue_taille?.[1]">
        <figcaption class="discret">
          Vue dessinée à partir du fichier qui a servi à l'imprimer, à sa forme exacte.
          {{ projet.auteur }} n'a pas encore déposé de photo de la pièce réelle.
        </figcaption>
      </figure>
      <div v-if="piecesVues.length > 1" class="choix-piece" role="group" aria-label="pièce à regarder">
        <button v-for="p in piecesVues" :key="p.n" type="button"
                :class="{ actif: vueMontree.n === p.n }" :aria-pressed="vueMontree.n === p.n"
                @click="vueN = p.n">{{ p.nom }}</button>
      </div>
    </section>

    <section class="chiffres">
      <div class="chiffre"><span class="index">01 / Poids</span><b>{{ grammes(projet.poids_g) }} g</b><span>de PLA</span></div>
      <div class="chiffre"><span class="index">02 / Durée</span><b>{{ duree(projet.duree_s) }}</b><span>d'impression</span></div>
      <div class="chiffre"><span class="index">03 / Matière</span><b>{{ euros(projet.prix_matiere_cts) }}</b><span>de matière</span></div>
      <div class="chiffre"><span class="index">04 / Remplissage</span><b>{{ projet.reglages.remplissage_pct }} %</b><span>de remplissage</span></div>
    </section>

    <section>
      <div class="section-tete">
        <h2>Les pièces</h2>
        <p class="etiquette">Fiche — projet</p>
      </div>
      <table class="tableau">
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

    <section>
      <div class="section-tete">
        <h2>Où trouver des fichiers STL</h2>
        <p class="etiquette">Catalogues — accès libre</p>
      </div>
      <p>
        Pas encore de fichier à faire imprimer ? Ces catalogues publics en proposent des milliers,
        gratuitement. Télécharge le modèle au format <b>.stl</b>, puis dépose-le dans l'atelier.
      </p>
      <div class="references">
        <article v-for="(c, i) in CATALOGUES" :key="c.hote" class="reference">
          <span class="index">S-0{{ i + 1 }}</span>
          <h3><a class="lien" :href="c.url" target="_blank" rel="noopener noreferrer">{{ c.nom }}</a></h3>
          <p>{{ c.quoi }}</p>
          <p class="hote">{{ c.hote }}</p>
        </article>
      </div>
      <p class="discret">
        Ces sites ne sont pas les nôtres. Pense à regarder la licence du modèle : certaines interdisent
        l'usage commercial ou la revente de l'objet imprimé.
      </p>
    </section>

    <section class="bande final">
      <h2>{{ projet.ajustable ? 'Faire imprimer la même pièce' : 'Faire imprimer ta pièce' }}</h2>
      <p v-if="projet.ajustable">
        Son auteur a partagé ses fichiers : tu peux ouvrir ce projet sur ton plateau, changer la taille et
        les quantités, puis le faire imprimer pour toi.
      </p>
      <p v-else>
        Les fichiers de ce projet ne sont pas partagés. Dépose les tiens dans l'atelier, sans compte :
        une fois connecté, la découpe donne ton devis en quelques secondes.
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
  border: 1px solid var(--filet); background: var(--panneau); }
.photo-piece figcaption { font-family: var(--mono); font-size: 11px; color: var(--discret); line-height: 1.5; }
/* une pièce par bouton, quand le projet en compte plusieurs : cliquer change la vue montrée.
   « min-height: 0 » les ramenait à 37 px de haut : lisibles à la souris, trop maigres au doigt. Ils
   gardent le corps mono de 12 px, mais la hauteur minimale de 44 px que le site se donne partout. */
.choix-piece { display: flex; flex-wrap: wrap; gap: 8px; }
.choix-piece button {
  border: 1px solid var(--filet); background: transparent; color: var(--texte);
  padding: 8px 14px; min-height: 44px; font-family: var(--mono); font-size: 12px; font-weight: 400; cursor: pointer;
}
.choix-piece button.actif { border-color: var(--encre); background: var(--encre); color: var(--fond); }

/* vignettes : cliquer change la grande photo, sans quitter la page */
.choix-photo { display: flex; flex-wrap: wrap; gap: 8px; }
.choix-photo button {
  border: 1px solid var(--filet); background: transparent; padding: 0; min-height: 0; cursor: pointer;
  overflow: hidden; line-height: 0;
}
.choix-photo button.actif { border-color: var(--accent); outline: 1px solid var(--accent); }
.choix-photo img { width: 96px; height: 72px; object-fit: cover; display: block; }

/* Tableau des pièces : le nom d'une pièce est celui du fichier déposé par son auteur, donc un mot
   d'un seul tenant qui peut dépasser la largeur d'un téléphone (« corps_du_boitier_version_v2.stl »).
   Le « overflow-wrap: break-word » du site ne suffit pas ici : il coupe le mot à l'affichage mais ne
   réduit pas la largeur minimale de la colonne, et le tableau poussait la page à 496 px de large dans
   un écran de 375 — toute la page défilait alors latéralement. « anywhere », lui, compte dans ce calcul.
   Les deux autres colonnes sont des chiffres courts : elles n'ont pas à se couper. */
.tableau td:first-child, .tableau th:first-child { overflow-wrap: anywhere; }

/* Catalogues de modèles : même présentation que les références des pages guides (grille « .references »,
   qui passe seule de trois colonnes à une). Le nom du site porte le lien ; « inline-flex » et la hauteur
   minimale lui donnent les 44 px de cible tactile qu'un lien dans un titre n'a pas. L'hôte est écrit
   sous la description, en mono, comme sur /pieces-de-rechange-3d : on voit où le lien mène avant de
   cliquer, ce qui compte pour une sortie vers un site qui n'est pas le nôtre. */
.reference h3 a { display: inline-flex; align-items: center; min-height: 44px; }
.hote { font-family: var(--mono); font-size: 11px; color: var(--discret); }
</style>
