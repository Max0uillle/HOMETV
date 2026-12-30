# HOMETV

Transforme un PC Windows en console de salon : interface TV à la manette et télécommande sur iPhone.

**[Télécharger HOMETV pour Windows](https://github.com/Max0uillle/HOMETV/releases/download/v0.1.0/HOMETV-Setup-0.1.0.exe)**

L'application se met ensuite à jour toute seule. Voir le [guide d'installation](GUIDE-INSTALLATION.md).

## Développement

- `npm install`, puis `npm start` : version de test (extinction simulée, aucun démarrage automatique).
- `npm test` : essais des fichiers et du serveur. `npm run essai` : essai complet de l'application.
- Nouvelle version : changer `version` dans `package.json`, puis pousser l'étiquette `vX.Y.Z` correspondante. GitHub fabrique et publie l'installateur.
