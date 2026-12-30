const test = require('node:test'), assert = require('assert'), { decider, limite } = require('../src/premierplan');
const d = o => decider({ mode: 'naka', nom: 'notepad', inactif: 60000, moi: 'HOMETV', ...o });
test('revient seulement devant une fenêtre que personne n’a demandée', () => {
  assert.equal(d({}), 'revenir'); assert.equal(d({ mode: 'menu' }), 'revenir'); assert.equal(d({ inactif: 500 }), 'laisser'); assert.equal(d({ inactif: undefined }), 'laisser');
  assert.equal(d({ mode: 'appli' }), 'laisser'); assert.equal(d({ nom: 'hometv' }), 'laisser'); assert.equal(d({ nom: '' }), 'laisser'); assert.equal(d({ nom: 'SearchHost', inactif: 10 }), 'bureau');
  for (const n of ['consent', 'LogonUI', 'SecHealthUI', 'Taskmgr']) assert.equal(d({ nom: n }), 'laisser'); });
test('abandonne après quatre retours en une minute', () => { const l = limite(); for (let k = 0; k < 4; k++) assert.ok(l(k)); assert.ok(!l(10)); assert.ok(l(61000)); });
