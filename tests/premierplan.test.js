const test = require('node:test'), assert = require('assert'), { decider, limite, masquer } = require('../src/premierplan');
const d = o => decider({ mode: 'naka', nom: 'notepad', inactif: 60000, moi: 'HOMETV', ...o });
test('revient seulement devant une fenêtre que personne n’a demandée', () => {
  assert.equal(d({}), 'revenir'); assert.equal(d({ mode: 'menu' }), 'revenir'); assert.equal(d({ inactif: 500 }), 'laisser'); assert.equal(d({ inactif: undefined }), 'laisser');
  assert.equal(d({ mode: 'appli' }), 'laisser'); assert.equal(d({ nom: 'hometv' }), 'laisser'); assert.equal(d({ nom: '' }), 'laisser'); assert.equal(d({ nom: 'SearchHost', inactif: 10 }), 'bureau');
  for (const n of ['consent', 'LogonUI', 'SecHealthUI', 'Taskmgr']) assert.equal(d({ nom: n }), 'laisser'); });
test('abandonne après quatre retours en une minute', () => { const l = limite(); for (let k = 0; k < 4; k++) assert.ok(l(k)); assert.ok(!l(10)); assert.ok(l(61000)); });
test('barre des tâches : cachée pour HOMETV et le jeu, visible pour le bureau', () => { const m = o => masquer({ mode: 'menu', focus: false, reduit: false, nom: 'HOMETV', moi: 'HOMETV', ...o });
  assert.equal(m({ focus: true }), true); assert.equal(m({}), true); assert.equal(m({ mode: 'appli', nom: 'RecompLauncher' }), true); assert.equal(m({ mode: 'appli', nom: 'explorer' }), false); assert.equal(m({ mode: 'appli', nom: 'StartMenuExperienceHost' }), false); assert.equal(m({ nom: 'notepad' }), false); assert.equal(m({ reduit: true }), false); assert.equal(m({ reduit: true, focus: true, nom: '' }), false); assert.equal(m({ reduit: true, mode: 'appli', nom: 'RecompLauncher' }), true); assert.equal(m({ nom: '' }), null); });
