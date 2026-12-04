import { createRouter, createWebHistory } from 'vue-router';
import Atelier from './pages/Atelier.vue';

// Titre et description propres à chaque page. Un site en une seule page sert le même index.html partout :
// sans ça, toutes les pages partagent le titre de l'accueil, et les moteurs comme les aperçus de liens
// partagés (réseaux sociaux, messageries) affichent « Impression 3D à la demande » pour les CGV.
// Les pages personnelles n'en ont pas : elles ne sont pas indexées (public/robots.txt).
const SITE = 'https://printable-3d.fr';
const ACCUEIL = {
  titre: 'Impression 3D à la demande',
  description: 'Dépose tes fichiers STL, choisis la solidité et la finition, et reçois ta pièce imprimée en 3D.',
};

// les pages hors atelier sont chargées à la demande
export const routeur = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'atelier', component: Atelier, meta: ACCUEIL },
    { path: '/connexion', name: 'connexion', component: () => import('./pages/Connexion.vue'), meta: { titre: 'Se connecter' } },
    { path: '/inscription', name: 'inscription', component: () => import('./pages/Inscription.vue'), meta: { titre: 'Créer un compte', description: 'Crée ton compte pour faire imprimer tes pièces en 3D : dépôt de fichiers STL, devis immédiat, suivi de commande.' } },
    { path: '/verifier', name: 'verifier', component: () => import('./pages/Verifier.vue') },
    { path: '/mot-de-passe-oublie', name: 'oubli', component: () => import('./pages/MotDePasseOublie.vue') },
    { path: '/reinitialiser', name: 'reinitialiser', component: () => import('./pages/Reinitialiser.vue') },
    { path: '/compte', name: 'compte', component: () => import('./pages/MonCompte.vue'), meta: { connecte: true } },
    { path: '/devis/:id', name: 'devis', component: () => import('./pages/Devis.vue'), meta: { connecte: true } },
    { path: '/commande/:id', name: 'achat', component: () => import('./pages/Achat.vue'), meta: { connecte: true } },
    { path: '/merci', name: 'merci', component: () => import('./pages/Merci.vue'), meta: { connecte: true } },
    { path: '/impression-3d', name: 'impression3d', component: () => import('./pages/Impression3d.vue'), meta: { titre: 'Impression 3D à la demande', description: 'Fais imprimer tes fichiers STL en PLA : prix au gramme, précision ISO 2768-m, expédition sous deux semaines. Devis immédiat en ligne.' } },
    { path: '/projets-iot', name: 'projetsIot', component: () => import('./pages/ProjetsIot.vue'), meta: { titre: 'Création de projets IoT', description: 'Conception et réalisation d\'objets connectés : boîtier imprimé en 3D, logiciel embarqué, liaison sécurisée et interface de pilotage.' } },
    { path: '/cgv', name: 'cgv', component: () => import('./pages/Cgv.vue'), meta: { titre: 'Conditions générales de vente', description: 'Prix, délais, garanties et droit de rétractation applicables aux commandes d\'impression 3D.' } },
    { path: '/mentions-legales', name: 'mentions', component: () => import('./pages/MentionsLegales.vue'), meta: { titre: 'Mentions légales', description: 'Éditeur du site, hébergeur, propriété intellectuelle et signalement de contenu.' } },
    { path: '/confidentialite', name: 'confidentialite', component: () => import('./pages/Confidentialite.vue'), meta: { titre: 'Confidentialité', description: 'Données recueillies, durées de conservation, destinataires et droits sur tes données.' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

// applique titre, description et adresse de référence après chaque changement de page
const poser = (selecteur, attribut, valeur) => {
  const el = document.head.querySelector(selecteur);
  if (el) el.setAttribute(attribut, valeur);
};
routeur.afterEach((vers) => {
  const titre = vers.meta.titre ? `${vers.meta.titre} · Printable 3D` : ACCUEIL.titre;
  const description = vers.meta.description || ACCUEIL.description;
  document.title = titre;
  poser('meta[name="description"]', 'content', description);
  poser('meta[property="og:title"]', 'content', titre);
  poser('meta[property="og:description"]', 'content', description);
  // toujours le domaine sans www : les deux servent le même site, une seule adresse doit faire référence
  poser('meta[property="og:url"]', 'content', SITE + vers.fullPath);
  poser('link[rel="canonical"]', 'href', SITE + vers.path);
});
