#!/usr/bin/env bash
# Sur le VPS : copie nocturne de la base (comptes, commandes, factures, journal d'audit).
#   sudo bash serveur/scripts/sauvegarde-base.sh              fait une copie maintenant
#   sudo bash serveur/scripts/sauvegarde-base.sh --installer  programme la copie chaque nuit (systemd)
#
# VACUUM INTO et pas « cp » : la base est en mode WAL, ses dernières écritures vivent dans un fichier à
# côté, et une simple copie les perdrait. La copie est relue avant d'être gardée ; si elle est mauvaise,
# le script échoue et les anciennes restent en place.
#
# CE QUE ÇA NE COUVRE PAS : les copies sont sur le même disque que l'original. Elles protègent d'une
# erreur, d'un bogue ou d'une base abîmée, pas de la perte du VPS. Les fichiers (STL, gcode, photos) ne
# sont pas copiés non plus.
#
# Restaurer (le serveur doit être arrêté, et l'ancien journal WAL retiré) :
#   cd /srv/printer/src && sudo docker compose stop serveur
#   sudo mkdir /srv/printer/base-ecartee && sudo mv /srv/printer/data/serveur.db* /srv/printer/base-ecartee/
#   sudo cp /srv/printer/sauvegardes/serveur-AAAA-MM-JJ.db /srv/printer/data/serveur.db
#   sudo docker compose start serveur     (il redonne lui-même les droits sur /data)
set -euo pipefail
umask 077

PROJET="$(cd "$(dirname "$0")/../.." && pwd)"
DONNEES_HOTE="${DONNEES_HOTE:-/srv/printer/data}"
DEST="${SAUVEGARDES:-/srv/printer/sauvegardes}"
GARDER=14   # jours

[ "$(id -u)" = 0 ] || { echo "À lancer avec sudo."; exit 1; }

if [ "${1:-}" = --installer ]; then
  cat > /etc/systemd/system/sauvegarde-base.service <<EOF
[Unit]
Description=Copie de la base du serveur d'impression
After=docker.service

[Service]
Type=oneshot
ExecStart=/bin/bash $PROJET/serveur/scripts/sauvegarde-base.sh
EOF
  cat > /etc/systemd/system/sauvegarde-base.timer <<EOF
[Unit]
Description=Copie de la base chaque nuit

[Timer]
OnCalendar=*-*-* 03:30:00 Europe/Paris
Persistent=true

[Install]
WantedBy=timers.target
EOF
  systemctl daemon-reload
  systemctl enable --now sauvegarde-base.timer
  systemctl list-timers sauvegarde-base.timer --no-pager
  exit 0
fi

mkdir -p "$DEST"
chmod 700 "$DEST"
TMP=".sauvegarde-en-cours.db"
trap 'rm -f "$DONNEES_HOTE/$TMP"' EXIT
rm -f "$DONNEES_HOTE/$TMP"

cd "$PROJET"
docker compose exec -T -u node serveur node --disable-warning=ExperimentalWarning -e "
const { DatabaseSync } = require('node:sqlite');
const base = new DatabaseSync('/data/serveur.db', { readOnly: true });
base.exec(\"VACUUM INTO '/data/$TMP'\");
const copie = new DatabaseSync('/data/$TMP', { readOnly: true });
const etat = copie.prepare('PRAGMA integrity_check').get().integrity_check;
if (etat !== 'ok') { console.error('copie abîmée :', etat); process.exit(1); }
" </dev/null

SORTIE="$DEST/serveur-$(TZ=Europe/Paris date +%F).db"
install -m 600 -o root -g root "$DONNEES_HOTE/$TMP" "$SORTIE.partiel"
mv "$SORTIE.partiel" "$SORTIE"
# seulement les copies datées de ce script, et seulement une fois la nouvelle en place
find "$DEST" -maxdepth 1 -type f -name 'serveur-????-??-??.db' -mtime +"$GARDER" -delete
echo "copie vérifiée : $SORTIE ($(du -h "$SORTIE" | cut -f1)), $(find "$DEST" -maxdepth 1 -name 'serveur-????-??-??.db' | wc -l) gardée(s)"
