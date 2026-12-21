#!/usr/bin/env bash
# Sur le VPS : installe Docker, la mémoire d'échange et démarre le serveur AVEC UNE BASE VIDE.
#   bash serveur/scripts/installer-vps.sh https://api.ton-domaine.fr
# L'adresse en argument est celle par laquelle TU vas essayer le serveur, pas encore l'adresse publique
# de la boutique — voir MIGRATION-OVH.md §3.4, c'est le piège qui fait croire que tout marche.
# À lancer avec ton utilisateur normal (pas avec sudo) : le script demande sudo quand il en a besoin.
# Relancer le script plus tard (mise à jour du code) ne casse rien : chaque étape se saute si c'est déjà fait.
#
# Ce script NE FAIT PAS, volontairement : la migration des données, la bascule du DNS, le webhook Stripe,
# ni l'ouverture du pare-feu. Ce sont les étapes où une commande payée peut se perdre ou où l'on peut se
# fermer la porte au nez : elles restent à la main, dans l'ordre donné par MIGRATION-OVH.md.
set -euo pipefail

SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
PROJET="$(cd "$SCRIPTS/../.." && pwd)"
DONNEES_HOTE="${DONNEES_HOTE:-/srv/printer/data}"

URL_SITE="${1:-}"
if [ -z "$URL_SITE" ]; then
  echo "Il faut l'adresse par laquelle tu vas essayer ce serveur, en argument :"
  echo "  bash serveur/scripts/installer-vps.sh https://api.ton-domaine.fr"
  echo
  echo "Pas l'adresse publique de la boutique tant que le DNS n'a pas basculé : le serveur renvoie en 301"
  echo "vers cette adresse-là toute page dont l'en-tête Host ne correspond pas, et tu te retrouverais à"
  echo "vérifier l'ANCIEN serveur en croyant regarder celui-ci (MIGRATION-OVH.md §3.4)."
  exit 1
fi
case "$URL_SITE" in
  https://*) ;;
  *) echo "L'adresse doit commencer par https:// (reçu : $URL_SITE)"; exit 1 ;;
esac

if [ "$(id -un)" = root ]; then
  echo "Lance ce script avec ton utilisateur normal, sans sudo."
  echo "Le serveur tourne déjà sans les droits root dans le conteneur ; inutile d'en ajouter dehors."
  exit 1
fi
command -v apt-get >/dev/null || { echo "Ce script attend une machine Debian ou Ubuntu (apt-get absent)."; exit 1; }
command -v sudo >/dev/null || { echo "sudo est absent : installe-le, ou lance les commandes à la main."; exit 1; }

# Les secrets viennent de ton PC (npm run hote:secrets), jamais de cette machine : la clé de l'autorité
# n'a rien à faire ici. Sans ce fichier, le conteneur démarrerait sans PKI ni Stripe.
[ -f "$PROJET/serveur/.env.hote" ] || {
  echo "manquant : $PROJET/serveur/.env.hote"
  echo
  echo "Produis-le SUR TON PC, pas ici :"
  echo "    cd serveur && npm run hote:secrets -- --domaine <le nom de l'agent>"
  echo "complète-le à la main (clés Stripe, courriel, code de remise en main propre), puis copie-le ici."
  exit 1
}
chmod 600 "$PROJET/serveur/.env.hote"

echo "1/5 Docker, depuis le dépôt officiel (celui de Debian n'a pas le greffon « compose »)"
if command -v docker >/dev/null && docker compose version >/dev/null 2>&1; then
  echo "     déjà installé, rien à faire"
else
  sudo apt-get update -qq
  sudo apt-get install -y -qq ca-certificates curl
  sudo install -m 0755 -d /etc/apt/keyrings
  # clé et liste de paquets traitées séparément : si une exécution précédente s'est arrêtée entre les deux,
  # ne vérifier que la clé laisserait la liste manquante et « apt-get install docker-ce » échouerait.
  . /etc/os-release
  if [ ! -f /etc/apt/keyrings/docker.asc ]; then
    sudo curl -fsSL "https://download.docker.com/linux/${ID}/gpg" -o /etc/apt/keyrings/docker.asc
    sudo chmod a+r /etc/apt/keyrings/docker.asc
  fi
  if [ ! -f /etc/apt/sources.list.d/docker.list ]; then
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/${ID} ${VERSION_CODENAME} stable" \
      | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  fi
  sudo apt-get update -qq
  sudo apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  sudo usermod -aG docker "$(id -un)"   # prise en compte à la prochaine ouverture de session
fi

echo "2/5 2 Go de mémoire d'échange (sans elle, Orca se fait tuer sur une grosse pièce)"
# /proc/swaps plutot que « swapon --show » : swapon vit dans /sbin, absent du PATH d'un utilisateur
# non-root. Le premier essai reel a cru qu'il n'y avait pas de swap et a tente d'en creer un par-dessus
# celui qui tournait deja (fallocate a heureusement refuse : « Text file busy »).
if grep -q '^/swapfile ' /proc/swaps 2>/dev/null; then
  echo "     /swapfile déjà actif, rien à faire"
else
  sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  sudo chmod 600 /swapfile
  sudo mkswap -q /swapfile
  sudo swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "3/5 dossier des données ($DONNEES_HOTE)"
sudo mkdir -p "$DONNEES_HOTE"
# Le point d'entrée du conteneur donne /data à l'utilisateur « node » lui-même ; ici on s'assure seulement
# que le dossier existe et n'est pas lisible par tout le monde (il contiendra la base et les STL des clients).
sudo chmod 750 "$DONNEES_HOTE"

echo "4/5 construction de l'image (OrcaSlicer compris : c'est long la première fois)"
cd "$PROJET"
# URL_SITE est lue par compose à l'interpolation ; compose.yaml l'exige, sans valeur par défaut, exprès.
touch .env && chmod 600 .env
if grep -q '^URL_SITE=' .env; then
  sed -i "s|^URL_SITE=.*|URL_SITE=$URL_SITE|" .env
else
  echo "URL_SITE=$URL_SITE" >> .env
fi
grep -q '^DONNEES_HOTE=' .env || echo "DONNEES_HOTE=$DONNEES_HOTE" >> .env
sudo docker compose build

echo "5/5 démarrage et vérification"
sudo docker compose up -d
for _ in $(seq 1 30); do
  etat="$(sudo docker inspect -f '{{.State.Health.Status}}' printer-serveur 2>/dev/null || echo absent)"
  [ "$etat" = healthy ] && break
  [ "$etat" = unhealthy ] && break
  sleep 2
done
echo "     état du conteneur : ${etat:-inconnu}"
if [ "${etat:-}" != healthy ]; then
  echo
  echo "Le serveur ne répond pas encore sur /sante. Les traces :"
  echo "    sudo docker compose logs --tail=60"
  exit 1
fi

cat <<FIN

Le serveur tourne, avec une base VIDE, et ne répond que sur 127.0.0.1:3000 — c'est voulu, Caddy doit
passer devant pour le HTTPS. Le 8443 de l'agent, lui, est public.

Il reste, dans cet ordre (MIGRATION-OVH.md) :
  - Caddy sur $URL_SITE, et le pare-feu : ouvrir 443 et 8443
  - découper la pièce du devis 32 : c'est le test qui décide si ce VPS suffit (§1)
  - seulement ensuite, la migration des données serveur arrêté (§4.3), puis la bascule (§4.4)

Et tant que Fly répond encore, c'est lui qui sert l'adresse publique. Pour savoir qui t'a répondu, lis
l'en-tête « server: » plutôt que la page elle-même.
FIN
