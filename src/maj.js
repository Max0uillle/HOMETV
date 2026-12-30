// Mises à jour depuis les versions publiées sur GitHub. Installe seulement quand HOMETV est au repos.
function suivreMaj({ app, noter, auRepos, journal }) {
  if (!app.isPackaged) { noter({ etat: 'dev' }); return { chercher() {}, installer() {} }; }
  const { autoUpdater: a } = require('electron-updater'); let prete = false;
  a.autoDownload = true; a.autoInstallOnAppQuit = true; a.logger = null;
  a.on('checking-for-update', () => noter({ etat: 'recherche' }));
  a.on('update-not-available', () => noter({ etat: 'ajour' }));
  a.on('download-progress', p => noter({ etat: 'telechargement', pc: Math.round(p.percent) }));
  a.on('update-downloaded', i => { prete = true; noter({ etat: 'prete', version: i.version }); });
  a.on('error', e => { journal('maj', e.message); if (!prete) noter({ etat: 'erreur' }); });
  const chercher = () => { if (!prete) a.checkForUpdates().catch(() => {}); }, installer = () => { if (prete) a.quitAndInstall(true, true); };
  setTimeout(chercher, 15000); setInterval(chercher, 6 * 3600e3); setInterval(() => { if (prete && auRepos()) installer(); }, 30000);
  return { chercher, installer };
}
module.exports = { suivreMaj };
