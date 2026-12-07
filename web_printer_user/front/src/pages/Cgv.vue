<script setup>
// Conditions générales de vente.
//
// AVANT L'OUVERTURE DE LA BOUTIQUE : les passages marqués <mark class="a-completer"> doivent être remplis.
// Ils sont masqués pour l'instant — l'interrupteur est dans contenu/a-completer.js, qui dit aussi à
// partir de quand la loi les exige.
// Ils sont volontairement visibles à l'écran : une page publiée avec des champs vides se voit tout de
// suite, alors qu'une fausse mention (un SIRET inventé, par exemple) passerait inaperçue et constituerait
// une pratique commerciale trompeuse (art. L121-2 du code de la consommation).
//
// Le contenu décrit EXACTEMENT ce que fait le serveur (prix dans src/config.js, délais et remboursements
// dans src/boutique.js, conservation des fichiers dans CONCEPTION.md § 6). Si l'un de ces réglages change,
// cette page doit changer avec lui.
import { A_COMPLETER } from '../contenu/a-completer.js';

const MAJ = '2 décembre 2026';
</script>

<template>
  <main class="page-texte cgv">
    <h1>Conditions générales de vente</h1>
    <p class="discret">Dernière mise à jour : {{ MAJ }}</p>

    <h2>1. Objet</h2>
    <p>
      Les présentes conditions régissent la vente de pièces imprimées en 3D à partir des fichiers fournis
      par le client sur ce site. Toute commande suppose leur acceptation. Elles s'appliquent dans leur
      version en ligne au jour de la commande.
    </p>

    <h2>2. Identité du vendeur</h2>
    <p>
      Clément AVESQUE, entrepreneur individuel.
      Contact : contact@printable-3d.fr.
      TVA non applicable, article 293 B du code général des impôts.
      <template v-if="A_COMPLETER"><br>
        <mark class="a-completer">À compléter avant l'ouverture de la boutique : numéro SIRET (immatriculation) et adresse de l'entreprise.</mark>
      </template>
    </p>
    <p>
      Le site est hébergé par Fly.io, 2261 Market Street #4990, San Francisco, CA 94114, États-Unis.
    </p>

    <h2>3. Le service</h2>
    <p>
      Le vendeur imprime des pièces en PLA, à partir des fichiers STL déposés par le client, sur une
      imprimante à dépôt de filament fondu (FDM), buse de 0,4 mm, couches de 0,2 mm. Il ne conçoit pas les
      modèles : il imprime ceux que le client lui confie, tels quels.
    </p>

    <h2>4. Déroulement d'une commande</h2>
    <ol>
      <li>Le client dépose un ou plusieurs fichiers STL et choisit ses réglages.</li>
      <li>Le serveur découpe les fichiers et calcule automatiquement le poids, la durée et le prix.</li>
      <li>Le client paie. La commande est alors « payée », en attente de la validation du vendeur.</li>
      <li>Le vendeur valide la commande, puis imprime et expédie.</li>
    </ol>
    <p>
      Le vendeur peut refuser une commande, notamment si la pièce est impossible à imprimer correctement ou
      si le fichier contrevient à l'article 8. Le refus donne lieu à un remboursement intégral.
    </p>

    <h2>5. Prix</h2>
    <p>
      Le prix de la matière est de <strong>0,20 € par gramme</strong> de PLA, calculé sur le poids réel
      donné par le logiciel de découpe. La livraison s'ajoute selon le poids du colis, emballage compris
      (50 g forfaitaires) :
    </p>
    <table class="cgv-table">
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
      Les prix sont en euros, toutes taxes comprises, la TVA n'étant pas applicable. Le montant total est
      affiché avant le paiement. Une facture est émise pour chaque commande payée.
    </p>

    <h2>6. Paiement</h2>
    <p>
      Le paiement s'effectue en ligne par carte bancaire via Stripe. Les coordonnées bancaires sont saisies
      sur les pages de Stripe et ne transitent jamais par ce site, qui n'en conserve aucune. La commande
      n'est enregistrée comme payée qu'après confirmation de Stripe.
    </p>

    <h2>7. Délais</h2>
    <p>
      Deux délais s'appliquent, et leur dépassement joue en faveur du client :
    </p>
    <ul>
      <li>
        <strong>Validation : 10 jours</strong> après le paiement. Passé ce délai sans validation du
        vendeur, la commande est <strong>remboursée automatiquement et intégralement</strong>.
      </li>
      <li>
        <strong>Expédition : 2 mois au plus</strong> après la validation, avec un objectif de deux
        semaines. Si la commande n'a pas encore été imprimée à l'échéance, elle est
        <strong>remboursée automatiquement et intégralement</strong>. Si l'impression est faite ou en
        cours, la pièce est expédiée ; le client peut alors demander la résolution de la vente dans les
        conditions de l'article L216-6 du code de la consommation.
      </li>
    </ul>

    <h2>8. Fichiers fournis par le client</h2>
    <p>
      Le client garantit détenir les droits nécessaires à l'impression des fichiers qu'il dépose, et
      répond seul de leur origine. Il s'interdit de déposer un fichier reproduisant une œuvre ou un modèle
      protégé sans autorisation, ainsi que tout fichier dont la fabrication est interdite, notamment une
      arme ou un élément d'arme, ou une pièce destinée à contrefaire un produit.
    </p>
    <p>
      Sont également refusés les objets destinés au contact alimentaire : couverts, vaisselle, pailles,
      moules, bouchons de gourde et tout ustensile servant à manger ou à boire. Une pièce imprimée par
      dépôt de filament ne peut pas être rendue sanitaire : les sillons entre les couches retiennent les
      bactéries et résistent au lavage, le PLA employé n'est pas certifié pour le contact alimentaire, et
      la buse peut laisser des traces de métal dans la matière. Le vendeur n'imprime aucune pièce de ce
      type, quel que soit l'usage annoncé par le client.
    </p>
    <p>
      Le client reste propriétaire de ses fichiers. Le vendeur ne les utilise que pour exécuter la
      commande, ne les communique à personne et ne les réutilise pour aucune autre fin.
    </p>

    <h2>9. Galerie et projets publiés</h2>
    <p>
      Le client peut publier un projet dans la galerie du site, signé de son pseudonyme. En le publiant, il
      autorise les autres utilisateurs à le recommander à l'impression, et, s'il choisit de partager ses
      fichiers, à les ouvrir dans l'atelier pour en commander une variante. Cette autorisation est gratuite
      et limitée au site. Le client peut retirer son projet à tout moment : il disparaît alors de la galerie.
    </p>

    <h2>10. Conformité des pièces</h2>
    <p>
      Les pièces sont imprimées selon un profil visant les tolérances générales de la norme ISO 2768-m,
      soit, pour une dimension : ± 0,1 mm jusqu'à 6 mm, ± 0,2 mm de 6 à 30 mm, ± 0,3 mm de 30 à 120 mm.
      Une pièce dont les cotes respectent ces tolérances est conforme.
    </p>
    <p>
      L'impression par dépôt de filament laisse des traces inhérentes au procédé, qui ne constituent pas un
      défaut : couches visibles, légères marques aux points de contact des supports, aspect différent entre
      les faces posées sur le plateau et les autres. Le client est responsable de son modèle : une pièce
      conforme au fichier fourni mais inadaptée à son usage n'engage pas le vendeur.
    </p>

    <h2>11. Droit de rétractation</h2>
    <p>
      Les pièces étant fabriquées à l'unité d'après le fichier et les réglages du client, elles constituent
      des biens confectionnés selon ses spécifications et nettement personnalisés. En application de
      <strong>l'article L221-28, 3° du code de la consommation, le droit de rétractation ne s'applique
      pas</strong> à ces commandes. Le client en est informé avant de payer.
    </p>
    <p>
      Cette exclusion ne retire rien aux garanties légales ni aux remboursements automatiques de
      l'article 7.
    </p>

    <h2>12. Garanties légales</h2>
    <p>
      Le vendeur est tenu de la garantie légale de conformité (articles L217-3 et suivants du code de la
      consommation) et de la garantie des vices cachés (articles 1641 à 1649 du code civil). Le client
      dispose de deux ans à compter de la délivrance pour agir en conformité, et peut obtenir la réparation
      ou le remplacement de la pièce, puis, à défaut, une réduction du prix ou la résolution de la vente.
      Ces garanties s'exercent sans frais pour lui.
    </p>

    <h2>13. Données personnelles</h2>
    <p>
      Les fichiers STL jamais commandés sont supprimés 30 jours après leur dépôt. Ceux rattachés à une
      commande payée sont conservés 2 ans, pour permettre une réimpression ou traiter un litige. Les
      factures sont conservées 10 ans au titre des obligations comptables. Le client peut demander la
      suppression de ses fichiers avant ces échéances. Le détail figure sur la page
      <RouterLink to="/confidentialite">Confidentialité</RouterLink>.
    </p>

    <h2>14. Réclamations et médiation</h2>
    <p>
      Toute réclamation peut être adressée à contact@printable-3d.fr. En cas de
      désaccord persistant, le client consommateur peut recourir gratuitement au médiateur de la
      consommation<template v-if="A_COMPLETER"> : <mark class="a-completer">[nom, adresse et site du médiateur retenu]</mark></template>,
      conformément aux articles L612-1 et suivants du code de la consommation. Il peut également utiliser
      la plateforme européenne de règlement en ligne des litiges.
    </p>

    <h2>15. Droit applicable</h2>
    <p>
      Les présentes conditions sont soumises au droit français. À défaut d'accord amiable, le litige relève
      des tribunaux français compétents ; le client consommateur peut saisir la juridiction de son lieu de
      résidence.
    </p>
  </main>
</template>

<style scoped>
.cgv ol, .cgv ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
.cgv-table { border-collapse: collapse; font-size: 14px; }
.cgv-table th, .cgv-table td { border: 1px solid var(--bord); padding: 6px 10px; text-align: left; }
/* champs à remplir avant la mise en ligne : voulus bien visibles */
.a-completer { background: #fde68a; color: #111; padding: 0 4px; border-radius: 3px; font-weight: 600; }
</style>
