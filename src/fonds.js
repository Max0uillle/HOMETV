// Fonds d'écran : photo à la une, fonds fixes, et photos personnelles gardées dans le dossier de HOMETV.
const fs = require('fs'), path = require('path'), { nativeImage } = require('electron'), { err } = require('./fichiers'), { theme } = require('./commun/theme');
const ICI = path.join(__dirname, 'commun', 'fonds'), { base: BASE, une: UNE } = JSON.parse(fs.readFileSync(path.join(ICI, 'liste.json'), 'utf8')), MAX = 40, DUREES = [24, 6, 1];
const jour = t => new Date(t).toDateString();
function preparer(d) {
  const i = nativeImage.createFromBuffer(d); if (i.isEmpty()) throw err('Cette photo ne peut pas être lue');
  const { width: w, height: h } = i.getSize(), z = Math.max(1920 / w, 1080 / h), g = i.resize({ width: Math.max(1920, Math.round(w * z)), height: Math.max(1080, Math.round(h * z)), quality: 'best' }), s = g.getSize();
  const n = g.crop({ x: (s.width - 1920) >> 1, y: (s.height - 1080) >> 1, width: 1920, height: 1080 }), p = n.resize({ width: 16, height: 16, quality: 'best' }).toBitmap(), m = [0, 0, 0]; let t = 0;
  for (let k = 0; k < p.length; k += 4) { const l = [p[k + 2], p[k + 1], p[k]], q = 1 + Math.max(...l) - Math.min(...l); t += q; l.forEach((x, j) => { m[j] += x * q; }); }
  return { grand: n.toJPEG(86), mini: n.resize({ width: 480, height: 270, quality: 'best' }).toJPEG(78), c: '#' + m.map(x => Math.round(x / t).toString(16).padStart(2, '0')).join('') };
}
class Fonds {
  constructor({ dossier, reg, changement, journal, enLigne = true, prendre = fetch }) {
    Object.assign(this, { d: path.join(dossier, 'fonds'), reg, changement, journal, enLigne, prendre }); fs.mkdirSync(this.d, { recursive: true });
    const r = reg.v; r.photos = (Array.isArray(r.photos) ? r.photos : []).filter(p => p && /^p-[a-z0-9]+$/.test(p.k) && fs.existsSync(this.ici(p.k))); if (r.une && !fs.existsSync(this.ici(r.une.k))) r.une = null; if (!this.existe(r.fond)) r.fond = 'une'; if (!DUREES.includes(r.uneDuree)) r.uneDuree = 24;
  }
  ici(k, mini) { return path.join(this.d, k + (mini ? '-mini' : '') + '.jpg'); }
  existe(k) { return k === 'une' || k === 'auto' || BASE.some(b => b.id === k) || this.reg.v.photos.some(p => p.k === k); }
  heure(h = new Date().getHours()) { return h < 6 || h >= 21 ? 'nuit' : h < 10 ? 'aube' : h < 17 ? 'montagne' : 'crepuscule'; }
  // Ce qui est vraiment affiché pour un choix donné.
  vrai(k = this.reg.v.fond) {
    const r = this.reg.v, b = i => { const x = BASE.find(y => y.id === i); return { cle: x.id, c: x.c, credit: x.a + ', ' + x.l }; };
    if (k === 'une') return r.une ? { cle: r.une.k, c: r.une.c, credit: r.une.credit } : b('montagne'); if (k === 'auto') return b(this.heure());
    const p = r.photos.find(x => x.k === k); return p ? { cle: k, c: p.c, credit: '' } : b(BASE.some(x => x.id === k) ? k : 'montagne');
  }
  etat() { const r = this.reg.v; return { choix: r.fond, ...this.vrai(), duree: r.uneDuree, liste: [{ k: 'une', n: 'À la une' }, { k: 'auto', n: 'Selon l’heure' }, ...BASE.map(b => ({ k: b.id, n: b.n })), ...r.photos.map((p, i) => ({ k: p.k, n: 'Ma photo ' + (i + 1), perso: true }))].map(x => ({ ...x, cle: this.vrai(x.k).cle })) }; }
  theme() { return theme(this.vrai().c); }
  fichier(cle, mini) { if (BASE.some(b => b.id === cle)) return path.join(ICI, cle + (mini ? '-mini' : '') + '.jpg'); const r = this.reg.v; return (r.une && r.une.k === cle) || r.photos.some(p => p.k === cle) ? this.ici(cle, mini) : null; }
  async lire(cle, mini) { const f = this.fichier(String(cle), mini); return f ? fs.promises.readFile(f).catch(() => null) : null; }
  poser(k, x) { fs.writeFileSync(this.ici(k), x.grand); fs.writeFileSync(this.ici(k, true), x.mini); }
  oter(k) { for (const m of [false, true]) fs.rmSync(this.ici(k, m), { force: true }); }
  async choisir(k) { if (!this.existe(k)) return; const encore = k === 'une' && this.reg.v.fond === 'une'; this.reg.changer({ fond: k }); this.changement(); if (k === 'une') await this.suivre(encore); }
  ajouter(d) { const r = this.reg.v; if (r.photos.length >= MAX) throw err(`${MAX} photos au plus : supprimes-en une d’abord`); const x = preparer(d); let n = Date.now(); while (r.photos.some(p => p.k === 'p-' + n.toString(36))) n++; const k = 'p-' + n.toString(36); this.poser(k, x); this.reg.changer({ photos: [...r.photos, { k, c: x.c }], fond: k }); this.changement(); return k; }
  supprimer(k) { const r = this.reg.v; if (!r.photos.some(p => p.k === k)) return; this.reg.changer({ photos: r.photos.filter(p => p.k !== k), fond: r.fond === k ? 'une' : r.fond }); this.oter(k); this.changement(); if (r.fond === 'une') this.suivre(); }
  duree() { const r = this.reg.v; this.reg.changer({ uneDuree: DUREES[(DUREES.indexOf(r.uneDuree) + 1) % DUREES.length] }); this.changement(); this.suivre(); }
  due(t = Date.now()) { const { une: u, uneDuree: d } = this.reg.v; return !u || t < u.quand - 60000 || (d === 24 ? jour(t) !== jour(u.quand) : t - u.quand >= d * 3600000); }
  // Nouvelle photo à la une, si c'est l'heure ou si on la demande. L'ancienne reste tant que la suivante n'est pas prête.
  async suivre(force) {
    if (!this.enLigne || this.occupe || this.reg.v.fond !== 'une' || !(force || (this.due() && Date.now() > (this.attendre || 0)))) return; this.occupe = true;
    try {
      const r = this.reg.v; let vues = (r.uneVues || []).filter(i => i < UNE.length); if (vues.length >= UNE.length) vues = vues.slice(-1); const l = UNE.map((_, i) => i).filter(i => !vues.includes(i)), i = l[Math.floor(Math.random() * l.length)], f = UNE[i];
      const q = await this.prendre('https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(f.f) + '?width=1920', { headers: { 'User-Agent': 'tv-wallpaper/1.0' }, signal: AbortSignal.timeout(40000) }); if (!q.ok) throw new Error('réponse ' + q.status); if (Number(q.headers.get('content-length')) > 25e6) throw new Error('photo trop lourde');
      const x = preparer(Buffer.from(await q.arrayBuffer())), k = 'une-' + Date.now().toString(36), avant = r.une; this.poser(k, x); this.reg.changer({ une: { k, c: x.c, quand: Date.now(), credit: f.a + ', ' + f.l }, uneVues: [...vues, i] }); this.changement(); if (avant) setTimeout(() => this.oter(avant.k), 15000);
    } catch (e) { this.attendre = Date.now() + 5 * 60000; this.journal('fond', e.message); if (force) throw err('La nouvelle photo n’a pas pu être téléchargée'); } finally { this.occupe = false; }
  }
}
module.exports = { Fonds, BASE, UNE };
