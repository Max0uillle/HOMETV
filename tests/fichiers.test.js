const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { Readable } = require('stream'); const WebSocket = require('ws');
const { Fichiers } = require('../src/fichiers'), { Serveur } = require('../src/serveur'), { detecterRoms, Reglages } = require('../src/reglages');
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'hometv-')), roms = path.join(base, 'ROMs'), dehors = path.join(base, 'secret');
for (const d of ['Nintendo 64/Hacks', 'snes', 'PSX']) fs.mkdirSync(path.join(roms, d), { recursive: true });
fs.mkdirSync(dehors); fs.writeFileSync(path.join(dehors, 'x.txt'), 'non'); fs.symlinkSync(dehors, path.join(roms, 'lien'), 'junction');
const jetes = [], f = new Fichiers(() => [roms], async p => { jetes.push(p); fs.rmSync(p, { recursive: true }); });
test.after(() => fs.rmSync(base, { recursive: true, force: true }));
const envoie = (rel, nom, t, taille = t.length) => f.recevoir(0, rel, nom, taille, Readable.from([Buffer.from(t)]), () => {});
test('impossible de sortir du dossier', async () => { for (const p of ['..', '../secret', 'snes/../../secret', 'C:\\Windows', 'lien', 'lien/x.txt', '..\\secret']) await assert.rejects(f.lister(0, p), /refus/i, p); await assert.rejects(f.supprimer(0, '')); await assert.rejects(f.renommer(0, 'snes', '..\\x')); });
test('sous-dossiers, créer, renommer, déplacer, supprimer', async () => {
  await f.creer(0, 'Nintendo 64/Hacks', 'Été'); await assert.rejects(f.creer(0, 'Nintendo 64/Hacks', 'Été'), /existe/);
  await envoie('Nintendo 64/Hacks/Été', 'jeu.z64', 'abc'); await f.renommer(0, 'Nintendo 64/Hacks/Été/jeu.z64', 'Jeu 2.z64'); await f.deplacer(0, 'Nintendo 64/Hacks/Été/Jeu 2.z64', 0, 'snes');
  assert.ok((await f.lister(0, 'snes')).items.some(x => x.nom === 'Jeu 2.z64' && x.taille === 3)); await assert.rejects(f.deplacer(0, 'Nintendo 64', 0, 'Nintendo 64/Hacks'), /lui-même/);
  await f.supprimer(0, 'snes/Jeu 2.z64'); assert.equal(jetes.length, 1); });
test('envoi : doublon, interruption, nom interdit', async () => { assert.equal(await envoie('snes', 'a.sfc', '1'), 'a.sfc'); assert.equal(await envoie('snes', 'a.sfc', '2'), 'a (2).sfc'); await assert.rejects(envoie('snes', 'b.sfc', '12', 9), /interrompu/); await assert.rejects(envoie('snes', '../b.sfc', '1')); await assert.rejects(envoie('snes', 'CON.sfc', '1')); assert.deepEqual(fs.readdirSync(path.join(roms, 'snes')).sort(), ['a (2).sfc', 'a.sfc']); });
test('rangement et détection', async () => { assert.equal((await f.ranger(0, '', 'x.z64')).rel, 'Nintendo 64'); assert.equal(await f.ranger(0, 'Nintendo 64/Hacks', 'x.z64'), null); assert.equal(await f.ranger(0, '', 'x.iso'), null); assert.deepEqual(detecterRoms([base]), [roms]); });
test('réglages abîmés : la sauvegarde sert', () => { const d = path.join(base, 'r'), a = new Reglages(d); a.changer({ veille: 9 }); a.changer({ veille: 8 }); fs.writeFileSync(a.f, '{cassé'); assert.equal(new Reglages(d).v.veille, 9); });
test('serveur : bonnes origines seulement', async () => {
  const s = new Serveur({ port: 0, hote: '127.0.0.1', etat: () => ({ a: 1 }), commande: async (c, a) => c + a, envoi: async (r, rel, nom, t, q) => { q.resume(); return nom; }, nombre: () => {} }); const p = await s.demarrer();
  const dem = (o) => new Promise(ok => { const q = http.request({ port: p, host: '127.0.0.1', ...o }, r => { r.resume(); ok(r.statusCode); }); q.end(o.corps); });
  assert.equal(await dem({ path: '/' , headers: { host: 'pirate.example' } }), 403); assert.equal(await dem({ path: '/reglages.js' }), 404); assert.equal(await dem({ path: '/envoi?r=0&nom=a', method: 'POST', corps: 'x', headers: { origin: 'http://pirate.example' } }), 403);
  assert.equal(await dem({ path: '/envoi?r=0&nom=a', method: 'POST', corps: 'x', headers: { origin: `http://127.0.0.1:${p}`, 'content-length': 1 } }), 200);
  const ws = origin => new Promise((ok, non) => { const c = new WebSocket(`ws://127.0.0.1:${p}/direct`, { origin }); c.on('error', non); c.once('message', d => ok([c, JSON.parse(d)])); });
  await assert.rejects(ws('http://pirate.example')); const [c, e] = await ws(`http://127.0.0.1:${p}`); assert.deepEqual(e, { etat: { a: 1 } });
  const rep = new Promise(ok => c.once('message', d => ok(JSON.parse(d)))); c.send(JSON.stringify({ i: 1, c: 'ok', a: 2 })); assert.deepEqual(await rep, { i: 1, v: 'ok2' }); s.arreter(); });
