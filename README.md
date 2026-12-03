# Horizon 2046 — Build the Future

Musée interactif en français pour la Nuit de l’Info 2026. La frise relie dix archives, défis et récits prospectifs. La visite guidée et la consultation libre alimentent un passeport local. L’enquête de 2046 a deux branches et quatre fins. Les choix du public changent les informations et les décisions auxquelles il accède.

**Statut : prototype d’entraînement.** L’éligibilité et les règles relatives au développement avant la compétition restent à confirmer. La Phase 1 consolide la fiabilité du musée. La Phase 2 relie les activités existantes dans un parcours guidé. La Phase 3 ajoute le jumeau numérique OceanGuard 2046. La Phase 4 fait dépendre les publications de l’état des preuves.

## Structure

- `frontend/` contient React, Vite, Tailwind CSS et les ressources du musée.
- `backend/` contient Django REST Framework, les collections, les scénarios et les tests de l’API.

Tailwind gère les grilles et les mises en page adaptatives. La feuille CSS du musée définit les couleurs, la typographie, les animations et les composants spécifiques.

## Démarrer

Prérequis : Python 3.12 et Node.js 22.12 ou ultérieur. Depuis la racine `NI2026`, sous PowerShell :

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -B backend\manage.py migrate
.\.venv\Scripts\python.exe -B backend\manage.py runserver 127.0.0.1:8000 --noreload
```

Ouvrir http://127.0.0.1:8000. Django sert `frontend/dist/` et l’API sur la même origine. La commande `migrate` crée la base SQLite des comptes visiteurs (`backend/db.sqlite3`, ignorée par Git). Le musée reste utilisable sans elle, mais la connexion échouera.

Pour développer avec rechargement automatique, laisser Django tourner et lancer `npm.cmd --prefix frontend run dev` dans un second terminal. Ouvrir l’adresse affichée par Vite, qui relaie `/api` vers Django.

Le sélecteur de thème suit initialement la préférence système et mémorise le choix manuel sur ce navigateur.

## Démonstration sans Django

Construire le frontend une fois. Ensuite, arrêter Django et lancer le serveur statique ci-dessous depuis la racine du projet :

```powershell
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -B -m http.server 8080 --bind 127.0.0.1 --directory frontend/dist
```

Ouvrir **http://127.0.0.1:8080**. Le navigateur reçoit les fichiers de la démo via le serveur local, sans Internet ni API Django. Ne pas ouvrir directement `dist/index.html` avec `file://`.

- Le bandeau **Démonstration hors ligne** confirme que les archives sont embarquées. Un second indicateur s’affiche dans le dossier lorsqu’il résout les décisions sur l’appareil.
- Ouvrir une fiche depuis la frise, puis terminer l’enquête pour vérifier le passeport. Lancer une nouvelle partie pour tester l’autre branche.
- Si l’API tombe après le chargement d’une page en ligne, la version embarquée peut prendre le relais sans télécharger d’autre fichier pour l’enquête. Une enquête passée hors ligne se termine sur cette source. Rejouer tente une nouvelle connexion.
- Les ports 8000 et 8080 correspondent à des origines différentes. Chacun a son propre stockage. L’application ne garantit pas le premier chargement d’une page distante sans réseau et ne possède pas de service worker.
- Le build embarque les JSON utilisés par Django. Reconstruire le frontend et déployer les deux parties ensemble quand les données changent. Redémarrer Vite et Django après une modification de ces fichiers en développement.

## Vérifications

Depuis la racine du projet :

```powershell
.\.venv\Scripts\python.exe -B backend\manage.py test accounts museum_api -v 2
npm.cmd --prefix frontend test
node frontend/tests/check-parity.mjs .venv/Scripts/python.exe
npm.cmd --prefix frontend run build
```

Les tests Django couvrent le catalogue, les deux branches et les quatre fins, ainsi que le rejet d’un choix invalide. Les tests Node couvrent le catalogue vide, les réponses invalides, le délai d’attente, l’annulation, les cas de repli et les refus HTTP, ainsi que les transitions de mission, la migration, la validation des pièces et la simulation déterministe de la bouée. Le contrôle de parité compare le catalogue, l’ouverture du dossier et les six réponses de base du client HTTP de test Django. Il rejoue aussi les quatre parcours complets pour sept contextes de preuve et compare le texte publié, les conséquences et journal.

Avant la Phase 1, les **3 tests Django** passaient. Après les deux premiers incréments de la visite immersive, les **3 tests Django et les 25 tests Node** passent. Le **contrôle de parité** et le **build de production** passent aussi. Le build conserve l’avertissement de taille sur le module Three.js chargé à l’approche de la maquette.

Un passage de vérification dans Chrome a couvert la frise, la visite guidée, la recherche, le cockpit, le carnet et son CSV, le thème, les vues 3D/2D, les deux branches en ligne, la reprise après une coupure et une enquête complète sur le serveur statique. Ces contrôles navigateur ont utilisé un profil temporaire.

### Comportement à vérifier

| Situation | Résultat attendu |
| --- | --- |
| Réponse API `200` avec `[]` | « Aucune archive à afficher » et possibilité d’actualiser |
| API indisponible, réponse incompatible ou attente de plus de 4 s | Contenu embarqué et indicateur hors ligne |
| Choix refusé par l’API, par exemple HTTP `400` | Message de refus, choix conservé |
| API rétablie | « Réessayer la connexion » recharge les archives depuis l’API |
| Même choix en ligne et hors ligne sur la même version | Même conséquence et même suite du dossier |

## Visite immersive · Incréments 1 et 2

- **Traversée du temps** (`/?view=timeline`) : choisir une escale par son nom, ou utiliser Précédent/Suivant. L’URL conserve l’escale (par exemple `/?view=timeline&stop=webb`).
- **Plan du musée** (`/?view=map`) : les six salles sont ouvertes et proposent chacune une interaction. Sur mobile, les commandes sous le dessin ouvrent un aperçu accessible.
- **Expositions** : `/?exhibit=webb` ouvre directement les Falaises cosmiques. Les trois repères de l’image et leurs commandes textuelles sont utilisables au clavier. Le lien peut conserver la salle d’origine et le repère sélectionné.
- **Catalogue et mission** : la recherche, le passeport et la visite guidée restent disponibles. Les activités restent montées pendant la navigation. L’URL décrit la vue, tandis que le stockage local conserve le dernier lien de visite et les données de mission séparément.

Utiliser les commandes du navigateur Précédent/Suivant et recharger une URL pour vérifier l’orientation. Pour le test Chrome reproductible, construire le frontend puis exécuter `npm.cmd --prefix frontend run test:browser` à la racine. Il lance Django sur le port 8895 et le serveur statique sur 8896 avec un profil Chrome temporaire. Le dossier des captures et les transferts mesurés sont affichés dans la console. Au besoin, définir `CHROME_PATH` et `HORIZON_PYTHON` avec les chemins des exécutables locaux.

Le test mesure les transferts Chrome sans cache pour les deux entrées et vérifie le chargement différé de Three.js. Les mesures de la frise sont réalisées dans Chrome sans interface avec rendu logiciel. Les écarts occasionnels entre images persistent lors des changements d’escale, y compris avec la réduction des animations. La fluidité sur des ordinateurs portables représentatifs reste à mesurer. Pour reproduire le contrôle ciblé de Webb, du portail et des temps de navigation, construire le frontend puis définir `$env:HORIZON_CORRECTIVE = '1'` avant le test Chrome. Le dossier de captures inclut les sept largeurs et un relevé JSON des mesures DevTools. Supprimer la variable pour relancer la suite complète.

Le portail lumineux et le lien **Traverser le temps** ouvrent la même frise. Les flèches de la frise restent utilisables pendant le changement de scène. La préférence système de réduction des animations désactive le déplacement du portail et les transitions. Pour capturer les animations dans Chrome, définir `$env:HORIZON_MOTION_PREVIEW = '1'` avant la commande de test.

### Inventaire des images

| Fichier | Source et usage |
| --- | --- |
| `frontend/assets/carina.jpg`, `carina-gallery.webp` | [NIRCam Image of the “Cosmic Cliffs” in Carina](https://esawebb.org/images/weic2205a/), NASA, ESA, CSA, and STScI. [Conditions ESA/Webb](https://esawebb.org/copyright/). La variante WebP a été redimensionnée et recompressée pour l’accueil et la galerie. Les annotations utilisent l’image JPEG existante. |
| `frontend/assets/pluto.jpg` | [Pluto Dazzles in False Color](https://science.nasa.gov/resource/pluto-dazzles-in-false-color/), NASA/JHUAPL/SwRI. Image de 2015 montrée en regard du lancement de 2006, avec les deux dates distinguées. |
| `frontend/assets/arcachon.jpg` | [A Morphing Monument of Sand](https://science.nasa.gov/earth/earth-observatory/a-morphing-monument-of-sand-154130/), NASA Earth Observatory / Wanmei Liang, données Landsat de l’USGS. Image de contexte de 2024, redimensionnée et recompressée. Elle ne représente ni la plage fictive ni la mission de 2020. |
| `frontend/assets/scenes/*.svg` | Cinq illustrations originales du projet pour DART, le Namib, l’atlas du littoral, le froid partagé et les balises des refuges. La vue d’artiste de DART indique que les échelles ne sont pas respectées. |
| Plan, schémas, icônes des salles et icône d’onglet | SVG originaux du projet. Les schémas sont identifiés comme illustrations conceptuelles. |

Les images NASA sont utilisées à des fins pédagogiques selon les [directives de réutilisation NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/), avec les crédits indiqués et sans affiliation ni approbation suggérée. Toutes les images affichées dans le parcours sont servies localement.

## Trois futurs possibles

La traversée relie les découvertes de 2006–2026 à AquaGenesis (2034), TerraPulse (2041) et OceanGuard (2046). Les liens directs `/?exhibit=refuges`, `/?exhibit=froid` et `/?exhibit=rivage` conservent les identifiants utilisés par les anciennes visites. Le passeport comptabilise ces ouvertures comme des visites. Les quatre activités de la mission gardent leurs propres critères.

Chaque exposition fictive distingue son scénario des travaux existants et fournit des références scientifiques. Les illustrations finales seront intégrées dans une phase dédiée. Le catalogue en ligne et la démo embarquée utilisent le même fichier `backend/museum_api/exhibits.json`. Reconstruire le frontend après un changement du catalogue pour actualiser la démo.

## Passeport des héritages

Ouvrir **Passeport** dans l’en-tête ou visiter `/?view=passport`. Le registre distingue les expositions ouvertes, l’enquête autonome et la mission guidée. La liste des visites suit l’ordre de première ouverture et le journal de mission suit l’ordre des étapes et des décisions. Les anciennes sauvegardes sans indication du mode restent visibles comme résultats indéterminés.

Choisir **Imprimer mon rapport / PDF**, puis **Enregistrer au format PDF** dans le navigateur. Le rapport inclut les pièces et leurs limites, même lorsque la mission est en cours. Les notes personnelles restent dans ce navigateur tant que vous ne partagez pas une impression ou le PDF. La démonstration statique possède son propre stockage, car son port constitue une origine différente.

Pour vérifier la reprise, publier une décision guidée, recharger le passeport, puis reprendre la mission. Après un résultat final, **Rejouer l’enquête** ouvre une nouvelle enquête guidée et efface le résultat guidé précédent. Le résultat de la dernière enquête autonome terminée reste visible jusqu’à son remplacement. Une réinitialisation de mission conserve les visites et le carnet de surf.

## Mission guidée

1. Sur l’accueil, choisir **Commencer la mission** ou **Explorer librement**. La visite guidée des salles reste accessible depuis l’en-tête.
2. Dans le cockpit du Namib, choisir comment réagir à une mesure ancienne après une perte de liaison. Le choix et son explication apparaissent dans le parcours.
3. Dans le carnet de surf, enregistrer ou sélectionner explicitement une observation, ou utiliser l’exemple fictif. Enregistrer une session et l’ajouter au dossier sont deux actions distinctes.
4. Configurer OceanGuard, puis ajouter explicitement une mesure récente ou une lacune simulée. Ouvrir l’enquête et publier une première décision. Recharger la page, puis choisir **Reprendre la mission**. Le dernier résultat publié peut être repris. Les choix encore en cours de saisie ne sont pas restaurés.
5. Terminer l’enquête et vérifier le passeport. Quitter le parcours préserve la progression. Réinitialiser efface le parcours de mission et conserve les sessions de surf et les salles visitées.

Le parcours reste local au navigateur. L’observation sélectionnée est présentée avec son origine et ses limites. Le texte d’une observation réelle et les mesures de la bouée ne sont pas envoyés à Django. Les deux branches existantes restent disponibles. La mission ajoute une suite de publication adaptée à la pièce OceanGuard. Le parcours fonctionne aussi sur le serveur statique documenté ci-dessus.

Les six salles et leurs activités sont déclarées dans `frontend/src/museumRooms.js` et `frontend/src/museum/RoomInteraction.jsx`.

## OceanGuard 2046

Dans **Maquette 3D**, sélectionner la bouée verte ou choisir **Inspecter OceanGuard**. Le marqueur est aussi accessible dans **Vue de dessus**. Le tableau de bord fonctionne avec le serveur statique de la démonstration.

- L’horloge démarre à 08 h 12 UTC. **Avancer de 1 min** applique une transition. En lecture automatique, la même transition est appelée toutes les 850 ms.
- Le mode Performance prélève toutes les 2 minutes et propose une transmission toutes les 2 minutes. Le mode Économie propose 5 minutes pour les deux. L’intervalle de transmission peut être changé indépendamment (2, 5 ou 10 min).
- Sur 1 000 unités, la batterie consomme par minute / prélèvement / envoi respectivement 2 / 5 / 8 en Performance et 1 / 3 / 5 en Économie. Le soleil fournit 2 unités par minute en temps calme. Une opération est sautée si ses unités ne sont pas disponibles.
- La turbidité fictive vaut 4 NTU par temps calme et `4 + min(24, 6 + 3 × minutes depuis le début de l’averse)` lors d’un prélèvement sous la pluie. Ces nombres n’ont aucune valeur prédictive. Ils servent uniquement à montrer le déroulement.
- Sans liaison, la bouée peut continuer à prélever. À la prochaine transmission possible, seul son dernier échantillon inédit arrive. La lecture est inadéquate si elle précède le changement de conditions ou atteint la limite d’âge : 6 min sous la pluie, 10 min par temps calme. Une coupure radio empêche les relevés suivants d’arriver. Elle ne modifie ni l’âge ni la provenance de la dernière lecture. L’historique conserve jusqu’à 24 lectures reçues, avec les deux horaires.
- Dans la mission, l’ajout enregistre un instantané de la pièce et de la configuration. La simulation en cours et son historique redémarrent après rechargement. La migration depuis la Phase 2 conserve le Namib et l’observation. Un dossier déjà publié doit être rouvert avec la nouvelle pièce, et un message explique ce changement.

## Enquête fondée sur les pièces

- **Cas récent élevé** : activez la pluie, avancez deux minutes en mode Performance et enregistrez le relevé de 16 NTU. Après une publication prudente, le laboratoire fictif répond au prélèvement ciblé. Le relevé n’établit aucune contamination.
- **Cas avant l’averse** : réinitialisez la bouée, activez la pluie et enregistrez la lacune sans avancer le temps. Avec les mêmes décisions, le dossier se conclut en attente d’une mesure après le changement de conditions.
- **Cas récent bas** : conservez le scénario calme et enregistrez le relevé initial. Le suivi se poursuit sans prélèvement déclenché par la seule valeur basse.

Le seuil pédagogique de « signal élevé » est 12 NTU. Les fenêtres de fraîcheur sont liées au scénario plutôt qu’à la cadence de la bouée. Une fréquence de 10 min peut laisser un intervalle sans relevé actuel, surtout sous l’averse. La coupure et la pertinence d’un relevé sont évaluées séparément. Une observation dont le secteur, l’heure ou le contexte ne concordent pas reste dans le journal comme pièce séparée. Une observation réelle datée uniquement au jour ne permet pas d’établir cette correspondance.

Le journal conserve, à chaque décision, les pièces et leurs limites, l’action, le texte publié, la conséquence, le raisonnement et une autre action possible. Les décisions d’une enquête associée à d’autres pièces ne sont pas réutilisées. La version 3 du stockage conserve les choix du Namib, l’observation et la pièce OceanGuard valide des versions antérieures. Elle invite à rouvrir les anciens dossiers. Les anciens instantanés dépourvus de provenance météo restent conservés, mais l’atlas ne les traite pas comme des relevés actuels confirmés.

Django sélectionne les étapes et branches historiques. Le moteur JavaScript versionné applique les règles de preuve au même résultat en ligne et hors ligne. Aucun texte personnel du carnet n’est envoyé au serveur.

## Parcours de démonstration

1. Ouvrir une fiche depuis la frise. Le passeport et la carte de la salle reflètent la visite.
2. Lancer la visite guidée ou chercher « nébuleuse » dans les collections.
3. Dans la maquette de 2046, faire pivoter le littoral, choisir les dunes ou les balises et déclencher une forte pluie. Une vue de dessus interactive est disponible sans WebGL.
4. Ouvrir l’enquête de 2046. Consulter les pièces du dossier, comparer les aperçus de publication et ouvrir le journal des décisions. Publier une observation, puis rejouer en publiant une alerte prématurée pour suivre l’autre branche.
5. Tester la canicule dans le cockpit du Namib. Enregistrer une session dans le carnet de surf, filtrer le journal par spot et exporter un CSV.

Les sessions de surf, le dernier pointage et le passeport restent dans le stockage du navigateur. Les données de l’ancienne version restent lisibles sur la même origine. Les données enregistrées sous une adresse différente, y compris une ouverture directe du fichier, appartiennent à cette adresse. Les réponses de l’enquête sont calculées par l’API sans enregistrer les décisions côté serveur.

La maquette est une scène fictive construite avec Three.js, chargée à proximité de l’atelier. Les retours illustrent les choix de conception du récit.

## Comptes visiteurs (facultatifs)

Le bouton **Se connecter** de l’en-tête ouvre l’inscription ou la connexion. Le compte n’est jamais obligatoire. Sans compte, la visite est complète et se sauvegarde sur l’appareil, comme avant.

- **Données collectées** : un nom d’utilisateur, un mot de passe haché par Django (PBKDF2) et un nom affiché facultatif. Aucune adresse e-mail. Le compte conserve le passeport et l’état de la mission guidée.
- **Personnalisation** : accueil « Bon retour », titulaire du passeport, reprise de la visite sur un autre appareil. La progression se synchronise environ une seconde après chaque changement.
- **Première connexion** : à l’inscription, la visite déjà commencée peut être conservée. À la connexion, les expositions visitées sont fusionnées et la mission la plus avancée est retenue.
- **Appareil partagé** : la déconnexion retire la progression du navigateur. Si une session expire, la progression mise en cache de ce compte est effacée au chargement suivant et n’est jamais fusionnée dans le compte de quelqu’un d’autre.
- **Suppression** : depuis le carnet de visiteur, avec confirmation par mot de passe.
- **Sécurité** : session Django en cookie `HttpOnly` et `SameSite=Lax`, jeton CSRF exigé sur chaque écriture, y compris la connexion et l’inscription. Les tentatives de mot de passe sont limitées à 20 par minute et par adresse (`DJANGO_AUTH_RATE`).
- **Démonstration sans Django** : la boîte de dialogue indique que les comptes sont indisponibles. Le reste du musée fonctionne normalement.

### Déploiement

```bash
python -m pip install -r backend/requirements.txt
npm --prefix frontend ci && npm --prefix frontend run build
export DJANGO_DEBUG=0 DJANGO_SECRET_KEY='<valeur secrète>' DJANGO_ALLOWED_HOSTS='exemple.fr'
export DJANGO_DB_PATH=/var/lib/horizon2046/db.sqlite3   # hors du dépôt, sauvegardé
python backend/manage.py migrate
```

| Variable | Rôle |
| --- | --- |
| `DJANGO_DB_PATH` | Emplacement de la base SQLite. Par défaut `backend/db.sqlite3`. |
| `DJANGO_SECURE_COOKIES` | `1` par défaut hors développement : cookies limités à HTTPS. Mettre `0` uniquement sur un serveur de test en HTTP, sinon la connexion échoue. |
| `DJANGO_BEHIND_HTTPS_PROXY` | `1` quand Nginx (ou un autre proxy) termine TLS et transmet `X-Forwarded-Proto`. |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Origines HTTPS acceptées, par exemple `https://exemple.fr`, si le proxy ne transmet pas le schéma. |
| `DJANGO_NUM_PROXIES` | Nombre de proxys devant Django, pour limiter les tentatives par adresse réelle plutôt que par celle du proxy. |
| `DJANGO_AUTH_RATE` | Limite des tentatives de mot de passe, `20/min` par défaut. |

## API DRF

| Méthode | Route | Résultat |
| --- | --- | --- |
| GET | `/api/exhibits/` | Catalogue et sources |
| GET | `/api/investigation/` | Signalement initial et choix |
| POST | `/api/investigation/resolve/` | Conséquence et étape suivante pour `{"stage":"signalement","choice":"observation"}` |
| GET | `/api/account/` | Visiteur connecté (ou `null`) et sa progression. Dépose le cookie CSRF. |
| POST | `/api/account/signup/` | `{"username","password","displayName"?,"progress"?}`, ouvre la session |
| POST | `/api/account/login/` | `{"username","password"}`, ouvre la session |
| POST | `/api/account/logout/` | Ferme la session |
| GET / PUT | `/api/account/progress/` | Lit ou remplace `{"progress":{"passport","mission"}}` (48 Ko au plus) |
| POST | `/api/account/delete/` | `{"password"}`, supprime le compte et sa progression |

Image d’ouverture : [Cosmic Cliffs, ESA/Webb](https://esawebb.org/images/weic2205a/) · NASA, ESA, CSA et STScI.
