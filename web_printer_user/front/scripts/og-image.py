# Image d'aperçu des liens partagés (og:image), 1200 x 630.
#
# Elle est générée plutôt que dessinée à la main pour qu'un changement de texte ou de couleur reste une
# modification de code, relisible dans l'historique. Les couleurs sont celles du thème sombre du site
# (src/style.css) : un aperçu sombre se tient aussi bien sur fond clair que sur fond sombre.
#
#   python scripts/og-image.py        (depuis web_printer_user/front, écrit public/og.png)
#
# À relancer si le titre, le prix ou le thème changent.
#
# Direction artistique « fiche technique d'atelier » : coins droits, filets fins, quadrillage de
# plateau, un seul accent orange. Pas d'arrondi, pas de dégradé — l'aperçu doit ressembler au site.
# Les polices du site (Archivo, JetBrains Mono) sont des woff2, que Pillow ne sait pas lire : l'aperçu
# se contente des polices du système, le dessin fait le reste.

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FOND, ENCRE, DISCRET, ACCENT = '#0E0F12', '#E8E9E3', '#8B8E97', '#FF5A1F'
FILET, QUADRILLAGE = '#2B2D33', '#1F2127'
L, H = 1200, 630
SORTIE = Path(__file__).resolve().parent.parent / 'public' / 'og.png'

GRAS = 'C:/Windows/Fonts/ArialNova-Bold.ttf'
NORMAL = 'C:/Windows/Fonts/ArialNova.ttf'
MONO = 'C:/Windows/Fonts/consola.ttf'
police = lambda chemin, taille: ImageFont.truetype(chemin, taille)

img = Image.new('RGB', (L, H), FOND)
d = ImageDraw.Draw(img)

# ------------------------------------------------------------------ colonne de droite : le plateau
# Panneau quadrillé, comme les illustrations du site. Le filet qui le sépare du texte tient lieu de
# marge : la mise en page est asymétrique, jamais centrée.
PX = 700
d.rectangle([PX, 0, L, H], fill='#14161A')
for x in range(PX, L, 24):
    d.line([(x, 0), (x, H)], fill=QUADRILLAGE)
for y in range(0, H, 24):
    d.line([(PX, y), (L, y)], fill=QUADRILLAGE)
d.line([(PX, 0), (PX, H)], fill=FILET)

# la pièce, couche après couche, sur son plateau
cxp, base = 950, 486
d.rectangle([cxp - 200, base, cxp + 200, base + 4], fill=ENCRE)
# demi-largeurs de bas en haut : socle, épaulement, tige, puis la tête arrondie
couches = [150, 150, 124, 84, 18, 18, 18, 18, 18, 36, 58, 72, 78, 78, 72, 58, 36]
for i, demi in enumerate(couches):
    y = base - 4 - (i + 1) * 14
    d.rectangle([cxp - demi, y, cxp + demi, y + 12], fill=ENCRE)

# la buse : bloc de chauffe en encre, pointe en accent — le dessin du logo
haut = base - 4 - len(couches) * 15 - 46
d.rectangle([cxp - 42, haut, cxp + 42, haut + 30], fill=ENCRE)
d.polygon([(cxp - 15, haut + 30), (cxp + 15, haut + 30), (cxp + 9, haut + 48), (cxp - 9, haut + 48)], fill=ACCENT)

d.text((PX + 28, 28), 'PLATEAU 250 x 250 x 260 mm', font=police(MONO, 19), fill=DISCRET)
d.text((PX + 28, H - 48), 'COUCHE 0,2 mm  ·  BUSE 0,4 mm', font=police(MONO, 19), fill=DISCRET)

# ------------------------------------------------------------------ colonne de gauche : le texte
x = 64
# le mot-symbole, avec la marque de l'imprimante vue de face
d.rectangle([x, 56, x + 34, 90], fill=ENCRE)
d.rectangle([x + 6, 62, x + 28, 84], fill=FOND)
d.rectangle([x + 11, 65, x + 23, 72], fill=ACCENT)
d.rectangle([x + 13, 77, x + 21, 81], fill=ENCRE)
d.text((x + 48, 62), 'PRINTABLE 3D', font=police(GRAS, 25), fill=ENCRE)

d.text((x, 150), 'Impression 3D', font=police(GRAS, 78), fill=ENCRE)
d.text((x, 234), 'à la demande', font=police(GRAS, 78), fill=ENCRE)
d.text((x, 352), 'Dépose tes fichiers STL, place-les sur', font=police(NORMAL, 30), fill=DISCRET)
d.text((x, 392), 'le plateau, reçois tes pièces.', font=police(NORMAL, 30), fill=DISCRET)

# bandeau de chiffres : ce que le lecteur veut savoir avant de cliquer, sous un filet d'encre
d.line([(x, 466), (PX - 64, 466)], fill=FILET)
faits = [('0,20 €', '/ g de PLA'), ('± 0,2 mm', 'ISO 2768-m'), ('1 semaine', 'expédition visée')]
cx = x
for valeur, legende in faits:
    d.text((cx, 490), valeur, font=police(GRAS, 30), fill=ACCENT if cx == x else ENCRE)
    d.text((cx, 530), legende, font=police(MONO, 17), fill=DISCRET)
    cx += max(d.textlength(valeur, font=police(GRAS, 30)),
              d.textlength(legende, font=police(MONO, 17))) + 44

SORTIE.parent.mkdir(parents=True, exist_ok=True)
img.save(SORTIE, 'PNG', optimize=True)
print(f'{SORTIE} — {SORTIE.stat().st_size} octets, {L}x{H}')
