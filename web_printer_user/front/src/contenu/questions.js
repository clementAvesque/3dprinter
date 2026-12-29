// Questions fréquentes de l'accueil, en données plutôt qu'en gabarit.
//
// Deux lecteurs s'en servent, et ils doivent dire exactement la même chose : la page, qui les affiche
// (pages/Impression3d.vue), et les données structurées FAQPage (donnees-structurees.js), que les moteurs
// lisent. Un balisage qui s'écarte du texte visible est une faute aux yeux de Google — et le jour où une
// réponse change, c'est précisément ce qui arriverait si le texte était écrit deux fois.
//
// Ce que ça apporte : pas un résultat enrichi — depuis 2023 Google ne les montre presque plus, sauf aux
// sites publics et de santé. Mais les moteurs de réponse (AI Overviews, ChatGPT, Perplexity) s'appuient
// beaucoup sur ce balisage, et il dit clairement de quoi la page traite.

export const QUESTIONS = [
  {
    q: "Quel format de fichier dois-je envoyer ?",
    r: "Des fichiers STL, jusqu'à 100 Mo chacun. Tu peux en déposer plusieurs d'un coup, ils seront rangés ensemble sur le plateau.",
  },
  {
    q: "Et si ma pièce est trop grande ?",
    r: "L'atelier te le dit immédiatement et te propose la taille maximale qui tient sur le plateau. Au-delà, il faut découper la pièce en plusieurs morceaux à assembler.",
  },
  {
    q: "Puis-je commander une seule pièce ?",
    r: "Oui, il n'y a aucun minimum de commande. Une pièce de deux grammes coûte quarante centimes de matière.",
  },
  {
    q: "Combien coûte une impression 3D ?",
    r: "0,20 € par gramme de PLA, plus la livraison à partir de 5 €. Une pièce de dix grammes revient donc à 2 € de matière, soit 7 € livrée. Le prix exact s'affiche après la découpe de ton fichier, avant tout paiement.",
  },
  {
    q: "Livres-tu partout en France ?",
    r: "La livraison se fait en France uniquement pour l'instant, avec un numéro de suivi. Son prix dépend du poids du colis : de 5 € jusqu'à 250 g à 10 € pour 2 kg.",
  },
  {
    q: "Peux-tu imprimer un prototype, une figurine ou une petite série ?",
    r: "Oui, à partir de ton fichier STL et dans la limite de 250 × 250 × 260 mm : de 1 à 50 exemplaires par fichier, au même prix au gramme. Tout est imprimé en PLA par dépôt de filament, donc les couches restent visibles de près sur une figurine très détaillée.",
  },
  {
    q: "Dans quelles couleurs imprimes-tu ?",
    r: "En PLA blanc ou noir. Les pièces sont livrées brutes, sans peinture, ce qui permet de les garder unies ou de les peindre soi-même.",
  },
  {
    q: "Je n'ai pas de fichier 3D, peux-tu le dessiner ?",
    r: "Non, j'imprime des fichiers existants. Tu peux trouver des milliers de modèles gratuits dans les catalogues publics, ou faire dessiner ta pièce puis déposer ici le fichier STL.",
  },
  {
    q: "Mes fichiers sont-ils conservés ?",
    r: "Trente jours s'ils ne sont jamais commandés, deux ans s'ils le sont, pour pouvoir réimprimer. Ils ne servent qu'à exécuter tes commandes et ne sont transmis à personne : voir la page confidentialité.",
  },
  {
    q: "Y a-t-il des pièces que tu refuses ?",
    r: "Les armes et leurs éléments, les modèles protégés sans autorisation, les pièces destinées à contrefaire un produit, et tout ce qui touche aux aliments — couverts, vaisselle, pailles, moules. Une pièce imprimée par dépôt de filament ne peut pas être rendue sanitaire : les sillons entre les couches retiennent les bactéries et résistent au lavage.",
  },
];
