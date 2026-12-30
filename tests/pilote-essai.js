// Vérifie le pilote en lecture seule : rien n'est modifié sur le PC.
const { Pilote } = require('../src/pilote');
(async () => {
  const e = new Pilote('entree'), b = new Pilote('bt'), t = Date.now();
  const dit = async (n, p) => { try { const v = await p; console.log('OK ', n, typeof v === 'string' && v.length > 80 ? v.split('\n').length + ' lignes' : JSON.stringify(v)); } catch (x) { console.log('NON', n, x.message.slice(0, 1800)); } };
  await Promise.all([
    (async () => { await dit('son', e.dire('son')); await dit('avant', e.dire('avant')); await dit('procs', e.dire('procs')); await dit('inconnue (doit échouer)', e.dire('zut')); })(),
    (async () => { await dit('radio', b.dire('btradio', null, 25000)); try { const l = await b.dire('btliste', true, 25000); console.log('OK  associés:', l.length, 'connectés:', l.filter(x => x.connecte).length); } catch (x) { console.log('NON associés', x.message.slice(0, 1800)); } })()]);
  console.log(Date.now() - t, 'ms'); e.arreter(); b.arreter();
})();
