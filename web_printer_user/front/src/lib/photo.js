// Préparer la photo d'un projet avant de l'envoyer : la réduire et la réencoder dans un canevas.
//
// Trois raisons de ne pas envoyer le fichier tel quel :
//  - une photo de téléphone pèse 3 à 8 Mo pour une image affichée sur 700 px ;
//  - elle contient l'EXIF, donc souvent les coordonnées GPS de l'endroit où elle a été prise. Redessiner
//    l'image dans un canevas ne garde que les pixels : il n'y a plus une seule métadonnée à la sortie.
//    (Le serveur nettoie lui aussi, et c'est lui qui fait foi — voir serveur/src/photo.js. Ici c'est
//    d'abord pour éviter que ces octets quittent l'appareil.)
//  - l'EXIF porte aussi l'orientation : un téléphone enregistre souvent l'image couchée avec une étiquette
//    « tourner de 90° ». En la supprimant sans l'appliquer, la photo arriverait de travers. D'où
//    « imageOrientation: from-image » : la rotation est appliquée aux pixels, puis l'étiquette disparaît.

export const COTE_MAX = 1600;          // px : large pour un écran de bureau, sans rapporter 4000 px inutiles
export const POIDS_MAX = 4 * 1024 * 1024;   // doit rester sous la limite du serveur (src/photo.js)

export class PhotoRefusee extends Error {}

/** Fichier choisi par le client -> Blob prêt à envoyer (WebP, côté le plus long <= COTE_MAX). */
export async function preparerPhoto(fichier) {
  if (!fichier || !/^image\/(jpeg|png|webp|heic|heif)$/i.test(fichier.type || '')) {
    throw new PhotoRefusee('Choisis une photo (JPEG, PNG ou WebP).');
  }
  let image;
  try {
    image = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  } catch {
    // Safari refuse le HEIC des iPhone : c'est le seul cas courant où le navigateur ne sait pas décoder
    throw new PhotoRefusee("Ce format n'est pas lisible par ton navigateur. Exporte la photo en JPEG.");
  }
  const facteur = Math.min(1, COTE_MAX / Math.max(image.width, image.height));
  const largeur = Math.max(1, Math.round(image.width * facteur));
  const hauteur = Math.max(1, Math.round(image.height * facteur));
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, largeur, hauteur);
  image.close?.();

  const blob = await new Promise((ok) => toile.toBlob(ok, 'image/webp', 0.82))
    || await new Promise((ok) => toile.toBlob(ok, 'image/jpeg', 0.85));
  if (!blob) throw new PhotoRefusee("Impossible de préparer cette photo.");
  if (blob.size > POIDS_MAX) throw new PhotoRefusee('Photo trop lourde, même réduite.');
  return { blob, largeur, hauteur };
}
