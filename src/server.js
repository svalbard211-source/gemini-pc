'use strict';
// Local web server: serves the chat page on 127.0.0.1 and relays events between the page and the agent.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { AgentHost } = require('./agent');

const PUBLIC = path.join(__dirname, '..', 'public');
const MAX_BODY = 64 * 1024;          // bytes
const MAX_PROMPT = 32000;            // characters
const MAX_EVENTS = 1500;             // conversation events kept in memory (to redraw the page)
const MAX_HISTORY_CHARS = 3e6;
const MAX_CLIENTS = 20;
const PORT_TRIES = 20;               // other ports tried after the requested one if it is taken

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-store',
};

const STATIC = {
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/app.css': { file: 'app.css', type: 'text/css; charset=utf-8' },
};

const escapeAttr = s => s.replace(/[&"'<>]/g, c => ({ '&': '&amp;', '"': '&quot;', "'": '&#39;', '<': '&lt;', '>': '&gt;' }[c]));

function sameToken(given, token) {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(given), b = Buffer.from(token);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0, tooLarge = Number(req.headers['content-length']) > MAX_BODY;
    if (tooLarge) { reject(Object.assign(new Error('too large'), { status: 413 })); req.resume(); return; }
    req.on('data', d => {
      if (tooLarge) return;   // keep reading (and dropping) so the 413 answer reaches the page
      size += d.length;
      if (size > MAX_BODY) { tooLarge = true; parts.length = 0; reject(Object.assign(new Error('too large'), { status: 413 })); return; }
      parts.push(d);
    });
    req.on('end', () => {
      if (tooLarge) return;
      // Decode once all the bytes are there, so accents are never cut in half.
      const text = Buffer.concat(parts).toString('utf8');
      try { resolve(text ? JSON.parse(text) : {}); }
      catch { reject(Object.assign(new Error('bad JSON'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

/**
 * Starts the server. Resolves with { port, url, host (the AgentHost), close() }.
 * o: { dir, port, lang (null = automatic), agy, demo, version, log, onListening }
 */
function startServer(o) {
  const log = o.log || (() => {});
  const token = crypto.randomBytes(24).toString('hex');
  const pageTemplate = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
  const files = {};
  for (const [route, f] of Object.entries(STATIC)) files[route] = { ...f, body: fs.readFileSync(path.join(PUBLIC, f.file)) };

  const host = new AgentHost({ dir: o.dir, agy: o.agy, demo: o.demo, lang: o.lang || o.consoleLang, version: o.version, log });
  const clients = new Set();
  let history = [], historyChars = 0, truncated = false;
  let port = 0;

  const send = (res, ev) => res.write('data: ' + JSON.stringify(ev) + '\n\n');
  const broadcast = ev => { for (const c of clients) send(c, ev); };

  host.on('state', state => broadcast({ type: 'state', state }));
  host.on('event', ev => {
    broadcast(ev);
    if (ev.type === 'clear') { history = []; historyChars = 0; truncated = false; return; }
    // Merge streamed chunks so the history stays small.
    const last = history[history.length - 1];
    if (last && (ev.type === 'text' || ev.type === 'thought') && last.type === ev.type) {
      history[history.length - 1] = { ...last, text: last.text + ev.text };
      historyChars += ev.text.length;
    } else {
      history.push(ev);
      historyChars += JSON.stringify(ev).length;
    }
    while (history.length > 1 && (history.length > MAX_EVENTS || historyChars > MAX_HISTORY_CHARS)) {
      historyChars -= JSON.stringify(history.shift()).length;
      truncated = true;
    }
  });

  function reply(res, status, body, extra) {
    res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8', ...extra });
    res.end(body === undefined ? '' : JSON.stringify(body));
  }

  function hostAllowed(req) {
    const h = String(req.headers.host || '').toLowerCase();
    return h === '127.0.0.1:' + port || h === 'localhost:' + port;
  }
  function originAllowed(req) {
    const origin = req.headers.origin;
    if (origin && origin !== 'http://127.0.0.1:' + port && origin !== 'http://localhost:' + port) return false;
    return req.headers['sec-fetch-site'] !== 'cross-site';
  }

  const actions = {
    '/send': b => {
      if (typeof b.text !== 'string' || !b.text.trim()) return { ok: false, error: 'bad_request' };
      if (b.text.length > MAX_PROMPT) return { ok: false, error: 'too_long' };
      return host.send(b.text.trim(), o.demo && ['fr', 'en'].includes(b.lang) ? b.lang : null);
    },
    '/answer': b => host.respond(b.id, b.optionId),
    '/stop': () => host.stop(),
    '/new': () => host.newSession(),
    '/login': () => host.login(),
    '/retry': () => host.retry(),
  };
  const STATUS = { busy: 409, not_ready: 409, unknown_request: 404, invalid_option: 400, bad_request: 400, too_long: 413, no_auth_method: 409 };

  const server = http.createServer(async (req, res) => {
    try {
      // DNS rebinding protection: only answer requests addressed to this very server.
      if (!hostAllowed(req)) return reply(res, 403, { ok: false, error: 'host' });
      const url = new URL(req.url, 'http://127.0.0.1');

      if (req.method === 'GET' && url.pathname === '/') {
        const config = { token, dir: o.dir, lang: o.lang || null, version: o.version, demo: !!o.demo, platform: process.platform };
        // Function replacer: a "$&" or "$'" in the folder name must stay as it is.
        const html = pageTemplate.replace('__CONFIG__', () => escapeAttr(JSON.stringify(config)));
        res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(html);
      }
      if (req.method === 'GET' && files[url.pathname]) {
        const f = files[url.pathname];
        res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': f.type });
        return res.end(f.body);
      }
      if (req.method === 'GET' && url.pathname === '/events') {
        // EventSource cannot send headers: the token travels in the query string.
        if (!sameToken(url.searchParams.get('token'), token)) return reply(res, 403, { ok: false, error: 'token' });
        if (clients.size >= MAX_CLIENTS) return reply(res, 429, { ok: false, error: 'too_many_clients' });
        res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'text/event-stream; charset=utf-8', Connection: 'keep-alive' });
        res.write('retry: 2000\n\n');
        send(res, { type: 'state', state: host.state });
        send(res, { type: 'clear' });
        if (truncated) send(res, { type: 'truncated' });
        for (const ev of history) send(res, ev);
        send(res, { type: 'history_end' });
        clients.add(res);
        const ping = setInterval(() => res.write(': ping\n\n'), 25000);
        req.on('close', () => { clearInterval(ping); clients.delete(res); });
        return;
      }
      if (req.method === 'POST' && actions[url.pathname]) {
        if (!originAllowed(req)) return reply(res, 403, { ok: false, error: 'origin' });
        if (!sameToken(req.headers['x-gemini-pc-token'], token)) return reply(res, 403, { ok: false, error: 'token' });
        if (!/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) return reply(res, 415, { ok: false, error: 'content_type' });
        let body;
        try { body = await readBody(req); } catch (e) { return reply(res, e.status || 400, { ok: false, error: e.status === 413 ? 'too_large' : 'bad_request' }, { Connection: 'close' }); }
        if (!body || typeof body !== 'object' || Array.isArray(body)) return reply(res, 400, { ok: false, error: 'bad_request' });
        const r = actions[url.pathname](body);
        return reply(res, r.ok ? 200 : STATUS[r.error] || 400, r);
      }
      if (url.pathname === '/favicon.ico') { res.writeHead(204, SECURITY_HEADERS); return res.end(); }
      return reply(res, 404, { ok: false, error: 'not_found' });
    } catch (e) {
      log('request: ' + e.stack);
      if (!res.headersSent) reply(res, 500, { ok: false, error: 'internal' });
      else res.end();
    }
  });
  // Time allowed to receive a whole request (headers and body). The event stream is not concerned:
  // its request (a GET without body) is complete at once, only the answer stays open.
  server.requestTimeout = 30000;
  server.headersTimeout = 20000;

  return new Promise((resolve, reject) => {
    const first = o.port === undefined ? 8077 : o.port;
    if (!Number.isInteger(first) || first < 0 || first > 65535) {
      return reject(Object.assign(new Error('invalid port: ' + first), { code: 'BAD_PORT' }));
    }
    const last = first === 0 ? 0 : Math.min(65535, first + PORT_TRIES);
    let p = first;
    // One 'listening' handler for all the attempts: the agent must start only once.
    const onError = e => {
      if (e.code === 'EADDRINUSE' && p < last) {
        log('port ' + p + ' busy');
        server.listen(++p, '127.0.0.1');
        return;
      }
      server.removeListener('error', onError);
      server.removeListener('listening', onListening);
      if (e.code === 'EADDRINUSE') e = Object.assign(new Error('no free port from ' + first + ' to ' + last), { code: 'NO_FREE_PORT', first, last });
      reject(e);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      server.on('error', e => log('server: ' + e.message));
      port = server.address().port;
      host.start();
      resolve({
        port,
        url: 'http://127.0.0.1:' + port + '/',
        host,
        close() {
          host.shutdown();
          for (const c of clients) c.end();
          server.close();
        },
      });
    };
    server.on('error', onError);
    server.once('listening', onListening);
    server.listen(p, '127.0.0.1');
  });
}

module.exports = { startServer };
