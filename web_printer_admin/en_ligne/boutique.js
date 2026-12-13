// Page Boutique (admin) : commandes des clients (valider, refuser = rembourser, expédier, bon de colis),
// plaques à imprimer, factures et clients. Données : /api/v1/boutique (comptes admin seulement).
// Une commande payée n'apporte que du gcode, découpé par le serveur (OrcaSlicer) : jamais de fichier
// envoyé par le navigateur d'un client.

import { Apercu3D } from './apercu3d.js';
import { brancherApercuStl } from './apercu-stl.js';
import { ouvrirAgencement } from './agencement.js';

const STATUTS = {
  en_attente_paiement: ['attente paiement', ''], abandonnee: ['abandonnée', ''], payee: ['à valider', 'warn'],
  validee: ['validée · envoi à l\'imprimante', 'accent'], dans_un_lot: ['en attente d\'impression', 'accent'],
  en_impression: ['en cours d\'impression', 'accent'], suspendue: ['suspendue', 'warn'], imprimee: ['imprimée · à expédier', 'ok'],
  expediee: ['envoyée', 'ok'], livree: ['livrée', 'ok'], remboursee: ['remboursée', 'danger'],
};
const STATUTS_PLAQUE = {
  a_envoyer: ['à envoyer à l\'imprimante', 'warn'], a_faire: ['à faire', 'accent'], en_impression: ['en cours d\'impression', 'accent'],
  imprimee: ['imprimée · à valider', 'warn'], validee: ['validée', 'ok'], annulee: ['annulée', ''],
};
const euros = (cts) => (cts == null ? '—' : `${(cts / 100).toFixed(2).replace('.', ',')} €`);
const date = (ms) => (ms ? new Date(ms).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const jours = (ms) => (ms ? Math.ceil((ms - Date.now()) / 864e5) : null);
const mm = (v) => `${Math.round(v * 10) / 10}`.replace('.', ',');
const echapper = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const B = (chemin) => `/boutique${chemin}`;

let ouverte = null;

// ---------------------------------------------------------------- résumé

async function chargerResume() {
  const r = await api('GET', B('/resume'));
  if (!r.ok) return toast(texteErreur(r.json), true);
  const d = r.json;
  $('r-valider').textContent = d.a_valider;
  $('r-retard').textContent = d.en_retard_objectif;
  $('r-devis').textContent = d.devis_en_attente;
  $('r-clients').textContent = d.clients;
  const alertes = [];
  if (!d.paiement_configure) alertes.push('Stripe n\'est pas encore branché : refus et remboursements automatiques sont en attente.');
  if (d.paiement_mode === 'test') alertes.push('Stripe est en mode test : les paiements sont fictifs (carte 4242…).');
  if (d.courriel === 'journal') alertes.push('Aucun service d\'e-mail : les e-mails sont seulement écrits dans les logs du serveur.');
  if (d.essais) {
    alertes.push(`${d.essais} commande${d.essais > 1 ? 's' : ''} d'essai (avant le paiement réel) : rangée`
      + `${d.essais > 1 ? 's' : ''} et toujours en base — filtre « Essais » pour les revoir.`);
  }
  $('r-alertes').hidden = !alertes.length;
  $('r-alertes').textContent = alertes.join(' ');
}

// ---------------------------------------------------------------- onglets

const chargeurs = { commandes: chargerCommandes, plaques: chargerPlaques, factures: chargerFactures,
  clients: chargerClients, galerie: chargerGalerie };
let onglet = 'commandes';
document.querySelectorAll('[data-onglet]').forEach((b) => b.addEventListener('click', () => {
  onglet = b.dataset.onglet;
  document.querySelectorAll('[data-onglet]').forEach((x) => x.classList.toggle('actif', x === b));
  for (const nom of Object.keys(chargeurs)) $(`o-${nom}`).hidden = nom !== onglet;
  chargeurs[onglet]();
}));

function remplir(tbody, lignes, vide, colonnes) {
  const t = $(tbody);
  t.innerHTML = lignes.length ? '' : `<tr><td colspan="${colonnes}" class="muted">${vide}</td></tr>`;
  for (const l of lignes) t.appendChild(l);
}

function ligne(cellules) {
  const tr = document.createElement('tr');
  tr.innerHTML = cellules.join('');
  return tr;
}

// ---------------------------------------------------------------- commandes

async function chargerCommandes() {
  const statut = $('filtre-statut').value;
  // « essai » n'est pas un statut : ce sont les commandes d'avant le paiement réel, rangées à part
  const quoi = statut === 'essai' ? '?essai=1' : (statut ? `?statut=${statut}` : '');
  const r = await api('GET', B(`/commandes${quoi}`));
  if (!r.ok) return toast(texteErreur(r.json), true);
  remplir('t-commandes', r.json.map((c) => {
    const [txt, ton] = STATUTS[c.statut] || [c.statut, ''];
    const limite = c.statut === 'payee' ? c.validation_limite_le : c.envoi_limite_le;
    const j = ['payee', 'validee', 'dans_un_lot', 'en_impression', 'suspendue', 'imprimee'].includes(c.statut) ? jours(limite) : null;
    const tr = ligne([`<td>${c.id}</td>`, `<td class="nom">${echapper(c.client.nom)}<br><span class="muted small">${echapper(c.client.email)}</span></td>`,
      `<td>${c.nb_pieces}</td>`, `<td>${euros(c.total_cts)}</td>`, `<td><span class="statut ${ton}">${txt}</span></td>`,
      `<td>${j == null ? '—' : `<span class="${j <= 2 ? 'statut danger' : ''}">${j} j</span>`}</td>`]);
    tr.className = 'cliquable';
    tr.onclick = () => ouvrirCommande(c.id);
    return tr;
  }), 'Aucune commande ici.', 6);
}

$('filtre-statut').addEventListener('change', chargerCommandes);
$('rafraichir').addEventListener('click', () => { chargerResume(); chargeurs[onglet](); });

async function ouvrirCommande(id) {
  const r = await api('GET', B(`/commandes/${id}`));
  if (!r.ok) return toast(texteErreur(r.json), true);
  const c = r.json;
  ouverte = c;
  const [txt] = STATUTS[c.statut] || [c.statut];
  $('c-titre').textContent = `Commande n° ${c.id}${c.ref ? ` · réf. client ${c.ref}` : ''}`;
  $('c-statut').textContent = txt;
  $('c-total').textContent = euros(c.total_cts);
  $('c-paye').textContent = date(c.paye_le);
  const limite = c.statut === 'payee' ? c.validation_limite_le : c.envoi_limite_le;
  $('c-echeance').textContent = limite ? `${date(limite)} (${jours(limite)} j)` : '—';
  $('c-client').textContent = `${c.client.nom} · ${c.client.email}`;
  const a = c.livraison_adresse || {};
  // remise en main propre : l'adresse est restée dans la commande, mais il n'y a rien à poster. Dit ici,
  // là où on lit l'adresse avant de faire le colis, et pas dans un coin de la page.
  $('c-adresse').textContent = (c.main_propre ? 'REMISE EN MAIN PROPRE — ne rien expédier · ' : '')
    + [c.livraison_nom, a.ligne1, a.ligne2, `${a.code_postal || ''} ${a.ville || ''}`.trim(), a.pays].filter(Boolean).join(', ');
  $('c-adresse').classList.toggle('main-propre', !!c.main_propre);
  const rg = c.devis.reglages;
  // seul réglage du client ; le reste vient du profil Orca du serveur (ISO 2768-m)
  $('c-reglages').textContent = `Remplissage ${rg.remplissage_pct} %`;
  // un bloc par devis (commande groupée : plusieurs devis = plusieurs plateaux, une seule livraison)
  const liste = c.devis_liste?.length ? c.devis_liste : [c.devis];
  const payee = !['en_attente_paiement', 'abandonnee'].includes(c.statut);
  const ul = $('c-pieces');
  ul.innerHTML = '';
  for (const d of liste) {
    const li = document.createElement('li');
    li.className = 'devis-commande';
    const titre = document.createElement('div');
    titre.className = 'row';
    const b = document.createElement('button');
    b.className = 'fantome';
    b.textContent = `Devis n° ${d.id}${d.ref ? ` · ${d.ref}` : ''}`;
    b.title = 'voir son gcode en 3D';
    b.disabled = !payee || d.statut !== 'pret';
    b.onclick = () => voirGcode(c, d.id);
    const infos = document.createElement('span');
    infos.className = 'muted small';
    infos.textContent = d.poids_g == null ? '' : `${mm(d.poids_g)} g · ${d.nb_couches} couches · ${duree(d.duree_s)}`;
    titre.append(b, infos);
    if (payee && d.statut === 'pret') {
      const tel = document.createElement('a');
      tel.className = 'lien small';
      tel.textContent = 'télécharger le gcode';
      tel.href = `${API}/boutique/commandes/${c.id}/devis/${d.id}/gcode`;
      titre.append(tel);
    }
    const pieces = document.createElement('ul');
    pieces.className = 'small muted';
    for (const p of d.pieces) {
      const lp = document.createElement('li');
      lp.textContent = `${p.nom} × ${p.quantite} · ${mm(p.dims_mm[0])} × ${mm(p.dims_mm[1])} × ${mm(p.dims_mm[2])} mm`
        + (p.echelle && p.echelle !== 1 ? ` (taille ×${String(p.echelle).replace('.', ',')})` : '');
      pieces.appendChild(lp);
    }
    li.append(titre, pieces);
    ul.appendChild(li);
  }
  const plaquesTxt = (c.plaques || []).map((p) => `${p.numero} (${(STATUTS_PLAQUE[p.statut] || [p.statut])[0]})`).join(', ');
  $('c-decoupe').textContent = [liste.length > 1 ? `Commande groupée : ${liste.length} devis, ${liste.length} plateaux, une seule livraison.` : '',
    plaquesTxt ? `Plaques : ${plaquesTxt}.` : ''].filter(Boolean).join(' ');
  $('c-gcode').hidden = true;      // un lien par devis, dans la liste
  $('c-motif').hidden = !c.motif_refus;
  $('c-motif').textContent = c.motif_refus ? `Motif : ${c.motif_refus}` : '';
  actions(c);
  $('fiche').showModal();
  voirGcode(c, liste[0].id);
}

function actions(c) {
  const zone = $('c-actions');
  zone.innerHTML = '';
  const bouton = (texte, classe, fn) => {
    const b = document.createElement('button');
    b.textContent = texte;
    b.className = classe;
    b.onclick = async () => { b.disabled = true; await fn(); b.disabled = false; };
    zone.appendChild(b);
  };
  if (c.statut === 'payee') bouton('Valider', 'primaire', () => agir(`/commandes/${c.id}/valider`, 'Commande validée'));
  if (['payee', 'validee', 'suspendue'].includes(c.statut)) bouton('Refuser et rembourser', 'danger', () => refuser(c));
  if (c.statut === 'imprimee') bouton('Expédiée…', 'primaire', () => expedier(c));
  if (c.statut === 'expediee') bouton('Livrée', 'fantome', () => agir(`/commandes/${c.id}/livree`, 'Commande livrée'));
  // bon de colis : page à imprimer et à glisser dans le colis (adresse, pièces, plaques)
  if (!['en_attente_paiement', 'abandonnee', 'remboursee'].includes(c.statut)) {
    bouton('Bon de colis', 'fantome', () => { window.open(`bon.html?commande=${encodeURIComponent(c.id)}`, '_blank', 'noopener'); });
  }
}

async function agir(chemin, message, corps = {}) {
  const r = await api('POST', B(chemin), corps);
  if (!r.ok) { toast(texteErreur(r.json), true); return false; }
  toast(message);
  await Promise.all([chargerResume(), chargerCommandes()]);
  if (ouverte) await ouvrirCommande(ouverte.id);
  return true;
}

function demander(dialogue, formulaire, annuler) {
  const d = $(dialogue);
  d.returnValue = '';
  d.showModal();
  $(annuler).onclick = () => d.close();
  return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue === 'ok'), { once: true }));
}

async function refuser(c) {
  $('refus-detail').value = '';
  if (!(await demander('refus', 'refus-form', 'refus-annuler'))) return;
  const motif = [$('refus-motif').value, $('refus-detail').value.trim()].filter(Boolean).join(' : ');
  await agir(`/commandes/${c.id}/refuser`, 'Commande refusée et remboursée', { motif });
}

async function expedier(c) {
  $('expedition-suivi').value = '';
  if (!(await demander('expedition', 'expedition-form', 'expedition-annuler'))) return;
  await agir(`/commandes/${c.id}/expedier`, 'Commande expédiée, client prévenu', { numero_suivi: $('expedition-suivi').value.trim() });
}

$('c-fermer').onclick = () => $('fiche').close();
$('fiche').addEventListener('close', () => { ouverte = null; });

// ---------------------------------------------------------------- aperçu 3D du gcode de la commande

const duree = (sec) => {
  if (sec == null) return '—';
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
};

let vue = null;
async function voirGcode(c, devisId) {
  const msg = $('c-message');
  msg.hidden = false;
  if (['en_attente_paiement', 'abandonnee'].includes(c.statut)) {
    vue?.vider();
    msg.textContent = 'Pas encore payée : le gcode sera disponible après le paiement.';
    return;
  }
  msg.textContent = `Chargement de l'aperçu du gcode (devis n° ${devisId})…`;
  try {
    vue ||= new Apercu3D($('c-vue'), (nom) => `${API}/boutique/commandes/${ouverte.id}/devis/${nom}/gcode`);
    await vue.charger(String(devisId));
    msg.hidden = true;
  } catch (e) {
    msg.textContent = `Aperçu impossible : ${e.message}`;
  }
}

// ---------------------------------------------------------------- plaques, factures, clients

// ---- réimprimer des pièces choisies sur une plaque (« je refais juste ce taquet »)
// Chaque plaque porte une check-list de ses exemplaires (lus dans le gcode) ; dès qu'une case est cochée,
// un bouton apparaît sous la liste et demande au serveur une nouvelle plaque avec ces seules pièces.
// La plaque d'origine n'est pas touchée : rien n'est marqué « raté ».
const SVG = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

// Petit plateau vu de dessus (Y de l'imprimante vers le haut), avec le contour réel de chaque exemplaire
// lu dans le gcode : les pièces cochées ressortent, les autres restent en gris. Un clic sur une pièce la
// coche ou la décoche, comme dans la liste. Couleurs dans style.css (pas de style en ligne).
function miniPlateau(o, coches, basculer) {
  const [L, H] = o.plateau_mm;
  const svg = svgEl('svg', { viewBox: `0 0 ${L} ${H}`, class: 'plateau-svg', role: 'img',
    'aria-label': `Plateau ${L} × ${H} mm, pièces choisies` });
  svg.append(svgEl('rect', { x: 0, y: 0, width: L, height: H, rx: 4, class: 'plateau-fond' }));
  for (let g = 50; g < Math.max(L, H); g += 50) {
    if (g < L) svg.append(svgEl('line', { x1: g, y1: 0, x2: g, y2: H, class: 'plateau-grille' }));
    if (g < H) svg.append(svgEl('line', { x1: 0, y1: g, x2: L, y2: g, class: 'plateau-grille' }));
  }
  const formes = new Map();
  o.objets.forEach((ob, i) => {
    if (!ob.centre) return;                      // vieux gcode sans définitions d'objets : pas de contour
    const groupe = svgEl('g', { class: 'objet' });
    const forme = ob.polygone?.length > 2
      ? svgEl('polygon', { points: ob.polygone.map(([x, y]) => `${x},${H - y}`).join(' ') })
      : svgEl('circle', { cx: ob.centre[0], cy: H - ob.centre[1], r: 8 });
    const titre = svgEl('title');
    titre.textContent = `${ob.piece_nom} · n° ${ob.exemplaire}`;
    // un taquet de 5 mm sur un plateau de 250 fait 4 px de large : zone de clic élargie, et pas de
    // numéro dessus (il déborderait et on ne le lirait pas)
    const zone = svgEl('circle', { cx: ob.centre[0], cy: H - ob.centre[1], r: 7, class: 'objet-zone' });
    const xs = ob.polygone?.map(([x]) => x) ?? [];
    const ys = ob.polygone?.map(([, y]) => y) ?? [];
    const large = xs.length > 2 && Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) >= 14;
    groupe.append(zone, forme, titre);
    if (large) {
      const num = svgEl('text', { x: ob.centre[0], y: H - ob.centre[1], class: 'objet-num' });
      num.textContent = String(i + 1);
      groupe.append(num);
    }
    groupe.addEventListener('click', () => basculer(ob.nom));
    svg.append(groupe);
    formes.set(ob.nom, groupe);
  });
  const maj = () => { for (const [nom, g] of formes) g.classList.toggle('ok', coches.has(nom)); };
  return { svg, maj, vide: !formes.size };
}

// Check-list des exemplaires + plateau + bouton. Le plateau et le bouton n'apparaissent qu'une fois une
// pièce cochée : on voit alors tout de suite où elle est posée, ce que son nom de fichier ne dit pas.
function listeAReimprimer(p, o) {
  const coches = new Set();
  const cases = new Map();
  const liste = document.createElement('div');
  liste.className = 'tri';
  o.objets.forEach((ob, i) => {
    const label = document.createElement('label');
    label.className = 'objet-ligne';
    const caseO = document.createElement('input');
    caseO.type = 'checkbox';
    caseO.onchange = () => basculer(ob.nom, caseO.checked);
    const pastille = document.createElement('span');
    pastille.className = 'objet-pastille';
    pastille.textContent = String(i + 1);
    const texte = document.createElement('span');
    texte.textContent = `${ob.piece_nom} · n° ${ob.exemplaire}${ob.client_nom ? ` · ${ob.client_nom}` : ''}`;
    label.append(caseO, pastille, texte);
    // le nom du fichier vient du client et ne veut souvent rien dire : la forme, elle, est sûre
    brancherApercuStl(label, `${API}/boutique/plaques/${p.id}/pieces/${ob.piece_id}/stl`, ob.dims_mm, ob.piece_nom);
    liste.append(label);
    cases.set(ob.nom, caseO);
  });

  const plateau = miniPlateau(o, coches, (nom) => basculer(nom));
  const vue = document.createElement('div');
  vue.className = 'plaque-choix-vue';
  vue.hidden = true;
  if (!plateau.vide) vue.append(plateau.svg);
  const bilan = document.createElement('p');
  bilan.className = 'muted small';
  vue.append(bilan);

  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'primaire';
  // Dernière étape : poser les pièces choisies sur le plateau. Le rangement d'Orca place parfois une pièce
  // de telle façon que ses supports deviennent pénibles à retirer ; c'est là qu'on la déplace et surtout
  // qu'on choisit la face qu'elle aura sur le plateau. « Laisser Orca ranger » régénère sans rien imposer.
  bouton.onclick = async () => {
    bouton.disabled = true;
    const choix = await ouvrirAgencement(p, o.objets.filter((ob) => coches.has(ob.nom)));
    if (!choix) { bouton.disabled = false; return; }            // annulé : rien n'a bougé
    const r = await api('POST', B(`/plaques/${p.id}/refaire`),
      { objets: [...coches], ...(choix.automatique ? {} : { agencement: choix.agencement }) });
    if (!r.ok) { bouton.disabled = false; return toast(texteErreur(r.json), true); }
    const suite = r.json.decoupe === false ? 'gcode d\'origine repris, prête à imprimer'
      : `découpe en cours, ${r.json.agencement ? 'pièces posées à la main' : 'plateau rangé par Orca'}`;
    toast(`Nouvelle plaque ${r.json.reprise} : ${r.json.pieces} pièce${r.json.pieces > 1 ? 's' : ''}, ${suite}.`);
    await chargerPlaques();
  };

  function basculer(nom, force) {
    const oui = force ?? !coches.has(nom);
    if (oui) coches.add(nom); else coches.delete(nom);
    maj();
  }
  function maj() {
    for (const [nom, c] of cases) c.checked = coches.has(nom);
    plateau.maj();
    const n = coches.size;
    vue.hidden = !n;
    bouton.hidden = !n;
    const pieces = `${n} pièce${n > 1 ? 's' : ''}`;
    bilan.textContent = plateau.vide
      ? `${pieces} choisie${n > 1 ? 's' : ''} — ce gcode ne dit pas où elles sont posées sur le plateau.`
      : `${pieces} en bleu sur le plateau ; clique une pièce pour l'ajouter ou l'enlever.`;
    bouton.textContent = `Poser sur le plateau et régénérer (${n} pièce${n > 1 ? 's' : ''})…`;
  }
  maj();
  if (!o.objets.length) {
    // gcode sans définitions d'objets (ancien gcode) : impossible de choisir pièce par pièce, mais la
    // plaque entière reste régénérable — sinon le déplacement du bouton fermerait la seule porte
    const tout = document.createElement('button');
    tout.type = 'button';
    tout.className = 'primaire';
    tout.textContent = 'Poser sur le plateau et régénérer toute la plaque…';
    tout.onclick = async () => {
      tout.disabled = true;
      const choix = await ouvrirAgencement(p);
      if (!choix) { tout.disabled = false; return; }
      const r = await api('POST', B(`/plaques/${p.id}/regenerer`), choix.automatique ? {} : { agencement: choix.agencement });
      if (!r.ok) { tout.disabled = false; return toast(texteErreur(r.json), true); }
      toast(`Nouvelle plaque ${r.json.reprise} : ${r.json.pieces} pièce${r.json.pieces > 1 ? 's' : ''}, `
        + `${r.json.agencement ? 'posées à la main' : 'rangées par Orca'}, découpe en cours.`);
      await chargerPlaques();
    };
    return [liste, vue, tout];
  }
  return [liste, vue, bouton];
}

// bloc dépliable : les exemplaires ne sont demandés au serveur qu'à l'ouverture (une plaque = une requête)
function choixPieces(p) {
  const bloc = document.createElement('details');
  bloc.className = 'plaque-choix';
  const titre = document.createElement('summary');
  titre.textContent = 'Réimprimer des pièces…';
  bloc.append(titre);
  let charge = false;
  bloc.addEventListener('toggle', async () => {
    if (!bloc.open || charge) return;
    charge = true;
    const attente = document.createElement('p');
    attente.className = 'muted small';
    attente.textContent = 'Lecture des pièces du plateau…';
    bloc.append(attente);
    const r = await api('GET', B(`/plaques/${p.id}/objets`));
    if (!r.ok) {
      charge = false;
      attente.className = 'small statut danger';
      attente.textContent = texteErreur(r.json);
      return;
    }
    attente.replaceWith(...listeAReimprimer(p, r.json));
  });
  return bloc;
}

async function chargerPlaques() {
  const r = await api('GET', B('/plaques'));
  if (!r.ok) return toast(texteErreur(r.json), true);
  remplir('t-plaques', r.json.map((p) => {
    const [txt, ton] = p.en_decoupe ? ['reprise · découpe en cours', 'accent'] : STATUTS_PLAQUE[p.statut] || [p.statut, ''];
    const liens = [p.reprise_de ? `reprise de ${p.reprise_de}` : null, p.reprises?.length ? `ratées refaites sur ${p.reprises.join(', ')}` : null]
      .filter(Boolean).join(' · ');
    const contenu = p.contenu.map((c) => `<b>${echapper(c.ref)}</b> · ${echapper(c.client_nom)}<br><span class="muted small">`
      + `${c.pieces.map((pc) => `${echapper(pc.nom)} × ${pc.quantite}${pc.ratees ? ` (${pc.ratees} ratée${pc.ratees > 1 ? 's' : ''})` : ''}`).join(', ')}</span>`).join('<br>') || '—';
    const tr = ligne([`<td><b>${echapper(p.numero)}</b>${p.tentatives > 1 ? `<br><span class="muted small">${p.tentatives} essais</span>` : ''}`
      + `${liens ? `<br><span class="muted small">${echapper(liens)}</span>` : ''}</td>`,
      `<td class="nom">${contenu}</td>`, `<td class="small">${echapper(p.fichier || '—')}</td>`,
      `<td><span class="statut ${ton}">${txt}</span>${p.erreur ? `<br><span class="small statut danger">${echapper(p.erreur)}</span>` : ''}</td>`,
      `<td>${duree(p.duree_s)}</td>`, '<td class="actions-plaque"></td>']);
    tr.querySelector('.nom').append(choixPieces(p));
    const zone = tr.querySelector('.actions-plaque');
    const bouton = (texte, classe, fn) => {
      const b = document.createElement('button');
      b.textContent = texte;
      b.className = classe;
      b.onclick = async () => { b.disabled = true; await fn(); b.disabled = false; };
      zone.appendChild(b);
    };
    if (p.statut === 'a_faire') {
      bouton('Lancer', 'primaire', () => agirPlaque(p, 'lancer', `Plaque ${p.numero} lancée`));
      if (p.machine_occupee) zone.lastChild.title = 'l\'imprimante est déjà en train d\'imprimer';
    }
    if (p.statut === 'a_envoyer') bouton('Renvoyer', 'fantome', () => agirPlaque(p, 'renvoyer', `Plaque ${p.numero} : envoi relancé`));
    if (p.statut === 'imprimee') bouton('Valider…', 'primaire', async () => Plaques.montrer(p));
    // plaque qu'on ne fera pas : elle sort du travail à faire sans passer par l'imprimante. Le serveur refuse
    // de classer une plaque en cours d'impression ou déjà imprimée (celle-là a sa validation pièce par pièce).
    if (['a_faire', 'a_envoyer'].includes(p.statut)) {
      bouton('Classer sans imprimer', 'fantome', async () => {
        if (!confirm(`Classer la plaque ${p.numero} sans l'imprimer ?\n\nElle passera en « validée » et sortira du travail à faire. `
          + 'Le gcode déjà posé sur la machine n\'est pas supprimé : la machine n\'imprime que sur ordre.')) return;
        await agirPlaque(p, 'classer', `Plaque ${p.numero} classée sans impression`);
      });
    }
    // Plaque de reprise effacée : ce n'est qu'un essai de l'atelier (un plateau mal posé, un agencement
    // raté), pas la trace d'une commande. Une plaque de commande, elle, se classe ou s'annule mais reste.
    if (p.reprise_de && ['a_envoyer', 'a_faire', 'annulee'].includes(p.statut)) {
      bouton('Supprimer', 'fantome', async () => {
        if (!confirm(`Effacer la plaque ${p.numero} de la base ?\n\nC'est une reprise de ${p.reprise_de} : `
          + 'ses pièces ne sont pas perdues, elles restent sur la plaque d\'origine. Le gcode déjà découpé '
          + 'pour elle est supprimé, et c\'est sans retour.')) return;
        const r = await api('DELETE', B(`/plaques/${p.id}`));
        if (!r.ok) { toast(texteErreur(r.json), true); return; }
        toast(`Plaque ${r.json.supprimee} effacée.`);
        await chargerPlaques();
      });
    }
    return tr;
  }), 'Aucune plaque : elles sont créées quand tu valides une commande.', 6);
}

document.addEventListener('plaques-changees', () => { if (onglet === 'plaques') chargerPlaques(); chargerResume(); });

async function agirPlaque(p, action, message) {
  const r = await api('POST', B(`/plaques/${p.id}/${action}`), {});
  if (!r.ok) { toast(texteErreur(r.json), true); return; }
  toast(message);
  await chargerPlaques();
}

async function chargerFactures() {
  const r = await api('GET', B('/factures'));
  if (!r.ok) return toast(texteErreur(r.json), true);
  remplir('t-factures', r.json.map((f) => ligne([`<td>${echapper(f.numero)}</td>`, `<td>${f.commande_id}</td>`,
    `<td class="nom">${echapper(f.client_nom)}<br><span class="muted small">${echapper(f.client_email)}</span></td>`,
    `<td>${euros(f.total_cts)}</td>`, `<td>${date(f.emise_le)}</td>`])), 'Aucune facture pour l\'instant (elles arrivent avec le paiement).', 5);
}

async function chargerClients() {
  const r = await api('GET', B('/clients'));
  if (!r.ok) return toast(texteErreur(r.json), true);
  remplir('t-clients', r.json.map((c) => ligne([`<td>${echapper(c.nom)}</td>`, `<td>${echapper(c.email)}</td>`,
    `<td>${c.email_verifie ? 'oui' : '<span class="statut warn">non</span>'}</td>`, `<td>${c.commandes}</td>`,
    `<td>${new Date(c.cree_le).toLocaleDateString('fr-FR')}</td>`])), 'Aucun client.', 5);
}

// ---------------------------------------------------------------- galerie du site
// Les projets publiés par les clients. L'auteur y dépose ses photos depuis son espace compte ; ici je
// peux le faire à sa place (un projet sans photo n'a plus rien à montrer depuis que le modèle 3D a quitté
// la page), en retirer une, ou retirer le projet entier.
//
// Les photos sont servies par l'API admin, donc derrière la session : elles sont chargées en fetch puis
// posées en blob. Une balise <img src="…"> n'enverrait pas le cookie quand le panneau tourne en local et
// l'API sur le serveur (deux adresses différentes).

const MAX_PHOTOS = 3;
const COTE_MAX_PHOTO = 1600;        // px : large pour un écran, sans envoyer les 4000 px de l'appareil

// Photo redessinée dans un canevas avant l'envoi : plus aucune métadonnée (donc aucune coordonnée GPS)
// ne quitte la machine, et le poids reste sous la limite du serveur. L'orientation EXIF est appliquée
// aux pixels avant d'être perdue, sinon la photo arriverait couchée. Le serveur renettoie de son côté.
async function preparerPhoto(fichier) {
  const image = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  const f = Math.min(1, COTE_MAX_PHOTO / Math.max(image.width, image.height));
  const toile = document.createElement('canvas');
  toile.width = Math.max(1, Math.round(image.width * f));
  toile.height = Math.max(1, Math.round(image.height * f));
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, toile.width, toile.height);
  image.close?.();
  const blob = await new Promise((ok) => toile.toBlob(ok, 'image/webp', 0.82))
    || await new Promise((ok) => toile.toBlob(ok, 'image/jpeg', 0.85));
  if (!blob) throw new Error('photo illisible');
  return blob;
}

function vignettePhoto(p, ph) {
  const tenue = document.createElement('span');
  tenue.className = 'tenue-photo';
  const img = document.createElement('img');
  img.alt = `Photo ${ph.rang} de ${p.titre}`;
  img.width = 72;
  img.height = 54;
  fetch(API + ph.adresse, { credentials: 'include' })
    .then((r) => (r.ok ? r.blob() : null))
    .then((b) => { if (b) img.src = URL.createObjectURL(b); })
    .catch(() => {});
  const croix = document.createElement('button');
  croix.className = 'croix-photo';
  croix.type = 'button';
  croix.textContent = '×';
  croix.title = `Retirer la photo ${ph.rang}`;
  croix.setAttribute('aria-label', croix.title);
  croix.onclick = async () => {
    if (!confirm(`Retirer la photo ${ph.rang} de « ${p.titre} » ? Les autres restent en place.`)) return;
    const r = await api('DELETE', B(`/publications/${p.id}/photo/${ph.rang}`));
    if (!r.ok) return toast(texteErreur(r.json), true);
    toast('Photo retirée.');
    chargerGalerie();
  };
  tenue.append(img, croix);
  return tenue;
}

function champPhoto(p) {
  const label = document.createElement('label');
  label.className = 'fantome champ-photo';
  label.textContent = p.photos.length ? `+ photo (${p.photos.length}/${MAX_PHOTOS})` : '+ photo';
  const champ = document.createElement('input');
  champ.type = 'file';
  champ.accept = 'image/jpeg,image/png,image/webp,image/heic,image/heif';
  champ.onchange = async () => {
    const fichier = champ.files?.[0];
    champ.value = '';
    if (!fichier) return;
    label.textContent = 'envoi…';
    try {
      const corps = new FormData();
      corps.append('photo', await preparerPhoto(fichier), 'photo.webp');
      const r = await api('POST', B(`/publications/${p.id}/photo`), corps);
      if (!r.ok) return toast(texteErreur(r.json), true);
      toast('Photo ajoutée au projet.');
    } catch {
      toast('Cette photo n\'est pas lisible par le navigateur.', true);
    } finally {
      chargerGalerie();
    }
  };
  label.append(champ);
  return label;
}

async function basculerRetrait(p) {
  const retire = !p.retiree_le;
  if (retire && !confirm(`Retirer « ${p.titre} » de la galerie ? Son auteur pourra le republier.`)) return;
  const r = await api('POST', B(`/publications/${p.id}/retrait`), { retire });
  if (!r.ok) return toast(texteErreur(r.json), true);
  toast(retire ? 'Projet retiré de la galerie.' : 'Projet remis dans la galerie.');
  chargerGalerie();
}

function ligneProjet(p) {
  const etat = p.visible ? ['en ligne', 'ok'] : (p.retiree_le ? ['retiré', 'danger'] : ['pas visible', 'warn']);
  const tr = ligne([
    `<td class="nom"><a class="lien" href="${echapper(p.adresse_publique)}" target="_blank" rel="noreferrer">${echapper(p.titre)}</a>`
      + `<br><span class="muted small">${echapper(p.auteur || 'sans pseudo')} · ${echapper(p.email)} · devis ${echapper(p.devis_ref)}</span></td>`,
    '<td><span class="photos-projet"></span></td>',
    `<td>${date(p.cree_le)}${p.choisie ? `<br><span class="muted small">choisi ${p.choisie} fois</span>` : ''}</td>`,
    `<td><span class="statut ${etat[1]}">${etat[0]}</span></td>`,
    '<td class="actions-projet"></td>',
  ]);
  const photos = tr.querySelector('.photos-projet');
  for (const ph of p.photos) photos.append(vignettePhoto(p, ph));
  if (p.photos.length < MAX_PHOTOS) photos.append(champPhoto(p));
  const bouton = document.createElement('button');
  bouton.className = 'fantome';
  bouton.textContent = p.retiree_le ? 'Remettre' : 'Retirer le projet';
  bouton.onclick = () => basculerRetrait(p);
  tr.querySelector('.actions-projet').append(bouton);
  return tr;
}

async function chargerGalerie() {
  const r = await api('GET', B('/publications'));
  if (!r.ok) return toast(texteErreur(r.json), true);
  remplir('t-galerie', r.json.map(ligneProjet), 'Aucun projet publié par un client.', 5);
}

// ---------------------------------------------------------------- démarrage

await Page.demarrer({});
await Promise.all([chargerResume(), chargerCommandes()]);
