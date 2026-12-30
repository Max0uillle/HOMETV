// Le module de mise à jour emballé se charge-t-il ?
const { app } = require('electron'); app.whenReady().then(() => { try { const u = require('../sortie/win-unpacked/resources/app.asar/node_modules/electron-updater'); console.log('MAJ', typeof u.autoUpdater.checkForUpdates); } catch (e) { console.log('MAJ ERREUR', e.message); } app.exit(); });
