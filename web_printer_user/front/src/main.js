// Entrée du site dans le navigateur.
import './style.css';
import { creerApp } from './app.js';
import { useSession } from './stores/session.js';

const conteneur = document.querySelector('#app');
// Les pages publiques sont préfigurées au build (scripts/prefigurer.js) : leur HTML est déjà là quand
// ce script s'exécute. Les autres (atelier, espace compte) arrivent vides, et sont rendues ici.
// Pages rendues par le serveur (galerie) : il y dépose les données qu'il a utilisées, pour que Vue
// reparte du même état et retrouve le HTML en place, sans rappeler l'API.
const brut = document.getElementById('precharge');
const precharge = brut ? JSON.parse(brut.textContent) : null;
const { app, routeur } = creerApp({ hydrater: conteneur.hasChildNodes(), precharge });

// pages réservées aux clients connectés : retour à la connexion, puis à la page demandée
routeur.beforeEach(async (vers) => {
  if (!vers.meta.connecte) return true;
  const session = useSession();
  if (!session.charge) await session.charger();
  return session.client ? true : { path: '/connexion', query: { suite: vers.fullPath } };
});

// attendre que la première page soit résolue : sans ça, Vue reprendrait un HTML préfiguré en face d'un
// composant pas encore chargé, constaterait que rien ne correspond, et referait tout
routeur.isReady().then(() => app.mount(conteneur));
