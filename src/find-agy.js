'use strict';
// Locates the Antigravity CLI binary (`agy`) and builds the command that starts it in ACP mode.
// Order: --agy option, AGY_PATH variable, PATH, then the default install locations of each OS.
const fs = require('fs');
const os = require('os');
const path = require('path');

const isWindows = process.platform === 'win32';

function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch { return false; }
}

// Same lookup as `where` / `which`, without spawning a process.
function searchPath(name, env = process.env) {
  const dirs = String(env.PATH || env.Path || '').split(path.delimiter).filter(Boolean);
  const exts = isWindows
    ? ['.exe', '.cmd', '.bat', ...String(env.PATHEXT || '').toLowerCase().split(';').filter(Boolean)]
    : [''];
  for (const dir of dirs) {
    for (const ext of [...new Set(exts)]) {
      const p = path.join(dir.replace(/^"|"$/g, ''), name + ext);
      if (isFile(p)) return p;
    }
  }
  return null;
}

function defaultLocations(env = process.env) {
  const home = os.homedir();
  if (isWindows) {
    const local = env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    return [
      path.join(local, 'agy', 'bin', 'agy.exe'),
      path.join(local, 'agy', 'bin', 'agy.cmd'),
      path.join(local, 'Antigravity', 'agy.exe'),
      path.join(local, 'Antigravity', 'bin', 'agy.exe'),
      path.join(local, 'Programs', 'Antigravity', 'agy.exe'),
      path.join(local, 'Programs', 'Antigravity', 'bin', 'agy.exe'),
    ];
  }
  return [
    path.join(home, '.local', 'bin', 'agy'),
    path.join(home, '.antigravity', 'bin', 'agy'),
    '/opt/homebrew/bin/agy',
    '/usr/local/bin/agy',
    '/usr/bin/agy',
  ];
}

/** Returns the absolute path of agy, or null. `explicit` comes from --agy. */
function findAgy(explicit, env = process.env) {
  const wanted = explicit || env.AGY_PATH;
  if (wanted) {
    const p = path.resolve(wanted);
    if (isFile(p)) return p;
    if (isWindows) for (const ext of ['.exe', '.cmd']) if (isFile(p + ext)) return p + ext;
    return null; // an explicit path that does not exist is an error, do not guess
  }
  return searchPath('agy', env) || defaultLocations(env).find(isFile) || null;
}

/** Command + arguments to start `<agy> acp`. A .js file is run with the current Node (tests, demo). */
function agentCommand(agyPath, extraArgs = []) {
  const args = ['acp', ...extraArgs];
  if (/\.(c|m)?js$/i.test(agyPath)) return { command: process.execPath, args: [agyPath, ...args], shell: false };
  if (isWindows && /\.(cmd|bat)$/i.test(agyPath)) {
    // Node refuses to spawn .cmd files directly: go through cmd.exe with careful quoting.
    const line = ['"' + agyPath + '"', ...args].join(' ');
    return { command: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', '"' + line + '"'], verbatim: true };
  }
  return { command: agyPath, args, shell: false };
}

const installHelp = {
  win32: 'irm https://antigravity.google/cli/install.ps1 | iex',
  other: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
};

module.exports = { findAgy, agentCommand, defaultLocations, installHelp };
