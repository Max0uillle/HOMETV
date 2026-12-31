// Écran de veille : le paysage net, une grande horloge et la date. Tout glisse lentement pour ménager la TV.
{
let vu = '';
window.dessinerVeille = (el, d = new Date(), pied = '') => {
  const h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), k = h + pied; if (k === vu && el.firstChild) return; vu = k;
  el.innerHTML = `<div><b>${h}</b><p>${pied}</p></div>`;
};
}
