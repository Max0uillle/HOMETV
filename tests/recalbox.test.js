const test = require('node:test'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const faux = require('./faux-grub'), R = require('../src/recalbox');
const neuf = (...a) => faux(fs.mkdtempSync(path.join(os.tmpdir(), 'grub-')), ...a), lu = d => fs.readFileSync(path.join(d, 'grubenv'), 'latin1');
test('demande puis annule un démarrage, sans toucher au reste', () => { const d = neuf(), c = fs.readFileSync(path.join(d, 'grub.cfg'), 'utf8');
  assert.equal(R.trouver(d), 0); R.preparer(d); assert.equal(lu(d), faux.env('0')); R.annuler(d); assert.equal(lu(d), faux.env('no')); assert.equal(fs.readFileSync(path.join(d, 'grub.cfg'), 'utf8'), c); });
test('suit Recalbox si le menu change d’ordre', () => { const b = faux.cfg.split(/(?=^menuentry)/m); const d = neuf([b[0], b[2], b[1], b[3]].join('')); assert.equal(R.preparer(d), 1); assert.equal(lu(d), faux.env('1')); });
test('ne propose rien si la configuration est inattendue', () => {
  assert.equal(R.trouver(path.join(os.tmpdir(), 'absent-grub')), null);
  for (const [c, e] of [[faux.cfg.replace(/^if .*$/m, '')], [faux.cfg.replace("'recalbox  ", "'autre  ")], [faux.cfg + "menuentry 'recalbox 2' {\n}\n"], [faux.cfg + "submenu 'x' {\n}\n"], [faux.cfg, faux.env('no') + '#'], [faux.cfg, 'x'.repeat(1024)]]) { const d = neuf(c, e), a = lu(d); assert.equal(R.trouver(d), null); assert.throws(() => R.preparer(d)); assert.equal(lu(d), a); } });
test('sur un disque Recalbox, seul le dossier roms est retenu', () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'share-'));
  for (const x of ['roms', 'bios', 'saves', 'overlays']) for (const c of ['snes', 'n64', 'psx', 'nes']) fs.mkdirSync(path.join(d, x, c), { recursive: true });
  assert.deepEqual(require('../src/reglages').detecterRoms([d]), [path.join(d, 'roms')]); });
