const Store = require('electron-store');

// Stockage local au format JSON, géré par electron-store.
// Pas de serveur ni de réseau : l'app fonctionne hors-ligne.
// On déclare ici le schéma logique et les valeurs par défaut.
const store = new Store({
  name: 'caisse-epicerie',
  defaults: {
    products: [], // catalogue
    sales: [], // ventes (chaque vente embarque ses lignes dans `items`)
    settings: { id: 'app', language: 'fr', theme: 'light', updated_at: null },
    counters: { ticket: 0 }, // pour numéroter les tickets
  },
});

module.exports = store;
