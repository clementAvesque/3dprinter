'use strict';
// Tables de la boutique (site client) : voir web_printer_user/CONCEPTION.md, section « MLD ».
// Toutes les dates sont en millisecondes (Date.now()), tous les montants en centimes entiers.
// Les comptes clients sont séparés des comptes admin (table utilisateurs) : une session client ne
// donne jamais accès à l'API admin.

// L'identifiant interne d'une imprimante est celui dont l'agent se sert à la maison, et le profil de
// découpe porte le nom du modèle : ni l'un ni l'autre n'a à sortir d'ici. Le site ne voit que
// `id_public` et un nom sans marque — le plateau et la buse sont ce qui intéresse un client, la machine
// qui les porte ne le regarde pas.
const IMPRIMANTES_DEFAUT = [
  { id: 'kobra-1', public: 'fdm-1', nom: 'Imprimante FDM', x: 250, y: 250, z: 260, buse: 0.4, profil: 'kobra3' },
];

// Plaques (table lots) : un plateau imprimé d'un coup. Étape 1 : une plaque par devis d'une commande validée ;
// étape 2 : plusieurs commandes fusionnées sur une plaque (d'où lot_pieces, pièce par pièce).
//   a_envoyer -> a_faire (gcode dans « a_faire/ » de l'imprimante) -> en_impression -> imprimee (à valider)
//   -> validee (rangée dans « imprimees/ ») ; ratée : retour à a_faire ; annulee : commande remboursée
const SCHEMA_PLAQUES = `
    CREATE TABLE IF NOT EXISTS lots (
      id              INTEGER PRIMARY KEY,
      imprimante_id   TEXT NOT NULL REFERENCES imprimantes(id),
      proprete_mm     REAL NOT NULL CHECK (proprete_mm IN (0.2, 0.4)),
      statut          TEXT NOT NULL DEFAULT 'a_envoyer' CHECK (statut IN (
                        'a_envoyer', 'a_faire', 'en_impression', 'imprimee', 'validee', 'annulee')),
      gcode_chemin    TEXT,                                -- gcode sur le serveur (celui du devis à l'étape 1)
      fichier_machine TEXT,                                -- nom sur l'imprimante : a_faire/P0007_... puis imprimees/...
      rangement       TEXT,                                -- déplacement vers imprimees/ pas encore fait (agent absent)
      duree_s         INTEGER,
      tentatives      INTEGER NOT NULL DEFAULT 0,
      erreur          TEXT,
      cree_le         INTEGER NOT NULL,
      envoye_le       INTEGER,
      lance_le        INTEGER,
      fini_le         INTEGER,
      valide_le       INTEGER,
      valide_par      INTEGER REFERENCES utilisateurs(id)
    );
    CREATE INDEX IF NOT EXISTS lots_statut ON lots(statut);

    CREATE TABLE IF NOT EXISTS lot_pieces (
      id               INTEGER PRIMARY KEY,
      lot_id           INTEGER NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
      devis_piece_id   INTEGER NOT NULL REFERENCES devis_pieces(id),
      quantite         INTEGER NOT NULL,
      remplissage_pct  INTEGER NOT NULL,                   -- repris du devis : réglage par objet dans Orca
      couches_surface  INTEGER NOT NULL,
      pos_x_mm         REAL,
      pos_y_mm         REAL
    );
    CREATE INDEX IF NOT EXISTS lot_pieces_lot ON lot_pieces(lot_id);
    CREATE INDEX IF NOT EXISTS lot_pieces_piece ON lot_pieces(devis_piece_id);`;

// texte UTF-8 lu par erreur en latin1 (« Ã© » pour « é ») -> texte d'origine ; sinon inchangé
function reparerNom(nom) {
  if (!/[\u0080-ÿ]/.test(nom) || /[^\u0000-ÿ]/.test(nom)) return nom;
  const utf8 = Buffer.from(nom, 'latin1').toString('utf8');
  return utf8.includes('�') ? nom : utf8;
}

function schemaBoutique(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clients (
      id             INTEGER PRIMARY KEY,
      email          TEXT NOT NULL UNIQUE COLLATE NOCASE,
      hash           TEXT NOT NULL,                       -- Argon2id
      nom            TEXT NOT NULL,
      email_verifie  INTEGER NOT NULL DEFAULT 0,
      actif          INTEGER NOT NULL DEFAULT 1,
      cree_le        INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions_client (
      id          TEXT PRIMARY KEY,                       -- SHA-256 du jeton (jamais stocké en clair)
      client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      csrf        TEXT NOT NULL,
      cree_le     INTEGER NOT NULL,
      vu_le       INTEGER NOT NULL,
      ip          TEXT,
      agent_nav   TEXT
    );
    CREATE INDEX IF NOT EXISTS sessions_client_client ON sessions_client(client_id);

    -- vérification de l'e-mail et lien éphémère « mot de passe oublié » (usage unique)
    CREATE TABLE IF NOT EXISTS jetons_email (
      id          TEXT PRIMARY KEY,                       -- SHA-256 du jeton envoyé par e-mail
      client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      type        TEXT NOT NULL CHECK (type IN ('verification', 'mot_de_passe')),
      cree_le     INTEGER NOT NULL,
      expire_le   INTEGER NOT NULL,
      utilise_le  INTEGER
    );
    CREATE INDEX IF NOT EXISTS jetons_email_client ON jetons_email(client_id, type);

    CREATE TABLE IF NOT EXISTS adresses (
      id           INTEGER PRIMARY KEY,
      client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      nom_complet  TEXT NOT NULL,
      ligne1       TEXT NOT NULL,
      ligne2       TEXT,
      code_postal  TEXT NOT NULL,
      ville        TEXT NOT NULL,
      pays         TEXT NOT NULL DEFAULT 'FR',
      telephone    TEXT,
      cree_le      INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS adresses_client ON adresses(client_id);

    -- id : même identifiant que la machine de l'agent, interne et jamais servi au client
    -- id_public : le seul que le site connaisse (src/boutique.js, imprimantePublique)
    CREATE TABLE IF NOT EXISTS imprimantes (
      id            TEXT PRIMARY KEY,
      id_public     TEXT UNIQUE,
      nom           TEXT NOT NULL,
      plateau_x_mm  INTEGER NOT NULL,
      plateau_y_mm  INTEGER NOT NULL,
      plateau_z_mm  INTEGER NOT NULL,
      buse_mm       REAL NOT NULL,
      profil_orca   TEXT NOT NULL,
      disponible    INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS fichiers_stl (
      id             INTEGER PRIMARY KEY,
      client_id      INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      nom_origine    TEXT NOT NULL,
      chemin         TEXT NOT NULL,                       -- relatif au dossier de données, compressé (gzip)
      taille_octets  INTEGER NOT NULL,                    -- taille d'origine
      sha256         TEXT NOT NULL,
      triangles      INTEGER NOT NULL,
      dim_x_mm       REAL NOT NULL,
      dim_y_mm       REAL NOT NULL,
      dim_z_mm       REAL NOT NULL,
      volume_mm3     REAL,
      cree_le        INTEGER NOT NULL,
      expire_le      INTEGER NOT NULL                     -- 30 j ; repoussé à 2 ans quand il entre dans une commande payée
    );
    CREATE INDEX IF NOT EXISTS fichiers_stl_client ON fichiers_stl(client_id);
    CREATE INDEX IF NOT EXISTS fichiers_stl_expire ON fichiers_stl(expire_le);

    CREATE TABLE IF NOT EXISTS devis (
      id                INTEGER PRIMARY KEY,
      client_id         INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      imprimante_id     TEXT NOT NULL REFERENCES imprimantes(id),
      remplissage_pct   INTEGER NOT NULL CHECK (remplissage_pct BETWEEN 5 AND 100),
      couches_surface   INTEGER NOT NULL CHECK (couches_surface BETWEEN 2 AND 10),
      proprete_mm       REAL NOT NULL CHECK (proprete_mm IN (0.2, 0.4)),
      statut            TEXT NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente', 'decoupe', 'pret', 'erreur')),
      erreur            TEXT,
      gcode_chemin      TEXT,                              -- gcode du devis seul (30 j après la fin de la commande)
      poids_g           REAL,
      duree_s           INTEGER,
      nb_couches        INTEGER,
      prix_matiere_cts  INTEGER,
      livraison_cts     INTEGER,
      cree_le           INTEGER NOT NULL,
      decoupe_le        INTEGER
    );
    CREATE INDEX IF NOT EXISTS devis_client ON devis(client_id);
    CREATE INDEX IF NOT EXISTS devis_statut ON devis(statut);

    CREATE TABLE IF NOT EXISTS devis_pieces (
      id            INTEGER PRIMARY KEY,
      devis_id      INTEGER NOT NULL REFERENCES devis(id) ON DELETE CASCADE,
      fichier_id    INTEGER NOT NULL REFERENCES fichiers_stl(id),
      quantite      INTEGER NOT NULL CHECK (quantite BETWEEN 1 AND 50),
      pos_x_mm      REAL,
      pos_y_mm      REAL,
      rotation_deg  REAL NOT NULL DEFAULT 0,
      poids_g       REAL
    );
    CREATE INDEX IF NOT EXISTS devis_pieces_devis ON devis_pieces(devis_id);
    CREATE INDEX IF NOT EXISTS devis_pieces_fichier ON devis_pieces(fichier_id);

    CREATE TABLE IF NOT EXISTS commandes (
      id                    INTEGER PRIMARY KEY,
      client_id             INTEGER NOT NULL REFERENCES clients(id),
      devis_id              INTEGER NOT NULL UNIQUE REFERENCES devis(id),
      statut                TEXT NOT NULL DEFAULT 'en_attente_paiement' CHECK (statut IN (
                              'en_attente_paiement', 'abandonnee', 'payee', 'validee', 'dans_un_lot',
                              'en_impression', 'suspendue', 'imprimee', 'expediee', 'livree', 'remboursee')),
      livraison_nom         TEXT NOT NULL,
      livraison_adresse     TEXT NOT NULL,                 -- copie figée (JSON) de l'adresse
      sous_total_cts        INTEGER NOT NULL,
      livraison_cts         INTEGER NOT NULL,
      total_cts             INTEGER NOT NULL,
      stripe_session_id     TEXT UNIQUE,
      stripe_paiement_id    TEXT,
      valide_par            INTEGER REFERENCES utilisateurs(id),
      motif_refus           TEXT,
      cree_le               INTEGER NOT NULL,
      paye_le               INTEGER,
      validation_limite_le  INTEGER,                       -- paye_le + 10 jours
      valide_le             INTEGER,
      envoi_limite_le       INTEGER,                       -- valide_le + 2 mois
      suspendue_le          INTEGER,
      rembourse_le          INTEGER,
      rembourse_par         TEXT CHECK (rembourse_par IN ('admin', 'auto_validation', 'auto_envoi')),
      expedie_le            INTEGER,
      numero_suivi          TEXT
    );
    CREATE INDEX IF NOT EXISTS commandes_client ON commandes(client_id);
    CREATE INDEX IF NOT EXISTS commandes_statut ON commandes(statut);

    -- devis d'une commande (commande groupée : plusieurs devis payés ensemble, une seule livraison).
    -- commandes.devis_id garde le premier devis ; un devis n'appartient qu'à une commande.
    CREATE TABLE IF NOT EXISTS commande_devis (
      commande_id  INTEGER NOT NULL REFERENCES commandes(id) ON DELETE CASCADE,
      devis_id     INTEGER NOT NULL UNIQUE REFERENCES devis(id),
      PRIMARY KEY (commande_id, devis_id)
    );
    CREATE TRIGGER IF NOT EXISTS commande_devis_premier AFTER INSERT ON commandes BEGIN
      INSERT OR IGNORE INTO commande_devis (commande_id, devis_id) VALUES (NEW.id, NEW.devis_id);
    END;
    -- commandes d'avant les commandes groupées
    INSERT OR IGNORE INTO commande_devis (commande_id, devis_id) SELECT id, devis_id FROM commandes;

    CREATE TABLE IF NOT EXISTS factures (
      id           INTEGER PRIMARY KEY,
      commande_id  INTEGER NOT NULL UNIQUE REFERENCES commandes(id),
      numero       TEXT NOT NULL UNIQUE,                   -- suite sans trou par année : 2026-000123
      total_cts    INTEGER NOT NULL,
      pdf_chemin   TEXT,
      emise_le     INTEGER NOT NULL
    );

    -- webhooks Stripe déjà traités : un même événement n'est jamais appliqué deux fois
    CREATE TABLE IF NOT EXISTS evenements_stripe (
      id           TEXT PRIMARY KEY,
      commande_id  INTEGER REFERENCES commandes(id),
      type         TEXT NOT NULL,
      recu_le      INTEGER NOT NULL
    );

    -- rappels e-mail envoyés à l'admin avant chaque échéance (jamais deux fois le même)
    CREATE TABLE IF NOT EXISTS rappels (
      id           INTEGER PRIMARY KEY,
      commande_id  INTEGER NOT NULL REFERENCES commandes(id) ON DELETE CASCADE,
      echeance     TEXT NOT NULL CHECK (echeance IN ('validation', 'envoi')),
      palier       TEXT NOT NULL CHECK (palier IN ('moitie', 'quart', 'j5', 'j2', 'depasse')),
      prevu_le     INTEGER NOT NULL,
      envoye_le    INTEGER,
      UNIQUE (commande_id, echeance, palier)
    );

    ${SCHEMA_PLAQUES}
  `);

  // ancienne table des lots (avant les plaques) : jamais utilisée, recréée si elle est vide
  const ancienne = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'lots'").get()?.sql || '';
  if (!ancienne.includes("'a_envoyer'")) {
    const vide = db.prepare('SELECT (SELECT count(*) FROM lots) + (SELECT count(*) FROM lot_pieces) n').get().n === 0;
    if (vide) db.exec(`DROP TABLE lot_pieces; DROP TABLE lots; ${SCHEMA_PLAQUES}`);
    else console.error('[base] table lots ancienne et non vide : plaques désactivées tant qu\'elle n\'est pas migrée');
  }

  // colonnes ajoutées après la mise en ligne (bases existantes : ajoutées au démarrage)
  const ajouterColonne = (table, colonne, type) => {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === colonne)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${colonne} ${type}`);
    }
  };
  ajouterColonne('devis', 'decoupe_debut_le', 'INTEGER');     // début de la découpe : barre de progression du client
  ajouterColonne('devis_pieces', 'echelle', 'REAL NOT NULL DEFAULT 1');   // multiplicateur de taille (STL en mètres...)

  // plaque à moitié réussie : les pièces ratées repartent sur une plaque de reprise. Elle est découpée par Orca
  // à travers un devis interne (reprise = 1 : jamais montré au client) dont chaque pièce pointe vers la pièce
  // d'origine (origine_id) ; la plaque de reprise reprend les pièces d'origine (lot_pieces), donc la même commande.
  ajouterColonne('devis', 'reprise', 'INTEGER NOT NULL DEFAULT 0');
  ajouterColonne('devis_pieces', 'origine_id', 'INTEGER');
  ajouterColonne('lots', 'reprise_de', 'INTEGER');               // plaque d'où viennent les pièces à refaire
  ajouterColonne('lots', 'devis_reprise_id', 'INTEGER');         // devis interne qui la découpe (gcode attendu)
  ajouterColonne('lot_pieces', 'ratees', 'INTEGER NOT NULL DEFAULT 0');   // exemplaires ratés (repartis en reprise)

  // acceptation des CGV, cochée avant le paiement (src/boutique.js). On garde la date ET la version du texte
  // accepté : en cas de litige c'est au vendeur de prouver ce que le client a accepté, et les CGV changeront.
  // Vide pour les commandes d'avant cette case.
  // bascule : l'angle qui choisit la face posee sur le plateau (rotation autour de X), a cote de
  // rotation_deg qui ne tourne la piece qu'a plat. Les deux sont appliques au maillage a la decoupe.
  ajouterColonne('devis_pieces', 'bascule_deg', 'REAL NOT NULL DEFAULT 0');

  // Agencement imposé à la main (panneau admin, « Régénérer ») : une place par exemplaire posé sur le
  // plateau — position en millimètres dans les coordonnées du plateau (origine au coin avant gauche) et
  // orientation en trois angles appliqués dans l'ordre X, Y, Z (voir src/stl.js, rotation()). Les angles X
  // et Y choisissent la face posée, donc les supports ; Z ne fait que tourner la pièce à plat.
  // Présente seulement pour les devis internes de reprise dont l'admin a rangé le plateau lui-même ; sans
  // elle, Orca range et oriente comme d'habitude (voir src/orca.js et src/plaques.js).
  db.exec(`
    CREATE TABLE IF NOT EXISTS devis_places (
      devis_id      INTEGER NOT NULL REFERENCES devis(id) ON DELETE CASCADE,
      piece_id      INTEGER NOT NULL REFERENCES devis_pieces(id) ON DELETE CASCADE,
      exemplaire    INTEGER NOT NULL,                          -- 1..quantite de la pièce
      pos_x_mm      REAL NOT NULL,
      pos_y_mm      REAL NOT NULL,
      rotation_deg  REAL NOT NULL DEFAULT 0,                   -- autour de Z : à plat
      PRIMARY KEY (piece_id, exemplaire)
    );
    CREATE INDEX IF NOT EXISTS devis_places_devis ON devis_places(devis_id);`);
  // bascules ajoutées avec la vue 3D : ce sont elles qui changent vraiment la pièce imprimée
  ajouterColonne('devis_places', 'bascule_x_deg', 'REAL NOT NULL DEFAULT 0');
  ajouterColonne('devis_places', 'bascule_y_deg', 'REAL NOT NULL DEFAULT 0');

  // remise en main propre : pas de livraison facturée, et surtout rien à expédier
  ajouterColonne('commandes', 'main_propre', 'INTEGER NOT NULL DEFAULT 0');
  ajouterColonne('commandes', 'cgv_version', 'TEXT');
  ajouterColonne('commandes', 'cgv_acceptees_le', 'INTEGER');

  // galerie : pseudo public d'un client (unique), projets réalisés publiés par leur auteur, devis créés d'après eux
  ajouterColonne('clients', 'pseudo', 'TEXT');

  // relance des devis jamais commandés (src/relances.js) : date d'envoi, refus du client, jeton du lien de refus
  ajouterColonne('devis', 'relance_le', 'INTEGER');
  ajouterColonne('clients', 'sans_relance', 'INTEGER NOT NULL DEFAULT 0');
  ajouterColonne('clients', 'jeton_relance', 'TEXT');

  // Atelier du gérant : les objets qu'il dépose et publie lui-même appartiennent à un client « maison »,
  // créé par src/boutique.js. C'est le modèle le moins coûteux parce que la galerie n'exige d'une
  // publication ni commande ni paiement — seulement un devis prêt et un auteur actif avec un pseudo
  // (voir PUBLICATION_VISIBLE dans src/boutique.js) ; c'est la route de publication DU CLIENT qui exige
  // la commande validée. Un auteur absent, lui, aurait obligé tout le chemin de lecture de la galerie à
  // s'en accommoder, donc le code qui sert les commandes payées.
  // La colonne ne sert qu'à tenir ce compte hors de ce qui est destiné aux vrais clients (listes et
  // comptages du panneau) : il n'achète rien, ne paie rien et ne reçoit aucun e-mail.
  ajouterColonne('clients', 'maison', 'INTEGER NOT NULL DEFAULT 0');

  // Nom du gcode sur l'imprimante quand le gérant a envoyé un de ses objets dans « perso/ » — le dossier
  // qui n'appartient à personne d'autre, à côté de « a_faire/ » (les plaques des commandes) et de
  // « imprimees/ ». Jamais rempli pour un devis de client : lui passe par une plaque (table lots), qui a
  // son propre suivi. Un objet de l'atelier n'en a pas besoin : il part sur la machine, il s'imprime
  // depuis la page « Imprimer » comme n'importe quel gcode, et c'est tout ce qu'on lui demande.
  ajouterColonne('devis', 'fichier_machine', 'TEXT');
  ajouterColonne('devis', 'publication_id', 'INTEGER');         // devis créé depuis la galerie (projet d'un autre client)
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS clients_pseudo ON clients(pseudo COLLATE NOCASE) WHERE pseudo IS NOT NULL;
    CREATE TABLE IF NOT EXISTS publications (
      id          INTEGER PRIMARY KEY,
      uuid        TEXT UNIQUE,
      client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      devis_id    INTEGER NOT NULL UNIQUE REFERENCES devis(id) ON DELETE CASCADE,  -- le projet (devis commandé et imprimé)
      titre       TEXT NOT NULL,
      cree_le     INTEGER NOT NULL,
      retiree_le  INTEGER,                                     -- retirée par son auteur (ou compte supprimé)
      choisie     INTEGER NOT NULL DEFAULT 0                   -- nombre de devis créés d'après elle
    );
    CREATE INDEX IF NOT EXISTS publications_visibles ON publications(retiree_le, cree_le);
  `);
  // les STL du projet s'ouvrent dans l'atelier des visiteurs (pour les ajuster). Toutes les publications, y compris
  // celles d'avant cette colonne (décision de l'exploitant, auteurs prévenus par lui) ; 0 = aperçu seul.
  ajouterColonne('publications', 'partage_stl', 'INTEGER NOT NULL DEFAULT 1');
  // Photos de la piece imprimee, deposees par l'auteur : jusqu'a trois par projet. Trois parce qu'une
  // seule vue ne dit pas une piece (dessus, dessous, en main), et parce que le modele 3D qui tenait cette
  // place rendait mal : un maillage gris tournant ne montre ni la couleur ni l'etat des couches.
  //  - rang : 1 a 3, ordre d'affichage, et numero dans l'adresse publique et le nom du fichier ;
  //  - cree_le : date du depot, empreinte du cache des navigateurs (remplacer la photo change l'adresse) ;
  //  - largeur/hauteur : la page reserve la place avant que l'image n'arrive (sinon elle saute), et
  //    l'apercu partage sur les reseaux annonce les vraies dimensions.
  db.exec(`
    CREATE TABLE IF NOT EXISTS publication_photos (
      id             INTEGER PRIMARY KEY,
      publication_id INTEGER NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
      rang           INTEGER NOT NULL,
      chemin         TEXT NOT NULL,                  -- photos/<uuid>-<rang>.<ext> sur le volume
      largeur        INTEGER NOT NULL,
      hauteur        INTEGER NOT NULL,
      cree_le        INTEGER NOT NULL,
      UNIQUE (publication_id, rang)
    );
  `);
  // la photo unique d'avant (colonnes photo*) devient la premiere photo de son projet, fichier compris :
  // son chemin ne change pas, elle garde juste un rang. Les colonnes partent ensuite, pour qu'il n'y ait
  // qu'un seul endroit ou lire les photos d'un projet.
  if (db.prepare('PRAGMA table_info(publications)').all().some((c) => c.name === 'photo')) {
    db.exec(`
      INSERT OR IGNORE INTO publication_photos (publication_id, rang, chemin, largeur, hauteur, cree_le)
        SELECT id, 1, photo, coalesce(photo_l, 0), coalesce(photo_h, 0), coalesce(photo_le, cree_le)
        FROM publications WHERE photo IS NOT NULL AND photo != '';
    `);
    for (const colonne of ['photo', 'photo_le', 'photo_l', 'photo_h']) {
      db.exec(`ALTER TABLE publications DROP COLUMN ${colonne}`);
    }
  }

  // noms de STL envoyés avant le décodage UTF-8 de busboy : « cassÃ© » au lieu de « cassé ». Réparés au
  // démarrage ; un nom déjà correct ne bouge pas (relu en latin1, il ne forme pas de l'UTF-8 valide).
  const reparer = db.prepare('UPDATE fichiers_stl SET nom_origine = ? WHERE id = ?');
  for (const f of db.prepare("SELECT id, nom_origine FROM fichiers_stl WHERE nom_origine GLOB '*[^ -~]*'").all()) {
    const repare = reparerNom(f.nom_origine);
    if (repare !== f.nom_origine) reparer.run(repare, f.id);
  }

  // identifiant public (UUID v4) de ce que voit le client : les numéros internes (1, 2, 3...) ne sortent jamais
  // du serveur, personne ne peut deviner combien de devis ou de commandes existent ni lire ceux des autres.
  // Rempli par un déclencheur à chaque insertion (quel que soit le code qui insère), et pour les lignes existantes.
  const UUID_SQL = `lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2)
    || '-' || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))`;
  for (const table of ['devis', 'commandes', 'fichiers_stl', 'adresses', 'publications']) {
    ajouterColonne(table, 'uuid', 'TEXT');
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS ${table}_uuid ON ${table}(uuid);
      CREATE TRIGGER IF NOT EXISTS ${table}_uuid_auto AFTER INSERT ON ${table} WHEN NEW.uuid IS NULL BEGIN
        UPDATE ${table} SET uuid = ${UUID_SQL} WHERE id = NEW.id;
      END;
      UPDATE ${table} SET uuid = ${UUID_SQL} WHERE uuid IS NULL;
    `);
  }

  // Passage au paiement réel (8 décembre 2026, 19 h UTC : voir scripts/stripe_configurer.py). Tout ce
  // qui a été commandé avant l'a été avec une carte de test : ce sont des essais. Ils restent en base —
  // rien n'est effacé, les factures et le journal sont intacts — mais le panneau d'administration
  // repart de zéro, et le serveur ne tente plus ni rappel ni remboursement dessus : leur paiement
  // n'existe pas chez Stripe en mode réel, et la demande échouerait chaque heure.
  //
  // La date est une borne, pas un interrupteur : une commande passée après est réelle, et relancer le
  // serveur ne change donc plus rien. Les factures d'essai changent de série (ESSAI-2026-000004) pour
  // que la numérotation des vraies commandes commence à 2026-000001, comme la loi le demande.
  //
  // Le marquage des lots sert à retrouver la période, pas à cacher du travail : les listes de plaques
  // les montrent toutes (voir plaques.js), parce qu'un plateau posé avant la bascule reste à imprimer
  // ou à valider. Ce qui repart de zéro, c'est l'argent.
  const BASCULE_REEL = Date.UTC(2026, 11, 8, 19, 0);
  ajouterColonne('commandes', 'essai', 'INTEGER NOT NULL DEFAULT 0');
  ajouterColonne('lots', 'essai', 'INTEGER NOT NULL DEFAULT 0');
  db.prepare('UPDATE commandes SET essai = 1 WHERE essai = 0 AND cree_le < ?').run(BASCULE_REEL);
  db.exec(`UPDATE lots SET essai = 1 WHERE essai = 0 AND id IN (
      SELECT DISTINCT lp.lot_id FROM lot_pieces lp
        JOIN devis_pieces p ON p.id = lp.devis_piece_id
        JOIN commande_devis cd ON cd.devis_id = p.devis_id
        JOIN commandes c ON c.id = cd.commande_id
      WHERE c.essai = 1)`);
  db.exec(`UPDATE factures SET numero = 'ESSAI-' || numero WHERE numero NOT LIKE 'ESSAI-%'
    AND commande_id IN (SELECT id FROM commandes WHERE essai = 1)`);

  // identifiant neutre, le seul que le site donne (bases d'avant : ajouté ici). L'index est à part :
  // SQLite n'accepte pas UNIQUE dans un ALTER TABLE ADD COLUMN.
  ajouterColonne('imprimantes', 'id_public', 'TEXT');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS imprimantes_public ON imprimantes(id_public)');

  const inserer = db.prepare(`INSERT OR IGNORE INTO imprimantes
    (id, id_public, nom, plateau_x_mm, plateau_y_mm, plateau_z_mm, buse_mm, profil_orca, disponible)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`);
  for (const i of IMPRIMANTES_DEFAUT) inserer.run(i.id, i.public, i.nom, i.x, i.y, i.z, i.buse, i.profil);

  // Bases d'avant `id_public` : la marque était dans `nom`, que /api/client/imprimantes servait à tous,
  // et l'identifiant interne partait avec chaque devis et chaque projet de la galerie. On efface la
  // marque du nom et on donne à chaque machine l'identifiant neutre que le site emploiera désormais.
  db.exec("UPDATE imprimantes SET nom = 'Imprimante FDM' WHERE nom LIKE '%Kobra%' OR nom LIKE '%Anycubic%'");
  const pris = new Set(db.prepare('SELECT id_public FROM imprimantes WHERE id_public IS NOT NULL')
    .all().map((r) => r.id_public));
  let n = 0;
  for (const i of db.prepare('SELECT id FROM imprimantes WHERE id_public IS NULL ORDER BY id').all()) {
    while (pris.has(`fdm-${n + 1}`)) n += 1;
    n += 1;
    pris.add(`fdm-${n}`);
    db.prepare('UPDATE imprimantes SET id_public = ? WHERE id = ?').run(`fdm-${n}`, i.id);
  }
}

module.exports = { schemaBoutique, reparerNom };
