# Notes du codeur

Notes courtes pour qui reprend le code. Le README (à venir) s'adresse aux utilisateurs.

## Lancer

```sh
node bin/gemini-pc.js --demo          # démo : aucune dépendance, ni agy ni compte
node bin/gemini-pc.js --dir ~/projet  # vrai usage (Antigravity CLI installé et connecté)
npm test                              # tests de bout en bout (faux agent, sans réseau)
```

Aucune dépendance npm. Node >= 18. `npx github:<compte>/gemini-pc` et `npm i -g`
fonctionnent grâce au champ `bin` de `package.json`.

## Options

| Option | Rôle |
|---|---|
| `--dir <dossier>` | dossier de travail de l'agent (défaut : dossier courant) |
| `--port <n>` | port sur 127.0.0.1 (défaut 8077 ; s'il est pris, les 20 suivants sont essayés) |
| `--lang fr\|en` | force la langue de la page (sinon `?lang=` puis langue du navigateur) |
| `--no-open` | n'ouvre pas le navigateur |
| `--agy <chemin>` | binaire Antigravity CLI ; un fichier `.js` est lancé avec le Node courant (tests) |
| `--demo` | agent de démonstration (`src/demo-agent.js`), conversation inventée FR/EN |
| `--log [fichier]` | journal de débogage sur disque (désactivé par défaut ; défaut `gemini-pc.log`) |

Variable `AGY_PATH` : équivalent de `--agy`.

## Architecture

```
bin/gemini-pc.js     options, console, ouverture du navigateur, arrêt propre
src/server.js        HTTP 127.0.0.1 : page, flux SSE /events, actions POST, historique borné
src/agent.js         client ACP : lancement de agy, JSON-RPC ligne par ligne, état, relances
src/find-agy.js      recherche d'agy : --agy, AGY_PATH, PATH, emplacements par défaut par OS
src/demo-agent.js    faux agent ACP scénarisé pour --demo (ne touche aucun fichier)
public/              index.html (config injectée), app.js (page), app.css
test/                fake-agent.js + run.js (npm test)
start-*.cmd/.command/.sh   lanceurs double-clic (dossier de travail = Documents de l’utilisateur, modifiable via WORK_DIR)
```

Flux : la page reçoit tout par `GET /events?token=…` (SSE : `state`, `clear`, `user`, `text`,
`thought`, `plan`, `tool`, `tool_update`, `permission`, `permission_done`, `error`, `end`,
`truncated`) et agit par `POST /send`, `/answer`, `/stop`, `/new`, `/login`, `/retry`.

Phases (`state.phase`) : `starting`, `not_found`, `login`, `logging_in`, `ready`, `error`,
`restarting`. `state.busy` = réponse en cours. `state.error = { kind, message, retryIn }`.

## Points ACP

- `initialize` envoie `clientInfo` ; les méthodes de connexion viennent de `authMethods`
  (les types `terminal` et `env_var` sont ignorés).
- Seule l'erreur `-32000` signifie « connexion requise ».
- `/stop` : `session/cancel` + réponse `cancelled` à toutes les `session/request_permission` en attente.
- `optionId` vérifié parmi les options proposées ; demandes vidées quand l'agent s'arrête.
- Variables retirées de l'environnement de l'agent : `GEMINI_API_KEY`, `GOOGLE_API_KEY`,
  `GOOGLE_GENAI_*`, `GOOGLE_CLOUD_*`, `GOOGLE_APPLICATION_CREDENTIALS`, `ANTIGRAVITY_API_KEY`.
- Le client ne propose ni `fs` ni `terminal` : l'agent lit et écrit lui-même.
- Relances : 1, 2, 5, 10, 20 s puis phase `error` (bouton Réessayer).
- En démo seulement, `session/prompt` porte `_meta["gemini-pc/lang"]` pour suivre la langue de la page.

## Sécurité

Écoute sur 127.0.0.1 uniquement ; en-tête `Host` vérifié sur toutes les requêtes (DNS rebinding) ;
jeton aléatoire par lancement (en-tête `X-Gemini-PC-Token` sur les POST, `?token=` sur `/events`) ;
`Content-Type: application/json` exigé ; corps limité à 64 Kio ; CSP stricte (aucun script inline,
d'où `app.js` séparé) ; historique en mémoire borné ; aucun journal disque sans `--log`.

## Non fait / pistes

- Pas de sortie de terminal (`terminal` non proposé) ni d'images dans les messages.
- Pas de choix de modèle ni de mode (`session/set_mode`).
- Testé sous Linux (tests + Chrome sans interface) ; Windows et macOS à vérifier sur machine réelle,
  ainsi que les emplacements d'installation d'agy et le nom exact des méthodes de connexion.
