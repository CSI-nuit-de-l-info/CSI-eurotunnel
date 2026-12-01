# Horizon 2046

Musée interactif en français pour la Nuit de l’Info 2026. La frise relie dix archives, défis et récits prospectifs. La visite guidée et la consultation libre alimentent un passeport local. L’enquête de 2046 a deux branches et quatre fins. Les choix du public changent les informations et les décisions auxquelles il accède.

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
.\.venv\Scripts\python.exe backend\manage.py runserver
```

Ouvrir http://127.0.0.1:8000. Django sert `frontend/dist/` et l’API sur la même origine. Aucune migration de base de données n’est nécessaire.

Pour développer avec rechargement automatique, laisser Django tourner et lancer `npm.cmd --prefix frontend run dev` dans un second terminal. Ouvrir l’adresse affichée par Vite, qui relaie `/api` vers Django.

Le sélecteur de thème suit initialement la préférence système et mémorise le choix manuel sur ce navigateur.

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

Vérification : `npm.cmd --prefix frontend run build` et `.\.venv\Scripts\python.exe backend\manage.py test museum_api`.

Image d’ouverture : [Cosmic Cliffs, ESA/Webb](https://esawebb.org/images/weic2205a/) · NASA, ESA, CSA et STScI.
