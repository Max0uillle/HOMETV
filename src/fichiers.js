// Gestion des dossiers de ROMs. Aucun chemin ne peut sortir des dossiers configurés.
const fs = require('fs'), fsp = fs.promises, path = require('path');
const { pipeline } = require('stream/promises');
const { console_, parFichier } = require('./consoles');
const err = m => Object.assign(new Error(m), { clair: true });
const reserve = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;
function nomValide(n) {
  n = String(n || '').normalize('NFC').trim();
  if (!n || n.length > 200 || /[<>:"/\\|?*\x00-\x1f]/.test(n) || /[. ]$/.test(n) || reserve.test(n)) throw err('Ce nom n’est pas utilisable sous Windows');
  return n;
}
class Fichiers {
  constructor(racines, corbeille) { this.racines = racines; this.corbeille = corbeille; }
  async chemin(r, rel = '') {
    const base = this.racines()[r]; if (!base) throw err('Aucun dossier de ROMs configuré');
    const parts = String(rel).split('/').filter(Boolean);
    if (parts.some(p => p === '..' || p === '.' || /[:\\\x00]/.test(p))) throw err('Chemin refusé');
    let vraiBase; try { vraiBase = await fsp.realpath(base); } catch { throw err('Dossier introuvable : ' + base); }
    const cible = path.join(vraiBase, ...parts);
    // Un lien ou une jonction ne doit pas mener hors du dossier.
    let v = cible, reste = []; for (;;) { try { v = await fsp.realpath(v); break; } catch { reste.unshift(path.basename(v)); const up = path.dirname(v); if (up === v) throw err('Chemin introuvable'); v = up; } }
    const reel = path.join(v, ...reste), d = path.relative(vraiBase, reel);
    if (d === '..' || d.startsWith('..' + path.sep) || path.isAbsolute(d)) throw err('Chemin refusé');
    return reel;
  }
  async lister(r, rel = '') {
    const racines = this.racines();
    if (r === undefined || r === null || r < 0) return { r: -1, rel: '', items: racines.map((x, i) => ({ nom: path.basename(x) || x, dossier: true, racine: i, detail: x })) };
    const dir = await this.chemin(r, rel), l = await fsp.readdir(dir, { withFileTypes: true });
    const items = (await Promise.all(l.filter(e => !/^(\$|System Volume)/.test(e.name) && !e.name.endsWith('.hometv-envoi')).map(async e => {
      try { const p = path.join(dir, e.name), s = await fsp.stat(p);
        if (s.isDirectory()) return { nom: e.name, dossier: true, nb: await fsp.readdir(p).then(x => x.length, () => 0) };
        return { nom: e.name, taille: s.size }; } catch { return null; } }))).filter(Boolean);
    items.sort((a, b) => (b.dossier ? 1 : 0) - (a.dossier ? 1 : 0) || a.nom.localeCompare(b.nom, 'fr', { numeric: true, sensitivity: 'base' }));
    const s = await fsp.statfs(dir).catch(() => null);
    return { r, rel: String(rel).split('/').filter(Boolean).join('/'), racine: path.basename(racines[r]) || racines[r], items, libre: s ? s.bavail * s.bsize : null };
  }
  async creer(r, rel, nom) { const p = path.join(await this.chemin(r, rel), nomValide(nom)); try { await fsp.mkdir(p); } catch (e) { throw e.code === 'EEXIST' ? err('Ce dossier existe déjà') : e; } }
  async objet(r, rel) { if (!String(rel).split('/').filter(Boolean).length) throw err('Le dossier principal est protégé'); const p = await this.chemin(r, rel); await fsp.lstat(p).catch(() => { throw err('Ce fichier n’existe plus'); }); return p; }
  async renommer(r, rel, nom) { const a = await this.objet(r, rel), b = path.join(path.dirname(a), nomValide(nom)); if (a === b) return; await this.bouger(a, b); }
  async deplacer(r, rel, r2, rel2) { const a = await this.objet(r, rel), dir = await this.chemin(r2, rel2), b = path.join(dir, path.basename(a));
    if (a === b) return; if ((b + path.sep).toLowerCase().startsWith(a.toLowerCase() + path.sep)) throw err('Impossible de déplacer un dossier dans lui-même'); await this.bouger(a, b); }
  async bouger(a, b) {
    if (a.toLowerCase() !== b.toLowerCase() && fs.existsSync(b)) throw err('Ce nom est déjà pris');
    try { await fsp.rename(a, b); } catch (e) { if (e.code === 'EXDEV') throw err('Déplacement entre deux disques non pris en charge'); if (e.code === 'EPERM' || e.code === 'EBUSY') throw err('Fichier utilisé par un autre programme'); throw e; }
  }
  async supprimer(r, rel) { await this.corbeille(await this.objet(r, rel)); }
  async ranger(r, rel, nom) {
    const c = parFichier(nom); if (!c) return null;
    const ici = String(rel || '').split('/').filter(Boolean); if (r >= 0 && ici.some(x => console_(x) === c)) return null;
    const racines = this.racines();
    for (let i = 0; i < racines.length; i++) {
      const l = await fsp.readdir(racines[i], { withFileTypes: true }).catch(() => []);
      const d = l.find(e => e.isDirectory() && console_(e.name) === c); if (d) return { r: i, rel: d.name, nom: d.name };
    } return null;
  }
  async recevoir(r, rel, nom, taille, flux, avance) {
    nom = nomValide(nom); const dir = await this.chemin(r, rel);
    if (!(await fsp.stat(dir)).isDirectory()) throw err('Dossier introuvable');
    const s = await fsp.statfs(dir).catch(() => null); if (s && taille > s.bavail * s.bsize - 50e6) throw err('Pas assez de place sur le disque');
    const tmp = path.join(dir, `${nom}.${Date.now()}.hometv-envoi`); let recu = 0;
    try {
      await pipeline(flux, async function* (src) { for await (const b of src) { recu += b.length; if (recu > taille) throw err('Envoi incorrect'); avance(recu); yield b; } }, fs.createWriteStream(tmp, { flags: 'wx' }));
      if (recu !== taille) throw err('Envoi interrompu');
      const { name, ext } = path.parse(nom);
      for (let i = 1; ; i++) { const n = i === 1 ? nom : `${name} (${i})${ext}`; try { await fsp.link(tmp, path.join(dir, n)); await fsp.unlink(tmp); return n; }
        catch (e) { if (e.code === 'EEXIST') continue; if (fs.existsSync(path.join(dir, n))) continue; await fsp.rename(tmp, path.join(dir, n)); return n; } }
    } catch (e) { await fsp.unlink(tmp).catch(() => {}); throw e; }
  }
}
module.exports = { Fichiers, err };
