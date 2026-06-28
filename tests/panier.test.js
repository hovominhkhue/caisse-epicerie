const test = require('node:test');
const assert = require('node:assert');
const panier = require('../src/domain/panier');

test('un panier vide a un total de 0', () => {
  assert.strictEqual(panier.calculerTotal(panier.creerPanier()), 0);
});

test('ajouter un produit calcule le sous-total', () => {
  let p = panier.creerPanier();
  p = panier.ajouterProduit(p, { id: 'a', name: 'Pain', price: 1.2 }, 3);
  assert.strictEqual(p.lignes.length, 1);
  assert.strictEqual(p.lignes[0].line_total, 3.6);
  assert.strictEqual(panier.calculerTotal(p), 3.6);
});

test('ajouter deux fois le même produit cumule les quantités', () => {
  let p = panier.creerPanier();
  p = panier.ajouterProduit(p, { id: 'a', name: 'Pain', price: 1 }, 1);
  p = panier.ajouterProduit(p, { id: 'a', name: 'Pain', price: 1 }, 2);
  assert.strictEqual(p.lignes.length, 1);
  assert.strictEqual(p.lignes[0].quantity, 3);
});

test('changer la quantité à 0 retire la ligne', () => {
  let p = panier.creerPanier();
  p = panier.ajouterProduit(p, { id: 'a', name: 'Pain', price: 1 }, 1);
  p = panier.changerQuantite(p, 'a', 0);
  assert.strictEqual(p.lignes.length, 0);
});

test('le total additionne plusieurs lignes et compte les articles', () => {
  let p = panier.creerPanier();
  p = panier.ajouterProduit(p, { id: 'a', name: 'Pain', price: 1.1 }, 2); // 2.20
  p = panier.ajouterProduit(p, { id: 'b', name: 'Lait', price: 0.95 }, 1); // 0.95
  assert.strictEqual(panier.calculerTotal(p), 3.15);
  assert.strictEqual(panier.nombreArticles(p), 3);
});

test('une quantité négative est refusée', () => {
  const p = panier.creerPanier();
  assert.throws(() => panier.ajouterProduit(p, { id: 'a', name: 'X', price: 1 }, -1));
});

test('les fonctions ne modifient pas le panier d\'origine (immuabilité)', () => {
  const p = panier.creerPanier();
  const p2 = panier.ajouterProduit(p, { id: 'a', name: 'X', price: 1 }, 1);
  assert.strictEqual(p.lignes.length, 0);
  assert.strictEqual(p2.lignes.length, 1);
});
