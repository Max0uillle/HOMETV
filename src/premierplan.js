// Une autre fenêtre vient de passer devant HOMETV : que faire ?
const DEMARRER = /^(StartMenuExperienceHost|SearchHost|SearchApp|ShellExperienceHost)$/i;
// Sécurité, verrouillage, aides à la saisie et gestionnaire des tâches : jamais recouverts.
const PROTEGES = /^(consent|LogonUI|LockApp|winlogon|CredentialUIBroker|CredentialEnrollmentManager|SecHealthUI|SecurityHealthHost|smartscreen|Taskmgr|osk|TabTip|TextInputHost|Narrator|Magnify)$/i;
// inactif : millisecondes depuis le dernier geste au vrai clavier ou à la vraie souris. Un geste récent veut dire que la personne l'a voulu.
function decider({ mode, nom, inactif, moi }) {
  if (mode === 'appli' || mode === 'spotify' || !nom || nom.toLowerCase() === moi.toLowerCase()) return 'laisser';
  if (DEMARRER.test(nom)) return 'bureau';
  if (PROTEGES.test(nom) || !(inactif >= 3000)) return 'laisser';
  return 'revenir';
}
// La barre des tâches : true à masquer, false à montrer, null pour ne rien changer.
function masquer({ mode, focus, reduit, nom, moi }) {
  if (mode === 'spotify') mode = 'appli'; if (reduit && mode !== 'appli') return false; // bureau : une fenêtre réduite peut encore se croire active
  if (focus && !reduit) return true; if (!nom) return null; if (DEMARRER.test(nom)) return false;
  if (nom.toLowerCase() === moi.toLowerCase()) return !reduit;
  return mode === 'appli' && !/^(explorer|Taskmgr)$/i.test(nom);
}
// Pas de bras de fer : au-delà de quatre retours par minute, on laisse l'autre fenêtre.
function limite(max = 4, duree = 60000) { let l = []; return (t = Date.now()) => { l = l.filter(x => t - x < duree); if (l.length >= max) return false; l.push(t); return true; }; }
module.exports = { decider, masquer, limite };
