import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// En développement, /api est relayé vers le serveur (par défaut celui qui tourne sur ce PC, port 3000).
// En production, le site est servi par le serveur lui-même : même adresse, aucun relais.
export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: process.env.API || 'http://127.0.0.1:3000', changeOrigin: false } },
  },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  // Rendu par Node (vite build --ssr, voir src/entree-ssr.js) : Vue, le routeur et Pinia sont mis
  // DANS le paquet au lieu d'être importés. Le serveur en ligne charge ce fichier (il rend les pages
  // de la galerie à la demande) et n'a pas les dépendances du site installées : laissées dehors, elles
  // seraient introuvables et la page partirait vide.
  ssr: { noExternal: true },
});
