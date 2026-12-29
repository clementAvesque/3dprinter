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
import AppelAtelier from '../components/AppelAtelier.vue';
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Pièces de rechange</span></p>
        <h1>Faire imprimer une pièce de rechange en plastique introuvable</h1>
        <p class="intro">
          La poignée cassée, l'engrenage que personne ne vend plus, le clips du tiroir, la molette du store,
          le pied de table manquant : ce sont des pièces qui ne valent rien à fabriquer et qui condamnent un
          objet entier. L'impression 3D à l'unité est faite pour ça — à condition de savoir ce que la
          matière sait faire, et de partir d'un fichier.
        </p>
        <div class="note">
          <span class="etiquette">À ne pas confondre</span>
          <p>
            Cette page parle de faire imprimer une pièce de rechange <strong>pour un appareil du
            quotidien</strong>. Si tu cherches une pièce détachée <em>pour ton imprimante 3D</em> — buse,
            plateau, extrudeur —, ce n'est pas ici : c'est ton revendeur qu'il faut voir.
          </p>
        </div>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — pièce de rechange</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Matière</th><td>PLA, 0,20 € / g</td></tr>
              <tr><th>Poids courant</th><td>5 à 50 g</td></tr>
              <tr><th>Fichier</th><td>fourni par toi, au format STL</td></tr>
              <tr><th>Conception</th><td>non assurée</td></tr>
              <tr><th>Limite de chaleur</th><td>50 °C</td></tr>
              <tr><th>Jeu à prévoir</th><td>0,3 à 0,4 mm</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#candidats">Ce qui marche bien, ce qui marche mal</a></li>
          <li><a href="#fichier">Il faut un fichier — voici où le trouver</a></li>
          <li><a href="#mesurer">Mesurer avant de commander</a></li>
          <li><a href="#cout">Ce que ça coûte</a></li>
          <li><a href="#droits">Et les droits sur la pièce ?</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="candidats">
          <p class="etiquette">§ 01</p>
          <h2>Ce qui marche bien, ce qui marche mal</h2>
          <div class="ouinon">
            <div class="colonne oui">
              <h3>De bons candidats</h3>
              <ul class="tirets">
                <li><p>cales, entretoises, rondelles d'épaisseur</p></li>
                <li><p>clips, agrafes, fixations de panneau</p></li>
                <li><p>poignées, boutons, molettes, manivelles</p></li>
                <li><p>caches, obturateurs, grilles</p></li>
                <li><p>supports muraux, pieds de meuble, butées</p></li>
                <li><p>engrenages peu chargés et lents</p></li>
                <li><p>adaptateurs entre deux pièces qui n'étaient pas faites pour s'emboîter</p></li>
              </ul>
            </div>
            <div class="colonne non">
              <h3>À éviter, ou à refuser</h3>
              <ul class="tirets">
                <li><p>tout ce qui dépasse 50 °C : moteur, four, lave-vaisselle, habitacle de voiture au soleil</p></li>
                <li><p>tout ce qui plie et replie tous les jours : charnière vivante, languette de pile</p></li>
                <li><p>une pièce qui porte une charge en traction, suspendue à un plafond par exemple</p></li>
                <li><p>un contenant qui doit être étanche</p></li>
                <li><p>tout ce qui touche à l'alimentaire : c'est refusé</p></li>
                <li><p>une pièce de sécurité dont la rupture blesserait quelqu'un</p></li>
              </ul>
            </div>
          </div>
          <Photo nom="rechange" />
          <p>
            Le détail des limites de la matière est sur la page
            <RouterLink to="/pla-impression-3d">le PLA : températures, résistance et limites</RouterLink>.
          </p>
        </section>

        <section id="fichier">
          <p class="etiquette">§ 02</p>
          <h2>Il faut un fichier — voici où le trouver</h2>
          <p>
            J'imprime les fichiers qu'on me confie ; je ne dessine pas les modèles. La bonne nouvelle, c'est
            que pour beaucoup d'appareils courants, quelqu'un l'a déjà fait et l'a publié gratuitement. Trois
            catalogues couvrent l'essentiel :
          </p>
          <div class="references">
            <article v-for="(c, i) in CATALOGUES" :key="c.nom" class="reference">
              <span class="index">C-0{{ i + 1 }}</span>
              <h3>{{ c.nom }}</h3>
              <p>{{ c.quoi }}</p>
              <p class="hote">{{ c.hote }}</p>
            </article>
          </div>
          <p>
            Cherche d'abord avec la <strong>référence exacte de l'appareil</strong> plutôt qu'avec le nom de
            la pièce : « Bosch SMS40 panier » donne de meilleurs résultats que « roulette de
            lave-vaisselle ». Télécharge le modèle au format <strong>.stl</strong>, puis dépose-le dans
            l'atelier : connecte-toi pour lancer la découpe, et le devis arrive en quelques secondes.
          </p>
          <h3>Refaire une pièce en plastique cassée, sans fichier STL</h3>
          <p>
            Si le modèle n'existe nulle part, il faut le faire dessiner — par toi, par un proche, ou par un
            prestataire de conception. Garde les morceaux de la pièce cassée : recollés, ils donnent les
            cotes et la forme à reproduire. C'est de la fabrication de pièce plastique sur mesure, et elle
            commence toujours par un dessin. Une fois le fichier obtenu, l'impression suit le même chemin
            que n'importe quel autre.
          </p>
        </section>

        <section id="mesurer">
          <p class="etiquette">§ 03</p>
          <h2>Mesurer avant de commander</h2>
          <p>
            Un modèle trouvé en ligne ne correspond pas forcément à <em>ton</em> appareil : les fabricants
            changent les cotes d'une série à l'autre. Avant d'imprimer :
          </p>
          <ol class="numerotee">
            <li><p><strong>Mesure la pièce cassée</strong>, ou l'emplacement où elle va, au pied à coulisse si tu
              en as un. Les cotes qui comptent sont les entraxes de perçage et les épaisseurs d'emboîtement.</p></li>
            <li><p><strong>Compare avec le fichier</strong> dans l'atelier : la pièce s'affiche sur le plateau à
              l'échelle, avec ses dimensions en millimètres.</p></li>
            <li><p><strong>Ajuste la taille si besoin</strong>, au multiplicateur près, directement dans
              l'atelier. Attention : agrandir une pièce agrandit aussi ses perçages.</p></li>
            <li><p><strong>Prévois le jeu.</strong> Deux pièces dessinées jointives ne rentrent pas l'une dans
              l'autre ; trois ou quatre dixièmes de millimètre sont nécessaires.</p></li>
          </ol>
          <p>
            Pour une pièce incertaine, imprimer d'abord un exemplaire d'essai coûte rarement plus de quelques
            euros — c'est l'intérêt d'un tarif au gramme.
          </p>
        </section>

        <AppelAtelier titre="Tu as le fichier et les mesures"
                      texte="Dépose-le sur le plateau : tu sauras en quelques secondes ce que la pièce pèse et ce qu'elle coûte." />

        <section id="cout">
          <p class="etiquette">§ 04</p>
          <h2>Ce que ça coûte</h2>
          <p>
            <strong>0,20 € par gramme</strong> de PLA, plus la livraison au poids du colis. La plupart des
            pièces de rechange pèsent entre cinq et cinquante grammes : un clips de dix grammes revient à
            deux euros de matière, et c'est la livraison qui domine la facture — raison de plus pour grouper
            plusieurs pièces dans une même commande, la livraison n'étant alors comptée qu'une fois.
          </p>
          <p>Le détail est sur la page <RouterLink to="/prix-impression-3d">prix d'une impression 3D</RouterLink>.</p>
        </section>

        <section id="droits">
          <p class="etiquette">§ 05</p>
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
      </div>
    </section>

    <PagesLiees page="/pieces-de-rechange-3d" />

    <section class="bande final">
      <h2>Tu as le fichier ?</h2>
      <p>
        Dépose-le et place-le sur le plateau, sans compte. Connecte-toi pour lancer la découpe : ton devis
        donne le poids, la durée et le prix exacts.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mon fichier</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir des pièces déjà imprimées</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* Deux colonnes qui s'opposent : ce qui marche, ce qui ne marche pas. Un liseré les distingue sans
   dépendre de la couleur seule — le titre le dit aussi. */
.ouinon { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 32px; }
.colonne { display: flex; flex-direction: column; gap: 16px; padding-left: 20px; }
.oui { border-left: 2px solid var(--accent); }
.non { border-left: 2px solid var(--filet); }
.colonne p { font-size: 15px; }
.hote { font-family: var(--mono); font-size: 11px; color: var(--discret); }
</style>
