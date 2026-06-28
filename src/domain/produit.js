// Règles de validation d'un produit.
// Fonctions PURES -> testables sans Electron.

function validerProduit(data) {
  const erreurs = [];

  // Nom obligatoire
  if (!data || typeof data.name !== 'string' || data.name.trim() === '') {
    erreurs.push('le nom est obligatoire');
  }

  // Prix : nombre >= 0
  const prix = Number(data && data.price);
  const prixVide = !data || data.price === '' || data.price === null || data.price === undefined;
  if (prixVide || Number.isNaN(prix)) {
    erreurs.push('le prix doit être un nombre');
  } else if (prix < 0) {
    erreurs.push('le prix ne peut pas être négatif');
  }

  // Code-barres : optionnel, mais s'il est présent il doit être numérique (6 à 14 chiffres)
  if (data && data.barcode != null && data.barcode !== '') {
    if (!/^[0-9]{6,14}$/.test(String(data.barcode))) {
      erreurs.push('le code-barres doit contenir 6 à 14 chiffres');
    }
  }

  // Source : si fournie, doit être l'une des deux logiques métier
  if (data && data.source != null && !['openfoodfacts', 'manual'].includes(data.source)) {
    erreurs.push("la source doit être 'openfoodfacts' ou 'manual'");
  }

  return { valid: erreurs.length === 0, erreurs };
}

module.exports = { validerProduit };
