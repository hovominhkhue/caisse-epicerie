const { randomUUID } = require('crypto');
const store = require('./store');
const { validerProduit } = require('../domain/produit');

// Liste le catalogue. Par défaut : seulement les produits actifs.
// `recherche` filtre sur le nom ou le code-barres (pour retrouver vite un article).
function lister({ inclureInactifs = false, recherche = '' } = {}) {
  let produits = store.get('products');
  if (!inclureInactifs) produits = produits.filter((p) => p.is_active);
  if (recherche) {
    const q = String(recherche).toLowerCase().trim();
    produits = produits.filter(
      (p) =>
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.includes(q))
    );
  }
  return produits.sort((a, b) => a.name.localeCompare(b.name));
}

function trouver(id) {
  return store.get('products').find((p) => p.id === id) || null;
}

function trouverParCodeBarres(barcode) {
  if (!barcode) return null;
  return store.get('products').find((p) => p.barcode === barcode) || null;
}

function ajouter(data) {
  const { valid, erreurs } = validerProduit(data);
  if (!valid) throw new Error('Produit invalide : ' + erreurs.join(', '));

  // Le code-barres est unique dans le catalogue.
  if (data.barcode && trouverParCodeBarres(data.barcode)) {
    throw new Error('Un produit avec ce code-barres existe déjà.');
  }

  const now = new Date().toISOString();
  const produit = {
    id: randomUUID(),
    barcode: data.barcode || null,
    name: data.name.trim(),
    brand: data.brand || null,
    category: data.category || null,
    image_url: data.image_url || null,
    price: Number(data.price),
    source: data.source === 'openfoodfacts' ? 'openfoodfacts' : 'manual',
    is_active: true,
    created_at: now,
    updated_at: now,
  };

  const produits = store.get('products');
  produits.push(produit);
  store.set('products', produits);
  return produit;
}

function modifier(id, changements) {
  const produits = store.get('products');
  const i = produits.findIndex((p) => p.id === id);
  if (i === -1) throw new Error('Produit introuvable.');

  const maj = { ...produits[i], ...changements, updated_at: new Date().toISOString() };
  const { valid, erreurs } = validerProduit(maj);
  if (!valid) throw new Error('Produit invalide : ' + erreurs.join(', '));
  maj.price = Number(maj.price);

  produits[i] = maj;
  store.set('products', produits);
  return maj;
}

// Retirer = suppression LOGIQUE (is_active=false).
// On ne supprime jamais physiquement : l'historique des ventes garde sa référence.
function retirer(id) {
  return modifier(id, { is_active: false });
}

module.exports = { lister, trouver, trouverParCodeBarres, ajouter, modifier, retirer };
