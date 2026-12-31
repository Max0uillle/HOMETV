// Écran de veille : le paysage net, une grande horloge et la date. Avec de la musique : l'heure en haut, la pochette dessous.
{
let vu = '';
window.dessinerVeille = (el, d = new Date(), pied = '', m = null) => {
  const h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), k = h + pied + (m ? m.titre + '|' + m.artiste + m.lit : ''); el.classList.toggle('mus', !!m); if (k === vu && el.firstChild) return; vu = k;
  el.innerHTML = m ? `<div><p>${pied}</p><b>${h}</b><div class="disque v"><i class="couv"></i><div><strong>${esc(m.titre)}</strong><em>${esc(m.artiste)}</em><u class="barre"><i class="av"></i></u><span><s class="t0"></s><s class="t1"></s></span></div>${MU.prec}${m.lit ? MU.pause : MU.lire}${MU.suiv}</div></div>` : `<div><b>${h}</b><p>${pied}</p></div>`;
};
}
