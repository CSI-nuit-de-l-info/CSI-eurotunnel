# Horizon 2046 — Build the Future

Musée interactif en français pour la Nuit de l’Info 2026. La frise relie dix archives, défis et récits prospectifs. La visite guidée et la consultation libre alimentent un passeport local. L’enquête de 2046 a deux branches et quatre fins. Les choix du public changent les informations et les décisions auxquelles il accède.

**Statut : prototype d’entraînement.** L’éligibilité et les règles relatives au développement avant la compétition restent à confirmer. La Phase 1 consolide la fiabilité du musée. La Phase 2 relie les activités existantes dans un parcours guidé.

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
.\.venv\Scripts\python.exe -B backend\manage.py runserver 127.0.0.1:8000 --noreload
```

Ouvrir http://127.0.0.1:8000. Django sert `frontend/dist/` et l’API sur la même origine. Aucune migration de base de données n’est nécessaire.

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
.\.venv\Scripts\python.exe -B backend\manage.py test museum_api -v 2
npm.cmd --prefix frontend test
node frontend/tests/check-parity.mjs .venv/Scripts/python.exe
npm.cmd --prefix frontend run build
```

Les tests Django couvrent le catalogue, les deux branches et les quatre fins, ainsi que le rejet d’un choix invalide. Les tests Node couvrent le catalogue vide, les réponses invalides, le délai d’attente, l’annulation, les cas de repli et les refus HTTP, ainsi que les transitions de mission, la restauration, la réinitialisation et la validation des pièces. Le contrôle de parité compare le catalogue, l’ouverture du dossier et chacune des six décisions au vrai client HTTP de test Django.

Avant la Phase 1, les **3 tests Django** passaient. Après la Phase 2, les **3 tests Django et les 10 tests Node** passent. Le **contrôle de parité** et le **build de production** passent aussi. Le build conserve l’avertissement de taille sur le module Three.js chargé à l’approche de la maquette.

Un passage de vérification dans Chrome a couvert la frise, la visite guidée, la recherche, le cockpit, le carnet et son CSV, le thème, les vues 3D/2D, les deux branches en ligne, la reprise après une coupure et une enquête complète sur le serveur statique. Ces contrôles navigateur ont utilisé un profil temporaire.

### Comportement à vérifier

| Situation | Résultat attendu |
| --- | --- |
| Réponse API `200` avec `[]` | « Aucune archive à afficher » et possibilité d’actualiser |
| API indisponible, réponse incompatible ou attente de plus de 4 s | Contenu embarqué et indicateur hors ligne |
| Choix refusé par l’API, par exemple HTTP `400` | Message de refus, choix conservé |
| API rétablie | « Réessayer la connexion » recharge les archives depuis l’API |
| Même choix en ligne et hors ligne sur la même version | Même conséquence et même suite du dossier |

## Mission guidée

1. Sur l’accueil, choisir **Commencer la mission** ou **Explorer librement**. La visite guidée des salles reste accessible depuis l’en-tête.
2. Dans le cockpit du Namib, choisir comment réagir à une mesure ancienne après une perte de liaison. Le choix et son explication apparaissent dans le parcours.
3. Dans le carnet de surf, enregistrer ou sélectionner explicitement une observation, ou utiliser l’exemple fictif. Enregistrer une session et l’ajouter au dossier sont deux actions distinctes.
4. Ouvrir l’enquête et publier une première décision. Recharger la page, puis choisir **Reprendre la mission**. Le dernier résultat publié peut être repris. Les choix encore en cours de saisie ne sont pas restaurés.
5. Terminer l’enquête et vérifier le passeport. Quitter le parcours préserve la progression. Réinitialiser efface le parcours de mission et conserve les sessions de surf et les salles visitées.

Le parcours reste local au navigateur. L’observation sélectionnée est présentée avec son origine et ses limites. Le texte d’une observation réelle n’est pas envoyé à Django. Les deux branches de l’enquête dépendent des choix existants dans le dossier fictif. Le parcours fonctionne aussi sur le serveur statique documenté ci-dessus.

Les domaines des futures salles sont déclarés dans `frontend/src/museumRooms.js`. Les salles sans fiche restent en préparation. La Phase 2 ne comporte ni jumeau numérique ni rapport d’impact final.

## Parcours de démonstration

1. Ouvrir une fiche depuis la frise. Le passeport et la carte de la salle reflètent la visite.
2. Lancer la visite guidée ou chercher « nébuleuse » dans les collections.
3. Dans la maquette de 2046, faire pivoter le littoral, choisir les dunes ou les balises et déclencher une forte pluie. Une vue de dessus interactive est disponible sans WebGL.
4. Ouvrir l’enquête de 2046. Consulter les pièces du dossier, comparer les aperçus de publication et ouvrir le journal des décisions. Publier une observation, puis rejouer en publiant une alerte prématurée pour suivre l’autre branche.
5. Tester la canicule dans le cockpit du Namib. Enregistrer une session dans le carnet de surf, filtrer le journal par spot et exporter un CSV.

Les sessions de surf, le dernier pointage et le passeport restent dans le stockage du navigateur. Les données de l’ancienne version restent lisibles sur la même origine. Les données enregistrées sous une adresse différente, y compris une ouverture directe du fichier, appartiennent à cette adresse. Les réponses de l’enquête sont calculées par l’API sans enregistrer les décisions côté serveur.

La maquette est une scène fictive construite avec Three.js, chargée à proximité de l’atelier. Les retours illustrent les choix de conception du récit.

## API DRF

| Méthode | Route | Résultat |
| --- | --- | --- |
| GET | `/api/exhibits/` | Catalogue et sources |
| GET | `/api/investigation/` | Signalement initial et choix |
| POST | `/api/investigation/resolve/` | Conséquence et étape suivante pour `{"stage":"signalement","choice":"observation"}` |

Image d’ouverture : [Cosmic Cliffs, ESA/Webb](https://esawebb.org/images/weic2205a/) · NASA, ESA, CSA et STScI.
