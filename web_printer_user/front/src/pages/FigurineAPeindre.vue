<script setup>
// Figurines et maquettes à peindre : pour qui a un fichier STL et un pinceau, mais pas d'imprimante.
// Les pièces sortent en PLA blanc ou noir, sans peinture : c'est un choix, la page dit pourquoi.
//
// Il n'y a pas de menu de couleur dans la commande : elle se précise par e-mail. Si un choix arrive dans
// l'atelier, ce passage est à changer (section « couleur »). Prix et livraison : serveur/src/config.js.
import AppelAtelier from '../components/AppelAtelier.vue';
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Figurines et maquettes à peindre</span></p>
        <h1>Figurine et maquette imprimées en 3D, prêtes à peindre</h1>
        <p class="intro">
          Tu as le fichier STL et les pinceaux, il te manque l'imprimante. J'imprime ta figurine, ton décor ou
          ta maquette en PLA <strong>blanc ou noir</strong>, sans peinture ni finition : une base unie, que
          tu peins comme tu veux ou que tu gardes telle quelle.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — figurine et maquette</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Matière</th><td>PLA, 0,20 € / g</td></tr>
              <tr><th>Couleur</th><td>blanc ou noir</td></tr>
              <tr><th>Finition</th><td>brute, à peindre</td></tr>
              <tr><th>Hauteur de couche</th><td>0,2 mm</td></tr>
              <tr><th>Taille max.</th><td>250 × 250 × 260 mm</td></tr>
              <tr><th>Minimum</th><td>aucun</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#couleur">Blanc ou noir : lequel choisir</a></li>
          <li><a href="#taille">Quelle taille pour quel niveau de détail</a></li>
          <li><a href="#peindre">Peindre une figurine en PLA, étape par étape</a></li>
          <li><a href="#maquette">Maquettes et décors</a></li>
          <li><a href="#prix">Combien ça coûte</a></li>
          <li><a href="#fichier">Le fichier, et les droits</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="couleur">
          <p class="etiquette">§ 01</p>
          <h2>Blanc ou noir : lequel choisir</h2>
          <ul class="tirets">
            <li><p><strong>Le blanc</strong> laisse ressortir les teintes claires et vives : peau, jaune, rouge,
              pastel. C'est aussi lui qui montre le mieux les volumes si tu ne peins pas.</p></li>
            <li><p><strong>Le noir</strong> fait les ombres tout seul : ce que le pinceau n'atteint pas reste
              sombre. Il convient aux armures, aux machines et aux teintes métalliques.</p></li>
          </ul>
          <p>
            Pour préciser la couleur, écris à <strong>contact@printable-3d.fr</strong> avec la référence de ta
            commande, juste après l'avoir passée. Les pièces ne sont ni peintes ni poncées ici : tu reçois
            l'objet tel qu'il sort de la machine, supports retirés.
          </p>
        </section>

        <section id="taille">
          <p class="etiquette">§ 02</p>
          <h2>Quelle taille pour quel niveau de détail</h2>
          <p>
            Le dépôt de filament trace des couches de 0,2 mm avec une buse de 0,4 mm. Plus la figurine est
            grande, moins ces couches se remarquent :
          </p>
          <table class="tableau">
            <thead><tr><th>Hauteur</th><th>À quoi s'attendre</th></tr></thead>
            <tbody>
              <tr><td>moins de 5 cm</td><td>visages et doigts simplifiés : la résine, que je ne fais pas, est meilleure</td></tr>
              <tr><td>10 à 15 cm</td><td>bon compromis, les couches s'atténuent avec l'apprêt</td></tr>
              <tr><td>20 cm et plus</td><td>détails nets, surfaces faciles à poncer et à peindre</td></tr>
            </tbody>
          </table>
          <p>
            Tu peux agrandir ta figurine directement dans l'atelier. Au-delà de 26 cm de haut, il faut la
            découper en plusieurs parties à coller.
          </p>
        </section>

        <section id="peindre">
          <p class="etiquette">§ 03</p>
          <h2>Peindre une figurine en PLA, étape par étape</h2>
          <ol class="numerotee">
            <li><p><strong>Ébavurer.</strong> Retire au cutter les petites marques laissées par les
              supports.</p></li>
            <li><p><strong>Poncer.</strong> Grain 120 à 180 pour casser les couches, puis 240 à 400 pour lisser.
              Va doucement ou ponce à l'eau : le PLA ramollit si le frottement chauffe.</p></li>
            <li><p><strong>Apprêter.</strong> Un apprêt garnissant en bombe, en deux ou trois voiles fins,
              comble les sillons et donne de l'accroche.</p></li>
            <li><p><strong>Peindre</strong> à l'acrylique, en couches minces. C'est la peinture habituelle des
              figurinistes, et elle tient bien sur un PLA apprêté.</p></li>
            <li><p><strong>Vernir</strong>, mat ou satiné, si la figurine doit être manipulée.</p></li>
          </ol>
          <p>
            Évite le sèche-cheveux et le plein soleil derrière une vitre :
            <RouterLink to="/pla-impression-3d">le PLA se déforme dès 55 à 60 °C</RouterLink>.
          </p>
        </section>

        <AppelAtelier titre="Vois ta figurine sur le plateau"
                      texte="Dépose le STL sans compte, règle la taille, puis connecte-toi : la découpe donne le poids et le prix exacts." />

        <section id="maquette">
          <p class="etiquette">§ 04</p>
          <h2>Maquettes et décors</h2>
          <p>
            Bâtiment, terrain, décor de jeu, pièce de modélisme introuvable, accessoire à l'échelle : le
            maquettisme est un bon terrain pour l'impression 3D, parce que chaque élément est unique. Quelques
            repères :
          </p>
          <ul class="tirets">
            <li><p>une paroi de mur doit faire au moins <strong>1,2 mm à l'échelle de la maquette</strong>, pas
              du bâtiment réel ;</p></li>
            <li><p>un détail plus fin que <strong>0,4 mm</strong> disparaît : garde-fous, antennes et barreaux
              sont à épaissir ;</p></li>
            <li><p>une grande maquette se découpe en morceaux, avec
              <RouterLink to="/precision-impression-3d">0,3 à 0,4 mm de jeu</RouterLink> dans les
              emboîtements.</p></li>
          </ul>
        </section>

        <section id="prix">
          <p class="etiquette">§ 05</p>
          <h2>Combien ça coûte</h2>
          <p>
            Le prix suit le poids : <strong>0,20 € par gramme</strong>, plus la livraison. Une figurine de 40 g
            revient à 8 € de matière et 5 € de livraison, soit 13 €. Trois figurines de ce poids dans la même
            commande coûtent 29 €, car la livraison n'est comptée qu'une fois. Les supports sont pesés avec la
            pièce : une pose aux bras écartés coûte un peu plus cher qu'une pose compacte.
          </p>
          <p>
            <RouterLink to="/prix-impression-3d">Tous les détails du prix</RouterLink>, et des exemples réels
            dans la <RouterLink to="/galerie">galerie</RouterLink>.
          </p>
        </section>

        <section id="fichier">
          <p class="etiquette">§ 06</p>
          <h2>Le fichier, et les droits</h2>
          <p>
            J'imprime ton fichier <strong>STL</strong>, je ne dessine pas les modèles. Beaucoup de créateurs en
            publient gratuitement ou en vendent. Regarde la licence avant de commander : je refuse les modèles
            protégés dont l'auteur n'a pas autorisé l'impression, y compris les personnages de films, de jeux ou
            de dessins animés reproduits sans droit.
          </p>
        </section>
      </div>
    </section>

    <PagesLiees page="/figurine-maquette-a-peindre-3d" />

    <section class="bande final">
      <h2>Ta figurine attend sa peinture ?</h2>
      <p>
        Dépose le fichier STL et règle sa taille, sans compte. Connecte-toi pour lancer la découpe : ton devis
        donne le poids, la durée et le prix exacts.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mon fichier</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir des objets déjà imprimés</RouterLink>
      </div>
    </section>
  </main>
</template>
