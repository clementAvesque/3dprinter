'use strict';
// Noyau de découpe : des pièces (STL en mémoire) + trois profils -> un gcode, par OrcaSlicer en ligne de commande.
//
// Ce module ne touche NI la base, NI le volume de données : il ne connaît qu'un dossier de travail qu'on lui
// donne. C'est ce qui permet de l'exécuter ailleurs que sur le serveur web — sur une machine de découpe
// allumée à la demande, qui n'a pas le volume (un volume Fly ne s'attache qu'à une seule machine).
//
// Ce qui reste au serveur : la file des devis, la lecture des STL stockés, le calcul du prix et l'écriture
// du gcode dans /data. Voir orca.js.

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { analyserStl } = require('./stl');
const { creer3mf } = require('./troismf');

class ErreurDecoupe extends Error {}   // message montré au client

// Contour d'adhérence (brim) d'une pièce, d'après son encombrement sur le plateau (x, y en mm, pièce déjà
// orientée) : à partir de 10 cm x 5 cm elle tient seule, un contour ne ferait que marquer son bord du bas ;
// plus petite, contour de la largeur du profil (brim_width, 8 mm).
const GRANDE_PIECE_MM = [100, 50];
const contourPour = (x, y) => (Math.max(x, y) >= GRANDE_PIECE_MM[0] && Math.min(x, y) >= GRANDE_PIECE_MM[1]
  ? 'no_brim' : 'outer_only');

/**
 * commande : ligne de commande d'Orca, tableau ou chaîne (ORCA_CMD). Vide = noyau inactif.
 * delaiMs  : plafond de temps d'une découpe. /!\ L'option --mstpp d'Orca ne plafonne RIEN (constaté le
 *            01/12 : une découpe a dépassé de 60 % le plafond demandé), c'est donc nous qui tuons.
 */
function creerNoyau({ commande, delaiMs }) {
  const cmd = Array.isArray(commande) ? commande : String(commande || '').split(/\s+/).filter(Boolean);
  let enfant = null;
  let arrete = false;

  // Orca est lancé par xvfb-run : on tue tout le groupe de processus, sinon Orca survivrait à son lanceur
  // et garderait sa mémoire (Linux ; sous Windows, pour les essais locaux, le processus seul)
  const groupe = process.platform !== 'win32';
  function tuer() {
    if (!enfant) return;
    try {
      if (groupe) process.kill(-enfant.pid, 'SIGKILL'); else enfant.kill('SIGKILL');
    } catch { /* déjà fini */ }
  }

  function lancerOrca(args, dossier) {
    return new Promise((ok, ko) => {
      const env = { ...process.env, HOME: dossier, XDG_CONFIG_HOME: path.join(dossier, 'config'), LC_ALL: 'C.UTF-8' };
      enfant = spawn(cmd[0], [...cmd.slice(1), ...args], { cwd: dossier, env, stdio: ['ignore', 'pipe', 'pipe'], detached: groupe });
      let sortie = '';
      let tropLong = false;
      const garder = (d) => { sortie = (sortie + d).slice(-4000); };
      enfant.stdout.on('data', garder);
      enfant.stderr.on('data', garder);
      const minuteur = setTimeout(() => { tropLong = true; tuer(); }, delaiMs);
      enfant.on('error', (e) => { clearTimeout(minuteur); enfant = null; ko(e); });
      enfant.on('close', (code, signal) => { clearTimeout(minuteur); enfant = null; ok({ code, signal, sortie, tropLong }); });
    });
  }

  // Pièces à donner à la découpe, dans un projet 3MF : chacune avec son contour d'adhérence (contourPour)
  // et ses exemplaires en copies.
  //
  // L'orientation du fichier est RESPECTÉE (02/12). Avant, Orca tournait chaque pièce sur la face qui
  // demande le moins de supports (--orient 1). Sa mesure ne regarde que le VOLUME de support, jamais la
  // façon de les retirer : une grappe à branches finissait couchée sur la tranche de ses branches, avec
  // des arbres tout du long, aucune face pleine sur le plateau et une énorme bordure pour la tenir debout
  // (relevé sur la suspension B du devis 36 : 1re couche sans la moindre surface pleine, 563 trajets de
  // bordure, 31 min ; posée comme son fichier le prévoit, 21 min et une vraie face circulaire au sol).
  // Un STL arrive orienté par celui qui l'a exporté : on lui fait confiance. Contrepartie assumée : une
  // pièce exportée de travers s'imprimera de travers, avec les supports que ça demande.
  //
  // Si le projet 3MF échoue, on revient aux STL bruts et au contour automatique d Orca — sauf quand un
  // agencement est imposé : les STL bruts laisseraient Orca ranger le plateau à sa façon, c'est-à-dire
  // exactement ce que l'agencement voulait éviter. Mieux vaut échouer que rendre un plateau rangé
  // autrement que ce qui a été montré à l'admin.
  async function preparerPlateau(fichiers, dossier, impose) {
    const brut = fichiers.flatMap((p) => Array(p.quantite).fill(p.f));
    try {
      const objets = fichiers.map((p) => {
        const stl = fs.readFileSync(p.f);
        const [x, y] = analyserStl(stl).dims;
        return { nom: p.nom, stl, quantite: p.quantite, places: p.places || null,
          reglages: { brim_type: contourPour(x, y) } };
      });
      const projet = path.join(dossier, 'plateau.3mf');
      await fsp.writeFile(projet, creer3mf(objets));
      return [projet];
    } catch (e) {
      if (impose) throw new Error(`projet 3MF impossible (${e.message}) : l'agencement choisi ne peut pas être imposé`);
      console.warn(`[orca] projet 3MF impossible (${e.message}) : contour automatique d Orca`);
      return brut;
    }
  }

  /**
   * pieces  : [{ nom, stl: Buffer, quantite, places }] — STL déjà mis à l'échelle par l'appelant.
   *           places (facultatif) : une place { x, y, rot } par exemplaire, pour imposer l'agencement du
   *           plateau au lieu de laisser Orca le ranger (voir troismf.js et plaques.js, « agencement »)
   * profils : { machine, process, filament } — objets JSON déjà ajustés (remplissage du devis, etc.)
   * dossier : dossier de travail, créé et nettoyé par l'appelant
   * -> { gcode: <chemin du gcode produit dans dossier>, sortie: <4 derniers Ko de la sortie d'Orca> }
   */
  async function decouperPlateau({ pieces, profils, dossier }) {
    if (!cmd.length) throw new Error('Orca non configuré (ORCA_CMD vide)');
    if (!pieces?.length) throw new Error('aucune pièce à découper');
    await fsp.mkdir(path.join(dossier, 'sortie'), { recursive: true });

    const fichiers = pieces.map((p, i) => {
      const f = path.join(dossier, `piece-${i + 1}.stl`);
      fs.writeFileSync(f, p.stl);
      return { f, nom: p.nom || path.basename(f), quantite: p.quantite, places: p.places || null };
    });
    // agencement imposé (l'admin a posé les pièces à la main) : Orca ne range plus rien, il découpe le
    // plateau tel qu'il le reçoit. C'est aussi ce qui l'empêche de tourner les pièces à plat au passage.
    const impose = fichiers.some((p) => p.places?.length);

    const ecrire = (nom, d) => { const f = path.join(dossier, `${nom}.json`); fs.writeFileSync(f, JSON.stringify(d)); return f; };
    const fm = ecrire('machine', profils.machine);
    const fp = ecrire('process', profils.process);
    const ff = ecrire('filament', profils.filament);

    const sortie = path.join(dossier, 'sortie');
    const reglages = ['--load-settings', `${fm};${fp}`, '--load-filaments', ff];
    const r = await lancerOrca(['--arrange', impose ? '0' : '1', '--slice', '0', ...reglages, '--outputdir', sortie,
      ...await preparerPlateau(fichiers, dossier, impose)], dossier);
    const gcodes = (await fsp.readdir(sortie)).filter((n) => n.toLowerCase().endsWith('.gcode'));

    if (r.tropLong) throw new ErreurDecoupe('La découpe a pris trop de temps. Essaie avec moins de pièces.');
    // tué par le système (code 137 = signal 9) : plus de mémoire, même avec la mémoire d'échange
    if (r.code === 137 || r.signal === 'SIGKILL') {
      throw new ErreurDecoupe('Ce plateau est trop chargé pour être découpé en une fois : réessaie dans quelques minutes, '
        + 'ou répartis tes pièces sur plusieurs devis.');
    }
    if (gcodes.length > 1) throw new ErreurDecoupe('Tes pièces ne tiennent pas toutes sur un seul plateau : réduis les quantités ou fais plusieurs devis.');
    // pièce hors du plateau une fois rangée par Orca (bordure, supports) : à corriger par le client, pas une panne
    if (r.code !== 0 && /not? object is fully inside the print volume|larger than the printable area/i.test(r.sortie)) {
      throw new ErreurDecoupe('Une pièce est trop grande pour le plateau une fois la bordure et les supports ajoutés : '
        + 'réduis sa taille (ou le nombre d\'exemplaires) puis refais un devis.');
    }
    if (r.code !== 0 || !gcodes.length) {
      throw new Error(`Orca a échoué (code ${r.code}${r.signal ? `, ${r.signal}` : ''}) : ${r.sortie.trim().split('\n').slice(-8).join(' | ')}`);
    }
    return { gcode: path.join(sortie, gcodes[0]), sortie: r.sortie };
  }

  return {
    actif: cmd.length > 0,
    decouperPlateau,
    estArrete: () => arrete,
    async arreter() {
      arrete = true;
      tuer();
    },
  };
}

module.exports = { creerNoyau, ErreurDecoupe, contourPour, GRANDE_PIECE_MM };
