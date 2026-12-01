'use strict';
// Worker de découpe + noyau distant : les deux bouts se parlent, et les erreurs d'Orca traversent le réseau
// en gardant leur nature (message montré au client, ou panne à signaler aux admins).
// Orca est remplacé par test/faux-orca.js, piloté par le pourcentage de remplissage.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { creerNoyau, ErreurDecoupe } = require('../src/orca-noyau');
const { creerServeur } = require('../src/worker-decoupe');
const { creerNoyauDistant } = require('../src/noyau-distant');

const SECRET = 'secret-de-test';
const FAUX_ORCA = [process.execPath, path.join(__dirname, 'faux-orca.js')];

// cube binaire de `c` mm (12 triangles)
function cube(c = 20) {
  const s = [[0, 0, 0], [c, 0, 0], [c, c, 0], [0, c, 0], [0, 0, c], [c, 0, c], [c, c, c], [0, c, c]];
  const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  const buf = Buffer.alloc(84 + faces.length * 50);
  buf.writeUInt32LE(faces.length, 80);
  faces.forEach((f, i) => f.forEach((v, k) => s[v].forEach((x, d) => buf.writeFloatLE(x, 84 + i * 50 + 12 + k * 12 + d * 4))));
  return buf;
}

const profils = (remplissage) => ({
  // thumbnails vide : le faux Orca verifie que le serveur l'a bien retire (pas besoin d'OpenGL)
  machine: { name: 'essai', printable_area: ['0x0', '250x0', '250x250', '0x250'], thumbnails: '' },
  process: { sparse_infill_density: remplissage, layer_height: '0.2' },
  filament: { name: 'PLA essai' },
});

// démarre un worker sur un port libre et rend { adresse, fermer }
async function demarrerWorker(secret = SECRET) {
  const noyau = creerNoyau({ commande: FAUX_ORCA, delaiMs: 30000 });
  const serveur = creerServeur({ noyau, secret });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  const { port } = serveur.address();
  return { adresse: `http://127.0.0.1:${port}`, fermer: () => new Promise((ok) => serveur.close(ok)) };
}

const dossierTemp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'essai-worker-'));

test('worker : une pièce part, un gcode revient', async () => {
  const w = await demarrerWorker();
  try {
    const distant = creerNoyauDistant({ adresse: w.adresse, secret: SECRET, delaiMs: 30000 });
    assert.equal(distant.actif, true);
    assert.equal(await distant.pret(), true, 'le worker répond sur /sante');

    const dossier = dossierTemp();
    const r = await distant.decouperPlateau({
      pieces: [{ nom: 'piece-1.stl', stl: cube(20), quantite: 1 }],
      profils: profils('15%'),
      dossier,
    });
    assert.ok(fs.existsSync(r.gcode), 'le gcode a été écrit localement');
    const texte = fs.readFileSync(r.gcode, 'utf8');
    assert.match(texte, /faux-orca/, 'c\'est bien le gcode produit à distance');
    assert.match(texte, /total layer number/);
    fs.rmSync(dossier, { recursive: true, force: true });
  } finally {
    await w.fermer();
  }
});

test('worker : deux pièces et des exemplaires traversent dans le bon ordre', async () => {
  const w = await demarrerWorker();
  try {
    const distant = creerNoyauDistant({ adresse: w.adresse, secret: SECRET, delaiMs: 30000 });
    const dossier = dossierTemp();
    const r = await distant.decouperPlateau({
      pieces: [
        { nom: 'piece-1.stl', stl: cube(20), quantite: 2 },
        { nom: 'piece-2.stl', stl: cube(10), quantite: 1 },
      ],
      profils: profils('15%'),
      dossier,
    });
    assert.ok(fs.existsSync(r.gcode));
    assert.ok(fs.statSync(r.gcode).size > 0);
    fs.rmSync(dossier, { recursive: true, force: true });
  } finally {
    await w.fermer();
  }
});

test('worker : une erreur montrable au client garde sa nature à travers le réseau', async () => {
  const w = await demarrerWorker();
  try {
    const distant = creerNoyauDistant({ adresse: w.adresse, secret: SECRET, delaiMs: 30000 });
    const dossier = dossierTemp();
    // 97 % : le faux Orca se fait tuer faute de mémoire (code 137) -> ErreurDecoupe côté noyau
    await assert.rejects(
      () => distant.decouperPlateau({
        pieces: [{ nom: 'piece-1.stl', stl: cube(20), quantite: 1 }],
        profils: profils('97%'),
        dossier,
      }),
      (e) => {
        assert.ok(e instanceof ErreurDecoupe, 'reçue comme ErreurDecoupe, donc montrée au client');
        assert.match(e.message, /trop chargé/);
        return true;
      },
    );
    fs.rmSync(dossier, { recursive: true, force: true });
  } finally {
    await w.fermer();
  }
});

test('worker : une panne inconnue n\'est PAS montrée au client', async () => {
  const w = await demarrerWorker();
  try {
    const distant = creerNoyauDistant({ adresse: w.adresse, secret: SECRET, delaiMs: 30000 });
    const dossier = dossierTemp();
    // 99 % : le faux Orca échoue (code 1) -> Error ordinaire, les admins sont prévenus
    await assert.rejects(
      () => distant.decouperPlateau({
        pieces: [{ nom: 'piece-1.stl', stl: cube(20), quantite: 1 }],
        profils: profils('99%'),
        dossier,
      }),
      (e) => {
        assert.ok(!(e instanceof ErreurDecoupe), 'une panne reste une panne');
        assert.match(e.message, /Orca a échoué/);
        return true;
      },
    );
    fs.rmSync(dossier, { recursive: true, force: true });
  } finally {
    await w.fermer();
  }
});

test('worker : sans le bon secret, rien ne passe', async () => {
  const w = await demarrerWorker();
  try {
    const distant = creerNoyauDistant({ adresse: w.adresse, secret: 'mauvais', delaiMs: 30000 });
    const dossier = dossierTemp();
    await assert.rejects(() => distant.decouperPlateau({
      pieces: [{ nom: 'piece-1.stl', stl: cube(20), quantite: 1 }],
      profils: profils('15%'),
      dossier,
    }), /HTTP 403/);
    fs.rmSync(dossier, { recursive: true, force: true });
  } finally {
    await w.fermer();
  }
});

test('worker : une machine injoignable donne une erreur claire, pas un plantage', async () => {
  const distant = creerNoyauDistant({ adresse: 'http://127.0.0.1:1', secret: SECRET, delaiMs: 5000 });
  assert.equal(await distant.pret(500), false);
  const dossier = dossierTemp();
  await assert.rejects(() => distant.decouperPlateau({
    pieces: [{ nom: 'piece-1.stl', stl: cube(20), quantite: 1 }],
    profils: profils('15%'),
    dossier,
  }), /injoignable/);
  fs.rmSync(dossier, { recursive: true, force: true });
});
