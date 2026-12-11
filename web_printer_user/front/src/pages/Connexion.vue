<script setup>
// Connexion à l'espace client. C'est l'étape qui sépare le dépôt (libre, sans compte) de la découpe :
// le plateau se compose sans rien donner, le devis demande un compte. La colonne de droite le dit,
// parce que c'est à cet endroit précis que la question se pose.
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSession } from '../stores/session.js';
import { api } from '../api.js';
import Logo from '../components/Logo.vue';

const session = useSession();
const route = useRoute();
const routeur = useRouter();
const email = ref(''), motdepasse = ref(''), erreur = ref(''), info = ref(''), occupe = ref(false), nonVerifie = ref(false);

async function envoyer() {
  erreur.value = ''; info.value = ''; nonVerifie.value = false; occupe.value = true;
  try {
    await session.connexion(email.value.trim(), motdepasse.value);
    const suite = String(route.query.suite || '/');
    routeur.push(suite.startsWith('/') && !suite.startsWith('//') ? suite : '/');
  } catch (e) {
    erreur.value = e.message;
    nonVerifie.value = e.code === 'email_non_verifie';
  } finally {
    occupe.value = false;
  }
}

async function renvoyer() {
  await api('POST', '/verification/renvoyer', { email: email.value.trim() }).catch(() => {});
  info.value = 'Si ce compte attend sa confirmation, un nouveau lien vient d\'être envoyé.';
}
</script>

<template>
  <main class="page-contenu">
    <section class="accroche">
      <div class="texte">
        <p class="etiquette">Espace client</p>
        <h1>Connexion</h1>
        <form class="formulaire" @submit.prevent="envoyer">
          <label>E-mail<input v-model="email" type="email" required maxlength="254" autocomplete="email"></label>
          <label>Mot de passe<input v-model="motdepasse" type="password" required maxlength="256" autocomplete="current-password"></label>
          <p v-if="erreur" class="erreur" role="alert">{{ erreur }}</p>
          <button v-if="nonVerifie" type="button" class="secondaire" @click="renvoyer">Renvoyer le lien de confirmation</button>
          <p v-if="info" class="info">{{ info }}</p>
          <button class="primaire" :disabled="occupe">Se connecter</button>
          <div class="liens">
            <RouterLink to="/mot-de-passe-oublie" class="lien">Mot de passe oublié ?</RouterLink>
            <RouterLink to="/inscription" class="lien">Créer un compte</RouterLink>
          </div>
        </form>
      </div>
      <div class="panneau quadrille">
        <p class="etiquette">Pas encore de compte ?</p>
        <div class="marque-geante"><Logo :taille="104" /></div>
        <p>
          Tu peux déposer tes fichiers et les placer sur le plateau sans compte. Pour lancer la découpe et
          obtenir ton devis (poids, durée et prix), il faut être connecté.
        </p>
        <!-- La porte d'entrée depuis la connexion : déposer ses fichiers ne demande pas de compte,
             autant le proposer ici plutôt que de laisser la page sans issue. -->
        <div class="appels">
          <RouterLink to="/atelier" class="appel">Déposer mes fichiers</RouterLink>
          <RouterLink to="/inscription" class="appel discrete">Créer un compte</RouterLink>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.accroche h1 { margin-bottom: 32px; }
/* La marque tient lieu d'illustration : assez grande pour se lire, pas au point d'occuper la page.
   « .accroche svg » (src/style.css) étire les dessins du bandeau sur toute la largeur — c'est fait
   pour l'animation de l'accueil, pas pour un logo : on lui rend sa taille. */
.marque-geante { display: grid; place-items: center; padding: 8px 0 20px; }
.marque-geante svg { width: 104px; height: 104px; color: var(--encre); }
.panneau p { font-size: 15px; }
.appels { margin-top: auto; padding-top: 16px; }
</style>
