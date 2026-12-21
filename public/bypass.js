// =====================================================
// KeyBypass (web) - main logic
// =====================================================

// The request goes to our own server (api/bypass.js), which adds the API key.
const API_CONFIG = {
  endpoint: '/api/bypass'
};

const MAX_HISTORY = 3;

// Supported domains (used for the "Supported" badge)
const SUPPORTED_DOMAINS = [
  // Platoboost
  'auth.platorelay.com', 'auth.platoboost.me', 'auth.platoboost.app',
  // Pandadevelopment
  'pandadevelopment.net',
  // Violated
  'violated.lol',
  // Blox-script
  'blox-script.com', 'boblox-script.com',
  // Hydrogen
  'hydrogen.lat',
  // Linkvertise
  'linkvertise.com', 'link-to.net', 'link-hub.net', 'link-target.org', 'link-target.net',
  // Admaven (lootlabs)
  'lootlabs.gg', 'loot-link.com', 'lootdest.org', 'free-content.pro', 'lootdest.com', 'bleleadersto.com',
  // Workink
  'work.ink', 'workink.net',
  // Fly.inc
  'rinku.pro', '7mb.io',
  // Codex
  'mobile.codex.lol',
  // Shrtfly
  'stfly.vip', 'shrtslug.biz',
  // Linkunlocker / Link-unlock
  'linkunlocker.com', 'link-unlock.com',
  // Arolinks
  'arolinks.com',
  // Socialwolvez
  'socialwolvez.com',
  // Linkify
  'go.linkify.ru',
  // Mboost
  'mboost.me',
  // Social-unlock
  'social-unlock.com',
  // Rekonise
  'rekonise.com', 'rekonise.org', 'rkns.link',
  // Pastebin / Paste-Drop / Pastefy
  'pastebin.com', 'paste-drop.com', 'pastefy.app',
  // Sub2Unlock / Sub4Unlock
  'sub2unlock.com', 'sub2unlock.me',
  'sub4unlock.com', 'sub4unlock.me', 'sub4unlock.io', 'sub4unlock.pro',
  // Scriptpastebins
  'scriptpastebins.com',
  // Bstshrt
  'bstshrt.com',
  // Pasterso
  'paster.so',
  // Sfl.gl
  'sfl.gl',
  // Yorurl
  'go.yorurl.com', 'yorurl.com',
  // Robloxscripts
  'www.robloxscripts.gg', 'robloxscripts.gg',
  // Loanbuzz
  'lnbz.la',
  // Linkzy
  'linkzy.space'
];

// Text for the running banners (top & bottom)
const MARQUEE_TOP = [
  'No ads', 'No waiting', 'Paste · Bypass · Done', 'Linkvertise', 'Work.ink', 'Lootlabs', 'Platoboost', 'Skip the timer'
];
const MARQUEE_BOTTOM = [
  'Get your key fast', 'Zero clicks wasted', 'Paste link', 'Hit bypass', 'Grab your destination', 'Free · Fast · Simple'
];

const LOADING_LINES = ['Cracking the link…', 'Skipping the ads…', 'Dodging the timers…', 'Almost there…'];

// ---------- State ----------
let bypassedUrl = '';
let toastTimer = null;
let loadingTimer = null;

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);

const urlInput        = $('url-input');
const inputWrap       = $('input-wrap');
const bypassBtn       = $('bypass-btn');
const bypassLabel     = bypassBtn.querySelector('.btn-label');
const pasteBtn        = $('paste-btn');
const detectBadge     = $('detect-badge');
const resultSection   = $('result-section');
const resultUrl       = $('result-url');
const copyBtn         = $('copy-btn');
const openBtn         = $('open-btn');
const loading         = $('loading');
const loadingText     = $('loading-text');
const errorBox        = $('error');
const errorIcon       = $('error-icon');
const errorTitle      = $('error-title');
const errorDesc       = $('error-desc');
const errorActions    = $('error-actions');
const errorClose      = $('error-close');
const historySection  = $('history-section');
const historyList     = $('history-list');
const clearHistoryBtn = $('clear-history-btn');
const toast           = $('toast');

// ---------- Storage ----------
function storageGet() {
  try { return JSON.parse(localStorage.getItem('history') || '[]'); } catch { return []; }
}
function storageSet(history) {
  try { localStorage.setItem('history', JSON.stringify(history)); } catch (_) {}
}

// ---------- Events ----------
bypassBtn.addEventListener('click', handleBypass);
copyBtn.addEventListener('click', handleCopy);
openBtn.addEventListener('click', () => bypassedUrl && window.open(bypassedUrl, '_blank', 'noopener'));
pasteBtn.addEventListener('click', handlePaste);
clearHistoryBtn.addEventListener('click', clearHistory);
errorClose.addEventListener('click', () => dismissError());

urlInput.addEventListener('input', () => {
  updateDetectBadge();
  inputWrap.classList.remove('invalid');
});
urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    handleBypass();
  }
});

// Click burst + press animation on every button
document.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('.btn, .mini-btn');
  if (btn && !btn.disabled) burst(btn, e);
});

// ---------- Init ----------
buildMarquee();
urlInput.focus();
loadHistory();

// =====================================================
// Main: bypass
// =====================================================
async function handleBypass() {
  const url = urlInput.value.trim();

  if (!url) {
    return showError({
      title: 'Link is empty',
      desc: 'Paste the link you want to bypass first.',
      field: true,
      actions: [{ label: 'Paste from clipboard', run: handlePaste }]
    });
  }

  if (!isValidUrl(url)) {
    return showError({
      title: 'That is not a valid link',
      desc: 'A link must start with http:// or https://, for example https://linkvertise.com/123/abc',
      field: true
    });
  }

  hideAll();
  setBusy(true);

  try {
    const response = await fetch(API_CONFIG.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });

    let data;
    try {
      data = await response.json();
    } catch (_) {
      return showError({
        title: 'Weird server response',
        desc: `The server sent something unreadable (HTTP ${response.status}).`,
        actions: [{ label: 'Try again', run: handleBypass }]
      });
    }

    if (data.success && data.direct) {
      bypassedUrl = data.direct;
      showResult(bypassedUrl);
      await saveToHistory(url, data.direct);
    } else {
      const unsupported = !isSupported(url);
      showError({
        type: unsupported ? 'warn' : 'error',
        title: unsupported ? 'This site may not be supported' : 'Bypass failed',
        desc: (data.error || 'The API could not bypass this link.') +
              (unsupported ? ' Check that the link is from a supported site.' : ''),
        actions: [{ label: 'Try again', run: handleBypass }]
      });
    }
  } catch (err) {
    console.error('Bypass error:', err);
    showError({
      title: 'Cannot reach the server',
      desc: 'Check your internet connection and try again.' + (err && err.message ? ` (${err.message})` : ''),
      actions: [{ label: 'Try again', run: handleBypass }]
    });
  } finally {
    setBusy(false);
  }
}

// =====================================================
// UI: busy / result / feedback
// =====================================================
function setBusy(busy) {
  loading.classList.toggle('hidden', !busy);
  bypassBtn.disabled = busy;
  bypassLabel.textContent = busy ? 'WORKING…' : 'BYPASS LINK →';

  clearInterval(loadingTimer);
  if (busy) {
    let i = 0;
    loadingText.textContent = LOADING_LINES[0];
    loadingTimer = setInterval(() => {
      i = (i + 1) % LOADING_LINES.length;
      loadingText.textContent = LOADING_LINES[i];
    }, 1800);
  }
}

function showResult(url) {
  resultUrl.textContent = url;
  resultSection.classList.remove('hidden');
  // restart entry animation
  resultSection.style.animation = 'none';
  void resultSection.offsetWidth;
  resultSection.style.animation = '';
  resultSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/**
 * Inline error / warning banner (no browser alert()).
 * opts: { title, desc, type: 'error' | 'warn', field: bool, actions: [{label, run}] }
 */
function showError({ title, desc, type = 'error', field = false, actions = [] }) {
  hideAll();

  errorBox.classList.toggle('warn', type === 'warn');
  errorIcon.textContent = type === 'warn' ? '?' : '!';
  errorTitle.textContent = title;
  errorDesc.textContent = desc;

  errorActions.innerHTML = '';
  actions.forEach((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = a.label;
    b.onclick = () => { dismissError(); a.run(); };
    errorActions.appendChild(b);
  });

  // restart animation so it shakes on every error
  errorBox.classList.remove('hidden', 'leaving');
  errorBox.style.animation = 'none';
  void errorBox.offsetWidth;
  errorBox.style.animation = '';

  if (field) {
    inputWrap.classList.add('invalid');
    inputWrap.classList.remove('shake');
    void inputWrap.offsetWidth;
    inputWrap.classList.add('shake');
    urlInput.focus();
  }
}

function dismissError() {
  if (errorBox.classList.contains('hidden')) return;
  errorBox.classList.add('leaving');
  setTimeout(() => {
    errorBox.classList.add('hidden');
    errorBox.classList.remove('leaving');
  }, 240);
}

function hideAll() {
  resultSection.classList.add('hidden');
  errorBox.classList.add('hidden');
  errorBox.classList.remove('leaving');
  inputWrap.classList.remove('invalid', 'shake');
}

function showToast(message, kind) {
  toast.textContent = message;
  toast.classList.toggle('error', kind === 'error');
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
}

function updateDetectBadge() {
  detectBadge.classList.toggle('hidden', !isSupported(urlInput.value.trim()));
}

// Small diamond burst on click
function burst(el, e) {
  const rect = el.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const colors = ['#ffd23f', '#ff6b9d', '#4cc9f0', '#3ddc84'];

  for (let i = 0; i < 6; i++) {
    const s = document.createElement('span');
    s.className = 'burst';
    const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.6;
    const dist = 34 + Math.random() * 26;
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    s.style.background = colors[i % colors.length];
    s.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
    s.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
    s.style.setProperty('--r', 90 + Math.random() * 180 + 'deg');
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(s);
    setTimeout(() => s.remove(), 600);
  }
}

// Running text (content is duplicated so the loop is seamless)
function buildMarquee() {
  const fill = (el, items) => {
    if (!el) return;
    const html = items.map((t) => `<span>${t}</span>`).join('');
    el.innerHTML = html.repeat(2);
    // make sure one half is wider than the screen
    while (el.scrollWidth / 2 < window.innerWidth && el.children.length < 80) el.innerHTML += html + html;
  };
  fill(document.querySelector('[data-marquee="top"]'), MARQUEE_TOP);
  fill(document.querySelector('[data-marquee="bottom"]'), MARQUEE_BOTTOM);
}

// =====================================================
// Clipboard
// =====================================================
async function handleCopy() {
  if (!bypassedUrl) return;
  try {
    await navigator.clipboard.writeText(bypassedUrl);
    copyBtn.textContent = 'COPIED ✓';
    copyBtn.classList.add('is-done');
    showToast('Link copied!');
    setTimeout(() => {
      copyBtn.textContent = 'COPY';
      copyBtn.classList.remove('is-done');
    }, 1800);
  } catch (err) {
    console.error('Copy error:', err);
    showToast('Copy failed. Select it manually.', 'error');
  }
}

async function handlePaste() {
  try {
    const text = (await navigator.clipboard.readText()).trim();
    if (!text) return showToast('Clipboard is empty', 'error');
    urlInput.value = text;
    inputWrap.classList.remove('invalid');
    updateDetectBadge();
    urlInput.focus();
    showToast('Pasted!');
  } catch (err) {
    console.error('Paste error:', err);
    showToast('Cannot read clipboard. Paste manually.', 'error');
  }
}

// =====================================================
// URL helpers
// =====================================================
function isValidUrl(string) {
  try {
    const url = new URL(string);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function isSupported(string) {
  try {
    const host = new URL(string).hostname.toLowerCase();
    return SUPPORTED_DOMAINS.some((d) => host === d || host.endsWith('.' + d));
  } catch (_) {
    return false;
  }
}

// =====================================================
// History
// =====================================================
async function saveToHistory(originalUrl, destinationUrl) {
  let history = storageGet();
  history = history.filter((item) => item.destinationUrl !== destinationUrl);
  history.unshift({ originalUrl, destinationUrl, timestamp: Date.now() });
  history = history.slice(0, MAX_HISTORY);
  storageSet(history);
  loadHistory();
}

function loadHistory() {
  const history = storageGet();

  if (history.length === 0) {
    historySection.classList.add('hidden');
    historyList.innerHTML = '';
    return;
  }

  historySection.classList.remove('hidden');
  historyList.innerHTML = '';

  history.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'history-item';
    row.title = 'Click to open';
    row.onclick = () => window.open(item.destinationUrl, '_blank', 'noopener');

    const original = document.createElement('div');
    original.className = 'history-item-original';
    original.textContent = item.originalUrl;

    const dest = document.createElement('div');
    dest.className = 'history-item-destination';
    dest.textContent = item.destinationUrl;

    const time = document.createElement('span');
    time.className = 'history-item-time';
    time.textContent = getTimeAgo(item.timestamp);

    row.append(original, dest, time);
    historyList.appendChild(row);
  });
}

function clearHistory() {
  storageSet([]);
  historySection.classList.add('hidden');
  historyList.innerHTML = '';
  showToast('History cleared');
}

function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);

  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hrs ago`;
  return `${Math.floor(seconds / 86400)} days ago`;
}
