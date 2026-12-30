// Faux dossier Grub2Win, copié sur la forme du vrai.
const fs = require('fs'), path = require('path');
const env = v => ('# GRUB Environment Block\nrecordfail=1\ndefault=1\ngrub2win_chosen=1  -   \'Windows EFI Boot Manager\'\ngrub2win_reboot=' + v + '\ngrub2win_gfxmode=1024x768,auto\n').padEnd(1024, '#');
const cfg = `set default=0
load_env grub2win_reboot
if [ ! $grub2win_reboot = no ] ; then set default=$grub2win_reboot ; set grub2win_reboot=no ; save_env grub2win_reboot ; fi
#  Menu Entry 0       recalbox
menuentry   'recalbox                       Hotkey=r'   --hotkey=r    --class chainfile  {
     savelast 0 'recalbox'
}
menuentry   'Windows EFI Boot Manager       Hotkey=w'   --hotkey=w    --class windows  {
}
menuentry   'Shutdown the system            Hotkey=s'   --hotkey=s  {
}
`;
module.exports = (d, c = cfg, e = env('no')) => { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'grub.cfg'), c); fs.writeFileSync(path.join(d, 'grubenv'), e, 'latin1'); return d; };
Object.assign(module.exports, { env, cfg });
