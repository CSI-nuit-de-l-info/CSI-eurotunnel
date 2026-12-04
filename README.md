# Horizon 2046 × Eurotunnel

**Traversée sous la Manche** — Getlink Eurotunnel · *Mission sous la Manche* · Nuit de l’Info 2026 · Équipe CSI

Horizon 2046 est un musée scientifique interactif : six salles, quatorze expositions, une horloge temporelle, une enquête sur les preuves, des ateliers et la simulation OceanGuard. Pour le défi Getlink, nous l’avons embarqué à bord du Shuttle. Le musée continue de fonctionner quand la connexion se coupe sous la Manche. Il réagit aux événements de la traversée et propose un jeu familial hors connexion.

![Accueil Horizon 2046 avec l’entrée « Traversée sous la Manche »](docs/eurotunnel/screenshots/01-accueil.jpg)

📄 **Dossier de présentation : [docs/eurotunnel/EUROTUNNEL.pdf](docs/eurotunnel/EUROTUNNEL.pdf)**

## Mission sous la Manche

> La traversée dure environ 35 minutes et la connexion peut être instable. L’utilisateur doit pouvoir continuer à utiliser la solution malgré une connexion coupée ou fortement dégradée, et l’application doit réagir aux événements de la traversée.

Nous n’avons pas créé un second site. Le musée existant gagne un **mode Traversée sous la Manche**, avec trois volets :

1. **Une vraie résilience hors connexion.** Un Service Worker natif garde sur l’appareil les ressources essentielles, préparées à l’avance (« Archives embarquées »).
2. **Une traversée simulée.** Elle pilote le thème, la langue, une secousse de l’écran et une pause familiale.
3. **Des Communications temporelles.** Elles annoncent les changements *réels* du réseau, séparément des événements *fictifs* du trajet.

## Fonctionnalités Eurotunnel

| Fonction | Ce qui est implémenté |
|---|---|
| Préparation hors ligne | **Préparer les archives** télécharge les ressources essentielles. Le compteur est réel (ressources stockées / total), avec annulation et nouvel essai. La scène 3D est facultative. |
| Navigation hors connexion | Pages visitées, pages préparées jamais ouvertes, liens directs et **rechargement** hors ligne, avec les mêmes URL qu’en ligne. |
| Réseau dégradé | Délais d’attente bornés et sonde de l’origine sans cache. L’état distingue `ONLINE`, `DEGRADED`, `OFFLINE` et `RECOVERING`. Les données scientifiques locales servent de secours. |
| Communications temporelles | Un titre créatif suivi d’une phrase simple : *Interférences détectées*, *Liaison temporelle interrompue*, *Signal en cours de rétablissement*, *Liaison temporelle rétablie*, *Archives embarquées*. |
| Statut permanent | Trois indicateurs séparés : **Réseau réel**, **Hors ligne** (état des archives) et **Trajet simulé**. |
| Traversée simulée | Trajet normal de 35 min, retour côté français proposé séparément, **démonstration accélérée de 4 min**. Pause, reprise, sortie confirmée et redémarrage. |
| Mode sombre automatique | Le tunnel force le thème sombre. La préférence enregistrée reste intacte et revient à la sortie. |
| Remous | Une secousse de tout l’écran (420 ms, ±3 px). Avec « mouvement réduit », un repère statique la remplace et le même message s’affiche. |
| Français / anglais | Le contrôle britannique passe en anglais, le retour côté français repasse en français. Sélecteur manuel ; traductions locales, disponibles hors ligne. |
| Chrono Express | Jeu familial de chronologie construit sur les 14 expositions réelles. Jouable hors ligne et bilingue. |
| Progression locale | Passeport, mission et partie de jeu sont conservés. Les progressions de deux comptes restent séparées, même après l’expiration d’une session. |

## Expérience utilisateur

1. **Embarquement.** *Traversée sous la Manche* ouvre le panneau « Archives embarquées ».

   ![Préparation des archives](docs/eurotunnel/screenshots/03-preparation.jpg)

2. **Départ.** Le contrôleur affiche l’étape, la progression FR → UK et les commandes. La visite du musée continue librement.

   ![Contrôleur de traversée](docs/eurotunnel/screenshots/05-controleur-traversee.jpg)

3. **Coupure réelle.** *Liaison temporelle interrompue* confirme que les archives préparées prennent le relais.

   ![Notification hors connexion](docs/eurotunnel/screenshots/06-notification-hors-ligne.jpg)

4. **Tunnel.** Le mode sombre s’active.

   ![Mode sombre dans le tunnel](docs/eurotunnel/screenshots/08-tunnel-mode-sombre.jpg)

5. **Contrôle britannique.** L’interface passe en anglais, toujours hors connexion.

   ![Interface anglaise hors connexion](docs/eurotunnel/screenshots/13-interface-anglaise-hors-ligne.jpg)

6. **Retour du réseau.** L’application vérifie que le serveur répond avant d’annoncer *Liaison temporelle rétablie*.

   ![Connexion rétablie](docs/eurotunnel/screenshots/14-connexion-retablie.jpg)

## Chrono Express — Les Fragments du Temps

Une interférence temporelle a fragmenté les archives du musée. La famille reconstitue l’ordre des découvertes.

- **Cartes mémoire scientifiques** tirées des 14 expositions : titre, thème, image locale et indice.
- **Trois niveaux.** *Découverte* : 3 cartes, années visibles. *Explorateur* : 4 cartes, années cachées, indices. *Archiviste* : 5 cartes, thèmes mélangés.
- Boutons **Plus tôt / Plus tard**, au clavier comme au toucher. Le glisser-déposer n’est jamais nécessaire.
- **Indices sans pénalité.** Après une erreur, l’ordre proposé est conservé et le jeu signale la paire mal placée. Les années vérifiées et les explications apparaissent quand la manche est réussie.
- Les découvertes d’une même année (2016, 2022) se placent dans n’importe quel ordre. Les scénarios de 2046 sont marqués **spéculatifs**.
- La partie est sauvegardée sur l’appareil (format versionné et validé). Changer de langue en cours de manche garde les cartes et leur ordre. Le jeu ne touche ni au passeport ni à la mission.

| En jeu | Manche réussie |
|---|---|
| ![Chrono Express en cours](docs/eurotunnel/screenshots/11-chrono-express-partie.jpg) | ![Chrono Express réussi](docs/eurotunnel/screenshots/12-chrono-express-reussite.jpg) |

**Accès hors connexion.** Inutile d’attendre la pause en famille :

- Dès que le réseau réel tombe, la notification *Liaison temporelle interrompue* propose **Jouer à Chrono Express**.
- Un bouton **Jouer à Chrono Express · hors ligne** reste ensuite affiché sur toutes les pages, avec ou sans traversée en cours, y compris après un rechargement hors ligne.
- Le jeu fait partie du paquet essentiel préparé. Fermer le jeu ramène à la page du musée d’où l’on venait.
- Si les archives n’ont pas été préparées, le message précise que le jeu reste jouable dans la page ouverte, mais qu’un rechargement hors ligne échouera.

| Invitation à la coupure | Accès permanent (mobile) |
|---|---|
| ![Notification hors ligne avec Jouer à Chrono Express](docs/eurotunnel/screenshots/16-hors-ligne-invitation-chrono-express.jpg) | ![Bouton hors ligne sur mobile](docs/eurotunnel/screenshots/18-hors-ligne-mobile.jpg) |

## Fonctionnement hors connexion

```mermaid
flowchart LR
  B[Build Vite] -->|manifeste généré| SW[Service Worker natif /sw.js]
  U[Visiteur] -->|Préparer les archives| SW
  SW --> C[(Cache Storage<br/>ressources publiques)]
  U -->|navigation hors ligne| SW
  SW -->|HTML + JS/CSS/images| U
  App[Application React] -->|sonde no-store| P[horizon-connectivity.txt]
  App -->|réseau uniquement| API[API comptes]
```

- **Service Worker natif** (`frontend/src/sw.js`, ~7,8 kB), sans Workbox. Un plugin de `vite.config.js` y injecte le **manifeste généré par Vite** : `index.html` et chaque fichier haché de `assets/`, avec une empreinte SHA-256. Aucune liste de fichiers n’est tenue à la main.
- **Préparation explicite.** L’état « prêt » n’apparaît que lorsque toutes les ressources essentielles sont vraiment en cache. La scène 3D d’OceanGuard (~585 kB) reste facultative ; la version 2D fonctionne hors ligne.
- **Données scientifiques locales.** Le catalogue et l’enquête sont intégrés au build et validés. Ils prennent le relais quand l’API ne répond pas à temps.
- **Séparation public / privé.** Seuls le HTML de l’application et les fichiers publics du manifeste sont mis en cache. Ne le sont jamais : `/api/**`, les comptes, les requêtes autres que GET, les erreurs et les réponses privées. Aucune requête n’est rejouée automatiquement.
- **Détection réelle.** Elle combine les événements du navigateur, une sonde de l’origine qui contourne le cache, l’état de l’API publique et un contrôle périodique. Ce contrôle ne tourne que si la page est visible : toutes les 45 s en ligne, de 8 à 60 s sinon. Le trajet simulé ne change jamais l’état réseau affiché.
- **Disponible hors ligne, après préparation** : accueil, frise et horloge temporelle, plan, six salles, quatorze expositions et annotations, catalogue et recherche, mission, ateliers, OceanGuard 2D, enquête, passeport, thèmes, langues, traversée et Chrono Express.
- **Serveur nécessaire** : inscription, connexion, déconnexion, suppression de compte et synchronisation de la progression du compte.

## Conformité au défi Eurotunnel

| Exigence Getlink | Réponse |
|---|---|
| Mode « Traversée sous la Manche » | Entrée dédiée dans le musée, panneau d’embarquement, contrôleur persistant |
| Usage malgré une connexion coupée | Service Worker, archives préparées, navigation et rechargement hors ligne |
| Usage avec une connexion très dégradée | Délais bornés, état DEGRADED, données locales en secours |
| Remous : l’écran tremble légèrement | Secousse brève de tout l’écran ; alternative en mouvement réduit |
| Tunnel : passage en mode sombre | Thème sombre temporaire, préférence restaurée |
| Contrôle britannique : passage en anglais | Interface en anglais ; page et progression conservées |
| Retour côté français : retour au français | Interface en français ; état conservé |
| Pause en famille : activité hors connexion | Chrono Express, chronologie scientifique bilingue |
| Messages clairs | Communications temporelles avec une phrase simple ; statut permanent en trois parties |
| Intégration au projet principal | Même musée, mêmes URL, mêmes données ; extension sans refonte |

## Technologies

- **Frontend** : React 19, Vite 7, Tailwind CSS 4, Three.js (scène 3D facultative), Service Worker natif, Cache Storage, API `Intl`.
- **Backend** : Python 3.12, Django 5.2, Django REST Framework 3.16, SQLite (comptes visiteurs).
- **Tests** : `node:test` (85 tests frontend) et tests Django (18). Un parcours Chrome sans interface, piloté par le protocole DevTools, coupe réellement le réseau (`frontend/tests/eurotunnel-browser.cjs`).

## Installation et lancement

Prérequis : **Node.js 20.19 ou plus récent** (vérifié avec 20.19.4 et npm 10.8.2) et **Python 3.12**. Depuis la racine du dépôt, sous PowerShell :

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -B backend\manage.py migrate
.\.venv\Scripts\python.exe -B backend\manage.py runserver 127.0.0.1:8000 --noreload
```

Ouvrir **http://127.0.0.1:8000**. Django sert, sur la même origine, le build `frontend/dist/`, l’API, `/sw.js` et `/horizon-connectivity.txt`. `migrate` crée la base des comptes (`backend/db.sqlite3`, ignorée par Git). Sans elle, le musée fonctionne mais la connexion aux comptes échoue.

- **Le hors-ligne exige le build de production.** `npm run dev` n’enregistre pas le Service Worker. Ouvrir l’application sur `localhost` ou `127.0.0.1` (contexte sécurisé), ou en HTTPS en production.
- **Développement** avec rechargement automatique : `npm.cmd --prefix frontend run dev`. Le serveur Vite lance Django lui-même ; `HORIZON_NO_DJANGO=1` l’en empêche.
- **Tests** :

```powershell
npm.cmd --prefix frontend test
.\.venv\Scripts\python.exe -B backend\manage.py test
```

## Démonstration au jury

Chrome ou Edge, avec l’application servie par le build de production.

1. Ouvrir **http://127.0.0.1:8000**.
2. Cliquer sur **Traversée sous la Manche**.
3. Cliquer sur **Préparer les archives** et attendre *Archives essentielles prêtes*.
4. Ouvrir une exposition, revenir au panneau et cliquer sur **Démonstration accélérée · 4 min**.
5. Couper la connexion réelle (F12 → *Network* → *Offline*, ou couper le Wi-Fi). *Liaison temporelle interrompue* apparaît.
6. Continuer la visite : une exposition jamais ouverte, le plan, l’horloge temporelle, puis recharger la page (F5).
7. Observer les événements : tunnel à 0:25 (mode sombre), remous à 1:00, pause en famille à 1:25, contrôle britannique à 2:30 (anglais), retour côté français à 3:20, fin à 3:50.
8. Cliquer sur **Jouer à Chrono Express**, dans la notification de coupure, sur le bouton « hors ligne » ou à la pause en famille. Finir une manche, toujours hors ligne. Pendant la pause en famille, le trajet est suspendu le temps du jeu.
9. Rétablir la connexion (*No throttling*). *Signal en cours de rétablissement* s’affiche, puis *Liaison temporelle rétablie*.

Les étapes du trajet sont **simulées**. L’indicateur « Réseau réel » ne dépend que de la connexion effective.

## Documentation

- Dossier de présentation : [docs/eurotunnel/EUROTUNNEL.pdf](docs/eurotunnel/EUROTUNNEL.pdf), source modifiable [docs/eurotunnel/EUROTUNNEL.html](docs/eurotunnel/EUROTUNNEL.html)
- Captures d’écran authentiques : [docs/eurotunnel/screenshots/](docs/eurotunnel/screenshots/)

## Limites connues

- Aucun test d’utilisabilité avec des familles. Aucune relecture scientifique indépendante des traductions anglaises.
- Ni le déploiement HTTPS de production, ni la mise à jour entre deux versions publiées n’ont été vérifiés.
- Sous Windows, Django sert les images `.webp` en `application/octet-stream`. Le Service Worker l’accepte pour les images du manifeste. Déclarer `image/webp` côté serveur reste recommandé.
- Ouvrir un second onglet connecté peut afficher « session expirée » dans le premier. La progression est conservée.
- Un appareil qui n’a jamais chargé l’application ne peut pas la démarrer sans réseau : la préparation est indispensable.

## Référence : musée national

### API DRF

| Méthode | Route | Résultat |
| --- | --- | --- |
| GET | `/api/exhibits/` | Catalogue et sources |
| GET | `/api/investigation/` | Signalement initial et choix |
| POST | `/api/investigation/resolve/` | Conséquence et étape suivante |
| GET | `/api/account/` | Visiteur connecté (ou `null`) et sa progression ; dépose le cookie CSRF |
| POST | `/api/account/signup/` · `/login/` · `/logout/` | Ouvre ou ferme la session |
| GET / PUT | `/api/account/progress/` | Lit ou remplace la progression (48 Ko au plus) |
| POST | `/api/account/delete/` | Supprime le compte et sa progression |
| GET | `/sw.js` · `/horizon-connectivity.txt` | Service Worker (`no-cache`) et sonde de connectivité (`no-store`) |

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
| `DJANGO_SECURE_COOKIES` | `1` par défaut hors développement : cookies limités à HTTPS. |
| `DJANGO_BEHIND_HTTPS_PROXY` | `1` quand un proxy termine TLS et transmet `X-Forwarded-Proto`. |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Origines HTTPS acceptées, par exemple `https://exemple.fr`. |
| `DJANGO_NUM_PROXIES` | Nombre de proxys devant Django, pour limiter les tentatives par adresse réelle. |
| `DJANGO_AUTH_RATE` | Limite des tentatives de mot de passe, `20/min` par défaut. |

Le Service Worker exige HTTPS en production. `/sw.js` ne doit pas être mis en cache de façon immuable.

### Crédits des images

| Fichier | Source et usage |
| --- | --- |
| `frontend/assets/carina.jpg`, `carina-gallery.webp` | [NIRCam Image of the “Cosmic Cliffs” in Carina](https://esawebb.org/images/weic2205a/), NASA, ESA, CSA, and STScI. [Conditions ESA/Webb](https://esawebb.org/copyright/). |
| `frontend/assets/pluto.jpg` | [Pluto Dazzles in False Color](https://science.nasa.gov/resource/pluto-dazzles-in-false-color/), NASA/JHUAPL/SwRI. |
| `frontend/assets/arcachon.jpg` | [A Morphing Monument of Sand](https://science.nasa.gov/earth/earth-observatory/a-morphing-monument-of-sand-154130/), NASA Earth Observatory / Wanmei Liang, données Landsat de l’USGS. |
| `frontend/assets/scenes/*.svg`, plan, icônes | Illustrations originales du projet. |

Les images NASA sont utilisées à des fins pédagogiques selon les [directives de réutilisation NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/), sans affiliation ni approbation suggérée. Les captures d’écran du dossier montrent ces images dans l’application.

## Équipe

Équipe **CSI** — Nuit de l’Info 2026.
