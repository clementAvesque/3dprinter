'use strict';
// Découpe des devis par OrcaSlicer (ligne de commande), un devis à la fois.
//
// devis « attente » -> « decoupe » -> « pret » (poids, durée, prix, gcode, aperçu) ou « erreur ».
// Le gcode n'est produit QUE par le serveur, à partir des STL vérifiés et des réglages bornés du devis :
// le navigateur du client n'envoie jamais de gcode, et c'est ce gcode-là que l'admin reçoit.
//
// Fichiers (dossier de données) :  gcode/devis-<id>.gcode.gz   gcode compressé
//                                  gcode/devis-<id>.trajets.json + .trajets.bin.gz   aperçu 3D
// Profils Orca : serveur/orca/<profil_orca>/{machine,process,filament}.json (scripts/orca_profils.py)

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');
const { pipeline } = require('node:stream/promises');
const { lireGcode } = require('./trajets');
const { orienterStl } = require('./stl');
// Le noyau fait la découpe elle-même, sans base ni volume : il tourne ici, ou sur une machine de découpe
// allumée à la demande (orca-noyau.js).
const { creerNoyau, ErreurDecoupe, contourPour } = require('./orca-noyau');
const { creerMachines } = require('./machines-fly');

const fichiersDevis = (dossier, id) => ({
  gcode: path.join(dossier, `devis-${id}.gcode.gz`),
  meta: path.join(dossier, `devis-${id}.trajets.json`),
  bin: path.join(dossier, `devis-${id}.trajets.bin.gz`),
});

// quandEchec(devis, detail) : appelée quand une découpe échoue pour une raison inconnue (alerte aux admins)
function creerDecoupeur({ config, db, calculerPrix, quandEchec }) {
  const O = config.orca;
  const commande = Array.isArray(O.commande) ? O.commande : String(O.commande || '').split(/\s+/).filter(Boolean);
  const dossierGcode = path.join(config.donnees, 'gcode');
  const dossierTravail = path.join(config.donnees, 'decoupe');
  fs.mkdirSync(dossierGcode, { recursive: true });

  const q = {
    suivant: db.prepare("SELECT * FROM devis WHERE statut = 'attente' ORDER BY id LIMIT 1"),
    prendre: db.prepare("UPDATE devis SET statut = 'decoupe', erreur = NULL, decoupe_debut_le = ? WHERE id = ? AND statut = 'attente'"),
    triangles: db.prepare(`SELECT coalesce(sum(f.triangles * p.quantite), 0) n FROM devis_pieces p
      JOIN fichiers_stl f ON f.id = p.fichier_id WHERE p.devis_id = ?`),
    historique: db.prepare(`SELECT (d.decoupe_le - d.decoupe_debut_le) / 1000.0 duree,
        (SELECT sum(f.triangles * p.quantite) FROM devis_pieces p JOIN fichiers_stl f ON f.id = p.fichier_id WHERE p.devis_id = d.id) triangles
      FROM devis d WHERE d.statut = 'pret' AND d.decoupe_debut_le IS NOT NULL ORDER BY d.decoupe_le DESC LIMIT 20`),
    devant: db.prepare("SELECT id, statut, decoupe_debut_le FROM devis WHERE statut = 'decoupe' OR (statut = 'attente' AND id < ?)"),
    pieces: db.prepare(`SELECT p.id, p.quantite, p.echelle, p.rotation_deg, p.bascule_deg, f.chemin, f.nom_origine
      FROM devis_pieces p JOIN fichiers_stl f ON f.id = p.fichier_id WHERE p.devis_id = ? ORDER BY p.id`),
    // agencement imposé à la main (voir plaques.js) : une place par exemplaire, dans l'ordre des exemplaires
    places: db.prepare(`SELECT piece_id, exemplaire, pos_x_mm, pos_y_mm, rotation_deg, bascule_x_deg, bascule_y_deg
      FROM devis_places WHERE devis_id = ? ORDER BY piece_id, exemplaire`),
    imprimante: db.prepare('SELECT * FROM imprimantes WHERE id = ?'),
    pret: db.prepare(`UPDATE devis SET statut = 'pret', erreur = NULL, gcode_chemin = ?, poids_g = ?, duree_s = ?, nb_couches = ?,
      prix_matiere_cts = ?, livraison_cts = ?, decoupe_le = ? WHERE id = ?`),
    erreur: db.prepare("UPDATE devis SET statut = 'erreur', erreur = ?, decoupe_le = ? WHERE id = ?"),
  };

  // découpe interrompue par un redémarrage du serveur : on la reprend
  db.prepare("UPDATE devis SET statut = 'attente' WHERE statut = 'decoupe'").run();

  // ----- estimation de la durée (barre de progression du client) -----
  // Orca ne donne pas d'avancement en ligne de commande : la durée est estimée d'après le nombre de triangles,
  // à la vitesse mesurée sur les dernières découpes (par défaut : 28 pièces, ~400 000 triangles -> 458 s sur Fly).
  const BASE_S = 15;
  const PAR_TRIANGLE_DEFAUT_S = 1.1e-3;
  function vitesse() {
    let duree = 0, triangles = 0;
    for (const h of q.historique.all()) {
      if (h.duree > 0 && h.triangles > 0) { duree += Math.max(0, h.duree - BASE_S); triangles += h.triangles; }
    }
    return triangles >= 50000 ? duree / triangles : PAR_TRIANGLE_DEFAUT_S;
  }
  const estimer = (id, v = vitesse()) => Math.round(BASE_S + q.triangles.get(id).n * v);

  // { depuis_s, estimee_s } pendant la découpe ; { avant, attente_s, estimee_s } dans la file ; null sinon
  function progression(d, maintenant = Date.now()) {
    if (!['attente', 'decoupe'].includes(d.statut)) return null;
    const v = vitesse();
    if (d.statut === 'decoupe') {
      return { depuis_s: Math.max(0, Math.round((maintenant - (d.decoupe_debut_le || maintenant)) / 1000)), estimee_s: estimer(d.id, v) };
    }
    const devant = q.devant.all(d.id);
    const attente = devant.reduce((s, x) => s + (x.statut === 'decoupe'
      ? Math.max(0, estimer(x.id, v) - (maintenant - (x.decoupe_debut_le || maintenant)) / 1000) : estimer(x.id, v)), 0);
    return { avant: devant.length, attente_s: Math.round(attente), estimee_s: estimer(d.id, v) };
  }

  let occupe = false;
  let arrete = false;
  const noyau = creerNoyau({ commande, delaiMs: O.delaiMs });
  const M = O.machine || {};
  const machines = creerMachines({
    app: M.app, jeton: M.jeton, secret: M.secret, region: M.region, image: M.image, port: M.port,
    taille: { cpu_kind: 'performance', cpus: M.cpus, memory_mb: M.memoireMo },
  });

  async function decouper(devis) {
    const imp = q.imprimante.get(devis.imprimante_id);
    const profils = path.join(O.profils, imp?.profil_orca || '');
    if (!imp || !fs.existsSync(path.join(profils, 'machine.json'))) throw new Error(`profils Orca absents : ${profils}`);

    const dossier = path.join(dossierTravail, `devis-${devis.id}`);
    await fsp.rm(dossier, { recursive: true, force: true });
    await fsp.mkdir(path.join(dossier, 'sortie'), { recursive: true });
    try {
      // STL stockés compressés -> pièces EN MÉMOIRE, déjà mises à l'échelle. Le noyau ne lit pas le volume :
      // c'est ce qui permet de le faire tourner sur une machine de découpe à la demande, qui n'y a pas accès.
      // agencement choisi par l'admin : les pièces sont posées là où il les a mises, et Orca ne range plus
      // le plateau (--arrange 0, voir orca-noyau.js). Sans agencement, rien ne change.
      const places = new Map();
      for (const pl of q.places.all(devis.id)) {
        if (!places.has(pl.piece_id)) places.set(pl.piece_id, []);
        // x, y : position sur le plateau ; les trois angles sont l'orientation (src/stl.js, rotation())
        places.get(pl.piece_id).push({ x: pl.pos_x_mm, y: pl.pos_y_mm,
          rot: { x: pl.bascule_x_deg, y: pl.bascule_y_deg, z: pl.rotation_deg } });
      }

      const pieces = [];
      for (const [i, p] of q.pieces.all(devis.id).entries()) {
        if (!p.chemin) throw new ErreurDecoupe(`Le fichier ${p.nom_origine} n'est plus disponible : dépose-le à nouveau.`);
        // Multiplicateur de taille et orientation choisis dans l'atelier, appliqués au maillage puisque
        // l'auto-orientation d'Orca est coupée (orca-noyau.js). La bascule est celle qui compte : elle
        // choisit la face posée, donc la hauteur et les supports. La rotation à plat ne change pas la pièce
        // imprimée (mêmes sections, donc mêmes couches) ; elle ne décidait de rien de plus tant qu'Orca
        // retournait les pièces pour remplir le plateau — mesuré le 06/12, bascule 90 et bascule 90 +
        // rotation 90 rendent le même gcode (200 couches, 11,77 g) —, mais elle compte désormais quand
        // l'admin range le plateau lui-même : c'est ce qu'il voit, et Orca ne touche plus à rien.
        const stl = orienterStl(zlib.gunzipSync(fs.readFileSync(path.join(config.donnees, p.chemin))), p);
        pieces.push({ nom: `piece-${i + 1}.stl`, stl, quantite: p.quantite, places: places.get(p.id) || null });
      }

      // profils du devis : seul le remplissage, borné à la création du devis, change. Hauteur de couche, parois et
      // faces viennent du profil (ISO 2768-m, scripts/orca_profils.py) ; couches_surface et proprete_mm des
      // anciens devis sont ignorés, une réimpression suit donc le profil actuel.
      const lire = (nom) => JSON.parse(fs.readFileSync(path.join(profils, `${nom}.json`), 'utf8'));
      const jeu = {
        machine: { ...lire('machine'), thumbnails: '' },        // pas de vignette : pas besoin d'OpenGL
        process: { ...lire('process'), sparse_infill_density: `${devis.remplissage_pct}%` },
        filament: lire('filament'),
      };

      // Au-delà du seuil, la découpe part sur une machine à coeur dédié allumée pour l'occasion : sur un
      // vCPU partagé, Orca démarre à 99 % d'un coeur puis se fait brider jusqu'à 21 % en une dizaine de
      // minutes, et une grosse pièce n'aboutit jamais. Facturée à la seconde, elle coûte moins d'un centime.
      const decoupe = (n) => n.decouperPlateau({ pieces, profils: jeu, dossier });
      const triangles = q.triangles.get(devis.id).n;
      let gcode;
      if (machines.actif && M.desTriangles > 0 && triangles >= M.desTriangles) {
        try {
          ({ gcode } = await machines.avecMachine(`devis-${devis.id}`, decoupe, { delaiMs: O.delaiMs }));
        } catch (e) {
          // panne d'infrastructure uniquement (machine non créée, worker muet) : on retombe sur la découpe
          // locale, qui vaut ce qu'elle vaut mais reste le comportement d'avant. Un échec de la découpe
          // elle-même doit remonter tel quel, sinon on brûlerait 40 minutes de CPU à refaire la même erreur.
          if (!e.infra) throw e;
          console.warn(`[orca] machine de découpe indisponible (${e.message}) : repli sur la découpe locale`);
          ({ gcode } = await decoupe(noyau));
        }
      } else {
        ({ gcode } = await decoupe(noyau));
      }
      const { meta, bin, stats } = await lireGcode(gcode);
      if (!stats.poids_g || !meta.segments) throw new Error('gcode sans extrusion ou sans poids');
      const cibles = fichiersDevis(dossierGcode, devis.id);
      await pipeline(fs.createReadStream(gcode), zlib.createGzip({ level: 6 }), fs.createWriteStream(cibles.gcode));
      fs.writeFileSync(cibles.bin, zlib.gzipSync(bin));
      fs.writeFileSync(cibles.meta, JSON.stringify(meta));
      const prix = calculerPrix(stats.poids_g);
      q.pret.run(path.relative(config.donnees, cibles.gcode), stats.poids_g, stats.duree_s, stats.nb_couches,
        prix.prix_matiere_cts, prix.livraison_cts, Date.now(), devis.id);
    } finally {
      await fsp.rm(dossier, { recursive: true, force: true }).catch(() => {});
    }
  }

  async function tour() {
    if (occupe || arrete || !commande.length) return;
    occupe = true;
    try {
      let devis;
      while (!arrete && (devis = q.suivant.get())) {
        if (!q.prendre.run(Date.now(), devis.id).changes) continue;
        const debut = Date.now();
        try {
          await decouper(devis);
          console.log(`[orca] devis ${devis.id} découpé en ${Math.round((Date.now() - debut) / 1000)} s`);
        } catch (e) {
          if (arrete) {
            // serveur en train de s'arrêter (mise à jour, redémarrage) : Orca a été arrêté par nous, ce n'est pas
            // une erreur du devis ; il reprend au prochain démarrage
            db.prepare("UPDATE devis SET statut = 'attente' WHERE id = ? AND statut = 'decoupe'").run(devis.id);
            console.log(`[orca] devis ${devis.id} : découpe interrompue par l'arrêt du serveur, reprise au redémarrage`);
            continue;
          }
          console.error(`[orca] devis ${devis.id} : ${e.message}`);
          const connue = e instanceof ErreurDecoupe;
          q.erreur.run(connue ? e.message : 'La découpe a échoué. Nous avons été prévenus ; réessaie plus tard.',
            Date.now(), devis.id);
          // panne inconnue (pas une erreur du client) : les admins reçoivent le détail par e-mail
          if (!connue) Promise.resolve(quandEchec?.(devis, e.message)).catch((x) => console.error(`[orca] alerte : ${x.message}`));
        }
      }
    } finally {
      occupe = false;
    }
  }

  // machines de découpe restées allumées (serveur tué en pleine découpe) : elles facturent, on les détruit
  if (machines.actif) {
    machines.nettoyerOrphelines()
      .then((n) => { if (n) console.warn(`[orca] ${n} machine(s) de découpe orpheline(s) détruite(s)`); })
      .catch((e) => console.error(`[orca] nettoyage des orphelines : ${e.message}`));
  }

  const minuteur = setInterval(() => tour(), O.intervalleMs).unref();
  setImmediate(() => tour());

  return {
    actif: commande.length > 0,
    reveiller: () => setImmediate(() => tour()),
    progression,
    fichiers: (id) => fichiersDevis(dossierGcode, id),
    // supprime gcode et aperçu d'un devis (devis supprimé, ou commande finie depuis longtemps)
    effacer(id) {
      for (const f of Object.values(fichiersDevis(dossierGcode, id))) fs.rmSync(f, { force: true });
    },
    async arreter() {
      arrete = true;
      clearInterval(minuteur);
      await noyau.arreter();
      while (occupe) await new Promise((r) => setTimeout(r, 20));
    },
  };
}

module.exports = { creerDecoupeur, contourPour };
