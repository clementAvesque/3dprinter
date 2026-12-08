<script setup>
// Accueil du site (route « / »). C'est la page que tous les liens désignent, donc celle qui doit se
// lire : l'atelier, lui, est une application, et un moteur de recherche n'y trouve rien. Elle est
// préfigurée au build (scripts/prefigurer.js), donc servie déjà écrite, sans attendre le JavaScript.
// Tout ce qui est écrit ici décrit le service réel (prix dans serveur/src/config.js, profil dans
// serveur/orca/kobra3, délais dans les CGV) : si l'un de ces réglages change, cette page change avec lui.
//
// Les illustrations sont des SVG écrits à la main : elles suivent le thème clair/sombre (currentColor et
// variables CSS), pèsent quelques centaines d'octets, et ne font pas passer des images de banque pour des
// pièces réellement imprimées ici. Les photos des vraies pièces viendront les remplacer.
//
// Les questions fréquentes viennent de contenu/questions.js : la page et les données structurées
// FAQPage lues par les moteurs doivent dire mot pour mot la même chose (donnees-structurees.js).
import { QUESTIONS } from '../contenu/questions.js';
import Photo from '../components/Photo.vue';
</script>

<template>
  <main class="page-contenu">
    <!-- ----------------------------------------------------------------- accroche -->
    <section class="accroche">
      <div>
        <h1>Impression 3D à la demande : tes fichiers imprimés et livrés</h1>
        <p class="intro">
          Dépose tes fichiers STL, vois le prix en quelques secondes, reçois tes pièces chez toi. Pas de
          devis à attendre, pas d'échange d'e-mails : le plateau se prépare tout seul et le prix se calcule
          sur le poids réel de matière.
        </p>
        <div class="appels">
          <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
          <a href="#prix" class="appel discrete">Voir les prix</a>
        </div>
      </div>
      <!-- La photo d'une pièce réellement sortie de la machine prendra la place du dessin : c'est la
           première image de la page la plus importante du site, donc celle qui compte le plus. Tant
           qu'elle n'existe pas, le dessin reste. -->
      <Photo nom="plateau" prioritaire tailles="(max-width: 720px) 100vw, 420px">
        <!-- une pièce qui se construit couche après couche sous la buse -->
        <svg viewBox="0 0 400 300" role="img" aria-label="Une pièce imprimée couche après couche sur le plateau">
          <defs>
            <linearGradient id="i3d-fil" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--accent)" stop-opacity=".95" />
              <stop offset="1" stop-color="var(--accent)" stop-opacity=".45" />
            </linearGradient>
          </defs>
          <!-- plateau -->
          <ellipse cx="200" cy="252" rx="150" ry="26" fill="var(--plateau)" opacity=".45" />
          <rect x="52" y="238" width="296" height="16" rx="6" fill="var(--plateau)" />
          <!-- couches empilées -->
          <g class="couches" fill="url(#i3d-fil)">
            <rect x="120" y="222" width="160" height="14" rx="4" />
            <rect x="126" y="206" width="148" height="14" rx="4" />
            <rect x="132" y="190" width="136" height="14" rx="4" />
            <rect x="140" y="174" width="120" height="14" rx="4" />
            <rect x="150" y="158" width="100" height="14" rx="4" />
            <rect x="162" y="142" width="76" height="14" rx="4" />
            <rect x="176" y="126" width="48" height="14" rx="4" />
          </g>
          <!-- buse et filament : balayage de gauche à droite -->
          <g class="buse">
            <path d="M186 60 h28 v28 l-14 18 -14 -18 z" fill="var(--bord-fort)" />
            <rect x="178" y="42" width="44" height="20" rx="5" fill="var(--texte)" opacity=".75" />
            <path d="M200 106 v14" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" />
          </g>
          <!-- repères de mesure -->
          <g stroke="var(--discret)" stroke-width="1.5" opacity=".6">
            <path d="M360 126 v110" />
            <path d="M354 126 h12 M354 236 h12" />
          </g>
          <text x="368" y="186" fill="var(--discret)" font-size="13" font-family="system-ui">0,2 mm</text>
        </svg>
      </Photo>
    </section>

    <!-- ----------------------------------------------------------------- chiffres -->
    <section class="chiffres">
      <div class="chiffre"><b>0,20 €</b><span>par gramme de PLA</span></div>
      <div class="chiffre"><b>0,2 mm</b><span>hauteur de couche</span></div>
      <div class="chiffre"><b>± 0,2 mm</b><span>tolérance jusqu'à 30 mm</span></div>
      <div class="chiffre"><b>2 semaines</b><span>délai d'expédition visé</span></div>
    </section>

    <!-- ----------------------------------------------------------------- étapes -->
    <section>
      <h2>Comment ça se passe</h2>
      <div class="etapes">
        <div class="etape"><b>Tu déposes tes STL</b><span>Autant de fichiers que tu veux. Tu les vois se ranger sur le plateau en 3D, et tu ajustes la taille et les quantités.</span></div>
        <div class="etape"><b>Le prix s'affiche</b><span>Le serveur prépare réellement l'impression : le poids, la durée et le prix sont exacts, pas estimés.</span></div>
        <div class="etape"><b>Tu paies en ligne</b><span>Par carte. Je vérifie ensuite que la pièce est imprimable — sinon tu es remboursé intégralement.</span></div>
        <div class="etape"><b>J'imprime et j'expédie</b><span>Avec un e-mail à chaque étape, jusqu'au numéro de suivi du colis.</span></div>
      </div>
      <p class="suite">
        <RouterLink to="/impression-3d-en-ligne">Les quatre étapes en détail, les délais réels, et ce qu'il faut vérifier sur un service d'impression 3D en ligne</RouterLink>
      </p>
    </section>

    <!-- ----------------------------------------------------------------- exemples -->
    <section>
      <h2>Ce que les gens font imprimer</h2>
      <p>
        Le point commun de ces pièces : elles n'existent pas dans le commerce, ou plus. C'est là que
        l'impression à l'unité devient intéressante.
      </p>
      <div class="blocs">
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5z" stroke-linejoin="round" /><path d="M3 8.5 12 13l9-4.5M12 13v7" />
          </svg>
          <h3><RouterLink to="/boitier-sur-mesure-3d">Boîtiers sur mesure</RouterLink></h3>
          <p>Pour une carte électronique, un capteur, une alimentation : aux bonnes cotes, avec les passages de câbles au bon endroit.</p>
        </article>
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke-linecap="round" />
          </svg>
          <h3><RouterLink to="/pieces-de-rechange-3d">Pièces de rechange</RouterLink></h3>
          <p>La poignée cassée, l'engrenage introuvable, le clips du lave-vaisselle que le fabricant ne vend plus.</p>
        </article>
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <path d="M9 18h6M10 21h4" stroke-linecap="round" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1.2.9 1.9V16h5.2v-.2c0-.7.3-1.4.9-1.9A6 6 0 0 0 12 3z" />
          </svg>
          <h3>Prototypes</h3>
          <p>Vérifier qu'une idée tient dans la main avant d'aller plus loin. Une version par semaine, pas par trimestre.</p>
        </article>
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round" /><circle cx="8" cy="7" r="1.6" fill="currentColor" stroke="none" /><circle cx="15" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="10" cy="17" r="1.6" fill="currentColor" stroke="none" />
          </svg>
          <h3>Supports et fixations</h3>
          <p>Support de caméra, cale d'étagère, adaptateur entre deux pièces qui n'étaient pas faites pour s'emboîter.</p>
        </article>
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M3.5 10h17M9 10v9" />
          </svg>
          <h3>Maquettes</h3>
          <p>Architecture, décors, pièces de jeu : des volumes qu'on pose sur une table pour en discuter.</p>
        </article>
        <article class="bloc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <rect x="2.5" y="8" width="19" height="8" rx="1.8" /><path d="M7 8v3M11 8v4M15 8v3M19 8v4" stroke-linecap="round" />
          </svg>
          <h3>Gabarits d'atelier</h3>
          <p>Un gabarit de perçage, une butée, un rangement d'outils taillé pour les tiens.</p>
        </article>
      </div>
      <p>
        Ces exemples ne sont pas théoriques :
        <RouterLink to="/galerie">la galerie</RouterLink> montre les pièces réellement sorties de cette
        imprimante, publiées par les clients qui les ont commandées, avec leur poids, leur durée et leur
        prix exacts.
      </p>
    </section>

    <!-- ----------------------------------------------------------------- matière -->
    <section>
      <h2>La matière : du PLA, et pourquoi</h2>
      <p>
        Les pièces sont imprimées en <strong>PLA</strong>, par dépôt de filament fondu, sur une Anycubic
        Kobra 3 V2 : buse de 0,4 mm, couches de 0,2 mm, et un volume maximal de
        <strong>250 × 250 × 260 mm</strong> en une seule pièce.
      </p>
      <p>
        Le PLA est rigide, précis, stable dans le temps et d'origine végétale. Il convient à la très grande
        majorité des usages. Ses deux limites, qu'il vaut mieux connaître avant de commander : il se ramollit
        au-delà d'une cinquantaine de degrés — donc pas de pièce laissée en plein soleil dans une voiture —
        et il supporte mal les efforts répétés, comme une charnière manipulée tous les jours. Si ton usage
        tombe dans ces cas-là, écris-moi avant.
      </p>
      <p class="suite">
        <RouterLink to="/pla-impression-3d">Températures, résistance, étanchéité : tout ce que supporte le PLA</RouterLink>
      </p>
    </section>

    <!-- ----------------------------------------------------------------- précision -->
    <section>
      <h2>Quelle précision attendre</h2>
      <p>
        Le profil vise les tolérances générales de la norme <strong>ISO 2768-m</strong>, la référence
        habituelle en mécanique pour les cotes sans indication particulière.
      </p>
      <table>
        <thead><tr><th>Dimension</th><th>Écart admis</th></tr></thead>
        <tbody>
          <tr><td>jusqu'à 6 mm</td><td>± 0,1 mm</td></tr>
          <tr><td>de 6 à 30 mm</td><td>± 0,2 mm</td></tr>
          <tr><td>de 30 à 120 mm</td><td>± 0,3 mm</td></tr>
        </tbody>
      </table>
      <p>
        Concrètement : un perçage prévu pour une vis M3 reçoit une vis M3. Mais le procédé laisse toujours
        ses traces — couches visibles sur les surfaces courbes, légères marques aux points de contact des
        supports, et un fini différent entre la face posée sur le plateau et les autres. C'est inhérent à la
        technique, pas un défaut.
      </p>
      <p class="suite">
        <RouterLink to="/precision-impression-3d">Les réglages de la machine, et comment dessiner pour que ça entre du premier coup</RouterLink>
      </p>
    </section>

    <!-- ----------------------------------------------------------------- prix -->
    <section id="prix">
      <h2>Combien ça coûte</h2>
      <p>
        <strong>0,20 € par gramme</strong> de PLA, calculé sur le poids réel de la pièce une fois préparée —
        pas sur son volume théorique ni sur une estimation. Le remplissage que tu choisis change donc
        directement le prix. Une pièce de dix grammes revient à deux euros de matière.
      </p>
      <table>
        <thead><tr><th>Poids du colis</th><th>Livraison</th></tr></thead>
        <tbody>
          <tr><td>jusqu'à 250 g</td><td>5,00 €</td></tr>
          <tr><td>251 à 500 g</td><td>6,50 €</td></tr>
          <tr><td>501 g à 1 kg</td><td>8,00 €</td></tr>
          <tr><td>1 à 2 kg</td><td>10,00 €</td></tr>
        </tbody>
      </table>
      <p>Plusieurs devis commandés ensemble partent dans un seul colis : la livraison n'est comptée qu'une fois.</p>
      <p class="suite">
        <RouterLink to="/prix-impression-3d">Ce qui est compté dans le poids, et quatre exemples chiffrés</RouterLink>
      </p>
    </section>

    <!-- ----------------------------------------------------------------- délais -->
    <section>
      <h2>En combien de temps</h2>
      <p>
        Je vérifie chaque commande <strong>sous 10 jours</strong> ; passé ce délai sans validation de ma
        part, tu es remboursé automatiquement et intégralement. L'expédition vise <strong>deux
        semaines</strong>, avec deux mois comme limite absolue — au-delà, si la pièce n'est pas imprimée, le
        remboursement est là aussi automatique.
      </p>
      <p>
        Ces délais ne sont pas des promesses commerciales : ils sont appliqués par le serveur, sans que
        j'aie à intervenir. C'est écrit dans les
        <RouterLink to="/cgv">conditions générales de vente</RouterLink>.
      </p>
    </section>

    <!-- ----------------------------------------------------------------- questions -->
    <section>
      <h2>Questions fréquentes</h2>
      <details v-for="(question, i) in QUESTIONS" :key="i" class="question">
        <summary>{{ question.q }}</summary>
        <p>{{ question.r }}</p>
      </details>
    </section>

    <!-- ----------------------------------------------------------------- appel -->
    <section class="bande">
      <h2>Ton fichier est prêt ?</h2>
      <p>Dépose-le dans l'atelier : tu auras le poids, la durée et le prix avant de créer le moindre compte.</p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir des pièces déjà imprimées</RouterLink>
        <RouterLink to="/projets-iot" class="appel discrete">Projet avec de l'électronique ?</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* « La suite est là » : un lien de fin de section vers la page qui traite le sujet en entier. Volontairement
   discret — la section se lit seule, le lien n'est pas un appel à l'action de plus. */
.suite a { color: var(--accent); font-size: 14px; }
.bloc h3 a { color: inherit; }

/* La pièce se construit couche par couche pendant que la buse balaie : c'est le geste même de
   l'impression. Boucle de 7 s, assez lente pour ne pas distraire de la lecture. */
.buse { animation: buse-balaye 3.5s ease-in-out infinite; }
.couches rect { opacity: 0; animation: couche-posee 7s linear infinite; }
.couches rect:nth-child(1) { animation-delay: 0s; }
.couches rect:nth-child(2) { animation-delay: .45s; }
.couches rect:nth-child(3) { animation-delay: .9s; }
.couches rect:nth-child(4) { animation-delay: 1.35s; }
.couches rect:nth-child(5) { animation-delay: 1.8s; }
.couches rect:nth-child(6) { animation-delay: 2.25s; }
.couches rect:nth-child(7) { animation-delay: 2.7s; }

@keyframes buse-balaye {
  0%, 100% { transform: translateX(-46px); }
  50% { transform: translateX(46px); }
}
@keyframes couche-posee {
  0% { opacity: 0; transform: translateY(5px); }
  5% { opacity: 1; transform: translateY(0); }
  88% { opacity: 1; transform: translateY(0); }
  97%, 100% { opacity: 0; transform: translateY(0); }
}

/* réglage système « réduire les animations » : on respecte, la page doit rester lisible sans mouvement */
@media (prefers-reduced-motion: reduce) {
  .buse { animation: none; }
  .couches rect { opacity: 1; animation: none; }
}
</style>
