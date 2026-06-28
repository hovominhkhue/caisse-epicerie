// Logique du panier (encaissement).
// Fonctions PURES, sans dépendance à Electron ni au stockage -> testables sans lancer l'app.

function arrondir(n) {
  // évite les erreurs de virgule flottante (0.1 + 0.2 ...)
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function creerPanier() {
  return { lignes: [] };
}

function _ligneDepuisProduit(produit, quantite) {
  const prix = Number(produit.price);
  return {
    product_id: produit.id || null,
    product_name: produit.name,
    product_category: produit.category || null,
    unit_price: prix,
    quantity: quantite,
    line_total: arrondir(prix * quantite),
  };
}

// Ajoute un produit. Si le produit est déjà dans le panier, on cumule les quantités.
function ajouterProduit(panier, produit, quantite = 1) {
  if (!Number.isFinite(quantite) || quantite <= 0) {
    throw new Error('La quantité doit être un nombre positif.');
  }
  const lignes = panier.lignes.map((l) => ({ ...l }));
  const existante = produit.id ? lignes.find((l) => l.product_id === produit.id) : null;
  if (existante) {
    existante.quantity += quantite;
    existante.line_total = arrondir(existante.unit_price * existante.quantity);
  } else {
    lignes.push(_ligneDepuisProduit(produit, quantite));
  }
  return { lignes };
}

// Change la quantité d'une ligne. À 0 (ou moins), la ligne est retirée.
function changerQuantite(panier, productId, quantite) {
  if (quantite <= 0) return retirerLigne(panier, productId);
  const lignes = panier.lignes.map((l) =>
    l.product_id === productId
      ? { ...l, quantity: quantite, line_total: arrondir(l.unit_price * quantite) }
      : { ...l }
  );
  return { lignes };
}

function retirerLigne(panier, productId) {
  return { lignes: panier.lignes.filter((l) => l.product_id !== productId).map((l) => ({ ...l })) };
}

function calculerTotal(panier) {
  return arrondir(panier.lignes.reduce((s, l) => s + l.line_total, 0));
}

function nombreArticles(panier) {
  return panier.lignes.reduce((s, l) => s + l.quantity, 0);
}

module.exports = {
  creerPanier,
  ajouterProduit,
  changerQuantite,
  retirerLigne,
  calculerTotal,
  nombreArticles,
  arrondir,
};
