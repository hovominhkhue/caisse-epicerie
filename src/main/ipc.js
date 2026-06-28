const { ipcMain, dialog, BrowserWindow } = require('electron');
const produitsRepo = require('./produits.repo');
const ventesRepo = require('./ventes.repo');
const off = require('./openfoodfacts');
const exporter = require('./export');
const store = require('./store');

// Tout passe par des canaux IPC nommés. Le renderer n'accède jamais
// directement aux données ni au système : il invoque ces handlers.
function enregistrerHandlers() {
  // --- Produits ---
  ipcMain.handle('produits:lister', (_e, options) => produitsRepo.lister(options || {}));
  ipcMain.handle('produits:ajouter', (_e, data) => produitsRepo.ajouter(data));
  ipcMain.handle('produits:modifier', (_e, { id, changements }) => produitsRepo.modifier(id, changements));
  ipcMain.handle('produits:retirer', (_e, id) => produitsRepo.retirer(id));

  // Recherche OpenFoodFacts : renvoie un résultat structuré (jamais d'exception côté UI).
  ipcMain.handle('produits:chercherOFF', async (_e, barcode) => {
    try {
      const produit = await off.chercherParCodeBarres(barcode);
      return { ok: true, produit }; // produit peut être null (introuvable -> saisie manuelle)
    } catch (err) {
      return { ok: false, code: err.code || 'ERREUR', message: err.message };
    }
  });

  // --- Ventes ---
  ipcMain.handle('ventes:enregistrer', (_e, { panier, options }) =>
    ventesRepo.enregistrer(panier, options || {})
  );
  ipcMain.handle('ventes:lister', (_e, options) => ventesRepo.lister(options || {}));
  ipcMain.handle('ventes:trouverParTicket', (_e, t) => ventesRepo.trouverParTicket(t));

  // --- Export (le dialogue système permet de choisir où enregistrer) ---
  ipcMain.handle('export:csv', async (e, options) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Exporter les ventes (CSV)',
      defaultPath: `ventes-${new Date().toISOString().slice(0, 10)}.csv`,
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    });
    if (canceled || !filePath) return { ok: false, canceled: true };
    exporter.exporterVentesCSV(filePath, options || {});
    return { ok: true, filePath };
  });

  ipcMain.handle('export:ticketPDF', async (e, ticket_number) => {
    const vente = ventesRepo.trouverParTicket(ticket_number);
    if (!vente) return { ok: false, message: 'Ticket introuvable.' };
    const win = BrowserWindow.fromWebContents(e.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Exporter le ticket (PDF)',
      defaultPath: `${vente.ticket_number}.pdf`,
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (canceled || !filePath) return { ok: false, canceled: true };
    await exporter.exporterTicketPDF(filePath, vente);
    return { ok: true, filePath };
  });

  // --- Paramètres (langue, thème) ---
  ipcMain.handle('parametres:lire', () => store.get('settings'));
  ipcMain.handle('parametres:ecrire', (_e, settings) => {
    const courant = store.get('settings');
    const maj = { ...courant, ...settings, updated_at: new Date().toISOString() };
    store.set('settings', maj);
    return maj;
  });

  // --- Confirmation d'une action importante (sans quitter l'écran) ---
  ipcMain.handle('ui:confirmer', async (e, { titre, message }) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: ['Annuler', 'Confirmer'],
      defaultId: 1,
      cancelId: 0,
      title: titre || 'Confirmation',
      message: message || 'Confirmer cette action ?',
    });
    return response === 1;
  });
}

module.exports = { enregistrerHandlers };
