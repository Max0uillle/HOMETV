// HOMETV : application principale. Garde l'état commun à la TV et à l'iPhone.
const { app, BrowserWindow, ipcMain, screen, shell, powerSaveBlocker } = require('electron');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { pathToFileURL } = require('url'); const QR = require('qrcode');
const { Pilote } = require('./pilote'), { Fichiers, err } = require('./fichiers'), { Serveur, adresse } = require('./serveur'), { Naka } = require('./naka'), { YouTube } = require('./youtube'), { Spotify } = require('./spotify'), Recalbox = require('./recalbox'), { suivreMaj } = require('./maj');
const { Fonds } = require('./fonds'), Meteo = require('./meteo');
const { decider, limite, masquer } = require('./premierplan');
const { Reglages, detecterRoms, detecterRecomp, disques, dossiers } = require('./reglages');
const DEV = !app.isPackaged, ESSAI = process.env.HOMETV_ESSAI || '', SIMULE = DEV, GRUB = (DEV && process.env.HOMETV_GRUB) || path.join(process.env.SystemDrive || 'C:', '\\', 'grub2');
if (DEV) app.setPath('userData', ESSAI || path.join(__dirname, '..', 'donnees-dev'));
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const journal = (...m) => { try { const f = path.join(app.getPath('userData'), 'journal.txt'); if (fs.existsSync(f) && fs.statSync(f).size > 1e6) fs.renameSync(f, f + '.ancien'); fs.appendFileSync(f, new Date().toISOString() + ' ' + m.join(' ') + '\n'); } catch {} };
if (!app.requestSingleInstanceLock()) app.exit(0);
const debut = Date.now();
process.on('uncaughtException', e => { journal('plantage', e.stack); if (app.isPackaged && Date.now() - debut > 60000) app.relaunch(); app.exit(1); });
process.on('unhandledRejection', e => journal('erreur', e && e.stack));

// « naka » désigne le site ouvert ou le dernier ouvert ; sites les contient tous.
let fen, reg, serveur, naka, sites, spotify, pastille, maj, veilleur = null, appli = null, dernierGeste = Date.now(), noteAccueil = null;
const entree = new Pilote('entree'), bt = new Pilote('bt'), barre = new Pilote('barre');
const etat = { mode: 'menu', ecran: { nom: 'accueil', titre: 'Accueil' }, naka: { site: 'naka', profil: null, video: null, ecrit: false }, recomp: { ouvert: false, trouve: false }, recalbox: false, profils: [], comptes: [], musique: null, spotify: { compte: null, ecrit: false }, sonJeu: null, son: null, manettes: 0, bt: { radio: null, liste: [], trouves: [], cherche: false }, dossier: { r: -1, rel: '', items: [] }, transferts: [], reglages: {}, clavier: false, telephone: false, meteo: null, fond: null, cache: false, enVeille: false, maj: {}, adresse: '', iphones: 0, version: app.getVersion(), simule: SIMULE };
const tv = m => { if (fen && !fen.isDestroyed()) fen.webContents.send('tv', m); };
function noter(p) { Object.assign(etat, p); tv({ etat: p }); if (serveur) serveur.diffuser(p); const actif = etat.recomp.ouvert || !!(etat.naka.video && etat.naka.video.lit) || !!(etat.musique && etat.musique.lit); if (actif && veilleur === null) veilleur = powerSaveBlocker.start('prevent-display-sleep'); if (!actif && veilleur !== null) { powerSaveBlocker.stop(veilleur); veilleur = null; } }
const message = m => { tv({ message: m }); if (naka && etat.mode === 'naka') naka.dire(m); if (etat.mode === 'spotify') spotify.dire(m); };
const noterReglages = () => noter({ profils: [...reg.v.profils].sort((a, b) => b.vu - a.vu).map(({ id, nom, couleur, photo, page, reprise: r }) => ({ id, nom, couleur, photo, reprise: r && r.page === page ? { titre: r.titre, t: r.t, d: r.d } : null })), comptes: comptes().map(({ id, nom, couleur, photo }) => ({ id, nom, couleur, photo })), recomp: { ...etat.recomp, trouve: !!reg.v.recomp }, reglages: { zoom: sites ? Math.round(sites.naka.z * 100) : reg.v.zoom, sons: reg.v.sons, veille: reg.v.veille, ville: reg.v.ville && reg.v.ville.nom, demarrage: reg.v.demarrage, roms: reg.v.roms, recomp: reg.v.recomp } });
const comptes = () => [...reg.v.profils.filter(p => p.id !== 'fabien-amandine'), ...reg.v.comptes];
const sys = f => path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', f);

async function devant() { if (fen.isMinimized()) fen.restore(); fen.show(); fen.setAlwaysOnTop(true); fen.moveTop(); fen.focus(); fen.setAlwaysOnTop(false); if (!ESSAI || process.env.HOMETV_PREMIER) { await entree.dire('devant', String(fen.getNativeWindowHandle().readBigUInt64LE())).catch(() => {}); fen.focus(); } }
const LISTE = { naka: 'profils', youtube: 'youtube' };
function ouvrirSite(nom, id) {
  geste(); const p = reg.v.profils.find(x => x.id === id); if (!p) throw err('Profil inconnu'); const deSpotify = etat.mode === 'spotify'; for (const s of Object.values(sites)) if (s.nom !== nom) s.fermer(); naka = sites[nom];
  p.vu = Math.max(...reg.v.profils.map(x => x.vu)) + 1; reg.garder(); noterReglages(); const n = etat.naka;
  noter({ mode: 'naka', naka: { site: nom, profil: id, nom: p.nom, video: null, ecrit: false, page: n.site === nom && n.profil === id ? n.page : null } }); naka.ouvrir(p); devant().then(() => { if (deSpotify) spotify.cacher(); if (etat.mode === 'naka' && naka.c) naka.c.focus(); });
}
// Spotify : la fenêtre passe devant HOMETV ; ailleurs, elle reste réduite et la musique continue.
async function ouvrirSpotify(id) {
  geste(); const p = comptes().find(x => x.id === id); if (!p) throw err('Compte inconnu'); if (!(spotify.ouvert && spotify.compte === id)) message('Ouverture de Spotify…');
  naka.cacher(); clavier(false); noter({ mode: 'spotify', naka: { ...etat.naka, video: null }, spotify: { compte: id, nom: p.nom, ecrit: false } });
  try { await spotify.ouvrir(id); } catch (e) { if (etat.mode === 'spotify' && etat.spotify.compte === id) await accueil('spotify'); throw e; }
  if (etat.mode !== 'spotify') return spotify.cacher(); if (etat.spotify.compte === id) await spotify.afficher();
}
// Pendant un jeu, une petite pastille passe quand le morceau change, sans prendre la main.
let dernierMorceau = '';
function suivreMorceau(m) {
  if (!m) return; const k = m.titre + '|' + m.artiste; if (k === dernierMorceau || !m.lit) return; if (!m.cle && (suivreMorceau.n = (suivreMorceau.n || 0) + 1) < 4) return; suivreMorceau.n = 0; const premier = !dernierMorceau; dernierMorceau = k; if (!premier && etat.mode === 'appli') montrerPastille(m).catch(e => journal('pastille', e.message));
}
async function montrerPastille(m) {
  if (!pastille || pastille.isDestroyed()) { pastille = new BrowserWindow({ width: 520, height: 96, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false } }); pastille.setIgnoreMouseEvents(true); pastille.setAlwaysOnTop(true, 'screen-saver'); await pastille.loadFile(path.join(__dirname, 'tv', 'pastille.html')); }
  const e = screen.getDisplayMatching(fen.getBounds()).bounds, z = Math.max(1, e.width / 1600), l = Math.round(520 * z), h = Math.round(96 * z); pastille.setBounds({ x: e.x + e.width - l, y: e.y, width: l, height: h }); pastille.webContents.setZoomFactor(z); const d = m.cle && spotify.lirePochette(m.cle);
  pastille.showInactive(); pastille.webContents.executeJavaScript(`montrer(${JSON.stringify({ titre: m.titre, artiste: m.artiste, image: d ? 'data:image/jpeg;base64,' + d.toString('base64') : '' })})`); clearTimeout(montrerPastille.t); montrerPastille.t = setTimeout(() => { if (!pastille.isDestroyed()) pastille.hide(); }, 3700);
}
async function lireSonJeu(v = -1) { const n = appli ? await entree.dire('mixeur', { p: [...appli.pids], v }) : -1; const s = n >= 0 ? n : null; if (s !== etat.sonJeu) noter({ sonJeu: s }); }
async function accueil(ecran = 'accueil') { const deSpotify = etat.mode === 'spotify'; geste(); naka.cacher(); clavier(false); if (etat.mode === 'naka') { reg.garder(); noterReglages(); } noter({ mode: 'menu', naka: { ...etat.naka, video: null } }); tv({ aller: ecran }); await devant(); if (deSpotify) spotify.cacher(); fen.webContents.focus(); }
function clavier(on) { if (etat.clavier === on) return; noter({ clavier: on }); naka.mettreClavier(on); if (on) fen.webContents.focus(); else if (etat.mode === 'naka' && naka.c) naka.c.focus(); }
function geste() { dernierGeste = Date.now(); if (etat.enVeille) { noter({ enVeille: false }); return true; } return false; }

// Une action vient de la manette, du clavier ou de l'iPhone ; elle va là où la personne se trouve.
const VK = { haut: 0x26, bas: 0x28, gauche: 0x25, droite: 0x27, ok: 0x0D, retour: 0x1B };
// Qui pilote ? Avec le téléphone, on écrit sur son clavier : celui de la TV reste fermé.
function piloter(source) { const tel = source === 'iphone'; if (etat.telephone === tel) return; noter({ telephone: tel }); if (tel && etat.clavier && etat.mode === 'naka') clavier(false); }
// Une manette qui imite aussi un clavier enverrait tout en double.
let derniere = ['', 0];
function action(a, source) {
  if (source === 'tv') { const t = Date.now(); if (derniere[0] === a && t - derniere[1] < 45) return; derniere = [a, t]; }
  piloter(source);
  if (geste()) return;
  if (a === 'accueil') return accueil();
  if (etat.mode === 'menu' || etat.clavier) return tv({ action: a });
  if (etat.mode === 'naka') { if (a === 'options' && naka.nom === 'youtube') a = 'lecture'; if (a === 'lecture' || a === 'plein') return naka.video(a); if (!VK[a]) return; const s = naka.faire(a); if (s === 'profils') return accueil(LISTE[naka.nom]); if (s) return volume(s === 'volume+' ? 5 : -5); return; }
  if (etat.mode === 'spotify') return a === 'lecture' || a === 'options' ? spotify.commande('jp') : spotify.faire(a);
  if (etat.mode === 'appli' && source === 'iphone' && VK[a]) return entree.dire('touche', VK[a]);
}
async function lireSon() { try { const [v, m] = await entree.dire('son'); noter({ son: { v, muet: !!m } }); } catch { noter({ son: null }); } }
async function volume(d) {
  if (etat.mode === 'appli' || etat.mode === 'spotify') { await entree.dire('touche', d > 0 ? 0xAF : 0xAE); return lireSon(); }
  if (!etat.son) await lireSon(); if (!etat.son) throw err('Aucune sortie audio');
  const [v, m] = await entree.dire('volume', Math.max(0, Math.min(100, etat.son.v + d))); noter({ son: { v, muet: !!m } }); tv({ volume: true }); if (etat.mode === 'naka') naka.dire('Volume ' + v + ' %');
}

// La barre des tâches reste cachée tant que HOMETV ou le jeu est à l'écran, et revient pour le bureau.
let barreOccupee = false, barreVoulue = 0;
async function suivreBarre() {
  if ((ESSAI && !process.env.HOMETV_PREMIER) || barreOccupee || !fen || fen.isDestroyed()) return; barreOccupee = true;
  try {
    const focus = !!BrowserWindow.getFocusedWindow(), nom = focus ? '' : await entree.dire('avant');
    const m = masquer({ mode: etat.mode, focus, reduit: fen.isMinimized(), nom, moi: path.basename(process.execPath, '.exe') });
    if (m === false && !fen.isMinimized() && ++barreVoulue < 2) return; // une fenêtre de passage ne la fait pas clignoter
    if (m !== false) barreVoulue = 0; if (m !== null) await barre.dire('barre', !m);
  } catch (e) { journal('barre', e.message); } finally { barreOccupee = false; }
}
// RecompLauncher : on suit le lanceur et tous les jeux qu'il ouvre.
async function processus() { return (await entree.dire('procs')).trim().split('\n').map(l => { const [p, pp, ...n] = l.trim().split('|'); return { p: +p, pp: +pp, n: n.join('|').toLowerCase() }; }); }
async function lancerRecomp() {
  const deSpotify = etat.mode === 'spotify';
  if (appli) { noter({ mode: 'appli' }); naka.cacher(); const v = await entree.dire('reprendre', [...appli.pids]); if (!v) { await accueil(); throw err('La fenêtre du jeu est introuvable'); } if (v === 1) fen.minimize(); if (deSpotify || v === 1) spotify.cacher(); return; }
  const exe = reg.v.recomp; if (!exe || !fs.existsSync(exe)) { noterReglages(); throw err('RecompLauncher est introuvable. Choisis son emplacement dans les paramètres.'); }
  naka.cacher(); clavier(false); const p = spawn(exe, [], { cwd: path.dirname(exe), detached: true, stdio: 'ignore' });
  await new Promise((ok, non) => { p.once('spawn', ok); p.once('error', () => non(err('RecompLauncher ne démarre pas'))); }); p.unref();
  const moi = appli = { pids: new Set([p.pid]), nom: path.basename(exe).toLowerCase(), vides: 0, t: Date.now() };
  noter({ mode: 'appli', recomp: { ...etat.recomp, ouvert: true }, sonJeu: null }); if (deSpotify) spotify.cacher(); suivreAppli(moi);
}
async function suivreAppli(moi) {
  while (appli === moi) {
    await new Promise(r => setTimeout(r, 1200)); let l; try { l = await processus(); } catch { continue; }
    const vivants = new Map(l.map(x => [x.p, x])), avant = moi.pids; moi.pids = new Set();
    for (const x of l) if (avant.has(x.p) || x.n === moi.nom) moi.pids.add(x.p);
    for (let plus = true; plus;) { plus = false; for (const x of l) if (!moi.pids.has(x.p) && (moi.pids.has(x.pp) || (avant.has(x.pp) && !vivants.has(x.pp)))) { moi.pids.add(x.p); plus = true; } }
    if (moi.pids.size) moi.vides = 0; else if (++moi.vides >= 2) { appli = null; noter({ recomp: { ...etat.recomp, ouvert: false } }); if (etat.mode === 'appli') await accueil(); else if (etat.mode === 'menu') tv({ message: 'RecompLauncher est fermé' }); }
  }
}

// Recalbox : un seul démarrage dessus, puis le PC revient à son choix habituel.
let versRecalbox = false;
async function lancerRecalbox() {
  if (versRecalbox) return; if (etat.transferts.length) throw err('Attends la fin de l’envoi en cours');
  versRecalbox = true;
  try {
    try { Recalbox.preparer(GRUB); } catch (e) { try { Recalbox.annuler(GRUB); } catch {} throw e.clair ? e : err('Impossible de préparer Recalbox'); }
    if (SIMULE) { message('Simulation : le PC redémarrerait sur Recalbox'); return; }
    message('Le PC redémarre sur Recalbox…');
    const code = await new Promise(ok => { const p = spawn(sys('shutdown.exe'), ['/r', '/t', '3'], { windowsHide: true, stdio: 'ignore' }); p.once('error', () => ok(-1)); p.once('exit', ok); });
    if (code !== 0) { Recalbox.annuler(GRUB); throw err('Windows a refusé de redémarrer'); }
  } finally { versRecalbox = false; }
}

async function ouvrirDossier(a = {}) { const l = await fichiers.lister(a.r, a.rel); if (l.r === -1 && l.items.length === 1 && !a.haut) return ouvrirDossier({ r: 0, rel: '' }); noter({ dossier: { ...l, choix: a.choix || '' } }); return l; }
const rafraichir = () => ouvrirDossier({ r: etat.dossier.r, rel: etat.dossier.rel }).catch(() => ouvrirDossier());
const fichiers = new Fichiers(() => reg.v.roms, p => shell.trashItem(p).catch(() => { throw err('Impossible de mettre à la corbeille'); }));
async function recevoir(r, rel, nom, taille, flux) {
  const t = { id: Date.now() + Math.random(), nom, pc: 0 }; let vu = 0; noter({ transferts: [...etat.transferts, t] });
  try { const n = await fichiers.recevoir(r, rel, nom, taille, flux, o => { if (Date.now() - vu > 300) { vu = Date.now(); t.pc = Math.floor(o / taille * 100); noter({ transferts: [...etat.transferts] }); } }); message(n + ' est arrivé'); return n; }
  catch (e) { message(nom + ' : ' + (e.clair ? e.message : 'envoi interrompu')); throw e.clair ? e : err('Envoi interrompu'); }
  finally { noter({ transferts: etat.transferts.filter(x => x !== t) }); rafraichir(); }
}

const noterBt = p => noter({ bt: { ...etat.bt, ...p } });
const uniques = l => [...new Map(l.map(x => [x.nom + (x.id.match(/([0-9a-f]{2}:){5}[0-9a-f]{2}$/i) || [x.id])[0], x])).values()];
async function listerBt() { try { if (etat.bt.radio === null) noterBt({ radio: await bt.dire('btradio', null, 30000) }); if (!etat.bt.radio) return; noterBt({ liste: uniques(await bt.dire('btliste', true, 60000)) }); } catch (e) { journal('bluetooth', e.message); throw err('Le Bluetooth ne répond pas'); } }
async function chercherBt() { if (etat.bt.cherche) return; if (etat.bt.radio === null) await listerBt(); if (!etat.bt.radio) throw err('Aucun adaptateur Bluetooth sur ce PC'); noterBt({ cherche: true, trouves: [] }); try { noterBt({ trouves: uniques(await bt.dire('btliste', false, 60000)) }); } catch { throw err('La recherche a échoué'); } finally { noterBt({ cherche: false }); } }
const profil = id => { const p = [...reg.v.profils, ...reg.v.comptes].find(x => x.id === id); if (!p) throw err('Profil inconnu'); return p; };

let cumul = 0; function defilerMenu(d) { cumul += d; while (Math.abs(cumul) > 90) { tv({ action: cumul > 0 ? 'haut' : 'bas' }); cumul -= Math.sign(cumul) * 90; } }
// Commandes ouvertes à la TV et à l'iPhone.
const COMMUNES = {
  action: (a, s) => action(String(a), s), accueil: () => accueil(),
  aller: async a => { if (!['accueil', 'profils', 'youtube', 'spotify', 'fichiers', 'bluetooth', 'parametres', 'alimentation', 'meteo', 'fonds'].includes(a)) return; await accueil(a); },
  recomp: async (_, s) => { geste(); try { await lancerRecomp(); } catch (e) { if (s === 'iphone') message(e.message); throw e; } },
  recompFermer: async () => { if (!appli) return; if (!await entree.dire('fermer', [...appli.pids])) throw err('Aucune fenêtre à fermer'); },
  naka: id => ouvrirSite('naka', id), youtube: id => ouvrirSite('youtube', id), spotify: id => ouvrirSpotify(id),
  // Musique : disponible partout, sans réveiller la TV ni quitter le jeu.
  musique: a => { if (['jp', 'suiv', 'prec'].includes(a)) return spotify.commande(a); }, musiqueSon: v => spotify.volume(v), jeuSon: v => lireSonJeu(Math.max(0, Math.min(100, Math.round(Number(v)) || 0))), mixeur: () => lireSonJeu(),
  video: a => { if (etat.mode === 'naka' && ['lecture', 'avance', 'recul', 'plein'].includes(a)) return naka.video(a); },
  passer: () => { if (etat.mode === 'naka') naka.sauter(); }, page: d => { if (geste()) return; if (etat.mode === 'spotify') return spotify.page_(d); if (etat.mode === 'naka' && !etat.clavier) return naka.page_(d === 'haut' ? 'haut' : 'bas'); return action(d === 'haut' ? 'haut' : 'bas', 'iphone'); },
  pointeur: a => { if (geste()) return; const [x, y] = (Array.isArray(a) ? a : []).map(v => Math.max(-400, Math.min(400, Number(v) || 0))); if (x === undefined || y === undefined) return; if (etat.mode === 'naka' && !etat.clavier) naka.pointer(x, y); else if (etat.mode === 'spotify') return spotify.pointer(x, y); else if (etat.mode === 'appli') return entree.dire('bouge', [Math.round(x), Math.round(y)]); else tv({ pointeur: [x, y] }); },
  clic: () => { if (geste()) return; if (etat.mode === 'naka' && !etat.clavier) naka.clic(); else if (etat.mode === 'spotify') return spotify.clic(); else if (etat.mode === 'appli') return entree.dire('clic'); else tv({ clic: true }); },
  molette: d => { d = Math.max(-600, Math.min(600, Number(d) || 0)); if (etat.mode === 'naka') naka.molette(d); else if (etat.mode === 'spotify') return spotify.molette(d); else if (etat.mode === 'appli') return entree.dire('molette', Math.round(d)); else defilerMenu(d); },
  texte: a => { geste(); const n = Math.max(0, Math.min(500, Number(a && a.suppr) || 0)), t = String((a && a.ajout) || '').slice(0, 500); if (etat.mode === 'naka') naka.texte(n, t); else if (etat.mode === 'spotify') return spotify.texte(n, t); else if (etat.mode === 'appli') return (async () => { for (let i = 0; i < n; i++) await entree.dire('touche', 8); if (t) await entree.dire('texte', t); })(); else tv({ texte: { suppr: n, ajout: t } }); },
  entree: () => { if (etat.mode === 'naka') { naka.touche('Enter'); clavier(false); } else if (etat.mode === 'spotify') return spotify.touche('Enter'); else if (etat.mode === 'appli') return entree.dire('touche', 13); else tv({ entree: true }); },
  // 1 ou -1 : taille suivante ou précédente ; 0 : taille conseillée ; rien : la suivante, en boucle.
  zoom: d => { const n = sites.naka, l = n.tailles, k = l.indexOf(Math.round(n.z * 100)); reg.changer({ zoom: d === 0 ? 125 : d === 1 || d === -1 ? l[Math.max(0, Math.min(l.length - 1, k + d))] : l[(k + 1) % l.length] }); n.agrandir(); noterReglages(); },
  volume: d => volume(d > 0 ? 5 : -5),
  muet: async () => { if (!etat.son) await lireSon(); if (!etat.son) throw err('Aucune sortie audio'); const [v, m] = await entree.dire('muet', !etat.son.muet); noter({ son: { v, muet: !!m } }); tv({ volume: true }); },
  dossier: a => ouvrirDossier(a || {}), creer: async a => { await fichiers.creer(etat.dossier.r, etat.dossier.rel, a); await rafraichir(); },
  renommer: async a => { await fichiers.renommer(a.r, a.rel, a.nom); await rafraichir(); }, supprimer: async a => { await fichiers.supprimer(a.r, a.rel); await rafraichir(); },
  deplacer: async a => { await fichiers.deplacer(a.r, a.rel, etat.dossier.r, etat.dossier.rel); await rafraichir(); }, ranger: a => fichiers.ranger(etat.dossier.r, etat.dossier.rel, String(a)),
  btListe: listerBt, btChercher: chercherBt,
  btAssocier: async id => { const x = etat.bt.trouves.find(y => y.id === id); if (!x) throw err('Relance la recherche'); const s = await bt.dire('btassocier', id, 60000); if (!/^(Paired|AlreadyPaired)$/.test(s)) throw err('L’association a échoué. Remets la manette en mode association.'); noterBt({ trouves: etat.bt.trouves.filter(y => y.id !== id) }); message(x.nom + ' est associée'); await listerBt(); },
  btOublier: async id => { if (!etat.bt.liste.some(y => y.id === id)) return; const s = await bt.dire('btoublier', id, 30000); if (!/^(Unpaired|AlreadyUnpaired)$/.test(s)) throw err('Windows a refusé d’oublier cet appareil'); await listerBt(); },
  profil: a => { const p = profil(a.id); if (typeof a.nom === 'string') p.nom = a.nom.trim().slice(0, 24) || p.nom; if (/^#[0-9a-f]{6}$/i.test(a.couleur || '')) p.couleur = a.couleur; if (a.photo === '' || (typeof a.photo === 'string' && a.photo.length < 600000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo))) p.photo = a.photo; reg.garder(); noterReglages(); },
  fond: k => fonds.choisir(k), fondSuppr: k => fonds.supprimer(k), fondDuree: () => fonds.duree(),
  sons: () => { reg.changer({ sons: !reg.v.sons }); noterReglages(); }, veilleMin: () => { const l = [2, 5, 10, 15, 0]; reg.changer({ veille: l[(l.indexOf(reg.v.veille) + 1) % l.length] }); noterReglages(); },
  majChercher: () => maj.chercher(), villes: async n => { try { return await Meteo.chercherVille(n); } catch { throw err('La recherche de ville ne répond pas'); } },
  ville: async v => { if (v && !(typeof v.nom === 'string' && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180)) return; reg.changer({ ville: v ? { nom: v.nom.slice(0, 60), lat: Number(v.lat), lon: Number(v.lon) } : null }); noter({ meteo: null }); noterReglages(); await suivreMeteo(); },
  chercher: t => { t = String(t || '').trim().slice(0, 120); if (t && etat.mode === 'naka') naka.chercher(t); if (t && etat.mode === 'spotify') return spotify.chercher(t); },
  recalbox: async (_, s) => { geste(); try { await lancerRecalbox(); } catch (e) { noter({ recalbox: Recalbox.trouver(GRUB) !== null }); if (s === 'iphone') message(e.message); throw e; } },
  bureau: () => { naka.cacher(); clavier(false); noter({ mode: 'menu' }); tv({ aller: 'accueil' }); fen.minimize(); spotify.cacher(); suivreBarre(); },
  alimentation: a => { if (a !== 'eteindre' && a !== 'redemarrer') return; reg.garder(); if (SIMULE) { message(a === 'eteindre' ? 'Simulation : le PC s’éteindrait' : 'Simulation : le PC redémarrerait'); return; } message(a === 'eteindre' ? 'Le PC s’éteint…' : 'Le PC redémarre…'); spawn(sys('shutdown.exe'), [a === 'eteindre' ? '/s' : '/r', '/t', '3'], { windowsHide: true, stdio: 'ignore' }); }
};
// Réservées à la TV.
const TV = {
  pret: () => etat, ecran: a => noter({ ecran: { nom: String(a.nom), titre: String(a.titre), edite: a.edite || null } }), geste: () => { geste(); }, manettes: n => { if (n !== etat.manettes) noter({ manettes: n }); },
  clavier: on => clavier(!!on), touche: k => { if (etat.mode === 'naka' && k === 'Backspace') naka.touche(k); }, veille: () => noter({ enVeille: true }),
  pochette: cle => { const d = spotify.lirePochette(String(cle)); return d ? 'data:image/jpeg;base64,' + d.toString('base64') : ''; },
  chercherSpotify: async t => { const id = spotify.compte; if (!id) return; await ouvrirSpotify(id); if (t) await spotify.chercher(String(t).slice(0, 120)); },
  fondImage: async a => { const d = await fonds.lire(a.cle, a.mini); return d ? 'data:image/jpeg;base64,' + d.toString('base64') : ''; },
  demarrage: () => { reg.changer({ demarrage: !reg.v.demarrage }); auDemarrage(); noterReglages(); },
  parcourir: d => d ? { d, items: dossiers(d), exe: (() => { try { return fs.readdirSync(d).filter(f => /\.exe$/i.test(f)).map(f => path.join(d, f)); } catch { return []; } })() } : { d: '', items: disques(), exe: [] },
  romsAjouter: d => { if (!fs.statSync(d).isDirectory()) return; if (!reg.v.roms.some(x => x.toLowerCase() === d.toLowerCase())) reg.changer({ roms: [...reg.v.roms, d] }); noterReglages(); return ouvrirDossier(); },
  romsRetirer: d => { reg.changer({ roms: reg.v.roms.filter(x => x !== d) }); noterReglages(); return ouvrirDossier(); },
  romsDetecter: () => { const l = detecterRoms().filter(d => !reg.v.roms.some(x => x.toLowerCase() === d.toLowerCase())); if (l.length) reg.changer({ roms: [...reg.v.roms, ...l] }); noterReglages(); ouvrirDossier(); return l.length; },
  recompChemin: f => { if (!/\.exe$/i.test(f) || !fs.existsSync(f)) throw err('Choisis un fichier .exe'); reg.changer({ recomp: f }); noterReglages(); }, recompDetecter: () => { const f = detecterRecomp(); if (f) reg.changer({ recomp: f }); noterReglages(); return f; },
  qr: () => etat.adresse ? QR.toDataURL(etat.adresse, { margin: 2, width: 480, color: { dark: '#15181d', light: '#ffffff' } }) : '', majInstaller: () => maj.installer()
};
let fonds; const noterFond = () => { const f = fonds.etat(); if (JSON.stringify(f) !== JSON.stringify(etat.fond)) { noter({ fond: f }); if (naka) naka.habiller(); if (spotify && spotify.ouvert) spotify.habiller(); } };
let encore; async function suivreMeteo() { clearTimeout(encore); const v = reg.v.ville; if (!v) return; try { const m = await Meteo.temps(v); if (reg.v.ville === v) noter({ meteo: m }); } catch (e) { journal('meteo', e.message); encore = setTimeout(suivreMeteo, 30000); if (etat.meteo && Date.now() - etat.meteo.vu > 3 * 3600000) noter({ meteo: null }); } }
const auDemarrage = () => { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: reg.v.demarrage, args: ['--demarrage'] }); };

// On retient où en est la vidéo de chaque profil, pour l'afficher sur l'accueil.
function suivreReprise(v) { const p = naka.nom === 'naka' && v && v.d > 300 && etat.mode === 'naka' && reg.v.profils.find(x => x.id === etat.naka.profil); if (!p || v.t < 30) return; p.reprise = v.d - v.t < 120 ? null : { page: p.page, titre: naka.titre(), t: v.t, d: v.d }; }
function creerFenetre() {
  fen = new BrowserWindow({ width: 1280, height: 720, fullscreen: !ESSAI, frame: !!ESSAI, show: false, useContentSize: true, backgroundColor: '#15181d', title: 'HOMETV', icon: path.join(__dirname, 'commun', 'icone.ico'), autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload-tv.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
  fen.setMenu(null); const page = path.join(__dirname, 'tv', 'index.html'), w = fen.webContents;
  w.setWindowOpenHandler(() => ({ action: 'deny' })); w.on('will-navigate', e => e.preventDefault());
  w.on('render-process-gone', () => { journal('interface TV relancée'); setTimeout(() => fen.isDestroyed() || w.reload(), 500); });
  fen.on('resize', () => naka && naka.cadrer()); fen.once('ready-to-show', () => { fen.show(); fen.focus(); }); fen.on('closed', () => app.quit());
  // Touche Windows : le menu Démarrer s'ouvre, HOMETV laisse la place au bureau.
  // Une fenêtre que personne n'a demandée ne reste pas devant ; Naka continue pendant ce temps.
  const encore = limite(), surveille = !ESSAI || !!process.env.HOMETV_PREMIER;
  fen.on('blur', () => setTimeout(async () => {
    const passe = () => !surveille || fen.isDestroyed() || fen.isFocused() || fen.isMinimized() || etat.mode === 'appli' || etat.mode === 'spotify'; if (passe()) return;
    const [nom, inactif] = await Promise.all([entree.dire('avant'), entree.dire('inactif')]).catch(() => ['', 0]); if (passe()) return;
    const quoi = decider({ mode: etat.mode, nom: nom || '', inactif, moi: path.basename(process.execPath, '.exe') });
    if (quoi === 'bureau') { naka.cacher(); if (etat.mode === 'naka') { noter({ mode: 'menu' }); tv({ aller: 'accueil' }); } fen.minimize(); }
    if (quoi === 'revenir' && encore()) { journal('premier plan repris à', nom); await devant(); if (etat.mode === 'naka' && !etat.clavier && naka.c) naka.c.focus(); }
  }, 250));
  fen.on('minimize', () => noter({ cache: true })); for (const x of ['restore', 'show', 'focus']) fen.on(x, () => { if (etat.cache && !fen.isMinimized()) noter({ cache: false }); });
  const commun = nom => ({ nom, fenetre: fen, theme: () => fonds.theme(), zoom: () => reg.v.zoom, pleinEcran: !ESSAI, journal, action: a => action(a, 'tv'), page: (id, url) => { const p = reg.v.profils.find(x => x.id === id); if (p && p.page !== url && !/login|connexion|auth|inscription|register/i.test(url)) { p.page = url; clearTimeout(noteAccueil); noteAccueil = setTimeout(() => reg.garder(), 1500); } },
    noter: m => { if (naka.nom !== nom) return; if (m.sorti && etat.mode === 'naka') accueil(LISTE[nom]); if (m.erreur) message(m.erreur); if (m.ferme) { message((nom === 'naka' ? 'Naka' : 'YouTube') + ' s’est fermé'); accueil(LISTE[nom]); } if (m.video && m.video.lit && !(etat.naka.video && etat.naka.video.lit) && etat.musique && etat.musique.lit) spotify.commande('jp').catch(() => {}); if ('video' in m && JSON.stringify(m.video) !== JSON.stringify(etat.naka.video)) { noter({ naka: { ...etat.naka, video: m.video } }); suivreReprise(m.video); } if (m.page) { noter({ naka: { ...etat.naka, page: m.page } }); } if ('ecrit' in m && etat.mode === 'naka') { noter({ naka: { ...etat.naka, ecrit: m.ecrit } }); if (m.ecrit && !etat.telephone) clavier(true); } if (m.video && m.video.lit) dernierGeste = Date.now(); } });
  sites = { naka: new Naka(commun('naka')), youtube: new YouTube(commun('youtube')) }; naka = sites.naka;
  spotify = new Spotify({ dossier: (DEV && process.env.HOMETV_SPOTIFY) || path.join(app.getPath('userData'), 'spotify'), options: ESSAI ? ['--mute-audio'] : [], journal, ecran: () => { const e = screen.getDisplayMatching(fen.getBounds()), z = Number((1.25 * e.scaleFactor).toFixed(2)), p = screen.dipToScreenPoint({ x: e.bounds.x, y: e.bounds.y }); return { z, ici: [Math.round(p.x / z), Math.round(p.y / z)] }; }, reduire: pid => entree.dire('reduire', [pid]).catch(() => {}), theme: () => fonds.theme(), telephone: () => etat.telephone, action: a => { dernierGeste = Date.now(); action(a, 'tv'); }, devant: pid => entree.dire('reprendre', [pid]).catch(() => {}),
    noter: m => { if ('musique' in m) { noter({ musique: m.musique }); suivreMorceau(m.musique); } if ('ecrit' in m && etat.spotify.ecrit !== m.ecrit) noter({ spotify: { ...etat.spotify, ecrit: m.ecrit } }); if (m.sorti && etat.mode === 'spotify') accueil('spotify'); if (m.ferme && etat.mode === 'spotify') { message('Spotify s’est fermé'); accueil('spotify'); } if (m.recherche && etat.mode === 'spotify') accueil().then(() => tv({ chercher: true })); } });
  w.on('before-input-event', () => { dernierGeste = Date.now(); }); return w.loadURL(pathToFileURL(page).href);
}
const pret = app.whenReady().then(async () => {
  reg = new Reglages(app.getPath('userData')); if (!reg.v.recomp || !fs.existsSync(reg.v.recomp)) reg.changer({ recomp: detecterRecomp() }); if (reg.neuf && !ESSAI) reg.changer({ roms: detecterRoms() });
  if (DEV && !reg.v.roms.length) { const d = path.join(app.getPath('userData'), 'ROMs'); for (const x of ['GameCube', 'Nintendo 64/Hacks', 'PlayStation', 'Super Nintendo']) fs.mkdirSync(path.join(d, x), { recursive: true }); reg.changer({ roms: [d] }); }
  noter({ recalbox: Recalbox.trouver(GRUB) !== null }); fonds = new Fonds({ dossier: app.getPath('userData'), reg, changement: noterFond, journal, enLigne: !ESSAI || !!process.env.HOMETV_UNE }); noterFond(); auDemarrage(); noterReglages(); await ouvrirDossier().catch(() => {});
  ipcMain.handle('tv', async (e, c, a) => { if (e.sender !== fen.webContents || e.senderFrame !== fen.webContents.mainFrame) return { e: 'refus' }; const f = Object.hasOwn(TV, c) ? TV[c] : Object.hasOwn(COMMUNES, c) ? COMMUNES[c] : null; if (!f) return { e: 'inconnue' }; if (['clic', 'pointeur', 'molette', 'geste'].includes(c)) piloter('tv'); try { return { v: await f(a, 'tv') }; } catch (x) { if (!x.clair) journal(c, x.stack); return { e: x.clair ? x.message : 'Action impossible' }; } });
  await creerFenetre();
  maj = suivreMaj({ app, journal, noter: m => noter({ maj: { ...m } }), auRepos: () => etat.mode === 'menu' && !appli && !(etat.musique && etat.musique.lit) && !etat.transferts.length && Date.now() - dernierGeste > 120000 });
  serveur = new Serveur({ port: ESSAI ? 0 : reg.v.port, hote: ESSAI || process.env.HOMETV_LOCAL ? '127.0.0.1' : '0.0.0.0', etat: () => etat, envoi: recevoir, fond: fonds, pochette: c => spotify.lirePochette(c), nombre: n => { if (n !== etat.iphones) noter({ iphones: n }); },
    commande: async (c, a) => { if (!Object.hasOwn(COMMUNES, c)) throw err('Commande inconnue'); if (['action', 'clic', 'pointeur', 'molette', 'page', 'texte', 'entree', 'aller', 'naka', 'youtube', 'spotify'].includes(c)) piloter('iphone'); const v = await COMMUNES[c](a, 'iphone'); return c === 'ranger' || c === 'villes' ? v : null; } });
  try { await serveur.demarrer(); const m = () => { const a = adresse(serveur.port); if (a !== etat.adresse) noter({ adresse: a }); }; m(); setInterval(m, 20000); } catch (e) { journal('serveur', e.message); message('La télécommande iPhone est indisponible : le port ' + reg.v.port + ' est déjà utilisé'); }
  suivreBarre(); setInterval(suivreBarre, 1000); suivreMeteo(); setInterval(suivreMeteo, 20 * 60000); fonds.suivre(); setInterval(() => { noterFond(); fonds.suivre(); }, 60000);
  // Spotify laissé ouvert pendant que la musique joue : la veille avec pochette prend la place.
  setInterval(async () => { if (etat.mode === 'spotify' && !etat.spotify.ecrit && etat.musique && etat.musique.lit && reg.v.veille && Date.now() - dernierGeste > reg.v.veille * 60000) { await accueil(); noter({ enVeille: true }); } }, 5000);
  lireSon(); setInterval(() => { if (etat.mode !== 'naka' && !etat.enVeille && etat.mode === 'menu' && reg.v.veille && Date.now() - dernierGeste > reg.v.veille * 60000 && fen.isVisible() && !fen.isMinimized()) noter({ enVeille: true }); }, 5000);
  return { fen, naka: sites.naka, sites, spotify, etat, serveur, reg, noter, COMMUNES, TV };
});
app.on('second-instance', () => pret.then(() => accueil()));
app.on('window-all-closed', () => app.quit());
app.on('quit', () => { if (spotify) spotify.couper(); entree.arreter(); bt.arreter(); barre.arreter(); if (serveur) serveur.arreter(); });
module.exports = { pret };
