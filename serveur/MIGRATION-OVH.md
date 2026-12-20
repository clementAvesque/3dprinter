# Migrer de Fly.io vers un VPS OVH

Ce document complète la section « Mise en ligne sur un serveur à toi (VPS) » du [README](README.md),
qui décrit une installation neuve. Ici, il s'agit de déplacer un serveur **qui tourne déjà**, avec des
comptes, un journal d'audit et des commandes payées depuis le 8 décembre 2026. La différence n'est pas
le travail d'installation, elle est dans l'ordre des opérations et dans ce qu'on casse sans le voir.

Motif de la migration : ~20 €/mois sur Fly contre ~5 €/mois sur un VPS, soit environ 180 € par an.

---

## 1. À lire avant de décider : la découpe des grosses pièces

C'est le seul vrai point d'architecture, et il ne se voit pas dans la facture.

Sur le vCPU partagé de Fly, OrcaSlicer démarre à 99 % d'un cœur puis **se fait brider jusqu'à 21 % en une
dizaine de minutes** (relevé pendant la découpe de la lune du devis 32, noté dans `fly.toml`). Une grosse
pièce ne peut donc pas aboutir sur la machine du serveur. D'où `src/machines-fly.js` : pour ces
découpes-là, le serveur crée **une machine Fly dédiée à la demande**, lui envoie la pièce par le réseau
privé (`src/noyau-distant.js`, `worker-decoupe.js`), récupère le gcode, puis la détruit. Facturée à la
seconde, elle revient à moins d'un centime par découpe, contre +20 $/mois pour un cœur dédié en
permanence.

**Sur OVH, ce mécanisme disparaît.** `machines-fly.js`, `noyau-distant.js` et `worker-decoupe.js`
deviennent du code mort : il n'y a pas d'API pour créer une machine à la seconde. Le serveur retombe sur
la découpe locale, c'est-à-dire sur le vCPU du VPS.

Est-ce grave ? Ça dépend d'une chose qu'il faut vérifier avant de payer :

| | Fly aujourd'hui | ce qu'il faut sur le VPS |
|---|---|---|
| mémoire | 2 Go + 2 Go d'échange | **2 Go minimum**, 4 Go confortable |
| cœur | partagé, bridé à 21 % après ~10 min | un cœur **non bridé**, même modeste |
| grosses pièces | machine dédiée créée à la demande | doivent tenir sur le vCPU du VPS |

Les deux points durs, tirés de l'historique du projet :

- Un STL de 958 000 triangles (48 Mo) faisait **tuer Orca par le système** avec 1 Go de mémoire. C'est ce
  qui a fait passer la machine de 1 à 2 Go le 01/12. Un VPS à 2 Go sans mémoire d'échange retombera dans
  le même mur : **configurer 2 Go de swap est obligatoire**, pas optionnel.
- Le bridage de Fly est une politique d'hébergeur, pas une loi physique. Un vCPU OVH tient sa fréquence.
  Donc une découpe qui n'aboutissait pas sur Fly peut très bien aboutir sur le VPS, simplement plus
  lentement — mais **je ne l'ai pas mesuré**, et personne ne peut l'affirmer avant d'avoir essayé avec
  un vrai gros STL.

**Donc : avant de résilier Fly, découpe la pièce du devis 32 sur le VPS.** C'est le cas le plus dur que
le projet ait rencontré. Si elle passe, la migration est sans risque fonctionnel. Si elle ne passe pas,
il faudra soit un VPS plus gros, soit garder une porte pour les grosses découpes — et l'économie n'est
plus la même.

---

## 2. Ce qui ne bouge pas

Bonne nouvelle : le serveur n'est pas attaché à Fly, sauf pour le point ci-dessus. Les réglages qui
dépendent de l'hébergeur sont **déjà des variables d'environnement**, et leurs valeurs par défaut sont
exactement celles d'une machine sans proxy devant elle :

| variable | dans `fly.toml` | sur le VPS |
|---|---|---|
| `ENTETE_IP_CLIENT` | `fly-client-ip` | **à ne pas définir** (défaut `null` : on lit l'IP de la socket) |
| `AGENT_PROXY_PROTOCOL` | `1` | **à ne pas définir** (défaut `false` : connexion directe) |
| `TRUST_PROXY` | `1` | `1` **seulement si** Caddy ou nginx est devant l'API ; sinon rien |

Il n'y a donc **aucune modification de code** à faire pour ces trois-là : il suffit de ne pas reprendre
le bloc `[env]` de `fly.toml` tel quel. Les reprendre par copier-coller est au contraire une faute
discrète : avec `ENTETE_IP_CLIENT` défini et plus de Fly pour écrire l'en-tête, toutes les IP du journal
d'audit et des limites de débit deviennent fausses, sans la moindre erreur.

Variables à reprendre telles quelles : `API_HOTE`, `API_PORT`, `AGENT_HOTE`, `AGENT_PORT`, `URL_SITE`,
et `DONNEES` (adapté au chemin du VPS).

---

## 3. Les quatre choses qui cassent en silence

Aucune des quatre ne provoque d'erreur visible sur le site. C'est ce qui les rend dangereuses.

### 3.1 Le certificat de l'agent — tes imprimantes décrochent

`scripts/fly-secrets.js` fabrique le certificat du serveur pour un nom déduit de `fly.toml` :
`<app>.fly.dev`. Et côté Raspberry Pi, `agent.py` fait `ctx.check_hostname = True` en se connectant à
`wss://passerelle-printer-server.fly.dev:8443/ws`. Change d'hôte sans refaire les certificats, et la
poignée TLS échoue : l'agent ne se connecte plus, les imprimantes sont injoignables, et **le site ne
dira rien** — il n'y a juste plus de machine au bout.

À faire : `npm run pki -- --domaine agent.ton-domaine.fr --force`, puis recopier `agent/secrets/` sur le
Pi (`agent/exporter-raspberry.sh`). Attention, `--force` refait **aussi l'autorité** : le Pi doit recevoir
le nouveau `ca.crt.pem`, pas seulement son certificat. Et `agent/config.json` doit pointer la nouvelle
adresse. Le script `scripts/secrets-hote.js` fait les trois d'un coup.

### 3.2 Le webhook Stripe — des paiements encaissés sans commande validée

L'URL du webhook est enregistrée **chez Stripe**, pas dans ce dépôt. Tant qu'elle pointe l'ancienne
adresse, Stripe continue d'appeler Fly. Si Fly est éteint, les événements partent en échec et une
commande payée peut rester en attente côté site. Repointer l'URL dans le tableau de bord Stripe, et
vérifier que `STRIPE_SECRET_WEBHOOK` correspond bien au point de terminaison utilisé.

### 3.3 La mémoire d'échange — Orca tué par le système

`swap_size_mb = 2048` dans `fly.toml` est une ligne de configuration Fly ; sur un VPS elle n'existe pas.
Sans swap, les grosses découpes se font tuer. Voir §1.

### 3.4 La clé de l'autorité — à ne pas emporter

`pki/ca.key.pem` ne doit **pas** se retrouver sur le VPS. Elle ne sert qu'à émettre des certificats, et
sa place est hors ligne. C'est déjà écrit dans le README, mais c'est exactement le genre de fichier qu'un
`scp -r` de migration emporte sans qu'on y pense.

---

## 4. Procédure

L'ordre est choisi pour qu'aucune étape avant la §4.3 ne touche la production.

### 4.1 Préparer, sans rien casser

**Distribution de l'hôte : sans importance, parce qu'on passe par Docker.** L'image est bâtie sur
`ubuntu:24.04` et embarque OrcaSlicer 2.5.1 avec ses bibliothèques GTK/OpenGL ([Dockerfile](../Dockerfile)),
donc l'hôte n'a besoin que d'un noyau Linux récent et de Docker. **Debian 12 (bookworm)** convient très
bien, et son noyau 6.1 fait tourner des conteneurs Ubuntu 24.04 sans réserve. Les commandes ci-dessous
sont écrites pour Debian 12.

1. Commander le VPS. Vérifier la mémoire (§1) : 2 Go au strict minimum, 4 Go confortable.

2. Docker, depuis le dépôt officiel — celui de Debian est plus ancien et n'apporte pas le greffon
   `compose`, dont on se sert ici :

   ```sh
   sudo apt-get update && sudo apt-get install -y ca-certificates curl
   sudo install -m 0755 -d /etc/apt/keyrings
   sudo curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
   sudo chmod a+r /etc/apt/keyrings/docker.asc
   echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian bookworm stable" | sudo tee /etc/apt/sources.list.d/docker.list
   sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
   ```

3. **2 Go de mémoire d'échange, sur l'hôte.** Ce n'est pas facultatif : c'est ce que faisait
   `swap_size_mb` dans `fly.toml`, et sans elle Orca se fait tuer sur une grosse pièce (§1). Le conteneur
   hérite du swap de l'hôte ; il n'y a rien à régler de son côté.

   ```sh
   sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```

4. Caddy devant l'API pour le HTTPS (voir [README](README.md), section VPS). Pare-feu : ouvrir **443**
   (Caddy) et **8443** (l'agent, en direct — c'est Node qui termine le TLS, Caddy n'a rien à y voir).

5. **Amener le code sur le VPS.** Le dépôt est privé, donc `git clone` demande une identité. Le plus
   propre est une *clé de déploiement* en lecture seule, propre à cette machine et révocable sans
   toucher au reste :

   ```sh
   ssh-keygen -t ed25519 -C "vps-printer" -f ~/.ssh/id_deploiement -N ""
   cat ~/.ssh/id_deploiement.pub     # à coller dans GitHub > dépôt > Settings > Deploy keys (lecture seule)
   GIT_SSH_COMMAND="ssh -i ~/.ssh/id_deploiement" git clone git@github.com:<toi>/<depot>.git /srv/printer/src
   ```

   Le [.dockerignore](../.dockerignore) ne laisse entrer dans l'image que `serveur/`, `protocole/` et les
   sources du site : ni clés, ni données, ni panneau admin.

   Puis le dossier des données et le premier démarrage, **avec une base vide** :

   ```sh
   sudo mkdir -p /srv/printer/data
   cd /srv/printer/src && docker compose build
   docker compose up -d && docker compose logs -f
   ```

   [compose.yaml](../compose.yaml) à la racine du dépôt porte déjà les bons réglages : l'API n'est
   exposée que sur `127.0.0.1` (Caddy s'en charge), le 8443 est public, et les deux variables propres à
   Fly en sont délibérément absentes (§2).

6. **Découper la pièce du devis 32.** C'est le vrai test d'acceptation (§1). Ne pas continuer avant.

### 4.2 Préparer les secrets et la PKI

7. **Sur ton PC**, pas sur le VPS — c'est là que vit la PKI :

   ```sh
   cd serveur && npm run hote:secrets -- --domaine agent.ton-domaine.fr
   ```

   Refait la PKI pour le nouveau nom, repointe `agent/config.json` en gardant l'ancienne adresse, et écrit
   les quatre secrets de la PKI dans `serveur/.env.hote` — le chemin que [compose.yaml](../compose.yaml)
   attend. Le fichier est ignoré par git (il porte la clé privée du serveur).

8. Compléter ce fichier à la main avec ce que le script ne peut pas deviner :
   `STRIPE_CLE_SECRETE`, `STRIPE_SECRET_WEBHOOK`, `COURRIEL_CLE_API`, `COURRIEL_EXPEDITEUR`,
   `COURRIEL_MODE`, `COURRIEL_TEMPLATE_ID`, `CODE_MAIN_PROPRE`.
   `FLY_API_TOKEN` et `WORKER_SECRET` n'ont plus d'objet : la machine de découpe à la demande n'existe
   plus (§1).
9. Transférer `serveur/.env.hote` sur le VPS, à côté du dépôt, puis `chmod 600` dessus — le mode posé par
   le script sous Windows n'est qu'indicatif. Ne jamais le faire transiter par un canal qui en garde une
   copie (messagerie, presse-papiers partagé) : il contient la clé privée du serveur et tes clés Stripe.
10. Recopier `agent/secrets/` sur le Pi (`agent/exporter-raspberry.sh`), **sans** le relancer encore, et
    **garder de côté les anciens fichiers** : ce sont eux qui permettent le retour en arrière (§6).

### 4.3 Migrer les données — la seule étape à risque

Le SQLite contient les comptes, le journal d'audit et les commandes payées. Une commande qui arrive
pendant la copie serait perdue.

11. Prévenir : pas de commande en cours. Idéalement, un moment creux.
12. **Arrêter le serveur Fly** (`fly scale count 0` ou `fly machine stop`). À partir d'ici, le site est
    hors ligne : c'est voulu, c'est ce qui garantit qu'aucun paiement ne tombe entre les deux serveurs.
13. Copier `/data` depuis le volume Fly (`fly ssh sftp get`, ou une archive). Copier le dossier entier :
    il contient les bases, les STL, les gcode, les photos et les caches.
14. Vérifier à l'arrivée : `sqlite3 serveur.db "PRAGMA integrity_check;"` et la même chose sur
    `boutique.db`. Comparer les tailles de fichiers et le nombre de commandes.
15. Démarrer le serveur sur le VPS avec ces données, **sans** encore basculer le DNS. Le tester par son
    IP ou un nom temporaire.

### 4.4 Basculer

16. DNS : `printable-3d.fr` et le nom de l'agent vers l'IP du VPS. Baisser le TTL **la veille** pour que
    la bascule soit rapide.
17. Repointer le webhook Stripe (§3.2).
18. Relancer l'agent sur le Pi avec sa nouvelle configuration.
19. **Ne pas détruire l'app Fly.** La garder éteinte une semaine : c'est le filet de retour.

---

## 5. Vérifier après bascule

- [ ] `https://printable-3d.fr/` répond, certificat valide
- [ ] `/sante` répond
- [ ] L'agent est connecté (panneau admin : imprimantes visibles)
- [ ] Une découpe aboutit, poids et durée cohérents
- [ ] Le journal d'audit montre de **vraies** IP de visiteurs, pas toutes la même (§2)
- [ ] Un paiement de test Stripe va jusqu'au bout, et le webhook est reçu
- [ ] Les e-mails partent
- [ ] `/galerie` affiche les projets avec leurs chiffres
- [ ] Les deux commandes de test encore non soldées sont toujours là
- [ ] Sauvegarde nocturne de `/data` en place **avant** de résilier Fly

## 6. Retour en arrière

Tant que l'app Fly existe et que son volume est intact : remettre le DNS, redémarrer la machine Fly,
repointer le webhook Stripe, remettre l'ancien `agent/config.json` et les anciens secrets du Pi (les
garder de côté avant l'étape 10). D'où l'intérêt de ne rien détruire avant une semaine de marche normale.

Le point irréversible n'est pas le DNS, c'est **la première commande payée sur le VPS** : à partir de là,
revenir en arrière veut dire rapporter cette commande dans l'ancienne base.
