// Naka dans un navigateur intégré : une session séparée par profil, pubs refermées, lecteur piloté.
const { WebContentsView, session } = require('electron');
const path = require('path');
const URL_NAKA = 'https://naka.cx';
const chezNaka = u => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)naka\.cx$/.test(x.hostname); } catch { return false; } };
const LIRE = `(()=>{const v=[...document.querySelectorAll('video')].filter(v=>v.readyState>0).sort((a,b)=>(b.duration||0)-(a.duration||0))[0];return v?{lit:!v.paused,t:Math.floor(v.currentTime),d:isFinite(v.duration)?Math.floor(v.duration):0}:null})()`;
const avecVideo = c => `(()=>{const v=[...document.querySelectorAll('video')].filter(v=>v.readyState>0).sort((a,b)=>(b.duration||0)-(a.duration||0))[0];if(v){${c}}})()`;
const limite = (p, ms) => Promise.race([p.catch(() => null), new Promise(r => setTimeout(r, ms, null))]);
class Naka {
  constructor(o) { Object.assign(this, o); this.x = 0; this.y = 0; } // fenetre, action, noter, page, journal
  get c() { return this.vue && !this.vue.webContents.isDestroyed() ? this.vue.webContents : null; }
  ouvrir(p) {
    if (this.profil !== p.id || !this.c) { this.fermer(); this.creer(p); }
    this.vue.setVisible(true); this.visible = true; this.cadrer(); this.habiller(); this.c.focus();
    clearInterval(this.suivi); this.suivi = setInterval(() => this.lire(), 1000);
  }
  creer(p) {
    this.profil = p.id; const partition = 'persist:naka-' + p.id, s = session.fromPartition(partition);
    if (!s.hometv) { s.hometv = true; s.setPermissionRequestHandler((_, n, ok) => ok(n === 'fullscreen')); s.setPermissionCheckHandler((_, n) => n === 'fullscreen'); s.on('will-download', e => e.preventDefault()); }
    this.vue = new WebContentsView({ webPreferences: { partition, contextIsolation: true, sandbox: true, backgroundThrottling: false, preload: path.join(__dirname, 'preload-naka.js') } });
    this.vue.setBackgroundColor('#070a14'); this.fenetre.contentView.addChildView(this.vue);
    const c = this.c; let retour = null;
    const page = url => { if (chezNaka(url)) this.page(p.id, url); };
    const revenir = () => { clearTimeout(retour); retour = null; if (c.isDestroyed() || chezNaka(c.getURL())) return; const h = c.navigationHistory; let i = h.getActiveIndex(); while (i >= 0 && !chezNaka(h.getEntryAtIndex(i).url)) i--; i >= 0 ? h.goToIndex(i) : c.loadURL(URL_NAKA).catch(() => {}); };
    c.on('did-navigate', (_, url) => { this.agrandir(); clearTimeout(retour); retour = null; if (chezNaka(url)) page(url); else if (/^https?:/.test(url)) retour = setTimeout(revenir, 3000); });
    c.on('did-navigate-in-page', (_, url, main) => { if (main) page(url); });
    c.on('dom-ready', () => { this.agrandir(); this.habiller(); if (retour) { clearTimeout(retour); retour = setTimeout(revenir, 600); } });
    c.on('did-fail-load', (_, code, d, url, main) => { if (main && code !== -3 && chezNaka(url)) { this.journal('naka', code + ' ' + d); this.noter({ erreur: 'Naka ne répond pas. Vérifie la connexion Internet.' }); } });
    // Une pub ouverte par un vrai appui se charge normalement, puis sa fenêtre se referme.
    c.setWindowOpenHandler(({ url }) => !/^(https?:|about:blank)/.test(url) ? { action: 'deny' } : { action: 'allow', overrideBrowserWindowOptions: { show: false, parent: this.fenetre, frame: false, autoHideMenuBar: true, skipTaskbar: true, webPreferences: { partition, sandbox: true, contextIsolation: true, preload: undefined } } });
    c.on('did-create-window', w => { this.pub = w; const place = [this.x, this.y]; w.setMenu(null); w.setBounds(this.fenetre.getContentBounds()); w.show(); const wc = w.webContents, debut = Date.now(); wc.setAudioMuted(true); wc.setWindowOpenHandler(() => ({ action: 'deny' }));
      let t; const fin = ms => { clearTimeout(t); t = setTimeout(() => { if (!w.isDestroyed()) w.destroy(); }, ms); };
      // Naka demande de laisser la pub s'afficher sans rien y toucher, puis de la fermer.
      wc.on('before-input-event', (e, k) => { e.preventDefault(); if (k.type === 'keyDown' && k.key === 'Escape') fin(0); });
      fin(8000); wc.on('dom-ready', () => { if (/^https?:/.test(wc.getURL())) fin(Math.max(0, Math.min(1500, 8000 - (Date.now() - debut)))); });
      w.on('closed', () => { clearTimeout(t); if (this.pub === w) this.pub = null; if (place[0] > 1 || place[1] > 1) [this.x, this.y] = place; this.cadrer(); if (this.visible && this.c) this.c.focus(); }); });
    c.on('enter-html-full-screen', () => { this.plein = true; this.lire(); }); c.on('leave-html-full-screen', () => { this.plein = false; this.fenetre.setFullScreen(this.pleinEcran); this.cadrer(); this.lire(); });
    c.on('before-input-event', (e, k) => { if (k.type !== 'keyDown' || k.control || k.alt || k.meta) return;
      const a = { Escape: 'retour', BrowserHome: 'accueil', F1: 'accueil' }[k.key] || (!this.ecrit && { ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite', Enter: 'ok' }[k.key]); if (a && !this.synthese) { e.preventDefault(); this.action(a); } });
    c.on('render-process-gone', () => { this.fermer(); this.noter({ ferme: true }); });
    c.ipc.on('naka', (e, m) => { if (e.senderFrame !== c.mainFrame || !m) return; if (m.clic && [m.clic.x, m.clic.y].every(Number.isFinite)) { const avant = [this.x, this.y]; this.cliquer(m.clic.x * this.z, m.clic.y * this.z); if (m.clic.garder === true) [this.x, this.y] = avant; } if ('ecrit' in m) { this.ecrit = !!m.ecrit; this.noter({ ecrit: this.ecrit }); }
      if ('lecteur' in m) { this.lecteur = !!m.lecteur; this.passer = typeof m.passer === 'string' ? m.passer.slice(0, 40) : null; this.noter({ page: { lecteur: this.lecteur, passer: this.passer, pub: typeof m.pub === 'string' ? m.pub.slice(0, 40) : null } }); }
      if (m.commandes === false) this.finCommandes(); });
    c.loadURL(chezNaka(p.page) ? p.page : URL_NAKA).catch(() => {});
  }
  // Une fenêtre réduite annonce 0 × 0 : on garde l'ancienne taille, sinon le curseur part dans le coin.
  // Taille de Naka. La page garde au moins 1024 points de large, sinon le site passerait en version mobile.
  get tailles() { const w = this.fenetre.getContentSize()[0]; return [100, 110, 125, 150, 175].filter(z => z === 100 || w < 50 || w / z * 100 >= 1024); }
  get z() { const v = Number(this.zoom && this.zoom()) || 100; return Math.max(100, ...this.tailles.filter(t => t <= v)) / 100; }
  // Curseur et cadre aux couleurs du fond d'écran.
  habiller() { if (this.c && this.theme) { const { ac, halo } = this.theme(); this.c.send('naka', { theme: { ac, halo } }); } }
  chercher(t) { if (this.c && !this.enPub) { this.c.loadURL(URL_NAKA + '/search?q=' + encodeURIComponent(t)).catch(() => {}); this.c.focus(); } }
  titre() { return this.c ? this.c.getTitle().replace(/\s*[|·•–—-]\s*naka.*$/i, '').replace(/^naka\s*[|·•–—-]\s*/i, '').trim().slice(0, 60) : ''; }
  agrandir() { if (this.c && Math.abs(this.c.getZoomFactor() - this.z) > 0.005) this.c.setZoomFactor(this.z); }
  cadrer() { if (!this.vue) return; const [w, h] = this.fenetre.getContentSize(); if (w < 50 || h < 50) return; this.w = w; this.h = this.clavier ? Math.round(h * 0.52) : h; this.vue.setBounds({ x: 0, y: 0, width: w, height: this.h }); this.agrandir(); this.x = this.x > 1 ? Math.min(this.x, w - 2) : w / 2; this.y = this.y > 1 ? Math.min(this.y, this.h - 2) : this.h / 2; }
  mettreClavier(on) { this.clavier = on; this.cadrer(); if (on && this.c) setTimeout(() => this.c && this.c.send('naka', { montrer: true }), 80); }
  async cadreVideo() { if (!this.c) return null; const fs = this.c.mainFrame.framesInSubtree; const l = await Promise.all(fs.map(f => limite(f.executeJavaScript(LIRE), 700))); let k = -1; l.forEach((v, i) => { if (v && (k < 0 || v.d > l[k].d)) k = i; }); return k < 0 ? null : { f: fs[k], v: l[k] }; }
  async lire() { if (this.lecture || !this.visible) return; this.lecture = true; try { const x = await this.cadreVideo(); this.noter({ video: x ? { ...x.v, plein: !!this.plein } : null }); } catch {} finally { this.lecture = false; } }
  async video(cmd) {
    const x = await this.cadreVideo(); if (!x) return;
    const sub = x.f !== this.c.mainFrame;
    const js = { lecture: avecVideo('v.paused?v.play().catch(()=>{}):v.pause()'), pause: avecVideo('v.pause()'), avance: avecVideo('v.currentTime=Math.min(v.duration||1e9,v.currentTime+10)'), recul: avecVideo('v.currentTime=Math.max(0,v.currentTime-10)'),
      plein: `document.fullscreenElement?document.exitFullscreen():${avecVideo(sub ? 'document.documentElement.requestFullscreen()' : `(v.closest('[class*=player i],[id*=player i]')||v.parentElement).requestFullscreen()`)}` }[cmd];
    if (js) { await limite(x.f.executeJavaScript(js, true), 1500); this.lire(); }
  }
  quitterPlein() { if (this.c) for (const f of this.c.mainFrame.framesInSubtree) f.executeJavaScript('document.fullscreenElement&&document.exitFullscreen().catch(()=>{}),0').catch(() => {}); }
  get enPub() { return !!this.pub && !this.pub.isDestroyed(); }
  // Garde les commandes du lecteur affichées tant que la croix s'en sert.
  ouvrirCommandes() { clearInterval(this.reveil); this.commandes = true; let k = 0; const r = () => this.c && this.c.sendInputEvent({ type: 'mouseMove', x: Math.round(this.w / 2) + (++k % 2) * 3, y: Math.round(this.h * 0.6) }); r(); this.reveil = setInterval(r, 900); this.c.send('naka', { commandes: true }); }
  finCommandes() { clearInterval(this.reveil); this.commandes = false; }
  sauter() { if (this.c && this.passer) this.c.send('naka', { passer: true }); }
  page_(d) { if (this.c && !this.enPub) this.c.send('naka', { page: d }); }
  faire(a) {
    const c = this.c; if (!c) return 'profils';
    if (this.enPub && a !== 'retour') return;
    if (a === 'retour') { if (this.enPub) return void this.pub.destroy(); if (this.commandes) { this.finCommandes(); return void c.send('naka', { commandes: false }); } if (this.plein) return void this.quitterPlein(); if (c.navigationHistory.canGoBack()) return void c.navigationHistory.goBack(); return 'profils'; }
    if ((this.lecteur || this.plein) && !this.commandes) { if (a === 'ok' && this.passer) return this.sauter(); const v = { ok: 'lecture', gauche: 'recul', droite: 'avance' }[a]; if (v) return void this.video(v); if (this.lecteur) this.ouvrirCommandes(); return; }
    c.send('naka', { action: a });
  }
  cliquer(x, y) { const c = this.c; if (!c) return; c.focus(); x = Math.round(x); y = Math.round(y); if (x <= 1 && y <= 1) { this.journal('naka', 'clic ignoré dans le coin'); return; } this.x = x; this.y = y; c.sendInputEvent({ type: 'mouseMove', x, y }); c.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 }); c.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 }); }
  pointer(dx, dy) { if (!this.c || this.enPub) return; const g = this.w / 1280, y = this.y + dy * g; if (y < 0 || y > this.h) this.molette(-dy * g * 2.5); this.x = Math.max(1, Math.min(this.w - 2, this.x + dx * g)); this.y = Math.max(1, Math.min(this.h - 2, y)); this.c.sendInputEvent({ type: 'mouseMove', x: Math.round(this.x), y: Math.round(this.y) }); this.c.send('naka', { curseur: [this.x / this.z, this.y / this.z] }); }
  clic() { if (this.c && !this.enPub) this.c.send('naka', { taper: [this.x / this.z, this.y / this.z] }); }
  molette(d) { if (!this.c || this.enPub) return; this.c.sendInputEvent({ type: 'mouseWheel', x: Math.round(this.x), y: Math.round(this.y), deltaX: 0, deltaY: Math.round(d), hasPreciseScrollingDeltas: true, canScroll: true }); this.c.send('naka', { defile: true }); }
  touche(k) { const c = this.c; if (!c) return; this.synthese = true; c.sendInputEvent({ type: 'keyDown', keyCode: k }); if (k === 'Enter') c.sendInputEvent({ type: 'char', keyCode: '\r' }); c.sendInputEvent({ type: 'keyUp', keyCode: k }); setTimeout(() => { this.synthese = false; }, 120); }
  texte(suppr, ajout) { const c = this.c; if (!c) return; for (let i = 0; i < suppr; i++) this.touche('Backspace'); if (ajout) c.insertText(ajout); }
  dire(m) { if (this.c && this.visible) this.c.send('naka', { message: m }); }
  cacher() { this.finCommandes(); if (!this.c) return; this.visible = false; clearInterval(this.suivi); this.video('pause').catch(() => {}); if (this.pub && !this.pub.isDestroyed()) this.pub.destroy(); if (this.plein) this.quitterPlein(); this.vue.setVisible(false); }
  fermer() { this.finCommandes(); this.lecteur = false; this.passer = null; clearInterval(this.suivi); this.visible = false; this.plein = false; this.ecrit = false; if (this.pub && !this.pub.isDestroyed()) this.pub.destroy(); if (this.vue) { try { this.fenetre.contentView.removeChildView(this.vue); if (!this.vue.webContents.isDestroyed()) this.vue.webContents.close(); } catch {} this.vue = null; } this.profil = null; }
}
module.exports = { Naka, chezNaka };
