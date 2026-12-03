<script setup>
// Politique de confidentialité (RGPD).
//
// AVANT LA MISE EN LIGNE : remplir les passages marqués <mark class="a-completer">.
//
// Chaque durée et chaque destinataire décrit ce que le serveur fait vraiment : durées dans src/config.js
// (boutique.stlConservationJours, stlCommandeConservationJours, session), suppression du compte dans
// src/boutique.js (rc.delete('/moi')), journal d'audit dans src/db.js (table audit : ts, user_id, ip,
// action, cible, resultat, detail). Si l'un de ces réglages change, cette page doit changer avec lui.
const MAJ = '2 décembre 2026';
</script>

<template>
  <main class="page-texte legal">
    <h1>Confidentialité</h1>
    <p class="discret">Dernière mise à jour : {{ MAJ }}</p>

    <p>
      Cette page décrit les données que le site recueille, ce qu'elles servent à faire, combien de temps
      elles sont gardées et les droits dont tu disposes. Le responsable du traitement est
      Clément AVESQUE, éditeur du site
      (voir les <RouterLink to="/mentions-legales">mentions légales</RouterLink>).
      Pour toute question ou demande : clement.avesque@printable-3d.fr.
    </p>

    <h2>1. Ce qui est recueilli</h2>
    <ul>
      <li><strong>Compte</strong> : adresse e-mail, mot de passe (jamais conservé en clair, seulement son
        empreinte), nom, et le pseudonyme si tu choisis d'en prendre un pour la galerie.</li>
      <li><strong>Livraison</strong> : le nom, l'adresse postale et le téléphone que tu saisis pour
        recevoir ton colis.</li>
      <li><strong>Fichiers</strong> : les fichiers STL que tu déposes, leurs dimensions et leur poids
        calculé, ainsi que les devis et commandes qui en découlent.</li>
      <li><strong>Facturation</strong> : le montant, la date et les références de tes commandes.</li>
      <li><strong>Sécurité</strong> : un journal des actions sensibles (connexion, commande, suppression),
        avec leur date et l'adresse IP d'origine.</li>
    </ul>
    <p>
      Aucune coordonnée bancaire n'est recueillie : elles sont saisies sur les pages de Stripe et ne
      transitent jamais par ce site.
    </p>

    <h2>2. Pourquoi, et à quel titre</h2>
    <table class="legal-table">
      <thead><tr><th>Usage</th><th>Base légale</th></tr></thead>
      <tbody>
        <tr><td>Tenir ton compte, découper tes fichiers, imprimer et expédier tes commandes</td>
          <td>exécution du contrat</td></tr>
        <tr><td>T'envoyer les e-mails de suivi (confirmation, validation, expédition, remboursement)</td>
          <td>exécution du contrat</td></tr>
        <tr><td>Établir et conserver les factures</td><td>obligation légale</td></tr>
        <tr><td>Journal de sécurité, limitation du nombre de requêtes, lutte contre les abus</td>
          <td>intérêt légitime</td></tr>
      </tbody>
    </table>
    <p>
      Tes données ne sont ni vendues, ni louées, ni utilisées à des fins publicitaires. Aucun profilage,
      aucune décision automatisée ne produit d'effet juridique à ton égard : la découpe calcule un prix, un
      humain valide la commande.
    </p>

    <h2>3. Qui y a accès</h2>
    <p>
      L'éditeur du site, et les prestataires strictement nécessaires à son fonctionnement :
    </p>
    <ul>
      <li><strong>Fly.io</strong> — hébergement du site et de la base de données, sur des serveurs situés en
        région parisienne.</li>
      <li><strong>Stripe</strong> — encaissement des paiements.</li>
      <li><strong>Brevo</strong> — acheminement des e-mails de suivi.</li>
      <li><strong>Le transporteur</strong> — nom, adresse et téléphone, pour livrer le colis.</li>
    </ul>
    <p>
      Fly.io et Stripe sont des sociétés américaines : certaines données peuvent être traitées hors de
      l'Union européenne, dans le cadre des clauses contractuelles types de la Commission européenne.
    </p>

    <h2>4. Combien de temps</h2>
    <table class="legal-table">
      <thead><tr><th>Donnée</th><th>Conservation</th></tr></thead>
      <tbody>
        <tr><td>Fichier STL jamais commandé</td><td>30 jours après son dépôt</td></tr>
        <tr><td>Fichier STL rattaché à une commande payée</td><td>2 ans, pour une réimpression ou un litige</td></tr>
        <tr><td>Fichier de découpe (gcode)</td><td>30 jours après la fin de la commande</td></tr>
        <tr><td>Factures et commandes</td><td>10 ans (obligation comptable)</td></tr>
        <tr><td>Session de connexion</td><td>30 jours au plus, et 7 jours sans activité</td></tr>
        <tr><td>Compte</td><td>jusqu'à sa suppression par son titulaire</td></tr>
      </tbody>
    </table>
    <p>
      Une tâche quotidienne supprime automatiquement ce qui a dépassé sa durée. Tu peux aussi supprimer un
      fichier ou un devis toi-même, à tout moment, tant qu'aucune commande en cours n'en dépend.
    </p>

    <h2>5. Supprimer ton compte</h2>
    <p>
      La suppression se fait depuis ton compte, après saisie de ton mot de passe. Elle est impossible tant
      qu'une commande est en cours : attends sa livraison.
    </p>
    <p>
      Sont alors effacés : tes fichiers STL, tes devis non commandés, tes adresses, tes sessions, et tes
      publications sont retirées de la galerie. Ton compte est anonymisé.
      <strong>Tes commandes passées et leurs factures sont conservées</strong>, avec le nom et l'adresse de
      livraison qui y figurent : la loi comptable impose de les garder 10 ans, et le droit à l'effacement ne
      s'étend pas à ce que l'on est tenu de conserver.
    </p>

    <h2>6. Tes droits</h2>
    <p>
      Tu disposes d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de
      portabilité sur tes données. Écris à clement.avesque@printable-3d.fr : une réponse
      te sera apportée sous un mois. Si elle ne te convient pas, tu peux saisir la Commission nationale de
      l'informatique et des libertés (CNIL), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07 —
      <a href="https://www.cnil.fr" rel="noopener" target="_blank">cnil.fr</a>.
    </p>

    <h2>7. Cookies</h2>
    <p>
      Le site dépose un seul cookie, nécessaire à ta session de connexion, et n'utilise aucun traqueur ni
      aucune mesure d'audience. Le détail figure dans les
      <RouterLink to="/mentions-legales">mentions légales</RouterLink>.
    </p>
  </main>
</template>

<style scoped>
.legal ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
.legal a { color: var(--accent); }
.legal-table { border-collapse: collapse; font-size: 14px; }
.legal-table th, .legal-table td { border: 1px solid var(--bord); padding: 6px 10px; text-align: left; }
/* champs à remplir avant la mise en ligne : voulus bien visibles */
.a-completer { background: #fde68a; color: #111; padding: 0 4px; border-radius: 3px; font-weight: 600; }
</style>
