# IndexNow : prévenir les moteurs qu'une page a changé, au lieu d'attendre leur prochain passage.
#
#   python scripts/indexnow.py            (depuis web_printer_user/front) — après un déploiement
#   python scripts/indexnow.py --liste    affiche ce qui serait envoyé, sans rien envoyer
#
# Un seul envoi sert Bing, Yandex, Seznam et Naver : ils partagent le protocole. Ça ne vaut que pour
# Bing une fois le site connu de lui — IndexNow accélère les mises à jour, il ne remplace pas la
# vérification dans Bing Webmaster Tools.
#
# La clé n'est pas un secret : le protocole demande justement qu'elle soit lisible à la racine du
# site, c'est ce qui prouve que l'envoi vient bien du propriétaire du domaine. Elle vit donc dans le
# dépôt, et public/<clé>.txt part avec le site.
#
# À relancer après chaque déploiement qui change le contenu d'une page. L'envoi est volontairement
# manuel : prévenir un moteur d'une page qui n'est pas encore en ligne le ferait venir pour rien.

import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

CLE = '4bfb48929d954225dbc291ce8fd395ef'
HOTE = 'printable-3d.fr'
POINT_DE_CHUTE = 'https://api.indexnow.org/indexnow'

ICI = Path(__file__).resolve().parent
FICHIER_CLE = ICI.parent / 'public' / f'{CLE}.txt'
# Le plan du site n'est pas un fichier : le serveur le compose à la demande, projets de la galerie
# compris (serveur/src/boutique.js). On lit donc celui qui est en ligne — c'est de toute façon la
# seule liste qui dise ce qu'un moteur peut réellement aller voir.
PLAN = f'https://{HOTE}/sitemap.xml'


def ecrire_la_cle():
    """Le fichier que les moteurs iront lire pour vérifier que l'envoi vient bien d'ici."""
    if FICHIER_CLE.exists() and FICHIER_CLE.read_text(encoding='utf-8').strip() == CLE:
        return
    FICHIER_CLE.write_text(CLE, encoding='utf-8')
    print(f'écrit  public/{FICHIER_CLE.name}')


def adresses():
    """Les pages à annoncer : celles du plan du site en ligne."""
    with urllib.request.urlopen(PLAN, timeout=20) as r:
        xml = r.read().decode('utf-8')
    liste = re.findall(r'<loc>([^<]+)</loc>', xml)
    print(f'{len(liste)} adresses, d\'après {PLAN}')
    return liste


def envoyer(liste):
    corps = json.dumps({'host': HOTE, 'key': CLE,
                        'keyLocation': f'https://{HOTE}/{CLE}.txt',
                        'urlList': liste}).encode('utf-8')
    requete = urllib.request.Request(POINT_DE_CHUTE, data=corps, method='POST',
                                     headers={'Content-Type': 'application/json; charset=utf-8'})
    try:
        with urllib.request.urlopen(requete, timeout=30) as r:
            print(f'IndexNow a répondu {r.status} {r.reason}')
    except urllib.error.HTTPError as e:
        # 400 clé mal formée · 403 clé introuvable à la racine · 422 adresse hors du domaine
        # · 429 trop d'envois. Le corps de la réponse dit laquelle.
        print(f'IndexNow a refusé : {e.code} {e.reason}\n{e.read().decode("utf-8", "remplace")[:400]}')
        return 1
    return 0


def principal():
    ecrire_la_cle()
    liste = adresses()
    if not liste:
        print('aucune adresse : rien à envoyer'); return 1
    if '--liste' in sys.argv:
        print('\n'.join(liste)); print('\n(--liste : rien n\'a été envoyé)'); return 0
    # La clé doit déjà être en ligne, sinon le moteur refuse l'envoi.
    try:
        with urllib.request.urlopen(f'https://{HOTE}/{CLE}.txt', timeout=20) as r:
            if r.read().decode('utf-8').strip() != CLE:
                print(f'la clé en ligne ne correspond pas : déploie d\'abord'); return 1
    except urllib.error.URLError as e:
        print(f'la clé n\'est pas encore en ligne ({e}) : déploie d\'abord'); return 1
    print(f'clé vérifiée sur https://{HOTE}/{CLE}.txt')
    return envoyer(liste)


if __name__ == '__main__':
    raise SystemExit(principal())
