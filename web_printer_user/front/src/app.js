// Fabrique de l'application, partagée par les deux entrées : le navigateur (main.js) et le rendu au
// build (entree-ssr.js). Rien de propre au navigateur ici — ni style.css, ni accès à document : ce
// fichier est aussi chargé par Node.
//
// Un jeu neuf (application, magasin Pinia, routeur) à chaque appel : côté serveur, deux pages rendues
// de suite partageraient sinon leur état, et la seconde hériterait de la première.
import { createApp, createSSRApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { creerRouteur } from './router.js';
import { useGalerie } from './stores/galerie.js';

export function creerApp({ navigateur = true, hydrater = false, precharge = null } = {}) {
  const routeur = creerRouteur({ navigateur });
  // hydrater : la page arrive déjà écrite (préfigurée au build), Vue reprend le HTML en place au lieu
  // de le jeter pour le refaire — c'est ce qui évite le clignotement au chargement.
  const pinia = createPinia();
  const app = (hydrater ? createSSRApp : createApp)(App).use(pinia).use(routeur);
  // Données déjà connues (galerie rendue par le serveur) : posées avant le rendu, pour que les deux
  // côtés produisent le même HTML et qu'aucun appel à l'API ne soit nécessaire à l'arrivée.
  if (precharge) useGalerie(pinia).$patch(precharge);
  return { app, routeur, pinia };
}
