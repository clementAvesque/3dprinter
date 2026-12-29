<script setup>
// Politique de confidentialité (RGPD).
//
// AVANT LA MISE EN LIGNE : remplir les passages marqués <mark class="a-completer">.
//
// Chaque durée et chaque destinataire décrit ce que le serveur fait vraiment : durées dans src/config.js
// (boutique.stlConservationJours, stlCommandeConservationJours, session), suppression du compte dans
// src/boutique.js (rc.delete('/moi')), journal d'audit dans src/db.js (table audit : ts, user_id, ip,
// action, cible, resultat, detail). Si l'un de ces réglages change, cette page doit changer avec lui.
const MAJ = '29 décembre 2026';
</script>

<template>
  <main class="page-contenu legal">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Confidentialité</span></p>
        <h1>Confidentialité</h1>
        <p class="intro">
          Cette page décrit les données que le site recueille, ce qu'elles servent à faire, combien de temps
          elles sont gardées et les droits dont tu disposes. Le responsable du traitement est
          Clément AVESQUE, éditeur du site
          (voir les <RouterLink to="/mentions-legales">mentions légales</RouterLink>).
          Pour toute question ou demande : contact@printable-3d.fr.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — conservation</caption>
            <thead><tr><th>Donnée</th><th>Durée</th></tr></thead>
            <tbody>
              <tr><th>STL jamais commandé</th><td>30 jours</td></tr>
              <tr><th>STL d'une commande payée</th><td>2 ans</td></tr>
              <tr><th>Fichier de découpe</th><td>30 jours après la commande</td></tr>
              <tr><th>Factures</th><td>10 ans</td></tr>
              <tr><th>Session</th><td>30 jours au plus</td></tr>
              <tr><th>Dernière mise à jour</th><td>{{ MAJ }}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#cf-1">Ce qui est recueilli</a></li>
          <li><a href="#cf-2">Pourquoi, et à quel titre</a></li>
          <li><a href="#cf-3">Qui y a accès</a></li>
          <li><a href="#cf-4">Combien de temps</a></li>
          <li><a href="#cf-5">Supprimer ton compte</a></li>
          <li><a href="#cf-6">Tes droits</a></li>
          <li><a href="#cf-7">Cookies</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="cf-1">
          <p class="etiquette">Article 01</p>
          <h2>Ce qui est recueilli</h2>
          <ul class="tirets">
            <li><p><strong>Compte</strong> : adresse e-mail, mot de passe (jamais conservé en clair, seulement son
              empreinte), nom, et le pseudonyme si tu choisis d'en prendre un pour la galerie.</p></li>
            <li><p><strong>Livraison</strong> : le nom, l'adresse postale et le téléphone que tu saisis pour
              recevoir ton colis.</p></li>
            <li><p><strong>Fichiers</strong> : les fichiers STL que tu déposes, leurs dimensions et leur poids
              calculé, ainsi que les devis et commandes qui en découlent.</p></li>
            <li><p><strong>Facturation</strong> : le montant, la date et les références de tes commandes.</p></li>
            <li><p><strong>Sécurité</strong> : un journal des actions sensibles (connexion, commande, suppression),
              avec leur date et l'adresse IP d'origine.</p></li>
          </ul>
          <div class="note">
            <span class="etiquette">Jamais recueilli</span>
            <p>
              Aucune coordonnée bancaire : elles sont saisies sur les pages de Stripe et ne transitent jamais
              par ce site.
            </p>
          </div>
        </section>

        <section id="cf-2">
          <p class="etiquette">Article 02</p>
          <h2>Pourquoi, et à quel titre</h2>
          <table class="tableau">
            <thead><tr><th>Usage</th><th>Base légale</th></tr></thead>
            <tbody>
              <tr><td>Tenir ton compte, découper tes fichiers, imprimer et expédier tes commandes</td>
                <td>exécution du contrat</td></tr>
              <tr><td>T'envoyer les e-mails de suivi (confirmation, validation, expédition, remboursement)</td>
                <td>exécution du contrat</td></tr>
              <tr><td>T'envoyer un rappel, un seul, si un devis reste sans commande (chaque rappel contient un lien
                pour ne plus en recevoir)</td>
                <td>intérêt légitime</td></tr>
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
        </section>

        <section id="cf-3">
          <p class="etiquette">Article 03</p>
          <h2>Qui y a accès</h2>
          <p>L'éditeur du site, et les prestataires strictement nécessaires à son fonctionnement :</p>
          <ul class="tirets">
            <li><p><strong>OVH SAS</strong> (OVHcloud) — hébergement du site et de la base de données, sur un serveur
              situé en France.</p></li>
            <li><p><strong>Stripe</strong> — encaissement des paiements.</p></li>
            <li><p><strong>Brevo</strong> — acheminement des e-mails de suivi et de rappel.</p></li>
            <li><p><strong>Le transporteur</strong> — nom, adresse et téléphone, pour livrer le colis.</p></li>
          </ul>
          <p>
            Stripe appartient à un groupe américain : certaines données peuvent être traitées hors de
            l'Union européenne, dans le cadre des clauses contractuelles types de la Commission européenne.
          </p>
          <p>
            Aucun autre service extérieur n'est appelé par les pages du site : les polices de caractères sont
            servies par ce serveur, et il n'y a ni traqueur ni mesure d'audience.
          </p>
        </section>

        <section id="cf-4">
          <p class="etiquette">Article 04</p>
          <h2>Combien de temps</h2>
          <table class="tableau">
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
        </section>

        <section id="cf-5">
          <p class="etiquette">Article 05</p>
          <h2>Supprimer ton compte</h2>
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
        </section>

        <section id="cf-6">
          <p class="etiquette">Article 06</p>
          <h2>Tes droits</h2>
          <p>
            Tu disposes d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de
            portabilité sur tes données. Écris à contact@printable-3d.fr : une réponse
            te sera apportée sous un mois. Si elle ne te convient pas, tu peux saisir la Commission nationale de
            l'informatique et des libertés (CNIL), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07 —
            <a href="https://www.cnil.fr" rel="noopener" target="_blank">cnil.fr</a>.
          </p>
        </section>

        <section id="cf-7">
          <p class="etiquette">Article 07</p>
          <h2>Cookies</h2>
          <p>
            Le site dépose un seul cookie, nécessaire à ta session de connexion, et n'utilise aucun traqueur ni
            aucune mesure d'audience. Le détail figure dans les
            <RouterLink to="/mentions-legales">mentions légales</RouterLink>.
          </p>
        </section>
      </div>
    </section>

    <!-- Appel de fin : ces pages se lisent souvent depuis un moteur de recherche, elles ne doivent pas
         finir en cul-de-sac. -->
    <section class="bande final">
      <h2>Tes fichiers restent à toi</h2>
      <p>Un STL déposé sert à imprimer ta pièce, rien d'autre : il n'est ni partagé, ni revendu, et tu peux le supprimer depuis ton compte.</p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/prix-impression-3d" class="appel discrete">Voir les prix</RouterLink>
      </div>
    </section>
  </main>
</template>
