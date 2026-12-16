'use strict';
// Fake ACP agent used by the tests, in place of `agy acp`.
// - initialize: announces a "terminal" sign-in method (to be ignored) and a "google-login" one
// - session/new: answers -32000 (sign-in required) until authenticate is called, if FAKE_REQUIRE_AUTH=1
// - session/prompt: thought, plan, text with accents split in the middle of a character,
//   tool_call, request_permission, then the end of the turn
const SESSION = 'fake-session';
let authenticated = process.env.FAKE_REQUIRE_AUTH !== '1';
let clientName = '?';
let nextId = 1;
const waiting = new Map();

const raw = s => process.stdout.write(s);
const send = o => raw(JSON.stringify(o) + '\n');
const update = u => send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: SESSION, update: u } });
const wait = ms => new Promise(r => setTimeout(r, ms));

function ask(toolCall) {
  const id = 1000 + nextId++;
  send({
    jsonrpc: '2.0', id, method: 'session/request_permission',
    params: {
      sessionId: SESSION, toolCall,
      options: [
        { optionId: 'ok-once', name: 'Allow', kind: 'allow_once' },
        { optionId: 'no', name: 'Reject', kind: 'reject_once' },
      ],
    },
  });
  return new Promise(r => waiting.set(id, r));
}

// Writes one line in two pieces, cut inside the bytes of a multi-byte character.
async function splitWrite(obj, char) {
  const buf = Buffer.from(JSON.stringify(obj) + '\n', 'utf8');
  const at = buf.indexOf(Buffer.from(char, 'utf8')) + 1;
  process.stdout.write(buf.subarray(0, at));
  await wait(40);
  process.stdout.write(buf.subarray(at));
}

async function prompt(id, text) {
  update({ sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text: 'Je réfléchis…' } });
  update({ sessionUpdate: 'plan', entries: [{ content: 'Étape un', priority: 'high', status: 'in_progress' }, { content: 'Étape deux', priority: 'low', status: 'pending' }] });
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.ANTIGRAVITY_API_KEY ? 'presente' : 'absente';
  await splitWrite({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: SESSION, update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: `Café déjà prêt ✓ [cle:${key}] [client:${clientName}] [projet:${process.env.GOOGLE_CLOUD_PROJECT || '-'}] [lieu:${process.env.GOOGLE_CLOUD_LOCATION ? 'present' : 'absent'}] ` } } } }, 'é');
  update({ sessionUpdate: 'tool_call', toolCallId: 'tc1', title: 'Écrire notes.txt', kind: 'edit', status: 'pending' });
  const outcome = await ask({
    toolCallId: 'tc1', title: 'Écrire notes.txt', kind: 'edit', status: 'pending',
    content: [{ type: 'diff', path: 'notes.txt', oldText: 'a\nb\n', newText: 'a\nB\n' }],
  });
  if (outcome.outcome === 'cancelled') {
    update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: '[permission annulée]' } });
    update({ sessionUpdate: 'tool_call_update', toolCallId: 'tc1', status: 'failed' });
    return send({ jsonrpc: '2.0', id, result: { stopReason: 'cancelled' } });
  }
  update({
    sessionUpdate: 'tool_call_update', toolCallId: 'tc1', status: 'completed',
    content: [{ type: 'diff', path: 'notes.txt', oldText: 'a\nb\n', newText: 'a\nB\n' }, { type: 'content', content: { type: 'text', text: 'écrit' } }],
  });
  update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: `Terminé (${outcome.optionId}).` } });
  send({ jsonrpc: '2.0', id, result: { stopReason: 'end_turn' } });
}

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buffer += chunk;
  let i;
  while ((i = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, i);
    buffer = buffer.slice(i + 1);
    if (!line.trim()) continue;
    const m = JSON.parse(line);
    if (m.method === undefined) {
      const r = waiting.get(m.id);
      if (r) { waiting.delete(m.id); r(m.result.outcome); }
      continue;
    }
    switch (m.method) {
      case 'initialize':
        clientName = (m.params.clientInfo && m.params.clientInfo.name) || 'none';
        send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: 1, agentCapabilities: {}, authMethods: [{ id: 'terminal-login', name: 'Terminal', type: 'terminal' }, { id: 'google-login', name: 'Google' }] } });
        break;
      case 'authenticate':
        if (m.params.methodId !== 'google-login') send({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'bad method ' + m.params.methodId } });
        else { authenticated = true; send({ jsonrpc: '2.0', id: m.id, result: {} }); }
        break;
      case 'session/new':
        if (!authenticated) send({ jsonrpc: '2.0', id: m.id, error: { code: -32000, message: 'Authentication required' } });
        else send({ jsonrpc: '2.0', id: m.id, result: { sessionId: SESSION } });
        break;
      case 'session/prompt':
        prompt(m.id, m.params.prompt[0].text);
        break;
      case 'session/cancel':
        break;
      default:
        if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'not found' } });
    }
  }
});
process.stdin.on('end', () => process.exit(0));
