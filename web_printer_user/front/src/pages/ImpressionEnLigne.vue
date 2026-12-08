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
</script>

<template>
  <main class="page-contenu">
    <section>
      <h1>Impression 3D en ligne : de ton fichier à ton colis</h1>
      <p class="intro">
        « En ligne » veut dire ici quelque chose de précis : tu déposes ton fichier, le prix s'affiche en
        quelques secondes, tu paies par carte, tu reçois tes pièces chez toi. Aucun devis à demander,
        aucun e-mail à échanger, et le prix est visible <strong>avant de créer un compte</strong>.
      </p>
    </section>

    <section class="chiffres">
      <div class="chiffre"><b>0 €</b><span>pour voir le prix de ta pièce</span></div>
      <div class="chiffre"><b>100 Mo</b><span>par fichier STL</span></div>
      <div class="chiffre"><b>10 jours</b><span>pour que je valide, sinon remboursé</span></div>
      <div class="chiffre"><b>2 semaines</b><span>délai d'expédition visé</span></div>
    </section>

    <section>
      <h2>Ce qu'il faut avoir avant de commencer</h2>
      <ul>
        <li>un <strong>fichier STL</strong>, jusqu'à 100 Mo chacun, autant que tu veux d'un coup ;</li>
        <li>une pièce dessinée aux cotes réelles, en millimètres — c'est l'unité que lit l'atelier ;</li>
        <li>une pièce qui tient dans <strong>250 × 250 × 260 mm</strong>. Si elle dépasse, l'atelier le
          dit tout de suite et propose la plus grande taille qui passe ; au-delà, il faut la découper en
          morceaux à assembler.</li>
      </ul>
      <p>
        Et rien d'autre : pas de compte, pas de carte, pas de minimum de commande. Une pièce de deux
        grammes, c'est quarante centimes de matière, et elle est acceptée comme une autre.
      </p>
      <p>
        Pas de fichier ? Pour une pièce qui existait et qui a cassé, la page
        <RouterLink to="/pieces-de-rechange-3d">pièces de rechange</RouterLink> explique où trouver le
        modèle et comment mesurer avant de commander. Pour une pièce à concevoir, écris-moi : selon ce
        qu'il faut dessiner, je te dirai si je peux m'en charger — et s'il y a de l'électronique dedans,
        c'est l'objet des <RouterLink to="/projets-iot">projets IoT</RouterLink>.
      </p>
    </section>

    <section>
      <h2>Les quatre étapes, en détail</h2>

      <h3>1. Tu déposes tes fichiers dans l'atelier</h3>
      <p>
        Tu les fais glisser dans la page. Ils se rangent tout seuls sur une représentation du plateau,
        que tu peux tourner pour voir ce qui va être imprimé. Là, tu ajustes ce qui doit l'être :
        l'échelle, si la pièce a été dessinée dans une autre unité, et la quantité de chaque pièce. Tu
        peux en retirer une, en ajouter une autre, et recommencer autant de fois que tu veux : rien n'est
        engagé à ce stade.
      </p>

      <h3>2. Le prix s'affiche, et c'est un prix ferme</h3>
      <p>
        Ce n'est pas une estimation au volume. Le serveur <strong>prépare réellement l'impression</strong>
        — la même opération qu'avant de lancer la machine — et il en ressort le poids de filament, la
        durée et le nombre de couches exacts. La matière, c'est ce poids multiplié par 0,20 € ; la
        livraison suit le poids du colis. Pour un fichier ordinaire, c'est l'affaire de quelques
        secondes ; une pièce à plusieurs centaines de milliers de triangles ou un plateau très chargé
        demandent plus de temps, et la page suit la découpe jusqu'à ce que le prix soit là.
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

    <section>
      <h2>Combien de temps, étape par étape</h2>
      <table class="large">
        <thead><tr><th>Étape</th><th>Délai</th><th>Si le délai passe</th></tr></thead>
        <tbody>
          <tr><td>Le prix, après le dépôt</td><td>quelques secondes</td><td>—</td></tr>
          <tr><td>Ma validation de la commande</td><td>10 jours au plus</td><td>remboursement automatique</td></tr>
          <tr><td>L'expédition</td><td>2 semaines visées</td><td>je t'écris</td></tr>
          <tr><td>Limite absolue d'envoi</td><td>2 mois</td><td>remboursement automatique</td></tr>
        </tbody>
      </table>
      <p>
        Ces délais ne sont pas des promesses commerciales : les deux remboursements automatiques sont
        appliqués par le serveur, sans que j'aie à intervenir et sans que tu aies à réclamer. Le détail
        est dans les <RouterLink to="/cgv">conditions générales de vente</RouterLink>.
      </p>
    </section>

    <section>
      <h2>Ce qu'il faut vérifier sur un service d'impression 3D en ligne</h2>
      <p>
        Cinq questions à se poser avant d'envoyer un fichier quelque part. Elles valent pour n'importe
        quel service, le mien compris : voilà mes réponses, tu peux les comparer à celles des autres.
      </p>
      <ul>
        <li>
          <strong>Le prix s'affiche-t-il sans créer de compte ?</strong> Un formulaire à remplir pour
          obtenir un chiffre, c'est une adresse e-mail qu'on te prend avant de t'avoir dit quoi que ce
          soit. Ici, dépose et regarde : rien à donner.
        </li>
        <li>
          <strong>Est-ce un prix ferme ou une estimation ?</strong> Beaucoup de services affichent un
          prix calculé sur le volume de la boîte englobante, puis le corrigent après examen. Ici le
          fichier est réellement découpé avant que le prix s'affiche : le chiffre ne bouge plus.
        </li>
        <li>
          <strong>Qui imprime, et sur quoi ?</strong> Ici : moi, sur ma machine, à dépôt de filament
          fondu — buse de 0,4 mm, couches de 0,2 mm, PLA. Toujours la même, donc une pièce réimprimée
          six mois plus tard sort comme la première. Pas un intermédiaire qui répartit les commandes sur
          un réseau d'ateliers dont tu ne sauras pas lequel a imprimé la tienne, ni avec quel filament.
        </li>
        <li>
          <strong>Que devient ton fichier ?</strong> Ici, trente jours s'il n'est jamais commandé, deux
          ans s'il l'est — pour pouvoir réimprimer sans que tu redéposes. Il ne sert qu'à exécuter tes
          commandes et n'est transmis à personne :
          <RouterLink to="/confidentialite">la page confidentialité</RouterLink> le dit en détail.
        </li>
        <li>
          <strong>Et si la pièce ne peut pas être imprimée ?</strong> La vraie question n'est pas de
          savoir si ça arrive — ça arrive — mais ce qui se passe ensuite. Ici : remboursement intégral,
          livraison comprise, et des délais tenus par le serveur plutôt que par ma bonne volonté.
        </li>
      </ul>
      <p>
        Une sixième, qui vaut toutes les autres : <strong>des exemples réels ?</strong> La
        <RouterLink to="/galerie">galerie</RouterLink> montre des pièces sorties de cette machine,
        publiées par les clients qui les ont commandées, avec le poids, la durée et le prix de leur
        découpe — pas des images de synthèse.
      </p>
    </section>

    <section>
      <h2>Ce que je ne fais pas</h2>
      <p>
        Autant le dire avant que tu déposes un fichier plutôt qu'après :
      </p>
      <ul>
        <li>
          <strong>une seule matière</strong>, le PLA. Pas de résine, pas d'ABS, pas de nylon, pas de
          métal. Le PLA couvre la grande majorité des usages, mais il se ramollit vers 55 à 60 °C et
          supporte mal les efforts répétés —
          <RouterLink to="/pla-impression-3d">ce qu'il tient et ce qu'il ne tient pas</RouterLink> ;
        </li>
        <li>
          <strong>une seule machine</strong>, et c'est moi qui la fais tourner. Une pièce à l'unité ou
          une dizaine, très bien ; une série de cinq cents, non — un atelier avec une ferme
          d'imprimantes fera ça mieux et moins cher ;
        </li>
        <li>
          <strong>pas de pièce en contact avec les aliments</strong> : les sillons entre les couches
          retiennent les bactéries et résistent au lavage. Ni armes et leurs éléments, ni modèles
          protégés sans autorisation, ni pièces destinées à contrefaire un produit ;
        </li>
        <li>
          <strong>le fini reste celui du procédé</strong> : couches visibles sur les surfaces courbes,
          marques légères aux points d'appui des supports.
          <RouterLink to="/precision-impression-3d">La précision réelle, chiffrée</RouterLink>.
        </li>
      </ul>
      <p>
        Dire tout ça coûte quelques commandes et en évite davantage : une pièce commandée pour un usage
        qu'elle ne tiendra pas revient, et personne n'y gagne.
      </p>
    </section>

    <section class="bande">
      <h2>Ton fichier est prêt ?</h2>
      <p>Dépose-le : le poids, la durée et le prix s'affichent avant toute inscription.</p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir des pièces déjà imprimées</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.page-contenu ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; }
/* Les liens de texte prennent la couleur d'accent, les appels à l'action non : un bouton plein est déjà
   de cette couleur, et son libellé y disparaîtrait. */
.page-contenu a:not(.appel) { color: var(--accent); }
/* Les quatre étapes se suivent dans une seule section : un peu d'air avant chaque titre, sinon le
   paragraphe précédent lui colle dessus. */
.page-contenu h3 { margin-top: 10px; }
/* trois colonnes : la largeur par défaut des tableaux du site serre trop */
table.large { max-width: 620px; }
</style>
