// YouTube, dans sa version pour télé : tout se fait aux flèches. Une session séparée par profil, connexion par QR code.
const { WebContentsView, session } = require('electron'), path = require('path'), { Naka } = require('./naka');
const ACCUEIL = 'https://www.youtube.com/tv', TELE = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36';
const permis = u => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(youtube|google)\.com$/.test(x.hostname); } catch { return false; } };
const TOUCHES = { haut: 'Up', bas: 'Down', gauche: 'Left', droite: 'Right', ok: 'Return', retour: 'Escape' };
class YouTube extends Naka {
  get z() { return 1; }
  get lit() { return !!this.c && /#\/(watch|shorts)/.test(this.c.getURL()); }
  creer(p) {
    this.profil = p.id; this.gx = this.gy = 0; const partition = 'persist:youtube-' + p.id, s = session.fromPartition(partition);
    if (!s.hometv) { s.hometv = true; s.setUserAgent(TELE); s.setPermissionRequestHandler((_, n, ok) => ok(false)); s.setPermissionCheckHandler(() => false); s.on('will-download', e => e.preventDefault()); }
    const vue = this.vue = new WebContentsView({ webPreferences: { partition, contextIsolation: true, sandbox: true, backgroundThrottling: false, preload: path.join(__dirname, 'preload-youtube.js') } });
    vue.setBackgroundColor('#0f0f0f'); this.fenetre.contentView.addChildView(vue); const c = vue.webContents;
    // Échap sur le premier écran : YouTube ferme sa page, on revient aux profils.
    const sortir = () => { if (this.vue !== vue) return; const v = this.visible; this.fermer(); if (v) this.noter({ sorti: true }); };
    c.on('destroyed', sortir); c.on('close', sortir); c.on('render-process-gone', () => { if (this.vue !== vue) return; this.fermer(); this.noter({ ferme: true }); });
    c.setWindowOpenHandler(() => ({ action: 'deny' })); c.on('will-navigate', (e, u) => { if (!permis(u)) e.preventDefault(); });
    c.on('did-fail-load', (_, code, d, url, main) => { if (main && code !== -3) { this.journal('youtube', code + ' ' + d); this.noter({ erreur: 'YouTube ne répond pas. Vérifie la connexion Internet.' }); } });
    c.on('before-input-event', (e, k) => { if (this.synthese || k.type !== 'keyDown' || k.control || k.alt || k.meta) return; const a = { Escape: 'retour', BrowserHome: 'accueil', F1: 'accueil', ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite', Enter: 'ok' }[k.key]; if (a) { e.preventDefault(); this.action(a); } });
    this.pubYt = false; c.ipc.on('youtube', (e, m) => { if (this.vue !== vue || e.senderFrame !== c.mainFrame || !m) return; if ('ok' in m) { if (m.ok === true && this.demande) this.touche('Return'); this.demande = false; return; }
      this.pubYt = m.pub === true; this.passer = m.passer === true ? 'Passer la pub' : null; const n = Math.min(999, Math.max(0, Math.floor(Number(m.dans)) || 0)); this.noter({ page: { lecteur: false, passer: this.passer, pub: null, attente: this.pubYt && !this.passer ? (m.bientot === true ? 'Tu pourras passer la pub' + (n ? ' dans ' + n + ' s' : ' bientôt') : 'Pub en cours' + (n ? ' : encore ' + n + ' s' : '')) : null } }); });
    c.loadURL(ACCUEIL).catch(() => {});
  }
  faire(a) { if (!this.c) return 'profils'; if (TOUCHES[a]) this.touche(TOUCHES[a]); }
  touche(k) { const c = this.c; if (!c) return; this.synthese = true; clearTimeout(this.tS); c.sendInputEvent({ type: 'keyDown', keyCode: k }); c.sendInputEvent({ type: 'keyUp', keyCode: k }); this.tS = setTimeout(() => { this.synthese = false; }, 60); }
  async cadreVideo() { return this.lit ? super.cadreVideo() : null; }
  async video(cmd) { if (cmd !== 'plein' && !(this.pubYt && cmd !== 'lecture' && cmd !== 'pause')) return super.video(cmd); }
  // Pavé tactile : un glissement vaut une flèche, une touche vaut OK.
  pointer(dx, dy) { this.gx += dx; this.gy += dy; clearTimeout(this.tG); this.tG = setTimeout(() => { this.gx = this.gy = 0; }, 350); const h = Math.abs(this.gx) > Math.abs(this.gy), v = h ? this.gx : this.gy; if (Math.abs(v) < 110) return; this.gx = this.gy = 0; this.faire(h ? (v > 0 ? 'droite' : 'gauche') : v > 0 ? 'bas' : 'haut'); }
  clic() { this.faire('ok'); }
  molette(d) { this.gm = (this.gm || 0) + d; if (Math.abs(this.gm) < 120) return; this.faire(this.gm > 0 ? 'haut' : 'bas'); this.gm = 0; }
  page_(d) { this.faire(d); }
  // Seulement quand YouTube affiche son bouton « Ignorer ».
  sauter() { if (this.c && this.passer) { this.demande = true; this.c.send('youtube'); } }
  texte() {}
  chercher(t) { const c = this.c; if (!c) return; const h = '#/search?q=' + encodeURIComponent(t); c.executeJavaScript(`location.hash=${JSON.stringify(h)},0`).catch(() => {}); c.focus(); clearTimeout(this.tR); this.tR = setTimeout(() => { if (this.c === c && !/#\/search/.test(c.getURL())) this.dire('Choisis d’abord un compte ou Invité'); }, 1500); }
}
module.exports = { YouTube };
