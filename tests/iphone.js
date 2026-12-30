// Cadrage de la télécommande comme sur un iPhone : vraie page, écran et encoches simulés.
const fs = require('fs'), os = require('os'), path = require('path'), out = path.join(__dirname, 'images', 'iphone'); fs.mkdirSync(out, { recursive: true });
process.env.HOMETV_ESSAI = fs.mkdtempSync(path.join(os.tmpdir(), 'hometv-iph-'));
const { app, BrowserWindow } = require('electron'), { pret } = require('../src/main.js'); const f = path.join(out, 'resultat.txt'); fs.writeFileSync(f, ''); let ko = 0;
const verif = (n, v, d) => { if (!v) ko++; fs.appendFileSync(f, (v ? 'OK   ' : 'NON  ') + n + (v ? '' : ' ' + JSON.stringify(d)) + '\n'); }, wait = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { fs.appendFileSync(f, 'TROP LONG\n'); app.exit(2); }, 28000);
pret.then(async ({ serveur, fen }) => {
  const w = new BrowserWindow({ width: 500, height: 900, show: true, webPreferences: { partition: 'iph', backgroundThrottling: false } }), d = w.webContents.debugger; const c = (m, p) => d.sendCommand(m, p);
  const ecran = (h, H) => c('Emulation.setDeviceMetricsOverride', { width: 393, height: h, screenWidth: 393, screenHeight: H, deviceScaleFactor: 2, mobile: true });
  const J = js => w.webContents.executeJavaScript(js, true), mesure = () => J(`(()=>{const r=q=>{const b=document.querySelector(q).getBoundingClientRect();return[Math.round(b.top),Math.round(b.bottom)]};const m=document.querySelector('main');return{nav:r('nav'),saisie:r('#saisie'),titre:r('header b'),corps:r('body'),deborde:m.scrollHeight-m.clientHeight,app:document.documentElement.className}})()`);
  const photo = async n => { const r = await c('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(r.data, 'base64')); };
  await w.loadURL('about:blank'); d.attach('1.3'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'if(!/safari/.test(location.search))Object.defineProperty(navigator,"standalone",{value:true})' });
  const marges = await c('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } }).then(() => true, e => e.message); verif('encoches simulées', marges === true, marges);
  await ecran(793, 852); await w.loadURL(`http://127.0.0.1:${serveur.port}/`); await wait(1500);
  let m = await mesure(); verif('app : la barre touche le bas de l’écran', m.nav[1] === 852 && m.corps[1] === 852, m); verif('app : titre sous l’heure', m.titre[0] >= 80, m); verif('app : tout tient sans défiler', m.deborde <= 0, m); await ecran(852, 852); await wait(500); await photo('app'); m = await mesure(); verif('app : juste aussi si iOS annonce la bonne hauteur', m.nav[1] === 852, m);
  await J(`document.querySelector('[data-a=souris]').click()`); await wait(200); m = await mesure(); verif('pavé tactile : tout tient', m.deborde <= 0, m); await photo('pave');
  await J(`document.querySelector('[data-o="1"]').click()`); await wait(400); await photo('fichiers'); await J(`document.querySelector('[data-o="0"]').click()`);
  await J(`document.querySelector('#kb').focus()`); await ecran(500, 852); await wait(600); m = await mesure(); verif('clavier ouvert : le champ reste juste au-dessus', m.saisie[1] === 500, m); await photo('clavier');
  await J(`document.activeElement.blur()`); await ecran(793, 852); await wait(600); m = await mesure(); verif('clavier fermé : cadrage retrouvé', m.nav[1] === 852, m);
  await ecran(647, 667); await wait(500); m = await mesure(); verif('petit iPhone : barre en bas', m.nav[1] === 667, m);
  await ecran(700, 852); await w.loadURL(`http://127.0.0.1:${serveur.port}/?safari`); await wait(1200); m = await mesure(); verif('Safari : inchangé', m.nav[1] === 700 && !/app/.test(m.app), m);
  const fl = await fen.webContents.executeJavaScript(`[...document.querySelectorAll('button,div,body')].every(e=>getComputedStyle(e).cursor==='none')`); verif('TV : aucune flèche sur les boutons', fl);
  fs.appendFileSync(f, ko ? ko + ' ÉCHEC(S)\n' : 'TOUT PASSE\n'); app.exit(ko ? 1 : 0);
}).catch(e => { fs.appendFileSync(f, 'PLANTAGE ' + e.stack); app.exit(3); });
