<script setup>
// « Le PLA résiste à quelle température » — la question qui décide si la pièce va tenir ou se déformer
// dans un mois. L'accueil en dit deux phrases ; cette page donne les chiffres et les cas limites.
//
// Les valeurs machine viennent du profil réel (serveur/orca/kobra3/filament.json : PLA, densité 1,24,
// buse 210 °C, plateau 60 °C, buse en laiton dans machine.json). Le refus du contact alimentaire et son
// argumentaire sont ceux des CGV, article 8 — les deux textes doivent dire la même chose.
//
// L'emplacement de photo reste vide tant qu'il n'y a pas de photo (components/Photo.vue).
import Photo from '../components/Photo.vue';
import AppelAtelier from '../components/AppelAtelier.vue';
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Le PLA</span></p>
        <h1>Le PLA en impression 3D : températures, résistance et limites</h1>
        <p class="intro">
          Toutes les pièces sont imprimées en <strong>PLA</strong>, et une seule matière veut dire une
          chose simple : il faut savoir ce qu'elle sait faire. Le PLA est rigide, précis, stable dans le
          temps et d'origine végétale. Il convient à la très grande majorité des usages. Il a deux limites
          nettes — la chaleur et les efforts répétés — et elles valent la peine d'être connues avant de
          commander, pas après.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — PLA</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Ramollissement</th><td>55 à 60 °C</td></tr>
              <tr><th>Densité</th><td>1,24 g/cm³</td></tr>
              <tr><th>Température de buse</th><td>210 °C</td></tr>
              <tr><th>Température de plateau</th><td>60 °C</td></tr>
              <tr><th>Contact alimentaire</th><td>refusé</td></tr>
              <tr><th>Étanchéité</th><td>non</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#chaleur">À quelle température le PLA lâche</a></li>
          <li><a href="#cassant">Rigide, mais cassant</a></li>
          <li><a href="#forces">Ce que le PLA fait très bien</a></li>
          <li><a href="#alimentaire">Pas de contact alimentaire, et ce n'est pas négociable</a></li>
          <li><a href="#eau">Soleil, eau, étanchéité</a></li>
          <li><a href="#petg">PLA ou PETG ?</a></li>
          <li><a href="#biodegradable">« Biodégradable », vraiment ?</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="chaleur">
          <p class="etiquette">§ 01</p>
          <h2>À quelle température le PLA lâche</h2>
          <p>
            Vers <strong>55 à 60 °C</strong>, le PLA passe d'un état rigide à un état souple. Il ne fond pas —
            il se met à fluer : la pièce garde sa forme tant que rien ne la contraint, et s'affaisse
            lentement sous son propre poids ou sous une vis serrée. C'est irréversible.
          </p>
          <p>Donc, concrètement, le PLA n'est pas la matière pour :</p>
          <ul class="tirets">
            <li><p><strong>un tableau de bord de voiture en plein soleil</strong> — l'habitacle dépasse
              couramment 60 °C en été, et c'est le cas d'échec le plus fréquent ;</p></li>
            <li><p><strong>le lave-vaisselle</strong>, dont les cycles montent à 60-70 °C ;</p></li>
            <li><p><strong>l'eau bouillante, le four, la vapeur</strong> ;</p></li>
            <li><p>le contact direct avec un radiateur, un bloc d'alimentation chaud, un moteur, une ampoule
              halogène.</p></li>
          </ul>
          <p>
            À l'inverse, le froid ne lui pose aucun problème : une pièce en PLA passe l'hiver dehors sans
            broncher.
          </p>
        </section>

        <section id="cassant">
          <p class="etiquette">§ 02</p>
          <h2>Rigide, mais cassant</h2>
          <p>
            Le PLA est plus rigide que la plupart des plastiques d'impression — c'est ce qui le rend précis.
            La contrepartie est qu'il <strong>rompt net au lieu de plier</strong>. Une pièce qu'on force
            casse d'un coup, sans prévenir, souvent entre deux couches.
          </p>
          <p>
            Et surtout, il tient mal la <strong>fatigue</strong> : un élément qu'on plie et replie des
            dizaines de fois par jour — une charnière vivante, un clip de fermeture, une languette de
            batterie — finit par se rompre même sans effort important. Si ta pièce travaille en flexion tous
            les jours, le PLA n'est pas le bon choix, et il vaut mieux me le dire avant.
          </p>
        </section>

        <section id="forces">
          <p class="etiquette">§ 03</p>
          <h2>Ce que le PLA fait très bien</h2>
          <div class="references">
            <article class="reference">
              <span class="index">M-01</span>
              <h3>Il ne se déforme pas en refroidissant</h3>
              <p>Contrairement à d'autres plastiques, il ne tire pas sur les angles : les grandes pièces
                plates restent plates, et les cotes sont tenables.</p>
            </article>
            <article class="reference">
              <span class="index">M-02</span>
              <h3>Il est stable dans le temps</h3>
              <p>À l'abri du soleil et de la chaleur, une pièce en PLA ne bouge pas, ne jaunit pas et ne
                devient pas friable au bout de quelques mois.</p>
            </article>
            <article class="reference">
              <span class="index">M-03</span>
              <h3>Il donne des surfaces nettes</h3>
              <p>Les angles sont francs, les petits détails sortent. C'est la matière la plus fidèle au
                fichier.</p>
            </article>
            <article class="reference">
              <span class="index">M-04</span>
              <h3>Il est d'origine végétale</h3>
              <p>Issu d'amidon (maïs, canne à sucre) et non du pétrole, et sans odeur à l'impression.</p>
            </article>
          </div>
          <Photo nom="pla" />
        </section>

        <AppelAtelier titre="Ta pièce tient-elle en PLA ?"
                      texte="Le plus court est de la poser sur le plateau : poids, durée et prix arrivent avec la découpe." />

        <section id="alimentaire">
          <p class="etiquette">§ 04</p>
          <h2>Pas de contact alimentaire, et ce n'est pas négociable</h2>
          <p>
            Les objets destinés à manger ou à boire sont refusés : couverts, vaisselle, pailles, moules,
            bouchons de gourde, et tout ustensile de ce genre. Trois raisons, cumulatives :
          </p>
          <ol class="numerotee">
            <li><p>une pièce imprimée par dépôt de filament est parcourue de <strong>sillons entre les
              couches</strong>, qui retiennent les bactéries et résistent au lavage — et le lavage à l'eau
              chaude déformerait de toute façon la pièce ;</p></li>
            <li><p>le <strong>PLA employé n'est pas certifié</strong> pour le contact alimentaire ;</p></li>
            <li><p>la buse est en <strong>laiton</strong> et peut laisser des traces de métal dans la matière.</p></li>
          </ol>
          <p>
            C'est écrit à l'article 8 des <RouterLink to="/cgv">conditions générales de vente</RouterLink>,
            et ça vaut quel que soit l'usage annoncé.
          </p>
        </section>

        <section id="eau">
          <p class="etiquette">§ 05</p>
          <h2>Soleil, eau, étanchéité</h2>
          <p>
            <strong>Dehors</strong>, une pièce en PLA tient quelques saisons, puis les ultraviolets la rendent
            peu à peu cassante et en ternissent la couleur. Pour un usage extérieur permanent et exposé, il
            faut s'attendre à la refaire.
          </p>
          <p>
            <strong>L'eau</strong> ne l'attaque pas : une pièce mouillée, rincée, laissée sous la pluie ne
            craint rien. En revanche elle n'est pas <strong>étanche</strong> : les couches successives
            laissent des passages microscopiques, et un contenant imprimé suinte sous pression ou à la
            longue. Un réservoir, un joint, une pièce qui doit retenir un liquide demandent un traitement que
            je ne fais pas.
          </p>
        </section>

        <section id="petg">
          <p class="etiquette">§ 06</p>
          <h2>PLA ou PETG ?</h2>
          <p>
            La question revient souvent, et la réponse honnête est courte : <strong>ici, c'est du PLA</strong>,
            et rien d'autre. Une seule matière, un seul profil réglé et éprouvé — c'est ce qui permet
            d'annoncer un prix et des tolérances sans passer par un devis.
          </p>
          <p>Reste à savoir quand l'autre matière vaut le détour ailleurs :</p>
          <ul class="tirets">
            <li><p><strong>Le PETG tient la chaleur</strong> : il se ramollit autour de 70 à 80 °C, contre 55 à
              60 °C pour le PLA. C'est la différence entre une pièce qui passe l'été dans une voiture et une
              pièce qui s'affaisse.</p></li>
            <li><p><strong>Le PETG plie au lieu de casser.</strong> Sur un clips qu'on ouvre tous les jours, il
              dure ; le PLA finit par rompre net.</p></li>
            <li><p><strong>Le PLA est plus précis et plus net.</strong> Angles vifs, surfaces propres, cotes
              respectées : sur une pièce d'ajustement, il reste devant.</p></li>
          </ul>
          <p>
            Si ta pièce chauffe, plie ou vit dehors, le PETG est le bon choix — et je préfère te le dire que
            t'imprimer quelque chose qui lâchera. Pour tout le reste, le PLA fait le travail.
          </p>
        </section>

        <section id="biodegradable">
          <p class="etiquette">§ 07</p>
          <h2>« Biodégradable », vraiment ?</h2>
          <p>
            Le PLA est biosourcé et <strong>compostable en installation industrielle</strong> : il y faut de
            la chaleur et de l'humidité maîtrisées. Dans un composteur de jardin, dans la nature ou dans une
            poubelle ordinaire, il se comporte comme un plastique classique et ne disparaît pas. C'est une
            bonne matière du point de vue de la ressource, pas un objet qui s'efface tout seul.
          </p>
        </section>
      </div>
    </section>

    <PagesLiees page="/pla-impression-3d" />

    <section class="bande final">
      <h2>Un doute sur ton usage ?</h2>
      <p>
        Si ta pièce doit chauffer, plier sans cesse ou contenir un liquide, écris-moi à
        <strong>contact@printable-3d.fr</strong> avant de commander : il vaut mieux une réponse franche
        qu'une pièce inutilisable.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/precision-impression-3d" class="appel discrete">Quelle précision attendre</RouterLink>
      </div>
    </section>
  </main>
</template>
