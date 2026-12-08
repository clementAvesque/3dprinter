// Préfiguration des pages dont le contenu ne change pas : elles sont rendues une fois, au build, et
// écrites en HTML complet. Les pages de la galerie, elles, dépendent de la base et sont rendues par le
// serveur à la demande (serveur/src/api.js) — avec le même code, celui de src/entree-ssr.js.
//
// Déroulé, enchaîné par « npm run build » :
//   1. vite build                              -> dist/        (le site pour le navigateur)
//   2. vite build --ssr src/entree-ssr.js      -> dist-ssr/    (le même site, rendu par Node)
//   3. node scripts/prefigurer.js              -> dist/.prefigure/*.html  +  pages.json
//
// Le serveur sert ces fichiers à la place d'index.html quand il en existe un pour l'adresse demandée ;
// dans le navigateur, Vue reprend le HTML en place (main.js). Le dossier commence par un point :
// express.static ignore les fichiers cachés, ils ne sont donc accessibles par aucune URL.
//
// Quelles pages ? Celles que le routeur désigne, et elles seules : src/router.js porte sur chaque route
// ce qu'il faut en savoir, et planDesPages() en tire la liste. Rien n'est écrit à la main ici, et
// pages.json transmet la même liste au serveur — une page ajoutée au routeur est donc écrite, servie
// et annoncée sans qu'aucune autre liste ait à suivre.

import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const DIST = join(ICI, '..', 'dist');
const SORTIE = join(DIST, '.prefigure');

const { ecrirePage, planDesPages, photosIncompletes } = await import(pathToFileURL(join(ICI, '..', 'dist-ssr', 'entree-ssr.js')).href);
const gabarit = readFileSync(join(DIST, 'index.html'), 'utf8');
const plan = planDesPages();

// Une photo sans texte partirait sans alternative, et un texte sans photo laisserait un trou dans une
// page : ni l'un ni l'autre ne doit arriver en ligne sans qu'on l'ait voulu, donc on s'arrête ici.
const { sansTexte, sansFichier } = photosIncompletes();
if (sansTexte.length || sansFichier.length) {
  for (const n of sansTexte) console.error(`photo « ${n} » : fichier présent, aucun texte dans src/contenu/photos.js`);
  for (const n of sansFichier) console.error(`photo « ${n} » : texte écrit, aucun fichier dans public/photos/ (lance scripts/photos.py)`);
  process.exit(1);
}

rmSync(SORTIE, { recursive: true, force: true });
mkdirSync(SORTIE, { recursive: true });

// nom du fichier pour une adresse — la même règle que le serveur (nomPrefigure, serveur/src/api.js)
const nomDe = (adresse) => (adresse === '/' ? 'accueil' : adresse.slice(1).replace(/\//g, '_'));

// photos portées par une page, relevées sur le HTML rendu : le plan du site les annonce à Google
// Images, qui amène ses propres visiteurs. Relevées plutôt que déclarées — une liste à tenir à jour
// en plus finirait par ne plus correspondre aux pages.
const imagesDe = (page) => [...new Set([...page.matchAll(/<img[^>]+src="(\/photos\/[^"]+)"/g)].map((m) => m[1]))];
const parAdresse = new Map(plan.plan.map((e) => [e.adresse, e]));
let photos = 0;

for (const adresse of plan.ecrites) {
  const { page, donnees, html } = await ecrirePage(gabarit, adresse);
  writeFileSync(join(SORTIE, `${nomDe(adresse)}.html`), page);
  const images = imagesDe(page);
  const entree = parAdresse.get(adresse);
  if (entree && images.length) entree.images = images;
  photos += images.length;
  const mots = html.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;
  console.log(`préfiguré  ${adresse.padEnd(24)} ${String(Math.round(page.length / 1024)).padStart(4)} ko  ${String(mots).padStart(4)} mots`
    + (images.length ? `  + ${images.length} photo(s)` : '')
    + (donnees ? `  + ${donnees['@graph'].map((n) => n['@type']).join(' ')}` : ''));
}

writeFileSync(join(SORTIE, 'pages.json'), `${JSON.stringify(plan, null, 2)}\n`);
console.log(`plan       ${plan.pages.length} adresses, dont ${plan.plan.length} dans le plan du site`
  + (photos ? `, et ${photos} photo(s)` : " ; aucune photo pour l'instant (voir scripts/photos.py)"));
