'use strict';
// API publique /api/v1 (Express) : le site en ligne lit l'état gardé par le serveur et agit sur les
// machines à travers l'agent (hub). Routes décrites dans le cahier des charges.

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const Busboy = require('busboy');
const S = require('./securite');
const { COMMANDES, valider, definition, verifierValeur, TYPES } = require('./protocole');
const { creerAuth, EMAIL_RE, asynchrone } = require('./auth');
const { ErreurHub } = require('./hub');
const { creerClients } = require('./clients');
const { creerBoutique } = require('./boutique');
const { creerCourriel } = require('./courriel');
const { creerPaiements } = require('./paiements');

const ROLES = ['lecteur', 'operateur', 'admin'];

function creerApi({ config, db, hub, journal, courriel = creerCourriel(config), paiements = creerPaiements(config) }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.api.trustProxy);
  // vraie IP du visiteur fournie par l'hébergeur : sert aux limites de débit et au journal d'audit.
  // Sans elle, derrière Fly, tout le monde aurait la même IP (celle du proxy) et partagerait les limites.
  if (config.api.enteteIpClient) {
    app.use((req, res, next) => {
      const ip = String(req.headers[config.api.enteteIpClient] || '').trim();
      if (/^[0-9a-fA-F.:]{3,45}$/.test(ip)) Object.defineProperty(req, 'ip', { value: ip, configurable: true });
      next();
    });
  }
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      // le site (dossier site/) ne charge que ses propres fichiers : aucun script ni style venu d'ailleurs
      directives: {
        'img-src': ["'self'", 'data:', 'blob:'], 'frame-ancestors': ["'none'"], 'connect-src': ["'self'"],
        'script-src': ["'self'"], 'style-src': ["'self'"], 'font-src': ["'self'"], 'form-action': ["'self'"],
        // en local (http://localhost) : ne pas forcer https sur les fichiers du site
        ...(config.api.cookieSecure ? {} : { 'upgrade-insecure-requests': null }),
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
    strictTransportSecurity: { maxAge: 31536000, includeSubDomains: true },
    crossOriginResourcePolicy: { policy: 'same-origin' },
  }));

  // ------------------------------------------------------------ une seule adresse pour le site
  // Le site répond sur printable-3d.fr, sur www, et sur l'adresse technique .fly.dev : trois noms pour
  // un contenu identique. La balise canonique de index.html n'est qu'un indice que les moteurs peuvent
  // ignorer, et l'adresse .fly.dev reste explorable telle quelle — d'où une redirection, qui tranche.
  // Jamais sur /api/ ni /sante : la surveillance de l'hébergeur appelle /sante sur l'adresse interne de
  // la machine, et un 301 la ferait passer pour en panne. Jamais en développement non plus : l'adresse
  // de référence y est http://localhost (dev.env), donc la condition ci-dessous écarte le cas.
  const HOTE_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/;
  const adresseSite = (() => {
    try {
      const u = new URL(config.boutique.urlSite);
      return u.protocol === 'https:' && !HOTE_LOCAL.test(u.host) ? u : null;
    } catch { return null; }
  })();
  if (adresseSite) {
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path === '/sante' || req.path.startsWith('/api/')) return next();
      const hote = String(req.headers.host || '').toLowerCase();
      // un appel direct à la machine (tests, sonde locale) n'a rien à voir avec un visiteur : on le laisse
      if (!hote || hote === adresseSite.host || HOTE_LOCAL.test(hote)) return next();
      return res.redirect(301, adresseSite.origin + req.originalUrl);
    });
  }

  // site sur un autre domaine : seul celui-là, avec cookies
  if (config.api.origineSite) {
    app.use((req, res, next) => {
      if (req.headers.origin === config.api.origineSite) {
        res.set({ 'Access-Control-Allow-Origin': config.api.origineSite, 'Access-Control-Allow-Credentials': 'true',
          'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token', 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
          Vary: 'Origin' });
        if (req.method === 'OPTIONS') return res.sendStatus(204);
      }
      next();
    });
  }

  const auth = creerAuth({ db, config, journal });
  const { exige, confirme } = auth;
  const clients = creerClients({ db, config, journal, courriel });
  const boutique = creerBoutique({ config, db, hub, journal, courriel, paiements, clients, exige, confirme });
  app.locals.boutique = boutique;
  app.locals.courriel = courriel;
  // vérification de santé de l'hébergeur : ne révèle rien (ni état de l'agent, ni version)
  app.get('/sante', (req, res) => res.json({ ok: true }));
  const api = express.Router();
  api.use(express.json({ limit: '64kb', strict: true }));
  api.use(auth.charger);
  api.use(auth.csrf);
  api.use(rateLimit({
    windowMs: 60e3, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false,
    keyGenerator: (req) => (req.user ? `u${req.user.id}` : req.ip),
    // flux longs (temps réel, vidéo, téléchargement) : ne comptent qu'à l'ouverture
    message: { erreur: 'trop_de_requetes', detail: '120 requêtes par minute maximum' },
  }));
  api.use(auth.routes);

  const cache = path.join(config.donnees, 'cache');
  const uploads = path.join(config.donnees, 'uploads');
  fs.mkdirSync(cache, { recursive: true });
  fs.mkdirSync(uploads, { recursive: true });

  // ------------------------------------------------------------ outils

  const erreur = (res, e) => {
    if (res.headersSent) return res.destroy();
    if (e instanceof ErreurHub) return res.status(e.statut).json({ erreur: e.code, detail: e.detail || undefined });
    console.error(e);
    return res.status(500).json({ erreur: 'erreur_interne' });
  };

  const repondre = (res, r) => (r.ok ? res.json({ ok: true, resultat: r.resultat })
    : res.status(409).json({ erreur: r.erreur || 'refuse_par_la_machine', detail: r.detail || undefined }));

  function machineConnue(req, res, next) {
    if (!hub.machine(req.params.m)) {
      return hub.lien ? res.status(404).json({ erreur: 'machine_inconnue' })
        : res.status(503).json({ erreur: 'agent_hors_ligne', detail: 'l\'agent n\'est pas connecté' });
    }
    next();
  }

  const qui = (req) => req.user?.email || null;

  // commande de la liste fermée : rôle et confirmation lus dans le protocole commun
  function commande(methode, chemin, action, extraire = (req) => req.body || {}) {
    const def = COMMANDES[action];
    const chaine = [exige(def.role), machineConnue];
    if (def.confirmation) chaine.push(confirme);
    api[methode](chemin, ...chaine, asynchrone(async (req, res) => {
      const params = extraire(req);
      const cible = `${req.params.m} ${action}`;
      if (def.longue) {
        const v = valider(action, params);
        if (v.erreur) return res.status(400).json({ erreur: 'parametres', detail: v.champ ? `${v.champ} : ${v.erreur}` : v.erreur });
        const op = hub.operation(req.params.m, action, params, {
          user: qui(req),
          apres: (o) => journal('commande', { req, cible, resultat: o.statut, detail: o.detail || o.erreur }),
        });
        return res.status(202).json({ operation: op.id });
      }
      try {
        const r = await hub.commande(req.params.m, action, params, { user: qui(req) });
        journal('commande', { req, cible, resultat: r.ok ? 'ok' : 'refuse', detail: r.detail || r.erreur });
        repondre(res, r);
      } catch (e) {
        journal('commande', { req, cible, resultat: 'erreur', detail: e.code || e.message });
        erreur(res, e);
      }
    }));
  }

  // ------------------------------------------------------------ machines et temps réel

  api.get('/machines', exige('lecteur'), (req, res) => {
    res.json({ agent: hub.statut(), machines: [...hub.machines.values()].map((m) => ({
      id: m.id, nom: m.nom, enLigne: m.enLigne && !!hub.lien, etat: m.etat?.state ?? null, maj: m.recu || null,
    })) });
  });

  api.get('/machines/:m', exige('lecteur'), machineConnue, (req, res) => {
    const m = hub.machine(req.params.m);
    res.json({ id: m.id, nom: m.nom, enLigne: m.enLigne && !!hub.lien, maj: m.recu || null, etat: m.etat });
  });

  api.get('/operations/:id', exige('lecteur'), (req, res) => {
    const op = hub.operations.get(String(req.params.id));
    if (!op) return res.status(404).json({ erreur: 'operation_inconnue' });
    res.json(op);
  });

  // flux temps réel (Server-Sent Events) : état des machines, agent, opérations, fichiers
  api.get('/events', exige('lecteur'), (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive',
      'X-Accel-Buffering': 'no' });
    const envoyer = (nom, donnees) => res.write(`event: ${nom}\ndata: ${JSON.stringify(donnees)}\n\n`);
    envoyer('agent', hub.statut());
    for (const m of hub.machines.values()) if (m.etat) envoyer('etat', { machine: m.id, donnees: m.etat });
    const surEvenement = (e) => envoyer(e.nom, { machine: e.machine, donnees: e.donnees });
    const surAgent = (s) => envoyer('agent', s);
    const surOperation = (op) => envoyer('operation', op);
    hub.on('evenement', surEvenement);
    hub.on('agent', surAgent);
    hub.on('operation', surOperation);
    const session = req.session.id;
    const battement = setInterval(() => {
      // la session expire (inactivité, déconnexion) : le flux s'arrête aussi
      if (!db.prepare('SELECT 1 FROM sessions WHERE id = ?').get(session)) return res.end();
      res.write(': battement\n\n');
    }, 20e3);
    req.on('close', () => {
      clearInterval(battement);
      hub.off('evenement', surEvenement);
      hub.off('agent', surAgent);
      hub.off('operation', surOperation);
    });
  });

  api.get('/machines/:m/temperatures', exige('lecteur'), machineConnue, (req, res) => {
    res.json(hub.machine(req.params.m).temperatures);
  });

  // ------------------------------------------------------------ commandes

  commande('post', '/machines/:m/print', 'print.start');
  commande('post', '/machines/:m/print/pause', 'print.pause');
  commande('post', '/machines/:m/print/resume', 'print.resume');
  commande('post', '/machines/:m/print/cancel', 'print.cancel');
  commande('put', '/machines/:m/speed', 'print.speed');
  commande('put', '/machines/:m/flow', 'print.flow');
  commande('put', '/machines/:m/temperature', 'temperature.set');
  commande('post', '/machines/:m/home', 'move.home');
  commande('post', '/machines/:m/move', 'move.jog');
  commande('post', '/machines/:m/motors/off', 'motors.off');
  commande('put', '/machines/:m/fan', 'fan.set');
  commande('put', '/machines/:m/light', 'light.set');
  commande('post', '/machines/:m/filament/load', 'filament.load');
  commande('post', '/machines/:m/filament/unload', 'filament.unload');
  commande('post', '/machines/:m/filament/extrude', 'filament.extrude');
  commande('post', '/machines/:m/ace/dry', 'ace.dry.start');
  commande('delete', '/machines/:m/ace/dry', 'ace.dry.stop');
  commande('post', '/machines/:m/gcode', 'gcode.raw');
  commande('post', '/machines/:m/files/sync', 'files.sync');
  commande('post', '/machines/:m/recordings/start', 'record.start');
  commande('post', '/machines/:m/recordings/stop', 'record.stop');
  commande('put', '/machines/:m/recordings/auto', 'record.auto');

  api.get('/machines/:m/recordings', exige('lecteur'), machineConnue, asynchrone(async (req, res) => {
    try {
      const r = await hub.commande(req.params.m, 'record.list', {}, { user: qui(req) });
      if (!r.ok) return repondre(res, r);
      res.json(r.resultat);
    } catch (e) { erreur(res, e); }
  }));

  api.get('/machines/:m/recordings/auto', exige('lecteur'), machineConnue, (req, res) => {
    res.json(hub.machine(req.params.m).etat?.auto_record ?? null);
  });

  api.get('/machines/:m/history', exige('lecteur'), machineConnue, asynchrone(async (req, res) => {
    const m = hub.machine(req.params.m);
    if (m.historique && Date.now() - m.historique.t < 30e3) return res.json(m.historique.liste);
    try {
      const r = await hub.commande(m.id, 'history.machine', {}, { user: qui(req) });
      if (!r.ok) return repondre(res, r);
      m.historique = { t: Date.now(), liste: r.resultat };
      res.json(r.resultat);
    } catch (e) { erreur(res, e); }
  }));

  // ------------------------------------------------------------ fichiers

  const nomValide = (nom) => !verifierValeur(definition({ type: 'fichier' }), nom);

  api.get('/machines/:m/files', exige('lecteur'), machineConnue, asynchrone(async (req, res) => {
    const m = hub.machine(req.params.m);
    if (m.fichiers && req.query.rafraichir !== '1') return res.json(m.fichiers);
    try {
      const r = await hub.rafraichirFichiers(m.id);
      if (r.ok) return res.json(r.resultat);
      repondre(res, r);
    } catch (e) { erreur(res, e); }
  }));

  // envoi d'un gcode : reçu ici (200 Mo max), vérifié, puis transmis à l'agent par morceaux
  api.post('/machines/:m/files', exige('operateur'), machineConnue, (req, res) => {
    let bb;
    try {
      bb = Busboy({ headers: req.headers, limits: { files: 1, fields: 0, fileSize: config.uploadMaxOctets, parts: 1 } });
    } catch {
      return res.status(400).json({ erreur: 'multipart_attendu' });
    }
    let recu = false;
    bb.on('file', (champ, flux, info) => {
      recu = true;
      const nom = String(info.filename || '').split(/[\\/]/).pop();
      if (champ !== 'file' || !nomValide(nom)) {
        flux.resume();
        return res.status(400).json({ erreur: 'nom_de_fichier_refuse', detail: '.gcode, .g ou .gco, sans chemin' });
      }
      const transfert = crypto.randomBytes(12).toString('base64url');
      const chemin = path.join(uploads, `${transfert}.part`);
      const hash = crypto.createHash('sha256');
      let taille = 0;
      const sortie = fs.createWriteStream(chemin, { flags: 'wx' });
      flux.on('data', (d) => { hash.update(d); taille += d.length; });
      flux.pipe(sortie);
      const nettoyer = () => fs.promises.unlink(chemin).catch(() => {});
      flux.on('limit', () => {
        flux.unpipe(sortie); sortie.destroy(); nettoyer();
        if (!res.headersSent) res.status(413).json({ erreur: 'fichier_trop_gros', detail: `${config.uploadMaxOctets / 1048576} Mo max` });
      });
      sortie.on('finish', () => {
        if (res.headersSent) return nettoyer();
        if (!taille) { nettoyer(); return res.status(400).json({ erreur: 'fichier_vide' }); }
        const params = { fichier: nom, taille, sha256: hash.digest('hex'), transfert };
        const v = valider('file.upload', params);
        if (v.erreur) { nettoyer(); return res.status(400).json({ erreur: 'parametres', detail: v.erreur }); }
        const op = hub.operation(req.params.m, 'file.upload', params, {
          user: qui(req),
          envoi: (c) => hub.envoyerFichier(c, chemin, transfert),
          apres: (o) => {
            nettoyer();
            journal('fichier.envoi', { req, cible: `${req.params.m} ${nom}`, resultat: o.statut, detail: o.detail || `${taille} octets` });
            if (o.statut === 'ok') hub.rafraichirFichiers(req.params.m).catch(() => {});
          },
        });
        res.status(202).json({ operation: op.id });
      });
      sortie.on('error', () => { nettoyer(); if (!res.headersSent) res.status(500).json({ erreur: 'ecriture_impossible' }); });
    });
    bb.on('close', () => { if (!recu && !res.headersSent) res.status(400).json({ erreur: 'aucun_fichier' }); });
    bb.on('error', () => { if (!res.headersSent) res.status(400).json({ erreur: 'multipart_invalide' }); });
    req.pipe(bb);
  });

  // cache local des miniatures et aperçus 3D : clé = machine + nom + taille du fichier
  function cleCache(m, nom, suffixe) {
    const f = (m.fichiers || []).find((x) => x.nom === nom);
    return path.join(cache, crypto.createHash('sha1').update(`${m.id}|${nom}|${f?.taille_octets ?? '?'}`).digest('hex') + suffixe);
  }

  async function obtenir(req, m, nom, action, suffixeBin, suffixeMeta) {
    const bin = cleCache(m, nom, suffixeBin);
    const meta = suffixeMeta && cleCache(m, nom, suffixeMeta);
    if (fs.existsSync(bin) && (!meta || fs.existsSync(meta))) return { bin, meta };
    const r = await hub.commande(m.id, action, { fichier: nom }, { user: qui(req) });
    if (!r.ok) return { r };
    let octets = r.octets || Buffer.alloc(0), resultat = r.resultat;
    // aperçu 3D d'un gros plateau : l'agent joint la description des couches au transfert, devant les segments
    // (trop grosse pour sa réponse JSON). resultat.meta_jointe = sa taille en octets.
    const jointe = resultat?.meta_jointe;
    if (meta && jointe !== undefined) {
      if (!Number.isInteger(jointe) || jointe < 2 || jointe > octets.length) {
        throw new ErreurHub(502, 'apercu_invalide', 'description de l\'aperçu jointe invalide');
      }
      try { resultat = JSON.parse(octets.subarray(0, jointe).toString('utf8')); } catch {
        throw new ErreurHub(502, 'apercu_invalide', 'description de l\'aperçu illisible');
      }
      octets = octets.subarray(jointe);
    }
    await fs.promises.writeFile(bin, octets);
    if (meta) await fs.promises.writeFile(meta, JSON.stringify(resultat));
    else await fs.promises.writeFile(`${bin}.mime`, r.mime || 'image/png');
    return { bin, meta };
  }

  // trajets 3D de la plaque qui porte ce fichier sur cette machine (« a_faire/P0013_... » ou, une fois rangée,
  // « imprimees/... ») : ceux du devis découpé, gcode/devis-<id>.trajets.json + .trajets.bin.gz ; null sinon
  function trajetsPlaque(machine, nom) {
    const l = db.prepare(`SELECT gcode_chemin FROM lots WHERE imprimante_id = ? AND (fichier_machine = ? OR rangement = ?)
      AND statut != 'annulee' AND gcode_chemin IS NOT NULL ORDER BY id DESC LIMIT 1`).get(machine, nom, nom);
    const base = l && /^(gcode\/devis-\d+)\.gcode\.gz$/.exec(l.gcode_chemin)?.[1];
    if (!base) return null;
    const meta = path.join(config.donnees, `${base}.trajets.json`);
    const bin = path.join(config.donnees, `${base}.trajets.bin.gz`);
    return fs.existsSync(meta) && fs.existsSync(bin) ? { meta, bin } : null;
  }

  // /machines/:m/files/<nom avec sous-dossiers>[/thumbnail | /toolpath | /toolpath-bin]
  api.get('/machines/:m/files/*', exige('lecteur'), machineConnue, asynchrone(async (req, res) => {
    const m = hub.machine(req.params.m);
    const suite = String(req.params[0]);
    const quoi = ['thumbnail', 'toolpath', 'toolpath-bin'].find((s) => suite.endsWith(`/${s}`));
    const nom = quoi ? suite.slice(0, -(quoi.length + 1)) : null;
    if (!quoi || !nomValide(nom)) return res.status(404).json({ erreur: 'route_inconnue' });
    try {
      if (quoi === 'thumbnail') {
        const o = await obtenir(req, m, nom, 'file.thumbnail', '.img');
        if (o.r) return repondre(res, o.r);
        // no-cache : le navigateur garde une copie mais la revalide (ETag) à chaque fois. Un même nom de fichier
        // peut désigner un autre gcode (fichier remplacé) : une copie gardée 1 h sans vérifier était fausse.
        res.set({ 'Content-Type': fs.readFileSync(`${o.bin}.mime`, 'utf8'), 'Cache-Control': 'private, no-cache' });
        return res.sendFile(o.bin);
      }
      // plaque de la boutique : trajets déjà calculés par le serveur à la découpe (même format que l'agent).
      // Servis directement : instantané, et la Raspberry n'a pas à relire un gcode de 50 Mo.
      const plaque = trajetsPlaque(m.id, nom);
      if (plaque) {
        res.set('Cache-Control', 'private, no-cache');
        if (quoi === 'toolpath') return res.type('application/json').sendFile(plaque.meta);
        res.set({ 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'gzip' });
        return res.sendFile(plaque.bin);
      }
      const o = await obtenir(req, m, nom, 'file.toolpath', '.bin', '.json');
      if (o.r) return repondre(res, o.r);
      res.set('Cache-Control', 'private, no-cache');
      if (quoi === 'toolpath') return res.type('application/json').sendFile(o.meta);
      res.set('Content-Type', 'application/octet-stream');
      return res.sendFile(o.bin);
    } catch (e) { erreur(res, e); }
  }));

  // déplacer un gcode d'un dossier à l'autre sur l'imprimante (page Imprimer) : « a_faire/ » vers
  // « imprimees/ » quand c'est rangé, et l'inverse. Pas de code 2FA : rien n'est perdu, un déplacement se
  // refait dans l'autre sens.
  //
  // Si le gcode est celui d'une plaque, la plaque suit son fichier. Sans ça le serveur garderait l'ancien
  // chemin : « Lancer » renverrait un gcode que la machine a déjà, et le nettoyage des orphelins pourrait
  // s'occuper d'un fichier qui n'est plus là où on croit. Le statut de la plaque, lui, ne bouge pas :
  // ranger n'est pas imprimer (voir plaques.js, classer()).
  api.post('/machines/:m/files/move', exige(COMMANDES['file.move'].role), machineConnue, asynchrone(async (req, res) => {
    const source = String(req.body?.source ?? '');
    const destination = String(req.body?.destination ?? '');
    if (!nomValide(source) || !nomValide(destination)) return res.status(400).json({ erreur: 'nom_de_fichier_refuse' });
    if (source === destination) return res.status(400).json({ erreur: 'meme_dossier', detail: 'le gcode est déjà là' });
    // le fichier en cours d'impression ne bouge pas : la machine lit dedans
    if (source === hub.machine(req.params.m)?.etat?.print?.filename) {
      return res.status(409).json({ erreur: 'fichier_en_impression', detail: 'ce gcode est en train d\'être imprimé' });
    }
    try {
      const r = await hub.commande(req.params.m, 'file.move', { source, destination }, { user: qui(req) });
      journal('commande', { req, cible: `${req.params.m} file.move ${source}`, resultat: r.ok ? 'ok' : 'refuse',
        detail: r.detail || r.erreur || `-> ${destination}` });
      if (r.ok) {
        db.prepare('UPDATE lots SET fichier_machine = ? WHERE imprimante_id = ? AND fichier_machine = ?')
          .run(destination, req.params.m, source);
        hub.rafraichirFichiers(req.params.m).catch(() => {});
      }
      repondre(res, r);
    } catch (e) { erreur(res, e); }
  }));

  api.delete('/machines/:m/files/*', exige(COMMANDES['file.delete'].role), machineConnue, confirme, asynchrone(async (req, res) => {
    const nom = String(req.params[0]);
    if (!nomValide(nom)) return res.status(400).json({ erreur: 'nom_de_fichier_refuse' });
    try {
      const r = await hub.commande(req.params.m, 'file.delete', { fichier: nom }, { user: qui(req) });
      journal('commande', { req, cible: `${req.params.m} file.delete ${nom}`, resultat: r.ok ? 'ok' : 'refuse', detail: r.detail || r.erreur });
      if (r.ok) hub.rafraichirFichiers(req.params.m).catch(() => {});
      repondre(res, r);
    } catch (e) { erreur(res, e); }
  }));

  // ------------------------------------------------------------ caméra et vidéos

  api.get('/machines/:m/camera/snapshot', exige('lecteur'), machineConnue, asynchrone(async (req, res) => {
    try {
      const r = await hub.commande(req.params.m, 'camera.snapshot', {}, { user: qui(req) });
      if (!r.ok) return repondre(res, r);
      res.set({ 'Content-Type': r.mime || 'image/jpeg', 'Cache-Control': 'no-store' }).send(r.octets);
    } catch (e) { erreur(res, e); }
  }));

  // flux vidéo en direct (MJPEG) : l'agent n'envoie des images que tant qu'au moins une page regarde
  api.get('/machines/:m/camera/stream', exige('lecteur'), machineConnue, (req, res) => {
    res.writeHead(200, { 'Content-Type': 'multipart/x-mixed-replace; boundary=image', 'Cache-Control': 'no-store',
      Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    const retirer = hub.ajouterSpectateur(req.params.m, (jpeg) => {
      if (res.writableLength > 2 * 1024 * 1024) return;   // spectateur trop lent : on saute des images
      res.write(`--image\r\nContent-Type: image/jpeg\r\nContent-Length: ${jpeg.length}\r\n\r\n`);
      res.write(jpeg);
      res.write('\r\n');
    });
    const session = req.session.id;
    const controle = setInterval(() => {
      if (!db.prepare('SELECT 1 FROM sessions WHERE id = ?').get(session)) res.end();
    }, 60e3);
    req.on('close', () => { clearInterval(controle); retirer(); });
  });

  const nomVideo = (nom) => !verifierValeur(TYPES.video, nom);

  api.get('/machines/:m/recordings/:nom', exige('lecteur'), machineConnue, asynchrone(async (req, res) => {
    const nom = String(req.params.nom);
    if (!nomVideo(nom)) return res.status(400).json({ erreur: 'nom_refuse' });
    try {
      const r = await hub.commande(req.params.m, 'record.download', { nom }, {
        user: qui(req),
        sink: res,
        debut: (rep, t) => res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': t.taille,
          'Content-Disposition': `${req.query.telecharger === '1' ? 'attachment' : 'inline'}; filename="${nom}"`,
          'Cache-Control': 'private, no-store' }),
      });
      if (!r.ok && !res.headersSent) repondre(res, r);
    } catch (e) { erreur(res, e); }
  }));

  api.delete('/machines/:m/recordings/:nom', exige(COMMANDES['record.delete'].role), machineConnue, confirme, asynchrone(async (req, res) => {
    const nom = String(req.params.nom);
    if (!nomVideo(nom)) return res.status(400).json({ erreur: 'nom_refuse' });
    try {
      const r = await hub.commande(req.params.m, 'record.delete', { nom }, { user: qui(req) });
      journal('commande', { req, cible: `${req.params.m} record.delete ${nom}`, resultat: r.ok ? 'ok' : 'refuse' });
      repondre(res, r);
    } catch (e) { erreur(res, e); }
  }));

  // ------------------------------------------------------------ comptes (admin)

  const sansSecret = (u) => ({ id: u.id, email: u.email, nom: u.nom, role: u.role, actif: !!u.actif, cree: u.cree });

  api.get('/users', exige('admin'), (req, res) => {
    res.json(db.prepare('SELECT * FROM utilisateurs ORDER BY id').all().map(sansSecret));
  });

  api.post('/users', exige('admin'), confirme, asynchrone(async (req, res) => {
    const { email, nom, role, motdepasse, ...reste } = req.body || {};
    if (Object.keys(reste).length) return res.status(400).json({ erreur: 'champ_inconnu' });
    if (typeof email !== 'string' || !EMAIL_RE.test(email)) return res.status(400).json({ erreur: 'email_invalide' });
    if (typeof nom !== 'string' || !nom.trim() || nom.length > 80) return res.status(400).json({ erreur: 'nom_invalide' });
    if (!ROLES.includes(role)) return res.status(400).json({ erreur: 'role_invalide' });
    const err = S.politiqueMotDePasse(motdepasse);
    if (err) return res.status(400).json({ erreur: 'mot_de_passe_refuse', detail: err });
    if (db.prepare('SELECT 1 FROM utilisateurs WHERE email = ?').get(email)) return res.status(409).json({ erreur: 'email_deja_utilise' });
    const secret = S.nouveauSecretTotp();
    const codes = S.codesSecours();
    const { lastInsertRowid } = db.prepare(`INSERT INTO utilisateurs (email, nom, role, hash, totp_secret, codes_secours, cree)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(email, nom.trim(), role, await S.hacher(motdepasse), secret,
      JSON.stringify(codes.map((c) => S.sha256(c))), Date.now());
    journal('users.creer', { req, cible: email, resultat: 'ok', detail: role });
    res.status(201).json({ utilisateur: sansSecret(db.prepare('SELECT * FROM utilisateurs WHERE id = ?').get(lastInsertRowid)),
      totp: { secret, url: S.urlTotp(email, secret) }, codes_secours: codes });
  }));

  api.patch('/users/:id', exige('admin'), confirme, (req, res) => {
    const id = Number(req.params.id);
    const u = db.prepare('SELECT * FROM utilisateurs WHERE id = ?').get(id);
    if (!u) return res.status(404).json({ erreur: 'utilisateur_inconnu' });
    const { nom, role, actif, ...reste } = req.body || {};
    if (Object.keys(reste).length) return res.status(400).json({ erreur: 'champ_inconnu' });
    if (id === req.user.id && (role !== undefined || actif !== undefined)) {
      return res.status(400).json({ erreur: 'impossible_sur_soi', detail: 'un admin ne change ni son rôle ni son activation' });
    }
    if (nom !== undefined && (typeof nom !== 'string' || !nom.trim() || nom.length > 80)) return res.status(400).json({ erreur: 'nom_invalide' });
    if (role !== undefined && !ROLES.includes(role)) return res.status(400).json({ erreur: 'role_invalide' });
    if (actif !== undefined && typeof actif !== 'boolean') return res.status(400).json({ erreur: 'actif_invalide' });
    db.prepare('UPDATE utilisateurs SET nom = ?, role = ?, actif = ? WHERE id = ?')
      .run(nom?.trim() ?? u.nom, role ?? u.role, actif === undefined ? u.actif : Number(actif), id);
    if (actif === false || (role && role !== u.role)) auth.toutesSessions.run(id);   // reconnexion obligatoire
    journal('users.modifier', { req, cible: u.email, resultat: 'ok', detail: JSON.stringify({ role, actif }) });
    res.json(sansSecret(db.prepare('SELECT * FROM utilisateurs WHERE id = ?').get(id)));
  });

  api.delete('/users/:id', exige('admin'), confirme, (req, res) => {
    const id = Number(req.params.id);
    if (id === req.user.id) return res.status(400).json({ erreur: 'impossible_sur_soi' });
    const u = db.prepare('SELECT email FROM utilisateurs WHERE id = ?').get(id);
    if (!u) return res.status(404).json({ erreur: 'utilisateur_inconnu' });
    db.prepare('DELETE FROM utilisateurs WHERE id = ?').run(id);
    journal('users.supprimer', { req, cible: u.email, resultat: 'ok' });
    res.json({ ok: true });
  });

  api.post('/users/:id/reinitialiser-2fa', exige('admin'), confirme, (req, res) => {
    const id = Number(req.params.id);
    const u = db.prepare('SELECT email FROM utilisateurs WHERE id = ?').get(id);
    if (!u) return res.status(404).json({ erreur: 'utilisateur_inconnu' });
    const secret = S.nouveauSecretTotp();
    const codes = S.codesSecours();
    db.prepare('UPDATE utilisateurs SET totp_secret = ?, totp_dernier = 0, codes_secours = ? WHERE id = ?')
      .run(secret, JSON.stringify(codes.map((c) => S.sha256(c))), id);
    auth.toutesSessions.run(id);
    journal('users.reinitialiser_2fa', { req, cible: u.email, resultat: 'ok' });
    res.json({ totp: { secret, url: S.urlTotp(u.email, secret) }, codes_secours: codes });
  });

  api.get('/audit', exige('admin'), (req, res) => {
    const limite = Math.min(500, Math.max(1, Number(req.query.limite) || 100));
    const avant = Number(req.query.avant) || Number.MAX_SAFE_INTEGER;
    res.json(db.prepare(`SELECT a.*, u.email FROM audit a LEFT JOIN utilisateurs u ON u.id = a.user_id
      WHERE a.id < ? ORDER BY a.id DESC LIMIT ?`).all(avant, limite));
  });

  // ------------------------------------------------------------ agent (admin)

  api.get('/agent', exige('admin'), (req, res) => {
    const a = db.prepare('SELECT id, revoque, enrole, cle_publique FROM agent WHERE id = ?').get(config.agent.id);
    res.json({ ...hub.statut(), id: config.agent.id, enrole: a ? a.enrole : null, revoque: a ? !!a.revoque : null,
      empreinte_cle: a ? S.sha256(a.cle_publique).slice(0, 16) : null });
  });

  api.post('/agent/revoke', exige('admin'), confirme, (req, res) => {
    db.prepare('UPDATE agent SET revoque = 1 WHERE id = ?').run(config.agent.id);
    hub.revoquer();
    journal('agent.revoquer', { req, cible: config.agent.id, resultat: 'ok' });
    res.json({ ok: true });
  });

  api.post('/agent/enroll', exige('admin'), confirme, (req, res) => {
    const pem = req.body?.cle_publique;
    let cle;
    try { cle = typeof pem === 'string' && pem.length < 1000 && crypto.createPublicKey(pem); } catch { cle = null; }
    if (!cle || cle.asymmetricKeyType !== 'ed25519') return res.status(400).json({ erreur: 'cle_invalide', detail: 'clé publique Ed25519 (PEM) attendue' });
    const propre = cle.export({ type: 'spki', format: 'pem' });
    db.prepare(`INSERT INTO agent (id, cle_publique, revoque, enrole) VALUES (?, ?, 0, ?)
      ON CONFLICT(id) DO UPDATE SET cle_publique = excluded.cle_publique, revoque = 0, enrole = excluded.enrole`)
      .run(config.agent.id, propre, Date.now());
    hub.revoquer();      // l'agent connecté avec l'ancienne clé doit se réauthentifier
    journal('agent.enroler', { req, cible: config.agent.id, resultat: 'ok', detail: S.sha256(propre).slice(0, 16) });
    res.json({ ok: true });
  });

  // ------------------------------------------------------------ boutique (admin)

  api.use('/boutique', boutique.routesAdmin);

  // ------------------------------------------------------------ fin

  api.use((req, res) => res.status(404).json({ erreur: 'route_inconnue' }));
  // eslint-disable-next-line no-unused-vars
  api.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ erreur: 'json_invalide' });
    if (err.type === 'entity.too.large') return res.status(413).json({ erreur: 'requete_trop_grosse' });
    console.error(err);
    if (!res.headersSent) res.status(500).json({ erreur: 'erreur_interne' });
  });

  app.use('/api/v1', api);

  // ------------------------------------------------------------ API du site client (/api/client)
  // comptes clients séparés des comptes admin : autre cookie, autres sessions, aucune route admin ici

  const cl = express.Router();
  cl.use(express.json({ limit: '64kb', strict: true }));
  cl.use(clients.charger);
  cl.use(clients.csrf);
  cl.use(rateLimit({
    windowMs: 60e3, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false,
    keyGenerator: (req) => (req.client ? `c${req.client.id}` : req.ip),
    message: { erreur: 'trop_de_requetes', detail: '120 requêtes par minute maximum' },
  }));
  cl.use(clients.routes);
  cl.use(boutique.routesClient);
  cl.use((req, res) => res.status(404).json({ erreur: 'route_inconnue' }));
  // eslint-disable-next-line no-unused-vars
  cl.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ erreur: 'json_invalide' });
    if (err.type === 'entity.too.large') return res.status(413).json({ erreur: 'requete_trop_grosse' });
    if (err.code === 'COURRIEL') {
      // service d'e-mails en panne ou mal réglé (clé, expéditeur) : le détail reste dans les logs
      console.error(`[courriel] ${err.message}`);
      return res.headersSent ? undefined : res.status(503).json({ erreur: 'courriel_indisponible' });
    }
    console.error(err);
    if (!res.headersSent) res.status(500).json({ erreur: 'erreur_interne' });
  });
  app.use('/api/client', cl);

  // webhooks Stripe : corps brut (la signature porte sur les octets exacts), aucune session ni CSRF :
  // seule la signature HMAC (secret partagé avec Stripe) fait foi
  app.post('/api/stripe/webhook', express.raw({ type: '*/*', limit: '512kb' }), asynchrone(boutique.webhookStripe));

  // tâches de la boutique toutes les heures (purges, rappels, remboursements automatiques)
  const tache = () => boutique.tacheHoraire().catch((e) => console.error('tâche boutique :', e));
  setTimeout(tache, 60e3).unref();
  setInterval(tache, 3600e3).unref();

  // ------------------------------------------------------------ site client (web_printer_user/front/dist)
  // servi à la même adresse que l'API : les liens des e-mails (/verifier, /reinitialiser) y mènent

  const site = config.siteClient;
  const cheminPlan = site ? path.join(site, '.prefigure', 'pages.json') : '';
  if (site && fs.existsSync(path.join(site, 'index.html')) && fs.existsSync(cheminPlan)) {
    // Adresses du site, écrites au build à partir du routeur lui-même et de rien d'autre
    // (web_printer_user/front/src/router.js -> planDesPages, scripts/prefigurer.js -> pages.json).
    // Ce qui n'y figure pas répond 404 : avant, le repli servait index.html avec un code 200 pour
    // n'importe quelle adresse inventée, et le routeur Vue renvoyait vers l'accueil. Les moteurs y
    // voyaient donc un nombre illimité de doublons de la page d'accueil, tous en 200 (« soft 404 »
    // dans la Search Console), explorés à la place des vraies pages.
    //
    // Le plan est lu ici plutôt que recopié : une page ajoutée au routeur est servie, écrite et
    // annoncée dans le plan du site sans qu'aucune liste ait à suivre. Les trois listes à la main
    // qu'il remplace finissaient par se contredire, en silence.
    const PLAN = JSON.parse(fs.readFileSync(cheminPlan, 'utf8'));
    const PAGES = PLAN.pages;
    // Adresses qui ont changé de place : elles sont peut-être déjà dans un index ou dans un signet, donc
    // elles mènent à la nouvelle plutôt que de disparaître. /impression-3d est devenue l'accueil.
    const DEMENAGEES = { '/impression-3d': '/' };
    // /devis/<identifiant public> et /commande/<identifiant public> : la page demande ensuite l'objet à
    // l'API, qui vérifie l'identifiant et le propriétaire. Ici on ne juge que la forme de l'adresse.
    const AVEC_ID = /^\/(devis|commande)\/[A-Za-z0-9-]{1,64}$/;
    // /galerie/<identifiant public d'une publication> : page publique, rendue ici (voir plus bas) et
    // répondant 404 si le projet n'existe pas ou a été retiré par son auteur.
    const PROJET = /^\/galerie\/([A-Za-z0-9-]{1,64})$/;
    // Formulaires de compte : explorables (le site y mène) mais sans intérêt dans un index — personne ne
    // cherche un champ de mot de passe. Un en-tête plutôt qu'une interdiction dans robots.txt : interdire
    // l'exploration empêcherait de lire la consigne, et l'adresse pourrait quand même apparaître, nue.
    // Marquées « sansIndex » sur leur route.
    const SANS_INDEX = PLAN.sansIndex;

    // Pages écrites une fois pour toutes au build (web_printer_user/front/scripts/prefigurer.js) : le
    // texte est dans le fichier servi, pas construit par le navigateur. Sans elles, une page de contenu
    // arrivait vide — lisible par Google en seconde passe, par personne d'autre.
    const PREFIGUREES = path.join(site, '.prefigure');
    const nomPrefigure = (p) => (p === '/' ? 'accueil' : p.slice(1).replace(/\//g, '_'));
    const prefigurees = new Set(fs.existsSync(PREFIGUREES)
      ? fs.readdirSync(PREFIGUREES).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5))
      : []);
    if (!prefigurees.size) console.warn('aucune page préfigurée : le site sera servi vide aux moteurs de recherche');

    // Pages de la galerie : leur contenu vient de la base, elles ne peuvent donc pas être écrites au
    // build comme les autres. Le serveur les rend à la demande, avec exactement le même code
    // (web_printer_user/front/src/entree-ssr.js, compilé dans dist-ssr/ par « npm run build ») : une
    // seule façon d'écrire une page, qu'elle soit figée ou non.
    //
    // Le paquet est chargé une fois, au premier visiteur, et gardé : c'est du code ES, importé depuis un
    // module CommonJS, donc par import() dynamique. Le gabarit (dist/index.html) est lu une fois aussi.
    const CHEMIN_SSR = path.join(site, '..', 'dist-ssr', 'entree-ssr.js');
    const gabarit = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
    let paquetSsr = null;
    const ecrivain = () => (paquetSsr ??= import(url.pathToFileURL(CHEMIN_SSR).href)
      .then((m) => m.ecrirePage)
      .catch((e) => { paquetSsr = null; throw e; }));

    // Plan du site. Les pages qui ne bougent pas viennent du plan écrit au build : chaque route porte
    // la date de sa dernière mise à jour, à côté de son titre et de sa description, là où on la voit en
    // modifiant la page. La galerie s'y ajoute au moment de servir le fichier — une adresse par projet
    // publié, avec sa date réelle : ces pages-là apparaissent et disparaissent avec les publications
    // des clients, aucune liste figée ne peut les suivre. Avant express.static, qui servirait sinon un
    // fichier statique à la place.
    //
    // Le domaine est celui du routeur (PLAN.site), donc exactement celui des adresses de référence
    // écrites dans les pages : un plan du site doit annoncer les adresses canoniques, pas d'autres.
    //
    // Une page qui porte des photos les annonce avec elle, par l'extension image de sitemaps.org :
    // c'est ce que Google Images lit, et Google Images amène ses propres visiteurs. La liste est
    // relevée sur le HTML rendu au build (scripts/prefigurer.js), pas tenue à la main.
    const IMAGE_NS = 'http://www.google.com/schemas/sitemap-image/1.1';
    const entreePlan = (loc, maj, images = []) => `  <url>\n    <loc>${PLAN.site}${loc}</loc>\n`
      + `    <lastmod>${maj}</lastmod>\n`
      + images.map((i) => `    <image:image><image:loc>${PLAN.site}${i}</image:loc></image:image>\n`).join('')
      + '  </url>\n';
    const jourDe = (ms) => new Date(ms).toISOString().slice(0, 10);
    // le préfixe image: n'est déclaré que s'il sert : un espace de noms inutilisé n'apprend rien
    const avecImages = PLAN.plan.some((e) => e.images?.length);
    app.get('/sitemap.xml', (req, res) => {
      const projets = boutique.projetsPublies();
      let x = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
        + (avecImages ? `\n        xmlns:image="${IMAGE_NS}"` : '') + '>\n';
      for (const { adresse, maj, images } of PLAN.plan) x += entreePlan(adresse, maj, images);
      // Galerie vide : elle n'est pas annoncée. Une page qui dit « aucun projet pour le moment » n'a
      // rien à offrir à quelqu'un qui cherche.
      if (projets.length) {
        x += entreePlan('/galerie', jourDe(Math.max(...projets.map((pr) => pr.cree_le))));
        for (const pr of projets) x += entreePlan(`/galerie/${pr.id}`, jourDe(pr.cree_le));
      }
      res.type('application/xml').set('Cache-Control', 'no-cache').send(`${x}</urlset>\n`);
    });

    // /index.html est la même page que / : une seule des deux doit répondre 200. Avant express.static,
    // qui la servirait sinon telle quelle.
    app.get('/index.html', (req, res) => res.redirect(301, '/'));

    // fichiers de build au nom unique (hash) : gardés en cache un an ; le reste revalidé à chaque fois
    app.use('/assets', express.static(path.join(site, 'assets'), { immutable: true, maxAge: '365d' }));
    app.use(express.static(site, { index: false, maxAge: 0 }));

    // pages de l'application (/verifier, /compte, /devis/12...) : index.html, le routeur Vue fait le reste.
    // Pas pour l'API, ni pour un fichier absent (extension) : ceux-là restent des 404.
    const envoyer = (res, code, chemin) => {
      res.status(code).set('Cache-Control', 'no-cache');
      // page introuvable (lien cassé) ou formulaire de compte : rien à indexer
      if (code === 404 || SANS_INDEX.includes(chemin)) res.set('X-Robots-Tag', 'noindex');
      const nom = code === 200 ? nomPrefigure(chemin) : null;
      // la page écrite si elle existe, sinon le gabarit vide que le navigateur remplira (atelier, compte)
      return res.sendFile(prefigurees.has(nom) ? path.join(PREFIGUREES, `${nom}.html`) : path.join(site, 'index.html'));
    };

    // Rend /galerie ou /galerie/<id> et la sert écrite, les projets déposés dedans pour que le
    // navigateur reprenne le même HTML sans rappeler l'API. Un projet retiré n'existe plus : 404.
    const servirGalerie = async (res, chemin) => {
      const id = PROJET.exec(chemin)?.[1];
      let precharge;
      if (id) {
        const projet = boutique.projetPublie(id);
        if (!projet) return envoyer(res, 404, chemin);
        precharge = { parId: { [id]: projet } };
      } else {
        // la liste ET chaque projet : cliquer un projet depuis la galerie n'appelle alors plus l'API
        const liste = boutique.projetsPublies();
        precharge = { liste, parId: Object.fromEntries(liste.map((pr) => [pr.id, pr])) };
      }
      try {
        const { page } = await (await ecrivain())(gabarit, chemin, precharge);
        return res.status(200).set('Cache-Control', 'no-cache').type('html').send(page);
      } catch (e) {
        // Le rendu a échoué (paquet absent, bogue dans une page) : plutôt qu'une erreur, le gabarit vide,
        // que le navigateur remplira comme avant. La page reste utilisable ; seuls les moteurs la voient
        // nue, et la trace dit pourquoi.
        console.error(`rendu de ${chemin} :`, e);
        return envoyer(res, 200, chemin);
      }
    };
    app.get(/^(?!\/api\/|\/sante$)[^.]*$/, (req, res) => {
      const p = req.path;
      const i = req.originalUrl.indexOf('?');
      const requete = i === -1 ? '' : req.originalUrl.slice(i);   // conservée par les redirections
      // barre oblique finale : même page, donc on y renvoie plutôt que de la servir deux fois
      const sansBarre = p.length > 1 ? p.replace(/\/+$/, '') : p;
      if (AVEC_ID.test(sansBarre) || PROJET.test(sansBarre)) {
        // pas de passage en minuscules ici : l'identifiant ferait partie du lot et ne désignerait plus rien
        if (sansBarre !== p) return res.redirect(301, sansBarre + requete);
        return PROJET.test(p) ? servirGalerie(res, p) : envoyer(res, 200, p);
      }
      const normale = sansBarre.toLowerCase();
      if (DEMENAGEES[normale]) return res.redirect(301, DEMENAGEES[normale] + requete);
      if (normale !== p && PAGES.includes(normale)) return res.redirect(301, normale + requete);
      // la galerie est la seule page à être rendue ici même : son contenu change à chaque publication
      if (p === '/galerie') return servirGalerie(res, p);
      return envoyer(res, PAGES.includes(p) ? 200 : 404, p);
    });
  } else if (site && fs.existsSync(path.join(site, 'index.html'))) {
    // Le site est compilé mais sans son plan : il date d'avant pages.json, ou la préfiguration a été
    // sautée. Le servir quand même voudrait dire deviner ses adresses — donc répondre 200 à n'importe
    // quoi, ce que tout le reste de ce fichier s'emploie à empêcher. Mieux vaut le dire franchement.
    console.warn(`plan des pages absent (${cheminPlan}) : relance « npm run build » dans `
      + "web_printer_user/front. En attendant, seule l'API est servie.");
  } else if (site) {
    console.warn(`site client absent (${site}) : seule l'API est servie`);
  }

  app.use((req, res) => res.status(404).json({ erreur: 'route_inconnue' }));
  return app;
}

module.exports = { creerApi };
