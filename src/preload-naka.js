// Navigation dans Naka : croix, curseur, défilement, bandeaux et lecteur. Rien n'est exposé à la page.
const { ipcRenderer } = require('electron');
if (window.top === window) {
  const SEL = 'a[href],button,input:not([type=hidden]),textarea,select,video,iframe,summary,[role=button],[role=link],[role=tab],[role^=menuitem],[role=option],[role=switch],[contenteditable=true],[tabindex]:not([tabindex="-1"]),[onclick],li.is-playable';
  // Petits boutons secondaires : la croix les saute, le pavé tactile les atteint toujours.
  const SAUTER = '.nh-poster-act,.nh-carousel-dot,.nk-tv-peek,.nh-topbar-close,li.is-playable *', COUCHE = '[role=dialog],[role=alertdialog],[role=menu],[role=listbox],dialog[open],.nh-backdrop';
  let cadre, curseur, bulle, el = null, tb, tc, modeCroix = true, dernierPas = 0, dernierAppui = 0, colonne = null, defile = 0, commandes = false, tCom, dernier = false, dit = '', cle = '', aPlacer = 0;
  const env = m => ipcRenderer.send('naka', m), borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const boite = css => { const d = document.createElement('div'); d.setAttribute('popover', 'manual'); d.style.cssText = 'all:initial;position:fixed;inset:auto;margin:0;border:0;padding:0;background:none;pointer-events:none;z-index:2147483647;box-sizing:border-box;' + css; document.documentElement.append(d); return d; };
  const montrer = d => { try { if (d.matches(':popover-open')) d.hidePopover(); d.showPopover(); } catch {} d.style.display = 'block'; };
  // La flèche de Windows ne s'affiche que si une vraie souris bouge ; sinon le rond de HOMETV suffit.
  const feuille = new CSSStyleSheet(); let tS, injecte = 0, sx = -1, sy = -1;
  const fleche = on => { feuille.replaceSync(on ? '' : '*,*::before,*::after{cursor:none!important}'); }; fleche(false);
  const poser = () => { if (!document.adoptedStyleSheets.includes(feuille)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, feuille]; }; poser(); addEventListener('DOMContentLoaded', poser);
  // Une fenêtre qui se ferme envoie un ou deux faux mouvements : il en faut trois de suite pour croire à une vraie souris.
  let coups = 0, dernierCoup = 0;
  addEventListener('mousemove', e => { const x = e.screenX, y = e.screenY; setTimeout(() => { const t = Date.now(); if (t - injecte < 200) { coups = 0; return; } if (Math.abs(x - sx) + Math.abs(y - sy) < 2) return; sx = x; sy = y; coups = t - dernierCoup < 400 ? coups + 1 : 1; dernierCoup = t; if (coups < 3) return; fleche(true); clearTimeout(tS); tS = setTimeout(() => fleche(false), 3000); }, 60); }, true);
  const pret = () => { if (cadre && cadre.isConnected) return; cadre = boite('border-radius:16px;transition:left .1s,top .1s,width .1s,height .1s;display:none'); curseur = boite('width:30px;height:30px;border-radius:50%;transform:translate(-50%,-50%);display:none'); bulle = boite('right:28px;top:28px;padding:14px 20px;border-radius:14px;background:#15181df2;color:#fff;font:600 20px Segoe UI,sans-serif;display:none'); habiller(); };
  // Couleurs du fond choisi : disque blanc cerclé, et cadre lumineux comme dans HOMETV.
  let th = { ac: '#23678f', halo: '#ffe79a' };
  const habiller = () => { if (!cadre) return; cadre.style.border = '4px solid ' + th.halo; cadre.style.boxShadow = `0 0 0 2px ${th.ac},0 0 30px 6px ${th.halo}`; curseur.style.border = '4px solid ' + th.ac; curseur.style.background = `radial-gradient(circle,${th.ac} 0 4px,#fff 5px)`; curseur.style.boxShadow = '0 0 0 2px #fff,0 3px 12px #000b'; };
  const champ = e => !!e && (e.isContentEditable || e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|range|file|image|reset|color)$/i.test(e.type)));
  const actif = () => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  const voit = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: false });
  const visible = e => { const r = e.getBoundingClientRect(); return r.width < 8 || r.height < 8 || e.disabled || !voit(e) || getComputedStyle(e).pointerEvents === 'none' ? null : r; };
  const dedans = r => r.bottom > 4 && r.right > 4 && r.top < innerHeight - 4 && r.left < innerWidth - 4;
  const fixe = e => { for (let p = e; p && p !== document.body; p = p.parentElement) if (/fixed|sticky/.test(getComputedStyle(p).position)) return p; return null; };
  const sousPoint = (x, y) => document.elementFromPoint(borne(x, 1, innerWidth - 2), borne(y, 1, innerHeight - 2));
  const dessus = (e, r) => { const t = sousPoint(r.left + r.width / 2, r.top + r.height / 2); return !t || e.contains(t) || t.contains(e) || !!t.closest('header'); };
  const lecteur = () => { const s = document.querySelector('.nk-player-screen'); return s && s.querySelector('video') ? s : null; };
  const entracte = () => document.querySelector('.nh-adgate');
  // La fenêtre ou le menu ouvert au premier plan : la croix y reste.
  const couche = () => { const l = [...document.querySelectorAll(COUCHE)].filter(e => { const r = visible(e); return r && dedans(r) && r.width > 60; }); const d = l.at(-1); return d ? (l.find(x => x !== d && d.contains(x) && !x.contains(d)) || d) : null; };
  const racine = () => couche() || (commandes && lecteur()) || document;
  function cibles() {
    const z = racine(), libre = z === document, haut = scrollY < 90; let l = [...z.querySelectorAll(SEL)].filter(e => !e.matches(SAUTER) && !(e.parentElement && e.parentElement.closest('a[href],button')) && !(commandes && /^(VIDEO|SECTION)$/.test(e.tagName))).map(e => [e, visible(e)]).filter(x => x[1]);
    const tous = new Set(l.map(x => x[0])); // un grand conteneur ne compte pas si ses boutons comptent déjà
    const parents = new Set(); for (const e of tous) for (let p = e.parentElement; p; p = p.parentElement) if (tous.has(p)) parents.add(p);
    l = l.filter(([e]) => !parents.has(e) || e.matches('a,button,li.is-playable'));
    return l.map(([e, r]) => ({ e, r, f: libre && !!e.closest('header,nav') && !!fixe(e) })).filter(x => !x.f || haut || (el && el.closest('header')));
  }
  const place = () => { if (!cadre) return; if (!el || !el.isConnected) { cadre.style.display = 'none'; el = null; return; } const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) { cadre.style.display = 'none'; el = null; return; } Object.assign(cadre.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' }); };
  const choisir = (e, vite) => { pret(); el = e; curseur.style.display = 'none'; const r = e.getBoundingClientRect(); if (!fixe(e) || couche()) { const m = Math.min(150, innerHeight * 0.18); if (r.top < m || r.bottom > innerHeight - m || r.left < 20 || r.right > innerWidth - 20) e.scrollIntoView({ block: r.height > innerHeight * 0.7 ? 'start' : 'center', inline: 'center', behavior: vite ? 'instant' : 'smooth' }); } place(); montrer(cadre); };
  const defilant = () => { for (let e = sousPoint(innerWidth / 2, innerHeight / 2); e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return document.scrollingElement; };
  const depart = l => { // reprise là où l'on regarde, dans la même colonne si possible
    const x = colonne ?? 0, v = l.filter(c => !c.f && dedans(c.r) && dessus(c.e, c.r) && c.r.top > -20); const y = scrollY > 90 ? innerHeight * 0.3 : 0;
    return v.sort((a, b) => Math.abs(a.r.top - y) + Math.abs(a.r.left - x) * 0.3 - Math.abs(b.r.top - y) - Math.abs(b.r.left - x) * 0.3)[0] || l.find(c => dedans(c.r)); };
  const aller = d => {
    const t = Date.now(), vite = t - dernierPas < 260; dernierPas = t; modeCroix = true; const l = cibles(); let o = el && el.isConnected && visible(el); const z = racine();
    if (o && z !== document && !z.contains(el)) o = null; if (o && !dedans(o) && defile > 0) o = null; defile = 0;
    const V = d === 'haut' || d === 'bas', s = d === 'bas' || d === 'droite' ? 1 : -1;
    if (!o) { const p = depart(l); if (p) { choisir(p.e, vite); colonne = p.r.left + Math.min(p.r.width, 200) / 2; } else if (V) defilant().scrollBy({ top: s * innerHeight * 0.6, behavior: 'smooth' }); return; }
    const cx = r => r.left + r.width / 2, cy = r => r.top + r.height / 2, ref = V && colonne !== null ? colonne : cx(o); let best = null, note = 1e9;
    for (const { e, r } of l) {
      if (e === el || el.contains(e) || e.contains(el)) continue; if (dedans(r) && r.width < innerWidth && !dessus(e, r)) continue;
      if (V) { const g = s > 0 ? r.top - o.bottom : o.top - r.bottom, dir = s * (cy(r) - cy(o)); if (dir < 8 || g < -Math.min(o.height, r.height) * 0.45) continue; const h = r.right < 0 || r.left > innerWidth ? 900 : 0, ec = Math.max(0, r.left - ref, ref - r.right); const n = Math.max(0, g) + ec * 0.45 + h; if (n < note) { note = n; best = e; } }
      else { const dir = s * (cx(r) - cx(o)); if (dir < 6 || Math.min(o.bottom, r.bottom) - Math.max(o.top, r.top) < Math.min(o.height, r.height) * 0.35) continue; const n = Math.max(0, s > 0 ? r.left - o.right : o.left - r.right) + Math.abs(cy(r) - cy(o)) * 0.4; if (n < note) { note = n; best = e; } }
    }
    if (best) { choisir(best, vite); if (!V) colonne = cx(best.getBoundingClientRect()); } else if (V && z === document) { if (s < 0) scrollTo({ top: 0, behavior: 'smooth' }); else scrollBy({ top: innerHeight * 0.6, behavior: 'smooth' }); }
  };
  const appuyer = (e, seul) => { dernierAppui = Date.now(); const r0 = e.getBoundingClientRect(); if (r0.top < 0 || r0.bottom > innerHeight || r0.left < 0 || r0.right > innerWidth) e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); if (!e.isConnected) return; if (r.width < 2 || r.height < 2) { e.click(); return; } const x = borne(r.left + r.width / 2, 1, innerWidth - 2), y = borne(r.top + r.height / 2, 1, innerHeight - 2), t = sousPoint(x, y); if (t && !e.contains(t) && !t.contains(e)) e.click(); else env({ clic: { x, y, garder: !!seul } }); };
  const ok = () => { modeCroix = true; const r = el && el.isConnected && visible(el); if (!r) { const p = depart(cibles()); if (p) choisir(p.e); return; } if (el.tagName === 'SELECT') { el.focus(); try { el.showPicker(); } catch {} return; } appuyer(el); if (champ(el)) { dernier = false; setTimeout(ecrit, 120); } };
  const cliquable = e => { for (; e && e !== document.body; e = e.parentElement) if (e.matches(SEL) && !e.matches('section,[tabindex]:not(a,button,li,input)')) return e; return null; };
  // Le curseur accroche le bouton le plus proche quand on tape juste à côté.
  const aimant = (x, y) => { const t = sousPoint(x, y), d = cliquable(t); if (d) return null; let best = null, n = 34; for (const e of document.querySelectorAll('a[href],button,input,[role=button]')) { const r = e.getBoundingClientRect(); const k = Math.hypot(Math.max(0, r.left - x, x - r.right), Math.max(0, r.top - y, y - r.bottom)); if (k < n && r.width > 8 && visible(e) && dessus(e, r)) { n = k; best = r; } } return best && { x: best.left + best.width / 2, y: best.top + best.height / 2 }; };

  const texte = e => (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const passer = () => { const z = lecteur(); if (!z) return null; const b = z.querySelector('.nk-skip-btn'); if (b && visible(b)) return b; return [...z.querySelectorAll('button')].find(e => /^(passer (le |la |l['’])?(générique|récap|intro)|épisode suivant)/i.test(texte(e)) && visible(e)) || null; };
  // Referme les annonces du site, jamais l'entracte (sa croix quitte le lecteur) ni ce que la personne vient d'ouvrir.
  const vues = new WeakMap(); const annonces = () => {
    for (const b of document.querySelectorAll('.nh-topbar-close,.nh-nudge-close,.nh-tva-close,[aria-label="Masquer cette annonce"],[aria-label="Fermer la bannière"]')) if (visible(b)) b.click();
    if (lecteur() || entracte() || document.querySelector('.nk-player-screen')) return;
    for (const b of document.querySelectorAll('.nh-takeover-close')) { if (!visible(b)) continue; if (!vues.has(b)) vues.set(b, Date.now() - dernierAppui > 1500); if (vues.get(b)) b.click(); }
  };
  const ecrit = () => { const e = champ(actif()); if (e !== dernier) { dernier = e; env({ ecrit: e }); } };
  const finCommandes = () => { if (!commandes) return; commandes = false; clearTimeout(tCom); el = null; place(); env({ commandes: false }); };
  const garderCommandes = () => { clearTimeout(tCom); tCom = setTimeout(() => couche() ? garderCommandes() : finCommandes(), 9000); };
  function suivre() {
    if (!document.body) return; pret(); annonces(); const g = entracte(), p = !g && passer(), v = !g && !couche() && lecteur();
    if (commandes && !lecteur()) finCommandes();
    const b = g && [...g.querySelectorAll('a,button')].find(e => /regarder la pub|lancer la lecture/i.test(texte(e)) && visible(e));
    const m = JSON.stringify({ passer: p ? texte(p) : null, lecteur: !!v, pub: b && /regarder la pub/i.test(texte(b)) ? texte(b) : null }); if (m !== dit) { dit = m; env(JSON.parse(m)); }
    const souris = !modeCroix && curseur.style.display !== 'none'; // au pavé tactile, on ne reprend jamais la main
    if (b) { const k = texte(b); if (!souris && (cle !== k || !el || !el.isConnected || !visible(el))) { cle = k; choisir(b, true); } if (/lancer la lecture/i.test(k) && !b.disabled && !vues.has(b)) { vues.set(b, true); appuyer(b, true); } return; } // les pubs, elles, attendent un vrai appui
    if (v && !commandes) { if (el) { el = null; place(); } return; }
    const k = location.pathname + '|' + (couche() ? 'c' : ''); if (k !== cle) { cle = k; aPlacer = Date.now(); if (el && !(el.isConnected && racine().contains(el))) el = null; }
    if (el && !el.isConnected) { el = null; place(); if (modeCroix && !aPlacer) aPlacer = Date.now(); } // la page a redessiné l'élément choisi
    if (aPlacer && modeCroix && !commandes) { if (Date.now() - aPlacer > 8000) aPlacer = 0; else if (!el || !el.isConnected) { const z = racine(), e = [...z.querySelectorAll('.nh-fiche-play,.nh-carousel-cta,.nh-btn-primary')].find(x => { const r = visible(x); return r && dedans(r) && dessus(x, r); }) || (z !== document || Date.now() - aPlacer > 1500 ? (depart(cibles()) || {}).e : null); if (e && !champ(e)) { choisir(e, true); colonne = null; aPlacer = 0; } } else aPlacer = 0; }
    if (el) place();
  }
  setInterval(suivre, 350);
  addEventListener('focusin', ecrit, true); addEventListener('focusout', () => setTimeout(ecrit, 60), true);
  addEventListener('scroll', () => { if (cadre) place(); }, { capture: true, passive: true }); addEventListener('resize', () => { if (cadre) place(); });
  document.addEventListener('fullscreenchange', () => { el = null; if (cadre) cadre.style.display = 'none'; });
  ipcRenderer.on('naka', (_, m) => {
    if (!document.documentElement) return; pret();
    if (m.action) { if (commandes) garderCommandes(); if (m.action === 'ok') ok(); else aller(m.action); }
    if (m.passer) { const b = passer(); if (b) { b.click(); setTimeout(suivre, 60); } }
    if (m.commandes === true && lecteur()) { commandes = true; garderCommandes(); let n = 0; const t = setInterval(() => { const l = cibles().filter(c => c.e.matches('button,a,[role=slider],media-menu-button') && dedans(c.r)); const b = l.find(c => /lecture|pause|play/i.test(c.e.getAttribute('aria-label') || '')) || l.sort((a, b) => b.r.top - a.r.top)[0]; if (b || ++n > 12) clearInterval(t); if (b) choisir(b.e, true); }, 100); }
    if (m.commandes === false) finCommandes();
    if (m.page) { const s = m.page === 'bas' ? 1 : -1; defile = 1; defilant().scrollBy({ top: s * innerHeight * 0.75, behavior: 'smooth' }); setTimeout(() => { if (el && !dedans(el.getBoundingClientRect())) { el = null; place(); } }, 500); }
    if (m.defile) { defile = 1; if (el && !dedans(el.getBoundingClientRect())) { el = null; place(); } }
    if (m.theme) { th = m.theme; habiller(); }
    if (m.curseur) { injecte = Date.now(); fleche(false); modeCroix = false; const [x, y] = m.curseur, t = cliquable(sousPoint(x, y)); if (el !== t) { el = t; if (t) { place(); montrer(cadre); } else cadre.style.display = 'none'; montrer(curseur); } if (curseur.style.display === 'none') montrer(curseur); curseur.style.left = x + 'px'; curseur.style.top = y + 'px'; clearTimeout(tc); tc = setTimeout(() => { curseur.style.display = 'none'; if (!modeCroix) { cadre.style.display = 'none'; el = null; } }, 4000); }
    if (m.taper) { const [x, y] = m.taper; dernierAppui = Date.now(); env({ clic: aimant(x, y) || { x, y } }); dernier = false; setTimeout(ecrit, 150); }
    if (m.montrer) { const a = actif(); if (champ(a)) a.scrollIntoView({ block: 'center' }); }
    if (m.message) { bulle.textContent = m.message; montrer(bulle); clearTimeout(tb); tb = setTimeout(() => { bulle.style.display = 'none'; }, 2200); }
  });
}
