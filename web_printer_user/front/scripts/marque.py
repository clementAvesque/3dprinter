# Le logo décliné : icônes du site, et images prêtes à poster sur un réseau.
#
#   python scripts/marque.py        (depuis web_printer_user/front)
#
# Un seul dessin, celui de src/components/Logo.vue : une imprimante vue de face sur une grille de
# 32 × 32. Tout le reste en découle, pour que rien ne diverge entre le site, l'onglet du navigateur et
# le profil d'un réseau social. À relancer si le logo ou les couleurs changent.
#
# Ce que le script écrit :
#   public/favicon.ico            16, 32 et 48 px — l'icône que Google affiche à côté du résultat
#   public/icone-180.png          écran d'accueil iOS (apple-touch-icon)
#   public/icone-192.png          Android, onglet épinglé
#   public/icone-512.png          écran de démarrage Android, manifeste
#   public/site.webmanifest       nom, couleurs et icônes de l'application
#   ../../marque/*.png            avatar et publication pour un réseau social (hors du site)

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FOND_CLAIR, ENCRE_CLAIR = '#ECEDE8', '#15161A'
FOND_SOMBRE, ENCRE_SOMBRE = '#0E0F12', '#E8E9E3'
ACCENT = '#FF5A1F'

ICI = Path(__file__).resolve().parent
PUBLIC = ICI.parent / 'public'
MARQUE = ICI.parent.parent.parent / 'marque'      # racine du dépôt, hors du site

SS = 8            # suréchantillonnage : on dessine en grand, on réduit, les bords restent nets


def dessiner(cote, encre, fond=None, marge=0.0, simplifie=False):
    """Rend le logo dans un carré de `cote` pixels. `marge` est la part de vide autour, de 0 à 0,4."""
    g = cote * SS                                  # grille de travail
    img = Image.new('RGBA', (g, g), fond or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    bord = g * marge
    u = (g - 2 * bord) / 32.0                      # une unité du dessin, en pixels
    r = lambda x0, y0, x1, y1, c: d.rectangle(
        [bord + x0 * u, bord + y0 * u, bord + x1 * u - 1, bord + y1 * u - 1], fill=c)

    # cadre : montants, traverse haute, plateau — barres de 3 unités
    r(2, 2, 30, 5, encre)
    r(2, 27, 30, 30, encre)
    r(2, 2, 5, 30, encre)
    r(27, 2, 30, 30, encre)
    # tête d'impression et buse, en accent
    r(11, 8, 21, 14, ACCENT)
    d.polygon([(bord + 13 * u, bord + 14 * u), (bord + 19 * u, bord + 14 * u),
               (bord + 17 * u, bord + 18 * u), (bord + 15 * u, bord + 18 * u)], fill=ACCENT)
    # pièce en cours, posée sur le plateau. En dessous de 32 px ces trois barres se brouillent :
    # l'icône garde le cadre et la buse, qui suffisent à la reconnaître.
    if not simplifie:
        r(13, 19, 19, 21.5, encre)
        r(11, 21.5, 21, 24, encre)
        r(8, 24, 24, 26, encre)

    return img.resize((cote, cote), Image.LANCZOS)


def ecrire(img, chemin):
    chemin.parent.mkdir(parents=True, exist_ok=True)
    img.save(chemin)
    print(f'{chemin.relative_to(ICI.parent.parent.parent)} — {chemin.stat().st_size} octets')


# ------------------------------------------------------------------ icônes du site
# L'icône de l'onglet se lit sur un fond clair comme sur un fond sombre : elle porte le sien.
ecrire(dessiner(48, ENCRE_CLAIR, FOND_CLAIR).convert('RGB'), PUBLIC / 'favicon.png')
Image.open(PUBLIC / 'favicon.png').save(
    PUBLIC / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
print(f"public/favicon.ico — {(PUBLIC / 'favicon.ico').stat().st_size} octets")
(PUBLIC / 'favicon.png').unlink()

# iOS n'arrondit plus les coins lui-même : l'image est posée telle quelle, fond compris.
ecrire(dessiner(180, ENCRE_CLAIR, FOND_CLAIR, marge=0.12).convert('RGB'), PUBLIC / 'icone-180.png')
for taille in (192, 512):
    ecrire(dessiner(taille, ENCRE_CLAIR, FOND_CLAIR, marge=0.10).convert('RGB'),
           PUBLIC / f'icone-{taille}.png')

manifeste = '''{
  "name": "Printable 3D",
  "short_name": "Printable 3D",
  "description": "Impression 3D à la demande : dépose tes fichiers STL, vois le prix, reçois tes pièces.",
  "start_url": "/",
  "display": "browser",
  "lang": "fr",
  "background_color": "#ECEDE8",
  "theme_color": "#ECEDE8",
  "icons": [
    { "src": "/icone-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icone-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/favicon.svg", "sizes": "any", "type": "image/svg+xml" }
  ]
}
'''
(PUBLIC / 'site.webmanifest').write_text(manifeste, encoding='utf-8')
print(f"public/site.webmanifest — {(PUBLIC / 'site.webmanifest').stat().st_size} octets")

# ------------------------------------------------------------------ réseaux sociaux
# Une photo de profil est rognée en rond : la marge garde la marque à l'intérieur du cercle.
ecrire(dessiner(1080, ENCRE_CLAIR, FOND_CLAIR, marge=0.17).convert('RGB'),
       MARQUE / 'profil-clair.png')
ecrire(dessiner(1080, ENCRE_SOMBRE, FOND_SOMBRE, marge=0.17).convert('RGB'),
       MARQUE / 'profil-sombre.png')
ecrire(dessiner(1024, ENCRE_CLAIR, marge=0.06), MARQUE / 'logo-transparent.png')

# Une publication carrée : la marque, le nom, l'adresse. Polices du système — Archivo est un woff2,
# que Pillow ne sait pas lire.
GRAS = 'C:/Windows/Fonts/ArialNova-Bold.ttf'
MONO = 'C:/Windows/Fonts/consola.ttf'
post = Image.new('RGB', (1080, 1080), FOND_SOMBRE)
d = ImageDraw.Draw(post)
for x in range(0, 1080, 48):
    d.line([(x, 0), (x, 1080)], fill='#1F2127')
for y in range(0, 1080, 48):
    d.line([(0, y), (1080, y)], fill='#1F2127')
post.paste(dessiner(360, ENCRE_SOMBRE, marge=0.0), (360, 270), dessiner(360, ENCRE_SOMBRE, marge=0.0))
d.text((540, 700), 'PRINTABLE 3D', font=ImageFont.truetype(GRAS, 72), fill=ENCRE_SOMBRE, anchor='mm')
d.line([(300, 772), (780, 772)], fill='#2B2D33')
d.text((540, 816), 'IMPRESSION 3D A LA DEMANDE', font=ImageFont.truetype(MONO, 28),
       fill='#8B8E97', anchor='mm')
d.text((540, 880), 'printable-3d.fr', font=ImageFont.truetype(GRAS, 40), fill=ACCENT, anchor='mm')
ecrire(post, MARQUE / 'publication.png')
