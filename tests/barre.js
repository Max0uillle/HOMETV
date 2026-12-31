// Vraie barre des tâches : masquée, puis remise même si le programme est tué net. node tests/barre.js
const { Pilote } = require('../src/pilote'), { spawn } = require('child_process'), wait = ms => new Promise(r => setTimeout(r, ms));
if (process.argv[2] === 'enfant') { const p = new Pilote('barre'); p.dire('barre', false).then(() => console.log('cachee')).catch(e => console.log('ERREUR ' + e.message)); setInterval(() => {}, 1000); }
else (async () => { const t = new Pilote('barre'), dit = []; let ko = 0; const lire = () => t.dire('barreLire'), v = (n, ok, d) => { if (!ok) ko++; console.log(ok ? 'OK  ' : 'NON ', n, d); };
  const avant = await lire(); console.log('départ', avant);
  for (const fin of ['SIGKILL', 'normal']) { const c = spawn(process.execPath, [__filename, 'enfant']); c.stdout.on('data', d => dit.push(String(d).trim())); for (let k = 0; k < 40 && !dit.length; k++) await wait(200); await wait(300);
    const p = await lire(); v('masquée, toute la hauteur libre', /^masquee/.test(p), p + ' ' + dit); dit.length = 0; c.kill(fin === 'SIGKILL' ? 'SIGKILL' : undefined); let a; for (let k = 0; k < 20 && (a = await lire()) !== avant; k++) await wait(200); v('revenue comme avant après arrêt brutal', a === avant, a); }
  t.arreter(); await wait(800); console.log(ko ? 'ÉCHEC' : 'TOUT PASSE'); process.exit(ko); })().catch(e => { console.log('PLANTAGE', e.message); process.exit(3); });
