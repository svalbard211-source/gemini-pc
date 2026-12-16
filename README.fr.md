# Gemini PC

**Laissez Gemini travailler sur vos fichiers. Gratuit, avec votre compte Google.**

Demandez en mots simples : « range mes photos par année », « renomme ces PDF », « résume ce dossier ». Gemini le fait, et vous demande avant chaque changement.

![Gemini PC range des photos de vacances et demande avant de déplacer quoi que ce soit](docs/demo.webp)

## Installer

1. Installez [Node.js](https://nodejs.org) (le bouton LTS).
2. Installez l'agent de Google et connectez-vous une fois : dans un terminal, lancez la ligne de votre système, puis `agy`.
   - Windows (PowerShell) : `irm https://antigravity.google/cli/install.ps1 | iex`
   - Mac / Linux : `curl -fsSL https://antigravity.google/cli/install.sh | bash`
3. [Téléchargez Gemini PC](https://github.com/svalbard211-source/gemini-pc/archive/refs/heads/main.zip), décompressez, double-cliquez sur `start-windows.cmd` (ou celui pour Mac / Linux).

Juste pour voir ? `npx github:svalbard211-source/gemini-pc --demo` rejoue la démo ci-dessus, sans compte.

## Pourquoi ça plaît

- **Pas de clé API, pas de facture.** Il passe par votre compte Google, offre gratuite comprise.
- **Vous gardez la main.** Chaque changement montre l'avant/après. Autoriser ou refuser.
- **Simple et propre.** Une page de discussion dans votre navigateur, sur Windows, Mac ou Linux.

## En savoir plus

[Guide complet](docs/GUIDE.fr.md) : options, confidentialité, limites, dépannage.

Licence MIT. Projet indépendant, pas fait par Google.

[English version](README.md)
