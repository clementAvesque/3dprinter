<script setup>
// « Combien coûte une impression 3D » — la question la plus posée, et celle qui amène les visiteurs
// qui ont un fichier prêt. L'accueil la résume en un paragraphe ; cette page la traite en entier.
//
// Tout ce qui est chiffré ici vient de serveur/src/config.js (prixGrammeCts, emballageG, livraison,
// livraisonParKgEnPlusCts) et du calcul de serveur/src/boutique.js (prixMatiere, prixLivraison). Si un
// de ces réglages change, cette page doit changer avec lui — et les CGV aussi, qui disent la même chose
// en termes contractuels. Les exemples sont présentés comme des exemples : ce ne sont pas des commandes
// réelles, et la galerie est là pour ça.
</script>

<template>
  <main class="page-contenu">
    <section>
      <h1>Prix d'une impression 3D : 0,20 € le gramme de PLA</h1>
      <p class="intro">
        Le tarif tient en une ligne : <strong>0,20 € par gramme</strong> de PLA, plus la livraison selon
        le poids du colis. Pas de frais de dossier, pas de minimum de commande, pas de supplément par
        fichier, et aucun devis à attendre — le prix s'affiche en quelques secondes dans l'atelier,
        avant même de créer un compte.
      </p>
    </section>

    <section class="chiffres">
      <div class="chiffre"><b>0,20 €</b><span>par gramme de PLA</span></div>
      <div class="chiffre"><b>5,00 €</b><span>livraison jusqu'à 250 g</span></div>
      <div class="chiffre"><b>0 €</b><span>de frais fixes</span></div>
      <div class="chiffre"><b>0 %</b><span>de TVA (art. 293 B)</span></div>
    </section>

    <section>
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

    <section>
      <h2>Ce qui est compté dans le poids</h2>
      <p>
        Tout le filament qui sort de la buse pour fabriquer ta commande, c'est-à-dire :
      </p>
      <ul>
        <li>la pièce elle-même, parois et remplissage compris ;</li>
        <li>les <strong>supports</strong>, quand la forme en impose — ils sont imprimés puis jetés, mais
          ils consomment de la matière, et la facturation le dit plutôt que de la diluer ailleurs ;</li>
        <li>la <strong>bordure</strong> d'accroche au plateau, quand la pièce en a besoin pour ne pas se
          décoller en cours d'impression.</li>
      </ul>
      <p>
        Et ce qui n'est pas compté : le temps d'impression, le nombre de fichiers, le nombre de pièces
        différentes, les réglages choisis, l'électricité, l'usure de la machine, et la découpe elle-même
        — tu peux déposer un fichier et voir son prix sans compte et sans rien payer.
      </p>
    </section>

    <section>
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
      <h2>La livraison, au poids du colis</h2>
      <p>
        Elle est calculée sur le poids des pièces augmenté de <strong>50 g</strong> forfaitaires
        d'emballage.
      </p>
      <table>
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

    <section>
      <h2>Quatre exemples, pour l'ordre de grandeur</h2>
      <p>
        Les poids ci-dessous sont des exemples, pas des commandes réelles : le poids exact dépend de ton
        fichier et de tes réglages, et c'est l'atelier qui le donne. Pour des chiffres vrais, regarde les
        <RouterLink to="/galerie">projets publiés par les clients</RouterLink> — poids, durée et prix y
        sont ceux de la découpe.
      </p>
      <table class="large">
        <thead><tr><th>Pièce</th><th>Poids</th><th>Matière</th><th>Livraison</th><th>Total</th></tr></thead>
        <tbody>
          <tr><td>Un crochet mural</td><td>12 g</td><td>2,40 €</td><td>5,00 €</td><td>7,40 €</td></tr>
          <tr><td>Un boîtier en deux parties</td><td>68 g</td><td>13,60 €</td><td>5,00 €</td><td>18,60 €</td></tr>
          <tr><td>Six cales d'étagère</td><td>240 g</td><td>48,00 €</td><td>6,50 €</td><td>54,50 €</td></tr>
          <tr><td>Une maquette en plusieurs morceaux</td><td>1,4 kg</td><td>280,00 €</td><td>10,00 €</td><td>290,00 €</td></tr>
        </tbody>
      </table>
      <p class="discret">
        Lecture de la troisième ligne : 240 g de pièces + 50 g d'emballage font un colis de 290 g, qui
        tombe dans la tranche « 251 à 500 g ».
      </p>
    </section>

    <section>
      <h2>Pas de TVA à ajouter</h2>
      <p>
        L'entreprise relève de la franchise en base de TVA, article 293 B du code général des impôts : la
        TVA n'est pas applicable. Le prix affiché est celui que tu paies, et une facture est émise pour
        chaque commande.
      </p>
    </section>

    <section>
      <h2>Et si ça ne se fait pas : remboursement intégral</h2>
      <p>
        Trois situations, et dans les trois tu récupères la totalité de ce que tu as payé, livraison
        comprise :
      </p>
      <ul>
        <li>je refuse la commande, par exemple parce que la pièce n'est pas imprimable correctement ;</li>
        <li>je ne l'ai pas validée <strong>sous 10 jours</strong> : le remboursement part tout seul ;</li>
        <li>elle n'est pas imprimée <strong>deux mois</strong> après validation : remboursement
          automatique là aussi.</li>
      </ul>
      <p>
        Ces délais ne sont pas des engagements commerciaux : ils sont appliqués par le serveur, sans que
        j'aie à intervenir. Le détail est dans les
        <RouterLink to="/cgv">conditions générales de vente</RouterLink>.
      </p>
    </section>

    <section class="bande">
      <h2>Le prix exact de ta pièce, en quelques secondes</h2>
      <p>Dépose ton fichier : poids, durée et prix s'affichent avant toute inscription.</p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/precision-impression-3d" class="appel discrete">Quelle précision attendre</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.page-contenu ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
/* Les liens de texte prennent la couleur d'accent, les appels à l'action non : un bouton plein est
   déjà de cette couleur, et son libellé y disparaîtrait. :not() plutôt qu'une règle de rattrapage,
   pour que le cas ne puisse pas revenir en ajoutant un bouton. */
.page-contenu a:not(.appel) { color: var(--accent); }
/* cinq colonnes : la largeur par défaut des tableaux du site serre trop */
table.large { max-width: 640px; }
</style>
