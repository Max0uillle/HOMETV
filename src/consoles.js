// Reconnaît les dossiers de consoles et propose où ranger une ROM.
const C = [
  ['Nintendo 64', ['n64', 'nintendo64'], ['z64', 'n64', 'v64']],
  ['Super Nintendo', ['snes', 'supernintendo', 'sfc', 'supernes', 'superfamicom'], ['sfc', 'smc']],
  ['NES', ['nes', 'nintendoentertainmentsystem', 'famicom'], ['nes', 'unf']],
  ['Game Boy', ['gb', 'gameboy'], ['gb']],
  ['Game Boy Color', ['gbc', 'gameboycolor'], ['gbc']],
  ['Game Boy Advance', ['gba', 'gameboyadvance'], ['gba']],
  ['Nintendo DS', ['nds', 'ds', 'nintendods'], ['nds']],
  ['Nintendo 3DS', ['3ds', 'nintendo3ds', 'n3ds'], ['3ds', 'cia', 'cci']],
  ['GameCube', ['gc', 'gamecube', 'ngc', 'nintendogamecube'], ['gcm', 'rvz', 'gcz']],
  ['Wii', ['wii', 'nintendowii'], ['wbfs', 'wad']],
  ['Wii U', ['wiiu', 'nintendowiiu'], ['wua', 'wux', 'wud']],
  ['Switch', ['switch', 'nintendoswitch'], ['nsp', 'xci']],
  ['Master System', ['mastersystem', 'segamastersystem', 'sms'], ['sms']],
  ['Mega Drive', ['megadrive', 'genesis', 'segamegadrive', 'md'], ['md', 'smd', 'gen']],
  ['Game Gear', ['gamegear', 'gg', 'segagamegear'], ['gg']],
  ['Dreamcast', ['dreamcast', 'segadreamcast', 'dc'], ['gdi', 'cdi']],
  ['Saturn', ['saturn', 'segasaturn'], []],
  ['PlayStation', ['psx', 'ps1', 'playstation', 'playstation1'], ['pbp']],
  ['PlayStation 2', ['ps2', 'playstation2'], []],
  ['PSP', ['psp', 'playstationportable'], ['cso']],
  ['Atari 2600', ['atari2600'], ['a26']], ['PC Engine', ['pcengine', 'turbografx16'], ['pce']],
  ['Neo Geo', ['neogeo'], []], ['Arcade', ['mame', 'arcade', 'fbneo'], []]
];
const net = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const console_ = dossier => C.find(c => c[1].includes(net(dossier)) || net(c[0]) === net(dossier));
const parFichier = nom => { const e = nom.split('.').pop().toLowerCase(); return C.find(c => c[2].includes(e)); };
module.exports = { console_, parFichier };
