'use strict';
// File de découpe (src/orca.js) seule, avec le faux Orca : arrêt du serveur en pleine découpe.
//   npm test

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { ouvrir } = require('../src/db');
const { creerDecoupeur } = require('../src/orca');

test('arrêt du serveur pendant une découpe : le devis revient en file (pas en erreur) et reprend au redémarrage', async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-test-'));
  const db = ouvrir(dossier);
  const now = Date.now();
  const client = db.prepare("INSERT INTO clients (email, hash, nom, cree_le) VALUES ('o@test', 'x', 'O', ?)").run(now).lastInsertRowid;
  fs.mkdirSync(path.join(dossier, 'stl'));
  fs.writeFileSync(path.join(dossier, 'stl', 'p.stl.gz'), zlib.gzipSync(Buffer.alloc(184)));
  const f = db.prepare(`INSERT INTO fichiers_stl (client_id, nom_origine, chemin, taille_octets, sha256, triangles, dim_x_mm, dim_y_mm,
    dim_z_mm, cree_le, expire_le) VALUES (?, 'p.stl', 'stl/p.stl.gz', 184, 'x', 2, 10, 10, 10, ?, ?)`).run(client, now, now + 864e5).lastInsertRowid;
  const devis = db.prepare(`INSERT INTO devis (client_id, imprimante_id, remplissage_pct, couches_surface, proprete_mm, statut, cree_le)
    VALUES (?, 'kobra-1', 96, 3, 0.2, 'attente', ?)`).run(client, now).lastInsertRowid;
  db.prepare('INSERT INTO devis_pieces (devis_id, fichier_id, quantite) VALUES (?, ?, 1)').run(devis, f);

  const config = { donnees: dossier, orca: { commande: [process.execPath, path.join(__dirname, 'faux-orca.js')],
    profils: path.join(__dirname, '..', 'orca'), delaiMs: 60e3, intervalleMs: 50 } };
  const statut = () => db.prepare('SELECT statut, erreur, decoupe_debut_le FROM devis WHERE id = ?').get(devis);
  const decoupeur = creerDecoupeur({ config, db, calculerPrix: () => ({ prix_matiere_cts: 1, livraison_cts: 1 }) });
  for (let i = 0; i < 100 && statut().statut !== 'decoupe'; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(statut().statut, 'decoupe');
  assert.ok(statut().decoupe_debut_le >= now, 'début de découpe noté (barre de progression)');
  await new Promise((r) => setTimeout(r, 300));                        // Orca est bien lancé

  await decoupeur.arreter();
  assert.equal(statut().statut, 'attente', JSON.stringify(statut()));
  assert.equal(statut().erreur, null);
  db.close();
  fs.rmSync(dossier, { recursive: true, force: true });
});

test('échecs de découpe : pièce hors du plateau -> message clair au client ; panne inconnue -> admins prévenus', async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-test-'));
  const db = ouvrir(dossier);
  const now = Date.now();
  const client = db.prepare("INSERT INTO clients (email, hash, nom, cree_le) VALUES ('e@test', 'x', 'E', ?)").run(now).lastInsertRowid;
  fs.mkdirSync(path.join(dossier, 'stl'));
  fs.writeFileSync(path.join(dossier, 'stl', 'p.stl.gz'), zlib.gzipSync(Buffer.alloc(184)));
  const f = db.prepare(`INSERT INTO fichiers_stl (client_id, nom_origine, chemin, taille_octets, sha256, triangles, dim_x_mm, dim_y_mm,
    dim_z_mm, cree_le, expire_le) VALUES (?, 'p.stl', 'stl/p.stl.gz', 184, 'x', 2, 10, 10, 10, ?, ?)`).run(client, now, now + 864e5).lastInsertRowid;
  const creer = (remplissage) => {
    const id = db.prepare(`INSERT INTO devis (client_id, imprimante_id, remplissage_pct, couches_surface, proprete_mm, statut, cree_le)
      VALUES (?, 'kobra-1', ?, 3, 0.2, 'attente', ?)`).run(client, remplissage, now).lastInsertRowid;
    db.prepare('INSERT INTO devis_pieces (devis_id, fichier_id, quantite) VALUES (?, ?, 1)').run(id, f);
    return id;
  };
  const horsPlateau = creer(95), panne = creer(99);
  const alertes = [];
  const config = { donnees: dossier, orca: { commande: [process.execPath, path.join(__dirname, 'faux-orca.js')],
    profils: path.join(__dirname, '..', 'orca'), delaiMs: 60e3, intervalleMs: 50 } };
  const decoupeur = creerDecoupeur({ config, db, calculerPrix: () => ({ prix_matiere_cts: 1, livraison_cts: 1 }),
    quandEchec: (d, detail) => { alertes.push({ id: d.id, detail }); } });
  const statut = (id) => db.prepare('SELECT statut, erreur FROM devis WHERE id = ?').get(id);
  for (let i = 0; i < 200 && [horsPlateau, panne].some((id) => statut(id).statut !== 'erreur'); i++) await new Promise((r) => setTimeout(r, 50));

  assert.match(statut(horsPlateau).erreur, /trop grande pour le plateau/);
  assert.match(statut(panne).erreur, /Nous avons été prévenus/);
  assert.deepEqual(alertes.map((a) => a.id), [Number(panne)], 'seule la panne inconnue alerte les admins');
  assert.match(alertes[0].detail, /slicing failed/);
  await decoupeur.arreter();
  db.close();
  fs.rmSync(dossier, { recursive: true, force: true });
});

// Agencement imposé par le panneau admin (table devis_places) : Orca ne range plus le plateau, il découpe
// les pièces là où elles ont été posées. Le faux Orca applique la matrice de chaque exemplaire du projet
// 3MF et l'écrit dans le gcode, comme le vrai : c'est ce qui permet de vérifier toute la chaîne.
test('agencement imposé : les pièces sont découpées là où le panneau les a posées, pas là où Orca les rangerait', async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-test-'));
  const db = ouvrir(dossier);
  const now = Date.now();
  // pavé binaire de x * y * z mm (12 triangles) : un vrai maillage, le projet 3MF en a besoin
  const pave = (x, y, z) => {
    const v = [[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0], [0, 0, z], [x, 0, z], [x, y, z], [0, y, z]];
    const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
    const buf = Buffer.alloc(84 + faces.length * 50);
    buf.writeUInt32LE(faces.length, 80);
    faces.forEach((f, i) => f.forEach((s2, k) => v[s2].forEach((c, d) => buf.writeFloatLE(c, 84 + i * 50 + 12 + k * 12 + d * 4))));
    return buf;
  };
  const client = db.prepare("INSERT INTO clients (email, hash, nom, cree_le) VALUES ('a@test', 'x', 'A', ?)").run(now).lastInsertRowid;
  fs.mkdirSync(path.join(dossier, 'stl'));
  fs.writeFileSync(path.join(dossier, 'stl', 'p.stl.gz'), zlib.gzipSync(pave(20, 10, 5)));
  const f = db.prepare(`INSERT INTO fichiers_stl (client_id, nom_origine, chemin, taille_octets, sha256, triangles, dim_x_mm, dim_y_mm,
    dim_z_mm, cree_le, expire_le) VALUES (?, 'p.stl', 'stl/p.stl.gz', 684, 'x', 12, 20, 10, 5, ?, ?)`).run(client, now, now + 864e5).lastInsertRowid;
  const creerDevis = () => {
    const id = Number(db.prepare(`INSERT INTO devis (client_id, imprimante_id, remplissage_pct, couches_surface, proprete_mm, statut, cree_le, reprise)
      VALUES (?, 'kobra-1', 15, 3, 0.2, 'attente', ?, 1)`).run(client, now).lastInsertRowid);
    const piece = Number(db.prepare('INSERT INTO devis_pieces (devis_id, fichier_id, quantite, echelle) VALUES (?, ?, 3, 1)').run(id, f).lastInsertRowid);
    return { id, piece };
  };
  const range = creerDevis();
  const impose = creerDevis();
  // le 3e exemplaire est BASCULÉ : couché sur le flanc, c'est la seule des trois places qui change la pièce
  // imprimée (sa hauteur, ses porte-à-faux, ses supports) — tourner à plat ne change rien au gcode
  for (const [exemplaire, x, y, bx, bz] of [[1, 60, 180, 0, 0], [2, 190.5, 42.25, 0, 90], [3, 120, 120, 90, 0]]) {
    db.prepare(`INSERT INTO devis_places (devis_id, piece_id, exemplaire, pos_x_mm, pos_y_mm, rotation_deg, bascule_x_deg, bascule_y_deg)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0)`).run(impose.id, impose.piece, exemplaire, x, y, bz, bx);
  }


  const config = { donnees: dossier, orca: { commande: [process.execPath, path.join(__dirname, 'faux-orca.js')],
    profils: path.join(__dirname, '..', 'orca'), delaiMs: 60e3, intervalleMs: 50 } };
  const decoupeur = creerDecoupeur({ config, db, calculerPrix: () => ({ prix_matiere_cts: 1, livraison_cts: 1 }) });
  const devis = (id) => db.prepare('SELECT statut, erreur, gcode_chemin FROM devis WHERE id = ?').get(id);
  for (let i = 0; i < 300 && [range.id, impose.id].some((id) => devis(id).statut === 'attente' || devis(id).statut === 'decoupe'); i++) {
    await new Promise((r) => setTimeout(r, 50));
  }
  await decoupeur.arreter();
  assert.equal(devis(impose.id).statut, 'pret', devis(impose.id).erreur);
  assert.equal(devis(range.id).statut, 'pret', devis(range.id).erreur);

  // objets du gcode, comme les relit src/plaques.js ; le faux Orca y ajoute l'orientation et la hauteur
  // qu'il a lues dans la matrice du 3MF, ce que le vrai gcode ne rend pas mais qui se voit à l'impression
  const objets = (id) => [...zlib.gunzipSync(fs.readFileSync(path.join(dossier, devis(id).gcode_chemin))).toString()
    .matchAll(/^EXCLUDE_OBJECT_DEFINE NAME=(\S+) CENTER=([-\d.]+),([-\d.]+).*?(?: ROT=(\S+) BAS=([-\d.]+) HAUT=([-\d.]+))?$/gm)]
    .map((m) => ({ nom: m[1], x: Number(m[2]), y: Number(m[3]), rot: m[4] || '0/0/0',
      bas: Number(m[5] || 0), haut: Number(m[6] || 0) }));

  assert.deepEqual(objets(impose.id).map((o) => [o.x, o.y, o.rot]),
    [[60, 180, '0/0/0'], [190.5, 42.25, '0/0/90'], [120, 120, '90/0/0']],
    'chaque exemplaire est posé sur la place choisie, orientation comprise');
  assert.deepEqual(objets(impose.id).map((o) => o.haut), [5, 5, 10],
    'la bascule change la face posée, donc la hauteur imprimée (20 x 10 x 5 couché sur le flanc) ; '
    + 'la rotation à plat, elle, ne change rien');
  assert.deepEqual(objets(impose.id).map((o) => o.bas), [0, 0, 0],
    'une pièce basculée est reposée sur le plateau, elle ne flotte pas et ne passe pas dessous');
  assert.deepEqual(objets(range.id).map((o) => [o.x, o.y]), [[30, 30], [55, 30], [80, 30]],
    'sans agencement, Orca range le plateau comme avant');

  db.close();
  fs.rmSync(dossier, { recursive: true, force: true });
});
