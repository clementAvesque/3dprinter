<script setup>
// « Impression 3D en ligne » — la requête de quelqu'un qui compare des services avant d'envoyer son
// fichier quelque part. Ce n'est pas la même intention que l'accueil, et c'est pour ça que cette page
// existe : l'accueil vend le service, celle-ci explique la commande en ligne de bout en bout et dit à
// quoi reconnaître un service sérieux — y compris quand la réponse ne m'avantage pas.
//
// Ce qu'elle ne refait pas : le détail du prix (/prix-impression-3d), des tolérances
// (/precision-impression-3d) et de la matière (/pla-impression-3d). Deux pages qui disent la même chose
// se disputent la même recherche et n'en gagnent aucune.
//
// Chiffres repris de serveur/src/config.js : prixGrammeCts, stlMaxOctets, validationJours,
// objectifEnvoiJours, envoiJours, stlConservationJours, stlCommandeConservationJours. Volume et réglages
// machine : serveur/orca/kobra3. Si l'un d'eux change, cette page change avec lui.
import AppelAtelier from '../components/AppelAtelier.vue';
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Impression en ligne</span></p>
        <h1>Impression 3D en ligne : de ton fichier à ton colis</h1>
        <p class="intro">
          « En ligne » veut dire ici quelque chose de précis : tu déposes ton fichier et tu le places sur le
          plateau <strong>sans compte</strong>, tu te connectes pour lancer la découpe, le devis arrive en
          quelques secondes, tu paies par carte, tu reçois tes pièces chez toi. Aucun devis à demander,
          aucun e-mail à échanger.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — commande en ligne</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Fichier</th><td>STL, 100 Mo au plus</td></tr>
              <tr><th>Volume max.</th><td>250 × 250 × 260 mm</td></tr>
              <tr><th>Dépôt sur le plateau</th><td>sans compte</td></tr>
              <tr><th>Devis</th><td>quelques secondes, une fois connecté</td></tr>
              <tr><th>Validation</th><td>10 jours au plus</td></tr>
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
          <li><a href="#prerequis">Ce qu'il faut avoir avant de commencer</a></li>
          <li><a href="#etapes">Les quatre étapes, en détail</a></li>
          <li><a href="#delais">Combien de temps, étape par étape</a></li>
          <li><a href="#verifier">Ce qu'il faut vérifier sur un service d'impression 3D en ligne</a></li>
          <li><a href="#usages">Prototype, petite série, maquette, figurine : ce qui se commande</a></li>
          <li><a href="#limites">Ce que je ne fais pas</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="prerequis">
          <p class="etiquette">§ 01</p>
          <h2>Ce qu'il faut avoir avant de commencer</h2>
          <ul class="tirets">
            <li><p>un <strong>fichier STL</strong>, jusqu'à 100 Mo chacun, autant que tu veux d'un coup ;</p></li>
            <li><p>une pièce dessinée aux cotes réelles, en millimètres — c'est l'unité que lit l'atelier ;</p></li>
            <li><p>une pièce qui tient dans <strong>250 × 250 × 260 mm</strong>. Si elle dépasse, l'atelier le
              dit tout de suite et propose la plus grande taille qui passe ; au-delà, il faut la découper en
              morceaux à assembler.</p></li>
          </ul>
          <p>
            Et rien d'autre : pas de carte, pas de minimum de commande, et pas de compte pour déposer. Une
            pièce de deux grammes, c'est quarante centimes de matière, et elle est acceptée comme une autre.
          </p>
          <p>
            Pas de fichier ? Pour une pièce qui existait et qui a cassé, la page
            <RouterLink to="/pieces-de-rechange-3d">pièces de rechange</RouterLink> explique où trouver le
            modèle et comment mesurer avant de commander. Je ne dessine pas les pièces : pour un modèle à créer, il
            faut passer par toi, un proche ou un dessinateur. S'il y a de l'électronique dedans, c'est l'objet
            des <RouterLink to="/projets-iot">projets IoT</RouterLink>.
          </p>
        </section>

        <section id="etapes">
          <p class="etiquette">§ 02</p>
          <h2>Les quatre étapes, en détail</h2>

          <h3>1. Tu déposes tes fichiers dans l'atelier</h3>
          <p>
            Tu les fais glisser dans la page, sans compte. Ils se rangent tout seuls sur une représentation
            du plateau, que tu peux tourner pour voir ce qui va être imprimé. Là, tu ajustes ce qui doit
            l'être : l'échelle, si la pièce a été dessinée dans une autre unité, et la quantité de chaque
            pièce. Tu peux en retirer une, en ajouter une autre, et recommencer autant de fois que tu veux :
            rien n'est engagé à ce stade.
          </p>

          <h3>2. Tu te connectes, la découpe donne le devis</h3>
          <p>
            Ce n'est pas une estimation au volume. Le serveur <strong>prépare réellement l'impression</strong>
            — la même opération qu'avant de lancer la machine — et il en ressort le poids de filament, la
            durée et le nombre de couches exacts. La matière, c'est ce poids multiplié par 0,20 € ; la
            livraison suit le poids du colis. Pour un fichier ordinaire, c'est l'affaire de quelques
            secondes ; une pièce à plusieurs centaines de milliers de triangles ou un plateau très chargé
            demandent plus de temps, et la page suit la découpe jusqu'à ce que le devis soit là.
          </p>
          <p>
            Le remplissage est à 15 % par défaut et c'est toi qui le règles : le prix se recalcule à chaque
            changement, donc tu vois ce que la solidité coûte en plus.
            <RouterLink to="/prix-impression-3d">Ce qui est compté dans le poids, et des exemples
            chiffrés.</RouterLink>
          </p>

          <h3>3. Tu paies par carte</h3>
          <p>
            Le paiement se fait en ligne, par carte. Il n'y a pas de TVA à ajouter — l'entreprise relève de la
            franchise en base — et une facture est émise pour chaque commande. Si tu as plusieurs devis en
            attente, les commander ensemble les fait partir dans un seul colis : la livraison n'est alors
            comptée qu'une fois.
          </p>

          <h3>4. Je vérifie, j'imprime, j'expédie</h3>
          <p>
            Une machine ne sait pas dire qu'une pièce va mal sortir : je regarde donc chaque commande
            moi-même. Si la pièce n'est pas imprimable correctement, je refuse et tu es remboursé
            intégralement, livraison comprise. Sinon j'imprime, j'emballe et j'expédie, avec un e-mail à
            chaque étape jusqu'au numéro de suivi du colis.
          </p>
        </section>

        <AppelAtelier titre="Ces étapes, tu peux les faire maintenant"
                      texte="Déposer un fichier et le placer sur le plateau ne demande pas de compte : tu t'arrêtes avant la découpe si tu veux seulement voir." />

        <section id="delais">
          <p class="etiquette">§ 03</p>
          <h2>Combien de temps, étape par étape</h2>
          <table class="tableau">
            <thead><tr><th>Étape</th><th>Délai</th><th>Si le délai passe</th></tr></thead>
            <tbody>
              <tr><td>Le devis, après le lancement de la découpe</td><td>quelques secondes</td><td>—</td></tr>
              <tr><td>Ma validation de la commande</td><td>10 jours au plus</td><td>remboursement automatique</td></tr>
              <tr><td>L'expédition</td><td>1 semaine visée</td><td>je t'écris</td></tr>
              <tr><td>Limite absolue d'envoi</td><td>2 mois</td><td>remboursement automatique</td></tr>
            </tbody>
          </table>
          <p>
            Ces délais ne sont pas des promesses commerciales : les deux remboursements automatiques sont
            appliqués par le serveur, sans que j'aie à intervenir et sans que tu aies à réclamer. Le détail
            est dans les <RouterLink to="/cgv">conditions générales de vente</RouterLink>.
          </p>
        </section>

        <section id="verifier">
          <p class="etiquette">§ 04</p>
          <h2>Ce qu'il faut vérifier sur un service d'impression 3D en ligne</h2>
          <p>
            Cinq questions à se poser avant d'envoyer un fichier quelque part. Elles valent pour n'importe
            quel service, le mien compris : voilà mes réponses, tu peux les comparer à celles des autres.
          </p>
          <ol class="numerotee">
            <li><p>
              <strong>Le devis est-il immédiat ?</strong> Un formulaire à remplir et une réponse « sous
              48 h », c'est une adresse e-mail qu'on te prend avant de t'avoir dit quoi que ce soit. Ici, tu
              déposes et tu places sans compte ; une fois connecté, la découpe rend le devis en quelques
              secondes, et rien n'est à payer pour le voir.
            </p></li>
            <li><p>
              <strong>Est-ce un prix ferme ou une estimation ?</strong> Beaucoup de services affichent un
              prix calculé sur le volume de la boîte englobante, puis le corrigent après examen. Ici le
              fichier est réellement découpé avant que le prix s'affiche : le chiffre ne bouge plus.
            </p></li>
            <li><p>
              <strong>Qui imprime, et sur quoi ?</strong> Ici : moi, sur ma machine, à dépôt de filament
              fondu — buse de 0,4 mm, couches de 0,2 mm, PLA. Toujours la même, donc une pièce réimprimée
              six mois plus tard sort comme la première. Pas un intermédiaire qui répartit les commandes sur
              un réseau d'ateliers dont tu ne sauras pas lequel a imprimé la tienne, ni avec quel filament.
            </p></li>
            <li><p>
              <strong>Que devient ton fichier ?</strong> Ici, trente jours s'il n'est jamais commandé, deux
              ans s'il l'est — pour pouvoir réimprimer sans que tu redéposes. Il ne sert qu'à exécuter tes
              commandes et n'est transmis à personne :
              <RouterLink to="/confidentialite">la page confidentialité</RouterLink> le dit en détail.
            </p></li>
            <li><p>
              <strong>Et si la pièce ne peut pas être imprimée ?</strong> La vraie question n'est pas de
              savoir si ça arrive — ça arrive — mais ce qui se passe ensuite. Ici : remboursement intégral,
              livraison comprise, et des délais tenus par le serveur plutôt que par ma bonne volonté.
            </p></li>
          </ol>
          <div class="note">
            <span class="etiquette">Une sixième, qui vaut toutes les autres</span>
            <p>
              <strong>Des exemples réels ?</strong> La <RouterLink to="/galerie">galerie</RouterLink> montre
              des pièces sorties de cette machine, publiées par les clients qui les ont commandées, avec le
              poids, la durée et le prix de leur découpe — pas des images de synthèse.
            </p>
          </div>
        </section>

        <section id="usages">
          <p class="etiquette">§ 05</p>
          <h2>Prototype, petite série, maquette, figurine : ce qui se commande</h2>

          <h3>Prototype</h3>
          <p>
            Le prototypage est l'usage le plus naturel de l'impression 3D : une pièce unique, sans moule ni
            outillage, qu'on corrige et qu'on relance. Comme il n'y a pas de minimum, une deuxième version ne
            coûte que sa matière et son envoi. Pour qu'elle s'assemble du premier coup, regarde
            <RouterLink to="/precision-impression-3d">les tolérances et le jeu à prévoir</RouterLink>, et
            <RouterLink to="/prototype-petite-serie-3d">le guide du prototype et de la petite série</RouterLink>.
          </p>

          <h3>Petite série</h3>
          <p>
            De 1 à 50 exemplaires par fichier, au même prix au gramme. Il n'y a pas de remise de quantité,
            mais la livraison, elle, n'est comptée qu'une fois : le prix par pièce baisse donc quand même.
            C'est ce qui convient à des <RouterLink to="/boitier-sur-mesure-3d">boîtiers
            électroniques</RouterLink>, des supports ou des accessoires pour une association.
          </p>

          <h3>Maquette</h3>
          <p>
            Architecture, projet d'étude, décor : une maquette plus grande que le plateau se découpe en
            morceaux à assembler. Baisser le remplissage l'allège, et fait baisser son prix d'autant.
          </p>

          <h3>Figurine et objet de jeu</h3>
          <p>
            Le dépôt de filament donne de bons résultats sur une figurine de bonne taille, un dragon articulé
            ou un plateau de jeu. Sur une miniature de quelques centimètres avec un visage détaillé, les
            couches de 0,2 mm se voient : la résine, que je ne fais pas, y est meilleure. Le
            guide <RouterLink to="/figurine-maquette-a-peindre-3d">figurine et maquette à peindre</RouterLink> dit
            quelle taille choisir et comment préparer la peinture.
          </p>
        </section>

        <section id="limites">
          <p class="etiquette">§ 06</p>
          <h2>Ce que je ne fais pas</h2>
          <p>Autant le dire avant que tu déposes un fichier plutôt qu'après :</p>
          <ul class="tirets">
            <li><p>
              <strong>une seule matière</strong>, le PLA. Pas de résine, pas d'ABS, pas de nylon, pas de
              métal. Le PLA couvre la grande majorité des usages, mais il se ramollit vers 55 à 60 °C et
              supporte mal les efforts répétés —
              <RouterLink to="/pla-impression-3d">ce qu'il tient et ce qu'il ne tient pas</RouterLink> ;
            </p></li>
            <li><p>
              <strong>une seule machine</strong>, et c'est moi qui la fais tourner. Une pièce à l'unité ou
              une dizaine, très bien ; une série de cinq cents, non — un atelier avec une ferme
              d'imprimantes fera ça mieux et moins cher ;
            </p></li>
            <li><p>
              <strong>pas de pièce en contact avec les aliments</strong> : les sillons entre les couches
              retiennent les bactéries et résistent au lavage. Ni armes et leurs éléments, ni modèles
              protégés sans autorisation, ni pièces destinées à contrefaire un produit ;
            </p></li>
            <li><p>
              <strong>le fini reste celui du procédé</strong> : couches visibles sur les surfaces courbes,
              marques légères aux points d'appui des supports.
              <RouterLink to="/precision-impression-3d">La précision réelle, chiffrée</RouterLink>.
            </p></li>
          </ul>
          <p>
            Dire tout ça coûte quelques commandes et en évite davantage : une pièce commandée pour un usage
            qu'elle ne tiendra pas revient, et personne n'y gagne.
          </p>
        </section>
      </div>
    </section>

    <PagesLiees page="/impression-3d-en-ligne" />

    <section class="bande final">
      <h2>Ton fichier est prêt ?</h2>
      <p>
        Dépose-le et place-le sur le plateau, sans compte. Connecte-toi pour lancer la découpe : ton devis
        donne le poids, la durée et le prix exacts.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir des pièces déjà imprimées</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* Les quatre étapes se suivent dans une seule section : un peu d'air avant chaque titre, sinon le
   paragraphe précédent lui colle dessus. */
.corps h3 { margin-top: 28px; }
</style>
