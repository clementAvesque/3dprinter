<script setup>
// Où trouver des modèles 3D : quelques catalogues publics, pour le visiteur qui arrive sans fichier.
// Rien n'est chargé depuis ces sites (la CSP du serveur n'autorise que ses propres fichiers, même pour
// les images) : ce sont de simples liens, ouverts dans un nouvel onglet. Le serveur pose déjà
// « Referrer-Policy: no-referrer », donc la sortie ne dit pas d'où vient le visiteur.
import { onBeforeUnmount, watch } from 'vue';

const props = defineProps({ ouvert: Boolean });
const emit = defineEmits(['fermer']);

const SITES = [
  { nom: 'Printables', hote: 'printables.com', url: 'https://www.printables.com/',
    quoi: 'Le catalogue de Prusa : modèles gratuits, bien décrits et souvent éprouvés par la communauté.' },
  { nom: 'MakerWorld', hote: 'makerworld.com', url: 'https://makerworld.com/',
    quoi: 'Le catalogue de Bambu Lab : très fourni, entièrement gratuit, beaucoup de nouveautés.' },
  { nom: 'Thingiverse', hote: 'thingiverse.com', url: 'https://www.thingiverse.com/',
    quoi: 'Le plus ancien et le plus gros : on y trouve de tout, gratuitement.' },
];

function touche(e) {
  if (e.key === 'Escape') emit('fermer');
}
watch(() => props.ouvert, (o) => {
  if (o) window.addEventListener('keydown', touche);
  else window.removeEventListener('keydown', touche);
});
onBeforeUnmount(() => window.removeEventListener('keydown', touche));
</script>

<template>
  <Teleport to="body">
    <div v-if="ouvert" class="voile" @click.self="emit('fermer')">
      <div class="fenetre" role="dialog" aria-modal="true" aria-labelledby="titre-modeles">
        <header>
          <h2 id="titre-modeles">Où trouver des modèles 3D</h2>
          <button class="icone" aria-label="Fermer" @click="emit('fermer')">✕</button>
        </header>

        <p class="intro">Pas encore de fichier ? Ces catalogues en proposent des milliers.
          Télécharge le modèle au format <b>.stl</b>, puis dépose-le sur ton plateau.</p>

        <ul class="sites">
          <li v-for="s in SITES" :key="s.hote">
            <a :href="s.url" target="_blank" rel="noopener noreferrer">
              <span class="texte">
                <strong>{{ s.nom }} <small>{{ s.hote }}</small></strong>
                <span>{{ s.quoi }}</span>
              </span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6 M15 3h6v6 M10 14L21 3"
                      fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </a>
          </li>
        </ul>

        <p class="note">Ces sites ne sont pas les nôtres. Pense à regarder la licence du modèle : certaines
          interdisent l'usage commercial ou la revente de l'objet imprimé.</p>

        <footer>
          <button class="secondaire" @click="emit('fermer')">Fermer</button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.intro { margin: 0; font-size: 14px; }
.sites { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.sites a { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--bord);
  border-radius: 12px; background: var(--fond-carte); color: inherit; text-decoration: none;
  transition: border-color .15s, background .15s; }
.sites a:hover, .sites a:focus-visible { border-color: var(--accent); outline: none;
  background: color-mix(in srgb, var(--accent) 8%, var(--fond-carte)); }
.texte { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
.texte strong { display: flex; align-items: baseline; gap: 8px; color: var(--accent); }
.texte strong small { color: var(--discret); font-weight: 400; font-size: 12px; }
.texte > span { color: var(--discret); font-size: 13px; line-height: 1.45; }
.sites svg { flex: none; color: var(--discret); }
.sites a:hover svg, .sites a:focus-visible svg { color: var(--accent); }
.note { margin: 0; font-size: 12px; color: var(--discret); line-height: 1.5; }
</style>
