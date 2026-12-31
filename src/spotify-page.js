// Dans la page de Spotify, isolé d'elle : la croix, le cadre de sélection, le curseur et les messages.
(() => {
if (top !== self || globalThis.hometvS) return;
const dire_ = m => { try { hometvDire(JSON.stringify(m)); } catch {} }, SEL = 'a[href],button,input:not([type=range]):not([type=hidden]),[role=button],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio],[role=option],[data-testid=tracklist-row]';
let cur = null, der = null, halo = '#ffe79a', ac = '#23678f', laisse = 0, tC, tM; const style = (e, s) => Object.assign(e.style, s), el = s => { const e = document.createElement('div'); e.setAttribute('aria-hidden', 'true'); style(e, { position: 'fixed', pointerEvents: 'none', zIndex: 2147483647, ...s }); return e; };
const cadre = el({ border: '3px solid', borderRadius: '10px', transition: 'left .14s,top .14s,width .14s,height .14s', display: 'none', boxSizing: 'border-box' }), curs = el({ width: '30px', height: '30px', margin: '-15px 0 0 -15px', borderRadius: '50%', display: 'none', boxSizing: 'border-box' }), bulle = el({ left: '50%', top: '34px', transform: 'translateX(-50%)', padding: '14px 26px', borderRadius: '40px', background: '#15181df0', color: '#fff', font: '600 22px "Segoe UI",sans-serif', display: 'none' });
const poser = () => { for (const e of [cadre, curs, bulle]) if (!e.isConnected && document.documentElement) document.documentElement.append(e); };
// Une chanson, une carte : un seul arrêt, même si elle contient plusieurs boutons.
const rangee = e => { const g = e.closest('[role=row]'); return g && !g.matches('[aria-rowcount]') && !g.querySelector('[role=row],div[role=button]') && g.querySelector('a[href]') && g.getBoundingClientRect().height < 130 ? g : null; };
const unite = e => e.closest('[data-testid=tracklist-row]') || rangee(e) || (e.parentElement && e.parentElement.closest('[role=button]')) || e;
const boite = e => { const r = e.getBoundingClientRect(); return { l: Math.max(0, r.left), t: Math.max(0, r.top), r: Math.min(innerWidth, r.right), b: Math.min(innerHeight, r.bottom) }; };
const visible = e => { const r = boite(e), w = r.r - r.l, h = r.b - r.t; if (w < 9 || h < 9 || e.disabled || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; const x = document.elementFromPoint((r.l + r.r) / 2, (r.t + r.b) / 2); return !!x && (e.contains(x) || x.contains(e) || unite(x) === e); };
function liste() {
  const s = new Set(); for (const e of document.querySelectorAll(SEL)) { const u = unite(e); if (s.has(u)) continue; const g = u.closest('[role=row]'), c = g && g.querySelector('div[role=button]'); if (c && c !== u && u.dataset.testid !== 'tracklist-row') continue; if (u.matches('a') && u.querySelector('button')) continue; if (u.matches('button') && u.closest('a[href]')) continue; s.add(u); }
  const l = [...s].filter(visible), vus = new Map(); return l.filter(e => { if (!e.matches('a')) return true; const p = vus.get(e.href), r = e.getBoundingClientRect(); if (p && Math.abs(p.x - r.x) < 140 && Math.abs(p.y - r.y) < 90) return false; vus.set(e.href, r); return true; });
}
const defileur = e => { for (let p = e; p && p !== document.documentElement; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p; return null; };
const principal = () => defileur(cur && cur.isConnected ? cur : null) || defileur(document.elementFromPoint(innerWidth * .6, innerHeight * .5)) || document.scrollingElement;
function suivre() { poser(); if (!cur || !cur.isConnected) { cadre.style.display = 'none'; return; } const r = cur.getBoundingClientRect(); if (r.width < 2 || r.bottom < 0 || r.top > innerHeight) { cadre.style.display = 'none'; return; } der = r; style(cadre, { display: 'block', left: r.left - 5 + 'px', top: r.top - 5 + 'px', width: r.width + 10 + 'px', height: r.height + 10 + 'px', borderColor: halo, boxShadow: `0 0 0 2px #000a,0 0 18px ${halo}` }); }
function choisir(e) { cur = e; curs.style.display = 'none'; const d = defileur(e), r = e.getBoundingClientRect(); if (d) { const z = d.getBoundingClientRect(), m = Math.min(90, z.height / 5); if (r.top < z.top + m) d.scrollBy({ top: r.top - z.top - m, behavior: 'smooth' }); else if (r.bottom > z.bottom - m) d.scrollBy({ top: r.bottom - z.bottom + m, behavior: 'smooth' }); } suivre(); }
function proche(a) {
  const l = liste(); if (!der) der = { left: innerWidth * .4, top: innerHeight * .15, width: 0, height: 0 }; const o = der, ox = o.left + o.width / 2, oy = o.top + o.height / 2, V = a === 'haut' || a === 'bas', s = a === 'bas' || a === 'droite' ? 1 : -1; let m = null, n = 1e9;
  for (const e of l) { if (e === cur) continue; const r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - ox, dy = r.top + r.height / 2 - oy, av = s * (V ? (s > 0 ? r.top - o.top - o.height : o.top - r.bottom) : (s > 0 ? r.left - o.left - o.width : o.left - r.right)), tr = Math.max(0, V ? Math.max(r.left - o.left - o.width, o.left - r.right) : Math.max(r.top - o.top - o.height, o.top - r.bottom)), dist = Math.abs(av); if ((V ? s * dy : s * dx) < 8 || s * (V ? (s > 0 ? r.top - o.top - o.height : r.bottom - o.top) : (s > 0 ? r.left - o.left - o.width : r.right - o.left)) < -12) continue; if (!V && tr > 40) continue; const q = dist + tr * 3 + Math.abs(V ? dx : dy) * .15; if (q < n) { n = q; m = e; } }
  return m;
}
let attente = 0;
function aller(a, essai = 0) {
  if (document.activeElement && document.activeElement.matches('input')) document.activeElement.blur(); if (!cur || !cur.isConnected || !visible(cur)) { cur = null; if (!essai && !der) { const t = liste(), dans = t.filter(e => e.closest('main,[role=main]')), l = (dans.length ? dans : t).filter(e => { const r = e.getBoundingClientRect(); return r.left > innerWidth * .15 && r.left < innerWidth * .75 && r.top > innerHeight * .06 && r.bottom < innerHeight * .88; }); if (l.length) return choisir(l.reduce((x, y) => { const p = x.getBoundingClientRect(), q = y.getBoundingClientRect(); return q.top < p.top - 8 || (Math.abs(q.top - p.top) <= 8 && q.left < p.left) ? y : x; })); } }
  const m = proche(a), V = a === 'haut' || a === 'bas', d = cur && V ? defileur(cur) : null, reste = d ? (a === 'bas' ? d.scrollHeight - d.clientHeight - d.scrollTop : d.scrollTop) : 0;
  // La suite de la liste passe avant la barre du bas ou du haut.
  if (V && reste > 6 && (!m || defileur(m) !== d) && essai < 2) { d.scrollBy({ top: (a === 'bas' ? 1 : -1) * Math.min(reste, d.clientHeight * .45), behavior: 'instant' }); suivre(); const moi = ++attente; setTimeout(() => { if (moi === attente) aller(a, essai + 1); }, 120); return; }
  if (m) choisir(m);
}
function ok() {
  if (!cur || !cur.isConnected || !visible(cur)) return null; let c = cur, double = false; if (cur.dataset.testid === 'tracklist-row') { const b = cur.querySelector('[aria-colindex="1"] button'); if (b) c = b; else double = true; }
  else if (cur.matches('[role=row]') && cur.querySelector('a[href*="/track/"]')) { const r = boite(cur); return { x: r.l + (r.r - r.l) * .56, y: (r.t + r.b) / 2, double: true, texte: false, recherche: false }; } // zone vide de la ligne
  else if (cur.matches('[role=row]')) c = [...cur.querySelectorAll('a[href]')].find(e => e.getBoundingClientRect().width > 9) || cur;
  const r = boite(c), texte = cur.matches('input:not([type=checkbox]):not([type=radio]):not([type=submit])'); return { x: (r.l + r.r) / 2, y: (r.t + r.b) / 2, double, texte, recherche: cur.dataset.testid === 'search-input' };
}
const saisie = e => !!e && (e.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=submit]):not([type=button]),textarea') || e.isContentEditable);
function retour() { const a = document.activeElement; if (saisie(a)) { a.blur(); return 'fait'; } if ([...document.querySelectorAll('[role=dialog],[role=menu],dialog[open]')].some(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 9)) return 'echap'; return location.host === 'open.spotify.com' && /^\/(intl-[a-z-]+\/?)?$/.test(location.pathname) ? 'sortir' : 'arriere'; }
globalThis.hometvS = {
  aller: a => { aller(a); }, ok, retour, laisser: () => { laisse = Date.now(); }, vue: () => [innerWidth, innerHeight], theme: (h, a) => { halo = h; ac = a; suivre(); },
  curseur: (x, y) => { poser(); cur = null; cadre.style.display = 'none'; der = { left: x, top: y, width: 0, height: 0 }; style(curs, { display: 'block', left: x + 'px', top: y + 'px', border: '4px solid ' + ac, background: `radial-gradient(circle,${ac} 0 4px,#fff 5px)`, boxShadow: '0 0 0 2px #fff,0 3px 10px #000a' }); clearTimeout(tC); tC = setTimeout(() => { curs.style.display = 'none'; }, 5000); },
  defiler: (d, doux) => { principal().scrollBy({ top: d, behavior: doux ? 'smooth' : 'instant' }); }, dire: m => { poser(); bulle.textContent = m; bulle.style.display = 'block'; clearTimeout(tM); tM = setTimeout(() => { bulle.style.display = 'none'; }, 3000); },
  resultats: () => { if (document.activeElement) document.activeElement.blur(); cur = null; der = null; aller('bas'); }
};
addEventListener('keydown', e => { if (Date.now() - laisse < 150 || e.ctrlKey || e.altKey || e.metaKey) return; const t = saisie(document.activeElement), a = { ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite', Enter: 'ok', Escape: 'retour', F1: 'accueil', BrowserHome: 'accueil' }[e.key]; if (!a || (t && a !== 'retour' && a !== 'accueil')) return; e.preventDefault(); e.stopImmediatePropagation(); if (!(e.repeat && (a === 'ok' || a === 'retour'))) dire_({ action: a }); }, true);
for (const t of ['focusin', 'focusout']) addEventListener(t, () => setTimeout(() => dire_({ ecrit: saisie(document.activeElement) })), true);
for (const t of ['scroll', 'resize']) addEventListener(t, () => requestAnimationFrame(suivre), true); setInterval(suivre, 400);
})();
