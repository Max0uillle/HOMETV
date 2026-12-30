// Recalbox par Grub2Win : demande un seul démarrage sur Recalbox. Seul « grubenv » est écrit, jamais le menu ni les disques.
const fs = require('fs'), path = require('path');
const { err } = require('./fichiers');
const TAILLE = 1024, ENTETE = '# GRUB Environment Block\n';
// Numéro de Recalbox dans le menu, ou null si la configuration n'est pas exactement celle attendue.
function trouver(dossier) {
  try {
    const cfg = fs.readFileSync(path.join(dossier, 'grub.cfg'), 'utf8');
    if (/^\s*submenu\s/m.test(cfg)) return null;
    // Sans la remise à zéro au démarrage, le PC resterait sur Recalbox : on ne propose rien.
    if (!/^\s*if \[ ! \$grub2win_reboot = no \].*set default=\$grub2win_reboot.*set grub2win_reboot=no.*save_env grub2win_reboot/m.test(cfg)) return null;
    const noms = [...cfg.matchAll(/^\s*menuentry\s+(['"])(.*?)\1/gm)].map(m => m[2]), l = noms.flatMap((n, k) => /recalbox/i.test(n) ? [k] : []);
    if (l.length !== 1) return null;
    lire(dossier); return l[0];
  } catch { return null; }
}
function lire(dossier) {
  const b = fs.readFileSync(path.join(dossier, 'grubenv')), t = b.toString('latin1');
  if (b.length !== TAILLE || !t.startsWith(ENTETE) || !/^grub2win_reboot=/m.test(t)) throw err('Le fichier de démarrage de Grub2Win est inattendu : rien n’a été changé');
  return t;
}
function ecrire(dossier, valeur) {
  const t = lire(dossier).replace(/#*$/, '').replace(/^grub2win_reboot=.*$/m, 'grub2win_reboot=' + valeur);
  if (t.length > TAILLE) throw err('Le fichier de démarrage de Grub2Win est plein : rien n’a été changé');
  const b = Buffer.from(t.padEnd(TAILLE, '#'), 'latin1');
  // Écrit sur place : Grub relit ce fichier directement sur le disque, sa taille ne doit pas changer.
  const f = fs.openSync(path.join(dossier, 'grubenv'), 'r+');
  try { fs.writeSync(f, b, 0, TAILLE, 0); fs.fsyncSync(f); } finally { fs.closeSync(f); }
  if (!fs.readFileSync(path.join(dossier, 'grubenv')).equals(b)) throw err('Grub2Win n’a pas gardé le choix');
}
function preparer(dossier) { const n = trouver(dossier); if (n === null) throw err('Recalbox est introuvable dans le menu de Grub2Win'); ecrire(dossier, n); return n; }
const annuler = dossier => ecrire(dossier, 'no');
module.exports = { trouver, preparer, annuler };
