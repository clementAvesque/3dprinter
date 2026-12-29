<script setup>
// Liste des projets publiés par les clients.
//
// Pourquoi cette page existe : la galerie était un panneau de l'atelier, ouvert par une flèche, construit
// par JavaScript, sans adresse à elle. C'est pourtant le contenu le plus singulier du site — des pièces
// réellement imprimées ici, avec leur poids, leur durée et leur prix vrais — et aucun moteur de recherche
// ne pouvait le voir. Le panneau reste (components/Galerie.vue) : il sert à poser un projet sur son
// plateau. Cette page-ci sert à être lue, et elle grandit toute seule à chaque projet publié.
//
// Elle est rendue par le serveur à la demande (serveur/src/api.js) : son contenu vient de la base, il ne
// peut pas être écrit au build comme celui des autres pages.
//
// Chaque fiche porte une référence G-01, G-02… à la façon d'un catalogue d'atelier, et un emplacement
// d'image : tant qu'il n'y a ni photo ni vue, l'emplacement reste visible et dit ce qu'il attend.
//
// Pourquoi le texte explicatif sous la liste : une page de recueil n'est faite que de données — quatre
// mesures par fiche et rien qui les explique. Deux conséquences. Un visiteur lit « 2,40 € » sous
// « Matière » et croit avoir vu le prix payé, alors que c'est la seule matière, sans livraison. Et une
// page dont le texte propre tient en un paragraphe reste « détectée, actuellement non indexée » : il n'y
// a rien à y indexer que des chiffres qui changent. Ces quatre sections répondent aux questions que la
// liste pose sans y répondre, et renvoient aux pages qui traitent le reste plutôt que de le redire —
// deux pages qui disent la même chose se disputent la même recherche et n'en gagnent aucune.
//
// Le texte ne s'affiche qu'avec des projets : commenter comment lire des fiches qui n'existent pas
// n'apprend rien, et une galerie vide n'est de toute façon pas annoncée dans le plan du site.
import { onMounted } from 'vue';
import { useGalerie } from '../stores/galerie.js';
import { euros, grammes, duree, dimensions, nbPieces, plusGrande } from '../contenu/formats.js';

const galerie = useGalerie();
// déjà déposées dans la page par le serveur dans le cas général ; le chargement sert aux arrivées
// depuis une autre page du site, sans rechargement complet
onMounted(() => galerie.chargerListe().catch(() => {}));

const reference = (i) => `G-${String(i + 1).padStart(2, '0')}`;
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Galerie</span></p>
        <h1>Objets et pièces imprimés en 3D</h1>
        <p class="intro">
          Figurines, jeux, accessoires, pièces techniques : chaque objet de cette page a été imprimé en 3D
          en PLA, et publié par la personne qui l'a commandé ou par l'atelier.
          Les poids, les durées et les prix affichés sont ceux que la découpe a calculés — rien n'est
          arrondi ni mis en scène.
        </p>
      </div>
      <div class="panneau quadrille"></div>
    </section>

    <section v-if="galerie.liste && galerie.liste.length">
      <div class="section-tete">
        <h2>{{ galerie.liste.length }} projet{{ galerie.liste.length > 1 ? 's' : '' }} publié{{ galerie.liste.length > 1 ? 's' : '' }}</h2>
        <p class="etiquette">Tri : plus récents</p>
      </div>
      <div class="projets">
        <article v-for="(p, i) in galerie.liste" :key="p.id" class="projet">
          <RouterLink :to="`/galerie/${p.id}`" class="vignette quadrille" tabindex="-1" aria-hidden="true">
            <img v-if="p.photo || p.vue" :src="p.photo || p.vue" :class="{ 'vue-carte': !p.photo }"
                 :alt="`${p.titre}, pièce imprimée en 3D`"
                 :width="(p.photo ? p.photo_taille : p.vue_taille)?.[0]"
                 :height="(p.photo ? p.photo_taille : p.vue_taille)?.[1]" loading="lazy">
            <span v-else class="etiquette">Rendu — {{ p.titre }}</span>
          </RouterLink>
          <p class="etiquette">{{ reference(i) }} · publié par {{ p.auteur }}</p>
          <h3><RouterLink :to="`/galerie/${p.id}`">{{ p.titre }}</RouterLink></h3>
          <p class="taille">{{ dimensions(plusGrande(p)) }} mm pour la plus grande</p>
          <dl class="mesures">
            <div><dt>Pièces</dt><dd>{{ nbPieces(p) }}</dd></div>
            <div><dt>PLA</dt><dd>{{ grammes(p.poids_g) }} g</dd></div>
            <div><dt>Durée</dt><dd>{{ duree(p.duree_s) }}</dd></div>
            <div><dt>Matière</dt><dd>{{ euros(p.prix_matiere_cts) }}</dd></div>
          </dl>
        </article>
      </div>
    </section>

    <section v-else-if="galerie.liste">
      <p>Aucun projet publié pour le moment. Les premières pièces imprimées apparaîtront ici.</p>
    </section>

    <section v-if="galerie.liste && galerie.liste.length" class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#chiffres">Comment lire les chiffres d'une fiche</a></li>
          <li><a href="#provenance">D'où viennent ces projets</a></li>
          <li><a href="#reutiliser">Partir d'un de ces projets</a></li>
          <li><a href="#limites">Ce que ces vues ne montrent pas</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="chiffres">
          <p class="etiquette">§ 01</p>
          <h2>Comment lire les chiffres d'une fiche</h2>
          <p>
            Les quatre mesures sous chaque projet ne sont pas des estimations : elles sortent de la découpe
            du fichier, celle-là même qui a servi à l'imprimer. C'est pour ça qu'elles tombent sur des
            valeurs aussi peu rondes.
          </p>
          <!-- même habillage que les mesures d'une fiche, juste au-dessus : l'explication ressemble à ce
               qu'elle explique, et on retrouve l'intitulé à l'identique -->
          <dl class="lecture">
            <div>
              <dt>Pièces</dt>
              <dd><strong>Combien d'objets</strong>Un projet peut en compter plusieurs : un boîtier et son
                couvercle font deux pièces.</dd>
            </div>
            <div>
              <dt>PLA</dt>
              <dd><strong>Le poids réel</strong>La matière déposée, supports compris. C'est elle qui est
                facturée, pas le volume de l'objet.</dd>
            </div>
            <div>
              <dt>Durée</dt>
              <dd><strong>Le temps machine</strong>Pour l'ensemble du projet. Il tient plus à la hauteur et
                aux supports qu'au poids.</dd>
            </div>
            <div>
              <dt>Matière</dt>
              <dd><strong>Pas le prix payé</strong>Le poids multiplié par 0,20 € le gramme, sans la
                livraison — comptée une seule fois par commande.</dd>
            </div>
          </dl>
          <p class="note">
            La dernière colonne est celle qui trompe le plus : « Matière » n'est pas ce que la personne a
            réglé. Le calcul complet, livraison comprise, est détaillé sur la page
            <RouterLink to="/prix-impression-3d">prix d'une impression 3D</RouterLink>.
          </p>
        </section>

        <section id="provenance">
          <p class="etiquette">§ 02</p>
          <h2>D'où viennent ces projets</h2>
          <p>
            Rien n'arrive ici tout seul. Une commande imprimée reste privée par défaut ; elle ne paraît sur
            cette page que si la personne qui l'a passée choisit de la publier, après coup, depuis son
            compte. Le nom affiché sous chaque référence est celui qu'elle a décidé de montrer.
          </p>
          <p>
            La publication se retire aussi bien qu'elle se donne : un auteur qui change d'avis fait
            disparaître sa fiche, et son adresse répond alors comme une page qui n'existe pas. C'est
            pourquoi le nombre de projets annoncé en haut de page peut baisser d'une visite à l'autre.
          </p>
          <p>
            Conséquence à garder en tête en parcourant la liste : elle ne montre pas tout ce qui sort de
            l'atelier, seulement ce que des clients ont bien voulu rendre public. Une commande remboursée
            — refusée à la découpe, ou jamais expédiée — en sort également : elle n'a rien à illustrer.
          </p>
        </section>

        <section id="reutiliser">
          <p class="etiquette">§ 03</p>
          <h2>Partir d'un de ces projets</h2>
          <p>
            Un projet publié n'est pas qu'une vitrine : il sert de point de départ. Depuis
            <RouterLink to="/atelier">l'atelier</RouterLink>, le bouton « Parcourir les projets réalisés »
            ouvre cette même liste et pose la pièce choisie sur ton plateau, où tu l'ajustes comme un
            fichier que tu aurais déposé toi-même — taille, orientation, nombre d'exemplaires.
          </p>
          <p>
            L'intérêt est d'avoir les chiffres avant de décider : tu pars d'une pièce dont le poids, la
            durée et le coût sont déjà connus, au lieu de découvrir après coup qu'un objet un peu trop
            grand double la facture. Modifier la taille modifie évidemment ces valeurs, que la découpe
            recalcule.
          </p>
          <p>
            Déposer et placer se fait sans compte. La connexion n'est demandée qu'au moment de lancer la
            découpe, parce que c'est là que ton devis est calculé et conservé.
          </p>
        </section>

        <section id="limites">
          <p class="etiquette">§ 04</p>
          <h2>Ce que ces vues ne montrent pas</h2>
          <p>
            Quand l'auteur a déposé une photo, c'est la pièce telle qu'il l'a reçue. Sinon, l'image est une
            vue calculée par le serveur à partir du fichier d'impression : elle donne la forme et les
            proportions avec exactitude, mais rien de l'aspect de surface. Les stries de couches, la
            finition des arrondis, la façon dont la lumière accroche une paroi imprimée ne s'y voient pas.
          </p>
          <p>
            Deux lectures à ne pas fausser non plus. Les dimensions indiquées sous chaque titre sont celles
            de la <strong>plus grande pièce</strong> du projet, pas de l'ensemble : un projet de douze
            pièces tient dans un carton bien plus grand que ce chiffre. Et la liste est triée du plus
            récent au plus ancien, sans aucun classement de qualité ou de popularité.
          </p>
          <p>
            Pour ce qu'on peut vraiment attendre d'une pièce — les tolérances, l'état de surface, ce qui
            casse et ce qui tient —, deux pages vont plus loin que des vignettes :
            <RouterLink to="/precision-impression-3d">la précision d'une impression 3D</RouterLink> et
            <RouterLink to="/pla-impression-3d">les limites du PLA</RouterLink>.
          </p>
        </section>
      </div>
    </section>

    <section class="bande final">
      <h2>Ta pièce aussi ?</h2>
      <p>
        Dépose ton fichier dans l'atelier et place-le sur le plateau, sans compte. Connecte-toi pour lancer
        la découpe : ton devis donne le poids, la durée et le prix exacts.
      </p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/" class="appel discrete">Comment ça marche</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.projets { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 24px; }
.projet { border: 1px solid var(--filet); padding: 16px; display: flex; flex-direction: column; gap: 8px; }
.vignette {
  display: grid; place-items: center; height: 170px; margin-bottom: 8px;
  border: 1px solid var(--filet); overflow: hidden; text-align: center; padding: 12px;
}
.vignette img { width: 100%; height: 100%; object-fit: cover; display: block; }
/* la vue dessinée par le serveur n'est pas une photo : on la montre entière, sans rogner la pièce */
.vignette img.vue-carte { object-fit: contain; }
.projet h3 { font-size: 20px; }
.projet h3 a { color: inherit; text-decoration: none; }
.projet h3 a:hover { text-decoration: underline; text-underline-offset: 3px; }
.taille { font-family: var(--mono); font-size: 11px; color: var(--discret); line-height: 1.5; }
.mesures { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 16px; margin: 8px 0 0; }
.mesures div { border-top: 1px solid var(--filet); padding-top: 8px; }
.mesures dt {
  font-family: var(--mono); font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--discret);
}
.mesures dd { margin: 4px 0 0; font-family: var(--mono); font-size: 13px; color: var(--encre); }

/* Le texte explicatif vient après la liste : la grille des projets est large, le texte ne doit pas
   l'être autant. La première colonne du sommaire suffit à le retenir. */
.avec-sommaire { margin-top: clamp(40px, 5vw, 64px); border-top: 1px solid var(--filet); padding-top: clamp(40px, 5vw, 64px); }
/* Repris de .mesures ci-dessus, en plus large : ici une phrase suit l'intitulé, là c'était une valeur.
   Surtout pas .chiffre, dont la grande fonte est faite pour « 0,20 € » et coupe une phrase en plein mot. */
.lecture { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 20px 32px; margin: 4px 0 0; }
.lecture > div { border-top: 1px solid var(--filet); padding-top: 10px; }
.lecture dt {
  font-family: var(--mono); font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--discret);
}
.lecture dd { margin: 8px 0 0; font-size: 14px; line-height: 1.55; color: var(--texte); }
.lecture dd strong { display: block; margin-bottom: 4px; color: var(--encre); }
</style>
