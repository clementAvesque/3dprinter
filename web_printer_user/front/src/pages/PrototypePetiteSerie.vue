<script setup>
// « Prototype 3D », « petite série » : deux recherches qui vont ensemble — on valide une pièce, puis on
// en refait dix. L'accueil en fait un bloc de deux lignes et /impression-3d-en-ligne un paragraphe ;
// cette page traite le sujet en entier : combien coûte une itération, à partir de quand l'injection
// devient plus intéressante, comment préparer sa série.
//
// Chiffres : serveur/src/config.js (prixGrammeCts, emballageG, livraison) et la limite de 50 exemplaires
// par fichier de serveur/src/boutique.js. Un devis est un plateau : une série qui n'y tient pas se
// commande en plusieurs devis groupés. Si l'un d'eux change, cette page change avec lui.
import AppelAtelier from '../components/AppelAtelier.vue';
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Prototype et petite série</span></p>
        <h1>Prototype et petite série en impression 3D</h1>
        <p class="intro">
          Une pièce pour vérifier que l'idée tient, une deuxième version corrigée, puis dix ou cinquante
          exemplaires : l'impression 3D fait les trois avec le même fichier et sans moule à financer. Le
          prix reste de <strong>0,20 € par gramme</strong> de PLA, que tu en commandes une ou cinquante.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — prototype et série</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Quantité</th><td>1 à 50 par fichier</td></tr>
              <tr><th>Minimum</th><td>aucun</td></tr>
              <tr><th>Outillage</th><td>aucun</td></tr>
              <tr><th>Matière</th><td>PLA, 0,20 € / g</td></tr>
              <tr><th>Volume max.</th><td>250 × 250 × 260 mm</td></tr>
              <tr><th>Expédition visée</th><td>1 semaine</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#prototype">Ce qu'un prototype imprimé permet de vérifier</a></li>
          <li><a href="#version">Une version, une correction, une autre version</a></li>
          <li><a href="#serie">Le prix d'une petite série, chiffré</a></li>
          <li><a href="#injection">Impression 3D ou injection plastique ?</a></li>
          <li><a href="#preparer">Préparer sa série en quatre points</a></li>
          <li><a href="#limites">Quand ce n'est pas le bon procédé</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="prototype">
          <p class="etiquette">§ 01</p>
          <h2>Ce qu'un prototype imprimé permet de vérifier</h2>
          <p>Un écran montre une forme. Une pièce dans la main répond à des questions qu'il ne pose pas :</p>
          <ul class="tirets">
            <li><p><strong>la taille</strong> : trop gros pour la poche, trop fin pour les doigts, on le sait
              en une seconde ;</p></li>
            <li><p><strong>l'assemblage</strong> : la vis passe, le couvercle ferme, la carte entre dans son
              logement ;</p></li>
            <li><p><strong>l'usage</strong> : le bouton tombe sous le pouce, le crochet tient sur la
              barre ;</p></li>
            <li><p><strong>la discussion</strong> : un associé, un client ou un professeur réagit mieux à un
              objet qu'à un plan.</p></li>
          </ul>
          <p>
            Ce qu'il ne dit pas : la tenue d'une pièce qui sera ensuite fabriquée dans un autre plastique. Un
            prototype en PLA valide une forme et des cotes, pas la résistance du produit final.
          </p>
        </section>

        <section id="version">
          <p class="etiquette">§ 02</p>
          <h2>Une version, une correction, une autre version</h2>
          <p>
            Le premier prototype est rarement le bon. Une pièce de 30 g coûte 6 € de matière et 5 € de
            livraison, soit <strong>11 € la version</strong>. Deux habitudes en font gagner :
          </p>
          <ul class="tirets">
            <li><p><strong>imprimer les variantes ensemble</strong> : trois jeux différents pour un même
              emboîtement, sur le même plateau, évitent deux allers-retours et deux livraisons ;</p></li>
            <li><p><strong>n'imprimer que la zone à vérifier</strong> : un coin de boîtier avec son passage de
              vis suffit pour régler une cote, et pèse quelques grammes.</p></li>
          </ul>
          <p>
            Côté cotes, prévois 0,3 à 0,4 mm de jeu entre deux pièces qui s'emboîtent : la page
            <RouterLink to="/precision-impression-3d">précision et tolérances</RouterLink> explique pourquoi.
          </p>
        </section>

        <section id="serie">
          <p class="etiquette">§ 03</p>
          <h2>Le prix d'une petite série, chiffré</h2>
          <p>Exemple d'une pièce de 30 g, livraison comprise :</p>
          <table class="tableau">
            <thead><tr><th>Exemplaires</th><th>Matière</th><th>Livraison</th><th>Total</th><th>Par pièce</th></tr></thead>
            <tbody>
              <tr><td>1</td><td>6,00 €</td><td>5,00 €</td><td>11,00 €</td><td>11,00 €</td></tr>
              <tr><td>10</td><td>60,00 €</td><td>6,50 €</td><td>66,50 €</td><td>6,65 €</td></tr>
              <tr><td>50</td><td>300,00 €</td><td>10,00 €</td><td>310,00 €</td><td>6,20 €</td></tr>
            </tbody>
          </table>
          <p>
            Il n'y a pas de remise de quantité : le gramme coûte pareil pour tout le monde. Ce qui baisse,
            c'est la part de la livraison. Sur une série, chaque gramme retiré du dessin compte donc autant
            de fois qu'il y a de pièces — la page
            <RouterLink to="/prix-impression-3d">prix d'une impression 3D</RouterLink> dit comment alléger.
          </p>
        </section>

        <AppelAtelier titre="Combien pour ta série ?"
                      texte="Dépose le fichier, choisis la quantité : la découpe donne le poids, la durée et le prix exacts." />

        <section id="injection">
          <p class="etiquette">§ 04</p>
          <h2>Impression 3D ou injection plastique ?</h2>
          <p>
            L'injection demande un moule, dont le prix se compte le plus souvent en milliers d'euros, puis
            produit chaque pièce pour presque rien. L'impression 3D ne demande aucun moule, mais chaque pièce
            coûte sa matière et son temps. D'où une règle simple : tant que la quantité est petite ou que le
            dessin peut encore changer, l'impression 3D l'emporte. Pour des milliers de pièces identiques,
            c'est l'injection.
          </p>
        </section>

        <section id="preparer">
          <p class="etiquette">§ 05</p>
          <h2>Préparer sa série en quatre points</h2>
          <ol class="numerotee">
            <li><p><strong>Commande d'abord un seul exemplaire.</strong> Une erreur de cote sur une pièce coûte
              quelques euros ; sur cinquante, elle coûte la série.</p></li>
            <li><p><strong>Pense aux supports.</strong> Une pièce qui s'imprime à plat, sans surplomb, est moins
              lourde et plus propre. Tu peux choisir la face posée dans l'atelier.</p></li>
            <li><p><strong>Compte les plateaux.</strong> Un devis correspond à un plateau. Si toute la série
              n'y tient pas, répartis-la sur plusieurs devis et commande-les ensemble : la livraison n'est
              comptée qu'une fois.</p></li>
            <li><p><strong>Garde ton fichier.</strong> Celui d'une commande est conservé deux ans pour pouvoir
              réimprimer, mais la version de référence reste la tienne.</p></li>
          </ol>
        </section>

        <section id="limites">
          <p class="etiquette">§ 06</p>
          <h2>Quand ce n'est pas le bon procédé</h2>
          <p>
            Je travaille avec une seule machine et une seule matière. Pour plusieurs centaines de pièces, un
            atelier équipé de nombreuses imprimantes ira plus vite. Pour une pièce qui chauffe au-delà de
            50 °C, qui plie tous les jours ou qui vit au soleil, <RouterLink to="/pla-impression-3d">le PLA
            n'est pas la bonne matière</RouterLink>. Et si une date est impérative, écris-moi avant de
            commander : l'expédition vise une semaine, mais la validation peut prendre jusqu'à dix jours.
          </p>
        </section>
      </div>
    </section>

    <PagesLiees page="/prototype-petite-serie-3d" />

    <section class="bande final">
      <h2>Ta première version est prête ?</h2>
      <p>
        Dépose le fichier STL et place-le sur le plateau, sans compte. Connecte-toi pour lancer la découpe :
        ton devis donne le poids, la durée et le prix exacts.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir des pièces déjà imprimées</RouterLink>
      </div>
    </section>
  </main>
</template>
