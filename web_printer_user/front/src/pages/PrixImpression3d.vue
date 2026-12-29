<script setup>
// « Combien coûte une impression 3D » — la question la plus posée, et celle qui amène les visiteurs
// qui ont un fichier prêt. L'accueil la résume en un paragraphe ; cette page la traite en entier.
//
// Tout ce qui est chiffré ici vient de serveur/src/config.js (prixGrammeCts, emballageG, livraison,
// livraisonParKgEnPlusCts) et du calcul de serveur/src/boutique.js (prixMatiere, prixLivraison). Si un
// de ces réglages change, cette page doit changer avec lui — et les CGV aussi, qui disent la même chose
// en termes contractuels. Les exemples sont présentés comme des exemples : ce ne sont pas des commandes
// réelles, et la galerie est là pour ça.
//
// Mise en page des pages guides : fil d'Ariane, fiche technique en tête, sommaire à gauche et sections
// numérotées à droite (voir src/style.css).
import AppelAtelier from '../components/AppelAtelier.vue';
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Prix</span></p>
        <h1>Prix d'une impression 3D : 0,20 € le gramme de PLA</h1>
        <p class="intro">
          Le tarif tient en une ligne : <strong>0,20 € par gramme</strong> de PLA, plus la livraison selon
          le poids du colis. Pas de frais de dossier, pas de minimum de commande, pas de supplément par
          fichier, et aucun devis à attendre — le devis s'affiche dans l'atelier quelques secondes après
          le lancement de la découpe.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — prix</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Matière</th><td>0,20 € / g de PLA</td></tr>
              <tr><th>Livraison</th><td>dès 5,00 €</td></tr>
              <tr><th>Minimum</th><td>aucun</td></tr>
              <tr><th>TVA</th><td>non applicable, art. 293 B du CGI</td></tr>
              <tr><th>Devis</th><td>instantané</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#au-gramme">Pourquoi un prix au gramme, et pas un prix à l'heure</a></li>
          <li><a href="#poids">Ce qui est compté dans le poids</a></li>
          <li><a href="#remplissage">Le remplissage change le prix, et c'est toi qui le choisis</a></li>
          <li><a href="#livraison">La livraison, au poids du colis</a></li>
          <li><a href="#exemples">Quatre exemples, pour l'ordre de grandeur</a></li>
          <li><a href="#moins-cher">Impression 3D pas chère : cinq façons de payer moins</a></li>
          <li><a href="#tva">Pas de TVA à ajouter</a></li>
          <li><a href="#remboursement">Et si ça ne se fait pas : remboursement intégral</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="au-gramme">
          <p class="etiquette">§ 01</p>
          <h2>Pourquoi un prix au gramme, et pas un prix à l'heure</h2>
          <p>
            Facturer au gramme a un avantage simple : c'est vérifiable. Le poids d'une pièce ne dépend pas de
            mon humeur ni du carnet de commandes — il sort du logiciel qui prépare réellement l'impression.
            Une facturation à l'heure machine, elle, se négocie, et personne ne peut contrôler le chiffre
            annoncé.
          </p>
          <p>
            Le prix que tu vois n'est donc <strong>pas une estimation</strong>. Quand tu déposes un fichier,
            le serveur le découpe pour de bon, exactement comme il le fera pour imprimer : il en ressort un
            poids de filament, une durée et un nombre de couches réels. Le prix de la matière, c'est ce poids
            multiplié par 0,20 €.
          </p>
        </section>

        <section id="poids">
          <p class="etiquette">§ 02</p>
          <h2>Ce qui est compté dans le poids</h2>
          <p>Tout le filament qui sort de la buse pour fabriquer ta commande, c'est-à-dire :</p>
          <ul class="tirets">
            <li><p>la pièce elle-même, parois et remplissage compris ;</p></li>
            <li><p>les <strong>supports</strong>, quand la forme en impose — ils sont imprimés puis jetés, mais
              ils consomment de la matière, et la facturation le dit plutôt que de la diluer ailleurs ;</p></li>
            <li><p>la <strong>bordure</strong> d'accroche au plateau, quand la pièce en a besoin pour ne pas se
              décoller en cours d'impression.</p></li>
          </ul>
          <div class="note">
            <span class="etiquette">Pas compté</span>
            <p>
              Et ce qui n'est pas compté : le temps d'impression, le nombre de fichiers, le nombre de pièces
              différentes, les réglages choisis, l'électricité, l'usure de la machine, et la découpe elle-même
              — tu peux déposer un fichier sans compte, puis voir son prix une fois connecté, sans rien payer.
            </p>
          </div>
        </section>

        <section id="remplissage">
          <p class="etiquette">§ 03</p>
          <h2>Le remplissage change le prix, et c'est toi qui le choisis</h2>
          <p>
            Une pièce imprimée n'est pas pleine : à l'intérieur, une trame régulière tient les parois. Par
            défaut elle occupe <strong>15 %</strong> du volume, ce qui convient à la plupart des usages. Trois
            périmètres pleins font le tour, cinq couches ferment le dessus et quatre le dessous.
          </p>
          <p>
            Monter le remplissage rend la pièce plus résistante et plus lourde — donc plus chère, dans la même
            proportion. Le baisser fait l'inverse. Le curseur est dans l'atelier, et le prix se recalcule à
            chaque changement : tu vois tout de suite ce que coûte la solidité en plus.
          </p>
        </section>

        <section id="livraison">
          <p class="etiquette">§ 04</p>
          <h2>La livraison, au poids du colis</h2>
          <p>
            Elle est calculée sur le poids des pièces augmenté de <strong>50 g</strong> forfaitaires
            d'emballage.
          </p>
          <table class="tableau">
            <thead><tr><th>Poids du colis</th><th>Livraison</th></tr></thead>
            <tbody>
              <tr><td>jusqu'à 250 g</td><td>5,00 €</td></tr>
              <tr><td>251 à 500 g</td><td>6,50 €</td></tr>
              <tr><td>501 g à 1 kg</td><td>8,00 €</td></tr>
              <tr><td>1 à 2 kg</td><td>10,00 €</td></tr>
              <tr><td>au-delà de 2 kg</td><td>10,00 € + 2,00 € par kilogramme entamé</td></tr>
            </tbody>
          </table>
          <p>
            Plusieurs devis commandés ensemble partent dans un seul colis : la livraison n'est comptée
            <strong>qu'une fois</strong> pour l'ensemble. Si tu as plusieurs pièces à faire imprimer, les
            grouper est toujours moins cher.
          </p>
        </section>

        <section id="exemples">
          <p class="etiquette">§ 05</p>
          <h2>Quatre exemples, pour l'ordre de grandeur</h2>
          <p>
            Les poids ci-dessous sont des exemples, pas des commandes réelles : le poids exact dépend de ton
            fichier et de tes réglages, et c'est l'atelier qui le donne. Pour des chiffres vrais, regarde les
            <RouterLink to="/galerie">projets publiés par les clients</RouterLink> — poids, durée et prix y
            sont ceux de la découpe.
          </p>
          <table class="tableau">
            <thead><tr><th>Pièce</th><th>Poids</th><th>Matière</th><th>Livraison</th><th>Total</th></tr></thead>
            <tbody>
              <tr><td>Un crochet mural</td><td>12 g</td><td>2,40 €</td><td>5,00 €</td><td>7,40 €</td></tr>
              <tr><td>Un boîtier en deux parties</td><td>68 g</td><td>13,60 €</td><td>5,00 €</td><td>18,60 €</td></tr>
              <tr><td>Six cales d'étagère</td><td>240 g</td><td>48,00 €</td><td>6,50 €</td><td>54,50 €</td></tr>
              <tr><td>Une maquette en plusieurs morceaux</td><td>1,4 kg</td><td>280,00 €</td><td>10,00 €</td><td>290,00 €</td></tr>
            </tbody>
          </table>
          <p>
            Lecture de la troisième ligne : 240 g de pièces + 50 g d'emballage font un colis de 290 g, qui
            tombe dans la tranche « 251 à 500 g ».
          </p>
        </section>

        <AppelAtelier titre="Ces exemples ne sont pas le tien"
                      texte="La découpe donne le poids réel de ta pièce, pas un ordre de grandeur — et le devis ne coûte rien." />

        <section id="moins-cher">
          <p class="etiquette">§ 06</p>
          <h2>Impression 3D pas chère : cinq façons de payer moins</h2>
          <p>Le prix suit le poids, donc tout ce qui allège la pièce ou le colis fait baisser la facture :</p>
          <ol class="numerotee">
            <li><p><strong>Grouper les pièces.</strong> Sur une petite pièce, c'est la livraison qui coûte le
              plus. Trois pièces de 10 g commandées ensemble reviennent à 11 € ; séparément, à 21 €.</p></li>
            <li><p><strong>Garder un remplissage bas.</strong> 15 % suffisent à la plupart des objets : ne le
              monte que si la pièce force.</p></li>
            <li><p><strong>Choisir la bonne face d'appui.</strong> Les supports sont pesés avec la pièce. La
              tourner dans l'atelier pour réduire les surplombs peut en supprimer une bonne partie.</p></li>
            <li><p><strong>Réduire l'échelle</strong>, quand la taille est libre. À 80 %, un objet n'occupe
              plus que la moitié environ de son volume, et son poids baisse nettement.</p></li>
            <li><p><strong>Alléger le dessin.</strong> Un bloc massif gagne à être ajouré ou creusé, avec des
              parois de 2 mm.</p></li>
          </ol>
        </section>

        <section id="tva">
          <p class="etiquette">§ 07</p>
          <h2>Pas de TVA à ajouter</h2>
          <p>
            L'entreprise relève de la franchise en base de TVA, article 293 B du code général des impôts : la
            TVA n'est pas applicable. Le prix affiché est celui que tu paies, et une facture est émise pour
            chaque commande.
          </p>
        </section>

        <section id="remboursement">
          <p class="etiquette">§ 08</p>
          <h2>Et si ça ne se fait pas : remboursement intégral</h2>
          <p>
            Trois situations, et dans les trois tu récupères la totalité de ce que tu as payé, livraison
            comprise :
          </p>
          <ol class="numerotee">
            <li><p>je refuse la commande, par exemple parce que la pièce n'est pas imprimable correctement ;</p></li>
            <li><p>je ne l'ai pas validée <strong>sous 10 jours</strong> : le remboursement part tout seul ;</p></li>
            <li><p>elle n'est pas imprimée <strong>deux mois</strong> après validation : remboursement
              automatique là aussi.</p></li>
          </ol>
          <p>
            Ces délais ne sont pas des engagements commerciaux : ils sont appliqués par le serveur, sans que
            j'aie à intervenir. Le détail est dans les
            <RouterLink to="/cgv">conditions générales de vente</RouterLink>.
          </p>
        </section>
      </div>
    </section>

    <PagesLiees page="/prix-impression-3d" />

    <section class="bande final">
      <h2>Le prix exact de ta pièce, en quelques secondes</h2>
      <p>
        Dépose ton fichier sans compte, puis connecte-toi pour lancer la découpe : poids, durée et prix
        exacts arrivent dans ton devis.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/precision-impression-3d" class="appel discrete">Quelle précision attendre</RouterLink>
      </div>
    </section>
  </main>
</template>
