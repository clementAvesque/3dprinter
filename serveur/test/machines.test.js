'use strict';
// Orchestration de la machine de découpe à la demande, contre une API Fly SIMULÉE et un VRAI worker.
// Seul OrcaSlicer est faux (test/faux-orca.js). Ce qui est vérifié ici : la machine est détruite quoi
// qu'il arrive — c'est elle qui facture — et les orphelines sont retrouvées.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { creerMachines, PREFIXE } = require('../src/machines-fly');
const { creerNoyau } = require('../src/orca-noyau');
const { creerServeur } = require('../src/worker-decoupe');

const SECRET = 'secret-machines';
const FAUX_ORCA = [process.execPath, path.join(__dirname, 'faux-orca.js')];
const muet = { log() {}, warn() {}, error() {} };

function cube(c = 20) {
  const s = [[0, 0, 0], [c, 0, 0], [c, c, 0], [0, c, 0], [0, 0, c], [c, 0, c], [c, c, c], [0, c, c]];
  const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  const buf = Buffer.alloc(84 + faces.length * 50);
  buf.writeUInt32LE(faces.length, 80);
  faces.forEach((f, i) => f.forEach((v, k) => s[v].forEach((x, d) => buf.writeFloatLE(x, 84 + i * 50 + 12 + k * 12 + d * 4))));
  return buf;
}
const profils = (r) => ({
  machine: { printable_area: ['0x0', '250x0', '250x250', '0x250'], thumbnails: '' },
  process: { sparse_infill_density: r },
  filament: {},
});

// --- API Fly simulée : garde la trace de ce qu'on lui demande ---
async function fausseApi({ machines = [], echec = null } = {}) {
  const journal = { creees: [], detruites: [], attentes: [] };
  const etat = new Map(machines.map((m) => [m.id, m]));
  let n = 0;
  const s = http.createServer((req, res) => {
    const repondre = (code, corps) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(corps));
    };
    if (req.headers.authorization !== 'Bearer jeton-test') return repondre(401, { error: 'unauthorized' });
    if (echec) return repondre(echec.code, { error: echec.message });
    const u = new URL(req.url, 'http://x');
    const m = /^\/v1\/apps\/([^/]+)\/machines(?:\/([^/]+))?(\/wait)?$/.exec(u.pathname);
    if (!m) return repondre(404, { error: 'not found' });
    const [, , id, wait] = m;
    if (req.method === 'POST' && !id) {
      let corps = '';
      req.on('data', (d) => { corps += d; });
      return req.on('end', () => {
        const c = JSON.parse(corps);
        const nouvelle = { id: `m${++n}`, name: c.name, state: 'created', private_ip: '::1', config: c.config };
        etat.set(nouvelle.id, nouvelle);
        journal.creees.push(nouvelle);
        repondre(200, nouvelle);
      });
    }
    if (req.method === 'GET' && id && wait) { journal.attentes.push(id); return repondre(200, { ok: true }); }
    if (req.method === 'GET' && !id) return repondre(200, [...etat.values()]);
    if (req.method === 'DELETE' && id) {
      journal.detruites.push(id);
      etat.delete(id);
      return repondre(200, { ok: true });
    }
    return repondre(404, { error: 'not found' });
  });
  await new Promise((ok) => s.listen(0, '::1', ok));
  return { base: `http://[::1]:${s.address().port}/v1`, journal, etat, fermer: () => new Promise((ok) => s.close(ok)) };
}

// --- vrai worker, sur ::1 pour que l'adresse http://[::1]:port soit valide ---
async function vraiWorker() {
  const s = creerServeur({ noyau: creerNoyau({ commande: FAUX_ORCA, delaiMs: 30000 }), secret: SECRET });
  await new Promise((ok) => s.listen(0, '::1', ok));
  return { port: s.address().port, fermer: () => new Promise((ok) => s.close(ok)) };
}

const options = (api, port) => ({
  app: 'essai', jeton: 'jeton-test', region: 'cdg', secret: SECRET, port,
  taille: { cpu_kind: 'performance', cpus: 2, memory_mb: 4096 },
  image: 'registry.fly.io/essai:deployment-x', base: api.base, journal: muet,
});

test('machine à la demande : allumée, utilisée, puis détruite', async () => {
  const api = await fausseApi();
  const w = await vraiWorker();
  try {
    const mach = creerMachines(options(api, w.port));
    assert.equal(mach.actif, true);
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'essai-mach-'));

    const gcode = await mach.avecMachine('devis-42', async (noyau) => {
      const r = await noyau.decouperPlateau({
        pieces: [{ nom: 'piece-1.stl', stl: cube(20), quantite: 1 }],
        profils: profils('15%'),
        dossier,
      });
      return fs.readFileSync(r.gcode, 'utf8');
    }, { delaiMs: 30000 });

    assert.match(gcode, /faux-orca/, 'le gcode vient bien du worker distant');
    assert.equal(api.journal.creees.length, 1);
    assert.match(api.journal.creees[0].name, new RegExp(`^${PREFIXE}devis-42-`));
    assert.equal(api.journal.creees[0].config.guest.cpu_kind, 'performance', 'cœur dédié demandé');
    assert.equal(api.journal.creees[0].config.restart.policy, 'no', 'pas de relance en boucle');
    assert.deepEqual(api.journal.attentes, ['m1'], 'on attend que la machine démarre');
    assert.deepEqual(api.journal.detruites, ['m1'], 'et on la détruit');
    assert.equal(api.etat.size, 0, 'plus aucune machine');
    fs.rmSync(dossier, { recursive: true, force: true });
  } finally {
    await w.fermer(); await api.fermer();
  }
});

test('machine à la demande : détruite même si la découpe échoue', async () => {
  const api = await fausseApi();
  const w = await vraiWorker();
  try {
    const mach = creerMachines(options(api, w.port));
    await assert.rejects(() => mach.avecMachine('devis-43', async () => {
      throw new Error('découpe partie en fumée');
    }, { delaiMs: 30000 }), /partie en fumée/);
    assert.deepEqual(api.journal.detruites, ['m1'], 'la machine est détruite malgré l\'échec');
    assert.equal(api.etat.size, 0);
  } finally {
    await w.fermer(); await api.fermer();
  }
});

test('machine à la demande : worker muet -> abandon rapide, machine détruite', async () => {
  const api = await fausseApi();
  try {
    // aucun worker à l'écoute : le port est libre
    const mach = creerMachines(options(api, 1));
    await assert.rejects(() => mach.avecMachine('devis-44', async () => 'jamais',
      { delaiMs: 5000, attenteSante: 1500 }), /n'a pas répondu/);
    assert.deepEqual(api.journal.detruites, ['m1']);
  } finally {
    await api.fermer();
  }
});

test('orphelines : seules les nôtres sont détruites', async () => {
  const api = await fausseApi({ machines: [
    { id: 'app1', name: 'passerelle-printer-server', state: 'started' },
    { id: 'orph1', name: `${PREFIXE}devis-9-abc`, state: 'started' },
    { id: 'orph2', name: `${PREFIXE}devis-10-def`, state: 'stopped' },
  ] });
  try {
    const mach = creerMachines(options(api, 3001));
    assert.equal(await mach.nettoyerOrphelines(), 2);
    assert.deepEqual(api.journal.detruites.sort(), ['orph1', 'orph2']);
    assert.ok(api.etat.has('app1'), 'le serveur lui-même n\'est PAS touché');
  } finally {
    await api.fermer();
  }
});

test('API en erreur : message clair, pas de plantage', async () => {
  const api = await fausseApi({ echec: { code: 429, message: 'too many machines' } });
  try {
    const mach = creerMachines(options(api, 3001));
    await assert.rejects(() => mach.avecMachine('devis-45', async () => 'x', { delaiMs: 5000 }),
      /HTTP 429.*too many machines/);
    assert.equal(await mach.nettoyerOrphelines(), 0, 'un inventaire raté ne lève pas');
  } finally {
    await api.fermer();
  }
});

test('sans jeton ni secret, le mécanisme est inerte', async () => {
  const mach = creerMachines({ app: 'essai', journal: muet });
  assert.equal(mach.actif, false);
  await assert.rejects(() => mach.avecMachine('x', async () => 'y', {}), /non configurée/);
  assert.equal(await mach.nettoyerOrphelines(), 0);
});
