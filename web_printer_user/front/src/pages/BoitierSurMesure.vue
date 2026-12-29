<script setup>
// « Boîtier sur mesure pour une carte électronique » — la demande la plus fréquente après les pièces de
// rechange, et celle qui mène naturellement à /projets-iot quand le client veut aussi l'électronique.
// L'accueil en fait un bloc de trois lignes ; cette page donne les cotes qui comptent.
//
// Les valeurs citées viennent du profil réel de la machine (serveur/orca/kobra3/process.json : 3
// périmètres, couches de 0,20 mm, buse de 0,4 mm, supports dès 30°) et de la fiche de l'imprimante
// (serveur/src/db-boutique.js : 250 × 250 × 260 mm). Les limites de la matière sont celles de
// /pla-impression-3d : une seule version de la vérité, sur toutes les pages.
//
// L'emplacement de photo reste vide tant qu'il n'y a pas de photo (components/Photo.vue).
import Photo from '../components/Photo.vue';
import AppelAtelier from '../components/AppelAtelier.vue';
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Boîtier sur mesure</span></p>
        <h1>Boîtier sur mesure imprimé en 3D pour une carte électronique</h1>
        <p class="intro">
          Un boîtier du commerce est toujours trop grand, trop petit, ou percé au mauvais endroit. Imprimé
          à la demande, il se dessine autour de la carte : les connecteurs tombent en face de leurs
          ouvertures, les vis en face de leurs trous, et la boîte fait exactement la taille qu'il faut.
          À partir d'un exemplaire, et sans outillage à financer. ESP32, Raspberry Pi, Arduino, carte
          dessinée pour l'occasion : du moment que le fichier existe, le boîtier s'imprime.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — boîtier</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Volume max.</th><td>250 × 250 × 260 mm</td></tr>
              <tr><th>Paroi minimale</th><td>1,2 mm ; 2 mm confortable</td></tr>
              <tr><th>Jeu d'emboîtement</th><td>0,3 à 0,4 mm</td></tr>
              <tr><th>Trou de passage M3</th><td>dessiner 3,2 mm</td></tr>
              <tr><th>Série</th><td>1 à 50 exemplaires</td></tr>
              <tr><th>Limite de chaleur</th><td>55 à 60 °C</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#permet">Ce qu'un boîtier imprimé permet</a></li>
          <li><a href="#cotes">Les cotes qui décident du résultat</a></li>
          <li><a href="#chaleur">La chaleur : le point à regarder en premier</a></li>
          <li><a href="#emboitement">Deux pièces qui doivent s'emboîter</a></li>
          <li><a href="#iot">Et si l'électronique est encore à faire</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="permet">
          <p class="etiquette">§ 01</p>
          <h2>Ce qu'un boîtier imprimé permet</h2>
          <div class="references">
            <article class="reference">
              <span class="index">B-01</span>
              <h3>Les cotes de ta carte</h3>
              <p>Entraxes de perçage, hauteur des composants, dépassement des connecteurs : le boîtier est
                dessiné autour, pas l'inverse.</p>
            </article>
            <article class="reference">
              <span class="index">B-02</span>
              <h3>Les ouvertures au bon endroit</h3>
              <p>Prise d'alimentation, USB, bornier, bouton, LED, passage de câble avec serre-câble intégré.</p>
            </article>
            <article class="reference">
              <span class="index">B-03</span>
              <h3>La fixation que tu veux</h3>
              <p>Pattes murales, trous de vis, aimants logés, rail DIN, pieds antidérapants : tout fait partie
                de la même pièce.</p>
            </article>
            <article class="reference">
              <span class="index">B-04</span>
              <h3>Des séries courtes</h3>
              <p>De une à cinquante pièces par fichier, au même tarif unitaire. Faire trois boîtiers coûte
                trois fois un boîtier, sans frais d'outillage.</p>
            </article>
          </div>
          <Photo nom="boitier" />
        </section>

        <section id="cotes">
          <p class="etiquette">§ 02</p>
          <h2>Les cotes qui décident du résultat</h2>
          <ul class="tirets">
            <li><p><strong>Parois : 1,2 mm minimum, 2 mm confortable.</strong> Trois périmètres pleins font
              1,2 mm ; en dessous, la paroi n'est plus pleine. Pour un boîtier qu'on manipule, 2 mm donnent
              une boîte qui ne se vrille pas.</p></li>
            <li><p><strong>Jeu autour de la carte : 0,3 à 0,4 mm par côté.</strong> Une carte dessinée au
              millimètre près ne rentre pas. Prévois aussi la place des soudures sous la carte.</p></li>
            <li><p><strong>Vis : pas de filetage imprimé.</strong> Une vis autotaraudeuse dans un bossage plein,
              ou un insert fileté posé au fer à souder, tiennent bien mieux qu'un pas de vis imprimé, qui
              s'arrache au deuxième démontage.</p></li>
            <li><p><strong>Trous de passage un peu plus grands.</strong> Les perçages sortent toujours de
              quelques dixièmes sous la cote dessinée : dessine 3,2 mm pour laisser passer une M3
              librement.</p></li>
            <li><p><strong>Couvercle : prévois un appui, pas seulement un contact.</strong> Une feuillure de
              1 mm, ou quatre bossages, guident la fermeture et rattrapent les tolérances.</p></li>
            <li><p><strong>Au-delà de 250 × 250 × 260 mm</strong>, coupe le boîtier en deux parties à assembler :
              c'est le volume utile de la machine.</p></li>
          </ul>
        </section>

        <AppelAtelier titre="Ton boîtier est déjà dessiné ?"
                      texte="Dépose le STL et ajuste-le sur le plateau : poids, durée et prix arrivent avec la découpe." />

        <section id="chaleur">
          <p class="etiquette">§ 03</p>
          <h2>La chaleur : le point à regarder en premier</h2>
          <p>
            Le PLA se ramollit vers <strong>55 à 60 °C</strong>. Une carte logique basse consommation ne pose
            aucun problème. Une alimentation à découpage sous charge, un régulateur linéaire, un relais de
            puissance, un moteur ou un boîtier posé contre un radiateur, si.
          </p>
          <p>
            Deux parades, à prévoir dès le dessin : des <strong>ouïes de ventilation</strong> — une grille de
            fentes de 2 mm s'imprime très bien à la verticale — et de l'<strong>espace</strong> entre le
            composant chaud et la paroi. Si ta carte chauffe vraiment, dis-le-moi avant de commander : il
            vaut mieux une réponse franche qu'un boîtier déformé au bout d'un mois. Le détail est sur
            <RouterLink to="/pla-impression-3d">la page consacrée au PLA</RouterLink>.
          </p>
        </section>

        <section id="emboitement">
          <p class="etiquette">§ 04</p>
          <h2>Deux pièces qui doivent s'emboîter</h2>
          <p>
            Fais imprimer le fond et le couvercle <strong>dans la même commande</strong> : ils sortent de la
            même machine, avec le même filament et le même profil, donc avec les mêmes écarts. Deux
            commandes séparées à quelques semaines d'intervalle peuvent ne pas tomber exactement pareil.
          </p>
          <p>
            Oriente aussi les deux pièces face ouverte vers le haut : la face posée sur le plateau est la
            plus plane, c'est elle qui doit porter le plan de joint. L'atelier range les pièces
            automatiquement, mais tu peux les faire pivoter toi-même avant de découper.
          </p>
        </section>

        <section id="iot">
          <p class="etiquette">§ 05</p>
          <h2>Et si l'électronique est encore à faire</h2>
          <p>
            Cette page parle du boîtier seul, imprimé à partir du fichier que tu fournis. Si le projet
            comprend aussi la carte, le logiciel embarqué ou l'interface de pilotage, c'est un autre métier
            et il a sa page : <RouterLink to="/projets-iot">création de projets IoT</RouterLink>.
          </p>
        </section>
      </div>
    </section>

    <PagesLiees page="/boitier-sur-mesure-3d" />

    <section class="bande final">
      <h2>Ton boîtier est dessiné ?</h2>
      <p>
        Dépose le STL et place-le sur le plateau, sans compte. Connecte-toi pour lancer la découpe : tu
        auras son poids, sa durée et son prix exacts.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mon fichier</RouterLink>
        <RouterLink to="/precision-impression-3d" class="appel discrete">Quelle précision attendre</RouterLink>
      </div>
    </section>
  </main>
</template>
