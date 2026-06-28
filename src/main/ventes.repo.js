const { randomUUID } = require('crypto');
const store = require('./store');
const { calculerTotal } = require('../domain/panier');

// Numéro de ticket lisible et unique : T-2026-00042
function genererNumeroTicket() {
  const counters = store.get('counters');
  counters.ticket = (counters.ticket || 0) + 1;
  store.set('counters', counters);
  const n = String(counters.ticket).padStart(5, '0');
  return `T-${new Date().getFullYear()}-${n}`;
}

// Enregistre une vente à partir d'un panier validé.
// On RECOPIE le nom, la catégorie et le prix dans chaque ligne :
// le ticket reste fidèle même si le produit change de prix ou est supprimé plus tard.
function enregistrer(panier, { payment_method = 'cash' } = {}) {
  if (!panier || !Array.isArray(panier.lignes) || panier.lignes.length === 0) {
    throw new Error('Impossible de valider une vente vide.');
  }

  const now = new Date().toISOString();
  const vente = {
    id: randomUUID(),
    ticket_number: genererNumeroTicket(),
    total_amount: calculerTotal(panier),
    payment_method,
    status: 'validated',
    sold_at: now,
    created_at: now,
    items: panier.lignes.map((l) => ({
      id: randomUUID(),
      product_id: l.product_id || null,
      product_name: l.product_name,
      product_category: l.product_category || null,
      unit_price: l.unit_price,
      quantity: l.quantity,
      line_total: l.line_total,
    })),
  };

  const sales = store.get('sales');
  sales.push(vente);
  store.set('sales', sales);
  return vente;
}

// Historique, du plus récent au plus ancien. `date` (YYYY-MM-DD) filtre une journée.
function lister({ date = null } = {}) {
  let sales = store.get('sales');
  if (date) sales = sales.filter((v) => v.sold_at.startsWith(date));
  return [...sales].sort((a, b) => b.sold_at.localeCompare(a.sold_at));
}

function trouverParTicket(ticket_number) {
  return store.get('sales').find((v) => v.ticket_number === ticket_number) || null;
}

module.exports = { enregistrer, lister, trouverParTicket, genererNumeroTicket };
