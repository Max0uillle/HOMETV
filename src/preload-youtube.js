// Affiche les messages de HOMETV (le volume, par exemple) par-dessus YouTube. Rien n'est exposé à la page.
const { ipcRenderer } = require('electron');
let bulle, t;
ipcRenderer.on('naka', (_, m) => {
  if (!m.message || !document.documentElement) return;
  if (!bulle || !bulle.isConnected) { bulle = document.createElement('div'); bulle.setAttribute('popover', 'manual'); bulle.style.cssText = 'all:initial;position:fixed;inset:28px 28px auto auto;margin:0;border:0;padding:14px 20px;border-radius:14px;background:#15181df2;color:#fff;font:600 20px Segoe UI,sans-serif;pointer-events:none;z-index:2147483647'; document.documentElement.append(bulle); }
  bulle.textContent = m.message; try { if (bulle.matches(':popover-open')) bulle.hidePopover(); bulle.showPopover(); } catch {} bulle.style.display = 'block'; clearTimeout(t); t = setTimeout(() => { bulle.style.display = 'none'; }, 2200);
});
// Pendant une pub : signale le bouton « Ignorer » de YouTube quand il est là, sinon le temps restant. Rien n'est passé tout seul.
const vu = s => [...document.querySelectorAll(s)].find(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); });
const bouton = () => vu('ytlr-skip-button-renderer');
let dit = '';
const pub = () => { const passer = !!bouton(), n = parseInt((vu('ytlr-skip-ad-timer-renderer') || {}).innerText, 10); return { passer, pub: passer || !!vu('ytlr-ads-player-actions-container,ytlr-ad-attribution'), dans: !passer && n > 0 ? n : 0, bientot: !passer && !!vu('ytlr-skip-ad-renderer') }; };
setInterval(() => { if (!document.body) return; const m = pub(), t = JSON.stringify(m); if (t !== dit) { dit = t; ipcRenderer.send('youtube', m); } }, 300);
// L'appui vient de la personne : on place la sélection sur « Ignorer », puis HOMETV envoie OK.
ipcRenderer.on('youtube', () => { const b = bouton(); if (!b) return; const d = [b, ...b.querySelectorAll('*')].filter(e => e.tabIndex >= 0).at(-1); if (!b.contains(document.activeElement) && d) d.focus(); ipcRenderer.send('youtube', { ok: b.contains(document.activeElement) }); });
