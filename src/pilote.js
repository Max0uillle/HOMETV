// Dialogue avec pilote.ps1 (clavier, souris, son, fenêtres, Bluetooth).
const { spawn } = require('child_process');
const path = require('path');
const script = path.join(__dirname, 'pilote.ps1').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
class Pilote {
  constructor(role) { this.role = role; this.n = 0; this.att = new Map(); this.fin = false; }
  demarrer() {
    const p = this.p = spawn(path.join(process.env.SystemRoot || 'C:/Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-Role', this.role, '-Parent', String(process.pid)], { windowsHide: true });
    let tampon = ''; this.erreur = '';
    p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
    p.stderr.on('data', d => { this.erreur = (this.erreur + d).slice(-3000); });
    p.stdout.on('data', d => { tampon += d; let k; while ((k = tampon.indexOf('\n')) >= 0) { const l = tampon.slice(0, k); tampon = tampon.slice(k + 1); this.lire(l); } });
    p.stdin.on('error', () => {});
    p.on('error', e => { this.erreur = e.message; });
    p.on('close', () => { if (this.p !== p) return; this.p = null; for (const a of this.att.values()) { clearTimeout(a.t); a.non(new Error('Pilote Windows arrêté. ' + this.erreur)); } this.att.clear(); });
  }
  lire(l) { let r; try { r = JSON.parse(l); } catch { return; } const a = this.att.get(r.i); if (!a) return; this.att.delete(r.i); clearTimeout(a.t); r.e ? a.non(new Error(r.e)) : a.oui(r.v); }
  dire(c, a, delai = 15000) {
    if (this.fin) return Promise.reject(new Error('Pilote fermé'));
    if (!this.p) this.demarrer();
    return new Promise((oui, non) => { const i = ++this.n;
      const t = setTimeout(() => { this.att.delete(i); non(new Error('Windows ne répond pas')); }, delai);
      this.att.set(i, { oui, non, t }); this.p.stdin.write(JSON.stringify({ i, c, a }) + '\n'); });
  }
  arreter() { this.fin = true; if (!this.p) return; if (this.role === 'barre') { this.p.stdin.end(); } else this.p.kill(); }
}
module.exports = { Pilote };
