'use strict';
// ACP client: starts `agy acp` (or the demo agent), speaks JSON-RPC line by line on stdin/stdout,
// and turns the agent's messages into simple events for the web page.
// Spec: https://agentclientprotocol.com
const { EventEmitter } = require('events');
const { spawn } = require('child_process');
const path = require('path');
const { findAgy, agentCommand } = require('./find-agy');

const AUTH_REQUIRED = -32000;               // ACP "authentication required"
const RESTART_DELAYS = [1000, 2000, 5000, 10000, 20000];
const INIT_TIMEOUT = 60000;
const MAX_TEXT = 20000;                     // characters kept per text block of a tool call
const MAX_DIFF = 100000;                    // characters kept per side of a diff
const DEMO_AGENT = path.join(__dirname, 'demo-agent.js');

// Never hand an API key to the agent: it must always use the Google account (subscription).
// GOOGLE_CLOUD_PROJECT is kept: it is not a key, and some Workspace / Code Assist accounts need it.
const KEY_VARS = /^(GEMINI_API_KEY|GOOGLE_API_KEY|GOOGLE_GENAI_.*|GOOGLE_CLOUD_(?!PROJECT$).*|GOOGLE_APPLICATION_CREDENTIALS|ANTIGRAVITY_API_KEY)$/i;
function cleanEnv(source = process.env) {
  const env = {};
  for (const [k, v] of Object.entries(source)) if (!KEY_VARS.test(k)) env[k] = v;
  return env;
}

function cut(s, max) {
  if (typeof s !== 'string') return { text: s == null ? null : String(s), truncated: false };
  return s.length > max ? { text: s.slice(0, max), truncated: true } : { text: s, truncated: false };
}

// Keeps only what the page can display, with sizes bounded.
function cleanContent(list) {
  if (!Array.isArray(list)) return undefined;
  const out = [];
  for (const c of list) {
    if (!c || typeof c !== 'object') continue;
    if (c.type === 'diff') {
      const o = cut(c.oldText, MAX_DIFF), n = cut(c.newText, MAX_DIFF);
      out.push({ type: 'diff', path: String(c.path || ''), oldText: o.text, newText: n.text, truncated: o.truncated || n.truncated });
    } else if (c.type === 'content' && c.content && c.content.type === 'text') {
      const t = cut(c.content.text, MAX_TEXT);
      out.push({ type: 'text', text: t.text, truncated: t.truncated });
    } else if (c.type === 'terminal') {
      out.push({ type: 'terminal' });
    }
  }
  return out;
}

class RpcError extends Error {
  constructor(error) {
    super((error && error.message) || 'Error');
    this.code = error && error.code;
    this.data = error && error.data;
  }
}

class AgentHost extends EventEmitter {
  /**
   * @param {object} o
   * @param {string} o.dir      working folder of the agent
   * @param {string} [o.agy]    explicit path to agy (--agy)
   * @param {boolean} [o.demo]  use the built-in demo agent instead of agy
   * @param {string} [o.lang]   language of the demo conversation
   * @param {string} o.version
   * @param {function} [o.log]
   */
  constructor(o) {
    super();
    this.o = o;
    this.log = o.log || (() => {});
    this.child = null;
    this.buffer = '';
    this.stderrTail = '';
    this.nextId = 1;
    this.pending = new Map();      // our request id -> {resolve, reject, timer}
    this.permissions = new Map();  // agent request id -> {options}
    this.sessionId = null;
    this.authMethods = [];
    this.restarts = 0;
    this.timer = null;
    this.closing = false;
    this.state = { phase: 'starting', busy: false, error: null };
  }

  setState(patch) {
    Object.assign(this.state, patch);
    this.emit('state', { ...this.state });
  }
  event(ev) { this.emit('event', ev); }

  // ---------- process ----------
  start() {
    clearTimeout(this.timer);
    this.dropProcess();
    let cmd;
    if (this.o.demo) {
      cmd = { command: process.execPath, args: [DEMO_AGENT, 'acp', '--lang', this.o.lang || 'en'] };
    } else {
      const agy = findAgy(this.o.agy);
      if (!agy) {
        this.log('agy not found');
        this.setState({ phase: 'not_found', busy: false, error: { kind: 'not_found', message: this.o.agy || process.env.AGY_PATH || '' } });
        return;
      }
      this.log('agent: ' + agy);
      cmd = agentCommand(agy);
    }
    this.setState({ phase: this.restarts ? 'restarting' : 'starting', busy: false });
    this.spawnAgent(cmd);
    this.handshake();
  }

  retry() {
    if (!['error', 'not_found', 'restarting', 'login'].includes(this.state.phase)) return { ok: false, error: 'not_ready' };
    this.restarts = 0;
    this.setState({ error: null });
    this.start();
    return { ok: true };
  }

  spawnAgent(cmd) {
    let child;
    this.stderrTail = '';
    try {
      child = spawn(cmd.command, cmd.args, {
        cwd: this.o.dir,
        env: cleanEnv(),
        windowsHide: true,
        windowsVerbatimArguments: !!cmd.verbatim,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (e) {
      this.log('spawn: ' + e.message);
      return this.agentGone(null, e);
    }
    this.child = child;
    this.buffer = '';
    let ended = false;
    const end = (code, err) => {
      if (ended) return;
      ended = true;
      if (child !== this.child) return;   // an old process we replaced on purpose
      this.child = null;
      this.agentGone(code, err);
    };
    child.on('error', err => { this.log('agent error: ' + err.message); end(null, err); });
    child.on('exit', (code, signal) => { this.log('agent exit: ' + (code ?? signal)); end(code ?? signal, null); });
    child.stdin.on('error', e => this.log('stdin: ' + e.message));
    // Decode as a stream: a multi-byte character split between two chunks stays intact.
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      if (child !== this.child) return;
      this.buffer += chunk;
      let i;
      while ((i = this.buffer.indexOf('\n')) >= 0) {
        const line = this.buffer.slice(0, i).trim();
        this.buffer = this.buffer.slice(i + 1);
        if (!line) continue;
        let m;
        try { m = JSON.parse(line); } catch { this.log('not JSON: ' + line.slice(0, 200)); continue; }
        try { this.receive(m); } catch (e) { this.log('receive: ' + e.stack); }
      }
      if (this.buffer.length > 50e6) { this.log('line too long, dropped'); this.buffer = ''; }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', d => {
      this.stderrTail = (this.stderrTail + d).slice(-2000);
      this.log('stderr: ' + d.slice(0, 1000).trimEnd());
    });
  }

  // Forget the current process without treating its end as a crash.
  dropProcess() {
    const child = this.child;
    this.child = null;
    this.failPending(new Error('agent restarted'));
    this.clearPermissions(false);
    this.sessionId = null;
    if (child) kill(child);
  }

  failPending(err) {
    for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(err); }
    this.pending.clear();
  }

  agentGone(code, err) {
    this.failPending(new Error('agent stopped'));
    this.clearPermissions(false);
    const wasBusy = this.state.busy;
    this.sessionId = null;
    if (this.closing) return;
    const detail = (err ? err.message : 'code ' + code) + (this.stderrTail ? '\n' + this.stderrTail.trim().split('\n').slice(-3).join('\n') : '');
    if (wasBusy) this.event({ type: 'error', kind: 'agent_exit', message: detail });
    if (err && err.code === 'ENOENT') {
      return this.setState({ phase: 'not_found', busy: false, error: { kind: 'not_found', message: '' } });
    }
    if (this.restarts >= RESTART_DELAYS.length) {
      return this.setState({ phase: 'error', busy: false, error: { kind: 'too_many_restarts', message: detail } });
    }
    const delay = RESTART_DELAYS[this.restarts++];
    this.setState({ phase: 'restarting', busy: false, error: { kind: 'agent_exit', message: detail, retryIn: Math.round(delay / 1000) } });
    this.timer = setTimeout(() => this.start(), delay);
  }

  // ---------- JSON-RPC ----------
  write(obj) {
    const child = this.child;
    if (!child || !child.stdin.writable) return false;
    try { child.stdin.write(JSON.stringify(obj) + '\n'); return true; }
    catch (e) { this.log('write: ' + e.message); return false; }
  }

  call(method, params, timeout) {
    if (!this.child) return Promise.reject(new Error('agent not running'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = timeout ? setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(method + ': no answer after ' + timeout / 1000 + ' s'));
      }, timeout) : null;
      this.pending.set(id, { resolve, reject, timer });
      if (!this.write({ jsonrpc: '2.0', id, method, params })) {
        clearTimeout(timer); this.pending.delete(id); reject(new Error('agent not running'));
      }
    });
  }

  receive(m) {
    if (!m || typeof m !== 'object') return;
    if (m.method === undefined && m.id !== undefined) {           // answer to one of our calls
      const p = this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id);
      clearTimeout(p.timer);
      return m.error ? p.reject(new RpcError(m.error)) : p.resolve(m.result);
    }
    if (m.method === 'session/update') {
      if (m.params && (!m.params.sessionId || m.params.sessionId === this.sessionId)) this.update(m.params.update || {});
      return;
    }
    if (m.method === 'session/request_permission' && m.id !== undefined) {
      const p = m.params || {};
      const options = (Array.isArray(p.options) ? p.options : [])
        .filter(o => o && o.optionId)
        .map(o => ({ optionId: String(o.optionId), name: String(o.name || o.optionId), kind: String(o.kind || '') }));
      this.permissions.set(m.id, { options });
      const tc = p.toolCall || {};
      return this.event({
        type: 'permission', id: m.id, options,
        tool: { id: tc.toolCallId, title: tc.title, kind: tc.kind, content: cleanContent(tc.content), locations: locations(tc.locations) },
      });
    }
    if (m.id !== undefined && m.method) {
      // File system / terminal requests: not offered by this client, the agent does it itself.
      this.write({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Method not supported: ' + m.method } });
    }
  }

  update(u) {
    const text = u.content && u.content.type === 'text' ? u.content.text : null;
    switch (u.sessionUpdate) {
      case 'agent_message_chunk': if (text) this.event({ type: 'text', text }); break;
      case 'agent_thought_chunk': if (text) this.event({ type: 'thought', text }); break;
      case 'tool_call':
        this.event({ type: 'tool', id: u.toolCallId, title: u.title, kind: u.kind, status: u.status || 'pending', content: cleanContent(u.content), locations: locations(u.locations) });
        break;
      case 'tool_call_update':
        this.event({ type: 'tool_update', id: u.toolCallId, title: u.title, kind: u.kind, status: u.status, content: cleanContent(u.content), locations: locations(u.locations) });
        break;
      case 'plan':
        this.event({
          type: 'plan',
          entries: (Array.isArray(u.entries) ? u.entries : []).map(e => ({ content: String(e.content || ''), status: e.status || 'pending', priority: e.priority })),
        });
        break;
    }
  }

  // ---------- conversation ----------
  async handshake() {
    try {
      const init = await this.call('initialize', {
        protocolVersion: 1,
        clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false },
        clientInfo: { name: 'gemini-pc', title: 'Gemini PC', version: this.o.version },
      }, INIT_TIMEOUT);
      // Use the sign-in methods announced by the agent; "terminal" ones need a terminal we do not have.
      this.authMethods = (init && Array.isArray(init.authMethods) ? init.authMethods : [])
        .filter(a => a && a.id && a.type !== 'terminal' && a.type !== 'env_var');
      await this.openSession();
    } catch (e) {
      if (!this.child) return;   // the process ended: agentGone() handles it
      this.log('initialize: ' + e.message);
      this.setState({ phase: 'error', busy: false, error: { kind: 'init', message: e.message } });
    }
  }

  async openSession() {
    try {
      const r = await this.call('session/new', { cwd: this.o.dir, mcpServers: [] });
      this.sessionId = r && r.sessionId;
      if (!this.sessionId) throw new Error('session/new: no sessionId');
      this.restarts = 0;
      this.event({ type: 'clear' });
      this.setState({ phase: 'ready', busy: false, error: null });
    } catch (e) {
      if (!this.child) return;
      if (e.code === AUTH_REQUIRED) {
        this.setState({ phase: 'login', busy: false, error: null });
      } else {
        this.log('session/new: ' + e.message);
        this.setState({ phase: 'error', busy: false, error: { kind: 'session', message: e.message, code: e.code } });
      }
    }
  }

  login() {
    if (this.state.phase !== 'login') return { ok: false, error: 'not_ready' };
    const method = this.authMethods.find(a => /google|oauth|login/i.test(a.id)) || this.authMethods[0];
    if (!method) {
      this.setState({ error: { kind: 'no_auth_method', message: '' } });
      return { ok: false, error: 'no_auth_method' };
    }
    this.setState({ phase: 'logging_in', error: null });
    this.call('authenticate', { methodId: method.id })
      .then(() => this.openSession())
      .catch(e => {
        if (!this.child) return;
        this.log('authenticate: ' + e.message);
        this.setState({ phase: 'login', error: { kind: 'auth', message: e.message } });
      });
    return { ok: true };
  }

  // demoLang: only used by the demo agent, so its sample conversation follows the page language.
  send(text, demoLang) {
    if (this.state.phase !== 'ready' || !this.sessionId) return { ok: false, error: 'not_ready' };
    if (this.state.busy) return { ok: false, error: 'busy' };
    const session = this.sessionId;
    this.event({ type: 'user', text });
    this.setState({ busy: true });
    const params = { sessionId: session, prompt: [{ type: 'text', text }] };
    if (this.o.demo && demoLang) params._meta = { 'gemini-pc/lang': demoLang };
    this.call('session/prompt', params)
      .then(r => this.event({ type: 'end', reason: (r && r.stopReason) || 'end_turn' }))
      .catch(e => {
        if (!this.child || session !== this.sessionId) return;
        this.log('prompt: ' + e.message);
        this.event({ type: 'error', kind: e.code === AUTH_REQUIRED ? 'auth' : 'prompt', code: e.code, message: e.message, data: safeData(e.data) });
        if (e.code === AUTH_REQUIRED) { this.sessionId = null; this.setState({ phase: 'login' }); }
      })
      .finally(() => { if (session === this.sessionId || !this.sessionId) this.setState({ busy: false }); });
    return { ok: true };
  }

  respond(id, optionId) {
    const req = this.permissions.get(id);
    if (!req) return { ok: false, error: 'unknown_request' };
    const option = req.options.find(o => o.optionId === optionId);
    if (!option) return { ok: false, error: 'invalid_option' };
    this.permissions.delete(id);
    this.write({ jsonrpc: '2.0', id, result: { outcome: { outcome: 'selected', optionId } } });
    this.event({ type: 'permission_done', id, optionId, name: option.name, kind: option.kind });
    return { ok: true };
  }

  // Answers "cancelled" to every pending permission request (if the agent is still there).
  clearPermissions(reply) {
    for (const id of this.permissions.keys()) {
      if (reply) this.write({ jsonrpc: '2.0', id, result: { outcome: { outcome: 'cancelled' } } });
      this.event({ type: 'permission_done', id, optionId: null });
    }
    this.permissions.clear();
  }

  stop() {
    if (!this.sessionId) return { ok: false, error: 'not_ready' };
    this.write({ jsonrpc: '2.0', method: 'session/cancel', params: { sessionId: this.sessionId } });
    this.clearPermissions(true);
    return { ok: true };
  }

  newSession() {
    if (this.state.phase !== 'ready') return { ok: false, error: 'not_ready' };
    if (this.state.busy) return { ok: false, error: 'busy' };
    this.openSession();
    return { ok: true };
  }

  shutdown() {
    this.closing = true;
    clearTimeout(this.timer);
    this.dropProcess();
  }
}

function locations(list) {
  return Array.isArray(list) ? list.filter(l => l && l.path).map(l => String(l.path)).slice(0, 20) : undefined;
}

function safeData(d) {
  if (d == null) return undefined;
  try { const s = JSON.stringify(d); return s.length > 2000 ? s.slice(0, 2000) : s; } catch { return undefined; }
}

function kill(child) {
  try { child.stdin.end(); } catch { /* ignore */ }
  if (process.platform === 'win32' && child.pid) {
    // Also stop the children (agy started through cmd.exe, helpers…).
    try { spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {}); return; }
    catch { /* fall through */ }
  }
  try { child.kill(); } catch { /* ignore */ }
}

module.exports = { AgentHost, cleanEnv, KEY_VARS };
