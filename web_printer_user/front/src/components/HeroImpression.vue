<script setup>
// Le hero de l'accueil : une pièce qui s'imprime couche par couche, en boucle de 20 secondes.
// Dessin et images-clés produits par un script (scratchpad/gen-hero.py) : 26 paliers, le profil réel de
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
      <path class="contour" d="M137 286 L137 279 L137 279 L137 272 L137 272 L137 265 L151 265 L151 258 L175 258 L175 251 L175 251 L175 244 L206 244 L206 237 L206 237 L206 230 L206 230 L206 223 L206 223 L206 216 L206 216 L206 209 L206 209 L206 202 L206 202 L206 195 L197.5 195 L197.5 188 L185.9 188 L185.9 181 L179.1 181 L179.1 174 L174.6 174 L174.6 167 L171.7 167 L171.7 160 L170 160 L170 153 L169.5 153 L169.5 146 L170 146 L170 139 L171.7 139 L171.7 132 L174.6 132 L174.6 125 L179.1 125 L179.1 118 L185.9 118 L185.9 111 L197.5 111 L197.5 104 L232.5 104 L232.5 111 L244.1 111 L244.1 118 L250.9 118 L250.9 125 L255.4 125 L255.4 132 L258.3 132 L258.3 139 L260 139 L260 146 L260.5 146 L260.5 153 L260 153 L260 160 L258.3 160 L258.3 167 L255.4 167 L255.4 174 L250.9 174 L250.9 181 L244.1 181 L244.1 188 L232.5 188 L232.5 195 L224 195 L224 202 L224 202 L224 209 L224 209 L224 216 L224 216 L224 223 L224 223 L224 230 L224 230 L224 237 L224 237 L224 244 L255 244 L255 251 L255 251 L255 258 L279 258 L279 265 L293 265 L293 272 L293 272 L293 279 L293 279 L293 286 Z" />
      <path class="contour" d="M198 149.5a17 17 0 1 0 34 0a17 17 0 1 0 -34 0Z" />

      <!-- plateau -->
      <path class="plateau" d="M30 286H410" />

      <!-- cote Z -->
      <g class="cote">
        <path d="M395 104V286" />
        <path d="M390 104h10M390 286h10" />
      </g>
      <text class="libelle" x="404" y="195">Z</text>

      <!-- la pièce : chaque palier apparaît à son tour, puis l'ensemble se range au-dessus -->
      <g class="piece">
        <g class="couches">
      <path d="M137 279h156v7h-156z" />
      <path d="M137 272h156v7h-156z" />
      <path d="M137 265h156v7h-156z" />
      <path d="M151 258h128v7h-128z" />
      <path d="M175 251h80v7h-80z" />
      <path d="M175 244h80v7h-80z" />
      <path d="M206 237h18v7h-18z" />
      <path d="M206 230h18v7h-18z" />
      <path d="M206 223h18v7h-18z" />
      <path d="M206 216h18v7h-18z" />
      <path d="M206 209h18v7h-18z" />
      <path d="M206 202h18v7h-18z" />
      <path d="M206 195h18v7h-18z" />
      <path d="M197.5 188h35v7h-35z" />
      <path d="M185.9 181h58.1v7h-58.1z" />
      <path d="M179.1 174h71.7v7h-71.7z" />
      <path d="M174.6 167h80.7v7h-80.7z" />
      <path d="M171.7 160h33.6v7h-33.6zM224.6 160h33.6v7h-33.6z" />
      <path d="M170 153h29.5v7h-29.5zM230.5 153h29.5v7h-29.5z" />
      <path d="M169.5 146h28.5v7h-28.5zM232 146h28.5v7h-28.5z" />
      <path d="M170 139h29.5v7h-29.5zM230.5 139h29.5v7h-29.5z" />
      <path d="M171.7 132h33.6v7h-33.6zM224.6 132h33.6v7h-33.6z" />
      <path d="M174.6 125h80.7v7h-80.7z" />
      <path d="M179.1 118h71.7v7h-71.7z" />
      <path d="M185.9 111h58.1v7h-58.1z" />
      <path d="M197.5 104h35v7h-35z" />
        </g>
      </g>

      <!-- La buse reprend le dessin du logo : bloc de chauffe en encre, buse en accent.
           Deux groupes imbriqués, et non un seul : sur un même élément, la propriété CSS « transform »
           de l'animation remplace l'attribut « transform » au lieu de s'y ajouter, et la buse partirait
           du coin de l'image. Le groupe du dehors pose donc la position de départ, celui du dedans bouge. -->
      <g transform="translate(215 249)">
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
.hero { margin: 0; display: flex; flex-direction: column; gap: 12px; }
svg { width: 100%; height: auto; display: block; }

.contour { fill: none; stroke: var(--discret); stroke-width: 1; stroke-dasharray: 3 3; opacity: .55; }
.plateau { stroke: var(--encre); stroke-width: 3; }
.cote path { stroke: var(--discret); stroke-width: 1; }
.libelle { fill: var(--discret); font-family: var(--mono); font-size: 11px; }
.couches path { fill: var(--encre); }
.buse .bloc { fill: var(--encre); }
.buse .pointe { fill: var(--accent); }

.couches path { opacity: 0; animation: couche 20s linear infinite; }
.couches path:nth-child(1) { animation-delay: 0.00s; }
.couches path:nth-child(2) { animation-delay: 0.65s; }
.couches path:nth-child(3) { animation-delay: 1.31s; }
.couches path:nth-child(4) { animation-delay: 1.96s; }
.couches path:nth-child(5) { animation-delay: 2.62s; }
.couches path:nth-child(6) { animation-delay: 3.27s; }
.couches path:nth-child(7) { animation-delay: 3.92s; }
.couches path:nth-child(8) { animation-delay: 4.58s; }
.couches path:nth-child(9) { animation-delay: 5.23s; }
.couches path:nth-child(10) { animation-delay: 5.88s; }
.couches path:nth-child(11) { animation-delay: 6.54s; }
.couches path:nth-child(12) { animation-delay: 7.19s; }
.couches path:nth-child(13) { animation-delay: 7.85s; }
.couches path:nth-child(14) { animation-delay: 8.50s; }
.couches path:nth-child(15) { animation-delay: 9.15s; }
.couches path:nth-child(16) { animation-delay: 9.81s; }
.couches path:nth-child(17) { animation-delay: 10.46s; }
.couches path:nth-child(18) { animation-delay: 11.12s; }
.couches path:nth-child(19) { animation-delay: 11.77s; }
.couches path:nth-child(20) { animation-delay: 12.42s; }
.couches path:nth-child(21) { animation-delay: 13.08s; }
.couches path:nth-child(22) { animation-delay: 13.73s; }
.couches path:nth-child(23) { animation-delay: 14.38s; }
.couches path:nth-child(24) { animation-delay: 15.04s; }
.couches path:nth-child(25) { animation-delay: 15.69s; }
.couches path:nth-child(26) { animation-delay: 16.35s; }
.piece { animation: ranger 20s linear infinite; }
.buse { animation: buse 20s linear infinite; }

@keyframes couche {
  0%, 1.6% { opacity: 0; }
  3.3%, 100% { opacity: 1; }
}
@keyframes ranger {
  0%, 88% { transform: translateY(0); opacity: 1; }
  97%, 99.9% { transform: translateY(-130px); opacity: 0; }
  100% { transform: translateY(0); opacity: 0; }
}
@keyframes buse {
  0% { transform: translate(-78px, 0px); }
  2.9% { transform: translate(78px, 0px); }
  3.3% { transform: translate(78px, -7px); }
  6.1% { transform: translate(-78px, -7px); }
  6.5% { transform: translate(-78px, -14px); }
  9.4% { transform: translate(78px, -14px); }
  9.8% { transform: translate(64px, -21px); }
  12.7% { transform: translate(-64px, -21px); }
  13.1% { transform: translate(-40px, -28px); }
  15.9% { transform: translate(40px, -28px); }
  16.3% { transform: translate(40px, -35px); }
  19.2% { transform: translate(-40px, -35px); }
  19.6% { transform: translate(-12px, -42px); }
  22.5% { transform: translate(12px, -42px); }
  22.9% { transform: translate(12px, -49px); }
  25.8% { transform: translate(-12px, -49px); }
  26.2% { transform: translate(-12px, -56px); }
  29% { transform: translate(12px, -56px); }
  29.4% { transform: translate(12px, -63px); }
  32.3% { transform: translate(-12px, -63px); }
  32.7% { transform: translate(-12px, -70px); }
  35.6% { transform: translate(12px, -70px); }
  36% { transform: translate(12px, -77px); }
  38.8% { transform: translate(-12px, -77px); }
  39.2% { transform: translate(-12px, -84px); }
  42.1% { transform: translate(12px, -84px); }
  42.5% { transform: translate(17.5px, -91px); }
  45.4% { transform: translate(-17.5px, -91px); }
  45.8% { transform: translate(-29.1px, -98px); }
  48.6% { transform: translate(29.1px, -98px); }
  49% { transform: translate(35.9px, -105px); }
  51.9% { transform: translate(-35.9px, -105px); }
  52.3% { transform: translate(-40.4px, -112px); }
  55.2% { transform: translate(40.4px, -112px); }
  55.6% { transform: translate(43.3px, -119px); }
  58.4% { transform: translate(-43.3px, -119px); }
  58.8% { transform: translate(-45px, -126px); }
  61.7% { transform: translate(45px, -126px); }
  62.1% { transform: translate(45.5px, -133px); }
  65% { transform: translate(-45.5px, -133px); }
  65.4% { transform: translate(-45px, -140px); }
  68.3% { transform: translate(45px, -140px); }
  68.7% { transform: translate(43.3px, -147px); }
  71.5% { transform: translate(-43.3px, -147px); }
  71.9% { transform: translate(-40.4px, -154px); }
  74.8% { transform: translate(40.4px, -154px); }
  75.2% { transform: translate(35.9px, -161px); }
  78.1% { transform: translate(-35.9px, -161px); }
  78.5% { transform: translate(-29.1px, -168px); }
  81.3% { transform: translate(29.1px, -168px); }
  81.7% { transform: translate(17.5px, -175px); }
  84.6% { transform: translate(-17.5px, -175px); }
  89% { transform: translate(0px, -215px); }
  100% { transform: translate(0px, -215px); }
}

@media (prefers-reduced-motion: reduce) {
  .couches path, .piece, .buse { animation: none; }
  .couches path { opacity: 1; }
}
</style>
