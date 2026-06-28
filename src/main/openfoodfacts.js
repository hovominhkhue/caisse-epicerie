// Appel à l'API publique OpenFoodFacts pour enrichir un produit via son code-barres.
// Deux cas possibles (les deux logiques métier du sujet) :
//   - produit trouvé  -> on pré-remplit la fiche
//   - produit absent   -> on renvoie null, l'utilisateur saisit à la main
// En cas de coupure réseau, on lève une erreur de code 'RESEAU' (l'app reste utilisable hors-ligne).

const BASE = 'https://world.openfoodfacts.org/api/v2/product/';

async function chercherParCodeBarres(barcode) {
  if (!barcode) throw new Error('Code-barres manquant.');

  const url =
    `${BASE}${encodeURIComponent(barcode)}.json` +
    `?fields=product_name,brands,categories,image_front_small_url`;

  let reponse;
  try {
    reponse = await fetch(url, {
      headers: { 'User-Agent': 'CaisseEpicerie/1.0 (projet etudiant SupDeVinci)' },
    });
  } catch (e) {
    const err = new Error('Pas de connexion à OpenFoodFacts.');
    err.code = 'RESEAU';
    throw err;
  }

  if (!reponse.ok) throw new Error('Réponse OpenFoodFacts invalide.');

  const data = await reponse.json();
  if (data.status !== 1 || !data.product) {
    return null; // introuvable -> saisie manuelle
  }

  const p = data.product;
  return {
    barcode: String(barcode),
    name: p.product_name || '',
    brand: p.brands || null,
    category: (p.categories || '').split(',')[0]?.trim() || null,
    image_url: p.image_front_small_url || null,
    source: 'openfoodfacts',
  };
}

module.exports = { chercherParCodeBarres };
