// Mises en forme partagées par les pages de la galerie. Elles doivent donner le même résultat sur le
// serveur (qui rend ces pages) et dans le navigateur (qui les reprend) : rien qui dépende de la machine,
// donc ni toLocaleString ni fuseau horaire — deux sources d'écarts entre les deux rendus.
export const euros = (cts) => (cts == null ? '—' : `${(cts / 100).toFixed(2).replace('.', ',')} €`);

export const grammes = (g) => `${Math.round(g * 10) / 10}`.replace('.', ',');

export const duree = (s) => {
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
};

export const dimensions = (mm) => mm.map((v) => `${Math.round(v * 10) / 10}`.replace('.', ',')).join(' × ');

// AAAA-MM-JJ en UTC : la même chaîne partout, et c'est le format attendu par les données structurées
export const jour = (ms) => new Date(ms).toISOString().slice(0, 10);

export const enFrancais = (ms) => {
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre',
    'octobre', 'novembre', 'décembre'];
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

// nombre total de pièces d'un projet, quantités comprises
export const nbPieces = (projet) => projet.pieces.reduce((t, x) => t + x.quantite, 0);

// la plus grande pièce du projet : celle qui donne son encombrement
export const plusGrande = (projet) => projet.pieces
  .reduce((m, x) => (Math.max(...x.dims_mm) > Math.max(...m) ? x.dims_mm : m), [0, 0, 0]);
