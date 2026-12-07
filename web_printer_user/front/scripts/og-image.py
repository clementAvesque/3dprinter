# Image d'aperçu des liens partagés (og:image), 1200 x 630.
#
# Elle est générée plutôt que dessinée à la main pour qu'un changement de texte ou de couleur reste une
# modification de code, relisible dans l'historique. Les couleurs sont celles du thème sombre du site
# (src/style.css) : un aperçu sombre se tient aussi bien sur fond clair que sur fond sombre.
#
#   python scripts/og-image.py        (depuis web_printer_user/front, écrit public/og.png)
#
# À relancer si le titre, le prix ou le thème changent.

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FOND, TEXTE, DISCRET, ACCENT, PLATEAU = '#0f1115', '#e8eaee', '#9aa1ad', '#3b82f6', '#2a2f3a'
L, H = 1200, 630
SORTIE = Path(__file__).resolve().parent.parent / 'public' / 'og.png'

GRAS = 'C:/Windows/Fonts/ArialNova-Bold.ttf'
NORMAL = 'C:/Windows/Fonts/ArialNova.ttf'
police = lambda chemin, taille: ImageFont.truetype(chemin, taille)

img = Image.new('RGB', (L, H), FOND)
d = ImageDraw.Draw(img)

# filet d'accent en haut : repère de marque, visible même en vignette
d.rectangle([0, 0, L, 6], fill=ACCENT)

# ------------------------------------------------------------------ colonne de gauche : le texte
x = 72
d.text((x, 92), 'PRINTABLE 3D', font=police(GRAS, 26), fill=ACCENT)
d.text((x, 150), 'Impression 3D', font=police(GRAS, 76), fill=TEXTE)
d.text((x, 232), 'à la demande', font=police(GRAS, 76), fill=TEXTE)
d.text((x, 344), 'Dépose tes fichiers STL, vois le prix en', font=police(NORMAL, 32), fill=DISCRET)
d.text((x, 386), 'quelques secondes, reçois tes pièces.', font=police(NORMAL, 32), fill=DISCRET)

# bandeau de chiffres : ce que le lecteur veut savoir avant de cliquer
faits = ['0,20 € / g', 'PLA', 'ISO 2768-m', '250 × 250 × 260 mm']
fp = police(GRAS, 27)
cx = x
for i, f in enumerate(faits):
    if i:
        d.text((cx, 490), '·', font=fp, fill=PLATEAU)
        cx += d.textlength('·  ', font=fp)
    d.text((cx, 490), f, font=fp, fill=TEXTE if i == 0 else DISCRET)
    cx += d.textlength(f + '  ', font=fp)

# ------------------------------------------------------------------ colonne de droite : la pièce
# Même motif que l'illustration de /impression-3d : des couches empilées sous la buse. Les couches
# rétrécissent vers le haut et s'éclaircissent vers le bas, comme un dégradé du fil qui sort.
cxp, base = 948, 470
d.ellipse([cxp - 190, base - 8, cxp + 190, base + 30], fill=PLATEAU)
d.rounded_rectangle([cxp - 176, base - 16, cxp + 176, base + 4], radius=8, fill=PLATEAU)

couches = [(176, 0.42), (164, 0.50), (150, 0.58), (132, 0.66), (110, 0.74), (84, 0.84), (54, 0.95)]
ra, ga, ba = (59, 130, 246)
for i, (demi, opacite) in enumerate(couches):
    y = base - 34 - i * 24
    melange = (int(ra * opacite + 15 * (1 - opacite)),
               int(ga * opacite + 17 * (1 - opacite)),
               int(ba * opacite + 21 * (1 - opacite)))
    d.rounded_rectangle([cxp - demi, y, cxp + demi, y + 20], radius=6, fill=melange)

# buse, au-dessus de la pile
haut = base - 34 - len(couches) * 24
d.rounded_rectangle([cxp - 34, haut - 86, cxp + 34, haut - 50], radius=8, fill='#3a404b')
d.polygon([(cxp - 26, haut - 50), (cxp + 26, haut - 50), (cxp, haut - 14)], fill='#3a404b')
d.rounded_rectangle([cxp - 3, haut - 14, cxp + 3, haut - 2], radius=3, fill=ACCENT)

SORTIE.parent.mkdir(parents=True, exist_ok=True)
img.save(SORTIE, 'PNG', optimize=True)
print(f'{SORTIE} — {SORTIE.stat().st_size} octets, {L}x{H}')
