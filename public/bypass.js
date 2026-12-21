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

// Sites shown in the "Works with" section
const SITE_NAMES = [
  'Linkvertise', 'Work.ink', 'Lootlabs', 'Platoboost', 'Pandadevelopment', 'Rekonise', 'Mboost',
  'Sub2Unlock', 'Sub4Unlock', 'Socialwolvez', 'Hydrogen', 'Codex', 'Violated', 'Blox-script',
  'Admaven', 'Arolinks', 'Linkunlocker', 'Shrtfly', 'Yorurl', 'Robloxscripts', 'Pasterso', 'Linkzy', '+ more'
];
const CHIP_COLORS = ['#ffd23f', '#ff6b9d', '#4cc9f0', '#3ddc84', '#ffffff', '#ff9f1c'];

// ---------- Sound effects (Web Audio, generated in code, no audio files) ----------
const sfx = (() => {
  let ctx = null;
  const MASTER = 0.16;

  function unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (_) { ctx = null; }
    return ctx;
  }

  // one oscillator note: freq (Hz) -> optional slide target, duration (s), start offset (s)
  function tone(freq, dur, { type = 'square', slide, vol = 1, at = 0 } = {}) {
    if (!unlock()) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(MASTER * vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  return {
    unlock,
    click()   { tone(540, 0.07, { slide: 300, vol: 0.9 }); },
    start()   { tone(220, 0.28, { type: 'sawtooth', slide: 880, vol: 0.7 }); },
    success() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'square', at: i * 0.08, vol: 0.85 }));
                tone(1047, 0.35, { type: 'triangle', at: 0.34, vol: 1 }); },
    error()   { tone(190, 0.18, { type: 'sawtooth', slide: 120, vol: 1 });
                tone(150, 0.26, { type: 'sawtooth', slide: 90, at: 0.15, vol: 1 }); },
    pop()     { tone(700, 0.09, { type: 'sine', slide: 1100, vol: 1.2 }); },
    clear()   { tone(500, 0.1, { slide: 250, vol: 0.9 }); tone(330, 0.14, { slide: 160, at: 0.08, vol: 0.9 }); },
    dismiss() { tone(420, 0.08, { type: 'triangle', slide: 220, vol: 1 }); }
  };
})();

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
const resultPlaceholder = $('result-placeholder');
const historyEmpty    = $('history-empty');
const chipsBox        = $('chips');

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
  sfx.unlock();
  const target = e.target.closest('.btn, .mini-btn, .alert-close, .alert-actions button, .history-item');
  if (!target || target.disabled) return;
  sfx.click();
  if (target.matches('.btn, .mini-btn')) burst(target, e);
});

// ---------- Init ----------
buildMarquee();
buildChips();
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
  sfx.start();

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
      sfx.success();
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
  resultPlaceholder.classList.add('hidden');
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
  sfx.error();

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
  sfx.dismiss();
  errorBox.classList.add('leaving');
  setTimeout(() => {
    errorBox.classList.add('hidden');
    errorBox.classList.remove('leaving');
  }, 240);
}

function hideAll() {
  resultSection.classList.add('hidden');
  resultPlaceholder.classList.remove('hidden');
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

// "Works with" chips
function buildChips() {
  if (!chipsBox) return;
  SITE_NAMES.forEach((name, i) => {
    const c = document.createElement('span');
    c.className = 'chip';
    c.textContent = name;
    c.style.background = CHIP_COLORS[i % CHIP_COLORS.length];
    c.style.animationDelay = (i * 0.03) + 's';
    chipsBox.appendChild(c);
  });
}

// =====================================================
// Clipboard
// =====================================================
async function handleCopy() {
  if (!bypassedUrl) return;
  try {
    await navigator.clipboard.writeText(bypassedUrl);
    sfx.pop();
    copyBtn.textContent = 'COPIED ✓';
    copyBtn.classList.add('is-done');
    showToast('Link copied!');
    setTimeout(() => {
      copyBtn.textContent = 'COPY';
      copyBtn.classList.remove('is-done');
    }, 1800);
  } catch (err) {
    console.error('Copy error:', err);
    sfx.error();
    showToast('Copy failed. Select it manually.', 'error');
  }
}

async function handlePaste() {
  try {
    const text = (await navigator.clipboard.readText()).trim();
    if (!text) { sfx.error(); return showToast('Clipboard is empty', 'error'); }
    urlInput.value = text;
    inputWrap.classList.remove('invalid');
    updateDetectBadge();
    urlInput.focus();
    sfx.pop();
    showToast('Pasted!');
  } catch (err) {
    console.error('Paste error:', err);
    sfx.error();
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

  historyList.innerHTML = '';
  historyEmpty.classList.toggle('hidden', history.length > 0);
  clearHistoryBtn.classList.toggle('hidden', history.length === 0);
  if (history.length === 0) return;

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
  loadHistory();
  sfx.clear();
  showToast('History cleared');
}

function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);

  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hrs ago`;
  return `${Math.floor(seconds / 86400)} days ago`;
}
