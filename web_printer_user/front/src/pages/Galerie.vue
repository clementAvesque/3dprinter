<script setup>
// Liste des projets publiés par les clients.
//
// Pourquoi cette page existe : la galerie était un panneau de l'atelier, ouvert par une flèche, construit
// par JavaScript, sans adresse à elle. C'est pourtant le contenu le plus singulier du site — des pièces
// réellement imprimées ici, avec leur poids, leur durée et leur prix vrais — et aucun moteur de recherche
// ne pouvait le voir. Le panneau reste (components/Galerie.vue) : il sert à poser un projet sur son
// plateau. Cette page-ci sert à être lue, et elle grandit toute seule à chaque projet publié.
//
// Elle est rendue par le serveur à la demande (serveur/src/api.js) : son contenu vient de la base, il ne
// peut pas être écrit au build comme celui des autres pages.
import { onMounted } from 'vue';
import { useGalerie } from '../stores/galerie.js';
import { euros, grammes, duree, dimensions, nbPieces, plusGrande } from '../contenu/formats.js';

const galerie = useGalerie();
// déjà déposées dans la page par le serveur dans le cas général ; le chargement sert aux arrivées
// depuis une autre page du site, sans rechargement complet
onMounted(() => galerie.chargerListe().catch(() => {}));
</script>

<template>
  <main class="page-contenu">
    <section>
      <h1>Projets imprimés pour d'autres clients</h1>
      <p class="intro">
        Chaque projet de cette page est une commande réelle, publiée par la personne qui l'a passée.
        Les poids, les durées et les prix affichés sont ceux que la découpe a calculés — rien n'est
        arrondi ni mis en scène.
      </p>
    </section>

    <section v-if="galerie.liste && galerie.liste.length">
      <h2>{{ galerie.liste.length }} projet{{ galerie.liste.length > 1 ? 's' : '' }} publié{{ galerie.liste.length > 1 ? 's' : '' }}</h2>
      <div class="blocs">
        <article v-for="p in galerie.liste" :key="p.id" class="bloc">
          <RouterLink v-if="p.photo || p.vue" :to="`/galerie/${p.id}`" class="photo-carte" tabindex="-1" aria-hidden="true">
            <img :src="p.photo || p.vue" :class="{ 'vue-carte': !p.photo }" :alt="`${p.titre}, pièce imprimée en 3D`"
                 :width="(p.photo ? p.photo_taille : p.vue_taille)?.[0]"
                 :height="(p.photo ? p.photo_taille : p.vue_taille)?.[1]" loading="lazy">
          </RouterLink>
          <h3><RouterLink :to="`/galerie/${p.id}`">{{ p.titre }}</RouterLink></h3>
          <p class="discret">Publié par {{ p.auteur }}</p>
          <p>
            {{ nbPieces(p) }} pièce{{ nbPieces(p) > 1 ? 's' : '' }},
            {{ dimensions(plusGrande(p)) }} mm pour la plus grande,
            {{ grammes(p.poids_g) }} g de PLA — {{ duree(p.duree_s) }} d'impression,
            {{ euros(p.prix_matiere_cts) }} de matière.
          </p>
        </article>
      </div>
    </section>

    <section v-else-if="galerie.liste">
      <p>Aucun projet publié pour le moment. Les premières pièces imprimées apparaîtront ici.</p>
    </section>

    <section class="bande">
      <h2>Ta pièce aussi ?</h2>
      <p>Dépose ton fichier dans l'atelier : tu auras le poids, la durée et le prix avant de créer le moindre compte.</p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/" class="appel discrete">Comment ça marche</RouterLink>
      </div>
    </section>
  </main>
</template>
