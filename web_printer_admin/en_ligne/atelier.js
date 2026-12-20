// Atelier du gérant : déposer ses propres STL, les voir en 3D, les faire découper, les publier dans la
// galerie du site.
//
// La découpe se fait sur le serveur, celui-là même qui découpe les devis des clients : son image porte
// OrcaSlicer (voir le Dockerfile, ORCA_CMD). La page marche donc depuis n'importe quel panneau, hébergé
// en ligne comme servi d'ici ; il n'y a rien à lancer sur la machine du gérant. Si le serveur visé n'a
// pas Orca, il le dit (409 orca_absent) et la page l'affiche au lieu de laisser un devis dormir.
//
// Le reste n'a rien de particulier : un objet de l'atelier est un devis d'un client « maison » (voir
// serveur/src/boutique.js, section « atelier du gérant »), découpé par la file d'Orca comme les autres,
// et sa publication est une ligne de `publications` comme celle d'un client. Les photos du projet se
// déposent depuis l'onglet « Galerie du site » de boutique.html, qui liste toutes les publications.

import { apercuStlDans } from './apercu-stl.js';
import { ouvrirPlateauAtelier } from './agencement.js';

const B = (chemin) => `/boutique${chemin}`;
let etat = null;              // /boutique/atelier/etat
let fichiers = [];
let objets = [];
let vue = null;               // aperçu 3D du STL (créé au premier clic)
let vuFichier = null;         // fichier affiché en 3D
let minuteur = 0;             // rafraîchissement tant qu'une découpe est en cours

const euros = (cts) => (cts == null ? '—' : `${(cts / 100).toFixed(2).replace('.', ',')} €`);
const el = (tag, classe, texte) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte != null) e.textContent = texte;
  return e;
};
const bouton = (texte, classe, action) => {
  const b = el('button', classe, texte);
  b.type = 'button';
  b.onclick = action;
  return b;
};
const ligneVide = (colonnes, texte) => {
  const tr = el('tr');
  const td = el('td', 'muted', texte);
  td.colSpan = colonnes;
  tr.append(td);
  return tr;
};

// ---------------------------------------------------------------- état du serveur

// Rend false quand l'atelier n'a pas pu s'ouvrir : le démarrage s'arrête alors là, au lieu d'enchaîner
// trois requêtes qui échoueront pour la même raison et trois messages qui disparaissent.
async function chargerEtat() {
  const r = await api('GET', B('/atelier/etat'));
  if (!r.ok) {
    // Le serveur visé ne connaît pas ces routes : il tourne sur une version qui n'a pas l'atelier. Ça
    // n'a rien à voir avec un réglage à corriger ici, et un « route_inconnue » tout nu envoyait
    // chercher la panne au mauvais endroit (deux fois, 17 et 18/12). Dit en clair, et qui reste affiché.
    const vieux = r.json?.erreur === 'route_inconnue';
    $('a-alerte').textContent = vieux
      ? 'Ce serveur ne connaît pas l’atelier : il tourne sur une version qui ne l’a pas encore. '
        + 'C’est l’API que ce panneau interroge qu’il faut mettre à jour, pas cette page.'
      : `L’atelier n’a pas pu s’ouvrir : ${texteErreur(r.json)}`;
    $('a-alerte').hidden = false;
    // et on retire les trois sections : des tableaux vides et des boutons qui ne peuvent rien faire
    // donnent à croire que la page est cassée, alors que c'est le serveur qui ne suit pas
    for (const sec of document.querySelectorAll('#a-atelier section.card')) sec.hidden = true;
    return false;
  }
  etat = r.json;
  $('a-pseudo').textContent = etat.pseudo || '(aucun pseudo)';

  const select = $('a-imprimante');
  select.replaceChildren(...etat.imprimantes.map((i) => {
    const o = el('option', null, `${i.nom} · ${i.plateau_mm.join(' × ')} mm`);
    o.value = i.id;
    return o;
  }));

  // Deux raisons de ne pas pouvoir aller au bout, dites franchement plutôt que laissées à deviner :
  // OrcaSlicer absent de ce serveur (le devis dormirait en « attente »), ou pseudo déjà pris par un
  // client (la galerie écarte les publications sans auteur signé).
  const soucis = [];
  if (!etat.decoupe.possible) {
    soucis.push(`OrcaSlicer n'est pas configuré sur ce serveur (${etat.decoupe.reglage}) : rien ne peut être `
      + 'découpé, donc rien ne peut être publié. Tu peux déposer tes fichiers et les regarder en attendant.');
  }
  if (!etat.publication_possible) {
    soucis.push('Le pseudo de l\'atelier est déjà pris par un client : les objets publiés ne s\'afficheraient '
      + 'pas dans la galerie. Change boutique.pseudoMaison dans la configuration du serveur.');
  }
  $('a-alerte').textContent = soucis.join(' ');
  $('a-alerte').hidden = !soucis.length;
  return true;
}

// ---------------------------------------------------------------- fichiers déposés

async function chargerFichiers() {
  const r = await api('GET', B('/atelier/fichiers'));
  if (!r.ok) return toast(`Fichiers : ${texteErreur(r.json)}`, true);
  fichiers = r.json || [];
  afficherFichiers();
  afficherChoix();
}

function afficherFichiers() {
  const corps = $('t-fichiers');
  if (!fichiers.length) return corps.replaceChildren(ligneVide(5, 'Aucun fichier déposé.'));
  corps.replaceChildren(...fichiers.map((f) => {
    const tr = el('tr', f.id === vuFichier ? 'cliquable choisie' : 'cliquable');
    tr.append(el('td', 'titre-fichier', f.nom.replace(/\.stl$/i, '')),
      el('td', 'mono', f.dims_mm.map((v) => Math.round(v * 10) / 10).join(' × ')),
      el('td', 'mono', String(f.triangles)),
      el('td', 'mono', String(f.objets)));
    const actions = el('td');
    // un fichier qui sert à un objet ne s'efface pas : le serveur refuse, autant ne pas le proposer
    if (!f.objets) actions.append(bouton('Supprimer', 'fantome', (ev) => { ev.stopPropagation(); supprimerFichier(f); }));
    tr.append(actions);
    tr.addEventListener('click', () => montrer(f));
    return tr;
  }));
}

async function montrer(f) {
  vuFichier = f.id;
  afficherFichiers();
  vue ||= apercuStlDans($('a-vue'));
  await vue.montrer(`${API}${B(`/atelier/fichiers/${f.id}/stl`)}`);
}

async function supprimerFichier(f) {
  const r = await api('DELETE', B(`/atelier/fichiers/${f.id}`));
  if (!r.ok) return toast(texteErreur(r.json), true);
  if (vuFichier === f.id) { vue?.vider(); vuFichier = null; }
  toast(`${f.nom} supprimé`);
  chargerFichiers();
}

// ---------------------------------------------------------------- envoi

$('a-fichiers').addEventListener('change', async (ev) => {
  const choisis = [...ev.target.files];
  ev.target.value = '';                       // le même fichier peut être redéposé juste après
  if (!choisis.length) return;
  const compteur = $('a-envoi');
  let envoyes = 0;
  // un fichier par requête (le serveur n'en prend qu'un) : l'un peut échouer sans emporter les autres
  for (const fichier of choisis) {
    compteur.textContent = `envoi ${envoyes + 1} / ${choisis.length}…`;
    if (etat && fichier.size > etat.stl_max_octets) {
      toast(`${fichier.name} : ${Math.round(fichier.size / 1048576)} Mo, maximum ${Math.round(etat.stl_max_octets / 1048576)} Mo`, true);
      continue;
    }
    const corps = new FormData();
    corps.append('fichier', fichier, fichier.name);
    const r = await api('POST', B('/atelier/fichiers'), corps);
    if (r.ok) envoyes++;
    else toast(`${fichier.name} : ${texteErreur(r.json)}`, true);
  }
  compteur.textContent = envoyes ? `${envoyes} fichier(s) déposé(s)` : '';
  await chargerFichiers();
  // le dernier déposé est celui qu'on veut voir
  if (envoyes && fichiers[0]) montrer(fichiers[0]);
});

// ---------------------------------------------------------------- choix des pièces du plateau

// Une ligne par fichier : cochée, elle part sur le plateau avec sa quantité, son multiplicateur de taille
// et sa bascule. La bascule choisit la face posée (donc la hauteur et les supports) ; la place sur le
// plateau, elle, est rangée par Orca — ce n'est pas une plaque de reprise.
function afficherChoix() {
  const hote = $('a-choix');
  if (!fichiers.length) return hote.replaceChildren(el('p', 'muted small', 'Dépose d\'abord un fichier.'));
  hote.replaceChildren(...fichiers.map((f) => {
    const ligne = el('label', 'atelier-piece');
    const coche = el('input');
    coche.type = 'checkbox';
    coche.dataset.fichier = f.id;
    coche.addEventListener('change', () => { oublierPlateau(); majBouton(); });
    // `intitule` n'est pas une politesse d'accessibilite : le champ du nombre d'exemplaires portait un
    // « × » seul, entre « taille » et « ° bascule ». Un symbole nu au milieu de deux champs nommes ne se
    // lit pas — on peut avoir la page sous les yeux sans voir qu'on peut demander dix exemplaires. Le
    // mot est donc ecrit, et chaque champ dit au survol ce qu'il regle et entre quelles bornes.
    const nombre = (classe, valeur, min, max, pas, suffixe, intitule) => {
      const bloc = el('span', 'atelier-champ');
      const input = el('input');
      input.type = 'number';
      input.className = classe;
      input.value = valeur;
      input.min = min;
      input.max = max;
      input.step = pas;
      input.title = intitule;
      input.setAttribute('aria-label', intitule);
      // quantite, taille ou bascule changee : les places posees ne correspondent plus a ces pieces-la
      input.addEventListener('change', oublierPlateau);
      bloc.append(input, el('span', 'muted small', suffixe));
      return bloc;
    };
    ligne.append(coche, el('span', 'grow', f.nom.replace(/\.stl$/i, '')),
      nombre('q', 1, 1, 50, 1, 'exemplaires', "Nombre d'exemplaires a imprimer (1 a 50)"),
      nombre('e', 1, 0.001, 1000, 0.1, 'taille', 'Facteur de taille (1 = la taille du fichier)'),
      nombre('b', 0, -360, 360, 90, '° bascule', 'Bascule en degres : choisit la face posee sur le plateau'));
    return ligne;
  }));
  majBouton();
}

const cochees = () => [...$('a-choix').querySelectorAll('input[type=checkbox]:checked')]
  .map((c) => c.closest('.atelier-piece'));

function majBouton() {
  const n = cochees().length;
  const b = $('a-decouper');
  b.disabled = !n || !etat?.decoupe.possible;
  const pose = plateau && plateau.signature === signature();
  b.textContent = (n > 1 ? `Découper ${n} pièces` : 'Découper') + (pose ? ' (plateau posé)' : '');
  $('a-plateau').disabled = !n;
  $('a-plateau').textContent = pose ? 'Revoir le plateau…' : 'Poser sur le plateau…';
}

// Plateau posé à la main : ce que l'éditeur 3D a rendu pour la sélection courante, et la sélection
// pour laquelle il l'a rendu. Cocher ou décocher une pièce, changer une quantité ou une taille le
// périme — les places ne voudraient plus rien dire, et le serveur les refuserait.
let plateau = null;

const signature = () => cochees().map((l) => [
  l.querySelector('input[type=checkbox]').dataset.fichier,
  l.querySelector('.q').value, l.querySelector('.e').value, l.querySelector('.b').value,
].join(':')).join('|');

function oublierPlateau() {
  if (!plateau) return;
  plateau = null;
  majBouton();
}

// les pièces cochées, telles que le serveur et l'éditeur de plateau les attendent
const pieceDe = (l) => ({
  fichier_id: l.querySelector('input[type=checkbox]').dataset.fichier,
  quantite: Number(l.querySelector('.q').value) || 1,
  echelle: Number(l.querySelector('.e').value) || 1,
  bascule_deg: Number(l.querySelector('.b').value) || 0,
});

$('a-plateau').addEventListener('click', async () => {
  const lignes = cochees();
  if (!lignes.length) return;
  const imp = etat.imprimantes.find((i) => i.id === $('a-imprimante').value);
  if (!imp) return toast('Choisis une machine : c\'est son plateau qu\'on pose.', true);
  const b = $('a-plateau');
  b.disabled = true;
  try {
    // l'éditeur parle en « piece_id » : ici ce sont les fichiers déposés, le devis n'existe pas encore
    const choix = await ouvrirPlateauAtelier({
      plateau_mm: imp.plateau_mm, marge_mm: etat.marge_mm ?? 10,
      pieces: lignes.map((l) => {
        const p = pieceDe(l);
        return { piece_id: p.fichier_id, nom: l.querySelector('.grow').textContent,
          quantite: p.quantite, echelle: p.echelle, rotation_deg: 0, bascule_deg: p.bascule_deg };
      }),
    });
    if (!choix) return;                                   // annulé : on garde ce qu'il y avait
    if (choix.automatique) {
      oublierPlateau();
      return toast('Orca rangera le plateau lui-même.');
    }
    plateau = { signature: signature(), places: choix.agencement };
    majBouton();
    toast('Plateau posé : la découpe gardera les pièces là où tu les as mises.');
  } finally {
    b.disabled = false;
  }
});

$('a-decouper').addEventListener('click', async () => {
  const lignes = cochees();
  if (!lignes.length) return;
  // plateau posé à la main : une place par exemplaire, dans l'ordre des pièces. Périmé dès que la
  // sélection a bougé (voir oublierPlateau) : on découpe alors comme avant, Orca range.
  const pose = plateau && plateau.signature === signature() ? plateau.places : null;
  const pieces = lignes.map((l) => {
    const p = pieceDe(l);
    if (pose) p.places = pose.filter((q) => q.piece_id === p.fichier_id).map(({ x, y, rot }) => ({ x, y, rot }));
    return p;
  });
  const b = $('a-decouper');
  b.disabled = true;
  const r = await api('POST', B('/atelier/objets'), { imprimante_id: $('a-imprimante').value,
    remplissage_pct: Number($('a-remplissage').value) || 15, pieces });
  b.disabled = false;
  if (!r.ok) return toast(texteErreur(r.json), true);
  toast(`Objet ${r.json.ref} en file de découpe${pose ? ', plateau gardé tel quel' : ''}`);
  plateau = null;
  for (const l of lignes) l.querySelector('input[type=checkbox]').checked = false;
  majBouton();
  chargerObjets();
  chargerFichiers();        // les fichiers partis sur le plateau ne s'effacent plus : la liste doit le montrer
});

// ---------------------------------------------------------------- objets

const ETATS = {
  attente: ['En file de découpe', 'warn'], decoupe: ['Découpe en cours', 'accent'],
  pret: ['Découpé', 'ok'], erreur: ['Échec de la découpe', 'danger'],
};

async function chargerObjets() {
  const r = await api('GET', B('/atelier/objets'));
  if (!r.ok) return toast(`Objets : ${texteErreur(r.json)}`, true);
  objets = r.json || [];
  afficherObjets();
  // tant qu'une découpe tourne, la page se remet à jour toute seule (la file d'Orca est lente)
  clearTimeout(minuteur);
  if (objets.some((o) => ['attente', 'decoupe'].includes(o.statut))) minuteur = setTimeout(chargerObjets, 3000);
}

function afficherObjets() {
  const corps = $('t-objets');
  if (!objets.length) return corps.replaceChildren(ligneVide(8, 'Aucun objet : coche des pièces et découpe.'));
  corps.replaceChildren(...objets.map((o) => {
    const tr = el('tr');
    const nom = el('td');
    nom.append(el('b', null, o.publication?.titre || o.pieces.map((p) => p.nom.replace(/\.stl$/i, '')).join(', ')),
      el('span', 'muted small mono', ` ${o.ref}`));
    const etatTd = el('td');
    const [texte, couleur] = ETATS[o.statut] || [o.statut, 'warn'];
    etatTd.append(el('span', `statut ${couleur}`, texte));
    // avancement estimé pendant la découpe (src/orca.js : Orca ne dit rien en ligne de commande)
    if (o.statut === 'decoupe' && o.progression) {
      etatTd.append(el('span', 'muted small', ` ${duree(o.progression.depuis_s)} / ~${duree(o.progression.estimee_s)}`));
    } else if (o.statut === 'attente' && o.progression?.avant) {
      etatTd.append(el('span', 'muted small', ` ${o.progression.avant} devant`));
    } else if (o.statut === 'erreur' && o.erreur) {
      etatTd.append(el('p', 'small erreur', o.erreur));
    }
    // dit pourquoi les pièces sont là où elles sont : c'est le gérant qui les a posées, pas Orca
    if (o.plateau_a_la_main) etatTd.append(el('span', 'muted small', ' · plateau posé à la main'));

    // sur la machine : le gcode envoyé dans « perso/ », qu'on relance depuis la page Imprimer
    const machine = el('td');
    if (o.fichier_machine) {
      const lien = el('a', 'lien', o.fichier_machine.replace(/^perso\//, ''));
      lien.href = 'index.html';
      lien.title = `${o.fichier_machine} sur l'imprimante : ouvre la page Imprimer pour la lancer`;
      machine.append(lien);
    } else {
      machine.append(el('span', 'muted small', '—'));
    }

    const galerie = el('td');
    if (o.publication) {
      const lien = el('a', 'lien', o.publication.visible ? 'Voir sur le site' : 'Publié, non visible');
      lien.href = o.publication.adresse_publique;
      lien.target = '_blank';
      lien.rel = 'noreferrer';
      galerie.append(lien);
      if (o.publication.choisie) galerie.append(el('span', 'muted small', ` · repris ${o.publication.choisie} fois`));
    } else {
      galerie.append(el('span', 'muted small', '—'));
    }

    const actions = el('td', 'row');
    if (o.statut === 'pret') {
      actions.append(bouton(o.fichier_machine ? 'Renvoyer' : 'Envoyer à l\'imprimante', 'primaire', (ev) => envoyer(o, ev.target)));
      const gcode = el('a', 'lien', 'gcode');
      gcode.href = `${API}${B(`/atelier/objets/${o.id}/gcode`)}`;
      gcode.title = 'Télécharger le gcode découpé';
      actions.append(gcode);
      actions.append(bouton(o.publication ? 'Renommer' : 'Publier', 'fantome', () => ouvrirPublication(o)));
    }
    if (o.publication) {
      const retire = !!o.publication.retiree_le;
      actions.append(bouton(retire ? 'Remettre' : 'Retirer', 'fantome', () => retirer(o, !retire)));
    }
    actions.append(bouton('Supprimer', 'danger', () => supprimerObjet(o)));

    tr.append(nom, etatTd, el('td', 'mono', o.poids_g == null ? '—' : `${arrondi(o.poids_g, 1)} g`),
      el('td', 'mono', duree(o.duree_s)), el('td', 'mono', euros(o.prix_matiere_cts)), machine, galerie, actions);
    return tr;
  }));
}

// Envoi du gcode dans « perso/ » sur l'imprimante : l'objet rejoint les fichiers de la machine et se
// lance depuis la page Imprimer. Pas de file d'attente côté serveur, à la différence des plaques :
// si l'agent n'est pas là, ça échoue et le dit, et on rappuie.
async function envoyer(o, b) {
  b.disabled = true;
  b.textContent = 'envoi…';
  const r = await api('POST', B(`/atelier/objets/${o.id}/envoyer`));
  if (!r.ok) {
    b.disabled = false;
    afficherObjets();
    return toast(texteErreur(r.json), true);
  }
  toast(`Envoyé sur l'imprimante : ${r.json.fichier_machine}`);
  chargerObjets();
}

// retirer de la galerie sans rien effacer, ou l'y remettre : la route de modération, celle qui sert
// déjà pour les projets des clients
async function retirer(o, retire) {
  const r = await api('POST', B(`/publications/${o.publication.id}/retrait`), { retire });
  if (!r.ok) return toast(texteErreur(r.json), true);
  toast(retire ? 'Retiré de la galerie' : 'Remis dans la galerie');
  chargerObjets();
}

async function supprimerObjet(o) {
  const r = await api('DELETE', B(`/atelier/objets/${o.id}`));
  if (!r.ok) return toast(texteErreur(r.json), true);
  toast(`Objet ${o.ref} supprimé (les fichiers déposés restent)`);
  chargerObjets();
  chargerFichiers();
}

// ---------------------------------------------------------------- publication

function ouvrirPublication(o) {
  const d = $('publier');
  $('pub-titre').textContent = o.publication ? 'Renommer dans la galerie' : 'Publier dans la galerie';
  $('pub-nom').value = o.publication?.titre || o.pieces[0]?.nom.replace(/\.stl$/i, '').slice(0, 60) || '';
  $('pub-partage').checked = o.publication ? !!o.publication.partage_stl : true;
  $('pub-erreur').hidden = true;
  const envoyer = async (ev) => {
    ev.preventDefault();
    const r = await api('POST', B(`/atelier/objets/${o.id}/publier`),
      { titre: $('pub-nom').value.trim(), partage_stl: $('pub-partage').checked });
    if (!r.ok) {
      $('pub-erreur').textContent = texteErreur(r.json);
      $('pub-erreur').hidden = false;
      return;
    }
    nettoyer();
    d.close();
    toast(r.json.publication?.visible ? 'Publié : il est dans la galerie du site' : 'Publié (pas encore visible)');
    chargerObjets();
  };
  const nettoyer = () => {
    $('pub-form').removeEventListener('submit', envoyer);
    $('pub-annuler').removeEventListener('click', fermer);
  };
  const fermer = () => { nettoyer(); d.close(); };
  $('pub-form').addEventListener('submit', envoyer);
  $('pub-annuler').addEventListener('click', fermer);
  d.showModal();
  $('pub-nom').focus();
}

// ---------------------------------------------------------------- démarrage

$('a-atelier').hidden = false;
chargerEtat().then((ok) => (ok ? Promise.all([chargerFichiers(), chargerObjets()]) : null));
