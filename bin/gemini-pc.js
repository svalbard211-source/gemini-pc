#!/usr/bin/env node
'use strict';
// Gemini PC: chat with Gemini about the files of a folder, through Antigravity CLI and your Google account.
// Not a Google product.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { startServer } = require('../src/server');
const { version } = require('../package.json');

const TEXT = {
  en: {
    help: `Gemini PC ${version} - chat with Gemini about the files of a folder (not a Google product)

Usage: gemini-pc [options]

  --dir <folder>   working folder of the agent (default: current folder)
  --port <n>       port on 127.0.0.1 (default: 8077, the next free one if taken)
  --lang <fr|en>   language of the page (default: browser language)
  --no-open        do not open the browser
  --agy <path>     path to the Antigravity CLI binary (or AGY_PATH variable)
  --demo           replay a sample conversation, without Antigravity CLI or account
  --log [file]     write a debug log (off by default; file: gemini-pc.log)
  --version        print the version
  --help           print this help`,
    badDir: d => `Folder not found: ${d}`,
    badOpt: o => `Unknown or incomplete option: ${o} (see --help)`,
    ready: (url, dir, demo) => `\nGemini PC ${version}${demo ? ' (demo)' : ''}\n  Page:    ${url}\n  Folder:  ${dir}\n  Stop:    press Ctrl+C or close this window\n`,
    portFail: e => `Could not start the server: ${e}`,
    badPort: v => `Invalid port: ${v}. Choose a number between 1 and 65535 (see --help).`,
    noFreePort: (a, b) => `No free port between ${a} and ${b}. Close the other program or choose another port with --port.`,
    notFound: cmd => `\nAntigravity CLI (the agy command) was not found. Gemini PC needs it.\n  Install it with:  ${cmd}\n  Then run "agy" once to sign in with your Google account, and click Retry on the page.\n  Installed somewhere else? Use --agy <path> or the AGY_PATH variable.\n`,
  },
  fr: {
    help: `Gemini PC ${version} - discuter avec Gemini des fichiers d'un dossier (pas un produit Google)

Utilisation : gemini-pc [options]

  --dir <dossier>  dossier de travail de l'agent (défaut : dossier courant)
  --port <n>       port sur 127.0.0.1 (défaut : 8077, le suivant s'il est pris)
  --lang <fr|en>   langue de la page (défaut : langue du navigateur)
  --no-open        ne pas ouvrir le navigateur
  --agy <chemin>   chemin du binaire Antigravity CLI (ou variable AGY_PATH)
  --demo           rejoue une conversation d'exemple, sans Antigravity CLI ni compte
  --log [fichier]  écrit un journal de débogage (désactivé par défaut ; fichier : gemini-pc.log)
  --version        affiche la version
  --help           affiche cette aide`,
    badDir: d => `Dossier introuvable : ${d}`,
    badOpt: o => `Option inconnue ou incomplète : ${o} (voir --help)`,
    ready: (url, dir, demo) => `\nGemini PC ${version}${demo ? ' (démo)' : ''}\n  Page :    ${url}\n  Dossier : ${dir}\n  Arrêt :   Ctrl+C ou fermer cette fenêtre\n`,
    portFail: e => `Impossible de démarrer le serveur : ${e}`,
    badPort: v => `Port invalide : ${v}. Choisissez un nombre entre 1 et 65535 (voir --help).`,
    noFreePort: (a, b) => `Aucun port libre entre ${a} et ${b}. Fermez l'autre programme ou choisissez un autre port avec --port.`,
    notFound: cmd => `\nAntigravity CLI (commande agy) est introuvable. Gemini PC en a besoin.\n  Installez-le avec :  ${cmd}\n  Lancez ensuite "agy" une fois pour vous connecter avec votre compte Google, puis cliquez sur Réessayer dans la page.\n  Installé ailleurs ? Utilisez --agy <chemin> ou la variable AGY_PATH.\n`,
  },
};

function parseArgs(argv) {
  const o = { dir: process.cwd(), port: 8077, open: true, lang: null, agy: null, demo: false, log: null };
  const takesValue = new Set(['--dir', '--port', '--lang', '--agy', '--log']);
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i], v;
    const eq = a.indexOf('=');
    if (a.startsWith('--') && eq > 0) { v = a.slice(eq + 1); a = a.slice(0, eq); }
    if (takesValue.has(a) && v === undefined) {
      if (a === '--log' && (argv[i + 1] === undefined || argv[i + 1].startsWith('--'))) v = 'gemini-pc.log';
      else v = argv[++i];
      if (v === undefined) return { error: a };
    }
    switch (a) {
      case '--dir': o.dir = v; break;
      case '--port': o.port = Number(v); if (!/^\d+$/.test(String(v)) || o.port < 1 || o.port > 65535) return { error: a, badPort: v }; break;
      case '--lang': o.lang = String(v).toLowerCase().slice(0, 2); if (!['fr', 'en'].includes(o.lang)) return { error: a }; break;
      case '--agy': o.agy = v; break;
      case '--log': o.log = v; break;
      case '--no-open': o.open = false; break;
      case '--demo': o.demo = true; break;
      case '--help': case '-h': o.help = true; break;
      case '--version': case '-v': o.version = true; break;
      default: return { error: argv[i] };
    }
  }
  return o;
}

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
    : process.platform === 'darwin' ? ['open', [url]]
    : ['xdg-open', [url]];
  try {
    const p = spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore', windowsHide: true });
    p.on('error', () => {});
    p.unref();
  } catch { /* the address is printed in the console anyway */ }
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const envLang = /^fr/i.test(process.env.LC_ALL || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale || '') ? 'fr' : 'en';
  const t = TEXT[o.lang || envLang];
  if (o.error) { console.error(o.badPort !== undefined ? t.badPort(o.badPort) : t.badOpt(o.error)); process.exit(2); }
  if (o.help) { console.log(t.help); return; }
  if (o.version) { console.log(version); return; }

  const dir = path.resolve(o.dir);
  try { if (!fs.statSync(dir).isDirectory()) throw new Error(); }
  catch { console.error(t.badDir(dir)); process.exit(2); }

  // No log on disk unless asked: conversations can contain private data.
  const logFile = o.log ? path.resolve(o.log) : null;
  const log = logFile
    ? line => { try { fs.appendFileSync(logFile, new Date().toISOString() + ' ' + line + '\n'); } catch { /* ignore */ } }
    : () => {};

  let app;
  try {
    app = await startServer({ dir, port: o.port, lang: o.lang, consoleLang: o.lang || envLang, agy: o.agy, demo: o.demo, version, log });
  } catch (e) {
    console.error(e.code === 'NO_FREE_PORT' ? t.noFreePort(e.first, e.last) : t.portFail(e.message));
    process.exit(1);
  }
  console.log(t.ready(app.url, dir, o.demo));

  // Also say it in the console when agy is missing: the page may not be open (--no-open, no browser).
  let shown = false;
  const onState = s => {
    if (s.phase !== 'not_found') { shown = false; return; }
    if (shown) return;
    shown = true;
    console.error(t.notFound(process.platform === 'win32'
      ? 'irm https://antigravity.google/cli/install.ps1 | iex   (PowerShell)'
      : 'curl -fsSL https://antigravity.google/cli/install.sh | bash'));
  };
  onState(app.host.state);
  app.host.on('state', onState);
  log('listening on ' + app.url);
  if (o.open) openBrowser(app.url);

  let closing = false;
  const quit = () => {
    if (closing) return;
    closing = true;
    app.close();
    setTimeout(() => process.exit(0), 300).unref();
  };
  process.on('SIGINT', quit);
  process.on('SIGTERM', quit);
  process.on('SIGHUP', quit);
}

main();
