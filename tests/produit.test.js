const test = require('node:test');
const assert = require('node:assert');
const { validerProduit } = require('../src/domain/produit');

test('un produit valide passe', () => {
  const r = validerProduit({ name: 'Pain', price: 1.2, source: 'manual' });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.erreurs.length, 0);
});

test('le nom est obligatoire', () => {
  const r = validerProduit({ name: '   ', price: 1 });
  assert.strictEqual(r.valid, false);
});

test('le prix ne peut pas être négatif', () => {
  const r = validerProduit({ name: 'Pain', price: -2 });
  assert.strictEqual(r.valid, false);
});

test('le prix doit être un nombre', () => {
  const r = validerProduit({ name: 'Pain', price: 'abc' });
  assert.strictEqual(r.valid, false);
});

test('un produit sans code-barres est valide (saisie manuelle)', () => {
  const r = validerProduit({ name: 'Tomates en vrac', price: 2.5 });
  assert.strictEqual(r.valid, true);
});

test('un code-barres non numérique est refusé', () => {
  const r = validerProduit({ name: 'Pain', price: 1, barcode: '12ab' });
  assert.strictEqual(r.valid, false);
});

test('un code-barres valide est accepté', () => {
  const r = validerProduit({ name: 'Nutella', price: 3.9, barcode: '3017620422003' });
  assert.strictEqual(r.valid, true);
});

test('une source inconnue est refusée', () => {
  const r = validerProduit({ name: 'Pain', price: 1, source: 'xxx' });
  assert.strictEqual(r.valid, false);
});
