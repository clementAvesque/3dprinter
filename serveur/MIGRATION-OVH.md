# Migrer de Fly.io vers un VPS OVH

Ce document complète la section « Mise en ligne sur un serveur à toi (VPS) » du [README](README.md),
qui décrit une installation neuve. Ici, il s'agit de déplacer un serveur **qui tourne déjà**, avec des
comptes, un journal d'audit et des commandes payées depuis le 8 décembre 2026. La différence n'est pas
le travail d'installation, elle est dans l'ordre des opérations et dans ce qu'on casse sans le voir.

Motif de la migration : ~20 €/mois sur Fly contre ~5 €/mois sur un VPS, soit environ 180 € par an.

---

## 0. Où on en est — 20 décembre 2026

**Fait, et vérifié :**

- VPS Debian 12 chez OVH (2 cœurs, 3,8 Go, 2 Go d'échange) : mot de passe SSH fermé, échange en place.
- Serveur construit et lancé, `https://api.printable-3d.fr` servi par Caddy avec certificat Let's Encrypt.
- Empreinte du certificat serveur **identique** à celle qu'attend l'agent du Raspberry.
- Découpe lourde mesurée : 998 000 triangles en **52 s**, pic 1 266 Mo (voir §1).
- Données migrées : instantané `VACUUM INTO` de la base (les douze tables concordent, intégrité `ok`)
  et 791 Mo de fichiers, **382 fichiers des deux côtés**, empreinte de la base identique à l'arrivée.
- Le VPS sert le vrai contenu : la galerie affiche bien les 4 publications.
- Les six secrets transférés de Fly au VPS sans transiter par un écran : Stripe (clé **restreinte**,
  `rk_`) et son webhook, la clé Brevo, l'expéditeur, le gabarit, le code de remise en main propre.
  `FLY_API_TOKEN` et `WORKER_SECRET` sont **restés derrière** : c'est le couple qui activait la machine
  de découpe à la demande, désormais inutile (§1).

**Bascule faite le 20/12/2026 :**

- Instantané final pris sur Fly, machine arrêtée, base installée sur le VPS. **Aucune donnée métier
  perdue** : commandes, devis, clients, factures et événements Stripe identiques de part et d'autre.
- `COURRIEL_MODE` passé à `brevo` : les courriels partent pour de vrai.
- `URL_SITE` passé à `https://printable-3d.fr`, et le bloc apex activé dans le Caddyfile. Certificats
  Let's Encrypt obtenus pour l'apex **et** pour `www`.
- Enregistrements `A` **et `AAAA`** de l'apex et de `www` repointés sur le VPS.
- Les `AAAA` ont d'abord été oubliés, ce qui a mis le site à terre une heure durant alors que le serveur
  répondait parfaitement. Corrigés le jour même. **Lire §3.5 avant toute migration future** : c'est la
  leçon la plus chère de celle-ci.
- **Agent du Raspberry reconnecté** le 20/12/2026 à 17h25, après avoir porté `config.json` et `secrets/`
  du dépôt sur la machine (`agent/exporter-raspberry.sh`, puis déballage dans `~/imprimantes`). Vérifié
  des deux côtés : `authentifié auprès du serveur, 1 machine(s)` dans son journal, liaison `ESTABLISHED`
  sur le 8443 **vue de l'intérieur du conteneur**, et `agent-maison` enrôlé non révoqué en base, avec la
  clé publique du dépôt.
- **Panneau admin repointé** : il n'est hébergé nulle part, tu l'ouvres par le relais local
  `web_printer_admin/test-en-ligne.js`, dont la cible par défaut était codée en dur sur Fly. Depuis la
  bascule il renvoyait `api_injoignable / ENOTFOUND passerelle-printer-server.fly.dev` — **le nom `.fly.dev`
  cesse de résoudre dès que l'application est éteinte**, il ne tombe pas simplement en erreur de connexion.
  C'est la même cause que les `Name or service not known` de l'agent avant sa mise à jour.
- **Webhook Stripe repointé** sur `https://printable-3d.fr/api/stripe/webhook`, par l'API Stripe sur le
  point de terminaison existant `we_1UkTl6…` — **surtout pas en en créant un nouveau**, ce qui aurait
  donné un secret de signature différent de celui en place et fait refuser tous les paiements. Confirmé
  en relisant la configuration chez Stripe : `enabled`, les trois événements attendus.

**Ce qui reste :**

- Fly à garder éteint une semaine avant suppression — son volume est le filet de sécurité (§6).

### Chercher la liaison de l'agent au mauvais endroit

`sudo ss -tn` **sur l'hôte ne montre pas** la connexion de l'agent : le trafic du 8443 est redirigé par
iptables directement dans l'espace réseau du conteneur, dont la table des sockets de l'hôte ne porte rien.
J'ai conclu deux fois de suite que l'agent n'était pas connecté alors qu'il l'était. Il faut regarder de
l'intérieur :

```sh
sudo docker compose exec -T serveur sh -c 'cat /proc/net/tcp'
#   colonnes : 2=local 3=distant 4=etat ; 0A=ecoute, 01=etablie ; 20FB=8443
```

### Pourquoi les deux serveurs ne peuvent pas tourner ensemble

`commandes.id` est un `INTEGER PRIMARY KEY` : SQLite attribue `max(id) + 1`. Deux serveurs vivants sur
deux copies divergentes de la même base donneraient **le même numéro à deux commandes différentes**, et
la fusion d'après serait ingérable — deux commandes n° 16 sans moyen de les départager.

La redirection canonique de `api.js` ne protège pas de ça : elle épargne `/api/` et ne vaut que pour les
`GET`, donc un paiement en vol atteindrait quand même le serveur sur lequel il tombe.

Donc **Fly s'arrête au moment de la bascule**, et pendant au plus une heure les visiteurs dont le
résolveur a encore l'ancienne adresse en cache ne joignent plus le site. On échange de la disponibilité
contre de l'intégrité : c'est le bon sens du compromis, les données ne se réparent pas, une heure
d'indisponibilité si. À faire donc à une heure creuse.

Le volume de Fly survivant à l'arrêt de la machine, une commande tombée juste avant la coupure reste
récupérable en redémarrant la machine : rien n'est perdu, seulement décalé.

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

> **Mesure faite le 20/12/2026 sur le VPS (2 cœurs, 3,8 Go, 2 Go d'échange).** Maillage synthétique de
> 998 000 triangles / 47,6 Mo — soit la taille de la pièce du devis 32 — surface accidentée, découpé avec
> les arguments exacts de `orca-noyau.js` :
>
> | durée | pic mémoire | échange utilisé | gcode | sortie |
> |---|---|---|---|---|
> | **52 s** | 1 266 Mo | 9 Mo | 65 Mo | code 0 |
>
> Sur Fly, cette pièce-là n'aboutissait pas du tout. La découpe locale sur ce VPS suffit donc largement,
> et la machine à la demande n'a pas de raison d'être ici. Réserve : c'était un maillage synthétique, pas
> le fichier du devis 32 lui-même, et le gcode produit n'a pas été relu (ni poids, ni segments vérifiés).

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

## 3. Les six choses qui cassent en silence

Aucune des cinq ne provoque d'erreur visible sur le site. C'est ce qui les rend dangereuses.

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

### 3.4 La redirection canonique — tu essaies le neuf et tu regardes le vieux

Celle-ci est la plus retorse, parce qu'elle fait croire que tout marche.

`src/api.js` renvoie un **301 vers `URL_SITE`** toute requête GET ou HEAD dont l'en-tête `Host` ne vaut
pas `URL_SITE`. C'est voulu : le site répondait sur trois noms pour un contenu identique, et la balise
canonique n'est qu'un indice que les moteurs peuvent ignorer. Seuls `/sante` et `/api/` y échappent.

Conséquence pendant les essais : le serveur tourne sur le VPS, mais `URL_SITE` vaut encore l'adresse
publique, laquelle pointe toujours sur l'ancien hébergeur. Chaque page demandée au nom d'essai est donc
**renvoyée vers l'ancien serveur**. Les pages s'affichent, elles sont justes, tout a l'air parfait — on
vérifie le nouveau serveur et on regarde le vieux. Et comme `/sante` est exempté, la sonde, elle, répond
bien depuis le VPS : la contradiction ne saute pas aux yeux.

Donc, deux valeurs selon la phase, et c'est [compose.yaml](../compose.yaml) qui l'exige désormais plutôt
que de prendre une valeur par défaut :

| phase | `URL_SITE` |
|---|---|
| essais, avant bascule | le nom par lequel **tu** essaies, p. ex. `https://api.ton-domaine.fr` |
| après bascule du DNS | l'adresse publique de la boutique |

Pour savoir lequel des deux serveurs t'a répondu, le plus sûr n'est pas de regarder la page : c'est de
lire l'en-tête `server:`. Tant que Fly répond, il s'annonce.

### 3.5 Les enregistrements IPv6 — le site paraît mort alors qu'il tourne

**C'est ce qui est arrivé le 20/12/2026, et ça a coûté une panne.** La zone ne contient pas que des
enregistrements `A` : `printable-3d.fr` et `www` portaient aussi un `AAAA` vers l'IPv6 de l'ancien
hébergeur. Changer les `A` sans toucher aux `AAAA` ne déplace rien pour la majorité des visiteurs : les
navigateurs **préfèrent l'IPv6**, partent donc vers l'ancienne machine éteinte, et échouent sans jamais
essayer l'IPv4. Le serveur neuf répond parfaitement pendant ce temps.

Il faut donc corriger **quatre** entrées, pas deux : `A` et `AAAA`, pour l'apex et pour `www`.
L'IPv6 du VPS se lit avec `ip -6 addr show scope global`.

**Et surtout : vérifier avec un outil qui distingue « aucun enregistrement » de « aucune réponse ».**
L'erreur de ce jour-là vient de là — une sortie vide prise pour une absence. Sous Windows :

```powershell
Resolve-DnsName printable-3d.fr -Type A_AAAA -Server dns200.anycast.me -DnsOnly
```

`-DnsOnly` court-circuite le cache local, et interroger le serveur qui fait autorité évite les réponses
périmées. Interroger **les deux** serveurs de noms de la zone, au cas où ils divergeraient.

### 3.6 La clé de l'autorité — à ne pas emporter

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

> **Les étapes 2, 3 et la fin de la 5 sont automatisées.** Le clone reste à faire d'abord — le script
> vit dans le dépôt, il ne peut pas l'amener. Ensuite, un seul appel enchaîne Docker, le swap, le dossier
> des données, la construction et le démarrage :
>
> ```sh
> bash serveur/scripts/installer-vps.sh https://api.ton-domaine.fr
> ```
>
> Il se relance sans rien casser, et refuse de continuer si `serveur/.env.hote` manque ou si l'adresse
> donnée est l'adresse publique (§3.4). Il ne touche **ni aux données, ni au DNS, ni à Stripe, ni au
> pare-feu** : ces étapes-là restent à la main, plus bas. Le détail qui suit reste utile pour comprendre
> ce qu'il fait, et pour le faire soi-même le jour où il échoue.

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
   # URL_SITE = le nom par lequel TU essaies, pas encore l'adresse publique (§3.4)
   echo 'URL_SITE=https://api.ton-domaine.fr' >> .env
   docker compose up -d && docker compose logs -f
   ```

   [compose.yaml](../compose.yaml) à la racine du dépôt porte déjà les bons réglages : l'API n'est
   exposée que sur `127.0.0.1` (Caddy s'en charge), le 8443 est public, et les deux variables propres à
   Fly en sont délibérément absentes (§2).

6. **Découper la pièce du devis 32.** C'est le vrai test d'acceptation (§1). Ne pas continuer avant.

### 4.2 Préparer les secrets et la PKI

7. **Sur ton PC**, pas sur le VPS — c'est là que vit la PKI.

   **Sauvegarder d'abord, et hors du dépôt.** Le script réécrit `serveur/pki/` et `agent/secrets/` : ce
   sont les certificats qui correspondent à ce qui tourne en ligne aujourd'hui. Les perdre ne coupe rien
   tout de suite — le serveur en ligne et le Pi gardent leurs copies — mais tu perdrais le moyen de
   revenir en arrière, et un `npm run fly:secrets` lancé plus tard pousserait la NOUVELLE autorité sur
   l'ancien hébergeur, ce qui couperait l'agent pour de bon.

   ```sh
   # depuis la racine du dépôt. Sous Git Bash, écrire la destination en /c/... : le tar de Windows ne
   # développe pas « ~ », et celui de Git Bash prend « C: » pour le nom d'une machine distante.
   tar czf /c/Users/<toi>/pki-avant-ovh.tar.gz serveur/pki agent/secrets agent/config.json
   ```

   Doit contenir douze fichiers : les quatre de `serveur/pki/`, les six de `agent/secrets/` et
   `agent/config.json`. Vérifie-le (`tar tzf`) plutôt que de supposer — c'est une sauvegarde qui ne sert
   qu'un seul jour, celui où tout va mal.

   Ensuite seulement :

   ```sh
   cd serveur && npm run hote:secrets -- --domaine api.ton-domaine.fr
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
14. Vérifier à l'arrivée : `PRAGMA integrity_check`. Il n'y a **qu'une seule base**, `/data/serveur.db`
    (relevé du 20/12/2026 : 972 Ko, plus un journal d'écriture `serveur.db-wal` de 2,3 Mo).

    **Le journal d'écriture est le piège de cette étape.** En mode WAL, les écritures récentes vivent dans
    `serveur.db-wal` et pas encore dans `serveur.db` : copier la base seule perdrait ce qu'il contient.
    Soit on arrête proprement le serveur avant — la fermeture reverse le journal dans la base — soit on
    prend un instantané cohérent sans rien arrêter avec `VACUUM INTO`. La seconde méthode est préférable :
    elle ne coupe pas la boutique et donne un fichier unique, sans journal à transporter.

    Comparer ensuite le nombre de commandes par statut avec le relevé fait avant la copie.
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
sauvegardés à l'étape 7). D'où l'intérêt de ne rien détruire avant une semaine de marche normale.

Le point irréversible n'est pas le DNS, c'est **la première commande payée sur le VPS** : à partir de là,
revenir en arrière veut dire rapporter cette commande dans l'ancienne base.
