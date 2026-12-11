# Audit SEO — printable-3d.fr

Réalisé le 7 décembre 2026 sur le code de `web_printer_user/front` et sur le site en ligne
(`passerelle-printer-server.fly.dev`, qui sert exactement les mêmes fichiers que le domaine).

## Ce qui a été vérifié, et comment

| Vérification | Méthode | Résultat |
|---|---|---|
| DNS du domaine | DoH Google + Cloudflare, RDAP sur l'IP | `printable-3d.fr` et `www` → `37.16.15.12`, plage **Fly.io** (`NET-37-16-0-0-1`, handle `FLYIO`). Le domaine pointe bien sur l'app. |
| HTML réellement servi | `curl` sur l'app Fly | 3 202 octets, `<div id="app">` vide. **Zéro mot de contenu.** |
| Compression / cache | en-têtes HTTP | Brotli actif, `/assets` en `immutable, max-age=31536000`. Correct. |
| HTTPS | en-têtes | `strict-transport-security: max-age=31536000`, redirection 301 depuis HTTP. Correct. |
| robots.txt / sitemap.xml | HTTP 200 | Servis, bien formés. |
| URL inexistantes | `curl /page-qui-nexiste-pas` | **HTTP 200** + index.html. Soft 404. |
| Poids du JS | téléchargement du chunk d'entrée | 633 KB brut / 222 KB brotli, **contient `WebGLRenderer`** (three.js). |
| Galerie publique | `GET /api/client/galerie` | 4 projets clients réels, **aucun n'est indexable**. |

> Une limite : mon réseau (filtre Fortinet) intercepte `printable-3d.fr`, je n'ai donc pas pu
> interroger le domaine lui-même. Tous les constats « en ligne » viennent de l'app Fly, qui sert
> le même build. À confirmer d'un poste normal : `curl -I https://printable-3d.fr/`.

---

## État des correctifs (7 décembre 2026)

| Point | État |
|---|---|
| P0-1 contenu absent du HTML servi | **fait** — 1030 mots servis sur l'accueil, 0 avant |
| P0-2 accueil sans contenu, cannibalisation | **fait** — l'accueil est la page de contenu, l'atelier est sur `/atelier` |
| P0-3 soft 404 et doublons d'URL | **fait** |
| P0-4 trois noms d'hôte sans redirection | **fait** |
| P1-5 Search Console et Bing | Google : le site ressort dans les trois premiers sur « printable 3d », la propriété Search Console reste à confirmer ; Bing **à faire par toi** — index vide, voir plus bas |
| P1-6 three.js sur toutes les pages | **fait** — fichier d'entrée : 633 ko → 114 ko |
| P1-7 image de partage absente | **fait** |
| P1-8 FAQ non balisée | **fait** — FAQPage sur l'accueil, depuis la même source que le texte |
| P1-9 prix hors données structurées | **fait** — Offer à 0,20 €/g sur le Service |
| P1-10 liens internes faibles | **fait** — liens d'en-tête, présents dans le HTML servi |
| P1-11 sitemap et robots | **fait** — le plan du site est produit par le serveur, d'après le routeur |
| P1-12 fichier mort, en-tête `referrer` | **fait** pour le fichier ; `referrer` laissé tel quel, c'est un choix |
| P2-13 galerie invisible | **fait** — `/galerie` et une page par projet, rendues par le serveur |
| P2-14 page unique, longue traîne | **fait** — cinq pages, 690 à 950 mots chacune |
| P2-15 photos réelles | **outillage fait** — six emplacements prêts ; les photos sont à prendre |

Vingt-sept tests couvrent les règles d'adresses, la préfiguration, le balisage, les images et la galerie
(`serveur/test/site.test.js`) : sans eux, une page repasserait vide, deux pages finiraient par
s'annoncer pareil, le plan du site réclamerait une adresse qui répond 404, ou le prix annoncé aux
moteurs cesserait d'être celui de la page — sans que rien ne le signale. Suite complète :
**151 tests, tous au vert**.

Restent les deux points qui demandent ton compte ou ton jugement (P1-5 Search Console, `referrer`), les
photos à prendre (P2-15, tout le reste est prêt) et les liens entrants (P2-16). Le plus rentable
n'est plus technique : c'est le SIRET et l'adresse dans les mentions légales, puis la fiche Google
Business Profile.

---

## Réponse directe sur l'objectif « top 3 »

Il faut distinguer deux familles de requêtes, parce que l'écart d'effort est de un à cinquante.

**Hors d'atteinte à court et moyen terme** : « impression 3D en ligne », « service impression 3D »,
« impression 3D à la demande ». Ces résultats sont tenus par Hubs/Protolabs, 3DEXPERIENCE Make
(Dassault), Sculpteo, Materialise, doublés par les comparateurs All3DP et 3DNatives. Ce sont des
domaines de 10 à 25 ans, avec des milliers de liens entrants et des équipes SEO dédiées. Un domaine
neuf, sans historique ni lien entrant, avec une imprimante, n'y entre pas en 2027 — quel que soit le
travail fait sur la page. Viser ça, c'est garantir l'échec.

**Atteignable, et c'est là que se joue le top 3** :

1. **Le pack local.** Le bloc de résultats local affiche littéralement 3 établissements. Pour
   « impression 3d + ville », avec une fiche Google Business Profile renseignée et deux ou trois avis,
   le top 3 local est réaliste en quelques mois. C'est le levier le plus rentable du dossier. Il est
   **bloqué aujourd'hui** : le SIRET et l'adresse de l'entreprise ne sont renseignés nulle part. Les
   mentions « À compléter » qui le signalaient sont masquées depuis le 7 décembre (interrupteur dans
   `front/src/contenu/a-completer.js`) — masquées, pas remplies. Pas d'adresse ⇒ pas de fiche Google
   Business Profile ⇒ pas de pack local.
2. **La longue traîne en question.** « prix impression 3d au gramme », « tolérance ISO 2768-m FDM »,
   « le PLA résiste à quelle température », « imprimer une pièce de rechange introuvable »,
   « boîtier sur mesure pour carte électronique », « impression 3d à l'unité sans minimum de commande ».
   Faible volume chacune, mais intention d'achat forte, concurrence faible, et le site a déjà la matière
   pour y répondre — elle est juste enterrée dans les sections d'une seule page.
3. **Les moteurs de réponse** (AI Overviews, ChatGPT, Perplexity). Ils citent volontiers une source
   précise, chiffrée, vérifiable — ce que ce site est déjà. Mais ils **n'exécutent pas de JavaScript** :
   aujourd'hui ils ne voient rien du tout. Voir P0-1.

Et une remarque de fond : aucun travail technique ne compense l'absence de liens entrants et de signaux
de confiance. Sur un domaine neuf, la part du résultat qui vient du référencement « hors page »
(citations, annuaires du métier, mentions) est largement supérieure à celle qui vient des balises.

---

## P0 — Bloquants. Rien ne peut bien se classer avant ça.

### P0-1. Aucun contenu dans le HTML servi — **corrigé**

Le serveur renvoie le même `index.html` de 3,2 ko pour toutes les URL, avec un `<div id="app">` vide.
Tout le texte est construit par JavaScript dans le navigateur.

Concrètement, `/impression-3d` — la seule vraie page de contenu, 1 254 mots bien écrits — est servie
avec **zéro mot** :

```
$ curl -s https://…/impression-3d | sed -e 's/<[^>]*>//g' | grep -v '^\s*$'
(rien, à part le titre et le JSON-LD)
```

Google sait exécuter du JavaScript, mais en deuxième passe, avec un délai et un taux d'échec non nuls.
Bing, DuckDuckGo, Qwant et **tous les moteurs de réponse IA** ne l'exécutent pas ou très mal. Pour un
objectif top 3, c'est le handicap structurel numéro un.

**Fait — préfiguration au build, sans aucune dépendance nouvelle.** J'avais d'abord prévu Playwright ;
en regardant de près, `vue` embarque déjà `vue/server-renderer`. Node rend donc les pages lui-même, et
le projet garde ses quatre dépendances.

Le build est maintenant en trois temps (`front/package.json`) :

```
vite build                                   -> dist/       le site pour le navigateur
vite build --ssr src/entree-ssr.js           -> dist-ssr/   le même site, rendu par Node
node scripts/prefigurer.js                   -> dist/.prefigure/*.html
```

Résultat mesuré au build :

```
préfiguré  /                      18 ko  989 mots
préfiguré  /projets-iot           14 ko  625 mots
préfiguré  /cgv                   14 ko  1205 mots
préfiguré  /mentions-legales       8 ko  466 mots
préfiguré  /confidentialite       11 ko  666 mots
```

Trois détails qui comptent :

- Le code a été séparé en `src/app.js` (la fabrique, sans rien de propre au navigateur), `src/main.js`
  (le navigateur) et `src/entree-ssr.js` (Node). Le routeur est devenu une fabrique : en mémoire côté
  serveur, et un routeur neuf par rendu — partagé, il mélangerait les pages.
- Dans le navigateur, Vue **reprend** le HTML déjà là (`createSSRApp`) au lieu de le jeter pour le
  refaire, d'où aucun clignotement. `main.js` attend `routeur.isReady()` avant de monter, sans quoi Vue
  comparerait la page écrite à un composant pas encore chargé et referait tout.
- Le dossier `.prefigure` commence par un point : `express.static` ignore les fichiers cachés, donc
  aucune URL n'y mène. Le serveur y va directement (`serveur/src/api.js`).

Un effet de bord a dû être corrigé : quatre attributs `style="…"` des gabarits, jusque-là posés par
JavaScript, se sont retrouvés écrits en clair dans le HTML servi — où la politique de sécurité du
serveur (`style-src 'self'`) les refuse. Ils sont passés en CSS ; la politique reste stricte.

### P0-2. La page d'accueil n'a rien à indexer, et cannibalise la page de contenu — **corrigé**

`/` est l'atelier : une application WebGL dont le seul titre est un `<h1>` masqué hors écran
(`pages/Atelier.vue:147`). C'est la page qui reçoit tous les liens et toute la confiance du domaine,
et elle n'a pas une phrase à offrir.

Pire, elle entre en concurrence avec `/impression-3d` : titres et descriptions quasi identiques
(`index.html` et `router.js` servent tous deux « Impression 3D à la demande »). Les deux pages visent
la même requête, le crédit se partage, aucune ne gagne.

**Fait** : les rôles sont échangés. `/` sert la page de contenu, l'atelier est sur `/atelier`, et
`/impression-3d` y redirige en 301 — l'ancienne adresse est dans le sitemap et peut être en signet,
elle mène à la nouvelle plutôt que de disparaître. Tous les liens internes ont suivi (« Déposer mes
fichiers », « Retour à l'atelier » dans l'inscription, la vérification d'adresse et l'espace compte).

Conséquence visible : qui tape `printable-3d.fr` arrive sur la page qui explique, avec un appel
« Déposer mes fichiers » en évidence, et non plus directement sur le plateau 3D. C'est le changement
d'usage de ce lot — l'atelier reste à un clic, depuis l'en-tête de toutes les pages.

### P0-3. Soft 404 sur un espace d'URL infini — **corrigé**

Toutes ces URL renvoient **HTTP 200** avec la page d'accueil :

| URL | Attendu | Observé |
|---|---|---|
| `/page-qui-nexiste-pas` | 404 | **200** |
| `/Impression-3D` | 301 vers `/impression-3d` | **200** |
| `/impression-3d/` | 301 vers `/impression-3d` | **200** |
| `/index.html` | 301 vers `/` | **200** |
| `/impression-3d?x=1` | 301 ou canonique | 200 |

Le repli SPA (`serveur/src/api.js:615-617`) sert `index.html` pour tout, et le routeur Vue termine le
travail avec `{ path: '/:pathMatch(.*)*', redirect: '/' }` (`src/router.js`). Résultat : un nombre
illimité d'adresses qui répondent 200 avec le contenu de l'accueil. Google appelle ça « Soft 404 »,
le signale dans la Search Console, et gaspille le budget d'exploration à la place des vraies pages.

**Fait** : `serveur/src/api.js` ne sert plus `index.html` que pour les adresses déclarées dans
`router.js` ; tout le reste répond **404** avec `X-Robots-Tag: noindex`. La barre oblique finale, les
majuscules et `/index.html` font l'objet d'une redirection 301 (la requête `?…` est conservée), et
l'identifiant d'un devis n'est jamais passé en minuscules — il ne désignerait plus rien. Côté Vue, la
route attrape-tout n'envoie plus vers l'accueil : elle affiche une vraie page `Introuvable.vue`.

### P0-4. Trois noms d'hôte servent le même site, sans redirection — **corrigé**

| Hôte | État |
|---|---|
| `printable-3d.fr` | → Fly `37.16.15.12` |
| `www.printable-3d.fr` | → **même IP, même site, pas de redirection** |
| `passerelle-printer-server.fly.dev` | **200, même site**, canonique pointant ailleurs |

Aucune redirection d'hôte dans le code (vérifié dans `api.js`, `securite.js`, `index.js`). Le
commentaire de `index.html` mise tout sur la balise canonique — c'est un indice, pas une règle : Google
peut l'ignorer, et l'adresse `.fly.dev` reste explorable et indexable telle quelle.

**Fait** : un intergiciel en tête de `api.js` renvoie 301 vers `config.boutique.urlSite` dès que l'hôte
diffère. Jamais sur `/sante` ni `/api/` — la surveillance de Fly appelle `/sante` sur le nom interne de
la machine, et un 301 la ferait passer pour en panne. Jamais en développement non plus (adresse de
référence en `http://localhost`), ni pour un appel direct à `127.0.0.1`. La canonique reste.

---

## P1 — Technique et visibilité

### P1-5. Le site n'est pas déclaré dans la Search Console

Aucun fichier de vérification, aucune balise `google-site-verification`. Sans ça : aucune demande
d'indexation possible, aucun rapport de couverture, aucune donnée de requêtes. On travaille à l'aveugle.

La vérification par **enregistrement DNS TXT chez OVH** ne demande aucun script dans la page : elle est
donc compatible avec l'engagement « aucune mesure d'audience » des mentions légales (`MentionsLegales.vue:69`).

C'est la seule chose de cette liste que je ne peux pas faire à ta place — il faut ton compte Google et
l'accès à la zone DNS. Les étapes :

1. [search.google.com/search-console](https://search.google.com/search-console) → ajouter une propriété
   de type **Domaine**, saisir `printable-3d.fr`. Google donne une valeur `google-site-verification=…`.
2. Espace client OVH → *Noms de domaine* → `printable-3d.fr` → *Zone DNS* → ajouter une entrée **TXT**
   sur le sous-domaine vide, avec cette valeur. Propagation : quelques minutes à une heure.
3. Revenir sur la Search Console et valider. Une propriété de type Domaine couvre l'apex, le `www` et
   tous les sous-domaines d'un coup.
4. Dans *Sitemaps*, déclarer `https://printable-3d.fr/sitemap.xml`.
5. Même chose sur [Bing Webmaster Tools](https://www.bing.com/webmasters) — qui alimente aussi ChatGPT
   et Copilot — où l'on peut importer directement la propriété depuis la Search Console.

**Mesuré le 11 décembre 2026** : `site:printable-3d.fr` ne rend **aucun résultat** sur Bing ni sur
DuckDuckGo, alors que Google place le site dans les trois premiers sur « printable 3d ». Le site n'est
donc pas mal classé ailleurs — il est absent de l'index de Bing, et avec lui de DuckDuckGo, Ecosia,
Yahoo et Qwant, qui s'appuient tous dessus. Ce n'est pas un défaut technique : interrogé avec l'agent
de Bingbot, le serveur répond 200 avec le HTML complet, `robots.txt` autorise tout et déclare le plan
du site. Bing n'a simplement jamais été prévenu, et un domaine neuf sans lien entrant n'est pas
découvert tout seul. L'étape 5 ci-dessus est donc la plus rentable de cette liste.

**IndexNow — fait.** `scripts/indexnow.py` annonce les pages du plan du site à Bing, Yandex, Seznam et
Naver en un seul appel (aucun traceur, aucune donnée de visiteur). La clé est déposée à la racine du
site, comme le protocole l'exige — elle n'est pas secrète, c'est elle qui prouve que l'envoi vient du
propriétaire du domaine. À relancer après chaque déploiement qui change le contenu d'une page :

```
python scripts/indexnow.py          # depuis web_printer_user/front
python scripts/indexnow.py --liste  # voir ce qui partirait, sans rien envoyer
```

Premier envoi accepté (202) le 11 décembre 2026, 16 adresses. IndexNow accélère les mises à jour une
fois le site connu de Bing ; il ne remplace pas la vérification dans Bing Webmaster Tools.

### P1-6. three.js est téléchargé sur toutes les pages — **corrigé**

Le chunk d'entrée pèse 633 ko brut (222 ko brotli) et contient `WebGLRenderer` : `router.js` importe
`Atelier.vue` statiquement, qui importe `Plateau3D.vue`, qui importe `three`. Donc `/cgv` et
`/impression-3d` téléchargent le moteur 3D avant d'afficher leur premier mot.

**Correctif, une ligne** dans `src/router.js` :

```js
{ path: '/', name: 'atelier', component: () => import('./pages/Atelier.vue'), meta: ACCUEIL },
```

**Fait.** Mesuré après `npm run build` : le fichier d'entrée passe de **633 ko à 114 ko** (45 ko
compressés), et three.js part dans un fichier séparé de 476 ko chargé uniquement par `/`. Les pages de
contenu — celles qui doivent se classer — n'en téléchargent plus une ligne.

### P1-7. Aucune image de partage (`og:image`) — **corrigé**

Zéro occurrence dans le HTML servi. Un lien partagé sur WhatsApp, LinkedIn ou Slack n'affiche qu'une
vignette de texte — ça divise le taux de clic, et les partages sont précisément un des rares moyens
d'obtenir des liens quand on démarre. `twitter:card` est en `summary` faute d'image.

**Fait** : `public/og.png` (1200 × 630, 40 ko), produite par `scripts/og-image.py` — générée plutôt
que dessinée pour qu'un changement de texte ou de prix reste une modification de code relisible. Les
cinq balises sont dans `index.html`, `twitter:card` est passée en `summary_large_image`.

### P1-8. La FAQ n'est pas balisée — **corrigé**

L'accueil contient 6 vraies questions-réponses en `<details>` — exactement la forme d'un `FAQPage`.
Soyons net sur l'attente : depuis 2023 Google ne montre presque plus les résultats enrichis FAQ
(réservés aux sites gouvernementaux et de santé), donc **n'attends pas d'accordéon dans les résultats**.
L'intérêt est ailleurs : les moteurs de réponse IA s'appuient massivement sur ce balisage, et il
clarifie le sujet de la page.

**Fait, avec une précaution qui compte plus que le balisage lui-même.** Google exige que le balisage dise
ce que la page montre ; un écart est une faute. Les questions ont donc été sorties du gabarit dans
`src/contenu/questions.js`, et deux lecteurs s'en servent : la page, qui les affiche, et le `FAQPage`,
que les moteurs lisent. Le texte n'existe qu'une fois — il ne peut pas diverger. Un test compare malgré
tout, à chaque exécution, les questions affichées et les questions balisées, mot pour mot.

Le `FAQPage` ne vaut que pour l'accueil : `src/donnees-structurees.js` le pose à la préfiguration et à
la navigation, et le retire quand on passe sur une autre page — une FAQPage sur les CGV décrirait une
page qui ne pose aucune question. Vérifié dans le navigateur.

### P1-9. Le prix n'est pas dans les données structurées — **corrigé**

Le `Service` du JSON-LD n'avait ni `offers` ni `priceSpecification`, alors que la page affiche 0,20 €/g
et quatre paliers de livraison.

**Fait** : une `Offer` avec une `UnitPriceSpecification` à `0.20` EUR pour une `referenceQuantity` d'un
gramme (`unitCode: "GRM"`), et une description qui précise que la livraison s'ajoute. Le prix vient de
`serveur/src/config.js` (`prixGrammeCts: 20`), vérifié à la source, et un test refuse de passer si le
balisage et le texte affiché cessent de dire la même chose.

### P1-10. Liens internes vers les pages de contenu : trop faibles — **corrigé**

Les liens existent (`Atelier.vue:315-316` vers `/impression-3d` et `/projets-iot`), mais ils sont au
fond d'un panneau repliable, construits par JavaScript, dans un bloc de liens de pied de page. L'en-tête
ne contient que la marque et le compte. Les deux pages qui doivent se classer ne reçoivent donc qu'un
lien faible depuis la page la plus forte du site.

**Fait** : l'en-tête porte maintenant « Projets IoT » en texte et l'appel « Déposer mes fichiers »,
sur toutes les pages, et le pied de page relie l'atelier et les pages légales. Comme les pages
publiques sont préfigurées, ces liens sont dans le HTML servi — un lien construit par JavaScript ne
relie rien pour un moteur qui ne l'exécute pas. Un test le vérifie.

### P1-11. Détails du sitemap et de robots.txt — **corrigé**, sauf la génération

- `/inscription` est dans le sitemap : un formulaire de 39 lignes, rien à classer. À retirer, et à
  passer en `noindex`.
- `/connexion` est indexable alors que `/compte`, `/devis/`, `/merci` sont bien exclus. À ajouter au
  `Disallow`.
- Les `lastmod` sont saisis à la main : ils vont se périmer en silence. À générer au build depuis
  `router.js`, avec le sitemap lui-même. **Fait, en entier.** `public/sitemap.xml` n'existe plus. Le
  plan du site est produit par le serveur à partir d'une seule source : les routes elles-mêmes. Chaque
  route de `front/src/router.js` porte, à côté de son titre et de sa description, la date de sa
  dernière mise à jour ; `planDesPages()` en tire la liste, la préfiguration l'écrit dans
  `dist/.prefigure/pages.json`, et le serveur la lit au démarrage. La galerie s'y ajoute au moment de
  servir le fichier.
- **Et surtout, les trois listes à la main ont disparu.** Les mêmes adresses étaient recopiées à trois
  endroits — le routeur Vue, la liste `PAGES` du serveur, `sitemap.xml` — chacun avec son commentaire
  « à tenir à jour avec les autres ». Une page ajoutée à l'une et oubliée dans les autres répondait
  404, ou arrivait vide, ou n'était annoncée nulle part, sans que rien ne le signale. Ajouter cinq
  pages d'un coup rendait la chose certaine : elles sont donc toutes déduites du routeur, et un test
  vérifie que tout ce que le plan du site annonce répond bien 200 et n'est pas marqué `noindex`.
- `/atelier` **sort du plan du site**. C'est une application : la page servie n'a rien à lire, elle
  porterait donc le titre et la description de l'accueil — deux adresses qui s'annoncent pareil, très
  exactement le défaut que P0-2 a corrigé. Elle reste atteignable depuis l'en-tête et le pied de
  chaque page ; le plan du site n'a pas à la réclamer.

**Fait** : `/inscription` est sorti du sitemap, et `/connexion` comme `/inscription` reçoivent un
en-tête `X-Robots-Tag: noindex` du serveur. Un en-tête plutôt qu'une interdiction dans `robots.txt` :
interdire l'exploration empêcherait justement de lire la consigne, et l'adresse pourrait quand même
ressortir, nue.

### P1-12. Deux points mineurs — **traités**

- `<meta name="referrer" content="no-referrer">` : ce n'est pas un facteur de classement, mais les
  sites vers lesquels tu pointes ne verront jamais d'où vient la visite, et toi non plus le jour où tu
  voudras mesurer quoi que ce soit. `strict-origin-when-cross-origin` est le compromis habituel. À
  garder tel quel si la confidentialité prime — c'est un choix, pas une erreur.
- `src/pages/PageLegale.vue` : fichier de 0 octet, non routé. **Supprimé.**

---

## P2 — Contenu : c'est là que se gagne le top 3

### P2-13. La galerie est le meilleur contenu du site, et elle était invisible — **corrigé**

`GET /api/client/galerie` renvoie 4 projets clients réels : « panda roux amovible », « keychain with C »,
« butée pente pad ventilateur », « DRAGON 3D ». Du contenu unique, de première main, avec des chiffres
vrais (poids, durée, dimensions, prix matière) — exactement ce que Google récompense. Et il est
**entièrement invisible pour les moteurs** : rendu par JavaScript dans un panneau qui s'ouvre par une
flèche, sans route, sans URL.

**Correctif, et c'est l'investissement le plus rentable du dossier** : une route `/galerie` plus une
page par projet (`/galerie/:slug`), préfigurées comme les autres, avec le titre, le pseudonyme de
l'auteur, les dimensions, le poids, la durée d'impression, l'aperçu 3D et un appel « faire imprimer la
même pièce ». Balisage `CreativeWork` ou `Product`. Seules les données déjà publiques dans la galerie
y figurent.

C'est le seul moteur de contenu qui grandit tout seul : chaque commande publiée ajoute une page
indexable, sans rien écrire.

**Fait.** Ce qui existe maintenant :

- `/galerie` : la liste, en texte. Pour chaque projet : titre, pseudonyme de l'auteur, nombre de
  pièces, taille de la plus grande, poids, durée d'impression, prix de la matière. Les chiffres
  viennent de la découpe, rien n'est arrondi.
- `/galerie/<identifiant>` : une page par projet, avec son propre `<title>` (« <titre>, imprimé en
  3D »), sa propre description (les chiffres du projet), sa propre adresse de référence, et un
  balisage `CreativeWork` — auteur, date de publication, matière, dimensions, poids. Pas `Product` :
  un projet n'est pas un article en vente, et un balisage `Product` sans prix ni disponibilité serait
  faux. Ni note, ni avis : il n'y en a pas.
- Un projet retiré par son auteur, ou dont la commande a été remboursée, répond **404** avec
  `X-Robots-Tag: noindex`, et sort du plan du site. Pas de page fantôme qui répond 200.
- Le bouton « Ouvrir dans l'atelier » mène à `/atelier?projet=<identifiant>` : les pièces arrivent
  directement sur le plateau, sans passer par le panneau.
- La galerie est liée depuis l'en-tête, le pied de page, deux endroits de l'accueil et le panneau de
  l'atelier — en texte, dans le HTML servi.

**Comment c'est rendu.** Le contenu vient de la base : ces deux pages ne peuvent pas être écrites une
fois pour toutes au build comme les autres. Le serveur les rend à la demande, avec exactement le même
code que la préfiguration (`front/src/entree-ssr.js`, compilé dans `dist-ssr/`) — une seule façon
d'écrire une page. Les projets sont déposés dans la page dans un bloc `<script type="application/json">`
(pas un script exécuté : la politique de sécurité du site refuse celui-là, et des données n'ont pas à
être du code), que le navigateur reprend tel quel : aucun aller-retour supplémentaire à l'arrivée.

**Un point à connaître avant d'ouvrir la boutique** : ces pages sont publiques et destinées à être
indexées. Le pseudonyme de l'auteur, le titre qu'il a choisi et les caractéristiques de sa pièce
peuvent donc ressortir dans une recherche Google, et y rester quelque temps même après qu'il a retiré
son projet (le temps que Google repasse). Les CGV (article 9) et les mentions légales (article 5) le
disent déjà, mais la case « publier dans la galerie » devrait le dire aussi, en clair, au moment du
clic. Un auteur peut retirer son projet à tout moment : la page répond alors 404 immédiatement.

### P2-14. Éclater la page unique en pages de longue traîne — **fait**

`/impression-3d` répond déjà très bien à cinq ou six questions distinctes — mais dans des sections
d'une seule page, qui ne peut se classer que sur une requête principale. Chaque section mérite sa page,
liée depuis celle-ci :

| Page à créer | Requête visée | Matière déjà écrite |
|---|---|---|
| `/prix-impression-3d` | « prix impression 3d au gramme » | section « Combien ça coûte » |
| `/precision-impression-3d` | « tolérance ISO 2768-m », « précision FDM » | section « Quelle précision attendre » |
| `/pla-impression-3d` | « le PLA résiste à quelle température » | section « La matière » |
| `/pieces-de-rechange-3d` | « pièce de rechange introuvable imprimée » | bloc « Pièces de rechange » |
| `/boitier-sur-mesure-3d` | « boîtier carte électronique sur mesure » | bloc « Boîtiers sur mesure » |

**Fait.** Les cinq pages existent, aux adresses prévues, et elles sont servies écrites :

| Page | Mots servis | Ce qu'elle apporte que l'accueil n'a pas |
|---|---|---|
| `/prix-impression-3d` | 860 | ce qui est compté dans le poids (supports et bordure compris), l'effet du remplissage, le calcul de la livraison pas à pas, quatre exemples chiffrés, la franchise de TVA, les trois cas de remboursement |
| `/precision-impression-3d` | 950 | les réglages réels de la machine un par un, ce que le procédé ajoute et qu'aucun réglage n'enlève, pourquoi les perçages sortent petits, cinq règles de conception |
| `/pla-impression-3d` | 806 | les températures, la tenue à la fatigue, le soleil, l'étanchéité, le refus du contact alimentaire et ses trois raisons, ce que « biodégradable » veut dire vraiment |
| `/pieces-de-rechange-3d` | 727 | ce qui marche et ce qui ne marche pas, où trouver le fichier, comment mesurer et prévoir le jeu, la question des droits |
| `/boitier-sur-mesure-3d` | 688 | les cotes qui décident du résultat, les vis et les inserts, la chaleur, l'impression des deux moitiés ensemble |

**Le point qui décide de tout : ces pages ne répètent pas l'accueil.** Un sujet traité deux fois sur
deux adresses, ce sont deux pages qui se disputent la même recherche et n'en gagnent aucune — c'est
exactement ce que `/impression-3d` faisait contre l'accueil avant P0-2. L'accueil garde donc son
résumé, chiffres et tableaux compris, et renvoie vers la page qui traite le sujet en entier ; celle-ci
part de là et va plus loin. Un test interdit que deux pages du plan du site aient le même titre ou la
même description.

Chaque chiffre vient du code ou du profil réel de la machine (`serveur/src/config.js`,
`serveur/orca/kobra3/*.json`, `serveur/src/db-boutique.js`) : buse de 0,4 mm, couches de 0,20 mm, trois
périmètres, cinq couches dessus et quatre dessous, remplissage gyroïde à 15 %, supports arborescents
dès 30°, bordure de 8 mm, compensation de patte d'éléphant de 0,15 mm, PLA à 210 °C sur plateau à
60 °C. C'est de l'information que personne d'autre ne peut copier, parce qu'elle décrit cette
machine-ci.

Liens internes : les cinq pages sont dans le pied de page, donc à un clic de n'importe où ; l'accueil
y mène depuis les sections concernées et depuis deux de ses blocs d'exemples ; et elles se renvoient
entre elles (le prix vers la précision, la précision vers le PLA, les pièces de rechange vers le prix
et le PLA, le boîtier vers le PLA et les projets IoT).

### P2-15. Photos réelles — outillage fait, photos à prendre

Les illustrations du site sont des SVG dessinés : propres, légers, mais génériques — aucun ne prouve
qu'une machine existe. Une photo d'une pièce sortie de cette Kobra 3 est une image que personne
d'autre au monde n'a : elle est indexable dans Google Images, qui amène ses propres visiteurs, et
c'est un signal d'expérience vécue, le premier E de E-E-A-T.

C'est la seule tâche de cet audit que je ne peux pas faire à ta place : il faut la machine et les
pièces. Tout le reste est donc prêt : il ne reste qu'à photographier.

**Les six emplacements qui attendent une photo**, déjà posés dans les pages :

| nom | page | ce qui vaut la peine d'être montré |
| --- | --- | --- |
| `plateau` | accueil, en haut | une pièce finie sur le plateau, la buse au-dessus — c'est la première image de la page la plus importante |
| `mesure` | `/precision-impression-3d` | un pied à coulisse posé sur une cote, le chiffre lisible |
| `couches` | `/precision-impression-3d` | un gros plan de côté : on doit voir les couches de 0,2 mm |
| `pla` | `/pla-impression-3d` | une pièce en PLA et la bobine, ou deux couleurs côte à côte |
| `rechange` | `/pieces-de-rechange-3d` | la pièce cassée à côté de celle qui la remplace — l'image qui explique la page en une seconde |
| `boitier` | `/boitier-sur-mesure-3d` | un boîtier ouvert avec sa carte dedans |

**Comment en ajouter une** (c'est volontairement court) :

1. photographie la pièce, nomme le fichier d'après l'emplacement : `couches.jpg` ;
2. `python scripts/photos.py <le dossier où sont tes photos>` ;
3. décris-la dans `front/src/contenu/photos.js`, sous le même nom ;
4. `npm run build`.

Le détail est en tête de `front/src/contenu/photos.js`, et rien n'oblige à les faire toutes : chaque
emplacement vide reste vide, la page se lit sans lui.

Ce que l'outillage fait pour toi, et qui compte :

* **il efface les métadonnées.** Une photo de téléphone porte le plus souvent les coordonnées GPS de
  l'endroit où elle a été prise — ici l'atelier, c'est-à-dire un domicile. Les publier serait très
  difficile à rattraper ;
* **il produit deux largeurs** (800 et 1600 px) en WebP, et le navigateur prend celle qui correspond à
  son écran : un téléphone ne télécharge pas l'image prévue pour un grand écran. Une photo trop petite
  n'est jamais agrandie, et chaque fichier porte sa largeur vraie — c'est ce chiffre que le navigateur
  lit pour choisir ;
* **il écrit les dimensions** que la balise `<img>` porte, pour que la page ne saute pas au moment où
  l'image arrive : c'est le décalage de mise en page que Google mesure (CLS), et il se paie sur le
  classement de la page entière ;
* **le plan du site annonce chaque photo avec sa page** (extension image de sitemaps.org), relevée sur
  le HTML rendu — donc jamais fausse ;
* **une photo sans texte alternatif arrête le build.** Pas de publication d'image muette, ni par
  distraction ni par précipitation.

Deux refus assumés. Pas d'image de banque : une photo achetée dirait le contraire de ce qu'une photo
est censée prouver. Et aucune photo fabriquée pour la démonstration n'a été laissée dans le dépôt —
les images qui ont servi à éprouver la chaîne ont été effacées, `public/photos/` est vide.

### P2-16. Liens entrants : le chantier qu'on ne peut pas éviter

Rien ne remplace ça sur un domaine neuf. Pistes concrètes et honnêtes, pas d'achat de liens :
l'annuaire des prestataires de **3DNatives**, la liste des services français d'**All3DP**, les annuaires
locaux et la CCI, les communautés d'impression 3D francophones (en participant, pas en se plaçant), et
la page `/projets-iot` comme pièce de portfolio citable.

---

## Ordre d'exécution proposé

**Semaine 1 — débloquer** : P1-6 (une ligne), P0-4 (redirection d'hôte), P0-3 (404 et 301),
P1-5 (Search Console + Bing par DNS), P1-7 (`og:image`), P1-11, P1-12.

**Semaines 2-3 — rendre lisible** : P0-1 (préfiguration Playwright), P0-2 (échange accueil/contenu),
P1-10 (liens d'en-tête), P1-8 et P1-9 (balisage FAQ et prix).

**À partir du mois 2 — gagner des positions** : SIRET et adresse dans les mentions légales puis fiche
Google Business Profile (c'est la voie la plus courte vers un vrai top 3), ~~P2-13 (galerie indexable)~~,
~~P2-14 (pages de longue traîne)~~, ~~P2-15 (outillage photos)~~ — les photos quand tu les auras —,
P2-16 (liens) en continu.

## Ce que cet audit ne promet pas

Aucune position n'est garantie, par personne. Les corrections P0 et P1 sont des conditions nécessaires :
sans elles le site ne peut pas se classer du tout. Elles ne sont pas suffisantes. Les délais réalistes,
une fois tout fait : premières positions sur la longue traîne en 2 à 4 mois, pack local en 3 à 6 mois
après la création de la fiche, rien d'atteignable sur les requêtes génériques du métier.
