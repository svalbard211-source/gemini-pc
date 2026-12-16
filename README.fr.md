# Gemini PC

[English](README.md) · **Français**

Discutez avec Gemini dans votre navigateur et laissez-le travailler sur les fichiers d'un dossier de votre ordinateur. Il utilise votre compte Google (gratuit, Google AI Pro ou Ultra), **pas une clé API** : rien à payer par message, aucune clé à gérer.

![Gemini PC demande l'accord avant de ranger des photos de vacances dans un dossier par année](docs/screenshot-fr.png)

Gemini PC est une petite page locale posée sur **Antigravity CLI**, l'agent officiel de Google en ligne de commande (le successeur de Gemini CLI). L'agent lit les fichiers du dossier choisi et **demande votre accord avant chaque modification ou commande**, avec un affichage clair avant/après.

> Gemini PC est un projet indépendant. Il n'est ni fait ni approuvé par Google.

## Installation (3 étapes)

1. **Installez Node.js** 20 ou plus récent : <https://nodejs.org> (le bouton « LTS »).
2. **Installez Antigravity CLI et connectez-vous une fois.**
   - Windows (PowerShell) : `irm https://antigravity.google/cli/install.ps1 | iex`
   - macOS / Linux (Terminal) : `curl -fsSL https://antigravity.google/cli/install.sh | bash`

   Tapez ensuite `agy` et connectez-vous avec votre compte Google dans la fenêtre du navigateur qui s'ouvre. Vous pouvez la fermer après.
3. **Lancez Gemini PC**, au choix :
   - **Double-clic** (sans terminal) : [téléchargez le ZIP](../../archive/refs/heads/main.zip), décompressez-le, puis double-cliquez sur `start-windows.cmd`, `start-mac.command` ou `start-linux.sh`. Gemini travaille dans votre dossier **Documents** (sous Windows, le bon est trouvé même quand OneDrive l'a déplacé).
   - **Terminal** : placez-vous dans le dossier sur lequel Gemini doit travailler et lancez
     ```sh
     npx github:svalbard211-source/gemini-pc
     ```

La page s'ouvre toute seule sur `http://127.0.0.1:8077`. Pour arrêter, fermez la fenêtre du terminal ou faites Ctrl+C.

**Une alerte au double-clic ?** Les lanceurs ne sont pas signés, votre système peut donc demander confirmation :
- **macOS** : clic droit sur le fichier > Ouvrir, puis Ouvrir. Ou Réglages Système > Confidentialité et sécurité > Ouvrir quand même.
- **Windows** (SmartScreen, « Windows a protégé votre ordinateur ») : Informations complémentaires > Exécuter quand même.
- **Linux** : le fichier `.sh` s'ouvre souvent dans l'éditeur de texte. Clic droit > Exécuter comme un programme, ou lancez `sh start-linux.sh` dans un terminal.

**Juste pour voir ?** `npx github:svalbard211-source/gemini-pc --demo` rejoue une conversation d'exemple, sans compte Google et sans toucher à aucun fichier.

## Ce que vous obtenez

- Une page de discussion claire, en français ou en anglais (selon le navigateur).
- Le plan de Gemini, ses actions et leur résultat, affichés au fur et à mesure.
- Une carte d'accord pour chaque modification de fichier, avec l'avant/après : Autoriser, Toujours autoriser ou Refuser.
- Un bouton Stop. La touche Entrée n'arrête jamais une réponse.
- Fonctionne sous Windows, macOS et Linux. Aucune dépendance à part Node.js.

## Options

| Option | Rôle |
|---|---|
| `--dir <dossier>` | dossier sur lequel Gemini travaille (par défaut : le dossier courant) |
| `--port <n>` | port (8077 par défaut, le suivant libre s'il est pris) |
| `--lang fr\|en` | langue de la page (par défaut : celle du navigateur) |
| `--no-open` | n'ouvre pas le navigateur |
| `--agy <chemin>` | emplacement d'Antigravity CLI s'il n'est pas trouvé (ou variable `AGY_PATH`) |
| `--demo` | conversation d'exemple, sans compte |
| `--log [fichier]` | écrit un journal de débogage (désactivé par défaut ; nom de fichier facultatif, `gemini-pc.log` par défaut) |

Avec les lanceurs double-clic, changez de dossier en modifiant la ligne `WORK_DIR` en haut du fichier.

## Vie privée et sécurité

- La page n'écoute que sur votre propre ordinateur (`127.0.0.1`). Les autres appareils et les sites web ne peuvent pas l'atteindre : chaque lancement utilise un jeton secret, et le serveur vérifie d'où viennent les requêtes.
- Sur un ordinateur partagé, les autres comptes de cette même machine pourraient ouvrir la page tant que Gemini PC tourne. Utilisez-le sur un ordinateur dont vous êtes le seul utilisateur, ou arrêtez-le après usage.
- Gemini PC n'utilise jamais de clé API. Il retire même `GEMINI_API_KEY`, `GOOGLE_API_KEY` et les variables du même genre avant de lancer l'agent : c'est toujours votre abonnement qui sert. `GOOGLE_CLOUD_PROJECT` est conservé : ce n'est pas une clé, et certains comptes Workspace / Code Assist en ont besoin.
- Gemini PC n'écrit rien sur le disque de lui-même (pas de journal sauf si vous le demandez). Vos messages partent chez Google via Antigravity CLI, selon les conditions de Google.
- Gemini peut se tromper. Lisez chaque carte d'accord avant de cliquer sur Autoriser, et gardez des copies de vos fichiers importants.

## Limites

- Une seule conversation à la fois ; elle est perdue quand vous arrêtez Gemini PC.
- Les images et les sorties de terminal dans les messages ne s'affichent pas encore.
- Le choix du modèle est laissé à Antigravity CLI.

## En cas de problème

- **« Antigravity CLI introuvable »** : installez-le (étape 2), puis cliquez sur Réessayer. S'il est installé à un endroit inhabituel, lancez avec `--agy <chemin>`.
- **La page demande de se connecter** : cliquez sur le bouton et terminez la connexion Google dans le navigateur.
- **« Quota atteint »** : la limite de votre offre Google est atteinte ; patientez un peu ou vérifiez votre offre.

## Pour les développeurs

`npm test` lance des tests de bout en bout avec un faux agent (sans réseau). Notes sur le code : [docs/NOTES-CODEUR.md](docs/NOTES-CODEUR.md). L'agent est piloté par l'[Agent Client Protocol](https://agentclientprotocol.com) (`agy acp`).

## Licence

[MIT](LICENSE)
