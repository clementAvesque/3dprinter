// Test local du site avec la VRAIE API en ligne (le VPS OVH) et donc ta vraie imprimante (via ton agent).
//
//   node web_printer_admin/test-en-ligne.js           puis ouvre  http://localhost:5510
//   node web_printer_admin/test-en-ligne.js --local   contre le serveur de CE PC (port 3000), qu'il
//                                                     démarre lui-même et arrête en partant
//
// Le serveur n'est démarré ici QUE si l'API relayée est sur ce PC (--local, API=… ou serveur/dev.env) :
// sans ça rien ne change, l'API est celle en ligne. C'est à ça que sert ce fichier. SANS_SERVEUR=1 pour
// l'empêcher même en local (serveur déjà lancé ailleurs, ou qu'on veut suivre dans sa propre fenêtre).
//
// Les pages de web_printer_admin/en_ligne sont servies ici, et tout ce qui commence par /api/v1 est relayé tel quel
// vers l'API en ligne. Pour le navigateur, site et API ont la même adresse (localhost:5510) : le cookie de session
// reste en SameSite=Strict, aucun réglage à changer sur le serveur, rien n'est déployé.
//
// Sécurité : écoute uniquement sur 127.0.0.1 (invisible depuis le réseau), et le relais refuse toute requête
// d'écriture venant d'une autre page que celle-ci avant de la présenter à l'API comme venant de son propre site.
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

// L'API est celle en ligne (le VPS OVH), et donc la vraie imprimante : c'est à ça que sert ce relais. « --local »
// (ou API=…, ou serveur/dev.env) vise le serveur de ce PC à la place, pour travailler sur son propre code.
const API = new URL(process.env.API
  || (process.argv.includes('--local') ? 'http://127.0.0.1:3000' : 'https://printable-3d.fr'));
const PORT = Number(process.env.PORT || 5510);
const LOCAL = `http://localhost:${PORT}`;
// autres adresses autorisées à utiliser ce relais, séparées par des virgules : par exemple l'adresse HTTPS
// que Tailscale donne à ce PC (ORIGINES=https://mon-pc.mon-reseau.ts.net) pour la PWA du téléphone
const ORIGINES = new Set([LOCAL, `http://127.0.0.1:${PORT}`,
  ...String(process.env.ORIGINES || '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean)]);
const DOSSIER = path.join(__dirname, 'en_ligne');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json' };
const CSP = "default-src 'self'; img-src 'self' data: blob:; script-src 'self'; style-src 'self'; connect-src 'self'; "
  + "font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'";
// en-têtes propres à une connexion : jamais recopiés d'un côté à l'autre
const SAUT = new Set(['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'host']);

function relayer(req, res) {
  const origine = req.headers.origin;
  const ecriture = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (origine && !ORIGINES.has(origine)) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ erreur: 'origine_refusee', detail: 'relais local : autre page refusée' }));
  }
  if (ecriture && !origine) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ erreur: 'origine_refusee', detail: 'relais local : origine absente' }));
  }
  const entetes = {};
  for (const [k, v] of Object.entries(req.headers)) if (!SAUT.has(k) && k !== 'referer') entetes[k] = v;
  entetes.host = API.host;
  if (origine) entetes.origin = API.origin;     // la page vérifiée ci-dessus parle au nom du site de l'API

  // API en https (Fly) ou en http (serveur de développement sur ce PC : API=http://127.0.0.1:3000)
  const local = API.protocol === 'http:';
  const amont = (local ? http : https).request({ hostname: API.hostname, port: API.port || (local ? 80 : 443), path: req.url,
    method: req.method, headers: entetes, ...(local ? {} : { servername: API.hostname }) }, (r) => {
    const h = {};
    for (const [k, v] of Object.entries(r.headers)) if (!SAUT.has(k) && k !== 'strict-transport-security') h[k] = v;
    res.writeHead(r.statusCode, h);
    r.pipe(res);                                  // en continu : SSE (/events) et caméra en direct passent
  });
  amont.on('error', (e) => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ erreur: 'api_injoignable', detail: e.message }));
  });
  res.on('close', () => amont.destroy());       // page fermée : on coupe aussi le flux vers l'amont
  req.pipe(amont);
}

// Ce relais ne sert que des fichiers : aucune page ne cherche à savoir d'où elle vient. Même l'atelier,
// qui est pourtant la page du gérant, découpe sur le serveur qu'il vise — dont l'image porte OrcaSlicer
// — et marche donc aussi bien servie d'ici qu'hébergée un jour sur le serveur de l'API (voir
// en_ligne/README.md).

function fichier(req, res) {
  let p = decodeURIComponent(new URL(req.url, LOCAL).pathname);
  if (p === '/') p = '/index.html';
  if (!path.extname(p)) p += '.html';
  const complet = path.join(DOSSIER, path.normalize(p));
  if (!complet.startsWith(DOSSIER + path.sep) || path.basename(complet) === 'README.md') { res.writeHead(404); return res.end(); }
  fs.readFile(complet, (err, octets) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('introuvable'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(complet)] || 'application/octet-stream', 'Cache-Control': 'no-store',
      'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
    res.end(octets);
  });
}

// ---------------------------------------------------------------- le serveur de l'API, avec le panneau

// Le panneau tout seul ne sert à rien : il ne fait que relayer. Et l'oubli coûte cher — un serveur qui
// n'est pas démarré, ou resté sur une version d'avant (Node ne recharge pas le code d'un processus en
// cours), répond « route_inconnue » à des pages qui, elles, sont à jour. On ne cherche donc plus à se
// souvenir de lancer les deux : le panneau démarre le serveur si l'API qu'il relaie est sur ce PC.
const SERVEUR = path.join(__dirname, '..', 'serveur', 'src', 'index.js');
const SERVEUR_ENV = path.join(__dirname, '..', 'serveur', 'dev.env');
const ICI = ['127.0.0.1', 'localhost', '::1'].includes(API.hostname);

// quelqu'un écoute-t-il déjà là ? Le serveur du gérant tourne peut-être dans une autre fenêtre, et en
// démarrer un second ne ferait que se cogner au port.
const ecoute = (port) => new Promise((ok) => {
  const prise = net.connect({ port, host: '127.0.0.1' });
  const fin = (r) => { prise.destroy(); ok(r); };
  prise.on('connect', () => fin(true)).on('error', () => fin(false));
  prise.setTimeout(500, () => fin(false));
});

let enfant = null;

function arreter() {
  if (enfant && !enfant.killed) enfant.kill();
  enfant = null;
}

async function demarrerServeur() {
  const port = Number(API.port || 80);
  if (await ecoute(port)) {
    console.log(`Serveur      : déjà en écoute sur le port ${port}, je le laisse tranquille`);
    return true;
  }
  if (!fs.existsSync(SERVEUR)) {
    console.error(`Serveur introuvable : ${SERVEUR}`);
    return false;
  }
  const args = ['--disable-warning=ExperimentalWarning'];
  if (fs.existsSync(SERVEUR_ENV)) args.unshift(`--env-file=${SERVEUR_ENV}`);
  console.log(`Serveur      : démarrage de ${path.relative(process.cwd(), SERVEUR) || SERVEUR}…`);
  enfant = spawn(process.execPath, [...args, SERVEUR], { stdio: ['ignore', 'pipe', 'pipe'] });
  // ses lignes sont préfixées : à deux dans la même fenêtre, on doit savoir qui parle
  for (const flux of [enfant.stdout, enfant.stderr]) {
    let reste = '';
    flux.setEncoding('utf8').on('data', (bout) => {
      const lignes = (reste + bout).split('\n');
      reste = lignes.pop();
      for (const l of lignes) console.log(`[serveur] ${l}`);
    });
  }
  let parti = null;
  enfant.on('exit', (code) => { parti = code ?? 'signal'; enfant = null; });
  // il a du travail au démarrage (base, PKI, profils) : on lui laisse le temps de répondre
  for (let i = 0; i < 60; i++) {
    if (parti !== null) {
      console.error(`Le serveur s'est arrêté tout de suite (code ${parti}) : lis ses lignes [serveur] ci-dessus.`);
      return false;
    }
    if (await ecoute(port)) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  console.error(`Le serveur n'a pas répondu sur le port ${port} en 30 s.`);
  arreter();
  return false;
}

// ---------------------------------------------------------------- démarrage

const relais = http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) return relayer(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  fichier(req, res);
}).on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Le port ${PORT} est déjà pris : relance avec un autre, ex. PORT=5511` : e.message);
  arreter();
  process.exit(1);
});

// le serveur qu'on a démarré s'arrête avec ce panneau : il n'a aucune raison de lui survivre
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => { arreter(); process.exit(0); });
}
process.on('exit', arreter);

(async () => {
  if (ICI && !process.env.SANS_SERVEUR && !(await demarrerServeur())) process.exit(1);
  relais.listen(PORT, '127.0.0.1', () => {
    console.log(`Site de test : ${LOCAL}/connexion.html`);
    console.log(`API relayée  : ${API.origin}  (ton agent doit tourner pour joindre l'imprimante)`);
  });
})();

