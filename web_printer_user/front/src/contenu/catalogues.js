// Catalogues publics de modèles 3D, pour le visiteur qui arrive sans fichier.
//
// Une seule liste, utilisée à deux endroits : la fenêtre « Où trouver des modèles 3D » de l'atelier
// (components/PopupModeles.vue) et la page des pièces de rechange (pages/PiecesDeRechange.vue). Deux
// listes finiraient par ne plus dire la même chose, et la page lue par les moteurs de recherche
// citerait des sites que l'atelier ne propose plus.
//
// Rien n'est chargé depuis ces sites : la politique de sécurité du serveur n'autorise que ses propres
// fichiers, images comprises. Ce sont de simples liens.
export const CATALOGUES = [
  { nom: 'Printables', hote: 'printables.com', url: 'https://www.printables.com/',
    quoi: 'Le catalogue de Prusa : modèles gratuits, bien décrits et souvent éprouvés par la communauté.' },
  { nom: 'MakerWorld', hote: 'makerworld.com', url: 'https://makerworld.com/',
    quoi: 'Le catalogue de Bambu Lab : très fourni, entièrement gratuit, beaucoup de nouveautés.' },
  { nom: 'Thingiverse', hote: 'thingiverse.com', url: 'https://www.thingiverse.com/',
    quoi: 'Le plus ancien et le plus gros : on y trouve de tout, gratuitement.' },
];
