<script setup>
// Mentions légales (art. 6-III de la LCEN).
//
// AVANT L'OUVERTURE DE LA BOUTIQUE : remplir les passages marqués <mark class="a-completer">. Ils sont
// voulus bien visibles à l'écran : une page publiée avec des trous se voit, une fausse mention non.
// Ils sont masqués pour l'instant — l'interrupteur est dans contenu/a-completer.js, qui dit aussi à
// partir de quand la loi les exige.
//
// Deux rôles : identifier l'éditeur (c'est l'obligation), et encadrer les contenus que les clients
// publient dans la galerie (régime de l'hébergeur, art. 6 de la LCEN : responsabilité seulement si le
// contenu signalé n'est pas retiré promptement).
//
// L'article 6 affirme que rien n'est transmis à un tiers : c'est pour cela que les polices du site sont
// servies depuis ce serveur (public/polices/) et non depuis Google Fonts, qui reçoit l'adresse IP de
// chaque visiteur. Si une police venait d'ailleurs, cette page deviendrait fausse.
import { A_COMPLETER } from '../contenu/a-completer.js';

const MAJ = '29 décembre 2026';
</script>

<template>
  <main class="page-contenu legal">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Mentions légales</span></p>
        <h1>Mentions légales</h1>
        <p class="intro">
          Qui édite ce site, qui l'héberge, ce qu'il dépose dans ton navigateur, et à qui s'adresser pour
          signaler un contenu.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — éditeur</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Éditeur</th><td>Clément AVESQUE, entrepreneur individuel</td></tr>
              <tr><th>Contact</th><td>contact@printable-3d.fr</td></tr>
              <tr><th>TVA</th><td>non applicable, art. 293 B du CGI</td></tr>
              <tr><th>Hébergeur</th><td>OVH SAS — serveur en France</td></tr>
              <tr><th>Cookies</th><td>un seul, de session</td></tr>
              <tr><th>Mesure d'audience</th><td>aucune</td></tr>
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
          <li><a href="#ml-1">Éditeur du site</a></li>
          <li><a href="#ml-2">Directeur de la publication</a></li>
          <li><a href="#ml-3">Hébergement</a></li>
          <li><a href="#ml-4">Propriété intellectuelle du site</a></li>
          <li><a href="#ml-5">Contenus publiés par les utilisateurs</a></li>
          <li><a href="#ml-6">Cookies et mesure d'audience</a></li>
          <li><a href="#ml-7">Données personnelles</a></li>
          <li><a href="#ml-8">Responsabilité</a></li>
          <li><a href="#ml-9">Conditions de vente</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="ml-1">
          <p class="etiquette">Article 01</p>
          <h2>Éditeur du site</h2>
          <p>
            Clément AVESQUE, entrepreneur individuel.<br>
            Courriel : contact@printable-3d.fr<br>
            TVA non applicable, article 293 B du code général des impôts.
            <template v-if="A_COMPLETER"><br>
              <mark class="a-completer">À compléter avant l'ouverture de la boutique : numéro SIRET (immatriculation) et adresse de l'entreprise.</mark>
            </template>
          </p>
        </section>

        <section id="ml-2">
          <p class="etiquette">Article 02</p>
          <h2>Directeur de la publication</h2>
          <p>Clément AVESQUE, en sa qualité d'éditeur du site.</p>
        </section>

        <section id="ml-3">
          <p class="etiquette">Article 03</p>
          <h2>Hébergement</h2>
          <p>
            Le site et ses données sont hébergés par <strong>OVH SAS</strong> (OVHcloud), 2 rue Kellermann,
            59100 Roubaix, France, RCS Lille Métropole 424 761 419 —
            <a href="https://www.ovhcloud.com/fr/" rel="noopener" target="_blank">ovhcloud.com</a>.
            Le serveur utilisé se trouve en France.
          </p>
        </section>

        <section id="ml-4">
          <p class="etiquette">Article 04</p>
          <h2>Propriété intellectuelle du site</h2>
          <p>
            La présentation du site, ses textes et son code sont la propriété de l'éditeur. Toute reproduction
            sans autorisation est interdite. Les marques et logos cités, notamment ceux des logiciels et du
            matériel utilisés, appartiennent à leurs titulaires respectifs.
          </p>
          <p>
            Les fichiers déposés par les clients restent leur propriété : l'éditeur n'en acquiert aucun droit et
            ne les utilise que pour exécuter leurs commandes.
          </p>
          <p>
            Les polices de caractères du site, Archivo et JetBrains Mono, sont diffusées sous licence
            SIL Open Font License 1.1 par leurs auteurs respectifs.
          </p>
        </section>

        <section id="ml-5">
          <p class="etiquette">Article 05</p>
          <h2>Contenus publiés par les utilisateurs</h2>
          <p>
            La galerie du site affiche des projets publiés par les clients eux-mêmes, signés de leur pseudonyme.
            <strong>Leur auteur en est seul responsable</strong> : de ce qu'ils représentent, du pseudonyme choisi
            et des droits attachés aux modèles. L'éditeur n'exerce aucun contrôle a priori sur ces publications.
          </p>
          <p>
            À ce titre, l'éditeur agit comme hébergeur au sens de l'article 6 de la loi du 21 juin 2004 pour la
            confiance dans l'économie numérique. Tout contenu estimé illicite peut être signalé à
            contact@printable-3d.fr, en indiquant le projet concerné et le motif. Un
            contenu manifestement illicite est retiré sans délai. L'auteur d'une publication peut par ailleurs la
            retirer lui-même à tout moment depuis son compte.
          </p>
        </section>

        <section id="ml-6">
          <p class="etiquette">Article 06</p>
          <h2>Cookies et mesure d'audience</h2>
          <p>
            Le site dépose <strong>un seul cookie</strong>, destiné à garder la session d'un visiteur connecté. Il
            est strictement nécessaire au fonctionnement du site et n'est donc pas soumis au consentement. Il
            disparaît à la déconnexion ou à l'expiration de la session.
          </p>
          <p>
            Le site n'utilise <strong>aucun traqueur publicitaire et aucune mesure d'audience</strong> : ni Google
            Analytics, ni équivalent. Rien n'est transmis à un tiers à des fins statistiques — les polices de
            caractères elles-mêmes sont servies par ce serveur, et non par un service extérieur. Une préférence
            d'affichage de l'atelier est conservée dans le navigateur, sans être envoyée au serveur.
          </p>
        </section>

        <section id="ml-7">
          <p class="etiquette">Article 07</p>
          <h2>Données personnelles</h2>
          <p>
            Les traitements de données, leur finalité, leur durée de conservation et les droits dont dispose
            chaque personne sont détaillés sur la page
            <RouterLink to="/confidentialite">Confidentialité</RouterLink>.
          </p>
        </section>

        <section id="ml-8">
          <p class="etiquette">Article 08</p>
          <h2>Responsabilité</h2>
          <p>
            L'éditeur s'efforce de maintenir le site accessible et ses informations exactes, sans pouvoir le
            garantir sans interruption : une maintenance, une panne de l'hébergeur ou de l'imprimante peut en
            suspendre tout ou partie. Les liens vers des sites extérieurs n'engagent que ces sites.
          </p>
        </section>

        <section id="ml-9">
          <p class="etiquette">Article 09</p>
          <h2>Conditions de vente</h2>
          <p>
            Les commandes sont régies par les
            <RouterLink to="/cgv">conditions générales de vente</RouterLink>.
          </p>
        </section>
      </div>
    </section>

    <!-- Appel de fin : ces pages se lisent souvent depuis un moteur de recherche, elles ne doivent pas
         finir en cul-de-sac. -->
    <section class="bande final">
      <h2>Une pièce à faire imprimer ?</h2>
      <p>L'atelier calcule le prix sur le poids réel de matière, 0,20 € le gramme de PLA. Pas de frais de dossier, pas de minimum de commande.</p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/prix-impression-3d" class="appel discrete">Voir les prix</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* champs à remplir avant la mise en ligne : voulus bien visibles */
.a-completer { background: #fde68a; color: #111; padding: 0 4px; font-weight: 600; }
</style>
