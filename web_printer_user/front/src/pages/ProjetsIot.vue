<script setup>
// Page de contenu « création de projets IoT ».
//
// ATTENTION, à relire avant de la laisser en ligne : elle décrit des compétences, pas un service
// automatisé comme l'impression. Tout ce qui y est écrit s'appuie sur un système réellement construit —
// la passerelle qui pilote l'imprimante de cette boutique (agent local, liaison mTLS sortante, serveur
// sur Fly, interface de pilotage). Rien n'y est inventé, mais c'est à l'exploitant de confirmer ce qu'il
// veut vendre. Le schéma d'architecture décrit ce système-là, pas un exemple générique.
</script>

<template>
  <main class="page-contenu">
    <!-- ----------------------------------------------------------------- accroche -->
    <section class="accroche">
      <div>
        <h1>Création de projets IoT : de l'idée à l'objet connecté</h1>
        <p class="intro">
          Un objet connecté, ce n'est pas qu'une carte électronique : c'est un boîtier qui tient dans la
          main, un logiciel qui tourne dessus, une liaison sûre vers un serveur, et une interface pour le
          piloter. Je conçois et réalise cet ensemble — du boîtier imprimé en 3D jusqu'à la page web.
        </p>
        <div class="appels" style="margin-top: 18px">
          <a href="mailto:contact@printable-3d.fr?subject=Projet%20IoT" class="appel">Parler de ton projet</a>
          <a href="#exemple" class="appel discrete">Voir un exemple réel</a>
        </div>
      </div>
      <figure>
        <!-- l'architecture décrite plus bas : objet -> liaison chiffrée -> serveur -> navigateur -->
        <svg viewBox="0 0 400 300" role="img" aria-label="Un objet relié à un serveur par une liaison chiffrée, piloté depuis un navigateur">
          <g fill="none" stroke="var(--bord-fort)" stroke-width="2">
            <rect x="24" y="112" width="96" height="76" rx="12" />
            <rect x="152" y="36" width="96" height="60" rx="12" />
            <rect x="280" y="112" width="96" height="76" rx="12" />
          </g>
          <!-- objet -->
          <g stroke="var(--accent)" stroke-width="2.4" fill="none" stroke-linecap="round">
            <rect x="52" y="136" width="40" height="28" rx="4" />
            <path d="M62 136v-8M82 136v-8M72 164v10" />
          </g>
          <text x="72" y="204" text-anchor="middle" fill="var(--discret)" font-size="13" font-family="system-ui">objet</text>
          <!-- serveur -->
          <g stroke="var(--accent)" stroke-width="2.4" fill="none">
            <rect x="188" y="52" width="24" height="10" rx="2" />
            <rect x="188" y="68" width="24" height="10" rx="2" />
          </g>
          <text x="200" y="112" text-anchor="middle" fill="var(--discret)" font-size="13" font-family="system-ui">serveur</text>
          <!-- navigateur -->
          <g stroke="var(--accent)" stroke-width="2.4" fill="none">
            <rect x="308" y="136" width="40" height="30" rx="4" />
            <path d="M308 146h40" />
          </g>
          <text x="328" y="204" text-anchor="middle" fill="var(--discret)" font-size="13" font-family="system-ui">pilotage</text>
          <!-- liaisons -->
          <g class="liaisons" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 5" fill="none">
            <path class="montee" d="M118 132 C 150 110, 150 90, 160 82" />
            <path class="descente" d="M240 82 C 250 90, 250 110, 282 132" />
          </g>
          <!-- cadenas sur la liaison montante -->
          <g class="cadenas" transform="translate(124 86)">
            <rect x="0" y="6" width="20" height="15" rx="3" fill="var(--accent)" />
            <path d="M4 6V3.5a6 6 0 0 1 12 0V6" fill="none" stroke="var(--accent)" stroke-width="2.4" />
          </g>
          <text x="200" y="250" text-anchor="middle" fill="var(--discret)" font-size="12.5" font-family="system-ui">aucun port ouvert chez toi</text>
        </svg>
      </figure>
    </section>

    <!-- ----------------------------------------------------------------- exemple -->
    <section id="exemple">
      <h2>Un exemple que tu peux examiner : ce site</h2>
      <p>
        Le site que tu lis <strong>est</strong> un projet IoT en fonctionnement. L'imprimante qui fabrique
        les pièces est chez moi, derrière une box, sans adresse publique. Pourtant, quand une commande est
        validée, le fichier part tout seul vers elle et l'avancement remonte en direct. Voilà ce qu'il a
        fallu construire :
      </p>
      <div class="blocs">
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" stroke-linecap="round" />
          </svg>
          <h3>Un agent local</h3>
          <p>Il tourne à côté de la machine, parle à son micrologiciel et traduit ses états en quelque chose d'exploitable.</p>
        </article>
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <rect x="4" y="10" width="16" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>
          <h3>Une liaison sortante chiffrée</h3>
          <p>Certificats des deux côtés, connexion initiée depuis la maison : aucun port ouvert sur la box, donc rien à attaquer depuis l'extérieur.</p>
        </article>
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <rect x="3" y="5" width="18" height="6" rx="2" /><rect x="3" y="13" width="18" height="6" rx="2" /><path d="M7 8h.01M7 16h.01" stroke-linecap="round" />
          </svg>
          <h3>Un serveur qui orchestre</h3>
          <p>Il garde l'état des machines, prépare les fichiers d'impression, encaisse les paiements et envoie les e-mails de suivi.</p>
        </article>
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <rect x="3" y="4" width="18" height="14" rx="2" /><path d="M3 8h18M9 21h6" stroke-linecap="round" />
          </svg>
          <h3>Une interface de pilotage</h3>
          <p>Températures, étape en cours, caméra, et de quoi lancer, mettre en pause ou annuler à distance.</p>
        </article>
      </div>
      <p>
        C'est exactement la structure d'un projet connecté : un objet qu'on ne peut pas joindre
        directement, un lien sûr, un serveur qui orchestre, une interface lisible. Les technologies
        changent d'un projet à l'autre ; ces quatre briques, non.
      </p>
    </section>

    <!-- ----------------------------------------------------------------- prestations -->
    <section>
      <h2>Ce que je peux prendre en charge</h2>
      <div class="etapes">
        <div class="etape"><b>Le boîtier</b><span>Conçu et imprimé en 3D pour l'électronique qu'il accueille : passages de câbles, fixations, aération, accès aux connecteurs.</span></div>
        <div class="etape"><b>Le logiciel embarqué</b><span>Ce qui tourne sur la carte ou le nano-ordinateur et fait le lien entre les capteurs et le réseau.</span></div>
        <div class="etape"><b>Le serveur et la liaison</b><span>Remontée des mesures, commandes à distance, authentification, hébergement.</span></div>
        <div class="etape"><b>L'interface</b><span>Une page web qui montre l'état en direct et permet d'agir, sur ordinateur comme sur téléphone.</span></div>
      </div>
    </section>

    <!-- ----------------------------------------------------------------- synergie -->
    <section>
      <h2>Pourquoi impression 3D et IoT vont ensemble</h2>
      <p>
        Un prototype connecté a presque toujours besoin d'une pièce qui n'existe pas dans le commerce : un
        support de capteur, un boîtier à la bonne taille, une fixation pour un emplacement précis. Faire
        dessiner le boîtier par la personne qui écrit le logiciel supprime l'aller-retour habituel entre
        deux prestataires — la carte change d'un millimètre, le boîtier suit le jour même.
      </p>
      <p>
        C'est aussi ce qui permet d'avancer par itérations courtes : imprimer une version le soir, la tenir
        en main le lendemain, corriger, recommencer.
        <RouterLink to="/impression-3d">Voir le service d'impression</RouterLink>.
      </p>
    </section>

    <!-- ----------------------------------------------------------------- méthode -->
    <section>
      <h2>Comment on avance</h2>
      <div class="etapes">
        <div class="etape"><b>On discute du besoin</b><span>Ce que l'objet doit mesurer ou commander, où il sera posé, qui s'en servira.</span></div>
        <div class="etape"><b>Je propose une approche</b><span>Et ce qu'elle demande, en matériel comme en temps, avant que tu t'engages.</span></div>
        <div class="etape"><b>On construit par étapes</b><span>En commençant par la plus incertaine : mieux vaut découvrir tôt qu'un capteur ne tient pas ses promesses.</span></div>
        <div class="etape"><b>Tu gardes tout</b><span>Le code, les fichiers 3D, les accès. Rien ne reste captif.</span></div>
      </div>
    </section>

    <!-- ----------------------------------------------------------------- limites -->
    <section>
      <h2>Ce que je ne promets pas</h2>
      <p>
        Je ne fabrique pas de cartes électroniques en série, je ne certifie pas un produit pour une mise
        sur le marché, et je ne prends pas d'astreinte sur un système critique. Pour un prototype, un
        projet étudiant, un objet d'atelier ou un petit parc à surveiller, c'est en revanche exactement le
        terrain — et je préfère le dire avant qu'après.
      </p>
    </section>

    <!-- ----------------------------------------------------------------- appel -->
    <section class="bande">
      <h2>Raconte-moi ton idée</h2>
      <p>Même floue. Deux phrases sur ce que l'objet devrait faire suffisent pour savoir si c'est faisable et par où commencer.</p>
      <div class="appels" style="justify-content: center">
        <a href="mailto:contact@printable-3d.fr?subject=Projet%20IoT" class="appel">Écrire à contact@printable-3d.fr</a>
        <RouterLink to="/impression-3d" class="appel discrete">Juste une pièce à imprimer ?</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* Les tirets défilent le long des liaisons : les mesures montent vers le serveur, les commandes
   redescendent vers l'objet. C'est le schéma qui raconte, pas une décoration. */
.liaisons path { animation: flux 1.8s linear infinite; }
.descente { animation-direction: reverse; }
.cadenas { animation: respire 3s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }

@keyframes flux { to { stroke-dashoffset: -22; } }
@keyframes respire { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }

@media (prefers-reduced-motion: reduce) {
  .liaisons path, .cadenas { animation: none; }
}
</style>
