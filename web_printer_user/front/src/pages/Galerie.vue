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
//
// Chaque fiche porte une référence G-01, G-02… à la façon d'un catalogue d'atelier, et un emplacement
// d'image : tant qu'il n'y a ni photo ni vue, l'emplacement reste visible et dit ce qu'il attend.
import { onMounted } from 'vue';
import { useGalerie } from '../stores/galerie.js';
import { euros, grammes, duree, dimensions, nbPieces, plusGrande } from '../contenu/formats.js';

const galerie = useGalerie();
// déjà déposées dans la page par le serveur dans le cas général ; le chargement sert aux arrivées
// depuis une autre page du site, sans rechargement complet
onMounted(() => galerie.chargerListe().catch(() => {}));

const reference = (i) => `G-${String(i + 1).padStart(2, '0')}`;
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Galerie</span></p>
        <h1>Projets imprimés pour d'autres clients</h1>
        <p class="intro">
          Chaque projet de cette page est une commande réelle, publiée par la personne qui l'a passée.
          Les poids, les durées et les prix affichés sont ceux que la découpe a calculés — rien n'est
          arrondi ni mis en scène.
        </p>
      </div>
      <div class="panneau quadrille"></div>
    </section>

    <section v-if="galerie.liste && galerie.liste.length">
      <div class="section-tete">
        <h2>{{ galerie.liste.length }} projet{{ galerie.liste.length > 1 ? 's' : '' }} publié{{ galerie.liste.length > 1 ? 's' : '' }}</h2>
        <p class="etiquette">Tri : plus récents</p>
      </div>
      <div class="projets">
        <article v-for="(p, i) in galerie.liste" :key="p.id" class="projet">
          <RouterLink :to="`/galerie/${p.id}`" class="vignette quadrille" tabindex="-1" aria-hidden="true">
            <img v-if="p.photo || p.vue" :src="p.photo || p.vue" :class="{ 'vue-carte': !p.photo }"
                 :alt="`${p.titre}, pièce imprimée en 3D`"
                 :width="(p.photo ? p.photo_taille : p.vue_taille)?.[0]"
                 :height="(p.photo ? p.photo_taille : p.vue_taille)?.[1]" loading="lazy">
            <span v-else class="etiquette">Rendu — {{ p.titre }}</span>
          </RouterLink>
          <p class="etiquette">{{ reference(i) }} · publié par {{ p.auteur }}</p>
          <h3><RouterLink :to="`/galerie/${p.id}`">{{ p.titre }}</RouterLink></h3>
          <p class="taille">{{ dimensions(plusGrande(p)) }} mm pour la plus grande</p>
          <dl class="mesures">
            <div><dt>Pièces</dt><dd>{{ nbPieces(p) }}</dd></div>
            <div><dt>PLA</dt><dd>{{ grammes(p.poids_g) }} g</dd></div>
            <div><dt>Durée</dt><dd>{{ duree(p.duree_s) }}</dd></div>
            <div><dt>Matière</dt><dd>{{ euros(p.prix_matiere_cts) }}</dd></div>
          </dl>
        </article>
      </div>
    </section>

    <section v-else-if="galerie.liste">
      <p>Aucun projet publié pour le moment. Les premières pièces imprimées apparaîtront ici.</p>
    </section>

    <section class="bande final">
      <h2>Ta pièce aussi ?</h2>
      <p>
        Dépose ton fichier dans l'atelier et place-le sur le plateau, sans compte. Connecte-toi pour lancer
        la découpe : ton devis donne le poids, la durée et le prix exacts.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/" class="appel discrete">Comment ça marche</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.projets { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 24px; }
.projet { border: 1px solid var(--filet); padding: 16px; display: flex; flex-direction: column; gap: 8px; }
.vignette {
  display: grid; place-items: center; height: 170px; margin-bottom: 8px;
  border: 1px solid var(--filet); overflow: hidden; text-align: center; padding: 12px;
}
.vignette img { width: 100%; height: 100%; object-fit: cover; display: block; }
/* la vue dessinée par le serveur n'est pas une photo : on la montre entière, sans rogner la pièce */
.vignette img.vue-carte { object-fit: contain; }
.projet h3 { font-size: 20px; }
.projet h3 a { color: inherit; text-decoration: none; }
.projet h3 a:hover { text-decoration: underline; text-underline-offset: 3px; }
.taille { font-family: var(--mono); font-size: 11px; color: var(--discret); line-height: 1.5; }
.mesures { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 16px; margin: 8px 0 0; }
.mesures div { border-top: 1px solid var(--filet); padding-top: 8px; }
.mesures dt {
  font-family: var(--mono); font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--discret);
}
.mesures dd { margin: 4px 0 0; font-family: var(--mono); font-size: 13px; color: var(--encre); }
</style>
