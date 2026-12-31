// Couleurs de l'interface tirées de la couleur moyenne du fond d'écran. Même calcul sur le PC, la TV et l'iPhone.
(function (racine) {
const theme = c => {
  const [r, v, b] = [1, 3, 5].map(i => parseInt((/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#4a6078').slice(i, i + 2), 16) / 255), M = Math.max(r, v, b), d = M - Math.min(r, v, b);
  const t = !d ? 210 : Math.round(((M === r ? (v - b) / d + 6 : M === v ? (b - r) / d + 2 : (r - v) / d + 4) * 60) % 360), s = Math.round(28 + Math.min(1, d / .35) * 27);
  return { ac: `hsl(${t} ${s}% 32%)`, halo: `hsl(${t} ${s + 25}% 90%)`, ve: `hsl(${t} ${Math.round(s * .7)}% 19% / .52)` };
};
if (typeof module === 'object') module.exports = { theme }; else racine.Theme = { theme };
})(this);
