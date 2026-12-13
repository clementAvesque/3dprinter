// Agencement du plateau avant une régénération : on pose les pièces à la main, puis on lance la découpe
// avec CET agencement-là.
//
//   const choix = await ouvrirAgencement(plaque);   // { agencement: [...] } | { automatique: true } | null
//
// À quoi ça sert : le rangement d'Orca place parfois une pièce de telle façon que ses supports deviennent
// pénibles à retirer (collée à sa voisine, tournée de travers, le mauvais côté vers l'avant). Avec cette
// vue on la déplace et on la tourne soi-même, et le plateau découpé est celui qu'on a sous les yeux —
// le serveur coupe le rangement automatique d'Orca quand il reçoit un agencement (serveur/src/plaques.js).
//
// La vue est le plateau vu de dessus, Y de l'imprimante vers le haut comme partout ailleurs dans le
// panneau (commun.js, boutique.js) : y_svg = H - y. Le contour de chaque pièce est son empreinte réelle,
// calculée par le serveur sur le maillage déjà mis à l'échelle et orienté — c'est la pièce qui sera
// découpée, pas une boîte approchée. Toutes les couleurs sont dans style.css (CSP : pas de style en ligne).

const SVG = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const el = (tag, classe, texte) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte != null) e.textContent = texte;
  return e;
};

// Écart minimal entre deux pièces : en dessous, leurs bordures d'adhérence se rejoignent et il faut les
// séparer au cutter. Même valeur que le rangement de l'atelier du site (front/src/lib/rangement.js).
const ECART_MM = 6;
const PAS_ROTATION = 15;        // crans de rotation au clavier et à la souris (Maj : au degré près)

const arrondi = (v) => Math.round(v * 100) / 100;
const mm = (v) => `${Math.round(v * 10) / 10}`.replace('.', ',');

// ---------------------------------------------------------------- géométrie

// contour d'une place en coordonnées du plateau : l'empreinte de la pièce tournée autour de son centre,
// puis posée sur (x, y). C'est exactement ce que fait le projet 3MF donné à Orca (serveur/src/troismf.js).
function contourPose(place) {
  const a = (place.rot * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return place.piece.contour.map(([x, y]) => [place.x + x * c - y * s, place.y + x * s + y * c]);
}

function cadre(points) {
  const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

// Deux enveloppes convexes séparées d'au moins « ecart » ? Un seul axe qui les sépare suffit à le prouver
// (théorème de l'axe séparateur) : on essaie les normales des côtés des deux contours. Pas de chevauchement
// = pas de pénétration ET pas de bordures qui se touchent, d'où l'écart dans la comparaison.
function assezLoin(A, B, ecart) {
  for (const contour of [A, B]) {
    for (let i = 0; i < contour.length; i++) {
      const a = contour[i], b = contour[(i + 1) % contour.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!l) continue;
      const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      const pa = A.map(([x, y]) => x * nx + y * ny);
      const pb = B.map(([x, y]) => x * nx + y * ny);
      if (Math.min(...pb) - Math.max(...pa) >= ecart || Math.min(...pa) - Math.max(...pb) >= ecart) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------- la vue

export async function ouvrirAgencement(p) {
  const r = await api('GET', `/boutique/plaques/${p.id}/agencement`);
  if (!r.ok) {
    toast(texteErreur(r.json), true);
    return null;
  }
  return new Promise((resoudre) => dessiner(p, r.json, resoudre));
}

function dessiner(p, donnees, resoudre) {
  const [L, H] = donnees.plateau_mm;
  const marge = donnees.marge_mm;
  // rectangle où une pièce a le droit d'être : Orca garde une marge au bord pour la bordure et les supports
  const limites = [marge, marge, L - marge, H - marge];

  // une place par exemplaire posé sur le plateau
  const pieces = new Map(donnees.pieces.map((x) => [x.piece_id, x]));
  const places = [];
  for (const piece of donnees.pieces) {
    for (let n = 1; n <= piece.quantite; n++) {
      const depart = donnees.places.find((pl) => pl.piece_id === piece.piece_id && pl.exemplaire === n);
      places.push({ piece, piece_id: piece.piece_id, exemplaire: n, rot: depart?.rot ?? 0,
        x: depart?.x ?? L / 2, y: depart?.y ?? H / 2 });
    }
  }
  let choisie = null;

  // ------------------------------------------------ contraintes

  // pièce ramenée dans le plateau : on ne peut pas la sortir, on la pousse contre le bord (la pièce plus
  // grande que le plateau, elle, est centrée : Orca refusera, et le message le dira)
  function serrer(place) {
    const [x0, y0, x1, y1] = cadre(contourPose(place));
    const pousser = (bas, haut, min, max) => (haut - bas > max - min ? (min + max) / 2 - (bas + haut) / 2
      : Math.min(Math.max(0, min - bas), max - haut));
    place.x += pousser(x0, x1, limites[0], limites[2]);
    place.y += pousser(y0, y1, limites[1], limites[3]);
  }

  // places qui se chevauchent ou se gênent (bordures confondues)
  function genees() {
    const contours = places.map(contourPose);
    const mauvaises = new Set();
    for (let i = 0; i < places.length; i++) {
      for (let j = i + 1; j < places.length; j++) {
        if (!assezLoin(contours[i], contours[j], ECART_MM)) { mauvaises.add(i); mauvaises.add(j); }
      }
    }
    return mauvaises;
  }

  // pièce plus grande que la place qui lui reste : Orca refuserait le plateau
  const debordent = () => places.filter((pl) => {
    const [x0, y0, x1, y1] = cadre(contourPose(pl));
    return x0 < limites[0] - 0.01 || y0 < limites[1] - 0.01 || x1 > limites[2] + 0.01 || y1 > limites[3] + 0.01;
  }).length;

  // Rangement automatique « en étagères » : les pièces les plus hautes d'abord, posées en rangées, le tout
  // centré sur le plateau. Même méthode que l'aperçu du site (front/src/lib/rangement.js) et assez proche
  // de ce que fait Orca pour servir de point de départ ou de retour en arrière.
  function ranger() {
    const items = places.map((pl) => {
      const [x0, y0, x1, y1] = cadre(contourPose({ ...pl, x: 0, y: 0 }));
      return { pl, l: x1 - x0, h: y1 - y0, dx: -(x0 + x1) / 2, dy: -(y0 + y1) / 2 };
    }).sort((a, b) => b.h - a.h || b.l - a.l);
    const etageres = [];
    let yLibre = limites[1];
    for (const it of items) {
      let e = etageres.find((s) => it.h <= s.h && s.x + it.l <= limites[2]);
      if (!e && yLibre + it.h <= limites[3]) {
        e = { y: yLibre, h: it.h, x: limites[0] };
        etageres.push(e);
        yLibre += it.h + ECART_MM;
      }
      if (!e) continue;                   // plus de place : la pièce reste où elle est, signalée en rouge
      // le contour n'est pas forcément centré sur (x, y) une fois tourné : dx, dy recentrent la case
      it.pl.x = e.x + it.l / 2 + it.dx;
      it.pl.y = e.y + it.h / 2 + it.dy;
      e.x += it.l + ECART_MM;
    }
    const pose = places.map(contourPose);
    if (pose.length) {                    // le groupe est centré sur le plateau, comme le fait Orca
      const [x0, y0, x1, y1] = cadre(pose.flat());
      const dx = (L - x1 - x0) / 2, dy = (H - y1 - y0) / 2;
      for (const pl of places) { pl.x += dx; pl.y += dy; }
    }
    for (const pl of places) serrer(pl);
  }

  // ------------------------------------------------ plateau

  const svg = svgEl('svg', { viewBox: `0 0 ${L} ${H}`, class: 'plateau-svg agencement-svg',
    'aria-label': `Plateau ${L} × ${H} mm : glisse une pièce pour la déplacer, sa poignée pour la tourner` });
  svg.append(svgEl('rect', { x: 0, y: 0, width: L, height: H, rx: 4, class: 'plateau-fond' }));
  for (let g = 50; g < Math.max(L, H); g += 50) {
    if (g < L) svg.append(svgEl('line', { x1: g, y1: 0, x2: g, y2: H, class: 'plateau-grille' }));
    if (g < H) svg.append(svgEl('line', { x1: 0, y1: g, x2: L, y2: g, class: 'plateau-grille' }));
  }
  // la marge qu'Orca garde au bord : une pièce qui la dépasse fait refuser tout le plateau
  svg.append(svgEl('rect', { x: marge, y: marge, width: L - 2 * marge, height: H - 2 * marge, class: 'plateau-limite' }));

  const dessins = places.map((place, i) => {
    const groupe = svgEl('g', { class: 'objet objet-pose', tabindex: '0', role: 'button' });
    const forme = svgEl('polygon');
    const titre = svgEl('title');
    const num = svgEl('text', { class: 'objet-num' });
    num.textContent = String(i + 1);
    // poignée de rotation : au-dessus de la pièce, reliée à son centre. On la tire pour tourner.
    const tige = svgEl('line', { class: 'objet-tige' });
    const poignee = svgEl('circle', { r: 4.5, class: 'objet-poignee' });
    groupe.append(forme, tige, poignee, titre, num);
    svg.append(groupe);
    // longueur de la tige : de quoi sortir de la pièce, quelle que soit sa rotation
    const rayon = Math.max(...place.piece.contour.map(([x, y]) => Math.hypot(x, y))) + 8;
    return { groupe, forme, titre, num, tige, poignee, place, rayon };
  });

  // position d'un événement de souris en millimètres sur le plateau (la matrice du SVG fait la conversion :
  // elle tient compte de la mise à l'échelle ET des bandes vides quand le plateau n'est pas carré)
  function enMm(e) {
    const m = svg.getScreenCTM();
    if (!m) return null;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [pt.x, H - pt.y];
  }

  // ------------------------------------------------ souris

  let geste = null;             // { place, mode: 'deplacer' | 'tourner', dx, dy }
  function surAppui(e, place, mode) {
    const point = enMm(e);
    if (!point) return;
    e.preventDefault();
    choisie = place;
    geste = mode === 'tourner' ? { place, mode } : { place, mode, dx: place.x - point[0], dy: place.y - point[1] };
    svg.setPointerCapture(e.pointerId);
    maj();
  }
  svg.addEventListener('pointermove', (e) => {
    if (!geste) return;
    const point = enMm(e);
    if (!point) return;
    if (geste.mode === 'deplacer') {
      geste.place.x = point[0] + geste.dx;
      geste.place.y = point[1] + geste.dy;
    } else {
      // angle du centre vers le curseur, poignée vers le haut à 0° ; crans de 15°, au degré près avec Maj
      const brut = (Math.atan2(point[1] - geste.place.y, point[0] - geste.place.x) * 180) / Math.PI - 90;
      geste.place.rot = ((e.shiftKey ? Math.round(brut) : Math.round(brut / PAS_ROTATION) * PAS_ROTATION) % 360 + 360) % 360;
    }
    serrer(geste.place);
    maj();
  });
  const finGeste = (e) => {
    if (!geste) return;
    geste = null;
    if (svg.hasPointerCapture?.(e.pointerId)) svg.releasePointerCapture(e.pointerId);
    maj();
  };
  svg.addEventListener('pointerup', finGeste);
  svg.addEventListener('pointercancel', finGeste);
  // clic dans le vide : plus rien de choisi
  svg.addEventListener('pointerdown', (e) => { if (e.target === svg || e.target.classList.contains('plateau-fond')) { choisie = null; maj(); } });

  for (const d of dessins) {
    d.groupe.addEventListener('pointerdown', (e) => surAppui(e, d.place, 'deplacer'));
    d.poignee.addEventListener('pointerdown', (e) => { e.stopPropagation(); surAppui(e, d.place, 'tourner'); });
    d.groupe.addEventListener('focus', () => { choisie = d.place; maj(); });
  }

  // clavier : flèches pour déplacer (Maj : 10 mm), R pour tourner. Une pièce de 5 mm est difficile à
  // attraper à la souris sur un plateau de 250.
  svg.addEventListener('keydown', (e) => {
    if (!choisie) return;
    const pas = e.shiftKey ? 10 : 1;
    const bouge = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, pas], ArrowDown: [0, -pas] }[e.key];
    if (bouge) { choisie.x += bouge[0]; choisie.y += bouge[1]; } else if (e.key === 'r' || e.key === 'R') {
      choisie.rot = ((choisie.rot + (e.key === 'R' ? -PAS_ROTATION : PAS_ROTATION)) % 360 + 360) % 360;
    } else return;
    e.preventDefault();
    serrer(choisie);
    maj();
  });

  // ------------------------------------------------ panneau de droite

  const liste = el('div', 'tri');
  const lignes = places.map((place, i) => {
    const ligne = el('button', 'objet-ligne agencement-ligne');
    ligne.type = 'button';
    ligne.append(el('span', 'objet-pastille', String(i + 1)), el('span', null, `${place.piece.nom} · n° ${place.exemplaire}`),
      el('span', 'muted small agencement-pos'));
    ligne.onclick = () => { choisie = place; maj(); };
    liste.append(ligne);
    return ligne;
  });

  const angle = el('input');
  angle.type = 'number';
  angle.step = String(PAS_ROTATION);
  angle.min = '0';
  angle.max = '359';
  angle.oninput = () => {
    if (!choisie || angle.value === '') return;
    choisie.rot = ((Number(angle.value) % 360) + 360) % 360;
    serrer(choisie);
    maj(false);
  };
  const etiquetteAngle = el('label', 'agencement-angle');
  etiquetteAngle.append(el('span', null, 'Rotation à plat'), angle, el('span', 'muted small', '°'));

  const bilan = el('p', 'plaque-bilan');

  // ------------------------------------------------ mise à jour de l'affichage

  function maj(replacerAngle = true) {
    const mauvaises = genees();
    dessins.forEach((d, i) => {
      const pose = contourPose(d.place);
      d.forme.setAttribute('points', pose.map(([x, y]) => `${arrondi(x)},${arrondi(H - y)}`).join(' '));
      d.num.setAttribute('x', arrondi(d.place.x));
      d.num.setAttribute('y', arrondi(H - d.place.y));
      // Poignée de rotation : au bout d'une tige partant du centre, tournée avec la pièce — elle montre
      // donc l'angle courant, et on la tire pour le changer. Sa longueur vient de l'empreinte NON tournée,
      // pour qu'elle ne s'allonge pas en tournant.
      const a = ((d.place.rot + 90) * Math.PI) / 180;
      const bx = d.place.x + d.rayon * Math.cos(a), by = d.place.y + d.rayon * Math.sin(a);
      d.tige.setAttribute('x1', arrondi(d.place.x));
      d.tige.setAttribute('y1', arrondi(H - d.place.y));
      d.tige.setAttribute('x2', arrondi(bx));
      d.tige.setAttribute('y2', arrondi(H - by));
      d.poignee.setAttribute('cx', arrondi(bx));
      d.poignee.setAttribute('cy', arrondi(H - by));
      d.groupe.classList.toggle('genee', mauvaises.has(i));
      d.groupe.classList.toggle('choisie', d.place === choisie);
      d.titre.textContent = `${d.place.piece.nom} · n° ${d.place.exemplaire} · ${mm(d.place.x)} × ${mm(d.place.y)} mm`
        + `${d.place.rot ? ` · ${Math.round(d.place.rot)}°` : ''}`;
      lignes[i].classList.toggle('genee', mauvaises.has(i));
      lignes[i].classList.toggle('choisie', d.place === choisie);
      lignes[i].querySelector('.agencement-pos').textContent = `${mm(d.place.x)} × ${mm(d.place.y)} mm`
        + `${d.place.rot ? ` · ${Math.round(d.place.rot)}°` : ''}`;
    });
    etiquetteAngle.hidden = !choisie;
    if (choisie && replacerAngle) angle.value = String(Math.round(choisie.rot));
    const dehors = debordent();
    const pret = !mauvaises.size && !dehors;
    confirmer.disabled = !pret;
    bilan.className = `plaque-bilan${pret ? '' : ' alerte'}`;
    bilan.textContent = dehors
      ? `${dehors} pièce(s) ne tiennent pas dans le plateau : Orca refuserait ce plateau. Range-les ou laisse Orca ranger.`
      : mauvaises.size
        ? `${mauvaises.size} pièce(s) en rouge se chevauchent ou se touchent de trop près (moins de ${ECART_MM} mm : leurs `
          + 'bordures d\'adhérence se rejoindraient). Écarte-les pour pouvoir régénérer.'
        : `${places.length} pièce(s) posées. Glisse une pièce pour la déplacer, sa poignée pour la tourner `
          + '(Maj : au degré près) ; flèches et R au clavier.';
  }

  // ------------------------------------------------ boîte de dialogue

  const boite = el('dialog', 'plaque-valider agencement');
  boite.setAttribute('aria-labelledby', 'agencement-titre');
  const titre = el('h2', null, `Agencement de la plaque ${donnees.numero}`);
  titre.id = 'agencement-titre';

  let reponse = null;
  const fermer = (r) => { reponse = r; boite.close(); };
  boite.addEventListener('close', () => {
    boite.remove();
    resoudre(reponse);
  });

  const bouton = (texte, classe, action) => {
    const b = el('button', classe, texte);
    b.type = 'button';
    b.onclick = action;
    return b;
  };
  const confirmer = bouton('Confirmer et régénérer', 'primaire', () => fermer({
    agencement: places.map((pl) => ({ piece_id: pl.piece_id, exemplaire: pl.exemplaire,
      x: arrondi(pl.x), y: arrondi(pl.y), rot: arrondi(pl.rot) })),
  }));
  // retour à l'agencement automatique : on régénère sans rien imposer, Orca range le plateau comme avant
  const automatique = bouton('Laisser Orca ranger', 'fantome', () => fermer({ automatique: true }));
  automatique.title = 'Régénérer sans imposer d\'agencement : Orca range le plateau comme d\'habitude';

  const outils = el('div', 'row agencement-outils');
  outils.append(bouton('Ranger automatiquement', 'fantome', () => { ranger(); choisie = null; maj(); }), etiquetteAngle);

  const corps = el('div', 'plaque-corps plaque-pieces');
  const droite = el('div', 'plaque-liste');
  droite.append(el('p', 'small', donnees.source === 'gcode'
    ? 'Les pièces sont à leur place actuelle sur le plateau, droites : Orca ne les tournera plus de lui-même, '
      + 'donc celles qu\'il avait tournées peuvent se chevaucher ici. Range-les, ou repars du rangement automatique.'
    : 'Ce gcode ne dit pas où les pièces sont posées : le plateau a été rangé automatiquement pour commencer.'),
  outils, liste);
  corps.append(svg, droite);

  const actions = el('div', 'row plaque-actions');
  actions.append(bouton('Annuler', 'fantome', () => fermer(null)), automatique, confirmer);
  boite.append(titre, corps, bilan, actions);
  document.body.appendChild(boite);

  // une place relue dans le gcode peut tomber hors de la marge utile (plateau changé, ancien gcode) :
  // on la ramène dedans, une pièce hors marge ne s'imprime pas
  if (donnees.source === 'gcode') for (const pl of places) serrer(pl);
  else ranger();
  maj();
  boite.showModal();
}
