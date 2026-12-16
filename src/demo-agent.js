'use strict';
// Demo agent for `gemini-pc --demo`: speaks ACP like `agy acp` but replays a short, made-up
// conversation. It never reads nor changes any file. Useful for screenshots and to try the page
// without Antigravity CLI or a Google account.
const startLang = process.argv.includes('--lang') && process.argv[process.argv.indexOf('--lang') + 1] === 'fr' ? 'fr' : 'en';

const TEXTS = {
  fr: {
    thought: "L'utilisateur veut ranger ses photos de vacances par année. Je liste d'abord le dossier, puis je lis la date de chaque photo avant de proposer un classement.",
    plan: ['Lister les photos du dossier Vacances', 'Lire la date de prise de vue de chaque photo', 'Créer un dossier par année et y déplacer les photos', "Mettre à jour l'index de l'album"],
    intro: "Bien sûr. Je commence par regarder ce que contient le dossier **Vacances**.\n\n",
    list: 'Lister Vacances/',
    listed: '8 fichiers : 6 photos (.jpg), 1 vidéo (.mp4), album.md',
    found: "J'ai trouvé **6 photos** prises en *2023* et *2024*, une vidéo et un index `album.md`. Voici ce que je propose :\n\n",
    move: 'Créer 2023/ et 2024/, déplacer 6 photos et mettre à jour album.md',
    moves: 'plage.jpg        -> 2023/plage.jpg\ncoucher-soleil.jpg -> 2023/coucher-soleil.jpg\nmarche.jpg       -> 2023/marche.jpg\nmontagne.jpg     -> 2024/montagne.jpg\nlac.jpg          -> 2024/lac.jpg\nrefuge.jpg       -> 2024/refuge.jpg',
    oldAlbum: '# Album de vacances\n\n- plage.jpg\n- coucher-soleil.jpg\n- marche.jpg\n- montagne.jpg\n- lac.jpg\n- refuge.jpg\n- video-bateau.mp4\n',
    newAlbum: '# Album de vacances\n\n## 2023\n- 2023/plage.jpg\n- 2023/coucher-soleil.jpg\n- 2023/marche.jpg\n\n## 2024\n- 2024/montagne.jpg\n- 2024/lac.jpg\n- 2024/refuge.jpg\n\n## Vidéos\n- video-bateau.mp4\n',
    allow: 'Autoriser', always: 'Toujours autoriser', reject: 'Refuser',
    done: "C'est fait. Voici le nouveau classement :\n\n| Année | Photos | Exemple |\n|---|---:|---|\n| 2023 | 3 | `plage.jpg` |\n| 2024 | 3 | `montagne.jpg` |\n\nLa vidéo est restée à sa place. Pour annuler, il suffit de redéplacer les fichiers :\n\n```\n2023/*.jpg  ->  Vacances/\n2024/*.jpg  ->  Vacances/\n```\n\n> Astuce : je peux aussi renommer les photos par date, par exemple `2024-07-14_lac.jpg`.",
    refused: "D'accord, je ne modifie rien. Le dossier **Vacances** reste tel quel.",
    stopped: 'Arrêté.',
    again: "Ceci est une **démonstration** : les réponses sont enregistrées à l'avance et aucun fichier n'est touché.\n\nPour discuter vraiment avec Gemini, relancez Gemini PC sans l'option `--demo`.",
  },
  en: {
    thought: 'The user wants to sort their holiday photos by year. I will list the folder first, then read the date of each photo before proposing a layout.',
    plan: ['List the photos in the Holidays folder', 'Read the date each photo was taken', 'Create one folder per year and move the photos', 'Update the album index'],
    intro: "Sure. Let me first look at what is in the **Holidays** folder.\n\n",
    list: 'List Holidays/',
    listed: '8 files: 6 photos (.jpg), 1 video (.mp4), album.md',
    found: 'I found **6 photos** taken in *2023* and *2024*, a video and an `album.md` index. Here is what I suggest:\n\n',
    move: 'Create 2023/ and 2024/, move 6 photos and update album.md',
    moves: 'beach.jpg     -> 2023/beach.jpg\nsunset.jpg    -> 2023/sunset.jpg\nmarket.jpg    -> 2023/market.jpg\nmountain.jpg  -> 2024/mountain.jpg\nlake.jpg      -> 2024/lake.jpg\ncabin.jpg     -> 2024/cabin.jpg',
    oldAlbum: '# Holiday album\n\n- beach.jpg\n- sunset.jpg\n- market.jpg\n- mountain.jpg\n- lake.jpg\n- cabin.jpg\n- boat-trip.mp4\n',
    newAlbum: '# Holiday album\n\n## 2023\n- 2023/beach.jpg\n- 2023/sunset.jpg\n- 2023/market.jpg\n\n## 2024\n- 2024/mountain.jpg\n- 2024/lake.jpg\n- 2024/cabin.jpg\n\n## Videos\n- boat-trip.mp4\n',
    allow: 'Allow', always: 'Always allow', reject: 'Reject',
    done: "Done. Here is the new layout:\n\n| Year | Photos | Example |\n|---|---:|---|\n| 2023 | 3 | `beach.jpg` |\n| 2024 | 3 | `mountain.jpg` |\n\nThe video stayed where it was. To undo, just move the files back:\n\n```\n2023/*.jpg  ->  Holidays/\n2024/*.jpg  ->  Holidays/\n```\n\n> Tip: I can also rename the photos by date, for example `2024-07-14_lake.jpg`.",
    refused: 'All right, I will not change anything. The **Holidays** folder stays as it is.',
    stopped: 'Stopped.',
    again: 'This is a **demo**: the answers are pre-recorded and no file is touched.\n\nTo really chat with Gemini, start Gemini PC again without the `--demo` option.',
  },
};
let S = TEXTS[startLang], FOLDER;
function setLang(l) { S = TEXTS[l] || TEXTS[startLang]; FOLDER = S === TEXTS.fr ? 'Vacances' : 'Holidays'; }
setLang(startLang);
const SESSION = 'demo-session';
let turns = 0, cancelled = false, nextId = 1;
const waiting = new Map();

const write = o => process.stdout.write(JSON.stringify(o) + '\n');
const wait = ms => new Promise(r => setTimeout(r, ms));
const update = u => write({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: SESSION, update: u } });
const plan = done => update({ sessionUpdate: 'plan', entries: S.plan.map((content, i) => ({ content, priority: 'medium', status: i < done ? 'completed' : i === done ? 'in_progress' : 'pending' })) });

async function stream(kind, text) {
  for (const piece of text.match(/[\s\S]{1,14}/g) || []) {
    if (cancelled) return;
    update({ sessionUpdate: kind, content: { type: 'text', text: piece } });
    await wait(25);
  }
}

function ask(params) {
  const id = 'perm-' + nextId++;
  write({ jsonrpc: '2.0', id, method: 'session/request_permission', params });
  return new Promise(r => waiting.set(id, r));
}

async function demo() {
  await stream('agent_thought_chunk', S.thought);
  plan(0);
  await stream('agent_message_chunk', S.intro);
  update({ sessionUpdate: 'tool_call', toolCallId: 'list', title: S.list, kind: 'read', status: 'in_progress', locations: [{ path: FOLDER }] });
  await wait(600);
  update({ sessionUpdate: 'tool_call_update', toolCallId: 'list', status: 'completed', content: [{ type: 'content', content: { type: 'text', text: S.listed } }] });
  plan(1); await wait(400); plan(2);
  await stream('agent_message_chunk', S.found);
  if (cancelled) return 'cancelled';
  const content = [
    { type: 'content', content: { type: 'text', text: S.moves } },
    { type: 'diff', path: FOLDER + '/album.md', oldText: S.oldAlbum, newText: S.newAlbum },
  ];
  update({ sessionUpdate: 'tool_call', toolCallId: 'move', title: S.move, kind: 'edit', status: 'pending', content });
  const outcome = await ask({
    sessionId: SESSION,
    toolCall: { toolCallId: 'move', title: S.move, kind: 'edit', status: 'pending', content },
    options: [
      { optionId: 'allow', name: S.allow, kind: 'allow_once' },
      { optionId: 'always', name: S.always, kind: 'allow_always' },
      { optionId: 'reject', name: S.reject, kind: 'reject_once' },
    ],
  });
  if (cancelled || outcome.outcome === 'cancelled') {
    update({ sessionUpdate: 'tool_call_update', toolCallId: 'move', status: 'failed' });
    return 'cancelled';
  }
  if (outcome.optionId === 'reject') {
    update({ sessionUpdate: 'tool_call_update', toolCallId: 'move', status: 'failed' });
    await stream('agent_message_chunk', S.refused);
    return 'end_turn';
  }
  update({ sessionUpdate: 'tool_call_update', toolCallId: 'move', status: 'in_progress' });
  await wait(800);
  update({ sessionUpdate: 'tool_call_update', toolCallId: 'move', status: 'completed' });
  plan(3); await wait(300); plan(4);
  await stream('agent_message_chunk', S.done);
  return cancelled ? 'cancelled' : 'end_turn';
}

async function prompt(id, params) {
  cancelled = false;
  setLang(params && params._meta && params._meta['gemini-pc/lang']);
  let reason;
  if (turns++ === 0) reason = await demo();
  else { await stream('agent_message_chunk', S.again); reason = cancelled ? 'cancelled' : 'end_turn'; }
  write({ jsonrpc: '2.0', id, result: { stopReason: reason } });
}

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buffer += chunk;
  let i;
  while ((i = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, i).trim();
    buffer = buffer.slice(i + 1);
    if (!line) continue;
    let m;
    try { m = JSON.parse(line); } catch { continue; }
    if (m.method === undefined && waiting.has(m.id)) { const r = waiting.get(m.id); waiting.delete(m.id); r((m.result && m.result.outcome) || { outcome: 'cancelled' }); continue; }
    switch (m.method) {
      case 'initialize': write({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: 1, agentCapabilities: {}, authMethods: [] } }); break;
      case 'session/new': turns = 0; write({ jsonrpc: '2.0', id: m.id, result: { sessionId: SESSION } }); break;
      case 'session/prompt': prompt(m.id, m.params); break;
      case 'session/cancel': cancelled = true; break;
      default: if (m.id !== undefined) write({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Method not found' } });
    }
  }
});
process.stdin.on('end', () => process.exit(0));
