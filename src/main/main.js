const { app, BrowserWindow } = require('electron');
const path = require('path');
const { enregistrerHandlers } = require('./ipc');

let fenetre;

function creerFenetre() {
  fenetre = new BrowserWindow({
    width: 1100,
    height: 740,
    minWidth: 900,
    minHeight: 620,
    title: 'Caisse Épicerie',
    backgroundColor: '#f7f5f0',
    webPreferences: {
      // Sécurité : pas de Node dans la page, isolation du contexte,
      // tout passe par le pont défini dans preload.js.
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  fenetre.setMenuBarVisibility(false);
  fenetre.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  enregistrerHandlers();
  creerFenetre();

  // macOS : recréer une fenêtre si on réactive l'app sans fenêtre ouverte.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) creerFenetre();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
