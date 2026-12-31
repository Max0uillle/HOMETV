// Manette : transforme l'état des manettes en actions. Sans affichage, pour pouvoir être vérifié seul.
(racine => {
const DIR = ['haut', 'bas', 'gauche', 'droite'], REPETE = [...DIR, 'moins', 'plus'];
class Manette {
  constructor() { this.d = {}; this.acc = 0; this.repos = new Map(); this.souris = 0; this.axe = ''; this.ctx = ''; }
  // Au repos, un stick usé n'est pas à zéro : on retient sa position quand il ne bouge pas.
  centrer(p, now) {
    const v = [0, 1, 2, 3].map(i => Number(p.axes[i]) || 0); let r = this.repos.get(p.index);
    if (!r || r.id !== p.id) { r = { id: p.id, c: [0, 0, 0, 0], v, t: now }; this.repos.set(p.index, r); }
    if (v.some((x, i) => Math.abs(x - r.v[i]) > 0.02)) { r.v = v; r.t = now; } else if (now - r.t > 700 && v.every(x => Math.abs(x) < 0.4)) r.c = v;
    return v.map((x, i) => x - r.c[i]);
  }
  // pads : manettes branchées ; ctx : { mode, web, cache }. Renvoie la liste des commandes à envoyer.
  pas(pads, now, ctx) {
    const out = [], b = {}; let ax = 0, ay = 0, ry = 0, acc = false;
    // Une même manette peut apparaître deux fois dans Windows : tout est réuni, une action ne part qu'une fois.
    for (const p of pads) {
      const e = k => !!(p.buttons[k] && p.buttons[k].pressed), std = p.mapping === 'standard';
      const on = { haut: e(12), bas: e(13), gauche: e(14), droite: e(15), ok: e(0), retour: e(1), options: e(2), plein: e(3), moins: e(4), plus: e(5) };
      if (!std) { Object.assign(on, { haut: false, bas: false, gauche: false, droite: false }); const h = p.axes[9]; if (h !== undefined && h >= -1.01 && h <= 1.01) { const k = Math.round((h + 1) * 3.5); on.haut = k === 0 || k === 1 || k === 7; on.droite = k === 2 || k === 1 || k === 3; on.bas = k === 4 || k === 3 || k === 5; on.gauche = k === 6 || k === 5 || k === 7; } }
      for (const k in on) b[k] = b[k] || on[k];
      acc = acc || e(16) || (e(8) && e(9));
      if (std) { const a = this.centrer(p, now); if (Math.hypot(a[0], a[1]) > Math.hypot(ax, ay)) [ax, ay] = a; if (Math.abs(a[3]) > Math.abs(ry)) ry = a[3]; }
    }
    const loin = ctx.cache || ctx.mode === 'appli';
    if (!acc) this.acc = 0; else if (!this.acc) this.acc = now; else if (this.acc > 0 && now - this.acc > (loin ? 900 : 60)) { this.acc = -1; out.push(['action', 'accueil']); }
    // Un bouton encore appuyé quand on change d'écran attend d'être relâché.
    const ou = ctx.mode + '|' + !!ctx.cache; if (ou !== this.ctx) { this.ctx = ou; for (const k in b) if (b[k]) this.d[k] = Infinity; }
    if (loin) { for (const k in b) this.d[k] = b[k] ? Infinity : 0; this.axe = ''; return out; }
    // Dans les menus le stick vaut une croix : une seule direction à la fois, avec une marge pour ne pas trembler.
    if (!ctx.web) {
      const f = { gauche: -ax, droite: ax, haut: -ay, bas: ay }, m = DIR.reduce((x, y) => f[y] > f[x] ? y : x);
      if (this.axe && f[this.axe] < 0.4) this.axe = ''; if (f[m] > 0.6 && (!this.axe || f[m] > f[this.axe] + 0.25)) this.axe = m;
      if (this.axe && !DIR.some(k => b[k])) b[this.axe] = true;
    } else this.axe = '';
    if ((b.haut || b.bas) && (b.gauche || b.droite)) { const tenu = DIR.find(k => b[k] && this.d[k]); for (const k of DIR) if (k !== (tenu || (b.haut ? 'haut' : 'bas'))) b[k] = false; }
    for (const k in b) {
      if (!b[k]) { this.d[k] = 0; continue; }
      if (this.d[k] && !(REPETE.includes(k) && now > this.d[k])) continue;
      this.d[k] = now + (this.d[k] ? 110 : 380); if (DIR.includes(k)) this.souris = 0;
      if (k === 'moins' || k === 'plus') out.push(['volume', k === 'plus' ? 1 : -1]);
      else if (k === 'options') out.push(['action', ctx.web ? 'lecture' : 'options']);
      else if (k === 'plein') { if (ctx.web) out.push(['action', 'plein']); }
      else if (k === 'ok' && ctx.web && this.souris && now - this.souris < 4000) out.push(['clic']);
      else out.push(['action', k]);
    }
    if (ctx.web) {
      const n = Math.hypot(ax, ay), g = n < 0.2 ? 0 : ((Math.min(1, n) - 0.2) / 0.8) ** 2 / n * (ctx.vitesse || 17);
      if (g) { this.souris = now; out.push(['pointeur', [ax * g, ay * g]]); }
      if (Math.abs(ry) > 0.28) out.push(['molette', -ry * 40]);
    }
    return out;
  }
}
if (typeof module !== 'undefined') module.exports = { Manette }; else racine.Manette = Manette;
})(typeof window !== 'undefined' ? window : globalThis);
