import { createRouter, createWebHistory, createMemoryHistory } from 'vue-router';
import { donneesDePage, enScript } from './donnees-structurees.js';
import { useGalerie } from './stores/galerie.js';
import { euros, grammes, duree, nbPieces } from './contenu/formats.js';

// Titre et description propres à chaque page. Un site en une seule page sert le même index.html partout :
// sans ça, toutes les pages partagent le titre de l'accueil, et les moteurs comme les aperçus de liens
// partagés (réseaux sociaux, messageries) affichent « Impression 3D à la demande » pour les CGV.
// Les pages personnelles n'en ont pas : elles ne sont pas indexées (public/robots.txt).
const SITE = 'https://printable-3d.fr';
const ACCUEIL = {
  // Le nom d'abord : neuf clics sur dix viennent de « printable 3d » (Search Console, décembre 2026), une
  // recherche où le visiteur hésite avec un catalogue de modèles. Le titre doit dire qui, puis quoi.
  titre: "Printable 3D : service d'impression 3D à la demande",
  description: "Service d'impression 3D en ligne : dépose ton fichier STL, prix immédiat à 0,20 €/g de PLA, sans minimum de commande. Pièce unique ou petite série, livrée en France.",
};

// Toutes les pages sont chargées à la demande, l'atelier compris : importé statiquement, il entraînait
// three.js (plus de 600 ko) dans le fichier d'entrée, donc téléchargé par /cgv ou /impression-3d avant
// leur premier mot. Chargé à la demande, le moteur 3D ne part que sur la route qui s'en sert.
export const routes = [
    // L'accueil est la page qui se lit ; l'atelier, qui est une application, a son adresse à lui.
    // C'était l'inverse : la page que tous les liens désignent n'avait pas une phrase à offrir, et son
    // titre doublait celui de /impression-3d — deux pages pour une même recherche, aucune ne gagne.
    { path: '/', name: 'accueil', component: () => import('./pages/Impression3d.vue'),
      meta: { ...ACCUEIL, ecrite: true, plan: '2026-12-29' } },
    // L'atelier n'est ni écrit au build ni annoncé dans le plan du site : c'est une application, son
    // contenu est un plateau en 3D, et la page servie n'a donc rien à lire — elle porterait le titre et
    // la description de l'accueil, soit deux adresses qui s'annoncent pareil, l'erreur que /impression-3d
    // faisait déjà. Elle reste atteignable depuis l'en-tête et le pied de chaque page : les moteurs la
    // trouveront s'ils la veulent, le plan du site n'a pas à la réclamer.
    { path: '/atelier', name: 'atelier', component: () => import('./pages/Atelier.vue'),
      meta: { titre: 'Atelier : dépose tes fichiers STL',
        description: 'Dépose tes STL, vois-les se ranger sur le plateau, ajuste taille et quantités, et obtiens le prix immédiatement.' } },
    // Galerie : son contenu vient de la base, donc ces deux pages ne peuvent pas être écrites au build
    // comme les autres. Le serveur les rend à la demande (serveur/src/api.js) et dépose les projets dans
    // la page ; ici, Vue retrouve exactement le même HTML.
    { path: '/galerie', name: 'galerie', component: () => import('./pages/Galerie.vue'),
      meta: { titre: 'Objets et pièces imprimés en 3D : la galerie',
        description: "Exemples d'objets imprimés en 3D en PLA : figurines, jeux, accessoires et pièces techniques, avec leur poids, leur durée d'impression et leur prix de matière." } },
    { path: '/galerie/:id', name: 'projet', component: () => import('./pages/Projet.vue'),
      meta: { titre: 'Projet de la galerie' } },
    // Formulaires de compte : explorables (le site y mène) mais sans intérêt dans un index — personne
    // ne cherche un champ de mot de passe. Le serveur leur pose un en-tête « noindex ».
    { path: '/connexion', name: 'connexion', component: () => import('./pages/Connexion.vue'),
      meta: { titre: 'Se connecter', sansIndex: true } },
    { path: '/inscription', name: 'inscription', component: () => import('./pages/Inscription.vue'), meta: { titre: 'Créer un compte', sansIndex: true, description: 'Crée ton compte pour faire imprimer tes pièces en 3D : dépôt de fichiers STL, devis immédiat, suivi de commande.' } },
    { path: '/verifier', name: 'verifier', component: () => import('./pages/Verifier.vue') },
    { path: '/mot-de-passe-oublie', name: 'oubli', component: () => import('./pages/MotDePasseOublie.vue') },
    { path: '/reinitialiser', name: 'reinitialiser', component: () => import('./pages/Reinitialiser.vue') },
    { path: '/compte', name: 'compte', component: () => import('./pages/MonCompte.vue'), meta: { connecte: true } },
    { path: '/devis/:id', name: 'devis', component: () => import('./pages/Devis.vue'), meta: { connecte: true } },
    { path: '/commande/:id', name: 'achat', component: () => import('./pages/Achat.vue'), meta: { connecte: true } },
    { path: '/merci', name: 'merci', component: () => import('./pages/Merci.vue'), meta: { connecte: true } },
    // ancienne adresse de la page de contenu, devenue l'accueil : le serveur la redirige en 301
    // (serveur/src/api.js) ; cette route ne sert qu'aux liens ouverts sans passer par lui
    { path: '/impression-3d', redirect: '/' },
    // Pages de longue traîne : chaque sujet que l'accueil résume a ici sa page, qui le traite en
    // entier. L'accueil reste le point d'entrée et renvoie vers elles ; elles ne reprennent pas son
    // texte, elles vont plus loin — deux pages qui disent la même chose se disputent la même recherche
    // et n'en gagnent aucune (c'est l'erreur que /impression-3d faisait contre l'accueil).
    // « impression 3D en ligne » : l'intention n'est pas celle de l'accueil. Celui qui cherche ça
    // compare des services avant d'envoyer son fichier quelque part — d'où une page qui décrit la
    // commande de bout en bout et ce à quoi reconnaître un service sérieux, pas une seconde page de
    // vente qui se disputerait la requête de l'accueil.
    { path: '/impression-3d-en-ligne', name: 'enLigne', component: () => import('./pages/ImpressionEnLigne.vue'),
      meta: { titre: 'Impression 3D en ligne : devis immédiat', ecrite: true, article: true, plan: '2026-12-29',
        description: "Faire imprimer un fichier STL en ligne : devis en quelques secondes, prototype, petite série, maquette ou figurine. Les étapes, les délais réels et quoi vérifier." } },
    { path: '/prix-impression-3d', name: 'prix', component: () => import('./pages/PrixImpression3d.vue'),
      meta: { titre: "Prix d'une impression 3D au gramme", ecrite: true, article: true, plan: '2026-12-29',
        description: "Combien coûte une impression 3D ? 0,20 € le gramme de PLA, livraison dès 5 €, sans minimum. Exemples chiffrés et cinq façons de payer sa pièce moins cher." } },
    { path: '/prototype-petite-serie-3d', name: 'prototype', component: () => import('./pages/PrototypePetiteSerie.vue'),
      meta: { titre: 'Prototype et petite série en impression 3D', ecrite: true, article: true, plan: '2026-12-29',
        description: "Prototype 3D à l'unité ou petite série de 1 à 50 pièces, sans moule ni minimum : prix par exemplaire, comparaison avec l'injection et conseils de préparation." } },
    { path: '/figurine-maquette-a-peindre-3d', name: 'figurine', component: () => import('./pages/FigurineAPeindre.vue'),
      meta: { titre: 'Figurine imprimée en 3D à peindre', ecrite: true, article: true, plan: '2026-12-29',
        description: "Fais imprimer ta figurine, ton décor ou ta maquette en PLA blanc ou noir, prêt à peindre : tailles conseillées, ponçage, apprêt, peinture et prix." } },
    { path: '/impression-3d-haute-savoie', name: 'hauteSavoie', component: () => import('./pages/HauteSavoie.vue'),
      meta: { titre: 'Impression 3D en Haute-Savoie (74)', ecrite: true, plan: '2026-12-29',
        description: "Pièces imprimées en 3D en Haute-Savoie et envoyées par colis, à Annecy, Annemasse, Thonon et partout en France. Dépôt du fichier STL et devis en ligne." } },
    { path: '/precision-impression-3d', name: 'precision', component: () => import('./pages/PrecisionImpression3d.vue'),
      meta: { titre: "Précision et tolérances en impression 3D", ecrite: true, article: true, plan: '2026-12-29',
        description: "Tolérances ISO 2768-m, buse de 0,4 mm, couches de 0,20 mm : la précision réelle d'une impression 3D FDM, le jeu à prévoir, et comment dessiner pour l'obtenir." } },
    { path: '/pla-impression-3d', name: 'pla', component: () => import('./pages/PlaImpression3d.vue'),
      meta: { titre: 'PLA en impression 3D : température, résistance', ecrite: true, article: true, plan: '2026-12-29',
        description: "À quelle température le PLA se ramollit, sa résistance, l'extérieur, l'eau, PLA ou PETG : ce que supporte une pièce imprimée en 3D, et quand changer de matière." } },
    { path: '/pieces-de-rechange-3d', name: 'rechange', component: () => import('./pages/PiecesDeRechange.vue'),
      meta: { titre: 'Faire imprimer une pièce de rechange en plastique', ecrite: true, article: true, plan: '2026-12-29',
        description: "Refaire une pièce en plastique cassée ou introuvable par impression 3D : ce qui marche, où trouver le fichier STL, comment mesurer, ce que ça coûte." } },
    { path: '/boitier-sur-mesure-3d', name: 'boitier', component: () => import('./pages/BoitierSurMesure.vue'),
      meta: { titre: 'Boîtier électronique sur mesure imprimé en 3D', ecrite: true, article: true, plan: '2026-12-29',
        description: "Boîtier imprimé en 3D pour ESP32, Arduino, Raspberry Pi ou ta propre carte électronique : épaisseurs, jeux, vis, ventilation, de 1 à 50 exemplaires." } },
    { path: '/projets-iot', name: 'projetsIot', component: () => import('./pages/ProjetsIot.vue'), meta: { titre: 'Création de projets IoT', ecrite: true, article: true, plan: '2026-12-29', description: 'Conception et réalisation d\'objets connectés : boîtier imprimé en 3D, logiciel embarqué, liaison sécurisée et interface de pilotage.' } },
    { path: '/cgv', name: 'cgv', component: () => import('./pages/Cgv.vue'), meta: { titre: 'Conditions générales de vente', ecrite: true, plan: '2026-12-29', description: 'Prix, délais, garanties et droit de rétractation applicables aux commandes d\'impression 3D.' } },
    { path: '/mentions-legales', name: 'mentions', component: () => import('./pages/MentionsLegales.vue'), meta: { titre: 'Mentions légales', ecrite: true, plan: '2026-12-29', description: 'Éditeur du site, hébergeur, propriété intellectuelle et signalement de contenu.' } },
    { path: '/confidentialite', name: 'confidentialite', component: () => import('./pages/Confidentialite.vue'), meta: { titre: 'Confidentialité', ecrite: true, plan: '2026-12-29', description: 'Données recueillies, durées de conservation, destinataires et droits sur tes données.' } },
    // Adresse qui ne correspond à rien : une vraie page « introuvable ». Renvoyer vers l'accueil, comme
    // avant, faisait répondre 200 avec le contenu de l'accueil à un nombre illimité d'adresses — des
    // doublons que la Search Console signale en « soft 404 ». Le serveur répond 404 sur ces adresses
    // (serveur/src/api.js) et cette page est ce que le visiteur voit.
    { path: '/:pathMatch(.*)*', name: 'introuvable', component: () => import('./pages/Introuvable.vue'),
      meta: { titre: 'Page introuvable' } },
];

// Ce que le serveur doit savoir des adresses du site, déduit des routes ci-dessus et de rien d'autre.
// Écrit dans dist/.prefigure/pages.json au build (scripts/prefigurer.js), lu au démarrage par le
// serveur (serveur/src/api.js), qui s'en sert pour répondre 200 ou 404, poser « noindex » et produire
// le plan du site. Avant, trois listes écrites à la main disaient la même chose à trois endroits —
// routeur, serveur, sitemap.xml — et une page ajoutée à l'une manquait aux autres, en silence : elle
// répondait 404, ou arrivait vide, ou n'était annoncée nulle part.
//
//   pages     : tout ce qui doit répondre 200 (les adresses à paramètre sont traitées à part)
//   sansIndex : explorable, mais rien à mettre dans un index (formulaires de compte)
//   ecrites   : pages de contenu, rendues une fois pour toutes au build
//   plan      : pages annoncées dans le plan du site, avec la date de leur dernière mise à jour
export function planDesPages() {
  const fixes = routes.filter((r) => r.component && !r.path.includes(':'));
  return {
    site: SITE,
    pages: fixes.map((r) => r.path),
    sansIndex: fixes.filter((r) => r.meta?.sansIndex).map((r) => r.path),
    ecrites: fixes.filter((r) => r.meta?.ecrite).map((r) => r.path),
    plan: fixes.filter((r) => r.meta?.plan).map((r) => ({ adresse: r.path, maj: r.meta.plan })),
  };
}

// Ce que la page doit annoncer d'elle-même : titre, description, adresse de référence. Une seule
// définition, utilisée aux deux moments où ça compte — pendant la visite (ci-dessous) et à la
// préfiguration au build (scripts/prefigurer.js), qui écrit ces valeurs dans le fichier servi.
// galerie : le magasin à interroger. Passé explicitement au rendu côté serveur, qui en a un par page
// rendue — deux visiteurs servis en même temps ne doivent pas lire les projets l'un de l'autre.
export function enTete(route, galerie = useGalerie()) {
  let { titre, description } = route.meta;
  let image = null;                       // image de partage propre à la page, sinon celle du site
  // Page d'un projet : son titre et sa description sont ceux du projet, pas un libellé générique — deux
  // pages de galerie qui s'annoncent pareil se disputent la même recherche et n'en gagnent aucune.
  if (route.name === 'projet') {
    const p = galerie.parId[route.params.id];
    if (p) {
      titre = `${p.titre}, imprimé en 3D`;
      // la photo de la pièce, quand son auteur en a déposé une : c'est elle qu'on montre en partage,
      // pas l'image générique du site
      if (p.photo) image = { adresse: SITE + p.photo, largeur: p.photo_taille?.[0], hauteur: p.photo_taille?.[1], texte: p.titre };
      // sans photo : la vue dessinée par le serveur, dans sa version fond opaque (les réseaux aplatissent
      // la transparence sur du blanc, où une pièce claire ne se verrait plus)
      else if (p.vue_partage) image = { adresse: SITE + p.vue_partage, largeur: p.vue_partage_taille?.[0],
        hauteur: p.vue_partage_taille?.[1], texte: p.titre };
      description = `${p.titre} : ${nbPieces(p)} pièce${nbPieces(p) > 1 ? 's' : ''} en PLA, `
        + `${grammes(p.poids_g)} g, ${duree(p.duree_s)} d'impression, ${euros(p.prix_matiere_cts)} de matière. `
        + `Projet publié par ${p.auteur}.`;
    }
  }
  return {
    titre: !titre || titre === ACCUEIL.titre ? ACCUEIL.titre : `${titre} · Printable 3D`,
    description: description || ACCUEIL.description,
    // toujours le domaine sans www : les deux servent le même site, une seule adresse doit faire référence
    canonique: SITE + route.path,
    adresse: SITE + route.fullPath,
    image,
  };
}

// Un routeur par rendu. En mémoire côté serveur : il n'y a ni barre d'adresse ni historique à suivre,
// et un routeur partagé entre deux rendus mélangerait leurs pages.
export function creerRouteur({ navigateur = true } = {}) {
  const routeur = createRouter({
    history: navigateur ? createWebHistory() : createMemoryHistory(),
    routes,
    // en haut de la page, sauf si le lien vise une section (« /impression-3d-en-ligne#usages »)
    scrollBehavior: (vers) => (vers.hash ? { el: vers.hash, top: 92 } : { top: 0 }),
  });
  if (!navigateur) return routeur;

  // applique titre, description et adresse de référence après chaque changement de page
  const poser = (selecteur, attribut, valeur) => {
    const el = document.head.querySelector(selecteur);
    if (el) el.setAttribute(attribut, valeur);
  };
  // données structurées de la page : posées à l'arrivée, retirées quand la page suivante n'en a pas
  const poserDonnees = (donnees) => {
    let el = document.getElementById('donnees-page');
    if (!donnees) return el?.remove();
    if (!el) {
      el = document.createElement('script');
      el.type = 'application/ld+json';
      el.id = 'donnees-page';
      document.head.appendChild(el);
    }
    el.textContent = enScript(donnees);
  };
  // Appliquée à chaque changement de page, et de nouveau par la page d'un projet quand ses données
  // arrivent : à ce moment-là seulement, son titre est connu.
  const appliquer = (vers) => {
    const t = enTete(vers);
    document.title = t.titre;
    poser('meta[name="description"]', 'content', t.description);
    poser('meta[property="og:title"]', 'content', t.titre);
    poser('meta[property="og:description"]', 'content', t.description);
    poser('meta[property="og:url"]', 'content', t.adresse);
    if (t.image?.adresse && t.image.largeur) {
      poser('meta[property="og:image"]', 'content', t.image.adresse);
      poser('meta[property="og:image:width"]', 'content', String(t.image.largeur));
      poser('meta[property="og:image:height"]', 'content', String(t.image.hauteur));
      poser('meta[property="og:image:alt"]', 'content', `${t.image.texte}, pièce imprimée en 3D`);
    }
    poser('link[rel="canonical"]', 'href', t.canonique);
    poserDonnees(donneesDePage(vers));
  };
  routeur.afterEach(appliquer);
  routeur.appliquerEnTete = () => appliquer(routeur.currentRoute.value);
  return routeur;
}
