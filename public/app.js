'use strict';
// Gemini PC chat page. No framework, no external resource (the Content-Security-Policy forbids them).
(() => {
  const cfg = JSON.parse(document.querySelector('meta[name="gemini-pc-config"]').content);
  const wanted = new URLSearchParams(location.search).get('lang');
  const lang = ['fr', 'en'].includes(wanted) ? wanted
    : cfg.lang || (String(navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'en');
  document.documentElement.lang = lang;

  // ---------- texts ----------
  const DICT = {
    fr: {
      placeholder: 'Demandez à Gemini PC', inputLabel: 'Message pour Gemini PC', send: 'Envoyer', stop: 'Arrêter la réponse',
      newChat: 'Nouvelle conversation', confirmNew: 'Commencer une nouvelle conversation ? La conversation actuelle sera effacée de cette page.',
      demo: 'Démo', folderLabel: 'Dossier de travail',
      foot: v => `Gemini PC ${v} n’est pas un produit Google. Gemini peut se tromper : relisez avant d’autoriser une action.`,
      status: { starting: 'Démarrage…', not_found: 'Antigravity CLI introuvable', login: 'Connexion requise', logging_in: 'Connexion en cours…', ready: 'Prêt', busy: 'Réponse en cours…', error: 'Erreur', restarting: 'Redémarrage…', offline: 'Serveur injoignable' },
      hello: 'Bonjour', helloText: 'Que voulez-vous faire ?', starting: 'Démarrage…',
      warning: d => `L’agent travaille dans le dossier <code>${d}</code>. Il peut en lire les fichiers et demande votre accord avant de modifier un fichier ou de lancer une commande.`,
      demoText: 'Mode démo : les réponses sont enregistrées à l’avance, aucun fichier n’est lu ni modifié. Envoyez la demande déjà saisie pour voir le déroulé.',
      demoPrompt: 'Range mes photos de vacances dans des dossiers par année.',
      notFoundTitle: 'Antigravity CLI introuvable',
      notFoundText: 'Gemini PC utilise Antigravity CLI (commande <code>agy</code>), l’outil officiel de Google qui remplace Gemini CLI. Installez-le avec cette commande :',
      inPowerShell: 'Dans PowerShell :', inTerminal: 'Dans un terminal :', otherOs: 'Autre système',
      afterInstall: 'Ensuite, lancez <code>agy</code> une fois dans un terminal pour vous connecter avec votre compte Google, puis cliquez sur Réessayer.',
      customPath: 'Déjà installé ailleurs ? Lancez Gemini PC avec <code>--agy &lt;chemin&gt;</code> ou la variable <code>AGY_PATH</code>.',
      triedPath: p => `Chemin indiqué : <code>${p}</code>`,
      retry: 'Réessayer', copy: 'Copier', copied: 'Copié', copyCode: 'Copier le code',
      loginTitle: 'Connexion à Google',
      loginText: 'Connectez-vous une fois avec votre compte Google : une page de connexion va s’ouvrir dans votre navigateur. Aucune clé API n’est utilisée.',
      loginButton: 'Se connecter avec Google', loginWaiting: 'En attente de Google…',
      loginAlt: 'Si rien ne s’ouvre : lancez <code>agy</code> dans un terminal, connectez-vous, puis cliquez sur Réessayer.',
      errorTitle: 'Problème avec Antigravity CLI', details: 'Détails',
      kind: {
        agent_exit: 'Antigravity CLI s’est arrêté.',
        too_many_restarts: 'Antigravity CLI s’arrête sans cesse. Vérifiez son installation et votre connexion, puis cliquez sur Réessayer.',
        init: 'Antigravity CLI ne répond pas.',
        session: 'Impossible d’ouvrir une conversation.',
        auth: 'La connexion n’a pas abouti. Réessayez.',
        no_auth_method: 'Antigravity CLI ne propose pas de connexion depuis cette page : lancez agy dans un terminal pour vous connecter, puis cliquez sur Réessayer.',
      },
      retryIn: s => `Nouvelle tentative dans ${s} s.`,
      err: {
        quota: 'Quota atteint (trop de requêtes ou limite de l’abonnement). Patientez un peu, puis réessayez.',
        network: 'Problème de réseau : vérifiez la connexion Internet, puis réessayez.',
        auth: 'Connexion à Google requise.',
        agent: 'Antigravity CLI s’est arrêté pendant la réponse. Il redémarre tout seul.',
        generic: 'Une erreur est survenue.',
      },
      busyRefused: 'Gemini PC répond encore : attendez la fin ou cliquez sur Arrêter. Votre message n’a pas été envoyé.',
      notReady: 'Gemini PC n’est pas encore prêt. Votre message n’a pas été envoyé.',
      tooLong: 'Message trop long.', sendFailed: 'Envoi impossible.',
      toolStatus: { pending: 'en attente', in_progress: 'en cours', completed: 'terminé', failed: 'échec' },
      planTitle: 'Plan', planStatus: { pending: 'à faire', in_progress: 'en cours', completed: 'fait' },
      thought: 'Réflexion', askTitle: 'Gemini PC demande votre accord', askGroup: 'Demande d’autorisation',
      answered: n => `Réponse envoyée : ${n}`, cancelled: 'Demande annulée',
      options: { allow_once: 'Autoriser', allow_always: 'Toujours autoriser', reject_once: 'Refuser', reject_always: 'Toujours refuser' },
      newFile: 'nouveau fichier', serverCut: 'Contenu tronqué : il était trop long.', moreLines: n => `… ${n} ligne(s) de plus non affichée(s)`,
      unchanged: n => `… ${n} ligne(s) inchangée(s)`, terminal: 'Sortie de terminal (non affichée ici).', files: 'Fichiers :',
      end: { cancelled: 'Arrêté.', max_tokens: 'Réponse coupée : longueur maximale atteinte.', max_turn_requests: 'Arrêt : trop d’étapes pour une seule demande.', refusal: 'Gemini a refusé de répondre.' },
      truncated: 'Le début de la conversation est masqué (historique trop long).',
      offline: 'Connexion au serveur Gemini PC perdue. Vérifiez qu’il tourne toujours, puis rechargez la page.', reload: 'Recharger la page',
    },
    en: {
      placeholder: 'Ask Gemini PC', inputLabel: 'Message to Gemini PC', send: 'Send', stop: 'Stop the answer',
      newChat: 'New chat', confirmNew: 'Start a new chat? The current chat will be cleared from this page.',
      demo: 'Demo', folderLabel: 'Working folder',
      foot: v => `Gemini PC ${v} is not a Google product. Gemini can make mistakes: review before allowing an action.`,
      status: { starting: 'Starting…', not_found: 'Antigravity CLI not found', login: 'Sign-in required', logging_in: 'Signing in…', ready: 'Ready', busy: 'Answering…', error: 'Error', restarting: 'Restarting…', offline: 'Server unreachable' },
      hello: 'Hello', helloText: 'What would you like to do?', starting: 'Starting…',
      warning: d => `The agent works in the folder <code>${d}</code>. It can read the files there and asks for your approval before changing a file or running a command.`,
      demoText: 'Demo mode: the answers are pre-recorded and no file is read or changed. Send the request already typed to see how it goes.',
      demoPrompt: 'Sort my holiday photos into folders by year.',
      notFoundTitle: 'Antigravity CLI not found',
      notFoundText: 'Gemini PC uses Antigravity CLI (the <code>agy</code> command), the official Google tool that replaces Gemini CLI. Install it with this command:',
      inPowerShell: 'In PowerShell:', inTerminal: 'In a terminal:', otherOs: 'Other system',
      afterInstall: 'Then run <code>agy</code> once in a terminal to sign in with your Google account, and click Retry.',
      customPath: 'Installed somewhere else? Start Gemini PC with <code>--agy &lt;path&gt;</code> or the <code>AGY_PATH</code> variable.',
      triedPath: p => `Given path: <code>${p}</code>`,
      retry: 'Retry', copy: 'Copy', copied: 'Copied', copyCode: 'Copy the code',
      loginTitle: 'Sign in with Google',
      loginText: 'Sign in once with your Google account: a sign-in page will open in your browser. No API key is used.',
      loginButton: 'Sign in with Google', loginWaiting: 'Waiting for Google…',
      loginAlt: 'If nothing opens: run <code>agy</code> in a terminal, sign in, then click Retry.',
      errorTitle: 'Problem with Antigravity CLI', details: 'Details',
      kind: {
        agent_exit: 'Antigravity CLI stopped.',
        too_many_restarts: 'Antigravity CLI keeps stopping. Check its installation and your connection, then click Retry.',
        init: 'Antigravity CLI does not answer.',
        session: 'Could not open a chat.',
        auth: 'Sign-in did not complete. Please try again.',
        no_auth_method: 'Antigravity CLI offers no sign-in from this page: run agy in a terminal to sign in, then click Retry.',
      },
      retryIn: s => `Trying again in ${s} s.`,
      err: {
        quota: 'Quota reached (too many requests or subscription limit). Wait a little, then try again.',
        network: 'Network problem: check your Internet connection, then try again.',
        auth: 'Google sign-in required.',
        agent: 'Antigravity CLI stopped during the answer. It restarts on its own.',
        generic: 'Something went wrong.',
      },
      busyRefused: 'Gemini PC is still answering: wait for the end or click Stop. Your message was not sent.',
      notReady: 'Gemini PC is not ready yet. Your message was not sent.',
      tooLong: 'Message too long.', sendFailed: 'Could not send.',
      toolStatus: { pending: 'pending', in_progress: 'running', completed: 'done', failed: 'failed' },
      planTitle: 'Plan', planStatus: { pending: 'to do', in_progress: 'in progress', completed: 'done' },
      thought: 'Thinking', askTitle: 'Gemini PC asks for your approval', askGroup: 'Approval request',
      answered: n => `Answer sent: ${n}`, cancelled: 'Request cancelled',
      options: { allow_once: 'Allow', allow_always: 'Always allow', reject_once: 'Reject', reject_always: 'Always reject' },
      newFile: 'new file', serverCut: 'Content truncated: it was too long.', moreLines: n => `… ${n} more line(s) not shown`,
      unchanged: n => `… ${n} unchanged line(s)`, terminal: 'Terminal output (not shown here).', files: 'Files:',
      end: { cancelled: 'Stopped.', max_tokens: 'Answer cut: maximum length reached.', max_turn_requests: 'Stopped: too many steps for one request.', refusal: 'Gemini declined to answer.' },
      truncated: 'The beginning of the chat is hidden (history too long).',
      offline: 'Lost the connection to the Gemini PC server. Check that it is still running, then reload the page.', reload: 'Reload the page',
    },
  };
  const T = DICT[lang];

  // ---------- helpers ----------
  const $ = id => document.getElementById(id);
  // Keys that come from the agent (status, kind, stop reason) are looked up as own keys only.
  const pick = (table, key) => typeof key === 'string' && Object.hasOwn(table, key) ? table[key] : undefined;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // ---------- Markdown (escape first, then add a small set of known tags) ----------
  // Every pattern below runs in linear time: the text comes from the agent and can be anything.
  const LIST = /^( *)([-*+]|\d{1,9}[.)])[ \t]+/;
  const MAX_DEPTH = 20;          // nested quotes / lists; deeper levels are shown as plain text
  const MAX_URL = 2048;

  function markdown(src) {
    return blocks(String(src).replace(/\u0000/g, '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), 0);
  }

  const indentOf = line => line.length - line.trimStart().length;

  // "# Title ##" -> "Title" (closing hashes only when they follow a space).
  function headingText(s) {
    let t = s.trimEnd(), e = t.length;
    while (e > 0 && t[e - 1] === '#') e--;
    if (e === 0) return '';
    return e < t.length && /\s/.test(t[e - 1]) ? t.slice(0, e).trimEnd() : t;
  }

  function isSeparator(line) {
    if (!line.includes('-')) return false;
    return cells(line).every(c => /^:?-+:?$/.test(c));
  }

  function blocks(lines, depth) {
    let out = '', i = 0, para = [];
    const flush = () => { if (para.length) { out += '<p>' + para.map(inline).join('<br>') + '</p>'; para = []; } };
    const nested = depth < MAX_DEPTH;
    while (i < lines.length) {
      const line = lines[i];
      let m = line.match(/^ {0,3}(`{3,}|~{3,})[ ]*([\w+#.-]*)/);
      if (m) {
        flush();
        const fence = m[1][0], size = m[1].length;
        const closes = l => { const t = l.trim(); return indentOf(l) <= 3 && t.length >= size && [...t].every(c => c === fence); };
        const code = [];
        i++;
        while (i < lines.length && !closes(lines[i])) code.push(lines[i++]);
        i++;
        out += codeBlock(code.join('\n'), m[2]);
        continue;
      }
      if (!line.trim()) { flush(); i++; continue; }
      if ((m = line.match(/^ {0,3}(#{1,6})(?:[ ]+(.*))?$/))) {
        flush();
        const level = Math.min(6, m[1].length + 2);
        out += `<h${level}>${inline(headingText(m[2] || ''))}</h${level}>`;
        i++; continue;
      }
      if (/^ {0,3}([-*_])(?:[ ]*\1){2,}[ ]*$/.test(line)) { flush(); out += '<hr>'; i++; continue; }
      if (nested && /^ {0,3}>/.test(line)) {
        flush();
        const quote = [];
        while (i < lines.length && /^ {0,3}>/.test(lines[i])) quote.push(lines[i++].replace(/^ {0,3}> ?/, ''));
        out += '<blockquote>' + blocks(quote, depth + 1) + '</blockquote>';
        continue;
      }
      if (nested && LIST.test(line)) { flush(); const r = list(lines, i, depth); out += r.html; i = r.next; continue; }
      if (line.includes('|') && i + 1 < lines.length && lines[i + 1].includes('|') && isSeparator(lines[i + 1])) {
        flush(); const r = table(lines, i); out += r.html; i = r.next; continue;
      }
      para.push(line.trim());
      i++;
    }
    flush();
    return out;
  }

  function list(lines, i, depth) {
    const first = lines[i].match(LIST);
    const indent = first[1].length;
    const ordered = /\d/.test(first[2]);
    const sameKind = m => m && m[1].length === indent && /\d/.test(m[2]) === ordered;
    const items = [];
    let contentIndent = first[0].length;
    while (i < lines.length) {
      const line = lines[i];
      const m = line.match(LIST);
      if (sameKind(m)) { items.push([line.slice(m[0].length)]); contentIndent = m[0].length; i++; continue; }
      if (!line.trim()) {
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j < lines.length && (sameKind(lines[j].match(LIST)) || indentOf(lines[j]) > indent)) {
          items[items.length - 1].push(''); i++; continue;
        }
        break;
      }
      if (indentOf(line) > indent) { items[items.length - 1].push(line.slice(Math.min(contentIndent, indentOf(line)))); i++; continue; }
      break;
    }
    const start = ordered ? parseInt(first[2], 10) : 1;
    const tag = ordered ? 'ol' : 'ul';
    let html = `<${tag}${ordered && start !== 1 ? ` start="${start}"` : ''}>`;
    for (const item of items) {
      let inner = blocks(item, depth + 1);
      if (inner.startsWith('<p>')) { const end = inner.indexOf('</p>'); inner = inner.slice(3, end) + inner.slice(end + 4); }
      html += '<li>' + inner + '</li>';
    }
    return { html: html + `</${tag}>`, next: i };
  }

  function cells(row) {
    let s = row.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
    return s.split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
  }

  function table(lines, i) {
    const head = cells(lines[i]);
    const align = cells(lines[i + 1]).map(c => /^:-+:$/.test(c) ? ' class="al-c"' : /-:$/.test(c) ? ' class="al-r"' : '');
    let html = '<div class="table-wrap"><table><thead><tr>' + head.map((c, k) => `<th${align[k] || ''}>${inline(c)}</th>`).join('') + '</tr></thead><tbody>';
    i += 2;
    while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
      const row = cells(lines[i++]);
      html += '<tr>' + head.map((_, k) => `<td${align[k] || ''}>${inline(row[k] || '')}</td>`).join('') + '</tr>';
    }
    return { html: html + '</tbody></table></div>', next: i };
  }

  function codeBlock(code, language) {
    const cls = language ? ` class="language-${esc(language.replace(/[^\w+#.-]/g, ''))}"` : '';
    return `<div class="code"><button type="button" class="copy" aria-label="${esc(T.copyCode)}">${esc(T.copy)}</button><pre><code${cls}>${esc(code)}</code></pre></div>`;
  }

  // `code` spans: a run of N backticks closed by the next run of exactly N backticks.
  function codeSpans(text, keep) {
    let out = '', from = 0, i = 0;
    const noCloser = new Set();   // run lengths with no closing run further on
    while ((i = text.indexOf('`', i)) >= 0) {
      let k = i;
      while (text[k] === '`') k++;
      const size = k - i;
      let close = -1;
      if (!noCloser.has(size)) {
        for (let p = text.indexOf('`', k); p >= 0; p = text.indexOf('`', p)) {
          let q = p;
          while (text[q] === '`') q++;
          if (q - p === size) { close = p; break; }
          p = q;
        }
        if (close < 0) noCloser.add(size);
      }
      if (close < 0 || !text.slice(k, close).trim()) { i = k; continue; }
      out += text.slice(from, i) + keep('<code>' + esc(text.slice(k, close)) + '</code>');
      i = from = close + size;
    }
    return out + text.slice(from);
  }

  // Splits trailing punctuation off a bare URL (already escaped), without a backtracking pattern.
  const TRAIL_ENTITIES = ['&quot;', '&#39;', '&gt;'];
  function splitUrl(url) {
    let end = url.length;
    for (;;) {
      const entity = TRAIL_ENTITIES.find(e => url.endsWith(e, end));
      if (entity) { end -= entity.length; continue; }
      if (end > 0 && '.,;:!?)]'.includes(url[end - 1])) { end--; continue; }
      break;
    }
    return [url.slice(0, end), url.slice(end)];
  }

  function inline(text) {
    const kept = [];
    const keep = html => '\u0000' + (kept.push(html) - 1) + '\u0000';
    let s = esc(codeSpans(text, keep));
    const link = (label, url) => url.length > MAX_URL ? null : keep(`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    // Only http(s) links; the URL is already escaped, so it cannot leave the attribute.
    s = s.replace(/\[([^[\]\n\u0000]{1,500})\]\((https?:\/\/[^\s()\u0000]+(?:\([^\s()\u0000]*\)[^\s()\u0000]*)*)\)/g, (m0, label, url) => link(label, url) || m0);
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<>\u0000]+)/g, (m0, before, url) => {
      const [clean, end] = splitUrl(url);
      const a = clean.length > 8 ? link(clean, clean) : null;
      return a ? before + a + end : m0;
    });
    // The body of each pair never crosses another opening delimiter, so a lone opener costs
    // only the distance to the next one (linear overall).
    s = s
      .replace(/\*\*(?=\S)((?:[^*]|\*(?!\*))*?\S)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^\w])__(?=\S)((?:[^_]|_(?!_))*?\S)__(?!\w)/g, '$1<strong>$2</strong>')
      .replace(/(^|[^*\w])\*(?=[^\s*])([^*]*?[^\s*])?\*(?![*\w])/g, (m0, b, c) => c === undefined ? m0 : b + '<em>' + c + '</em>')
      .replace(/(^|[^\w])_(?=[^\s_])([^_]*?[^\s_])?_(?!\w)/g, (m0, b, c) => c === undefined ? m0 : b + '<em>' + c + '</em>')
      .replace(/~~(?=\S)((?:[^~]|~(?!~))*?\S)~~/g, '<del>$1</del>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, n) => kept[n]);
  }

  // ---------- simple line diff ----------
  function splitLines(s) {
    if (s == null || s === '') return [];
    const l = String(s).replace(/\r\n?/g, '\n').split('\n');
    if (l[l.length - 1] === '') l.pop();
    return l;
  }
  function diffLines(oldText, newText) {
    const a = splitLines(oldText), b = splitLines(newText);
    let p = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    let ea = a.length, eb = b.length;
    while (ea > p && eb > p && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
    const A = a.slice(p, ea), B = b.slice(p, eb);
    let mid = [];
    if (A.length * B.length <= 250000) {
      const n = A.length, m = B.length;
      const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      let i = 0, j = 0;
      while (i < n && j < m) {
        if (A[i] === B[j]) { mid.push([' ', A[i]]); i++; j++; }
        else if (dp[i + 1][j] >= dp[i][j + 1]) mid.push(['-', A[i++]]);
        else mid.push(['+', B[j++]]);
      }
      while (i < n) mid.push(['-', A[i++]]);
      while (j < m) mid.push(['+', B[j++]]);
    } else {
      mid = [...A.map(s => ['-', s]), ...B.map(s => ['+', s])];
    }
    const CTX = 3, out = [];
    if (p > CTX) out.push(['…', T.unchanged(p - CTX)]);
    for (let k = Math.max(0, p - CTX); k < p; k++) out.push([' ', a[k]]);
    out.push(...mid);
    for (let k = ea; k < Math.min(a.length, ea + CTX); k++) out.push([' ', a[k]]);
    if (a.length - ea > CTX) out.push(['…', T.unchanged(a.length - ea - CTX)]);
    return out;
  }

  const MAX_DIFF_LINES = 400;
  function renderDiff(c) {
    const box = el('div', 'diff');
    box.appendChild(el('div', 'path', c.path + (c.oldText == null ? ' (' + T.newFile + ')' : '')));
    const pre = el('pre');
    const lines = diffLines(c.oldText, c.newText);
    for (const [sign, text] of lines.slice(0, MAX_DIFF_LINES)) {
      const cls = sign === '+' ? 'add' : sign === '-' ? 'del' : 'ctx';
      pre.appendChild(el('span', 'ln ' + cls, sign === '…' ? text : sign + ' ' + text));
    }
    box.appendChild(pre);
    if (lines.length > MAX_DIFF_LINES) box.appendChild(el('div', 'cut', T.moreLines(lines.length - MAX_DIFF_LINES)));
    if (c.truncated) box.appendChild(el('div', 'cut', T.serverCut));
    return box;
  }

  const MAX_TEXT_SHOWN = 8000;
  function renderContent(list, locations) {
    const box = el('div', 'content');
    for (const c of list || []) {
      if (c.type === 'diff') box.appendChild(renderDiff(c));
      else if (c.type === 'text' && c.text) {
        box.appendChild(el('pre', '', c.text.slice(0, MAX_TEXT_SHOWN)));
        if (c.truncated || c.text.length > MAX_TEXT_SHOWN) box.appendChild(el('div', 'cut', T.serverCut));
      } else if (c.type === 'terminal') box.appendChild(el('div', 'small', T.terminal));
    }
    if (!box.childNodes.length && locations && locations.length) box.appendChild(el('div', 'small', T.files + ' ' + locations.join(', ')));
    return box.childNodes.length ? box : null;
  }

  // ---------- page state ----------
  const thread = $('thread'), scroller = $('scroller'), input = $('input'), sendBtn = $('send'), stopBtn = $('stop');
  let state = { phase: 'starting', busy: false, error: null };
  let offline = false, failures = 0, prefilled = false, sending = false;
  let replayed = false;   // true once the history of the conversation has been received
  let cur = {};
  let tools = new Map(), asks = new Map();   // agent ids are only used as Map keys

  const nearBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 120;
  const toBottom = () => { scroller.scrollTop = scroller.scrollHeight; };
  function add(node) {
    const stick = nearBottom();
    $('welcome')?.remove();
    thread.appendChild(node);
    if (stick) toBottom();
    return node;
  }
  const hasContent = () => [...thread.children].some(c => c.id !== 'welcome');

  const pending = new Set();
  function redraw(b) {
    if (pending.has(b)) return;
    pending.add(b);
    requestAnimationFrame(() => {
      pending.delete(b);
      const stick = nearBottom();
      b.el.innerHTML = markdown(b.raw);
      if (stick) toBottom();
    });
  }

  function handle(ev) {
    switch (ev.type) {
      case 'state': state = ev.state || state; render(); break;
      case 'clear':
        thread.textContent = ''; tools.clear(); asks.clear(); cur = {};
        if (replayed) prefilled = false;   // "New chat": offer the demo request again
        render();
        break;
      case 'history_end': replayed = true; render(); break;
      case 'truncated': add(el('div', 'info', T.truncated)); break;
      case 'user': cur = {}; add(el('div', 'user', ev.text)); toBottom(); break;
      case 'thought': {
        if (!cur.thought) {
          const d = add(el('details', 'thought'));
          d.appendChild(el('summary', '', T.thought));
          cur.thought = d.appendChild(el('div', 'body'));
          cur.bubble = null;
        }
        cur.thought.textContent += ev.text;
        break;
      }
      case 'text': {
        if (!cur.bubble) { cur.bubble = { el: add(el('div', 'agent')), raw: '' }; cur.thought = null; }
        cur.bubble.raw += ev.text;
        redraw(cur.bubble);
        break;
      }
      case 'plan': {
        if (!cur.plan) { cur.plan = add(el('div', 'plan')); cur.bubble = null; cur.thought = null; }
        renderPlan(cur.plan, ev.entries || []);
        break;
      }
      case 'tool': {
        cur.bubble = null; cur.thought = null;
        const card = add(el('div', 'tool'));
        const head = card.appendChild(el('div', 'head'));
        head.appendChild(el('span', 'dot')).setAttribute('aria-hidden', 'true');
        const title = head.appendChild(el('span', 'title'));
        const st = head.appendChild(el('span', 'st'));
        const t = { card, title, st, content: null, status: '' };
        tools.set(ev.id, t);
        updateTool(t, ev);
        // An approval for this very action is already on screen: show only that card.
        for (const a of asks.values()) if (!a.answered && a.toolId === ev.id) { a.tool = t; card.classList.add('hidden'); }
        break;
      }
      case 'tool_update': {
        const t = tools.get(ev.id);
        if (t) updateTool(t, ev);
        break;
      }
      case 'permission': renderAsk(ev); break;
      case 'permission_done': {
        const a = asks.get(JSON.stringify(ev.id));
        if (!a || a.answered) break;
        a.answered = true;
        const answer = el('div', 'answer', ev.optionId ? T.answered(pick(T.options, ev.kind) || ev.name || ev.optionId) : T.cancelled);
        if (a.tool) {
          // Merge: the tool card comes back with the answer, the approval card goes away.
          a.tool.card.appendChild(answer);
          a.tool.card.classList.remove('hidden');
          a.card.remove();
        } else {
          a.card.classList.add('done');
          a.buttons.replaceWith(answer);
        }
        break;
      }
      case 'error': cur = {}; renderError(ev); break;
      case 'end': { cur = {}; const text = pick(T.end, ev.reason); if (text) add(el('div', 'info', text)); break; }
    }
  }

  const TOOL_STATES = ['pending', 'in_progress', 'completed', 'failed'];
  function updateTool(t, ev) {
    if (ev.title) t.title.textContent = ev.title;
    else if (!t.title.textContent) t.title.textContent = ev.kind || '…';
    if (ev.status) {
      t.card.classList.remove(...TOOL_STATES);
      if (TOOL_STATES.includes(ev.status)) t.card.classList.add(ev.status);
      t.st.textContent = pick(T.toolStatus, ev.status) || String(ev.status);
    }
    if ((ev.content && ev.content.length) || (!t.content && ev.locations && ev.locations.length)) {
      const box = renderContent(ev.content, ev.locations);
      if (box) { if (t.content) t.content.replaceWith(box); else t.card.appendChild(box); t.content = box; }
    }
  }

  function renderPlan(box, entries) {
    box.textContent = '';
    box.appendChild(el('div', 'title', T.planTitle));
    const ol = box.appendChild(el('ol'));
    for (const e of entries) {
      const li = ol.appendChild(el('li', ['pending', 'in_progress', 'completed'].includes(e.status) ? e.status : ''));
      li.appendChild(el('span', 'mark', e.status === 'completed' ? '✓' : e.status === 'in_progress' ? '▸' : '○')).setAttribute('aria-hidden', 'true');
      li.appendChild(el('span', 'text', e.content));
      li.appendChild(el('span', 'st', pick(T.planStatus, e.status) || String(e.status)));
    }
  }

  function renderAsk(ev) {
    cur.bubble = null; cur.thought = null;
    const tool = ev.tool || {};
    // The approval card shows the details: hide the tool card of the same action until the answer.
    const known = tools.get(tool.id);
    if (known) known.card.classList.add('hidden');
    const card = el('div', 'ask');
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', T.askGroup);
    card.appendChild(el('div', 'title', tool.title || T.askTitle));
    const content = renderContent(tool.content, tool.locations);
    if (content) card.appendChild(content);
    const buttons = card.appendChild(el('div', 'buttons'));
    for (const o of ev.options || []) {
      const kind = String(o.kind || '');
      const cls = kind === 'allow_once' ? 'allow' : kind.startsWith('allow') ? 'always' : 'reject';
      const b = buttons.appendChild(el('button', cls, pick(T.options, kind) || o.name));
      b.type = 'button';
      b.onclick = async () => {
        for (const x of buttons.querySelectorAll('button')) x.disabled = true;
        const r = await post('/answer', { id: ev.id, optionId: o.optionId });
        if (!r.ok && r.status !== 404) { for (const x of buttons.querySelectorAll('button')) x.disabled = false; notice(T.sendFailed); }
      };
    }
    asks.set(JSON.stringify(ev.id), { card, buttons, toolId: tool.id, tool: known || null, answered: false });
    add(card);
    card.scrollIntoView({ block: 'nearest' });
    const first = buttons.querySelector('button');
    if (first && (document.activeElement !== input || !input.value.trim())) first.focus({ preventScroll: true });
  }

  function renderError(ev) {
    const raw = [ev.message, ev.data, ev.code].filter(x => x != null).join(' ');
    let key = 'generic';
    if (ev.kind === 'agent_exit') key = 'agent';
    else if (ev.kind === 'auth' || ev.code === -32000) key = 'auth';
    else if (/\b429\b|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(raw)) key = 'quota';
    else if (/ECONN|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|network|fetch failed|socket hang up|offline/i.test(raw)) key = 'network';
    const box = add(el('div', 'error'));
    box.appendChild(el('div', '', T.err[key]));
    if (raw) {
      const d = box.appendChild(el('details'));
      d.appendChild(el('summary', '', T.details));
      d.appendChild(el('pre', '', raw));
    }
  }

  // ---------- panels, status, buttons ----------
  function render() {
    const phase = state.phase;
    $('status').textContent = offline ? T.status.offline : state.busy ? T.status.busy : pick(T.status, phase) || phase;
    $('new').disabled = phase !== 'ready' || state.busy;
    stopBtn.classList.toggle('hidden', !state.busy);
    updateSend();
    renderPanel();
    if (!hasContent() && !$('welcome')) renderWelcome();
    else if ($('welcome')) { $('welcome').remove(); renderWelcome(); }
    // Demo: type the sample request, but only once the history is known and the chat is empty.
    if (cfg.demo && replayed && phase === 'ready' && !state.busy && !prefilled && !hasContent()) {
      prefilled = true;
      if (!input.value.trim()) { input.value = T.demoPrompt; autosize(); updateSend(); }
    }
  }

  function updateSend() {
    sendBtn.disabled = offline || state.phase !== 'ready' || state.busy || sending || !input.value.trim();
  }

  function renderWelcome() {
    if (hasContent()) return;
    const w = el('div', 'welcome');
    w.id = 'welcome';
    if (state.phase === 'ready') {
      w.innerHTML = `<h2>${esc(T.hello)}</h2><div>${esc(T.helloText)}</div>`
        + `<div class="warning">${T.warning(esc(cfg.dir))}</div>`
        + (cfg.demo ? `<div class="warning">${esc(T.demoText)}</div>` : '');
    } else {
      w.innerHTML = `<h2>Gemini PC</h2><div>${esc(state.phase === 'starting' || state.phase === 'restarting' ? T.starting : '')}</div>`;
    }
    thread.appendChild(w);
  }

  function cmdLine(command) {
    return `<div class="cmd"><pre><code>${esc(command)}</code></pre><button type="button" class="pill" data-copy="${esc(command)}">${esc(T.copy)}</button></div>`;
  }

  function renderPanel() {
    const panel = $('panel');
    const phase = state.phase, err = state.error || {};
    const details = err.message ? `<details><summary>${esc(T.details)}</summary><pre>${esc(err.message)}</pre></details>` : '';
    let html = '';
    if (offline && failures >= 3) {
      html = `<p>${esc(T.offline)}</p><button type="button" class="primary" data-action="reload">${esc(T.reload)}</button>`;
    } else if (phase === 'not_found') {
      const win = cfg.platform === 'win32';
      const mine = win ? 'irm https://antigravity.google/cli/install.ps1 | iex' : 'curl -fsSL https://antigravity.google/cli/install.sh | bash';
      const other = win ? 'curl -fsSL https://antigravity.google/cli/install.sh | bash' : 'irm https://antigravity.google/cli/install.ps1 | iex';
      html = `<h2>${esc(T.notFoundTitle)}</h2><p>${T.notFoundText}</p><p>${esc(win ? T.inPowerShell : T.inTerminal)}</p>${cmdLine(mine)}`
        + `<details><summary>${esc(T.otherOs)}</summary><p>${esc(win ? T.inTerminal : T.inPowerShell)}</p>${cmdLine(other)}</details>`
        + `<p>${T.afterInstall}</p><p class="small">${T.customPath}</p>`
        + (err.message ? `<p class="small">${T.triedPath(esc(err.message))}</p>` : '')
        + `<button type="button" class="primary" data-action="retry">${esc(T.retry)}</button>`;
    } else if (phase === 'login' || phase === 'logging_in') {
      const waiting = phase === 'logging_in';
      html = `<h2>${esc(T.loginTitle)}</h2><p>${esc(T.loginText)}</p>`
        + (err.kind ? `<p class="err">${esc(pick(T.kind, err.kind) || '')}</p>${details}` : '')
        + `<button type="button" class="primary" data-action="login"${waiting ? ' disabled' : ''}>${esc(waiting ? T.loginWaiting : T.loginButton)}</button>`
        + `<p class="small">${T.loginAlt} <button type="button" class="pill" data-action="retry">${esc(T.retry)}</button></p>`;
    } else if (phase === 'error') {
      html = `<h2>${esc(T.errorTitle)}</h2><p class="err">${esc(pick(T.kind, err.kind) || T.err.generic)}</p>${details}`
        + `<button type="button" class="primary" data-action="retry">${esc(T.retry)}</button>`;
    } else if (phase === 'restarting' && err.kind) {
      html = `<p class="err">${esc(pick(T.kind, err.kind) || T.err.generic)} ${err.retryIn ? esc(T.retryIn(err.retryIn)) : ''}</p>${details}`;
    }
    const key = html;
    if (panel.dataset.key === key) return;   // avoid redrawing (and losing focus) for nothing
    panel.dataset.key = key;
    panel.innerHTML = html;
    panel.classList.toggle('hidden', !html);
  }

  let noticeTimer;
  function notice(text) {
    const n = $('notice');
    n.textContent = text;
    n.classList.remove('hidden');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => n.classList.add('hidden'), 6000);
  }

  // ---------- server calls ----------
  async function post(url, data) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Gemini-PC-Token': cfg.token },
        body: JSON.stringify(data || {}),
      });
      const body = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, error: body.error };
    } catch {
      return { ok: false, status: 0, error: 'network' };
    }
  }

  async function submit() {
    const text = input.value.trim();
    if (!text || sending) return;
    if (state.busy) return notice(T.busyRefused);
    if (state.phase !== 'ready' || offline) return notice(T.notReady);
    sending = true; updateSend();
    const r = await post('/send', cfg.demo ? { text, lang } : { text });
    sending = false;
    if (r.ok) { input.value = ''; autosize(); $('notice').classList.add('hidden'); }
    else notice(r.error === 'busy' ? T.busyRefused : r.error === 'not_ready' ? T.notReady : r.error === 'too_long' || r.error === 'too_large' ? T.tooLong : T.sendFailed);
    updateSend();
  }

  function autosize() {
    input.style.height = '';
    input.style.height = Math.min(input.scrollHeight, 200) + 'px';
  }

  async function copy(text, button) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = el('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      ta.remove();
    }
    const before = button.textContent;
    button.textContent = T.copied;
    setTimeout(() => { button.textContent = before; }, 1500);
  }

  // ---------- events ----------
  input.placeholder = T.placeholder;
  $('input-label').textContent = T.inputLabel;
  sendBtn.setAttribute('aria-label', T.send); sendBtn.title = T.send;
  stopBtn.setAttribute('aria-label', T.stop); stopBtn.title = T.stop;
  $('new').textContent = T.newChat;
  $('folder').textContent = cfg.dir;
  $('folder').title = T.folderLabel + ' : ' + cfg.dir;
  $('foot').textContent = T.foot(cfg.version);
  if (cfg.demo) { $('demo-badge').textContent = T.demo; $('demo-badge').classList.remove('hidden'); }

  $('composer').addEventListener('submit', e => { e.preventDefault(); submit(); });
  // Enter sends, Shift+Enter adds a line. Enter never stops an answer: only the Stop button does.
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
  });
  input.addEventListener('input', () => { autosize(); updateSend(); });
  stopBtn.addEventListener('click', () => post('/stop'));
  $('new').addEventListener('click', () => {
    if (hasContent() && !confirm(T.confirmNew)) return;
    post('/new').then(r => { if (!r.ok) notice(r.error === 'busy' ? T.busyRefused : T.sendFailed); });
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('copy')) copy(b.closest('.code').querySelector('code').textContent, b);
    else if (b.dataset.copy) copy(b.dataset.copy, b);
    else if (b.dataset.action === 'retry') post('/retry');
    else if (b.dataset.action === 'login') post('/login');
    else if (b.dataset.action === 'reload') location.reload();
  });

  function connect() {
    const es = new EventSource('/events?token=' + encodeURIComponent(cfg.token));
    es.onopen = () => { failures = 0; offline = false; replayed = false; render(); };
    es.onmessage = m => { let ev; try { ev = JSON.parse(m.data); } catch { return; } handle(ev); };
    es.onerror = () => {
      offline = true;
      if (es.readyState === EventSource.CLOSED) { failures++; setTimeout(connect, Math.min(10000, 1000 * failures)); }
      render();
    };
  }
  render();
  connect();
})();
