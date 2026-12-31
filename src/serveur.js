// Serveur pour l'iPhone : pages, commandes en temps réel et envoi de fichiers. Réseau local uniquement.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), net = require('net');
const { WebSocketServer } = require('ws');
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const PAGES = { '/': 'mobile/index.html', '/mobile.css': 'mobile/mobile.css', '/mobile.js': 'mobile/mobile.js', '/app.webmanifest': 'mobile/app.webmanifest', '/icone.png': 'commun/icone-180.png', '/icone-512.png': 'commun/icone-512.png', '/commun/icones.js': 'commun/icones.js', '/commun/theme.js': 'commun/theme.js', '/commun/base.css': 'commun/base.css' };
for (const f of ['figtree-latin-wght-normal']) PAGES[`/commun/polices/${f}.woff2`] = `commun/polices/${f}.woff2`;
const local = ip => { ip = String(ip).replace(/^::ffff:/, ''); return /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) || ip === '::1' || /^f[cde]/i.test(ip); };
// Un site web ouvert ailleurs ne doit pas pouvoir commander HOMETV : l'hôte doit être une adresse IP ou ce PC.
function hoteOk(h) { const n = String(h || '').replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase(), pc = os.hostname().toLowerCase(); return !!net.isIP(n) || [ 'localhost', pc, pc + '.local' ].includes(n); }
const origineOk = q => { const o = q.headers.origin; if (!o) return false; try { return new URL(o).host === q.headers.host; } catch { return false; } };
const permis = q => local(q.socket.remoteAddress) && hoteOk(q.headers.host);
function adresse(port) {
  const l = Object.entries(os.networkInterfaces()).flatMap(([n, a]) => a.filter(x => x.family === 'IPv4' && !x.internal && local(x.address) && !x.address.startsWith('169.254')).map(x => ({ n, ip: x.address })));
  const note = x => (/virtual|vethernet|vmware|hyper|vpn|tailscale|zerotier|wsl|docker/i.test(x.n) || x.ip.startsWith('192.168.56.') ? -5 : 0) + (/wi-?fi|ethernet|wlan/i.test(x.n) ? 2 : 0) + (x.ip.startsWith('192.168.') ? 1 : 0);
  l.sort((a, b) => note(b) - note(a)); return l[0] ? `http://${l[0].ip}:${port}` : '';
}
class Serveur {
  constructor({ port, hote, etat, commande, envoi, nombre, fond, pochette }) { Object.assign(this, { port, hote, etat, commande, envoi, nombre, fond, pochette }); }
  demarrer() {
    const s = this.http = http.createServer((q, r) => this.requete(q, r).catch(e => { if (!r.headersSent) r.writeHead(e.clair ? 400 : 500, { 'Content-Type': 'application/json', Connection: 'close' }); r.end(JSON.stringify({ erreur: e.clair ? e.message : 'Erreur du PC' })); }));
    s.requestTimeout = 0;
    this.ws = new WebSocketServer({ noServer: true, maxPayload: 700000 });
    s.on('upgrade', (q, sock, tete) => { if (!permis(q) || !origineOk(q) || q.url !== '/direct') { sock.destroy(); return; } this.ws.handleUpgrade(q, sock, tete, c => this.client(c)); });
    this.battement = setInterval(() => { for (const c of this.ws.clients) { if (!c.vivant) c.terminate(); else { c.vivant = false; c.ping(); } } }, 15000);
    return new Promise((oui, non) => { s.once('error', non); s.listen(this.port, this.hote, () => { this.port = s.address().port; s.on('error', () => {}); oui(this.port); }); });
  }
  client(c) {
    c.vivant = true; c.on('pong', () => { c.vivant = true; }); c.on('error', () => {}); c.on('close', () => this.nombre(this.ws.clients.size));
    c.send(JSON.stringify({ etat: this.etat() })); this.nombre(this.ws.clients.size);
    c.on('message', async d => { let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m.c !== 'string') return;
      let rep; try { rep = { i: m.i, v: await this.commande(m.c, m.a) }; } catch (e) { rep = { i: m.i, e: e.clair ? e.message : 'Action impossible : ' + e.message }; }
      if (m.i && c.readyState === 1) c.send(JSON.stringify(rep)); });
  }
  diffuser(etat) { if (!this.ws) return; const t = JSON.stringify({ etat }); for (const c of this.ws.clients) if (c.readyState === 1) c.send(t); }
  async requete(q, r) {
    if (!permis(q)) { r.writeHead(403); return r.end(); }
    const u = new URL(q.url, 'http://pc');
    r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('X-Frame-Options', 'DENY'); r.setHeader('Cache-Control', 'no-cache');
    if (q.method === 'POST' && u.pathname === '/envoi') {
      if (!origineOk(q)) { r.writeHead(403); return r.end(); }
      const t = Number(q.headers['content-length']); if (!Number.isSafeInteger(t)) { r.writeHead(411); return r.end(); }
      const nom = await this.envoi(Number(u.searchParams.get('r')), u.searchParams.get('rel') || '', u.searchParams.get('nom') || '', t, q);
      r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ nom }));
    }
    // Fond d'écran choisi sur l'iPhone : une image de 12 Mo au plus.
    if (q.method === 'POST' && u.pathname === '/fond') {
      if (!origineOk(q)) { r.writeHead(403); return r.end(); }
      const l = []; let n = 0; for await (const m of q) { n += m.length; if (n > 12e6) { r.writeHead(413, { Connection: 'close' }); return r.end(); } l.push(m); }
      this.fond.ajouter(Buffer.concat(l)); r.writeHead(204); return r.end();
    }
    const image = q.method === 'GET' && u.pathname.match(/^\/fond\/([a-z0-9-]+?)(-mini)?\.jpg$/); if (image) { const d = await this.fond.lire(image[1], !!image[2]); if (!d) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=604800' }); return r.end(d); }
    const po = q.method === 'GET' && u.pathname.match(/^\/pochette\/([A-Za-z0-9_-]{8,80})\.jpg$/); if (po) { const d = this.pochette(po[1]); if (!d) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=604800' }); return r.end(d); }
    const f = PAGES[u.pathname]; if (q.method !== 'GET' || !f) { r.writeHead(404); return r.end(); }
    if (f.endsWith('.html')) r.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws:; frame-ancestors 'none'");
    r.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] }); r.end(await fs.promises.readFile(path.join(__dirname, f)));
  }
  arreter() { clearInterval(this.battement); if (this.ws) for (const c of this.ws.clients) c.terminate(); if (this.http) this.http.close(); }
}
module.exports = { Serveur, adresse };
