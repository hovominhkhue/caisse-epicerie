# Caisse Épicerie

Logiciel de caisse pour une épicerie de quartier — **application desktop Electron**.
Gérer un catalogue (enrichi via l'API **OpenFoodFacts** ou saisi à la main), encaisser des
clients, consulter l'historique des ventes et exporter des fichiers pour le comptable.
L'application fonctionne **hors-ligne**, bascule entre **français et anglais** et propose un
thème **clair / sombre**, mémorisés d'une ouverture à l'autre.

> Le nom affiché (« Caisse Épicerie ») se change dans `src/renderer/i18n/fr.json` et `en.json`
> (clé `app.title`) et dans `src/renderer/index.html`.

## Prérequis

- [Node.js](https://nodejs.org/) **18 ou plus** (testé avec Node 20+).

## Installation

```bash
git clone <url-du-depot>
cd caisse-epicerie
npm install
```

## Lancement

```bash
npm start
```

## Tests

Les tests portent sur la logique métier (calcul du panier, validation des produits) :

```bash
npm test
```

## Construire l'installeur

```bash
npm run dist
```

L'installeur est généré dans `release/` (Windows : installeur **NSIS** `.exe`).

## Captures d'écran

### Écran de caisse

![Écran de caisse](docs/caisse.png)

### Catalogue

_À ajouter : `docs/catalogue.png` (écran Catalogue avec quelques produits)._

![Catalogue](docs/catalogue.png)

### Application installée et lancée (preuve du packaging)

_À ajouter : `docs/installee.png` (l'app installée via l'installeur, en cours d'exécution)._

![Application installée](docs/installee1.png)
![Application installée](docs/installee2.png)

## Architecture

```
src/
  main/        Processus principal (Node.js) : fenêtre, IPC, stockage, API, exports
    main.js          Point d'entrée Electron (fenêtre + cycle de vie)
    ipc.js           Canaux IPC (pont sécurisé main <-> renderer)
    store.js         Stockage local JSON (electron-store)
    produits.repo.js Accès aux produits (CRUD)
    ventes.repo.js   Accès aux ventes (lignes embarquées dans le ticket)
    openfoodfacts.js Appel de l'API OpenFoodFacts
    export.js        Génération CSV et PDF
  domain/      Logique métier pure (testée, sans Electron)
    panier.js        Total, quantités, ajout/retrait
    produit.js       Validation d'un produit
  preload/
    preload.js       contextBridge : expose une API sûre au renderer
  renderer/    Interface (HTML/CSS/JS) + traductions FR/EN
tests/         Tests unitaires (node:test)
build/         Ressources de build (icône)
```

### Choix techniques

- **electron-store (JSON)** plutôt que SQLite : pas de module natif à compiler, donc une
  installation et un packaging plus simples sur le poste de la caisse.
- **Sécurité** : `contextIsolation` activé, `nodeIntegration` désactivé, `sandbox` activé.
  Le renderer passe toujours par le pont du preload, jamais directement par le système.
- **Ticket figé** : le nom et le prix sont recopiés dans chaque ligne de vente, donc un ticket
  passé ne change pas même si le prix du produit évolue ou si le produit est retiré.