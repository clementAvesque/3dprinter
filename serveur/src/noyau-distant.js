'use strict';
// Noyau distant : MÊME interface que orca-noyau.js, mais la découpe se fait sur la machine de découpe
// allumée à la demande. C'est ce qui permet à orca.js de ne rien changer — la file des devis, la
// classification des erreurs et le calcul du prix restent exactement où ils sont.
//
// Protocole : voir l'enveloppe décrite dans worker-decoupe.js.

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { ErreurDecoupe } = require('./orca-noyau');
const { emballer, deballer } = require('./worker-decoupe');

/**
 * adresse : racine HTTP du worker, par ex. http://[fdaa:...]:3001
 * secret  : même valeur que WORKER_SECRET sur le worker
 * delaiMs : plafond côté worker ; on attend un peu plus longtemps que lui avant d'abandonner
 */
function creerNoyauDistant({ adresse, secret, delaiMs }) {
  let arrete = false;

  async function decouperPlateau({ pieces, profils, dossier }) {
    if (arrete) throw new Error('arrêt en cours');
    const entete = {
      delaiMs,
      profils,
      // places : agencement imposé par l'admin, suivi jusqu'ici pour que la machine de découpe range
      // le plateau comme on le lui dit (voir plaques.js, « agencement »)
      pieces: pieces.map((p) => ({ nom: p.nom, quantite: p.quantite, taille: p.stl.length, places: p.places || null })),
    };
    const corps = emballer(entete, Buffer.concat(pieces.map((p) => p.stl)));

    // on laisse au worker son plafond plus une marge : s'il tue Orca il répond une erreur propre, et c'est
    // préférable à un abandon de notre côté qui laisserait la machine occupée.
    const minuteur = AbortSignal.timeout(delaiMs + 120e3);
    let r;
    try {
      r = await fetch(`${adresse}/decouper`, {
        method: 'POST',
        headers: { 'content-type': 'application/octet-stream', 'x-secret': secret },
        body: corps,
        signal: minuteur,
        duplex: 'half',
      });
    } catch (e) {
      throw new Error(`machine de découpe injoignable (${adresse}) : ${e.message}`);
    }
    if (r.status === 409) throw new Error('machine de découpe déjà occupée');
    if (!r.ok) throw new Error(`machine de découpe : HTTP ${r.status}`);

    const { entete: reponse, octets } = deballer(Buffer.from(await r.arrayBuffer()));
    if (!reponse.ok) {
      // on rejoue la distinction du noyau local : message montré au client, ou panne à signaler aux admins
      throw reponse.connue ? new ErreurDecoupe(reponse.message) : new Error(reponse.message);
    }
    if (octets.length !== reponse.taille) {
      throw new Error(`gcode tronqué (${octets.length} octets reçus sur ${reponse.taille})`);
    }
    const sortie = path.join(dossier, 'sortie');
    await fsp.mkdir(sortie, { recursive: true });
    const gcode = path.join(sortie, 'plate_1.gcode');
    fs.writeFileSync(gcode, octets);
    return { gcode, sortie: '' };
  }

  // Le worker est joignable ? Sert à l'orchestration (attendre qu'une machine fraîche réponde).
  async function pret(delai = 2000) {
    try {
      const r = await fetch(`${adresse}/sante`, { signal: AbortSignal.timeout(delai) });
      return r.ok && (await r.json()).ok === true;
    } catch {
      return false;
    }
  }

  return {
    actif: Boolean(adresse && secret),
    decouperPlateau,
    pret,
    estArrete: () => arrete,
    async arreter() { arrete = true; },
  };
}

module.exports = { creerNoyauDistant };
