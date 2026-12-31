// Spotify : le vrai site, dans une fenêtre Edge pilotée par HOMETV (lui seul sait lire la musique protégée). Un dossier Edge séparé par compte.
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const { err } = require('./fichiers');
const SITE = 'https://open.spotify.com/', PAGE = fs.readFileSync(path.join(__dirname, 'spotify-page.js'), 'utf8'), wait = ms => new Promise(r => setTimeout(r, ms));
function navigateur() {
  const e = process.env, l = [e['ProgramFiles(x86)'], e.ProgramFiles, e.LOCALAPPDATA].filter(Boolean);
  return [...l.map(d => path.join(d, 'Microsoft/Edge/Application/msedge.exe')), ...l.map(d => path.join(d, 'Google/Chrome/Application/chrome.exe'))].find(f => fs.existsSync(f)) || '';
}
const secondes = t => { const m = String(t || '').match(/^\D*((?:\d+:)?\d+:\d\d)$/); return m ? m[1].split(':').reduce((a, x) => a * 60 + +x, 0) : 0; };
// Ce que la page affiche : titre, artiste, pochette, position.
const ETAT = `(()=>{const q=t=>document.querySelector('[data-testid="'+t+'"]'),x=t=>(q(t)||{}).innerText||'',b=q('control-button-playpause'),m=navigator.mediaSession&&navigator.mediaSession.metadata;if(location.host!=='open.spotify.com'||!q('user-widget-link')||!b)return null;const v=document.querySelector('[data-testid="volume-bar"] input[type=range]');return{titre:m&&m.title||x('context-item-link'),artiste:m&&m.artist||x('context-item-info-artist')||x('context-item-info-subtitles'),img:m&&m.artwork.length?m.artwork[m.artwork.length-1].src:(q('cover-art-image')||{}).src||'',t:x('playback-position'),d:x('playback-duration'),lit:/^pau/i.test(b.getAttribute('aria-label')||''),vol:v?Math.round((v.value-v.min)/(v.max-v.min)*100):null}})()`;
const BOUTON = { jp: 'control-button-playpause', suiv: 'control-button-skip-forward', prec: 'control-button-skip-back' };
class Spotify {
  // devant(pid) met la fenêtre au premier plan ; noter({ musique | ecrit | ferme | sorti | recherche }) prévient HOMETV.
  constructor(o) { Object.assign(this, { compte: null, p: null, musique: null, images: new Map(), x: 640, y: 360 }, o); }
  get ouvert() { return !!this.p; }
  async ouvrir(id) {
    if (this.p && this.compte === id) return this.pret; await this.fermer();
    this.compte = id; const pret = this.pret = this.lancer(id).catch(async e => { this.journal('spotify', e.message); await this.fermer(); throw e.clair ? e : err('Spotify ne démarre pas'); }); return pret;
  }
  async lancer(id) {
    const exe = navigateur(); if (!exe) throw err('Microsoft Edge est introuvable sur ce PC'); const d = path.join(this.dossier, id); fs.mkdirSync(d, { recursive: true }); const { z, ici } = this.ecran();
    const p = this.p = spawn(exe, ['--user-data-dir=' + d, '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-background-mode', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disk-cache-size=150000000', '--autoplay-policy=no-user-gesture-required', '--remote-debugging-pipe', '--force-device-scale-factor=' + z, '--window-position=' + ici.join(), ...(this.options || []), '--app=' + SITE], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
    let tampon = '', n = 0; const at = this.att = new Map(); p.stdio[3].on('error', () => {}); p.stdio[4].on('error', () => {}); p.stdio[4].setEncoding('utf8');
    p.stdio[4].on('data', t => { tampon += t; let i; while ((i = tampon.indexOf('\0')) >= 0) { let m; try { m = JSON.parse(tampon.slice(0, i)); } catch { m = {}; } tampon = tampon.slice(i + 1); if (m.id) { const a = at.get(m.id); at.delete(m.id); if (a) { clearTimeout(a.t); m.error ? a.non(new Error(m.error.message)) : a.oui(m.result); } } else if (this.p === p) this.evenement(m); } });
    const parti = new Promise((_, non) => { const fin = m => { for (const a of at.values()) { clearTimeout(a.t); a.non(new Error(m)); } at.clear(); non(new Error(m)); if (this.p === p) this.oublier(true); }; p.once('error', e => fin(e.message)); p.once('exit', () => fin('Edge s’est fermé')); }); parti.catch(() => {});
    this.d = (method, params = {}, s = this.s) => new Promise((oui, non) => { const i = ++n, t = setTimeout(() => { at.delete(i); non(new Error('Edge ne répond pas : ' + method)); }, 8000); at.set(i, { oui, non, t }); p.stdio[3].write(JSON.stringify({ id: i, method, params, ...(s ? { sessionId: s } : {}) }) + '\0'); });
    const etapes = async () => {
      let c; for (let k = 0; k < 75 && !c; k++) { await wait(200); c = ((await this.d('Target.getTargets', {}, null)).targetInfos || []).find(x => x.type === 'page' && /spotify\.com/.test(x.url)); } if (!c) throw new Error('page introuvable');
      this.cible = c.targetId; this.s = (await this.d('Target.attachToTarget', { targetId: c.targetId, flatten: true }, null)).sessionId;
      await this.d('Page.enable'); await this.d('Runtime.enable'); await this.d('Runtime.addBinding', { name: 'hometvDire', executionContextName: 'hometv' }); await this.d('Page.addScriptToEvaluateOnNewDocument', { source: PAGE, worldName: 'hometv', runImmediately: true });
      this.f = (await this.d('Browser.getWindowForTarget', { targetId: c.targetId }, null)).windowId; await this.placer();
    };
    await Promise.race([etapes(), parti]); this.boucle(p);
  }
  evenement({ method, params: a, sessionId }) {
    if (sessionId !== this.s) return;
    if (method === 'Runtime.executionContextCreated' && a.context.name === 'hometv' && a.context.auxData.frameId === this.cible) { this.monde = a.context.id; this.habiller(); }
    if (method === 'Runtime.executionContextDestroyed' && a.executionContextId === this.monde) this.monde = null; if (method === 'Runtime.executionContextsCleared') this.monde = null;
    if (method === 'Runtime.bindingCalled' && a.name === 'hometvDire' && a.executionContextId === this.monde) { let m; try { m = JSON.parse(a.payload); } catch { return; } if (typeof m.action === 'string') this.action(m.action); if ('ecrit' in m) this.noter({ ecrit: m.ecrit === true }); }
  }
  // J : dans la page de Spotify ; h : dans notre script, isolé de la page.
  async J(x) { const r = await this.d('Runtime.evaluate', { expression: x, returnByValue: true, userGesture: true }); return (r.result || {}).value; }
  async h(x) { if (!this.monde) return null; const r = await this.d('Runtime.evaluate', { expression: 'hometvS.' + x, returnByValue: true, contextId: this.monde }).catch(() => null); return r && r.result ? r.result.value : null; }
  habiller() { const t = this.theme(); return this.h(`theme(${JSON.stringify(t.halo)},${JSON.stringify(t.ac)})`); }
  dire(m) { if (this.p) this.h(`dire(${JSON.stringify(String(m))})`); }
  etatFenetre(windowState) { return this.d('Browser.setWindowBounds', { windowId: this.f, bounds: { windowState } }, null); }
  // Toujours en plein écran sur l'écran de HOMETV, même s'il y en a plusieurs.
  async placer() { const { ici } = this.ecran(); await this.etatFenetre('normal'); await this.d('Browser.setWindowBounds', { windowId: this.f, bounds: { left: ici[0] + 20, top: ici[1] + 20, width: 1100, height: 620 } }, null); await this.etatFenetre('fullscreen'); }
  async bienPlacee() { const b = (await this.d('Browser.getWindowBounds', { windowId: this.f }, null)).bounds, { ici } = this.ecran(); return b.windowState === 'fullscreen' && Math.abs(b.left - ici[0]) < 40 && Math.abs(b.top - ici[1]) < 40; }
  async afficher() { if (!this.p) return; await this.devant(this.p.pid); if (this.f && !await this.bienPlacee()) { await this.placer(); await this.devant(this.p.pid); } }
  async cacher() { if (this.p) await this.reduire(this.p.pid); }
  async boucle(p) { let vide = 0; while (this.p === p) { try { const e = await this.J(ETAT); if (this.p !== p) return; if (e && e.titre) { vide = 0; await this.suivre(e); } else if (++vide > 3 && this.musique) { this.musique = null; this.noter({ musique: null }); } } catch (e) { if (this.p !== p) return; } await wait(900); } }
  async suivre(e) {
    let u = null; try { u = new URL(e.img); } catch {} const ok = u && u.protocol === 'https:' && /(^|\.)(scdn\.co|spotifycdn\.com)$/.test(u.hostname), cle = ok ? (u.pathname.match(/([A-Za-z0-9_-]{8,80})$/) || [])[1] || null : null;
    this.voulue = cle; if (cle && !this.images.has(cle)) { this.images.set(cle, null); this.charger(cle, u.href); }
    const t = secondes(e.t), reste = /^\s*[-−]/.test(e.d || ''), d = secondes(e.d) + (reste ? t : 0), maintenant = Date.now(); if (e.lit) this.joue = maintenant;
    const m = { titre: String(e.titre).slice(0, 200), artiste: String(e.artiste || '').slice(0, 200), cle: cle && this.images.get(cle) ? cle : this.musique && this.musique.titre === e.titre ? this.musique.cle : null, t: Math.min(t, d || t), d, lit: !!e.lit, vol: e.vol, actif: !!e.lit || maintenant - (this.joue || 0) < 600000 };
    if (JSON.stringify(m) !== JSON.stringify(this.musique)) { this.musique = m; this.noter({ musique: m }); }
  }
  async charger(cle, u) { try { const r = await fetch(u, { signal: AbortSignal.timeout(8000), redirect: 'error' }), b = Buffer.from(await r.arrayBuffer()); if (r.ok && b.length < 3e6 && b[0] === 0xFF && b[1] === 0xD8) { this.images.set(cle, b); if (this.musique && !this.musique.cle && this.voulue === cle) { this.musique = { ...this.musique, cle }; this.noter({ musique: this.musique }); } } } catch (e) { this.journal('pochette', e.message); setTimeout(() => this.images.delete(cle), 5000); } while (this.images.size > 12) this.images.delete(this.images.keys().next().value); }
  lirePochette(cle) { return this.images.get(cle) || null; }
  async commande(c) { if (this.p && BOUTON[c]) await this.J(`(()=>{const b=document.querySelector('[data-testid="${BOUTON[c]}"]');if(b)b.click()})()`); }
  async volume(v) { v = Math.max(0, Math.min(100, Math.round(Number(v)) || 0)); if (this.p) await this.J(`(()=>{const e=document.querySelector('[data-testid="volume-bar"] input[type=range]');if(!e)return;e.step='any';const v=+e.min+(e.max-e.min)*${v}/100;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);for(const t of['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))})()`); }
  async souris(type, o = {}) { await this.d('Input.dispatchMouseEvent', { type, x: this.x, y: this.y, ...o }); }
  async cliquer(x, y, double) { this.x = x; this.y = y; await this.souris('mouseMoved'); for (let n = 1; n <= (double ? 2 : 1); n++) { await this.souris('mousePressed', { button: 'left', clickCount: n }); await this.souris('mouseReleased', { button: 'left', clickCount: n }); } }
  async touche(k) { const c = { Enter: 13, Backspace: 8, Escape: 27 }[k]; if (!c || !this.p) return; await this.h('laisser()'); await this.d('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: c, ...(k === 'Enter' ? { text: '\r' } : {}) }); await this.d('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: c }); }
  async faire(a) {
    if (!this.p) return; if (['haut', 'bas', 'gauche', 'droite'].includes(a)) return this.h(`aller('${a}')`);
    if (a === 'ok') { const r = await this.h('ok()'); if (!r) return; if (r.recherche && !this.telephone()) return this.noter({ recherche: true }); await this.cliquer(r.x, r.y, r.double); if (r.texte && !this.telephone()) this.dire('Écris avec l’iPhone ou un clavier'); return; }
    if (a === 'retour') { const r = await this.h('retour()'); if (r === 'echap') return this.touche('Escape'); if (r === 'sortir') return this.noter({ sorti: true }); if (r === 'arriere') { const l = await this.d('Page.getNavigationHistory'), av = l.entries[l.currentIndex - 1]; if (av && av.url.startsWith(SITE)) return this.J('history.back()'); return /^https:\/\/open\.spotify\.com\//.test(l.entries[l.currentIndex].url) ? this.J(`(document.querySelector('[data-testid="home-button"]')||{click(){}}).click()`) : this.d('Page.navigate', { url: SITE }); } if (r === null) this.noter({ sorti: true }); }
  }
  async pointer(dx, dy) { if (!this.p) return; const v = await this.h('vue()'); if (!v) return; this.x = Math.max(2, Math.min(v[0] - 2, this.x + dx)); this.y = Math.max(2, Math.min(v[1] - 2, this.y + dy)); this.h(`curseur(${this.x},${this.y})`); if (!this.enMouvement) { this.enMouvement = true; try { await this.souris('mouseMoved'); } catch {} this.enMouvement = false; } }
  async clic() { if (this.p) await this.cliquer(this.x, this.y); }
  async molette(d) { if (this.p) await this.h(`defiler(${-Number(d) || 0})`); }
  async page_(d) { if (this.p) await this.h(`defiler(${d === 'haut' ? -1 : 1}*innerHeight*.6,true)`); }
  async texte(n, t) { if (!this.p) return; for (let k = 0; k < n; k++) await this.touche('Backspace'); if (t) await this.d('Input.insertText', { text: t }); }
  // On écrit dans la recherche du site : changer de page couperait la musique.
  async chercher(t) { if (!this.p) return; const ok = await this.J(`(()=>{const e=document.querySelector('[data-testid="search-input"]');if(!e)return false;e.focus();e.select();return true})()`); if (!ok) return this.dire('Connecte-toi d’abord à Spotify'); await this.d('Input.insertText', { text: t }); await wait(500); await this.touche('Enter'); await wait(1500); await this.h('resultats()'); }
  oublier(prevenir) { const av = this.p; this.p = this.s = this.f = this.monde = null; this.compte = null; this.pret = null; if (this.musique) { this.musique = null; this.noter({ musique: null }); } if (av && prevenir) this.noter({ ferme: true }); }
  async fermer() { const p = this.p; if (!p) return; const d = this.d; this.oublier(false); const fini = new Promise(r => p.once('exit', r)); await Promise.race([d('Browser.close', {}, null).catch(() => {}), wait(1500)]); await Promise.race([fini, wait(3000)]); if (p.exitCode === null) p.kill(); }
  // HOMETV se ferme : Edge s'arrête aussi quand son canal se coupe.
  couper() { const p = this.p; if (!p) return; this.p = null; try { p.stdio[3].write(JSON.stringify({ id: 999999, method: 'Browser.close' }) + '\0'); } catch {} }
}
module.exports = { Spotify, secondes, navigateur };
