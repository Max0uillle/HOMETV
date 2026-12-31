// Cadrage de la télécommande comme sur un iPhone : vraie page, écran et encoches simulés.
const fs = require('fs'), os = require('os'), path = require('path'), out = path.join(__dirname, 'images', 'iphone'); fs.mkdirSync(out, { recursive: true });
process.env.HOMETV_ESSAI = fs.mkdtempSync(path.join(os.tmpdir(), 'hometv-iph-'));
process.env.HOMETV_GRUB = require('./faux-grub')(path.join(process.env.HOMETV_ESSAI, 'grub2'));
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
  let m = await mesure(); verif('app : la barre flotte en bas de l’écran', m.nav[1] === 824 && m.corps[1] === 852, m); verif('app : titre sous l’heure', m.titre[0] >= 80, m); verif('app : tout tient sans défiler', m.deborde <= 0, m); await ecran(852, 852); await wait(500); await photo('app'); m = await mesure(); verif('app : juste aussi si iOS annonce la bonne hauteur', m.nav[1] === 824, m);
  await J(`document.querySelector('[data-a=souris]').click()`); await wait(200); m = await mesure(); verif('pavé tactile : tout tient', m.deborde <= 0, m); await photo('pave');
  for (const [k, n] of [[1, 'fichiers'], [2, 'manettes'], [3, 'parametres'], [4, 'pc']]) { await J(`document.querySelector('[data-o="${k}"]').click()`); await wait(700); await photo(n); } await J(`document.querySelector('[data-o="0"]').click()`);
  // Le doigt part de Contrôle, glisse jusqu'à Paramètres : la bulle suit, puis l'onglet s'ouvre.
  const x = k => J(`(()=>{const b=document.querySelector('[data-o="${k}"]').getBoundingClientRect();return[b.x+b.width/2,b.y+b.height/2]})()`), doigt = (type, p) => c('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  const de = await x(0), vers = await x(3); await doigt('touchStart', de); for (let i = 1; i <= 8; i++) { await doigt('touchMove', [de[0] + (vers[0] - de[0]) * i / 8, de[1]]); if (i === 4) { await wait(60); const o = +await J(`document.querySelector('#nav').style.getPropertyValue('--o')`); verif('barre : la bulle suit le doigt', o > 1.2 && o < 1.8, o); await photo('glisse'); } }
  await doigt('touchEnd'); await wait(700); verif('barre : lâcher ouvre l’onglet', await J(`document.querySelector('#nav .on').dataset.o + document.querySelector('h1').textContent`) === '3Paramètres', 0); const t = await x(0); await doigt('touchStart', t); await doigt('touchEnd'); await wait(500); verif('barre : un simple appui marche aussi', await J(`document.querySelector('#nav .on').dataset.o`) === '0', 0);
  verif('fond d’écran visible', await J(`!!document.querySelector('#fond').naturalWidth && getComputedStyle(document.body).backgroundColor === 'rgba(0, 0, 0, 0)'`), 0);
  await J(`document.querySelector('#kb').focus()`); await ecran(500, 852); await wait(600); m = await mesure(); verif('clavier ouvert : le champ reste juste au-dessus', m.saisie[1] === 500, m); await photo('clavier');
  await J(`document.activeElement.blur()`); await ecran(793, 852); await wait(600); m = await mesure(); verif('clavier fermé : cadrage retrouvé', m.nav[1] === 824, m);
  await ecran(647, 667); await wait(500); m = await mesure(); verif('petit iPhone : barre en bas', m.nav[1] === 639, m);
  await ecran(700, 852); await w.loadURL(`http://127.0.0.1:${serveur.port}/?safari`); await wait(1200); m = await mesure(); verif('Safari : inchangé', m.nav[1] === 672 && !/app/.test(m.app), m);
  const fl = await fen.webContents.executeJavaScript(`[...document.querySelectorAll('button,div,body')].every(e=>getComputedStyle(e).cursor==='none')`); verif('TV : aucune flèche sur les boutons', fl);
  fs.appendFileSync(f, ko ? ko + ' ÉCHEC(S)\n' : 'TOUT PASSE\n'); app.exit(ko ? 1 : 0);
}).catch(e => { fs.appendFileSync(f, 'PLANTAGE ' + e.stack); app.exit(3); });
