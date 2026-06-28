const fs = require('fs');
const PDFDocument = require('pdfkit');
const ventesRepo = require('./ventes.repo');

function formaterPrix(n) {
  return Number(n).toFixed(2);
}

// Échappe une valeur pour le CSV (séparateur ';', guillemets doublés).
function echapper(s) {
  s = String(s == null ? '' : s);
  return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// Export CSV des ventes (une ligne par article vendu). Pour le comptable.
function exporterVentesCSV(cheminFichier, { date = null } = {}) {
  const ventes = ventesRepo.lister({ date });
  const lignes = [
    ['ticket', 'date', 'produit', 'categorie', 'prix_unitaire', 'quantite', 'sous_total', 'paiement'].join(';'),
  ];

  for (const v of ventes) {
    for (const it of v.items) {
      lignes.push(
        [
          v.ticket_number,
          v.sold_at,
          echapper(it.product_name),
          echapper(it.product_category),
          formaterPrix(it.unit_price),
          it.quantity,
          formaterPrix(it.line_total),
          v.payment_method,
        ].join(';')
      );
    }
  }

  // BOM UTF-8 : Excel ouvre le fichier avec les bons accents.
  fs.writeFileSync(cheminFichier, '\ufeff' + lignes.join('\r\n'), 'utf8');
  return cheminFichier;
}

// Export PDF d'un ticket de caisse (format ~80 mm, comme un vrai ticket).
function exporterTicketPDF(cheminFichier, vente) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: [226, 700], margin: 16 });
    const flux = fs.createWriteStream(cheminFichier);
    doc.pipe(flux);

    doc.fontSize(15).text('Épicerie', { align: 'center' });
    doc.fontSize(9).text(`Ticket ${vente.ticket_number}`, { align: 'center' });
    doc.text(new Date(vente.sold_at).toLocaleString('fr-FR'), { align: 'center' });
    doc.moveDown();

    doc.fontSize(9);
    for (const it of vente.items) {
      doc.text(`${it.quantity} x ${it.product_name}`);
      doc.text(
        `${formaterPrix(it.unit_price)} €     ${formaterPrix(it.line_total)} €`,
        { align: 'right' }
      );
    }

    doc.moveDown();
    doc.fontSize(13).text(`TOTAL : ${formaterPrix(vente.total_amount)} €`, { align: 'right' });
    doc.fontSize(8).text(`Paiement : ${vente.payment_method}`, { align: 'right' });
    doc.moveDown();
    doc.fontSize(8).text('Merci de votre visite !', { align: 'center' });

    doc.end();
    flux.on('finish', () => resolve(cheminFichier));
    flux.on('error', reject);
  });
}

module.exports = { exporterVentesCSV, exporterTicketPDF };
