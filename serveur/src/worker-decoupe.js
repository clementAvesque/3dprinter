'use strict';
// Worker de découpe : petit serveur HTTP qui reçoit des pièces et des profils, appelle le noyau, renvoie le
// gcode. Il tourne sur la machine de découpe allumée à la demande, qui n'a PAS le volume de données (un
// volume Fly ne s'attache qu'à une seule machine) : tout passe donc par le réseau privé.
//
//   node src/worker-decoupe.js        (WORKER_PORT, WORKER_SECRET, ORCA_CMD, ORCA_DELAI_MS)
//
// Enveloppe, dans les deux sens, pour éviter le base64 sur des STL de plusieurs dizaines de Mo :
//   [4 octets big-endian : taille du JSON][JSON utf8][octets bruts concaténés]
// Aller  : JSON { delaiMs, profils, pieces: [{ nom, quantite, taille, places }] } puis les STL dans l'ordre.
// Retour : JSON { ok: true, taille } puis le gcode, ou JSON { ok: false, message, connue } seul.

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { creerNoyau, ErreurDecoupe } = require('./orca-noyau');

const PORT = Number(process.env.WORKER_PORT || 3001);
const SECRET = process.env.WORKER_SECRET || '';
const DELAI_MS = Number(process.env.ORCA_DELAI_MS || 40 * 60e3);

function emballer(objet, octets) {
  const tete = Buffer.from(JSON.stringify(objet), 'utf8');
  const taille = Buffer.alloc(4);
  taille.writeUInt32BE(tete.length, 0);
  return Buffer.concat([taille, tete, octets || Buffer.alloc(0)]);
}

function deballer(corps) {
  if (corps.length < 4) throw new Error('enveloppe trop courte');
  const n = corps.readUInt32BE(0);
  if (corps.length < 4 + n) throw new Error('enveloppe incomplète');
  return { entete: JSON.parse(corps.subarray(4, 4 + n).toString('utf8')), octets: corps.subarray(4 + n) };
}

const lireCorps = (req) => new Promise((ok, ko) => {
  const morceaux = [];
  let total = 0;
  req.on('data', (d) => {
    total += d.length;
    if (total > 512e6) { ko(new Error('corps trop gros')); req.destroy(); return; }
    morceaux.push(d);
  });
  req.on('end', () => ok(Buffer.concat(morceaux)));
  req.on('error', ko);
});

function creerServeur({ noyau, secret = SECRET } = {}) {
  const n = noyau || creerNoyau({ commande: process.env.ORCA_CMD, delaiMs: DELAI_MS });
  let occupe = false;

  return http.createServer(async (req, res) => {
    const repondre = (code, objet, octets) => {
      const corps = emballer(objet, octets);
      res.writeHead(code, { 'content-type': 'application/octet-stream', 'content-length': corps.length });
      res.end(corps);
    };
    if (req.method === 'GET' && req.url === '/sante') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, orca: n.actif, occupe }));
    }
    if (req.method !== 'POST' || req.url !== '/decouper') {
      res.writeHead(404); return res.end();
    }
    // secret partagé : le reseau privé de Fly n'est pas joignable de l'extérieur, mais une machine de
    // découpe ne doit pas non plus accepter n'importe quel appel venu du réseau interne.
    if (!secret || req.headers['x-secret'] !== secret) {
      res.writeHead(403); return res.end();
    }
    if (occupe) return repondre(409, { ok: false, message: 'worker déjà occupé', connue: false });

    occupe = true;
    const dossier = await fsp.mkdtemp(path.join(os.tmpdir(), 'decoupe-'));
    try {
      const { entete, octets } = deballer(await lireCorps(req));
      let o = 0;
      const pieces = entete.pieces.map((p) => {
        const stl = octets.subarray(o, o + p.taille);
        o += p.taille;
        return { nom: p.nom, quantite: p.quantite, stl, places: p.places || null };
      });
      if (o !== octets.length) throw new Error(`tailles incohérentes (${o} contre ${octets.length})`);

      const t = Date.now();
      const { gcode } = await n.decouperPlateau({ pieces, profils: entete.profils, dossier });
      const octetsGcode = fs.readFileSync(gcode);
      console.log(`[worker] ${pieces.length} pièce(s) découpée(s) en ${Math.round((Date.now() - t) / 1000)} s, `
        + `gcode de ${Math.round(octetsGcode.length / 1024)} Ko`);
      repondre(200, { ok: true, taille: octetsGcode.length }, octetsGcode);
    } catch (e) {
      console.error(`[worker] échec : ${e.message}`);
      repondre(200, { ok: false, message: e.message, connue: e instanceof ErreurDecoupe });
    } finally {
      occupe = false;
      await fsp.rm(dossier, { recursive: true, force: true }).catch(() => {});
    }
  });
}

if (require.main === module) {
  if (!SECRET) { console.error('[worker] WORKER_SECRET manquant'); process.exit(1); }
  creerServeur().listen(PORT, '::', () => console.log(`[worker] prêt sur le port ${PORT}`));
}

module.exports = { creerServeur, emballer, deballer };
