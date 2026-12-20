'use strict';
// Secrets et PKI pour un hébergeur quelconque : VPS OVH, machine à soi, n'importe quoi qui ne soit pas
// Fly. C'est le pendant de fly-secrets.js, qui ne sait parler qu'à Fly et qui déduit le nom du serveur
// de fly.toml — donc exactement ce qui ne marche plus dès qu'on déménage.
//
//   node scripts/secrets-hote.js --domaine agent.mon-domaine.fr
//   node scripts/secrets-hote.js --domaine agent.mon-domaine.fr --ip 51.x.x.x --sortie /srv/printer/.env
//
// Pourquoi un script plutôt qu'une ligne dans la procédure : les trois gestes ci-dessous doivent être
// faits ENSEMBLE, et aucun des trois ne provoque d'erreur visible s'il est oublié. Le certificat du
// serveur porte un nom d'hôte, et l'agent vérifie ce nom (`ctx.check_hostname = True` dans agent.py).
// Refaire les certificats sans repointer agent/config.json, ou l'inverse, donne le même résultat : la
// poignée TLS échoue, l'agent ne se connecte plus, les imprimantes sont injoignables, et le site
// continue de tourner comme si de rien n'était. On ne s'en aperçoit qu'en cherchant une imprimante.
//
//   1. refait la PKI si le certificat ne couvre pas le nom demandé ;
//   2. repointe agent/config.json vers ce nom (l'ancienne adresse est gardée) ;
//   3. écrit les quatre secrets de la PKI dans un fichier d'environnement.
//
// Ce que le script ne peut PAS deviner, et qu'il rappelle à la fin : les clés Stripe, les réglages de
// courriel et le code de remise en main propre. Ils ne sont pas dans ce dépôt, c'est voulu.
//
// Voir MIGRATION-OVH.md pour l'ordre des opérations.

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { charger, RACINE } = require('../src/config');
const { genererPki } = require('./pki');

const PROJET = path.resolve(RACINE, '..');

// secrets que ce script sait fabriquer ; les autres viennent de comptes extérieurs
const A_LA_MAIN = [
  ['STRIPE_CLE_SECRETE', 'tableau de bord Stripe'],
  ['STRIPE_SECRET_WEBHOOK', 'Stripe, point de terminaison du webhook — à repointer sur le nouvel hôte'],
  ['COURRIEL_CLE_API', 'Brevo'],
  ['COURRIEL_EXPEDITEUR', 'adresse d\'expédition'],
  ['COURRIEL_MODE', '« brevo » en production, « journal » pour essayer sans rien envoyer'],
  ['COURRIEL_TEMPLATE_ID', 'numéro du gabarit Brevo'],
  ['CODE_MAIN_PROPRE', 'code de remise en main propre — jamais dans ce dépôt'],
];

function principal(args) {
  const option = (nom) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : null; };
  const domaine = option('--domaine');
  if (!domaine) {
    console.error('Il faut --domaine : le nom par lequel l\'agent joindra ce serveur.');
    console.error('  node scripts/secrets-hote.js --domaine agent.mon-domaine.fr [--ip 1.2.3.4] [--sortie .env]');
    return 1;
  }
  const config = charger();
  const dossierAgent = path.join(PROJET, 'agent', 'secrets');
  const sortie = path.resolve(PROJET, option('--sortie') || 'serveur/.env.hote');
  const ips = ['127.0.0.1', ...String(option('--ip') || '').split(',').filter(Boolean)];

  // 1. la PKI, seulement si elle ne couvre pas déjà ce nom : genererPki refait aussi l'autorité, donc la
  // relancer pour rien obligerait à retourner porter des fichiers sur le Pi sans aucune raison.
  const couvre = fs.existsSync(config.pki.cert)
    && (new crypto.X509Certificate(fs.readFileSync(config.pki.cert)).subjectAltName || '').includes(`DNS:${domaine}`);
  if (couvre) {
    console.log(`Le certificat couvre déjà ${domaine} : PKI inchangée, le Pi n'a rien à recevoir.`);
  } else {
    genererPki({ fichiersServeur: config.pki, dossierAgent, agentId: config.agent.id,
      domaines: ['localhost', domaine], ips });
    console.log(`PKI refaite pour ${domaine} (+ localhost) et ${ips.join(', ')}.`);
    console.log(`  /!\\ L'AUTORITÉ a changé : recopie tout ${path.relative(PROJET, dossierAgent)} sur le Pi,`);
    console.log('      pas seulement son certificat, sinon il refusera le serveur.');
  }

  // 2. l'agent doit viser le nouveau serveur. On garde l'ancienne adresse : c'est le retour en arrière.
  const fichierAgent = path.join(PROJET, 'agent', 'config.json');
  if (fs.existsSync(fichierAgent)) {
    const conf = JSON.parse(fs.readFileSync(fichierAgent, 'utf8'));
    const url = `wss://${domaine}:8443/ws`;
    if (conf.serveur === url) {
      console.log(`agent/config.json vise déjà ${url}.`);
    } else {
      conf.serveur_precedent = conf.serveur;        // pour revenir en arrière sans le chercher
      conf.serveur = url;
      conf.empreinte_serveur = '';                  // relue dans agent/secrets/empreinte_serveur.txt
      fs.writeFileSync(fichierAgent, `${JSON.stringify(conf, null, 2)}\n`);
      console.log(`agent/config.json : serveur = ${url} (ancienne adresse dans "serveur_precedent")`);
    }
  } else {
    console.log('agent/config.json absent : à écrire à la main sur le Pi (clé "serveur").');
  }

  // 3. le fichier d'environnement. En base64 : une seule ligne par secret, donc aucun souci de
  // guillemets ni de retours à la ligne dans un .env lu par Docker ou systemd.
  const b64 = (f) => fs.readFileSync(f).toString('base64');
  const clePublique = path.join(dossierAgent, 'agent_ed25519.pub.pem');
  if (!fs.existsSync(clePublique)) {
    console.error('Clé publique de l\'agent absente : lance d\'abord  python agent/agent.py --generer-cle');
    return 1;
  }
  const lignes = [
    '# Secrets de la PKI, produits par scripts/secrets-hote.js. Ne pas committer.',
    `# Hôte visé par l'agent : ${domaine}`,
    `PKI_CA_B64=${b64(config.pki.ca)}`,
    `PKI_CERT_B64=${b64(config.pki.cert)}`,
    `PKI_CLE_B64=${b64(config.pki.cle)}`,
    `AGENT_CLE_PUBLIQUE_B64=${b64(clePublique)}`,
    '',
    '# À compléter à la main (voir MIGRATION-OVH.md) :',
    ...A_LA_MAIN.map(([nom, ou]) => `# ${nom}=   # ${ou}`),
    '',
  ];
  fs.mkdirSync(path.dirname(sortie), { recursive: true });
  fs.writeFileSync(sortie, lignes.join('\n'), { mode: 0o600 });
  console.log(`\nSecrets de la PKI écrits dans ${sortie}`);
  console.log('  Sous Windows le mode 600 n\'est qu\'indicatif : sur le serveur, refais un chmod 600.');
  console.log(`  Reste ${A_LA_MAIN.length} valeurs à compléter à la main, listées en commentaire dans le fichier.`);
  console.log('\nFLY_API_TOKEN et WORKER_SECRET ne sont pas repris : la machine de découpe à la demande');
  console.log('n\'existe que sur Fly (src/machines-fly.js). Les grosses pièces seront découpées sur place.');
  console.log('\nEt la clé de l\'autorité (pki/ca.key.pem) NE DOIT PAS partir sur le serveur.');
  return 0;
}

if (require.main === module) process.exit(principal(process.argv.slice(2)));

module.exports = { principal, A_LA_MAIN };
