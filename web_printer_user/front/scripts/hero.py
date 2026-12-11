# Génère src/components/HeroImpression.vue : une pièce imprimée couche par couche, en boucle de 20 s
# (voir la DA, « Animation du hero »).
#
#   python scripts/hero.py        (depuis web_printer_user/front)
#
# Le .vue est entièrement produit par ce script : pour changer l'animation, c'est ici qu'on écrit, et
# on relance. Une retouche à la main du .vue serait perdue à la prochaine génération.
import io, math, sys
from pathlib import Path

SORTIE = sys.argv[1] if len(sys.argv) > 1 else str(
    Path(__file__).resolve().parent.parent / 'src' / 'components' / 'HeroImpression.vue')

N = 26                 # paliers
H = 7.0                # hauteur d'un palier, en unités du dessin
PLATEAU_Y = 286.0      # haut du plateau
CX = 215.0             # axe de la pièce
CYCLE = 20.0           # secondes
FIN = 85.0             # % du cycle où la pièce est finie


def demi_largeur(i):
    """Profil de la pièce : socle, tige, puis tête arrondie. Rend la demi-largeur du palier i."""
    if i <= 2:
        return 78.0                      # socle
    if i == 3:
        return 64.0
    if i <= 5:
        return 40.0                      # épaulement
    if i <= 12:
        return 9.0                       # tige
    # tête arrondie : paliers 13 à 25, disque percé
    r = (N - 13) * H / 2.0               # rayon
    centre = 13 + (N - 13 - 1) / 2.0
    dy = (i - centre) * H
    reste = r * r - dy * dy
    return math.sqrt(reste) if reste > 0 else 1.0


def demi_trou(i):
    """Le trou au milieu de la tête : rien ailleurs."""
    if i <= 13 or i >= N - 1:
        return 0.0
    r = 17.0
    centre = 13 + (N - 13 - 1) / 2.0
    dy = (i - centre) * H
    reste = r * r - dy * dy
    return math.sqrt(reste) if reste > 0 else 0.0


def y_haut(i):
    return PLATEAU_Y - (i + 1) * H


def n(x):
    """Un nombre court, sans zéro inutile."""
    s = f'{x:.1f}'
    return s[:-2] if s.endswith('.0') else s


# ---------------------------------------------------------------- couches
couches = []
for i in range(N):
    g, t = demi_largeur(i), demi_trou(i)
    y = y_haut(i)
    if t > 1:
        d = (f'M{n(CX - g)} {n(y)}h{n(g - t)}v{n(H)}h{n(-(g - t))}z'
             f'M{n(CX + t)} {n(y)}h{n(g - t)}v{n(H)}h{n(-(g - t))}z')
    else:
        d = f'M{n(CX - g)} {n(y)}h{n(2 * g)}v{n(H)}h{n(-2 * g)}z'
    couches.append(f'      <path d="{d}" />')

# ---------------------------------------------------------------- contour de la pièce finie
gauche, droite = [], []
for i in range(N):
    g, y = demi_largeur(i), y_haut(i)
    gauche.append((CX - g, y + H))
    gauche.append((CX - g, y))
    droite.append((CX + g, y + H))
    droite.append((CX + g, y))
pts = gauche + list(reversed(droite))
contour = 'M' + ' L'.join(f'{n(x)} {n(y)}' for x, y in pts) + ' Z'
# le trou, en cercle : le contour pointillé montre la pièce finale, pas ses paliers
r_trou = 17.0
y_trou = y_haut(13 + (N - 13 - 1) / 2.0) + H / 2
trou = (f'M{n(CX - r_trou)} {n(y_trou)}a{n(r_trou)} {n(r_trou)} 0 1 0 {n(2 * r_trou)} 0'
        f'a{n(r_trou)} {n(r_trou)} 0 1 0 {n(-2 * r_trou)} 0Z')

# ---------------------------------------------------------------- va-et-vient de la buse
# Un palier dure FIN/N % du cycle. La buse parcourt la largeur réelle du palier, change de sens à
# chaque couche, et monte d'un cran au moment où la couche suivante apparaît.
pas = FIN / N
images = []
for i in range(N):
    g = max(demi_largeur(i), 12.0)
    y = y_haut(i) - 14.0                 # la pointe touche le haut de la couche en cours
    a, b = (-g, g) if i % 2 == 0 else (g, -g)
    images.append((i * pas, a, y))
    images.append(((i + 1) * pas - 0.4, b, y))
images.append((FIN + 4, 0, y_haut(N - 1) - 70))   # elle se retire pendant que la pièce se range
images.append((100, 0, y_haut(N - 1) - 70))
buse = '\n'.join(
    f'  {n(t)}% {{ transform: translate({n(x)}px, {n(y - (y_haut(0) - 14.0))}px); }}'
    for t, x, y in images)

# ---------------------------------------------------------------- apparition des couches
regles, images_couches = [], []
for i in range(N):
    debut, apparue = i * pas, i * pas + pas * 0.5
    regles.append(f'.couches path:nth-child({i + 1}) {{ animation-name: couche-{i + 1}; }}')
    tenue = f'0%' if i == 0 else f'0%, {n(debut)}%'
    images_couches.append(
        f'@keyframes couche-{i + 1} {{ {tenue} {{ opacity: 0; }} {n(apparue)}%, 100% {{ opacity: 1; }} }}')
retards = '\n'.join(regles) + '\n' + '\n'.join(images_couches)

vue = f'''<script setup>
// Le hero de l'accueil : une pièce qui s'imprime couche par couche, en boucle de {int(CYCLE)} secondes.
// Dessin et images-clés produits par un script (scripts/hero.py) : {N} paliers, le profil réel de
// la pièce à chaque hauteur, et la buse qui change de sens à chaque couche. Le contour de la pièce finale
// reste en pointillés pendant toute l'impression — on voit où ça va.
//
// Avec le réglage système « réduire les animations », tout est figé, pièce entière et buse en haut.
</script>

<template>
  <figure class="hero">
    <svg viewBox="0 0 440 340" role="img"
         aria-label="Une pièce imprimée couche après couche sur le plateau, sous la buse">
      <!-- contour de la pièce finale -->
      <path class="contour" d="{contour}" />
      <path class="contour" d="{trou}" />

      <!-- plateau -->
      <path class="plateau" d="M30 {n(PLATEAU_Y)}H410" />

      <!-- cote Z -->
      <g class="cote">
        <path d="M395 {n(y_haut(N - 1))}V{n(PLATEAU_Y)}" />
        <path d="M390 {n(y_haut(N - 1))}h10M390 {n(PLATEAU_Y)}h10" />
      </g>
      <text class="libelle" x="404" y="{n((y_haut(N - 1) + PLATEAU_Y) / 2)}">Z</text>

      <!-- la pièce : chaque palier apparaît à son tour, puis l'ensemble se range au-dessus -->
      <g class="piece">
        <g class="couches">
{chr(10).join(couches)}
        </g>
      </g>

      <!-- La buse reprend le dessin du logo : bloc de chauffe en encre, buse en accent.
           Deux groupes imbriqués, et non un seul : sur un même élément, la propriété CSS « transform »
           de l'animation remplace l'attribut « transform » au lieu de s'y ajouter, et la buse partirait
           du coin de l'image. Le groupe du dehors pose donc la position de départ, celui du dedans bouge. -->
      <g transform="translate({n(CX)} {n(y_haut(0) - 14.0)})">
        <g class="buse">
          <path class="bloc" d="M-25 -14h50v18h-50z" />
          <path class="pointe" d="M-9 4h18l-6 10h-6z" />
        </g>
      </g>
    </svg>
    <figcaption class="etiquette">couche 0,2 mm · buse 0,4 mm</figcaption>
  </figure>
</template>

<style scoped>
.hero {{ margin: 0; display: flex; flex-direction: column; gap: 12px; }}
svg {{ width: 100%; height: auto; display: block; }}

.contour {{ fill: none; stroke: var(--discret); stroke-width: 1; stroke-dasharray: 3 3; opacity: .55; }}
.plateau {{ stroke: var(--encre); stroke-width: 3; }}
.cote path {{ stroke: var(--discret); stroke-width: 1; }}
.libelle {{ fill: var(--discret); font-family: var(--mono); font-size: 11px; }}
.couches path {{ fill: var(--encre); }}
.buse .bloc {{ fill: var(--encre); }}
.buse .pointe {{ fill: var(--accent); }}

/* Chaque couche a ses propres images-clés, posées sur le même cycle de {int(CYCLE)} s que la pièce et
   la buse. Un « animation-delay » ferait repartir la couche {int(CYCLE)} s après SON départ à elle : au
   deuxième tour, elles seraient déjà toutes allumées et la pièce réapparaîtrait entière d'un coup. */
.couches path {{ opacity: 0; animation: {int(CYCLE)}s linear infinite; }}
{retards}
.piece {{ animation: ranger {int(CYCLE)}s linear infinite; }}
.buse {{ animation: buse {int(CYCLE)}s linear infinite; }}

@keyframes ranger {{
  0%, {n(FIN + 3)}% {{ transform: translateY(0); opacity: 1; }}
  {n(FIN + 12)}%, 99.9% {{ transform: translateY(-130px); opacity: 0; }}
  100% {{ transform: translateY(0); opacity: 0; }}
}}
@keyframes buse {{
{buse}
}}

@media (prefers-reduced-motion: reduce) {{
  .couches path, .piece, .buse {{ animation: none; }}
  .couches path {{ opacity: 1; }}
}}
</style>
'''

io.open(SORTIE, 'w', encoding='utf-8', newline='\n').write(vue)
print('écrit', SORTIE, len(vue), 'octets')
