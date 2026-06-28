const { contextBridge, ipcRenderer } = require('electron');

// On expose au renderer une API limitée et explicite, sous `window.api`.
// Le renderer ne voit ni Node, ni le système de fichiers, ni la base : seulement ces fonctions.
contextBridge.exposeInMainWorld('api', {
  produits: {
    lister: (options) => ipcRenderer.invoke('produits:lister', options),
    ajouter: (data) => ipcRenderer.invoke('produits:ajouter', data),
    modifier: (id, changements) => ipcRenderer.invoke('produits:modifier', { id, changements }),
    retirer: (id) => ipcRenderer.invoke('produits:retirer', id),
    chercherOFF: (barcode) => ipcRenderer.invoke('produits:chercherOFF', barcode),
  },
  ventes: {
    enregistrer: (panier, options) => ipcRenderer.invoke('ventes:enregistrer', { panier, options }),
    lister: (options) => ipcRenderer.invoke('ventes:lister', options),
    trouverParTicket: (ticket) => ipcRenderer.invoke('ventes:trouverParTicket', ticket),
  },
  exporter: {
    csv: (options) => ipcRenderer.invoke('export:csv', options),
    ticketPDF: (ticket) => ipcRenderer.invoke('export:ticketPDF', ticket),
  },
  parametres: {
    lire: () => ipcRenderer.invoke('parametres:lire'),
    ecrire: (settings) => ipcRenderer.invoke('parametres:ecrire', settings),
  },
  ui: {
    confirmer: (titre, message) => ipcRenderer.invoke('ui:confirmer', { titre, message }),
  },
});
