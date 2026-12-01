'use strict';
// Machine de découpe à la demande : création, attente, destruction, via l'API Machines de Fly.
//
// Pourquoi : sur un vCPU partagé, Orca démarre à 99 % d'un cœur puis se fait brider jusqu'à 21 % en une
// dizaine de minutes. Une grosse pièce ne peut donc pas aboutir. Un cœur dédié en permanence coûte
// +20 $/mois ; facturé à la seconde, le même cœur revient à moins d'un centime par découpe.
//
// La machine créée utilise LA MÊME image que le serveur (FLY_IMAGE_REF) mais lance worker-decoupe.js.
// Elle n'a pas le volume de données — un volume Fly ne s'attache qu'à une seule machine — donc elle reçoit
// ses pièces par le réseau privé (voir noyau-distant.js).
//
// /!\ Si le serveur meurt en pleine découpe, la machine resterait allumée à facturer : nettoyerOrphelines()
// les retrouve par leur nom et les détruit. À appeler au démarrage.

const { creerNoyauDistant } = require('./noyau-distant');

const BASE = 'https://api.machines.dev/v1';
const PREFIXE = 'decoupe-';                 // sert à reconnaître NOS machines, et seulement les nôtres

/**
 * app     : nom de l'application Fly
 * jeton   : FLY_API_TOKEN (droit de créer et détruire des machines dans cette application)
 * taille  : { cpu_kind: 'performance', cpus: 2, memory_mb: 4096 }
 * image   : référence d'image ; par défaut celle du serveur (FLY_IMAGE_REF)
 * secret  : WORKER_SECRET, partagé avec le worker
 */
function creerMachines({ app, jeton, region, taille, image, secret, port = 3001, base = BASE, journal = console }) {
  const actif = Boolean(app && jeton && secret);

  async function appel(chemin, options = {}) {
    const r = await fetch(`${base}/apps/${app}${chemin}`, {
      ...options,
      headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json', ...options.headers },
      signal: options.signal || AbortSignal.timeout(30000),
    });
    const texte = await r.text();
    let corps = null;
    try { corps = texte ? JSON.parse(texte) : null; } catch { /* réponse non JSON */ }
    if (!r.ok) {
      const detail = corps?.error || texte.slice(0, 200) || '(vide)';
      throw new Error(`API Fly ${options.method || 'GET'} ${chemin} : HTTP ${r.status} ${detail}`);
    }
    return corps;
  }

  async function creer(etiquette) {
    const nom = `${PREFIXE}${etiquette}-${Date.now().toString(36)}`;
    const m = await appel('/machines', {
      method: 'POST',
      body: JSON.stringify({
        name: nom,
        region,
        config: {
          image,
          guest: taille,
          env: { WORKER_SECRET: secret, WORKER_PORT: String(port) },
          init: { cmd: ['node', '--disable-warning=ExperimentalWarning', 'src/worker-decoupe.js'] },
          // pas de redémarrage automatique : une découpe ratée ne doit pas relancer la machine en boucle
          restart: { policy: 'no' },
          auto_destroy: true,
        },
      }),
    });
    journal.log(`[machines] ${m.name} créée (${m.id}, ${m.private_ip})`);
    return m;
  }

  // l'API a un point d'attente bloquant : plus sobre qu'une boucle de sondage
  const attendre = (id, etat = 'started', secondes = 60) =>
    appel(`/machines/${id}/wait?state=${etat}&timeout=${secondes}`, { signal: AbortSignal.timeout((secondes + 10) * 1000) });

  async function detruire(id) {
    try {
      await appel(`/machines/${id}?force=true`, { method: 'DELETE' });
      journal.log(`[machines] ${id} détruite`);
      return true;
    } catch (e) {
      // on ne fait pas échouer un devis réussi pour une destruction ratée, mais il FAUT le savoir :
      // une machine qui survit continue de facturer.
      journal.error(`[machines] ${id} NON détruite : ${e.message}`);
      return false;
    }
  }

  const lister = () => appel('/machines');

  // machines de découpe restées allumées (serveur tué en pleine découpe, par ex.)
  async function nettoyerOrphelines() {
    if (!actif) return 0;
    let n = 0;
    try {
      for (const m of (await lister()) || []) {
        if (!String(m.name || '').startsWith(PREFIXE)) continue;
        journal.warn(`[machines] orpheline trouvée : ${m.name} (${m.state})`);
        if (await detruire(m.id)) n++;
      }
    } catch (e) {
      journal.error(`[machines] inventaire impossible : ${e.message}`);
    }
    return n;
  }

  /**
   * Allume une machine, attend que son worker réponde, passe un noyau distant à `travail`, puis détruit la
   * machine quoi qu'il arrive. Rend ce que `travail` a rendu.
   */
  async function avecMachine(etiquette, travail, { delaiMs, attenteSante = 120000 } = {}) {
    if (!actif) throw new Error('machine de découpe non configurée');
    // `infra = true` sur tout ce qui se passe AVANT la découpe : l'appelant peut alors se replier sur une
    // découpe locale sans risque. Un échec de la découpe elle-même, lui, doit remonter tel quel.
    const infra = (e) => { e.infra = true; return e; };
    let m;
    try {
      m = await creer(etiquette);
    } catch (e) { throw infra(e); }
    try {
      try {
        await attendre(m.id, 'started');
      } catch (e) { throw infra(e); }
      const noyau = creerNoyauDistant({ adresse: `http://[${m.private_ip}]:${port}`, secret, delaiMs });
      // la machine est « started » bien avant que Node ait fini de démarrer : on attend le worker lui-même
      const limite = Date.now() + attenteSante;
      let pret = false;
      while (!pret && Date.now() < limite) {
        pret = await noyau.pret(3000);
        if (!pret) await new Promise((r) => setTimeout(r, 1000));
      }
      if (!pret) throw infra(new Error(`le worker de ${m.name} n'a pas répondu en ${Math.round(attenteSante / 1000)} s`));
      journal.log(`[machines] ${m.name} prête`);
      return await travail(noyau);
    } finally {
      await detruire(m.id);
    }
  }

  return { actif, creer, attendre, detruire, lister, nettoyerOrphelines, avecMachine, PREFIXE };
}

module.exports = { creerMachines, PREFIXE };
