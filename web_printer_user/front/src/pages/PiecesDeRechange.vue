<script setup>
// « La pièce que le fabricant ne vend plus » — l'usage le plus concret de l'impression à l'unité, et
// une recherche que les gens font avec leurs mots à eux. L'accueil en fait un bloc de trois lignes ;
// cette page dit ce qui marche, ce qui ne marche pas, et comment s'y prendre.
//
// Elle ne promet rien que le service ne fasse : je n'imprime que les fichiers qu'on me confie, je ne
// dessine pas les modèles (CGV article 3), et les limites du PLA annoncées ici sont celles de la page
// /pla-impression-3d. Les catalogues cités viennent de contenu/catalogues.js, la même liste que la
// fenêtre « Où trouver des modèles 3D » de l'atelier.
import { CATALOGUES } from '../contenu/catalogues.js';
// Emplacement de photo, vide tant qu'il n'y a pas de photo : la pièce cassée à côté de celle qui la
// remplace est l'image qui explique cette page en une seconde.
import Photo from '../components/Photo.vue';
</script>

<template>
  <main class="page-contenu">
    <section>
      <h1>Faire imprimer une pièce de rechange introuvable</h1>
      <p class="intro">
        La poignée cassée, l'engrenage que personne ne vend plus, le clips du tiroir, la molette du store,
        le pied de table manquant : ce sont des pièces qui ne valent rien à fabriquer et qui condamnent un
        objet entier. L'impression 3D à l'unité est faite pour ça — à condition de savoir ce que la
        matière sait faire, et de partir d'un fichier.
      </p>
      <p class="discret">
        Une précision, parce que la confusion est fréquente : cette page parle de faire imprimer une
        pièce de rechange <strong>pour un appareil du quotidien</strong>. Si tu cherches une pièce
        détachée <em>pour ton imprimante 3D</em> — buse, plateau, extrudeur d'une Creality ou d'une
        Ender —, ce n'est pas ici : c'est ton revendeur qu'il faut voir.
      </p>
    </section>

    <section>
      <h2>Ce qui marche bien, ce qui marche mal</h2>
      <div class="deux">
        <div class="colonne oui">
          <h3>De bons candidats</h3>
          <ul>
            <li>cales, entretoises, rondelles d'épaisseur</li>
            <li>clips, agrafes, fixations de panneau</li>
            <li>poignées, boutons, molettes, manivelles</li>
            <li>caches, obturateurs, grilles</li>
            <li>supports muraux, pieds de meuble, butées</li>
            <li>engrenages peu chargés et lents</li>
            <li>adaptateurs entre deux pièces qui n'étaient pas faites pour s'emboîter</li>
          </ul>
        </div>
        <div class="colonne non">
          <h3>À éviter, ou à refuser</h3>
          <ul>
            <li>tout ce qui dépasse 50 °C : moteur, four, lave-vaisselle, habitacle de voiture au soleil</li>
            <li>tout ce qui plie et replie tous les jours : charnière vivante, languette de pile</li>
            <li>une pièce qui porte une charge en traction, suspendue à un plafond par exemple</li>
            <li>un contenant qui doit être étanche</li>
            <li>tout ce qui touche à l'alimentaire : c'est refusé</li>
            <li>une pièce de sécurité dont la rupture blesserait quelqu'un</li>
          </ul>
        </div>
      </div>
      <Photo nom="rechange" />
      <p class="discret">
        Le détail des limites de la matière est sur la page
        <RouterLink to="/pla-impression-3d">le PLA : températures, résistance et limites</RouterLink>.
      </p>
    </section>

    <section>
      <h2>Il faut un fichier — voici où le trouver</h2>
      <p>
        J'imprime les fichiers qu'on me confie ; je ne dessine pas les modèles. La bonne nouvelle, c'est
        que pour beaucoup d'appareils courants, quelqu'un l'a déjà fait et l'a publié gratuitement. Trois
        catalogues couvrent l'essentiel :
      </p>
      <div class="blocs">
        <article v-for="c in CATALOGUES" :key="c.nom" class="bloc">
          <h3>{{ c.nom }}</h3>
          <p>{{ c.quoi }}</p>
          <p class="discret">{{ c.hote }}</p>
        </article>
      </div>
      <p>
        Cherche d'abord avec la <strong>référence exacte de l'appareil</strong> plutôt qu'avec le nom de
        la pièce : « Bosch SMS40 panier » donne de meilleurs résultats que « roulette de
        lave-vaisselle ». Télécharge le modèle au format <strong>.stl</strong>, puis dépose-le dans
        l'atelier : le prix s'affiche en quelques secondes.
      </p>
      <p>
        Si le modèle n'existe nulle part, il faut le faire dessiner — par toi, par un proche, ou par un
        prestataire de conception. C'est de la fabrication de pièce plastique sur mesure, et elle
        commence toujours par un dessin. Une fois le fichier obtenu, l'impression suit le même chemin
        que n'importe quel autre.
      </p>
    </section>

    <section>
      <h2>Mesurer avant de commander</h2>
      <p>
        Un modèle trouvé en ligne ne correspond pas forcément à <em>ton</em> appareil : les fabricants
        changent les cotes d'une série à l'autre. Avant d'imprimer :
      </p>
      <ol>
        <li><strong>Mesure la pièce cassée</strong>, ou l'emplacement où elle va, au pied à coulisse si tu
          en as un. Les cotes qui comptent sont les entraxes de perçage et les épaisseurs d'emboîtement.</li>
        <li><strong>Compare avec le fichier</strong> dans l'atelier : la pièce s'affiche sur le plateau à
          l'échelle, avec ses dimensions en millimètres.</li>
        <li><strong>Ajuste la taille si besoin</strong>, au multiplicateur près, directement dans
          l'atelier. Attention : agrandir une pièce agrandit aussi ses perçages.</li>
        <li><strong>Prévois le jeu.</strong> Deux pièces dessinées jointives ne rentrent pas l'une dans
          l'autre ; trois ou quatre dixièmes de millimètre sont nécessaires.</li>
      </ol>
      <p>
        Pour une pièce incertaine, imprimer d'abord un exemplaire d'essai coûte rarement plus de quelques
        euros — c'est l'intérêt d'un tarif au gramme.
      </p>
    </section>

    <section>
      <h2>Ce que ça coûte</h2>
      <p>
        <strong>0,20 € par gramme</strong> de PLA, plus la livraison au poids du colis. La plupart des
        pièces de rechange pèsent entre cinq et cinquante grammes : un clips de dix grammes revient à
        deux euros de matière, et c'est la livraison qui domine la facture — raison de plus pour grouper
        plusieurs pièces dans une même commande, la livraison n'étant alors comptée qu'une fois.
      </p>
      <p>Le détail est sur la page <RouterLink to="/prix-impression-3d">prix d'une impression 3D</RouterLink>.</p>
    </section>

    <section>
      <h2>Et les droits sur la pièce ?</h2>
      <p>
        En déposant un fichier, tu garantis avoir le droit de le faire imprimer. Reproduire une pièce
        protégée pour la revendre, ou contrefaire un produit, n'est pas possible ici : c'est refusé, et
        c'est écrit à l'article 8 des
        <RouterLink to="/cgv">conditions générales de vente</RouterLink>. Imprimer pour soi une pièce de
        rechange d'un appareil qu'on possède, à partir d'un modèle publié librement, est en revanche
        l'usage courant de ces catalogues.
      </p>
    </section>

    <section class="bande">
      <h2>Tu as le fichier ?</h2>
      <p>Dépose-le : poids, durée et prix s'affichent avant toute inscription.</p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mon fichier</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir des pièces déjà imprimées</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.page-contenu ul, .page-contenu ol { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
/* Les liens de texte prennent la couleur d'accent, les appels à l'action non : un bouton plein est
   déjà de cette couleur, et son libellé y disparaîtrait. :not() plutôt qu'une règle de rattrapage,
   pour que le cas ne puisse pas revenir en ajoutant un bouton. */
.page-contenu a:not(.appel) { color: var(--accent); }
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
.colonne { padding: 18px; border: 1px solid var(--bord); border-radius: 16px; background: var(--fond-carte);
  display: flex; flex-direction: column; gap: 10px; }
.colonne li { font-size: 14px; color: var(--discret); }
/* un liseré qui distingue les deux colonnes sans dépendre de la couleur seule : le titre le dit aussi */
.oui { border-left: 3px solid var(--accent); }
.non { border-left: 3px solid var(--bord-fort); }
</style>
