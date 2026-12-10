<script setup>
// Atelier : dépôt des STL, rangement automatique sur le plateau de l'imprimante la plus adaptée,
// réglages, puis « Découper » (connexion demandée à ce moment-là seulement).
// Le plateau 3D occupe tout l'écran ; le reste est dans un panneau repliable (à gauche, en bas sur téléphone).
// La flèche du bas ouvre la galerie des projets réalisés par les autres clients.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import Plateau3D from '../components/Plateau3D.vue';
import PopupReglages from '../components/PopupReglages.vue';
import PopupModeles from '../components/PopupModeles.vue';
import ModaleConnexion from '../components/ModaleConnexion.vue';
import Galerie from '../components/Galerie.vue';
import { useAtelier, ECHELLE_MIN, ECHELLE_MAX } from '../stores/atelier.js';
import { couleurPiece } from '../lib/couleurs.js';
import { encombrement } from '../lib/rangement.js';

// taille de la pièce une fois orientée : c'est elle qui occupe le plateau, pas celle du fichier
const pose = (p) => encombrement(p.dims, p.angle || 0, p.bascule || 0);
import { useSession } from '../stores/session.js';
import { api, envoyerStl } from '../api.js';

const atelier = useAtelier();
const session = useSession();
const routeur = useRouter();
const survol = ref(false);
const reglagesOuverts = ref(false);
const connexionOuverte = ref(false);
const envoi = ref(null);           // { etape, pct } pendant l'envoi
const erreur = ref('');
const champ = ref(null);
const montee = ref(false);

// panneau repliable (choix gardé par le navigateur) et zones du plateau qu'il couvre
const lire = (cle) => { try { return localStorage.getItem(cle); } catch { return null; } };
const replie = ref(lire('atelier.replie') === '1');
watch(replie, (v) => { try { localStorage.setItem('atelier.replie', v ? '1' : '0'); } catch { /* navigation privée */ } });
const panneau = ref(null);
const marges = ref({ gauche: 0, haut: 0, bas: 0 });
const telephone = ref(false);
const galerieOuverte = ref(false);
const modelesOuverts = ref(false);    // fenêtre « où trouver des modèles 3D »
let observateur;
function mesurer() {
  const p = panneau.value?.getBoundingClientRect();
  const entete = document.querySelector('.entete')?.offsetHeight || 0;
  telephone.value = window.innerWidth <= 860;
  if (!p) return;
  marges.value = telephone.value
    ? { gauche: 0, haut: entete, bas: replie.value ? 56 : Math.max(0, window.innerHeight - p.top) }
    : { gauche: replie.value ? 0 : p.right + 8, haut: entete, bas: 0 };
}
watch(replie, () => setTimeout(mesurer, 260));          // après l'animation du panneau

onMounted(async () => {
  montee.value = true;
  observateur = new ResizeObserver(mesurer);
  observateur.observe(panneau.value);
  window.addEventListener('resize', mesurer);
  mesurer();
  try { await atelier.chargerImprimantes(); } catch (e) { erreur.value = e.message; }
  const projet = routeur.currentRoute.value.query.projet;
  if (projet) await ouvrirProjet(String(projet));
});

// « Ouvrir dans l'atelier » depuis la page d'un projet (/atelier?projet=<id>, voir pages/Projet.vue) :
// ses pièces arrivent directement sur le plateau, sans passer par le panneau de la galerie.
async function ouvrirProjet(id) {
  // l'adresse est nettoyée tout de suite : sinon un rechargement de la page reposerait le projet une
  // seconde fois par-dessus le premier, et le lien partagé traînerait un identifiant devenu inutile
  routeur.replace({ path: '/atelier' });
  try {
    const p = await api('GET', `/galerie/${encodeURIComponent(id)}`);
    if (!p.ajustable || !p.disponible) throw new Error('Les fichiers de ce projet ne sont pas partagés.');
    await atelier.ajouterProjet(p);
  } catch (e) {
    erreur.value = e.message || "Ce projet n'a pas pu être ouvert.";
  }
}
onBeforeUnmount(() => {
  observateur?.disconnect();
  window.removeEventListener('resize', mesurer);
});

const plateau = computed(() => atelier.imprimante?.plateau_mm || atelier.imprimantes[0]?.plateau_mm || [250, 250, 260]);
const mm = (v) => `${Math.round(v * 10) / 10}`.replace('.', ',');
const peutDecouper = computed(() => atelier.pieces.length > 0 && !!atelier.imprimante && !atelier.trop_grandes.length
  && !atelier.trop_petites.length && !envoi.value);

// pièce sélectionnée (clic dans la liste ou sur le plateau 3D) et son multiplicateur de taille
const choisie = computed(() => atelier.pieces.find((p) => p.id === atelier.selection) || null);
const ECHELLES = [[1, '×1', 'mm'], [10, '×10', 'cm'], [25.4, '×25,4', 'pouces'], [1000, '×1000', 'mètres']];
const echelleTexte = ref('');
function regler(id, valeur) {
  const v = Number(String(valeur).replace(',', '.'));
  if (!atelier.changerEchelle(id, v)) erreur.value = `Multiplicateur de ${ECHELLE_MIN} à ${ECHELLE_MAX}.`;
  else erreur.value = '';
}
const fois = (v) => `×${String(Math.round(v * 1000) / 1000).replace('.', ',')}`;

function deposer(ev) {
  survol.value = false;
  atelier.ajouter([...(ev.dataTransfer?.files || [])]);
}
function choisir(ev) {
  atelier.ajouter([...ev.target.files]);
  ev.target.value = '';
}
function appliquerReglages(r) {
  atelier.reglages = r;
  reglagesOuverts.value = false;
}

async function decouper() {
  erreur.value = '';
  if (!session.client) { connexionOuverte.value = true; return; }
  const pieces = atelier.pieces;
  const premiere = new Map(atelier.rangement.places.filter((p) => p.n === 0).map((p) => [p.id, p]));
  try {
    // pièces ouvertes depuis la galerie : déjà sur le serveur, désignées par projet + numéro (pas d'envoi)
    const aEnvoyer = pieces.filter((p) => !p.projet);
    const ids = new Map();
    for (const [i, p] of aEnvoyer.entries()) {
      envoi.value = { etape: `Envoi de ${p.nom} (${i + 1}/${aEnvoyer.length})`, pct: 0 };
      const f = await envoyerStl(p.fichier, (x) => { envoi.value.pct = Math.round(x * 100); });
      ids.set(p.id, f.id);
    }
    envoi.value = { etape: 'Création du devis', pct: 100 };
    const devis = await api('POST', '/devis', {
      imprimante_id: atelier.imprimante.id,
      reglages: atelier.reglages,
      pieces: pieces.map((p) => {
        const pl = premiere.get(p.id);
        return { ...(p.projet ? { projet_id: p.projet.id, piece: p.projet.n } : { fichier_id: ids.get(p.id) }),
          // rotation_deg = l'angle choisi par le client, appliqué au maillage à la découpe. La rotation du
          // rangement (pl.rot) ne part pas : Orca range lui-même le plateau.
          quantite: p.quantite, echelle: p.echelle, rotation_deg: p.angle || 0, bascule_deg: p.bascule || 0,
          ...(pl ? { pos_mm: [pl.x, pl.y] } : {}) };
      }),
    });
    atelier.vider();
    routeur.push(`/devis/${devis.id}`);
  } catch (e) {
    if (e.code === 'non_connecte') { session.client = null; connexionOuverte.value = true; }
    erreur.value = e.message;
  } finally {
    envoi.value = null;
  }
}

function apresConnexion() {
  connexionOuverte.value = false;
  decouper();
}
</script>

<template>
  <Teleport v-if="montee" to="#actions-entete">
    <button class="primaire decouper" :disabled="!peutDecouper" @click="decouper">
      {{ envoi ? 'Envoi…' : 'Découper' }}
    </button>
  </Teleport>

  <main class="atelier" :class="{ replie }">
    <h1 class="hors-ecran">Impression 3D à la demande : dépose tes fichiers STL et reçois tes pièces</h1>
    <!-- le plateau 3D : fond de toute la page -->
    <section class="scene">
      <Plateau3D :plateau="plateau" :pieces="atelier.pieces" :places="atelier.rangement.places" :hors="atelier.rangement.hors"
                 :selection="atelier.selection" :marges="marges" @choisir="(id) => (atelier.selection = id)" />
    </section>

    <div class="infos-vue" :style="{ left: `${marges.gauche + (telephone ? 16 : replie ? 160 : 56)}px`, top: `${marges.haut + 14}px` }">
      <div v-if="choisie" class="etiq-piece">
        <b>{{ choisie.nom }}</b>
        <span>{{ mm(choisie.dims[0]) }} × {{ mm(choisie.dims[1]) }} × {{ mm(choisie.dims[2]) }} mm · × {{ choisie.quantite }}</span>
      </div>
      <div class="legende-vue">
        <span v-if="atelier.imprimante">{{ atelier.imprimante.nom }} · plateau {{ plateau[0] }} × {{ plateau[1] }} mm</span>
        <span v-if="atelier.rangement.hors.length" class="erreur">
          {{ atelier.rangement.hors.length }} pièce(s) ne rentrent pas sur un seul plateau : elles seront imprimées en plusieurs fois.
        </span>
        <span v-else-if="!atelier.pieces.length">Tes pièces apparaîtront ici, rangées automatiquement.</span>
        <span v-else-if="!choisie">Clique sur une pièce pour l'identifier.</span>
      </div>
    </div>

    <!-- tout le reste : panneau repliable pour voir les pièces en grand -->
    <aside ref="panneau" class="panneau" :aria-label="replie ? 'Panneau replié' : 'Pièces et réglages'">
      <button class="poignee" type="button" :aria-expanded="!replie" :title="replie ? 'Afficher le panneau' : 'Replier le panneau (voir les pièces en grand)'"
              @click="replie = !replie">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path :d="telephone ? (replie ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6') : (replie ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6')"
          fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span class="poignee-texte">{{ replie ? `Mes pièces${atelier.pieces.length ? ` (${atelier.pieces.length})` : ''}` : 'Replier' }}</span>
      </button>

      <div class="contenu">
        <div class="depot" :class="{ survol }" role="button" tabindex="0"
             @dragover.prevent="survol = true" @dragleave="survol = false" @drop.prevent="deposer"
             @click="champ.click()" @keydown.enter.prevent="champ.click()">
          <input ref="champ" type="file" accept=".stl" multiple hidden @change="choisir">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M12 20V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/>
          </svg>
          <b>Glisse tes fichiers STL ici</b>
          <span>ou clique pour les choisir · plusieurs fichiers possibles · 100 Mo max chacun</span>
        </div>

        <!-- Deux façons de commencer, au même niveau : ses propres fichiers, OU un projet déjà imprimé.
             Le séparateur les pose en alternative ; la suite du panneau se lit ensuite de haut en bas
             (pièces, réglages, découper). -->
        <p class="ou">ou</p>

        <!-- Carte-bouton : toute la surface est cliquable et teintée de la couleur d'accent, pour qu'on
             voie qu'elle ouvre quelque chose. Pas de <h2> ici : un bouton ne peut pas contenir de titre.
             La flèche flottante du bas reste disponible. -->
        <button class="carte galerie-entree" type="button" aria-haspopup="dialog" @click="galerieOuverte = true">
          <span class="texte">
            <strong>Parcourir les projets réalisés</strong>
            <span>Pars d'un projet déjà imprimé et ajuste-le sur ton plateau.</span>
          </span>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>

        <ul v-if="atelier.erreurs.length" class="erreurs">
          <li v-for="e in atelier.erreurs" :key="e" class="erreur">{{ e }}</li>
        </ul>

        <ul v-if="atelier.pieces.length" class="pieces">
          <li v-for="(p, i) in atelier.pieces" :key="p.id" :class="{ choisie: p.id === atelier.selection }"
              :ref="(el) => { if (el && p.id === atelier.selection) el.scrollIntoView({ block: 'nearest' }); }">
            <div class="ligne-piece">
              <button class="pastille" :style="{ background: couleurPiece(i) }" :aria-pressed="p.id === atelier.selection"
                      :aria-label="`identifier ${p.nom} sur le plateau`" title="montrer sur le plateau" @click="atelier.choisir(p.id)"></button>
              <div class="nom-piece" @click="atelier.choisir(p.id)">
                <b :title="p.nom">{{ p.nom }}</b>
                <small>{{ mm(p.dims[0]) }} × {{ mm(p.dims[1]) }} × {{ mm(p.dims[2]) }} mm<template v-if="p.echelle !== 1"> · taille {{ fois(p.echelle) }}</template></small>
                <small v-if="p.projet" class="info-auto">d'après « {{ p.projet.titre }} » de {{ p.projet.auteur }}</small>
                <small v-if="p.auto" class="info-auto">Fichier en mètres ? Taille multipliée par 1000 automatiquement.</small>
                <small v-if="atelier.trop_grandes.includes(p)" class="erreur">trop grande pour le plateau (bordures comprises)<template
                  v-if="atelier.echelleMax(p) >= ECHELLE_MIN"> : taille {{ fois(atelier.echelleMax(p)) }} au plus.
                  <button class="lien" type="button" @click.stop="regler(p.id, atelier.echelleMax(p))">Appliquer</button></template></small>
                <small v-if="atelier.trop_petites.includes(p)" class="erreur">moins d'1 mm : augmente le multiplicateur de taille</small>
              </div>
              <div class="quantite" aria-label="quantité">
                <button class="icone" :disabled="p.quantite <= 1" aria-label="moins" @click="p.quantite--">−</button>
                <span>{{ p.quantite }}</span>
                <button class="icone" :disabled="p.quantite >= 50" aria-label="plus" @click="p.quantite++">+</button>
              </div>
              <button class="icone" aria-label="retirer" title="retirer" @click="atelier.retirer(p.id)">✕</button>
            </div>
            <div v-if="p.id === atelier.selection" class="echelle">
              <span>Taille du fichier</span>
              <div class="choix-echelle" role="group" aria-label="multiplicateur de taille">
                <button v-for="[v, t, u] in ECHELLES" :key="v" type="button" :class="{ actif: p.echelle === v }" :title="`fichier en ${u}`"
                        @click="regler(p.id, v)">{{ t }}<small>{{ u }}</small></button>
              </div>
              <label class="libre">Autre ×
                <input :value="p.echelle" inputmode="decimal" aria-label="multiplicateur libre" @change="regler(p.id, $event.target.value)">
              </label>

              <span>Face posée sur le plateau</span>
              <div class="choix-angle" role="group" aria-label="face posée sur le plateau">
                <button v-for="b in [0, 90, 180, 270]" :key="b" type="button" :class="{ actif: (p.bascule || 0) === b }"
                        @click="atelier.basculer(p.id, b)">{{ b }}°</button>
              </div>
              <div class="angle-libre">
                <button class="icone" type="button" title="basculer de 15° en arrière"
                        aria-label="basculer de 15 degrés en arrière" @click="atelier.basculer(p.id, (p.bascule || 0) - 15)">⤹</button>
                <input type="range" min="0" max="355" step="5" :value="p.bascule || 0" aria-label="bascule en degrés"
                       @input="atelier.basculer(p.id, $event.target.value)">
                <button class="icone" type="button" title="basculer de 15° en avant"
                        aria-label="basculer de 15 degrés en avant" @click="atelier.basculer(p.id, (p.bascule || 0) + 15)">⤸</button>
                <b>{{ p.bascule || 0 }}°</b>
              </div>
              <small class="discret">Basculer la pièce change la face imprimée contre le plateau, et avec elle la
                hauteur, les supports et la durée : c'est le réglage d'orientation qui compte.<template
                v-if="p.bascule || p.angle"> Une fois orientée, elle occupe {{ pose(p).map(mm).join(' × ') }} mm.</template></small>

              <span>Angle à plat <small class="discret">(placement seulement)</small></span>
              <div class="choix-angle" role="group" aria-label="angle de la pièce à plat">
                <button v-for="a in [0, 90, 180, 270]" :key="a" type="button" :class="{ actif: (p.angle || 0) === a }"
                        @click="atelier.tourner(p.id, a)">{{ a }}°</button>
              </div>
              <div class="angle-libre">
                <button class="icone" type="button" title="tourner de 15° vers la gauche"
                        aria-label="tourner de 15 degrés vers la gauche" @click="atelier.tourner(p.id, (p.angle || 0) - 15)">↺</button>
                <input type="range" min="0" max="355" step="5" :value="p.angle || 0" aria-label="angle en degrés"
                       @input="atelier.tourner(p.id, $event.target.value)">
                <button class="icone" type="button" title="tourner de 15° vers la droite"
                        aria-label="tourner de 15 degrés vers la droite" @click="atelier.tourner(p.id, (p.angle || 0) + 15)">↻</button>
                <b>{{ p.angle || 0 }}°</b>
              </div>
              <small class="discret">Tourner la pièce à plat ne change pas l'objet imprimé — mêmes couches, mêmes
                supports, même durée. Ça ne joue que sur la place qu'elle prend sur le plateau, et nous pouvons la
                déplacer pour en faire tenir davantage.</small>
            </div>
          </li>
        </ul>

        <!-- Les réglages en fiche technique : un tableau Réglage / Valeur, comme sur les pages guides.
             Le bouton « Modifier » ouvre la fenêtre de réglages. -->
        <div class="carte reglages">
          <div class="tete-reglages">
            <h2 class="etiquette">Réglages</h2>
            <button class="secondaire" @click="reglagesOuverts = true">Modifier</button>
          </div>
          <table class="tableau">
            <thead><tr><th>Réglage</th><th>Valeur</th></tr></thead>
            <tbody>
              <tr><td>Remplissage</td><td>{{ atelier.reglages.remplissage_pct }} %</td></tr>
              <tr><td>Profil</td><td>ISO 2768-m</td></tr>
              <tr><td>Couches</td><td>0,2 mm</td></tr>
            </tbody>
          </table>
        </div>

        <!-- Découper au bas du panneau, après les réglages : le même bouton que celui de l'en-tête, pour
             l'avoir sous la main une fois les réglages relus sans remonter en haut de page. -->
        <button class="primaire decouper-panneau" :disabled="!peutDecouper" @click="decouper">
          {{ envoi ? 'Envoi…' : 'Découper' }}
        </button>

        <p v-if="envoi" class="info">{{ envoi.etape }} <b>{{ envoi.pct }} %</b></p>
        <p v-if="erreur" class="erreur" role="alert">{{ erreur }}</p>

        <!-- Rubrique de fin de panneau : le visiteur qui arrive sans fichier et qui n'a rien trouvé dans
             la galerie a quand même une porte de sortie. Carte neutre, pour rester derrière « Découper »
             (bleu plein) et « Parcourir les projets réalisés » (bleu clair) dans la hiérarchie. -->
        <button class="carte modeles-entree" type="button" aria-haspopup="dialog" @click="modelesOuverts = true">
          <span class="texte">
            <strong>Où trouver des modèles 3D</strong>
            <span>Printables, MakerWorld, Thingiverse… des milliers de fichiers prêts à imprimer.</span>
          </span>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>

        <p class="discret petit">Le poids et le prix exacts sont calculés au moment de la découpe.
          Expédition sous 1 semaine en général, 2 mois au plus.</p>
        <nav class="liens-legaux">
          <RouterLink to="/">Impression 3D</RouterLink>
          <RouterLink to="/projets-iot">Projets IoT</RouterLink>
          <RouterLink to="/cgv">CGV</RouterLink>
          <RouterLink to="/mentions-legales">Mentions légales</RouterLink>
          <RouterLink to="/confidentialite">Confidentialité</RouterLink>
        </nav>
      </div>
    </aside>

    <!-- flèche du bas : la galerie des projets réalisés monte et prend toute la place -->
    <button class="fleche-galerie" type="button" :style="telephone ? { bottom: `${marges.bas + 12}px` } : { left: `calc(50% + ${marges.gauche / 2}px)` }"
            aria-haspopup="dialog" @click="galerieOuverte = true">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4"
        stroke-linecap="round" stroke-linejoin="round"/></svg>
      <span>Projets réalisés</span>
    </button>
  </main>

  <Galerie :ouverte="galerieOuverte" @fermer="galerieOuverte = false" @ouvert="replie = false" />
  <PopupReglages :ouvert="reglagesOuverts" :reglages="atelier.reglages"
                 @fermer="reglagesOuverts = false" @valider="appliquerReglages" />
  <PopupModeles :ouvert="modelesOuverts" @fermer="modelesOuverts = false" />
  <ModaleConnexion :ouvert="connexionOuverte" @fermer="connexionOuverte = false" @connecte="apresConnexion" />
</template>

<style scoped>
/* Atelier : le plateau occupe tout l'écran, quadrillé comme un vrai plateau, et le panneau se pose
   dessus à gauche. Coins droits, filets d'encre, libellés mono : la même fiche technique que le reste
   du site (voir src/style.css). */
.atelier { position: relative; min-height: calc(100vh - 60px); }
.scene {
  position: fixed; inset: 0; z-index: 0;
  background-color: var(--panneau);
  background-image: linear-gradient(var(--quadrillage) 1px, transparent 1px),
    linear-gradient(90deg, var(--quadrillage) 1px, transparent 1px);
  background-size: 24px 24px;
}

/* panneau : à gauche, repliable vers la gauche ; sa poignée reste visible */
.panneau { position: fixed; z-index: 5; top: 69px; left: 0; bottom: 0; width: min(380px, 100vw);
  display: flex; flex-direction: column; border-right: 1px solid var(--encre);
  background: var(--fond); transition: transform .25s ease; }
.replie .panneau { transform: translateX(-100%); }
.poignee { position: absolute; top: 12px; right: -44px; display: flex; align-items: center; gap: 6px;
  padding: 9px 10px; min-height: 0; border: 1px solid var(--encre); border-left: 0;
  background: var(--fond); color: var(--encre); }
.poignee-texte { display: none; }
.replie .poignee { right: -148px; }
.replie .poignee-texte { display: inline; font-family: var(--mono); font-size: 12px; font-weight: 400; white-space: nowrap; }
.contenu { flex: 1; overflow: auto; display: flex; flex-direction: column; gap: 16px; padding: 20px; overscroll-behavior: contain; }
/* Le panneau defile : sans cela, ses blocs se font ecraser a leur hauteur minimale des que le contenu
   depasse, et le texte des cartes sort de son cadre. */
.contenu > * { flex: 0 0 auto; }

/* bandeau d'état du plateau : à gauche la machine, à droite le total */
.infos-vue { position: fixed; z-index: 2; right: 16px; display: flex; flex-direction: column; gap: 8px; align-items: flex-start;
  pointer-events: none; transition: left .25s ease; }
.etiq-piece { display: flex; flex-direction: column; gap: 2px; padding: 8px 12px; max-width: 100%;
  background: var(--fond); border: 1px solid var(--accent); font-size: 13px; }
.etiq-piece b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.etiq-piece span { color: var(--discret); }
.legende-vue { display: flex; flex-direction: column; gap: 4px; padding: 7px 10px;
  font-family: var(--mono); font-size: 11px; letter-spacing: 0.06em; color: var(--discret);
  background: color-mix(in srgb, var(--fond) 82%, transparent); border: 1px solid var(--filet); }

/* « ——— ou ——— » : les traits occupent toute la place laissée par le mot */
.ou { display: flex; align-items: center; gap: 12px; margin: 0; color: var(--discret);
  font-family: var(--mono); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; }
.ou::before, .ou::after { content: ''; flex: 1; height: 1px; background: var(--filet); }

.galerie-entree, .modeles-entree {
  display: flex; align-items: center; gap: 14px; width: 100%; text-align: left;
  padding: 16px; border: 1px solid var(--encre); background: transparent; color: var(--texte);
  font-weight: 400; transition: background .15s;
}
.galerie-entree:hover, .modeles-entree:hover { background: var(--panneau); }
.galerie-entree .texte, .modeles-entree .texte { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
.galerie-entree strong, .modeles-entree strong { font-size: 16px; color: var(--encre); }
.galerie-entree .texte span, .modeles-entree .texte span { color: var(--discret); font-size: 13px; line-height: 1.45; }
.galerie-entree svg, .modeles-entree svg { flex: none; color: var(--accent); }
.modeles-entree { margin-top: 2px; }

/* le seul bouton accent du panneau : c'est l'action de la page */
.decouper-panneau { width: 100%; min-height: 52px; margin: 4px 0 2px;
  background: var(--accent); border-color: var(--accent); color: var(--sur-accent); font-weight: 700; }
.decouper-panneau:hover:not(:disabled) { background: var(--encre); border-color: var(--encre); color: var(--fond); }
.decouper-panneau:disabled { opacity: .45; cursor: not-allowed; }

.fleche-galerie { position: fixed; z-index: 4; bottom: 18px; left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: 8px; padding: 10px 16px; min-height: 0;
  border: 1px solid var(--encre); color: var(--encre); font-size: 14px; font-weight: 600;
  background: var(--fond); transition: left .25s ease, bottom .25s ease; }
.fleche-galerie svg { animation: monter 2.4s ease-in-out infinite; }
.fleche-galerie:hover { background: var(--encre); color: var(--fond); }
@keyframes monter { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@media (prefers-reduced-motion: reduce) { .fleche-galerie svg { animation: none; } .panneau, .infos-vue, .fleche-galerie { transition: none; } }

.depot { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 32px 16px; text-align: center; cursor: pointer;
  border: 2px dashed var(--filet); background: transparent; transition: border-color .15s, background .15s; }
.depot svg { color: var(--encre); }
.depot b { font-size: 16px; }
.depot span { color: var(--discret); font-family: var(--mono); font-size: 11px; line-height: 1.6; }
.depot.survol, .depot:hover, .depot:focus-visible { border-color: var(--accent); outline: none; background: var(--panneau); }

.pieces { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0; border-top: 1px solid var(--filet); }
.pieces li { display: flex; flex-direction: column; gap: 10px; padding: 12px 0; border-bottom: 1px solid var(--filet); }
.pieces li.choisie { border-left: 2px solid var(--accent); padding-left: 10px; }
.ligne-piece { display: flex; align-items: center; gap: 12px; }
.pastille { flex: none; width: 14px; height: 14px; padding: 0; min-height: 0; border: 1px solid var(--encre); }
.pastille[aria-pressed="true"] { outline: 2px solid var(--accent); outline-offset: 1px; }
.nom-piece { display: flex; flex-direction: column; min-width: 0; flex: 1; cursor: pointer; }
.nom-piece b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nom-piece small { color: var(--discret); font-family: var(--mono); font-size: 11px; line-height: 1.6; }
.info-auto { color: var(--encre) !important; }
.echelle { display: flex; flex-direction: column; gap: 8px; padding-top: 12px; border-top: 1px dashed var(--filet); font-size: 13px; }
.echelle > span { font-family: var(--mono); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--discret); }
.choix-echelle { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; }
.choix-echelle button, .choix-angle button {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 8px 4px; min-height: 40px; font-size: 13px; font-weight: 400;
  border: 1px solid var(--filet); margin-left: -1px;
}
.choix-echelle button:first-child, .choix-angle button:first-child { margin-left: 0; }
.choix-echelle button small { color: var(--discret); font-family: var(--mono); font-size: 10px; }
.choix-echelle button.actif, .choix-angle button.actif {
  background: var(--encre); border-color: var(--encre); color: var(--fond); position: relative; z-index: 1;
}
.choix-echelle button.actif small { color: color-mix(in srgb, var(--fond) 70%, transparent); }
.choix-angle { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; }
.angle-libre { display: flex; align-items: center; gap: 8px; }
.angle-libre input[type=range] { flex: 1; accent-color: var(--accent); }
.angle-libre b { min-width: 42px; text-align: right; font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums; }
.libre { display: flex; align-items: center; gap: 8px; color: var(--discret); font-family: var(--mono); font-size: 11px; }
.libre input { width: 90px; padding: 7px 8px; font-family: var(--mono); font-size: 12px; }
.quantite { display: flex; align-items: center; gap: 2px; }
.quantite span { min-width: 26px; text-align: center; font-family: var(--mono); font-variant-numeric: tabular-nums; }

/* la fiche des réglages : en-tête avec le bouton, puis le tableau Réglage / Valeur */
.reglages { display: flex; flex-direction: column; gap: 12px; padding: 16px; background: transparent; border-color: var(--encre); }
.tete-reglages { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.tete-reglages h2 { margin: 0; }
.tete-reglages button { min-height: 36px; padding: 8px 14px; font-size: 13px; }
.reglages .tableau { font-size: 12px; }
.reglages .tableau :is(th, td) { padding: 9px 12px 9px 0; }

.erreurs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.petit { font-family: var(--mono); font-size: 11px; line-height: 1.7; margin: 0; }
.liens-legaux { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: auto; padding-top: 12px; border-top: 1px solid var(--filet); }
.liens-legaux a { font-family: var(--mono); font-size: 11px; color: var(--discret); text-decoration: none; }
.liens-legaux a:hover { color: var(--encre); text-decoration: underline; text-underline-offset: 3px; }
.decouper { min-width: 120px; }

/* téléphone : panneau en bas, replié jusqu'à sa poignée */
@media (max-width: 860px) {
  .panneau { top: auto; left: 0; right: 0; bottom: 0; width: auto; max-height: 58vh;
    border-right: 0; border-top: 1px solid var(--encre); }
  .replie .panneau { transform: translateY(calc(100% - 52px)); }
  .poignee, .replie .poignee { position: static; justify-content: center; width: 100%; border: 0;
    border-bottom: 1px solid var(--filet); background: transparent; min-height: 52px; }
  .poignee-texte { display: inline; font-family: var(--mono); font-size: 12px; }
  .contenu { padding: 16px; }
  .fleche-galerie { left: 50%; }
  .infos-vue { right: 16px; }
}
</style>
