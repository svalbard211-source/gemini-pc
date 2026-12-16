'use strict';
// End-to-end tests: start the real server with the fake agent (or the demo, or a missing agent)
// and check it over HTTP. Run with `npm test`. No dependency.
const http = require('http');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { spawn } = require('child_process');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const BIN = path.join(ROOT, 'bin', 'gemini-pc.js');
const FAKE = path.join(__dirname, 'fake-agent.js');
let failed = 0;

function startServer(args, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-pc-test-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [BIN, '--no-open', '--port', String(port), '--dir', dir, '--lang', 'en', ...args], {
    env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stderr.on('data', d => { out += d; });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not start: ' + out)), 10000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', d => {
      out += d;
      const m = out.match(/http:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) { clearTimeout(timer); resolve({ child, port: Number(m[1]), dir }); }
    });
    child.on('exit', code => reject(new Error('server exited ' + code + ': ' + out)));
  });
}

function request(port, { method = 'GET', path: p = '/', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: p, headers: { Host: '127.0.0.1:' + port, ...headers } }, res => {
      const parts = [];
      res.on('data', d => parts.push(d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

async function token(port) {
  const r = await request(port);
  assert.strictEqual(r.status, 200);
  const meta = r.body.match(/name="gemini-pc-config" content="([^"]+)"/)[1];
  return JSON.parse(meta.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')).token;
}

function post(port, tok, p, data, extra = {}) {
  return request(port, {
    method: 'POST', path: p, body: JSON.stringify(data || {}),
    headers: { 'Content-Type': 'application/json', 'X-Gemini-PC-Token': tok, ...extra },
  });
}

// Event stream reader with waitFor(predicate).
function events(port, tok) {
  const list = [];
  const waiters = [];
  const req = http.get({ host: '127.0.0.1', port, path: '/events?token=' + tok, headers: { Host: 'localhost:' + port } }, res => {
    res.setEncoding('utf8');
    let buf = '';
    res.on('data', d => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        const line = block.split('\n').find(l => l.startsWith('data: '));
        if (!line) continue;
        const ev = JSON.parse(line.slice(6));
        list.push(ev);
        for (const w of [...waiters]) if (w.test(ev)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(ev); }
      }
    });
  });
  return {
    list,
    close: () => req.destroy(),
    waitFor(test, what, ms = 8000) {
      const found = list.find(test);
      if (found) return Promise.resolve(found);
      return new Promise((resolve, reject) => {
        const w = { test, resolve };
        waiters.push(w);
        setTimeout(() => { if (waiters.includes(w)) reject(new Error('timeout waiting for ' + what)); }, ms);
      });
    },
    // only events received after this call
    next(test, what, ms) { const n = list.length; return this.waitFor((ev) => list.indexOf(ev) >= n && test(ev), what, ms); },
  };
}

async function test(name, fn) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}

async function main() {
  // ---------- with the fake agent ----------
  const s = await startServer(['--agy', FAKE], { GEMINI_API_KEY: 'must-not-leak', GOOGLE_CLOUD_PROJECT: 'x', FAKE_REQUIRE_AUTH: '1' });
  const { port } = s;
  let tok, ev;
  try {
    await test('Host header checked on every route (DNS rebinding)', async () => {
      for (const p of ['/', '/app.js', '/events', '/send']) {
        const r = await request(port, { path: p, headers: { Host: 'evil.example:' + port } });
        assert.strictEqual(r.status, 403, p);
      }
      assert.strictEqual((await request(port, { headers: { Host: 'localhost:' + port } })).status, 200);
    });

    await test('page has the token, a strict CSP and nothing hard-coded', async () => {
      const r = await request(port);
      assert.match(r.headers['content-security-policy'], /default-src 'none'/);
      assert.match(r.headers['content-security-policy'], /script-src 'self'/);
      assert.doesNotMatch(r.body, /<script>/);
      tok = await token(port);
      assert.match(tok, /^[0-9a-f]{48}$/);
    });

    await test('token required on POST and on the event stream', async () => {
      assert.strictEqual((await post(port, 'wrong', '/send', { text: 'x' })).status, 403);
      assert.strictEqual((await request(port, { method: 'POST', path: '/send', body: '{}', headers: { 'Content-Type': 'application/json' } })).status, 403);
      assert.strictEqual((await request(port, { path: '/events' })).status, 403);
      assert.strictEqual((await request(port, { path: '/events?token=nope' })).status, 403);
    });

    await test('JSON content type, origin and body size enforced', async () => {
      assert.strictEqual((await post(port, tok, '/send', { text: 'x' }, { 'Content-Type': 'text/plain' })).status, 415);
      assert.strictEqual((await post(port, tok, '/send', { text: 'x' }, { Origin: 'http://evil.example' })).status, 403);
      assert.strictEqual((await post(port, tok, '/send', { text: 'x'.repeat(100000) })).status, 413);
    });

    ev = events(port, tok);
    await test('sign-in: -32000 shows the login phase, authenticate uses the announced method', async () => {
      await ev.waitFor(e => e.type === 'state' && e.state.phase === 'login', 'login phase');
      assert.strictEqual((await post(port, tok, '/login')).status, 200);
      await ev.waitFor(e => e.type === 'state' && e.state.phase === 'ready', 'ready phase');
    });

    await test('send: streamed events, intact UTF-8, no API key, clientInfo sent', async () => {
      const r = await post(port, tok, '/send', { text: 'Bonjour, ça va ? 日本語' });
      assert.strictEqual(r.status, 200);
      await ev.waitFor(e => e.type === 'user' && e.text === 'Bonjour, ça va ? 日本語', 'user event (utf-8 body)');
      await ev.waitFor(e => e.type === 'thought', 'thought');
      await ev.waitFor(e => e.type === 'plan' && e.entries.length === 2, 'plan');
      const text = await ev.waitFor(e => e.type === 'text', 'text');
      assert.ok(text.text.includes('Café déjà prêt ✓'), 'accents intact: ' + text.text);
      assert.ok(!text.text.includes('�'), 'no replacement character');
      assert.ok(text.text.includes('[cle:absente]'), 'API key removed from the agent environment');
      assert.ok(text.text.includes('[client:gemini-pc]'), 'clientInfo sent');
      await ev.waitFor(e => e.type === 'tool' && e.title === 'Écrire notes.txt', 'tool');
      await ev.waitFor(e => e.type === 'state' && e.state.busy === true, 'busy state');
    });

    await test('permission: busy refusal, option checked, answer relayed', async () => {
      const p = await ev.waitFor(e => e.type === 'permission', 'permission');
      assert.strictEqual(p.tool.content[0].type, 'diff');
      assert.strictEqual((await post(port, tok, '/send', { text: 'again' })).status, 409);
      assert.strictEqual((await post(port, tok, '/answer', { id: p.id, optionId: 'not-offered' })).status, 400);
      assert.strictEqual((await post(port, tok, '/answer', { id: 424242, optionId: 'ok-once' })).status, 404);
      assert.strictEqual((await post(port, tok, '/answer', { id: p.id, optionId: 'ok-once' })).status, 200);
      await ev.waitFor(e => e.type === 'permission_done' && e.id === p.id && e.optionId === 'ok-once', 'permission_done');
      const upd = await ev.waitFor(e => e.type === 'tool_update' && e.status === 'completed', 'tool update');
      assert.deepStrictEqual(upd.content.map(c => c.type), ['diff', 'text']);
      await ev.waitFor(e => e.type === 'text' && e.text.includes('Terminé (ok-once)'), 'final text');
      await ev.waitFor(e => e.type === 'end' && e.reason === 'end_turn', 'end');
      await ev.waitFor(e => e.type === 'state' && e.state.busy === false, 'not busy');
    });

    await test('stop cancels the pending permission', async () => {
      const permission = ev.next(e => e.type === 'permission', 'second permission');
      assert.strictEqual((await post(port, tok, '/send', { text: 'encore' })).status, 200);
      const p = await permission;
      const done = ev.next(e => e.type === 'permission_done' && e.id === p.id && e.optionId === null, 'cancelled permission');
      const note = ev.next(e => e.type === 'text' && e.text === '[permission annulée]', 'agent got cancelled outcome');
      const end = ev.next(e => e.type === 'end' && e.reason === 'cancelled', 'cancelled end');
      assert.strictEqual((await post(port, tok, '/stop')).status, 200);
      await done; await note; await end;
      assert.strictEqual((await post(port, tok, '/answer', { id: p.id, optionId: 'ok-once' })).status, 404);
    });

    await test('history replayed to a new page, chunks merged', async () => {
      const ev2 = events(port, tok);
      await ev2.waitFor(e => e.type === 'end' && e.reason === 'cancelled', 'replayed end');
      assert.ok(ev2.list.some(e => e.type === 'text' && e.text.includes('Café déjà prêt')));
      ev2.close();
    });

    await test('new chat clears the conversation', async () => {
      const clear = ev.next(e => e.type === 'clear', 'clear');
      assert.strictEqual((await post(port, tok, '/new')).status, 200);
      await clear;
    });
  } finally {
    if (ev) ev.close();
    s.child.kill();
  }

  // ---------- agy missing: no crash, clear phase, retry ----------
  const missing = await startServer(['--agy', path.join(os.tmpdir(), 'no-such-agy-' + Date.now())]);
  try {
    await test('missing agy: not_found phase, server keeps running, retry works', async () => {
      const t2 = await token(missing.port);
      const e2 = events(missing.port, t2);
      await e2.waitFor(e => e.type === 'state' && e.state.phase === 'not_found', 'not_found');
      assert.strictEqual((await post(missing.port, t2, '/retry')).status, 200);
      assert.strictEqual((await request(missing.port)).status, 200);
      assert.strictEqual((await post(missing.port, t2, '/send', { text: 'x' })).status, 409);
      e2.close();
    });
  } finally { missing.child.kill(); }

  // ---------- agent that crashes: restarts with a growing delay ----------
  const crashFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-pc-crash-')), 'crash.js');
  fs.writeFileSync(crashFile, "process.stderr.write('boom\\n'); process.exit(3);\n");
  const crash = await startServer(['--agy', crashFile]);
  try {
    await test('crashing agent: restarting phase with an error and a delay', async () => {
      const t3 = await token(crash.port);
      const e3 = events(crash.port, t3);
      const st = await e3.waitFor(e => e.type === 'state' && e.state.phase === 'restarting' && e.state.error, 'restarting');
      assert.strictEqual(st.state.error.kind, 'agent_exit');
      assert.match(st.state.error.message, /boom/);
      const second = await e3.waitFor(e => e.type === 'state' && e.state.phase === 'restarting' && e.state.error && e.state.error.retryIn === 2, 'second delay', 6000);
      assert.ok(second);
      e3.close();
    });
  } finally { crash.child.kill(); }

  // ---------- demo mode ----------
  const demo = await startServer(['--demo', '--lang', 'fr']);
  try {
    await test('demo: scripted conversation in French with a diff to approve', async () => {
      const t4 = await token(demo.port);
      const e4 = events(demo.port, t4);
      await e4.waitFor(e => e.type === 'state' && e.state.phase === 'ready', 'ready');
      assert.strictEqual((await post(demo.port, t4, '/send', { text: 'Range mes photos' })).status, 200);
      const p = await e4.waitFor(e => e.type === 'permission', 'demo permission', 15000);
      assert.ok(p.tool.content.some(c => c.type === 'diff'));
      assert.ok(e4.list.some(e => e.type === 'plan'));
      await post(demo.port, t4, '/answer', { id: p.id, optionId: 'allow' });
      await e4.waitFor(e => e.type === 'end' && e.reason === 'end_turn', 'demo end', 15000);
      const all = e4.list.filter(e => e.type === 'text').map(e => e.text).join('');
      assert.ok(all.includes('Vacances') && all.includes('| Année |'), 'French demo text');
      e4.close();
    });
  } finally { demo.child.kill(); }

  console.log(failed ? `\n${failed} test(s) failed` : '\nall tests passed');
  process.exit(failed ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
