<script setup>
// Page de contenu « création de projets IoT ».
//
// ATTENTION, à relire avant de la laisser en ligne : elle décrit des compétences, pas un service
// automatisé comme l'impression. Tout ce qui y est écrit s'appuie sur un système réellement construit —
// la passerelle qui pilote l'imprimante de cette boutique (agent local, liaison mTLS sortante, serveur
// sur Fly, interface de pilotage). Rien n'y est inventé, mais c'est à l'exploitant de confirmer ce qu'il
// veut vendre. Le schéma d'architecture décrit ce système-là, pas un exemple générique.
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Projets IoT</span></p>
        <h1>Création de projets IoT : de l'idée à l'objet connecté</h1>
        <p class="intro">
          Un objet connecté, ce n'est pas qu'une carte électronique : c'est un boîtier qui tient dans la
          main, un logiciel qui tourne dessus, une liaison sûre vers un serveur, et une interface pour le
          piloter. Je conçois et réalise cet ensemble — du boîtier imprimé en 3D jusqu'à la page web.
        </p>
        <div class="appels">
          <a href="mailto:contact@printable-3d.fr?subject=Projet%20IoT" class="appel">Parler de ton projet</a>
          <a href="#exemple" class="appel discrete">Voir un exemple réel</a>
        </div>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — projets IoT</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Boîtier</th><td>conçu et imprimé en 3D</td></tr>
              <tr><th>Logiciel</th><td>embarqué sur la carte</td></tr>
              <tr><th>Liaison</th><td>sortante, chiffrée</td></tr>
              <tr><th>Interface</th><td>web, ordinateur et téléphone</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#exemple">Un exemple que tu peux examiner : ce site</a></li>
          <li><a href="#prestations">Ce que je peux prendre en charge</a></li>
          <li><a href="#synergie">Pourquoi impression 3D et IoT vont ensemble</a></li>
          <li><a href="#methode">Comment on avance</a></li>
          <li><a href="#limites">Ce que je ne promets pas</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="exemple">
          <p class="etiquette">§ 01</p>
          <h2>Un exemple que tu peux examiner : ce site</h2>
          <p>
            Le site que tu lis <strong>est</strong> un projet IoT en fonctionnement. L'imprimante qui fabrique
            les pièces est chez moi, derrière une box, sans adresse publique. Pourtant, quand une commande est
            validée, le fichier part tout seul vers elle et l'avancement remonte en direct. Voilà ce qu'il a
            fallu construire :
          </p>

          <figure class="schema quadrille">
            <svg viewBox="0 0 420 220" role="img"
                 aria-label="Un objet relié à un serveur par une liaison chiffrée, piloté depuis un navigateur">
              <!-- trois postes : objet, serveur, pilotage -->
              <g class="boite">
                <path d="M16 112h104v72H16z" />
                <path d="M158 28h104v72H158z" />
                <path d="M300 112h104v72H300z" />
              </g>
              <g class="dessin">
                <path d="M48 136h40v28H48zM58 136v-8M78 136v-8M68 164v10" />
                <path d="M196 52h28v10h-28zM196 68h28v10h-28z" />
                <path d="M332 136h40v30h-40zM332 146h40" />
              </g>
              <text class="libelle" x="68" y="204" text-anchor="middle">objet</text>
              <text class="libelle" x="210" y="118" text-anchor="middle">serveur</text>
              <text class="libelle" x="352" y="204" text-anchor="middle">pilotage</text>
              <!-- liaisons : les mesures montent, les commandes redescendent -->
              <g class="liaisons">
                <path class="montee" d="M120 130H140V74h18" />
                <path class="descente" d="M262 74h18v56h20" />
              </g>
              <!-- cadenas sur la liaison montante -->
              <g class="cadenas" transform="translate(130 84)">
                <path d="M0 6h20v15H0z" />
                <path class="anse" d="M4 6V3.5a6 6 0 0 1 12 0V6" />
              </g>
              <text class="libelle" x="210" y="212" text-anchor="middle">aucun port ouvert chez toi</text>
            </svg>
          </figure>

          <div class="references">
            <article class="reference">
              <span class="index">I-01</span>
              <h3>Un agent local</h3>
              <p>Il tourne à côté de la machine, parle à son micrologiciel et traduit ses états en quelque chose d'exploitable.</p>
            </article>
            <article class="reference">
              <span class="index">I-02</span>
              <h3>Une liaison sortante chiffrée</h3>
              <p>Certificats des deux côtés, connexion initiée depuis la maison : aucun port ouvert sur la box, donc rien à attaquer depuis l'extérieur.</p>
            </article>
            <article class="reference">
              <span class="index">I-03</span>
              <h3>Un serveur qui orchestre</h3>
              <p>Il garde l'état des machines, prépare les fichiers d'impression, encaisse les paiements et envoie les e-mails de suivi.</p>
            </article>
            <article class="reference">
              <span class="index">I-04</span>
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

        <section id="prestations">
          <p class="etiquette">§ 02</p>
          <h2>Ce que je peux prendre en charge</h2>
          <div class="etapes">
            <div class="etape">
              <span class="index">Brique 01</span><b>Le boîtier</b>
              <span>Conçu et imprimé en 3D pour l'électronique qu'il accueille : passages de câbles, fixations, aération, accès aux connecteurs.</span>
            </div>
            <div class="etape">
              <span class="index">Brique 02</span><b>Le logiciel embarqué</b>
              <span>Ce qui tourne sur la carte ou le nano-ordinateur et fait le lien entre les capteurs et le réseau.</span>
            </div>
            <div class="etape">
              <span class="index">Brique 03</span><b>Le serveur et la liaison</b>
              <span>Remontée des mesures, commandes à distance, authentification, hébergement.</span>
            </div>
            <div class="etape">
              <span class="index">Brique 04</span><b>L'interface</b>
              <span>Une page web qui montre l'état en direct et permet d'agir, sur ordinateur comme sur téléphone.</span>
            </div>
          </div>
        </section>

        <section id="synergie">
          <p class="etiquette">§ 03</p>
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
            <RouterLink to="/">Voir le service d'impression</RouterLink>.
          </p>
        </section>

        <section id="methode">
          <p class="etiquette">§ 04</p>
          <h2>Comment on avance</h2>
          <div class="etapes">
            <div class="etape">
              <span class="index">Étape 01</span><b>On discute du besoin</b>
              <span>Ce que l'objet doit mesurer ou commander, où il sera posé, qui s'en servira.</span>
            </div>
            <div class="etape">
              <span class="index">Étape 02</span><b>Je propose une approche</b>
              <span>Et ce qu'elle demande, en matériel comme en temps, avant que tu t'engages.</span>
            </div>
            <div class="etape">
              <span class="index">Étape 03</span><b>On construit par étapes</b>
              <span>En commençant par la plus incertaine : mieux vaut découvrir tôt qu'un capteur ne tient pas ses promesses.</span>
            </div>
            <div class="etape">
              <span class="index">Étape 04</span><b>Tu gardes tout</b>
              <span>Le code, les fichiers 3D, les accès. Rien ne reste captif.</span>
            </div>
          </div>
        </section>

        <section id="limites">
          <p class="etiquette">§ 05</p>
          <h2>Ce que je ne promets pas</h2>
          <p>
            Je ne fabrique pas de cartes électroniques en série, je ne certifie pas un produit pour une mise
            sur le marché, et je ne prends pas d'astreinte sur un système critique. Pour un prototype, un
            projet étudiant, un objet d'atelier ou un petit parc à surveiller, c'est en revanche exactement le
            terrain — et je préfère le dire avant qu'après.
          </p>
        </section>
      </div>
    </section>

    <PagesLiees page="/projets-iot" />

    <section class="bande final">
      <h2>Raconte-moi ton idée</h2>
      <p>Même floue. Deux phrases sur ce que l'objet devrait faire suffisent pour savoir si c'est faisable et par où commencer.</p>
      <div class="appels">
        <a href="mailto:contact@printable-3d.fr?subject=Projet%20IoT" class="appel">Écrire à contact@printable-3d.fr</a>
        <RouterLink to="/atelier" class="appel discrete">Juste une pièce à imprimer ?</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.schema { margin: 8px 0; padding: 20px; border: 1px solid var(--filet); }
.schema svg { width: 100%; max-width: 520px; height: auto; display: block; }
.schema .boite { fill: none; stroke: var(--filet); stroke-width: 1; }
.schema .dessin { fill: none; stroke: var(--encre); stroke-width: 2; stroke-linecap: square; }
.schema .libelle { fill: var(--discret); font-family: var(--mono); font-size: 11px; }
.schema .liaisons path { fill: none; stroke: var(--accent); stroke-width: 1.5; stroke-dasharray: 5 4; }
.schema .cadenas path { fill: var(--accent); }
.schema .cadenas .anse { fill: none; stroke: var(--accent); stroke-width: 2; }

/* Les tirets défilent le long des liaisons : les mesures montent vers le serveur, les commandes
   redescendent vers l'objet. C'est le schéma qui raconte, pas une décoration. */
.liaisons path { animation: flux 1.8s linear infinite; }
.descente { animation-direction: reverse; }
.cadenas { animation: respire 3s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }

@keyframes flux { to { stroke-dashoffset: -18; } }
@keyframes respire { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }

@media (prefers-reduced-motion: reduce) {
  .liaisons path, .cadenas { animation: none; }
}
</style>
