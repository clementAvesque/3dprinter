<script setup>
// « Impression 3D Haute-Savoie », « impression 3D Annecy » : la seule page locale du site. L'atelier est
// bien dans le département, mais il ne reçoit pas : tout part par colis, et la page le dit d'emblée.
//
// Une seule page pour tout le département, volontairement. Une page par ville, au même texte près, c'est
// ce que Google appelle des pages satellites et déclasse — et il n'y aurait rien de vrai à y dire de plus.
import AppelAtelier from '../components/AppelAtelier.vue';
import PagesLiees from '../components/PagesLiees.vue';
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="fil"><RouterLink to="/">Printable 3D</RouterLink> <span>/</span> <span>Haute-Savoie</span></p>
        <h1>Impression 3D en Haute-Savoie</h1>
        <p class="intro">
          Tes pièces sont imprimées en <strong>Haute-Savoie</strong>, une par une, par la personne qui te
          répond. Tout se commande en ligne et part par colis : il n'y a pas de boutique ni de retrait sur
          place, que tu sois à Annecy, à Annemasse ou à l'autre bout de la France.
        </p>
      </div>
      <div class="panneau quadrille">
        <div class="fiche">
          <table>
            <caption class="etiquette">Fiche — atelier</caption>
            <thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><th>Atelier</th><td>Haute-Savoie (74)</td></tr>
              <tr><th>Remise</th><td>par colis uniquement</td></tr>
              <tr><th>Livraison</th><td>dès 5,00 €</td></tr>
              <tr><th>Matière</th><td>PLA, 0,20 € / g</td></tr>
              <tr><th>Expédition visée</th><td>1 semaine</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="avec-sommaire">
      <nav class="sommaire" aria-label="Sommaire">
        <p class="etiquette">Sommaire</p>
        <ol>
          <li><a href="#local">Ce que change un atelier local</a></li>
          <li><a href="#pieces">Ce que tu peux faire imprimer</a></li>
          <li><a href="#commander">Commander depuis la Haute-Savoie</a></li>
          <li><a href="#limites">Quand chercher ailleurs</a></li>
        </ol>
      </nav>

      <div class="corps">
        <section id="local">
          <p class="etiquette">§ 01</p>
          <h2>Ce que change un atelier local</h2>
          <ul class="tirets">
            <li><p><strong>Tu sais qui imprime.</strong> Un seul atelier, une seule personne : ta commande n'est
              pas confiée à un réseau de sous-traitants.</p></li>
            <li><p><strong>Le colis part de France.</strong> Pas de douane ni de transport depuis l'autre bout du
              monde pour une pièce de vingt grammes.</p></li>
            <li><p><strong>Tu écris à la personne qui lance la machine.</strong> Une question sur ta pièce trouve
              une réponse concrète, avant de commander.</p></li>
          </ul>
          <p>
            Ce que ça ne change pas : le prix et le délai. Ils sont les mêmes à Annecy, Thonon-les-Bains, Cluses
            ou Chamonix qu'à Lille ou à Marseille.
          </p>
        </section>

        <section id="pieces">
          <p class="etiquette">§ 02</p>
          <h2>Ce que tu peux faire imprimer</h2>
          <div class="references">
            <article class="reference">
              <span class="index">L-01</span>
              <h3>Objets du quotidien</h3>
              <p>Support de manette, cache-pot, déflecteur, crochet, rangement : l'objet à la bonne taille
                plutôt qu'à peu près.</p>
            </article>
            <article class="reference">
              <span class="index">L-02</span>
              <h3><RouterLink to="/figurine-maquette-a-peindre-3d">Figurines et maquettes</RouterLink></h3>
              <p>En blanc ou en noir, prêtes à peindre.</p>
            </article>
            <article class="reference">
              <span class="index">L-03</span>
              <h3><RouterLink to="/pieces-de-rechange-3d">Pièces de rechange</RouterLink></h3>
              <p>La pièce en plastique cassée que le fabricant ne vend plus.</p>
            </article>
            <article class="reference">
              <span class="index">L-04</span>
              <h3><RouterLink to="/prototype-petite-serie-3d">Prototypes et petites séries</RouterLink></h3>
              <p>Pour un projet d'études, une association ou un produit en préparation, de 1 à 50 pièces.</p>
            </article>
          </div>
        </section>

        <AppelAtelier titre="Le prix de ta pièce, tout de suite"
                      texte="Dépose le fichier sans compte et place-le sur le plateau. La découpe donne le prix exact." />

        <section id="commander">
          <p class="etiquette">§ 03</p>
          <h2>Commander depuis la Haute-Savoie</h2>
          <ol class="numerotee">
            <li><p>Dépose ton fichier STL dans l'atelier en ligne et règle la taille et la quantité.</p></li>
            <li><p>Connecte-toi pour lancer la découpe : le poids, la durée et le prix s'affichent.</p></li>
            <li><p>Paie en ligne. Je vérifie que la pièce est imprimable, sinon tu es remboursé.</p></li>
            <li><p>Je l'imprime et je l'expédie, avec un numéro de suivi.</p></li>
          </ol>
          <p>
            <RouterLink to="/impression-3d-en-ligne">Les étapes et les délais en détail</RouterLink>, et
            <RouterLink to="/prix-impression-3d">le calcul du prix</RouterLink>.
          </p>
        </section>

        <section id="limites">
          <p class="etiquette">§ 04</p>
          <h2>Quand chercher ailleurs</h2>
          <p>
            Si tu as besoin de la pièce aujourd'hui, de la récupérer en main propre, ou d'une matière autre que
            le PLA, un fablab ou un atelier professionnel proche de chez toi te servira mieux. Je ne dessine pas
            non plus les modèles : il me faut un fichier STL prêt à imprimer.
          </p>
        </section>
      </div>
    </section>

    <PagesLiees page="/impression-3d-haute-savoie" />

    <section class="bande final">
      <h2>Un fichier à imprimer ?</h2>
      <p>Dépose-le et place-le sur le plateau, sans compte. Le devis ne coûte rien.</p>
      <div class="appels">
        <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
        <RouterLink to="/galerie" class="appel discrete">Voir des pièces déjà imprimées</RouterLink>
      </div>
    </section>
  </main>
</template>
