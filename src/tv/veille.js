// Écran de veille : gros chiffres ronds qui se touchent, clairs là où ils se croisent, dans les bleus de HOMETV.
{
const C = ['#2a5cff', '#a9c4ff', '#1f49e0', '#6f9bff'], TAILLE = 148, HAUT = 105, CROISE = 14;
const g = document.createElement('canvas').getContext('2d'); let avant = '', boite = null, prete = false;
window.dessinerVeille = (el, d = new Date()) => {
  if (!prete) { document.fonts.load(`900 ${TAILLE}px Nunito`).then(() => { prete = true; avant = ''; if (!el.hidden) window.dessinerVeille(el); }); return; }
  const h = String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'); if (h === avant && boite === el && el.firstChild) return;
  g.font = `900 ${TAILLE}px Nunito`; let x = 0, deux = 0;
  const l = [...h].map((n, i) => { const m = g.measureText(n), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight; if (i === 2) { deux = x + CROISE + 2; x += CROISE + 4; } const o = { n, x: x + m.actualBoundingBoxLeft }; x += w - CROISE; return o; });
  const L = x + CROISE, vw = Math.max(L / .86, HAUT * 16 / 9 / .72), vh = vw * 9 / 16, neuf = i => boite === el && el.firstChild && avant[i] !== h[i];
  el.innerHTML = `<svg viewBox="${(L - vw) / 2} ${-HAUT / 2 - vh / 2} ${vw} ${vh}" role="img" aria-label="${h.slice(0, 2)}:${h.slice(2)}" style="stroke:none">${l.map((o, i) => `<g style="mix-blend-mode:screen"><text class="${neuf(i) ? 'neuf' : ''}" x="${o.x}" y="0" font-family="Nunito" font-weight="900" font-size="${TAILLE}" fill="${C[i]}">${o.n}</text></g>`).join('')}<g fill="#8fb4ff"><circle cx="${deux}" cy="${-HAUT * .73}" r="13.5"/><circle cx="${deux}" cy="${-HAUT * .27}" r="13.5"/></g></svg>`;
  avant = h; boite = el;
};
}
