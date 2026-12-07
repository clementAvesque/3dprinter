// Rendu d'une page en HTML par Node : au build pour les pages fixes (scripts/prefigurer.js), et à la
// demande pour celles dont le contenu vient de la base (la galerie — voir serveur/src/api.js).
//
// But : qu'une page publique arrive écrite. Le site est une application d'une seule page, donc le même
// index.html vide était servi partout ; Google sait exécuter le JavaScript, mais en seconde passe, et
// Bing, Qwant et les moteurs de réponse ne le font pas ou mal. Une page sans texte n'existe pas pour eux.
//
// L'écriture de la page est ici, et pas dans ses deux appelants : ils doivent produire exactement le même
// fichier, à ceci près que l'un le fait une fois et l'autre à chaque visite.
import { renderToString } from 'vue/server-renderer';
import { creerApp } from './app.js';
import { enTete, planDesPages } from './router.js';
import { donneesDePage, enScript } from './donnees-structurees.js';
import { useGalerie } from './stores/galerie.js';

export { enScript };
// Le plan des pages est déduit du routeur (src/router.js) ; il passe par ici parce que c'est ce paquet
// que Node sait charger : la préfiguration l'écrit dans pages.json, que le serveur lit au démarrage.
export { planDesPages };
// Photos déclarées d'un côté sans l'être de l'autre : la préfiguration s'arrête dessus (contenu/photos.js).
export { photosIncompletes } from './contenu/photos.js';

// precharge : données que seul le serveur connaît (les projets de la galerie), posées dans le magasin
// avant le rendu — voir app.js.
export async function rendre(adresse, precharge = null) {
  const { app, routeur, pinia } = creerApp({ navigateur: false, precharge });
  await routeur.push(adresse);
  await routeur.isReady();
  const route = routeur.currentRoute.value;
  if (route.name === 'introuvable') throw new Error(`route inconnue : ${adresse}`);
  // Le magasin de CETTE page est passé explicitement : titre, description et balisage d'un projet en
  // viennent, et deux pages rendues en même temps ne doivent pas se prendre leurs données.
  const galerie = useGalerie(pinia);
  return { html: await renderToString(app), donnees: donneesDePage(route, galerie), ...enTete(route, galerie) };
}

const echapper = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Remplacement unique et vérifié : si le gabarit change et qu'un repère disparaît, on s'arrête au lieu
// de servir une page dont le titre ou l'adresse de référence seraient restés ceux de l'accueil.
function remplacer(html, avant, apres, quoi) {
  const n = html.split(avant).length - 1;
  if (n !== 1) throw new Error(`${quoi} : ${n} occurrence(s) de « ${avant} » dans le gabarit, 1 attendue`);
  return html.replace(avant, apres);
}

/**
 * Page complète, prête à être servie : le gabarit (dist/index.html) rempli du rendu et des balises
 * propres à l'adresse demandée.
 */
export async function ecrirePage(gabarit, adresse, precharge = null) {
  const r = await rendre(adresse, precharge);
  let page = remplacer(gabarit, '<div id="app"></div>', `<div id="app">${r.html}</div>`, adresse);

  const titre = /<title>[^<]*<\/title>/.exec(page);
  if (!titre) throw new Error(`${adresse} : pas de <title> dans le gabarit`);
  page = remplacer(page, titre[0], `<title>${echapper(r.titre)}</title>`, adresse);

  for (const [repere, valeur] of [
    ['<meta name="description" content="', r.description],
    ['<meta property="og:title" content="', r.titre],
    ['<meta property="og:description" content="', r.description],
    ['<meta property="og:url" content="', r.adresse],
    ['<link rel="canonical" href="', r.canonique],
    // image de partage : celle du projet quand il a une photo, sinon celle du gabarit (le site)
    ...(r.image?.adresse && r.image.largeur ? [
      ['<meta property="og:image" content="', r.image.adresse],
      ['<meta property="og:image:width" content="', String(r.image.largeur)],
      ['<meta property="og:image:height" content="', String(r.image.hauteur)],
      ['<meta property="og:image:alt" content="', `${r.image.texte}, pièce imprimée en 3D`],
    ] : []),
  ]) {
    const i = page.indexOf(repere);
    if (i === -1) throw new Error(`${adresse} : repère « ${repere} » absent du gabarit`);
    page = page.slice(0, i + repere.length) + echapper(valeur) + page.slice(page.indexOf('"', i + repere.length));
  }

  // données structurées propres à la page (questions de l'accueil, projet de la galerie)
  const sup = [];
  if (r.donnees) sup.push(`<script type="application/ld+json" id="donnees-page">${enScript(r.donnees)}</script>`);
  // Données du rendu, pour que le navigateur reparte du même état sans rappeler l'API. En bloc JSON et
  // non en script exécuté : la politique de sécurité du site (script-src 'self') refuse le second, et un
  // bloc de données n'a de toute façon aucune raison d'être du code.
  if (precharge) sup.push(`<script type="application/json" id="precharge">${enScript(precharge)}</script>`);
  if (sup.length) page = remplacer(page, '</head>', `  ${sup.join('\n  ')}\n</head>`, adresse);

  return { page, donnees: r.donnees, titre: r.titre, html: r.html };
}
