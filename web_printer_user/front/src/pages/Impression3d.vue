<script setup>
// Accueil du site (route « / »). C'est la page que tous les liens désignent, donc celle qui doit se
// lire : l'atelier, lui, est une application, et un moteur de recherche n'y trouve rien. Elle est
// préfigurée au build (scripts/prefigurer.js), donc servie déjà écrite, sans attendre le JavaScript.
// Tout ce qui est écrit ici décrit le service réel (prix dans serveur/src/config.js, profil dans
// serveur/orca/kobra3, délais dans les CGV) : si l'un de ces réglages change, cette page change avec lui.
//
// Mise en page : fiche technique d'atelier (voir src/style.css). Sections numérotées « § 01 — PROCÉDÉ »,
// filets d'encre, pas de cartes. Le texte est celui d'avant, à deux corrections près : le délai visé est
// passé à une semaine, et le parcours de commande dit maintenant dépôt sans compte, puis connexion pour
// la découpe et le devis.
//
// Les questions fréquentes viennent de contenu/questions.js : la page et les données structurées
// FAQPage lues par les moteurs doivent dire mot pour mot la même chose (donnees-structurees.js).
import { QUESTIONS } from '../contenu/questions.js';
import HeroImpression from '../components/HeroImpression.vue';
import AppelAtelier from '../components/AppelAtelier.vue';
</script>

<template>
  <main class="page-contenu">
    <!-- ----------------------------------------------------------------- accroche -->
    <section class="accroche">
      <div class="texte">
        <p class="etiquette">Impression 3D FDM · PLA · pièce unique et petite série</p>
        <h1>Impression 3D à la demande : tes fichiers imprimés et livrés</h1>
        <p class="intro">
          Un service d'impression 3D en ligne, installé en
          <RouterLink to="/impression-3d-haute-savoie">Haute-Savoie</RouterLink>, sans minimum de commande : dépose tes fichiers STL, vois le
          prix en quelques secondes, reçois tes pièces chez toi, partout en France. Pas de devis à attendre, pas d'échange d'e-mails : le plateau se prépare tout seul et le prix se calcule
          sur le poids réel de matière.
        </p>
        <div class="appels">
          <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
          <a href="#prix" class="appel discrete">Voir les prix</a>
        </div>
      </div>
      <div class="panneau quadrille">
        <p class="etiquette">Plateau 250 × 250 × 260 mm</p>
        <HeroImpression />
      </div>
    </section>

    <!-- ----------------------------------------------------------------- chiffres -->
    <section class="chiffres">
      <div class="chiffre"><span class="index">01 / Prix</span><b>0,20 €</b><span>par gramme de PLA</span></div>
      <div class="chiffre"><span class="index">02 / Couche</span><b>0,2 mm</b><span>hauteur de couche</span></div>
      <div class="chiffre"><span class="index">03 / Tolérance</span><b>± 0,2 mm</b><span>tolérance jusqu'à 30 mm</span></div>
      <div class="chiffre"><span class="index">04 / Délai</span><b>1 semaine</b><span>délai d'expédition visé</span></div>
    </section>

    <!-- ----------------------------------------------------------------- étapes -->
    <section>
      <div class="section-tete">
        <h2>Comment ça se passe</h2>
        <p class="etiquette">§ 01 — Procédé</p>
      </div>
      <div class="etapes">
        <div class="etape">
          <span class="index">Étape 01</span>
          <b>Tu déposes tes STL</b>
          <span>Autant de fichiers que tu veux, sans compte. Tu les vois se ranger sur le plateau en 3D, et tu ajustes la taille et les quantités.</span>
        </div>
        <div class="etape">
          <span class="index">Étape 02</span>
          <b>Le prix s'affiche</b>
          <span>Tu te connectes pour lancer la découpe. Le serveur prépare réellement l'impression : le poids, la durée et le prix sont exacts, pas estimés.</span>
        </div>
        <div class="etape">
          <span class="index">Étape 03</span>
          <b>Tu paies en ligne</b>
          <span>Par carte. Je vérifie ensuite que la pièce est imprimable — sinon tu es remboursé intégralement.</span>
        </div>
        <div class="etape">
          <span class="index">Étape 04</span>
          <b>J'imprime et j'expédie</b>
          <span>Avec un e-mail à chaque étape, jusqu'au numéro de suivi du colis.</span>
        </div>
      </div>
      <p class="suite">
        <RouterLink to="/impression-3d-en-ligne">Les quatre étapes en détail, les délais réels, et ce qu'il faut vérifier sur un service d'impression 3D en ligne</RouterLink>
      </p>
    </section>

    <!-- ----------------------------------------------------------------- exemples -->
    <section class="deux">
      <div>
        <p class="etiquette">§ 02 — Usages</p>
        <h2>Ce que les gens font imprimer</h2>
        <p>
          Le point commun de ces pièces : elles n'existent pas dans le commerce, ou plus. C'est là que
          l'impression à l'unité devient intéressante.
        </p>
        <p>
          Ces exemples ne sont pas théoriques : <RouterLink to="/galerie">la galerie</RouterLink> montre les
          pièces réellement sorties de cette imprimante, publiées par les clients qui les ont commandées,
          avec leur poids, leur durée et leur prix exacts.
        </p>
      </div>
      <div class="references">
        <article class="reference">
          <span class="index">P-01</span>
          <h3><RouterLink to="/boitier-sur-mesure-3d">Boîtiers sur mesure</RouterLink></h3>
          <p>Pour une carte électronique, un capteur, une alimentation : aux bonnes cotes, avec les passages de câbles au bon endroit.</p>
        </article>
        <article class="reference">
          <span class="index">P-02</span>
          <h3><RouterLink to="/pieces-de-rechange-3d">Pièces de rechange</RouterLink></h3>
          <p>La poignée cassée, l'engrenage introuvable, le clips en plastique que le fabricant ne vend plus.</p>
        </article>
        <article class="reference">
          <span class="index">P-03</span>
          <h3><RouterLink to="/prototype-petite-serie-3d">Prototypes et petites séries</RouterLink></h3>
          <p>Vérifier qu'une idée tient dans la main avant d'aller plus loin. Puis en refaire dix, ou cinquante, au même prix au gramme.</p>
        </article>
        <article class="reference">
          <span class="index">P-04</span>
          <h3>Supports et accessoires</h3>
          <p>Support de manette ou de caméra, déflecteur, cache-pot, cale d'étagère, adaptateur entre deux pièces.</p>
        </article>
        <article class="reference">
          <span class="index">P-05</span>
          <h3><RouterLink to="/figurine-maquette-a-peindre-3d">Maquettes et figurines à peindre</RouterLink></h3>
          <p>Maquette, décor, figurine, pièces de jeu : en blanc ou en noir, à garder bruts ou à peindre toi-même.</p>
        </article>
        <article class="reference">
          <span class="index">P-06</span>
          <h3>Gabarits d'atelier</h3>
          <p>Un gabarit de perçage, une butée, un rangement d'outils taillé pour les tiens.</p>
        </article>
      </div>
    </section>

    <!-- ----------------------------------------------------------------- matière -->
    <section class="deux">
      <div>
        <p class="etiquette">§ 03 — Matière</p>
        <h2>La matière : du PLA, et pourquoi</h2>
        <p>
          Les pièces sont imprimées en <strong>PLA</strong>, par dépôt de filament fondu : buse de
          0,4 mm, couches de 0,2 mm, et un volume maximal de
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
      </div>
      <div class="fiche quadrille">
        <table>
          <caption class="etiquette">Fiche machine</caption>
          <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
          <tbody>
            <tr><th>Procédé</th><td>Dépôt de filament fondu</td></tr>
            <tr><th>Matière</th><td>PLA</td></tr>
            <tr><th>Buse</th><td>0,4 mm</td></tr>
            <tr><th>Hauteur de couche</th><td>0,2 mm</td></tr>
            <tr><th>Volume max.</th><td>250 × 250 × 260 mm</td></tr>
            <tr><th>Ramollissement</th><td>≈ 50 °C</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- ----------------------------------------------------------------- précision -->
    <section class="deux">
      <div>
        <p class="etiquette">§ 04 — Précision</p>
        <h2>Quelle précision attendre</h2>
        <p>
          Le profil vise les tolérances générales de la norme <strong>ISO 2768-m</strong>, la référence
          habituelle en mécanique pour les cotes sans indication particulière.
        </p>
        <table class="tableau">
          <thead><tr><th>Dimension</th><th>Écart admis</th></tr></thead>
          <tbody>
            <tr><td>jusqu'à 6 mm</td><td>± 0,1 mm</td></tr>
            <tr><td>de 6 à 30 mm</td><td>± 0,2 mm</td></tr>
            <tr><td>de 30 à 120 mm</td><td>± 0,3 mm</td></tr>
          </tbody>
        </table>
      </div>
      <div>
        <figure class="croquis">
          <svg viewBox="0 0 320 120" role="img" aria-label="Un perçage coté Ø M3 ± 0,1 dans une pièce">
            <path class="trait" d="M40 32h210v56H40z" />
            <circle class="trait" cx="145" cy="60" r="11" />
            <path class="axe" d="M145 42v36M127 60h36" />
            <path class="cote" d="M145 24v-10M145 14h60" />
            <text class="libelle" x="150" y="11">Ø M3 ± 0,1</text>
          </svg>
          <figcaption class="etiquette">ISO 2768-m</figcaption>
        </figure>
        <p>
          Concrètement : un perçage prévu pour une vis M3 reçoit une vis M3. Mais le procédé laisse toujours
          ses traces — couches visibles sur les surfaces courbes, légères marques aux points de contact des
          supports, et un fini différent entre la face posée sur le plateau et les autres. C'est inhérent à la
          technique, pas un défaut.
        </p>
        <p class="suite">
          <RouterLink to="/precision-impression-3d">Les réglages de la machine, et comment dessiner pour que ça entre du premier coup</RouterLink>
        </p>
      </div>
    </section>

    <!-- ----------------------------------------------------------------- prix -->
    <section id="prix" class="bande">
      <div class="deux">
        <div>
          <p class="etiquette">§ 05 — Prix</p>
          <h2>Combien coûte une impression 3D</h2>
          <p class="prix-geant">0,20 €<span class="unite"> / gramme de PLA</span></p>
          <p>
            0,20 € par gramme de PLA, calculé sur le poids réel de la pièce une fois préparée — pas sur son
            volume théorique ni sur une estimation. Le remplissage que tu choisis change donc directement le
            prix. Une pièce de dix grammes revient à deux euros de matière.
          </p>
          <p class="suite">
            <RouterLink to="/prix-impression-3d">Ce qui est compté dans le poids, et quatre exemples chiffrés</RouterLink>
          </p>
        </div>
        <div>
          <table class="tableau">
            <caption class="etiquette">Livraison</caption>
            <thead><tr><th>Poids du colis</th><th>Livraison</th></tr></thead>
            <tbody>
              <tr><td>jusqu'à 250 g</td><td>5,00 €</td></tr>
              <tr><td>251 à 500 g</td><td>6,50 €</td></tr>
              <tr><td>501 g à 1 kg</td><td>8,00 €</td></tr>
              <tr><td>1 à 2 kg</td><td>10,00 €</td></tr>
            </tbody>
          </table>
          <p>Plusieurs devis commandés ensemble partent dans un seul colis : la livraison n'est comptée qu'une fois.</p>
        </div>
      </div>
    </section>

    <AppelAtelier titre="Le prix de ta pièce, pas celui d'un exemple"
                  texte="Dépose ton fichier sans compte et vois-le se placer sur le plateau. La découpe te donne le reste." />

    <!-- ----------------------------------------------------------------- délais -->
    <section>
      <div class="section-tete">
        <h2>En combien de temps</h2>
        <p class="etiquette">§ 06 — Délais</p>
      </div>
      <ol class="jalons">
        <li><span class="index">J0</span><b>Commande payée</b></li>
        <li><span class="index">&lt; 1 semaine</span><b>Expédition visée</b></li>
        <li><span class="index">J+10 max.</span><b>Vérification, sinon remboursement automatique</b></li>
        <li><span class="index">2 mois</span><b>Limite absolue, puis remboursement automatique</b></li>
      </ol>
      <div class="deux">
        <p>
          Je vérifie chaque commande <strong>sous 10 jours</strong> ; passé ce délai sans validation de ma
          part, tu es remboursé automatiquement et intégralement. L'expédition vise <strong>une
          semaine</strong>, avec deux mois comme limite absolue — au-delà, si la pièce n'est pas imprimée, le
          remboursement est là aussi automatique.
        </p>
        <p>
          Ces délais ne sont pas des promesses commerciales : ils sont appliqués par le serveur, sans que
          j'aie à intervenir. C'est écrit dans les
          <RouterLink to="/cgv">conditions générales de vente</RouterLink>.
        </p>
      </div>
    </section>

    <!-- ----------------------------------------------------------------- questions -->
    <section>
      <div class="section-tete">
        <h2>Questions fréquentes</h2>
        <p class="etiquette">§ 07 — FAQ</p>
      </div>
      <div>
        <details v-for="(question, i) in QUESTIONS" :key="i" class="question">
          <summary>{{ question.q }}</summary>
          <p>{{ question.r }}</p>
        </details>
      </div>
    </section>

    <!-- ----------------------------------------------------------------- appel -->
    <section class="bande final">
      <h2>Ton fichier est prêt ?</h2>
      <p>
        Dépose-le dans l'atelier et place-le sur le plateau, sans compte. Connecte-toi pour lancer la
        découpe : ton devis donne le poids, la durée et le prix exacts.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir des pièces déjà imprimées</RouterLink>
      </div>
      <p class="suite">
        <RouterLink to="/projets-iot">Projet avec de l'électronique ? → Projets IoT</RouterLink>
      </p>
    </section>
  </main>
</template>

<style scoped>
/* « La suite est là » : un lien de fin de section vers la page qui traite le sujet en entier. Volontairement
   discret — la section se lit seule, le lien n'est pas un appel à l'action de plus. */
.suite { margin-top: 20px; }
.suite a { font-family: var(--mono); font-size: 12px; }
.reference h3 a { color: inherit; text-decoration: none; }
.reference h3 a:hover { text-decoration: underline; text-underline-offset: 3px; }

/* le prix, seul endroit où l'orange fait du texte : il est posé sur l'encre */
.prix-geant { margin: 24px 0; display: flex; align-items: baseline; gap: 14px; flex-wrap: wrap; max-width: none; }
.prix-geant .unite {
  font-family: var(--mono); font-size: 14px; font-weight: 400; letter-spacing: 0; line-height: 1.4;
  white-space: nowrap; color: color-mix(in srgb, var(--sur-bandeau) 70%, transparent);
}

/* croquis coté : le même trait que les repères du hero */
.croquis { margin: 0 0 24px; display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
.croquis svg { width: 100%; max-width: 320px; height: auto; }
.croquis .trait { fill: none; stroke: var(--encre); stroke-width: 1.2; }
.croquis .axe { stroke: var(--accent); stroke-width: 1; }
.croquis .cote { stroke: var(--discret); stroke-width: 1; fill: none; }
.croquis .libelle { fill: var(--discret); font-family: var(--mono); font-size: 10px; }

/* les quatre jalons du délai, sur une règle graduée */
.jalons {
  list-style: none; margin: 8px 0 0; padding: 0;
  display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  border-top: 1px solid var(--encre);
}
.jalons li { position: relative; padding: 24px 24px 0 0; }
.jalons li + li { padding-left: 20px; border-left: 1px solid var(--filet); }
.jalons li::before { content: ''; position: absolute; left: 0; top: -1px; width: 10px; height: 3px; background: var(--accent); }
.jalons li + li::before { left: 20px; }
.jalons .index { display: block; margin-bottom: 8px; font-family: var(--mono); font-size: 11px;
  letter-spacing: 0.08em; color: var(--discret); }
.jalons b { font-size: 15px; font-weight: 500; color: var(--texte); }

@media (max-width: 900px) {
  .jalons li + li { padding-left: 0; border-left: 0; border-top: 1px solid var(--filet); }
  .jalons li + li::before { left: 0; }
}
</style>
