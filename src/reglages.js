// Réglages enregistrés et détection des emplacements sur le PC.
const fs = require('fs'), path = require('path');
const { console_ } = require('./consoles');
const DEFAUT = () => ({ port: 8787, recomp: '', roms: [], sons: true, veille: 5, zoom: 125, fond: 'une', photos: [], une: null, uneDuree: 24, uneVues: [], ville: null, demarrage: true,
  profils: [{ id: 'max', nom: 'Max', couleur: '#1f49e0', photo: '', page: '', vu: 3 }, { id: 'leonie', nom: 'Léonie', couleur: '#a04bff', photo: '', page: '', vu: 2 }, { id: 'fabien-amandine', nom: 'Fabien & Amandine', couleur: '#1d8fe0', photo: '', page: '', vu: 1 }],
  // Spotify : Fabien et Amandine ont chacun leur compte. Max et Léonie gardent leur profil commun.
  comptes: [{ id: 'fabien', nom: 'Fabien', couleur: '#1d8fe0', photo: '' }, { id: 'amandine', nom: 'Amandine', couleur: '#d14bb8', photo: '' }] });
class Reglages {
  constructor(dossier) { this.f = path.join(dossier, 'reglages.json'); fs.mkdirSync(dossier, { recursive: true }); this.neuf = !fs.existsSync(this.f); this.v = DEFAUT();
    for (const f of [this.f, this.f + '.sauvegarde']) try { this.v = { ...this.v, ...JSON.parse(fs.readFileSync(f, 'utf8')) }; break; } catch {} }
  changer(p) { Object.assign(this.v, p); this.garder(); }
  garder() { const t = this.f + '.tmp'; fs.writeFileSync(t, JSON.stringify(this.v, null, 2)); if (fs.existsSync(this.f)) fs.copyFileSync(this.f, this.f + '.sauvegarde'); fs.renameSync(t, this.f); }
}
const dossiers = d => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && !/^(\$|System Volume|Windows|Program|ProgramData)/i.test(e.name)).map(e => path.join(d, e.name)); } catch { return []; } };
const disques = () => 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => l + ':\\').filter(d => { try { return fs.statSync(d).isDirectory(); } catch { return false; } });
const estRoms = d => dossiers(d).filter(x => console_(path.basename(x))).length;
const PAS_ROMS = /^(bios|saves?|savestates?|states?|overlays?|bezels?|decorations?|cheats?|screenshots?|themes?|music|system|userscripts|extractions|kodi)$/i;
function detecterRoms(racines = disques()) {
  const trouve = [];
  for (const d of racines) { let niveau = [d]; for (let p = 0; p < 4 && niveau.length; p++) { const suite = [];
    for (const x of niveau.slice(0, 400)) { const n = estRoms(x); if (n >= 3 || (n >= 1 && /^roms?$/i.test(path.basename(x)))) trouve.push([n, x]); else suite.push(...dossiers(x)); }
    if (/^C:/i.test(d) && p >= 1) break; niveau = suite; } }
  // Recalbox range aussi bios, sauvegardes et décors par console : ce ne sont pas des jeux.
  const bons = trouve.filter(x => !PAS_ROMS.test(path.basename(x[1])));
  return bons.sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]);
}
function detecterRecomp() {
  const e = process.env, c = [e.LOCALAPPDATA && path.join(e.LOCALAPPDATA, 'RecompLauncher'), e.LOCALAPPDATA && path.join(e.LOCALAPPDATA, 'Programs', 'RecompLauncher'), e.ProgramFiles && path.join(e.ProgramFiles, 'RecompLauncher'), ...disques().map(d => path.join(d, 'RecompLauncher'))].filter(Boolean);
  for (const d of c) { try { const f = fs.readdirSync(d).find(x => /^recomp-?launcher\.exe$/i.test(x)); if (f) return path.join(d, f); } catch {} } return '';
}
module.exports = { Reglages, detecterRoms, detecterRecomp, disques, dossiers };
