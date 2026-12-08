"""Branche Stripe sur le serveur en ligne : webhook chez Stripe + secrets sur Fly.

    python serveur/scripts/stripe_configurer.py

Le script demande une clé Stripe (Developers > API keys), soit standard (« sk_test_ », « sk_live_ »),
soit restreinte (« rk_test_ », « rk_live_ ») — Stripe recommande maintenant les restreintes. Colle-la,
rien ne s'affiche à l'écran, c'est normal. Il :
  1. vérifie la clé auprès de Stripe ;
  2. crée chez Stripe le webhook https://<app>.fly.dev/api/stripe/webhook (paiement reçu, page expirée)
     et récupère son secret de signature (« whsec_... ») ;
  3. envoie la clé et le secret à Fly (STRIPE_CLE_SECRETE, STRIPE_SECRET_WEBHOOK) : le serveur redémarre.

Relancer le script remplace le webhook (Stripe ne redonne jamais le secret d'un webhook existant).
Aucune dépendance : seulement la bibliothèque standard de Python.
"""

import getpass
import json
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

PROJET = Path(__file__).resolve().parent.parent.parent
API = "https://api.stripe.com/v1"
EVENEMENTS = ["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.expired"]

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


def arreter(message):
    print(f"\n[ERREUR] {message}\n")
    input("Appuie sur Entrée pour fermer...")
    sys.exit(1)


def oui(question):
    return input(f"{question} [O/n] ").strip().lower() in ("", "o", "oui", "y", "yes")


# permission : le droit à cocher sur une clé restreinte quand Stripe répond « interdit » (403).
# tolerer_403 : rend None au lieu de s'arrêter, pour un appel dont on peut se passer.
def stripe(cle, methode, chemin, champs=None, permission=None, tolerer_403=False):
    donnees = urllib.parse.urlencode(champs or [], doseq=True).encode() if champs is not None else None
    requete = urllib.request.Request(API + chemin, method=methode, data=donnees,
                                     headers={"Authorization": f"Bearer {cle}"})
    try:
        with urllib.request.urlopen(requete, timeout=20) as rep:
            return json.loads(rep.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            raison = json.loads(e.read().decode()).get("error", {}).get("message", "")
        except Exception:
            raison = ""
        if e.code == 401:
            arreter(f"Stripe refuse la clé ({raison or 'HTTP 401'}). Copie-la en entier.")
        if e.code == 403:
            if tolerer_403:
                return None
            arreter(f"Cette clé n'a pas le droit de faire « {methode} {chemin} ».\n"
                    + (f"        Sur une clé restreinte : coche « {permission} » "
                       "(Developers > API keys > la clé > Edit key).\n" if permission else "")
                    + f"        Stripe dit : {raison}")
        arreter(f"Stripe a refusé {methode} {chemin} (HTTP {e.code}) : {raison}")
    except urllib.error.URLError as e:
        arreter(f"Stripe injoignable (connexion Internet ?) : {e.reason}")


def nom_app_fly():
    toml = (PROJET / "fly.toml").read_text(encoding="utf-8")
    m = re.search(r'^app\s*=\s*"([^"]+)"', toml, re.M)
    if not m:
        arreter("Nom de l'app introuvable dans fly.toml (ligne app = \"...\").")
    return m.group(1)


def main():
    print("=== Paiement Stripe du site ===\n")
    cle = getpass.getpass("Colle ta clé Stripe (rien ne s'affiche, c'est normal) puis Entrée : ").strip()
    if cle.startswith(("sk_live_", "rk_live_")):
        print("\n/!\\ Clé RÉELLE : les clients paieront vraiment. Les CGV et mentions légales doivent être en place.")
        if input("Tape REEL pour continuer : ").strip() != "REEL":
            arreter("Annulé. Utilise d'abord la clé de test (sk_test_...).")
    elif cle.startswith("sk_org"):
        arreter("C'est une clé d'ORGANISATION (sk_org...), faite pour piloter plusieurs comptes Stripe à la "
                "fois ; Stripe déconseille de s'en servir quand on n'en a qu'un, et elle réclame un en-tête "
                "Stripe-Context que ce serveur n'envoie pas.\n"
                "        La bonne clé est celle du compte : dashboard.stripe.com/apikeys, le compte "
                "sélectionné (pas la vue « organisation »), l'interrupteur « mode test » éteint : une clé "
                "standard (sk_live_) ou une clé restreinte (rk_live_), les deux conviennent.")
    elif not cle.startswith(("sk_test_", "rk_test_")):
        arreter("Une clé Stripe commence par « sk_ » (standard) ou « rk_ » (restreinte), suivi de "
                "« test_ » ou « live_ ». Les clés « pk_ » sont publiques et ne conviennent pas.")

    # Clé restreinte : Stripe les recommande (si elle fuite, elle ne donne que ces droits-là). Encore
    # faut-il qu'elle porte ceux dont le site a besoin — trois, pas un de plus.
    if cle.startswith("rk_"):
        print("\nClé restreinte. Elle doit autoriser EN ÉCRITURE, au minimum :")
        print("  - Checkout Sessions  : ouvrir la page de paiement, et la fermer si le client recommence")
        print("  - Refunds            : les remboursements automatiques promis par les CGV")
        print("  - Webhook Endpoints  : seulement pour ce script, qui déclare l'adresse du webhook")
        print("  (Developers > API keys > la clé > Edit key. Le reste peut rester sur « None ».)")

    reel = cle.startswith(("sk_live_", "rk_live_"))
    print("\nVérification de la clé...")
    compte = stripe(cle, "GET", "/account", tolerer_403=True)
    if compte is None:
        print(f"[OK] Clé acceptée par Stripe ({'RÉEL' if reel else 'TEST'}). Elle ne peut pas lire la fiche"
              " du compte, et c'est très bien : le site n'en a pas besoin.")
    else:
        print(f"[OK] Compte Stripe : {compte.get('settings', {}).get('dashboard', {}).get('display_name') or compte.get('id')}"
              f" ({'RÉEL' if reel else 'TEST'})")

    app = nom_app_fly()
    url = f"https://{app}.fly.dev/api/stripe/webhook"
    webhooks = "Webhook Endpoints (écriture)"
    existants = [w for w in stripe(cle, "GET", "/webhook_endpoints?limit=100", permission=webhooks).get("data", [])
                 if w.get("url") == url]
    if existants:
        print(f"\nUn webhook existe déjà pour {url} : il va être remplacé (Stripe ne redonne pas son secret).")
        if not oui("Continuer ?"):
            arreter("Annulé.")
        for w in existants:
            stripe(cle, "DELETE", f"/webhook_endpoints/{w['id']}", permission=webhooks)
    webhook = stripe(cle, "POST", "/webhook_endpoints", [("url", url), ("description", "Site d'impression 3D (serveur Fly)")]
                     + [("enabled_events[]", e) for e in EVENEMENTS], permission=webhooks)
    secret = webhook.get("secret", "")
    if not secret.startswith("whsec_"):
        arreter("Stripe n'a pas renvoyé de secret de webhook.")
    print(f"[OK] Webhook créé : {url}")

    secrets = [f"STRIPE_CLE_SECRETE={cle}", f"STRIPE_SECRET_WEBHOOK={secret}"]
    fly = shutil.which("fly") or shutil.which("flyctl")
    if fly and oui(f"\nEnvoyer la clé et le secret à Fly ({app}) maintenant ? (le serveur redémarre, coupure de quelques secondes)"):
        r = subprocess.run([fly, "secrets", "set", *secrets, "-a", app])
        if r.returncode != 0:
            arreter("fly secrets set a échoué (connecté à Fly ? essaie : fly auth login).")
        print(f"\n[OK] Paiement branché. Vérifie avec :  fly logs -a {app}")
        print("Essai : commande un devis sur le site, puis paie — avec une vraie carte, pour de vrai : la"
              " carte de test 4242 est refusée en mode production. Rembourse-toi ensuite depuis l'admin, pour"
              " vérifier ce chemin-là aussi (les frais Stripe de cet essai, eux, ne reviennent pas)." if reel
              else "Essai : commande un devis sur le site et paie avec la carte 4242 4242 4242 4242, date future, CVC 123.")
    else:
        print("\nCommande à lancer toi-même (elle contient tes secrets : ne la colle nulle part ailleurs) :")
        print(f"  fly secrets set {' '.join(secrets)} -a {app}")

    input("\nTerminé. Appuie sur Entrée pour fermer...")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nAnnulé.")
