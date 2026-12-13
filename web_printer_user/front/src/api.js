// Appels à l'API client du serveur (/api/client) : JSON, jeton anti-CSRF, erreurs lisibles.

const BASE = '/api/client';
let csrf = '';
export const poserCsrf = (c) => { csrf = c || ''; };

const MESSAGES = {
  identifiants_invalides: 'E-mail ou mot de passe incorrect.',
  email_non_verifie: 'Confirme d\'abord ton adresse e-mail : clique sur le lien reçu par e-mail.',
  trop_de_tentatives: 'Trop d\'essais : réessaie un peu plus tard.',
  trop_de_requetes: 'Trop de requêtes : patiente une minute.',
  non_connecte: 'Connecte-toi pour continuer.',
  lien_invalide: 'Ce lien a expiré ou a déjà servi. Demande-en un nouveau.',
  stl_invalide: 'Ce fichier n\'est pas un STL lisible.',
  stl_attendu: 'Seuls les fichiers .stl sont acceptés.',
  photo_invalide: 'Cette photo n\'est pas lisible : envoie un JPEG, un PNG ou un WebP.',
  photo_trop_grosse: 'Photo trop lourde (4 Mo maximum).',
  photo_attendue: 'Choisis une photo à envoyer.',
  trop_de_photos: 'Trois photos au plus par projet : retires-en une d\'abord.',
  photo_absente: 'Cette photo a déjà été retirée.',
  publication_inconnue: 'Ce projet n\'est plus publié.',
  fichier_trop_gros: 'Fichier trop gros.',
  piece_trop_grande: 'Une pièce est trop grande pour le plateau, bordures comprises : réduis sa taille.',
  reseau: 'Le serveur ne répond pas. Vérifie ta connexion (en développement : le serveur local tourne-t-il ?).',
  paiement_non_configure: 'Le paiement en ligne n\'est pas encore ouvert. Reviens bientôt !',
  paiement_indisponible: 'Le service de paiement ne répond pas. Réessaie dans quelques minutes.',
  // panne de notre côté, que réessayer ne répare pas : ne pas envoyer le client s'acharner sur le bouton
  paiement_refuse: 'Le paiement est bloqué de notre côté : ta carte n\'y est pour rien et rien ne t\'a été débité. '
    + 'Nous sommes prévenus ; ton devis reste valable, réessaie un peu plus tard ou écris-nous.',
  deja_commandee: 'Ce devis est déjà commandé et payé.',
  devis_commande: 'Ce devis est commandé (paiement en cours ou fait) : il ne peut plus être supprimé.',
  devis_invalides: 'Choisis de 1 à 5 devis différents.',
  piece_trop_petite: 'Une pièce fait moins d\'1 mm : augmente son multiplicateur de taille.',
  echelle_invalide: 'Multiplicateur de taille invalide (de 0,001 à 1000).',
  decoupe_en_cours: 'Le devis est en cours de découpe : attends la fin pour le supprimer.',
  devis_pas_pret: 'Ce devis n\'est pas encore prêt.',
  adresse_invalide: 'Adresse incomplète ou invalide.',
  adresse_inconnue: 'Choisis une adresse de livraison.',
  courriel_indisponible: 'Impossible d\'envoyer l\'e-mail pour le moment. Réessaie dans quelques minutes.',
  email_invalide: 'Cette adresse e-mail n\'est pas valide.',
  nom_invalide: 'Indique un nom (80 caractères maximum).',
  origine_refusee: 'Le serveur refuse les requêtes venant de cette adresse (ORIGINE_SITE).',
  trop_de_devis: "3 devis au plus en cours de découpe : attends qu'ils soient prêts.",
  pseudo_invalide: 'Pseudo de 3 à 24 caractères : lettres, chiffres, espaces, point, tiret ou souligné.',
  pseudo_pris: 'Ce pseudo est déjà pris : choisis-en un autre.',
  pseudo_requis: "Choisis d'abord un pseudo (onglet Profil) : il signe tes projets dans la galerie.",
  titre_invalide: 'Donne un titre à ton projet (60 caractères au plus).',
  pas_encore_valide: "Un projet se publie une fois ta commande validée par l'atelier.",
  projet_d_un_autre: 'Ce devis vient de la galerie : seul son auteur peut le publier.',
  projet_inconnu: "Ce projet n'est plus dans la galerie.",
  projet_indisponible: "Ce projet n'est plus disponible.",
  publication_inconnue: 'Publication introuvable.',
  fichier_indisponible: 'Un fichier de ce projet a été supprimé.',
  ancien_mot_de_passe_invalide: 'Mot de passe actuel incorrect.',
  mot_de_passe_invalide: 'Mot de passe incorrect.',
  commande_en_cours: 'Une commande est en cours : attends sa livraison.',
  trop_d_adresses: '20 adresses au plus.',
  imprimante_indisponible: "L'imprimante de ce projet n'est pas disponible pour le moment.",
};

export class ErreurApi extends Error {
  constructor(statut, json) {
    // pas de JSON (ex. relais de Vite vers un serveur arrêté : 500 en texte brut) : le serveur ne répond pas
    const code = json?.erreur || (statut === 0 || statut >= 500 ? 'reseau' : 'erreur');
    super((MESSAGES[code] || code) + (json?.detail && !MESSAGES[code] ? ` : ${json.detail}` : ''));
    this.statut = statut;
    this.code = code;
    this.detail = json?.detail;
  }
}

export async function api(methode, chemin, corps) {
  const options = { method: methode, headers: {}, credentials: 'same-origin' };
  if (methode !== 'GET') options.headers['X-CSRF-Token'] = csrf;
  if (corps instanceof FormData) options.body = corps;
  else if (corps !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(corps);
  }
  let rep;
  try {
    rep = await fetch(BASE + chemin, options);
  } catch {
    throw new ErreurApi(0, { erreur: 'reseau' });
  }
  const json = (rep.headers.get('content-type') || '').includes('json') ? await rep.json() : null;
  if (!rep.ok) throw new ErreurApi(rep.status, json);
  return json;
}

// STL d'une pièce d'un projet de la galerie.
// apercu   : demande le maillage allégé que le serveur garde pour les vignettes, au lieu du fichier complet.
//            L'atelier, lui, prend toujours le vrai fichier : c'est celui-là qu'on imprimera.
// maxOctets: plafond facultatif ; au-delà la lecture est coupée (fichier_trop_gros).
export async function telechargerStlProjet(projetId, n, { apercu = false, maxOctets = 0 } = {}) {
  const chemin = `${BASE}/galerie/${encodeURIComponent(projetId)}/pieces/${n}${apercu ? '/apercu' : ''}`;
  let rep;
  try {
    rep = await fetch(chemin, { credentials: 'same-origin' });
  } catch {
    throw new ErreurApi(0, { erreur: 'reseau' });
  }
  if (!rep.ok) throw new ErreurApi(rep.status, (rep.headers.get('content-type') || '').includes('json') ? await rep.json() : null);
  if (!maxOctets || !rep.body) return rep.arrayBuffer();
  const lecteur = rep.body.getReader();
  const morceaux = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    total += value.length;
    if (total > maxOctets) {
      await lecteur.cancel();
      throw new ErreurApi(413, { erreur: 'fichier_trop_gros' });
    }
    morceaux.push(value);
  }
  const octets = new Uint8Array(total);
  let o = 0;
  for (const m of morceaux) { octets.set(m, o); o += m.length; }
  return octets.buffer;
}

// envoi d'un STL avec la progression (fetch ne la donne pas pour les envois)
export function envoyerStl(fichier, progression) {
  return new Promise((ok, ko) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${BASE}/fichiers`);
    xhr.setRequestHeader('X-CSRF-Token', csrf);
    xhr.upload.onprogress = (e) => e.lengthComputable && progression?.(e.loaded / e.total);
    xhr.onload = () => {
      let json = null;
      try { json = JSON.parse(xhr.responseText); } catch { /* réponse vide */ }
      if (xhr.status >= 200 && xhr.status < 300) ok(json);
      else ko(new ErreurApi(xhr.status, json));
    };
    xhr.onerror = () => ko(new ErreurApi(0, { erreur: 'reseau' }));
    const fd = new FormData();
    fd.append('fichier', fichier, fichier.name);
    xhr.send(fd);
  });
}
