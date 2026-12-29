<script setup>
// « Quelle précision attendre d'une impression 3D » — la question de celui qui a une pièce mécanique à
// faire faire et qui veut savoir si ça va entrer. L'accueil en donne le tableau ; cette page explique
// ce que le procédé ajoute et comment dessiner pour que ça marche du premier coup.
//
// Chaque chiffre vient du profil réel de la machine (serveur/orca/kobra3/*.json) ou de la fiche de
// l'imprimante (serveur/src/db-boutique.js) : buse 0,4 mm, couches 0,20 mm, 3 périmètres, 5 couches
// dessus et 4 dessous, remplissage gyroïde à 15 %, supports arborescents dès 30°, bordure automatique
// de 8 mm, compensation de patte d'éléphant 0,15 mm, parois fines non reconstituées, aucune
// compensation sur les perçages. Si le profil change, cette page change avec lui.
//
// Les emplacements de photos restent vides tant qu'il n'y a pas de photo (components/Photo.vue) : une
// macro des couches et un pied à coulisse sur une pièce valent mieux que n'importe quelle description.
import Photo from '../components/Photo.vue';
import AppelAtelier from '../components/AppelAtelier.vue';
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Précision</span></p>
        <h1>Précision d'une impression 3D : ce qu'on peut vraiment attendre</h1>
        <p class="intro">
          Les pièces sont imprimées par dépôt de filament fondu, avec un profil qui vise les tolérances
          générales de la norme <strong>ISO 2768-m</strong> — la référence habituelle en mécanique pour les
          cotes sans indication particulière. En clair : un perçage prévu pour une vis M3 reçoit une vis
          M3. Mais le procédé laisse des traces que personne ne peut faire disparaître, et il vaut mieux
          les connaître avant de dessiner.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — précision</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Norme visée</th><td>ISO 2768-m</td></tr>
              <tr><th>Buse</th><td>0,4 mm</td></tr>
              <tr><th>Hauteur de couche</th><td>0,20 mm</td></tr>
              <tr><th>Périmètres</th><td>3, soit ≈ 1,2 mm</td></tr>
              <tr><th>Dessus / dessous</th><td>5 / 4 couches</td></tr>
              <tr><th>Remplissage</th><td>gyroïde, 15 %</td></tr>
              <tr><th>Volume max.</th><td>250 × 250 × 260 mm</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#tolerances">Les tolérances visées</a></li>
          <li><a href="#reglages">Ce que fait la machine, réglage par réglage</a></li>
          <li><a href="#traces">Ce que le procédé ajoute, et qu'aucun réglage n'enlève</a></li>
          <li><a href="#percages">Les perçages sortent toujours un peu petits</a></li>
          <li><a href="#jeux">Emboîtement, assemblage, filetage : le jeu se dessine</a></li>
          <li><a href="#regles">Cinq règles pour que ça marche du premier coup</a></li>
          <li><a href="#non-conforme">Et si le résultat n'est pas conforme</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="tolerances">
          <p class="etiquette">§ 01</p>
          <h2>Les tolérances visées</h2>
          <table class="tableau">
            <thead><tr><th>Dimension</th><th>Écart admis</th></tr></thead>
            <tbody>
              <tr><td>jusqu'à 6 mm</td><td>± 0,1 mm</td></tr>
              <tr><td>de 6 à 30 mm</td><td>± 0,2 mm</td></tr>
              <tr><td>de 30 à 120 mm</td><td>± 0,3 mm</td></tr>
            </tbody>
          </table>
          <Photo nom="mesure" />
          <p>
            Une pièce dont les cotes respectent ces écarts est conforme ; c'est la définition retenue par les
            <RouterLink to="/cgv">conditions générales de vente</RouterLink>, article 10. Ce sont des
            tolérances générales, pas une promesse de reproduire une cote au centième : l'impression par
            dépôt de filament n'est pas de l'usinage.
          </p>
        </section>

        <section id="reglages">
          <p class="etiquette">§ 02</p>
          <h2>Ce que fait la machine, réglage par réglage</h2>
          <div class="references">
            <article class="reference">
              <span class="index">R-01</span>
              <h3>Buse de 0,4 mm</h3>
              <p>C'est la largeur du trait déposé. Aucun détail plus fin que cette valeur ne peut exister sur
                la pièce : il n'y a pas de trait plus mince.</p>
            </article>
            <article class="reference">
              <span class="index">R-02</span>
              <h3>Couches de 0,20 mm</h3>
              <p>La première comme les autres. C'est la hauteur de la marche d'escalier sur une surface
                inclinée ou courbe, et la finesse verticale maximale.</p>
            </article>
            <article class="reference">
              <span class="index">R-03</span>
              <h3>Trois périmètres</h3>
              <p>Soit environ 1,2 mm de matière pleine sur le contour. Une paroi dessinée plus fine que ça
                n'est pas pleine, elle est creuse ou absente.</p>
            </article>
            <article class="reference">
              <span class="index">R-04</span>
              <h3>Cinq couches dessus, quatre dessous</h3>
              <p>1 mm de peau en haut, 0,8 mm en bas : assez pour fermer proprement sur un remplissage à
                15 %, pas assez pour porter une charge ponctuelle.</p>
            </article>
            <article class="reference">
              <span class="index">R-05</span>
              <h3>Remplissage gyroïde à 15 %</h3>
              <p>Une trame qui tient dans les trois directions, et non un nid d'abeille orienté. C'est le
                réglage par défaut ; tu peux le changer dans l'atelier.</p>
            </article>
            <article class="reference">
              <span class="index">R-06</span>
              <h3>Supports arborescents dès 30°</h3>
              <p>Posés automatiquement sous les porte-à-faux. Ils s'enlèvent facilement mais laissent de
                petites marques au point de contact.</p>
            </article>
          </div>
        </section>

        <section id="traces">
          <p class="etiquette">§ 03</p>
          <h2>Ce que le procédé ajoute, et qu'aucun réglage n'enlève</h2>
          <ul class="tirets">
            <li><p><strong>Les lignes de couches se voient.</strong> Sur une face verticale elles sont régulières ;
              sur une surface courbe ou faiblement inclinée, elles forment un escalier de 0,2 mm de marche.</p></li>
            <li><p><strong>Le dessous et le dessus n'ont pas le même aspect.</strong> La face posée sur le plateau
              en prend le fini, lisse et brillant ; les autres gardent le grain du dépôt.</p></li>
            <li><p><strong>Les supports laissent des marques.</strong> Quelques points rugueux sous les parties
              en porte-à-faux, à ébavurer si l'aspect compte.</p></li>
            <li><p><strong>Une bordure peut être ajoutée</strong> autour de la pièce, sur 8 mm, quand sa base est
              trop petite pour tenir au plateau. Elle se détache, en laissant une arête vive à reprendre.</p></li>
            <li><p><strong>La première couche s'élargit un peu</strong> sous le poids de la pièce — ce qu'on appelle
              la patte d'éléphant. Une compensation de 0,15 mm est déjà appliquée dans le profil, mais le
              premier millimètre reste le moins précis de la pièce.</p></li>
          </ul>
          <Photo nom="couches" />
          <p>
            Rien de tout cela n'est un défaut au sens des CGV : c'est inhérent à la technique, et une pièce
            qui les présente tout en respectant ses cotes est conforme.
          </p>
        </section>

        <section id="percages">
          <p class="etiquette">§ 04</p>
          <h2>Les perçages sortent toujours un peu petits</h2>
          <p>
            C'est le piège le plus courant. Un trou est imprimé par une suite de segments droits, et la buse,
            qui a une largeur, mord légèrement vers l'intérieur à chaque virage. Résultat : un trou dessiné à
            3 mm mesure quelques dixièmes de moins une fois imprimé. <strong>Aucune compensation n'est
            appliquée</strong> dans le profil — le fichier est imprimé tel quel, sans correction silencieuse
            qui fausserait les autres cotes.
          </p>
          <p>
            Donc : si une vis doit <em>passer</em> dans le trou, dessine-le un peu plus grand que son
            diamètre nominal. Si elle doit <em>mordre</em> dans la matière, un trou légèrement sous-coté est
            au contraire ce que tu veux. Et pour un assemblage sérieux, un insert fileté posé à chaud tient
            bien mieux qu'un filetage imprimé.
          </p>
        </section>

        <AppelAtelier titre="Les cotes de ta pièce, pas celles de la mienne"
                      texte="Pose ton fichier sur le plateau : il te montre son encombrement réel en millimètres, avant toute commande." />

        <section id="jeux">
          <p class="etiquette">§ 05</p>
          <h2>Emboîtement, assemblage, filetage : le jeu se dessine</h2>
          <p>
            Deux pièces dessinées jointives ne rentrent pas l'une dans l'autre. Le procédé <em>ajoute</em> de
            la matière, il n'en enlève pas, et chaque paroi déborde de quelques centièmes. Le jeu n'est donc
            pas un défaut à corriger après coup : il fait partie du dessin.
          </p>
          <ul class="tirets">
            <li><p><strong>Emboîtement glissant</strong> — un couvercle qu'on retire à la main : 0,3 à 0,4 mm
              entre les deux surfaces qui se touchent.</p></li>
            <li><p><strong>Assemblage serré</strong> — une pièce qu'on enfonce et qui ne bouge plus : 0,1 à
              0,2 mm, et prévois de forcer un peu à la pose.</p></li>
            <li><p><strong>Axe qui tourne dans un palier</strong> : 0,5 mm au diamètre, pas moins. Le PLA frotte,
              et ce qui frotte s'échauffe.</p></li>
            <li><p><strong>Filetage imprimé</strong> : tenable à partir de M8 environ, et fragile. En dessous, ou
              pour quelque chose qui se dévisse souvent, l'insert à chaud évoqué plus haut tient bien mieux.</p></li>
          </ul>
          <div class="note">
            <span class="etiquette">Deux demi-coques</span>
            <p>
              Le cas des deux demi-coques qui doivent se refermer est détaillé sur la page
              <RouterLink to="/boitier-sur-mesure-3d">boîtier sur mesure</RouterLink>.
            </p>
          </div>
        </section>

        <section id="regles">
          <p class="etiquette">§ 06</p>
          <h2>Cinq règles pour que ça marche du premier coup</h2>
          <ol class="numerotee">
            <li><p><strong>Pas de paroi sous 1,2 mm.</strong> Plus fin, le profil ne reconstitue pas les parois
              minces : elles disparaissent purement et simplement de la pièce imprimée.</p></li>
            <li><p><strong>Prévois du jeu entre deux pièces qui s'emboîtent</strong> — de l'ordre de trois à
              quatre dixièmes de millimètre au diamètre. Deux pièces dessinées jointives ne rentreront pas.</p></li>
            <li><p><strong>Oriente la pièce pour que l'effort ne tire pas entre les couches.</strong> Une pièce
              est nettement plus solide dans le plan des couches qu'entre elles : un crochet imprimé debout
              casse à la base, le même couché tient.</p></li>
            <li><p><strong>Pose la plus grande face à plat.</strong> Moins de supports, moins de marques, une
              meilleure accroche et souvent moins de matière — donc un prix plus bas.</p></li>
            <li><p><strong>Au-delà de 250 × 250 × 260 mm, coupe la pièce</strong> en plusieurs morceaux à
              assembler : c'est le volume utile de la machine.</p></li>
          </ol>
        </section>

        <section id="non-conforme">
          <p class="etiquette">§ 07</p>
          <h2>Et si le résultat n'est pas conforme</h2>
          <p>
            Les garanties légales s'appliquent pleinement : conformité (articles L217-3 et suivants du code de
            la consommation) et vices cachés. Une pièce hors tolérances est reprise ou refaite, sans frais.
            En revanche, une pièce conforme au fichier fourni mais inadaptée à l'usage prévu ne peut pas
            l'être : le modèle reste ta responsabilité, puisque je l'imprime tel quel sans le redessiner.
          </p>
        </section>
      </div>
    </section>

    <PagesLiees page="/precision-impression-3d" />

    <section class="bande final">
      <h2>Un doute sur ta pièce ?</h2>
      <p>Dépose-la dans l'atelier : tu la verras sur le plateau, à l'échelle, avant de décider quoi que ce soit.</p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/pla-impression-3d" class="appel discrete">Ce que supporte le PLA</RouterLink>
      </div>
    </section>
  </main>
</template>
