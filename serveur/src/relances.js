'use strict';
// Relance des devis jamais commandés : un seul e-mail, environ 72 h après le dernier devis du client.
// Envoyée par la tâche horaire de la boutique, ou tout de suite par POST /api/v1/boutique/relances.
//
//  - Un e-mail par client, pas par devis : refaire un devis pour corriger une quantité est courant, et le
//    dernier est le bon. Les autres sont marqués relancés avec lui.
//  - Rien à qui a payé depuis, à qui a refusé les relances, ni à qui en a reçu une il y a moins de 30 jours.
//  - Au-delà de FENETRE_JOURS, trop tard : sans cette borne, la mise en service écrirait d'un coup à tous
//    les vieux devis.

const crypto = require('node:crypto');

const HEURE = 3600e3;
const JOUR = 24 * HEURE;
const FENETRE_JOURS = 7;
const REPOS_JOURS = 30;

function creerRelances({ config, db, journal, courriel, ref, euros }) {
  const B = config.boutique;
  const delai = B.relanceHeures * HEURE;

  // du plus récent au plus ancien : le premier de chaque client est celui dont parle l'e-mail
  const candidats = db.prepare(`SELECT d.id, d.uuid, d.client_id, d.cree_le, d.prix_matiere_cts + d.livraison_cts total_cts,
      c.email, c.nom, c.jeton_relance
    FROM devis d JOIN clients c ON c.id = d.client_id
    WHERE d.statut = 'pret' AND d.reprise = 0 AND d.relance_le IS NULL AND d.prix_matiere_cts IS NOT NULL
      AND d.cree_le > :depuis
      AND c.maison = 0 AND c.actif = 1 AND c.email_verifie = 1 AND c.sans_relance = 0
      AND NOT EXISTS (SELECT 1 FROM commande_devis cd JOIN commandes k ON k.id = cd.commande_id
        WHERE cd.devis_id = d.id AND k.statut != 'abandonnee')
      AND NOT EXISTS (SELECT 1 FROM commandes k WHERE k.client_id = c.id AND k.paye_le >= d.cree_le)
      AND NOT EXISTS (SELECT 1 FROM devis r WHERE r.client_id = c.id AND r.relance_le > :repos)
    ORDER BY d.cree_le DESC, d.id DESC`);
  const dernierDevis = db.prepare('SELECT max(cree_le) t FROM devis WHERE client_id = ? AND reprise = 0');
  const marquer = db.prepare('UPDATE devis SET relance_le = ? WHERE id = ?');

  // relances à venir ou dues, une par client
  function liste(maintenant = Date.now()) {
    const parClient = new Map();
    for (const d of candidats.all({ depuis: maintenant - FENETRE_JOURS * JOUR, repos: maintenant - REPOS_JOURS * JOUR })) {
      const r = parClient.get(d.client_id);
      if (r) { r.ids.push(d.id); continue; }
      // un devis plus récent (même en erreur) montre que le client est encore dessus : on attend
      parClient.set(d.client_id, { ...d, ids: [d.id], prevue_le: dernierDevis.get(d.client_id).t + delai });
    }
    return [...parClient.values()];
  }

  function jetonDe(r) {
    if (r.jeton_relance) return r.jeton_relance;
    const jeton = crypto.randomBytes(24).toString('hex');
    db.prepare('UPDATE clients SET jeton_relance = ? WHERE id = ?').run(jeton, r.client_id);
    return jeton;
  }

  function message(r) {
    const fin = new Date(r.cree_le + B.stlConservationJours * JOUR).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
    // le lien du devis d'abord, seul sur sa ligne : c'est lui qui devient le bouton (src/courriel.js)
    return { a: r.email, sujet: `Ton devis ${ref(r.uuid)} est toujours disponible`,
      texte: `Bonjour ${r.nom},\n\n`
        + `Tu as préparé un devis d'impression 3D sur notre site : ${euros(r.total_cts)}, livraison comprise. `
        + `Il est toujours disponible, et le restera jusqu'au ${fin}. Ensuite, le devis et ses fichiers seront supprimés.\n\n`
        + `${B.urlSite}/devis/${r.uuid}\n\n`
        + 'C\'est le seul rappel pour ce devis. Pour ne plus jamais en recevoir : '
        + `${B.urlSite}/api/client/relances/stop?jeton=${jetonDe(r)}` };
  }

  async function envoyer(maintenant = Date.now()) {
    const bilan = { envoyees: 0, erreurs: 0 };
    if (!(delai > 0)) return bilan;
    for (const { client_id } of liste(maintenant).filter((r) => r.prevue_le <= maintenant)) {
      // relu juste avant l'envoi : le client a pu payer ou se désinscrire pendant les envois précédents
      const r = liste(maintenant).find((x) => x.client_id === client_id && x.prevue_le <= maintenant);
      if (!r) continue;
      // marqué AVANT l'envoi : la tâche horaire et la route peuvent se croiser, jamais deux e-mails
      for (const id of r.ids) marquer.run(maintenant, id);
      try {
        await courriel.envoyer(message(r));
        bilan.envoyees++;
        journal('boutique.relance', { cible: `devis ${r.id}`, resultat: 'ok' });
      } catch (e) {
        for (const id of r.ids) marquer.run(null, id);   // nouvel essai à la prochaine heure
        bilan.erreurs++;
        journal('courriel.erreur', { cible: r.email, resultat: 'erreur', detail: e.message });
      }
    }
    return bilan;
  }

  // lien « ne plus recevoir » : sans connexion, seul le jeton (aléatoire, propre au client) fait foi
  function refuser(jeton) {
    if (typeof jeton !== 'string' || !/^[0-9a-f]{48}$/.test(jeton)) return false;
    return db.prepare('UPDATE clients SET sans_relance = 1 WHERE jeton_relance = ?').run(jeton).changes > 0;
  }

  return { liste, envoyer, refuser, active: delai > 0 };
}

module.exports = { creerRelances };
