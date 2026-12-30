// Une autre fenêtre vient de passer devant HOMETV : que faire ?
const DEMARRER = /^(StartMenuExperienceHost|SearchHost|SearchApp|ShellExperienceHost)$/i;
// Sécurité, verrouillage, aides à la saisie et gestionnaire des tâches : jamais recouverts.
const PROTEGES = /^(consent|LogonUI|LockApp|winlogon|CredentialUIBroker|CredentialEnrollmentManager|SecHealthUI|SecurityHealthHost|smartscreen|Taskmgr|osk|TabTip|TextInputHost|Narrator|Magnify)$/i;
// inactif : millisecondes depuis le dernier geste au vrai clavier ou à la vraie souris. Un geste récent veut dire que la personne l'a voulu.
function decider({ mode, nom, inactif, moi }) {
  if (mode === 'appli' || !nom || nom.toLowerCase() === moi.toLowerCase()) return 'laisser';
  if (DEMARRER.test(nom)) return 'bureau';
  if (PROTEGES.test(nom) || !(inactif >= 3000)) return 'laisser';
  return 'revenir';
}
// Pas de bras de fer : au-delà de quatre retours par minute, on laisse l'autre fenêtre.
function limite(max = 4, duree = 60000) { let l = []; return (t = Date.now()) => { l = l.filter(x => t - x < duree); if (l.length >= max) return false; l.push(t); return true; }; }
module.exports = { decider, limite };
