# Installer HOMETV

L'installateur est [HOMETV-Setup-0.1.0.exe](https://github.com/Max0uillle/HOMETV/releases/download/v0.1.0/HOMETV-Setup-0.1.0.exe). Une fois installé, HOMETV démarre avec Windows et **éteint ou redémarre vraiment** l'ordinateur où il est installé. En version de test, c'était seulement simulé.

## 1. Préparer la machine virtuelle

1. Installe **VirtualBox 7 ou plus récent** depuis virtualbox.org.
2. Télécharge l'image disque (ISO) de **Windows 11** sur le site de Microsoft.
3. Dans VirtualBox, crée une machine Windows 11 64 bits : 8 Go de mémoire (4 au minimum), 4 processeurs, disque de 64 Go.
4. Dans **Configuration › Affichage** : 128 Mo de mémoire vidéo et accélération 3D activée.
5. Dans **Configuration › Réseau** : choisis **Accès par pont** et ta carte Wi-Fi ou Ethernet. Sans ça, l'iPhone ne verra pas la machine virtuelle.
6. Installe Windows 11, puis **Périphériques › Insérer l'image CD des Additions invité**, lance l'installation et redémarre.
7. Prends un **instantané** (Machine › Prendre un instantané) : tu pourras revenir à cet état propre quand tu veux.

## 2. Installer HOMETV dans la machine virtuelle

1. **Périphériques › Glisser-déposer › Hôte vers invité**, puis glisse `HOMETV-Setup-0.1.0.exe` sur le bureau de la machine. Si ça ne marche pas, utilise un dossier partagé.
2. Lance-le. Windows peut afficher « Windows a protégé votre ordinateur », car l'application n'est pas signée : **Informations complémentaires › Exécuter quand même**.
3. Si le pare-feu demande une autorisation, accepte pour les **réseaux privés**. Vérifie aussi que le réseau est réglé sur « Privé » (Paramètres › Réseau et Internet).

## 3. À vérifier

- [ ] HOMETV s'ouvre en plein écran, et se relance après un redémarrage de Windows.
- [ ] L'iPhone se connecte avec le QR code (Paramètres › Connecter un iPhone).
- [ ] Naka : connexion, pubs, vidéo, générique, puis changement de profil.
- [ ] Fichiers : ajout d'un dossier, envoi depuis l'iPhone, suppression.
- [ ] RecompLauncher : installe-le aussi dans la machine, puis lance un jeu, Accueil, Reprendre, Fermer.
- [ ] La touche Windows ramène au bureau.
- [ ] Éteindre et Redémarrer.

La machine virtuelle ne montre pas tout : les jeux et les vidéos y sont plus lents. Pour une manette USB, passe par **Périphériques › USB**. Le Bluetooth se vérifie plutôt sur le PC de salon.

## 4. Sur le PC de salon

Une fois tout validé, lance le même installateur sous Windows. Il ne touche ni au démarrage, ni aux partitions, ni à Recalbox. Dans Paramètres, vérifie ensuite les dossiers des ROMs et l'emplacement de RecompLauncher.

## Désinstaller

Paramètres Windows › Applications › HOMETV › Désinstaller. Tes ROMs ne sont pas supprimées. Les profils et réglages restent dans `%APPDATA%\HOMETV`.
