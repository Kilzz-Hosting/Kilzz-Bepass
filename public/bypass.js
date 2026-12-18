// =====================================================
// KeyBypass - main logic
// =====================================================

// ---------- Config ----------
// Web version: the request goes to our own server (server.js), which adds the API key
// and forwards it to KeyBypass. This avoids CORS errors and keeps the key private.
const API_CONFIG = {
  endpoint: '/api/bypass'
};

const MAX_HISTORY = 3;

// Supported domains (auto-detected from the active tab)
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
  // lootlabs
  'lootlabs.gg', 'loot-link.com', 'lootdest.org', 'free-content.pro', 'lootdest.com', 'bleleadersto.com',
  // Linkvertise
  'linkvertise.com', 'link-to.net', 'link-hub.net', 'link-target.org', 'link-target.net',
  // Admaven (lootlabs)
  'loot-link.com', 'lootdest.org', 'free-content.pro', 'lootdest.com', 'bleleadersto.com',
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

// ---------- State ----------
let bypassedUrl = '';
let toastTimer = null;
let errorTimer = null;

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);

const urlInput        = $('url-input');
const bypassBtn       = $('bypass-btn');
const bypassLabel     = bypassBtn.querySelector('.btn-label');
const pasteBtn        = $('paste-btn');
const detectBadge     = $('detect-badge');
const resultSection   = $('result-section');
const resultUrl       = $('result-url');
const copyBtn         = $('copy-btn');
const openBtn         = $('open-btn');
const loading         = $('loading');
const error           = $('error');
const historySection  = $('history-section');
const historyList     = $('history-list');
const clearHistoryBtn = $('clear-history-btn');
const toast           = $('toast');

// ---------- Environment helpers (works in extension & normal browser) ----------
const hasChrome = typeof chrome !== 'undefined';
const hasStorage = hasChrome && chrome.storage && chrome.storage.local;
const hasTabs = hasChrome && chrome.tabs;

function openTab(url) {
  if (hasTabs && chrome.tabs.create) chrome.tabs.create({ url });
  else window.open(url, '_blank', 'noopener');
}

async function storageGet() {
  if (hasStorage) {
    const res = await chrome.storage.local.get(['history']);
    return res.history || [];
  }
  try { return JSON.parse(localStorage.getItem('history') || '[]'); } catch { return []; }
}

async function storageSet(history) {
  if (hasStorage) return chrome.storage.local.set({ history });
  localStorage.setItem('history', JSON.stringify(history));
}

// ---------- Events ----------
bypassBtn.addEventListener('click', handleBypass);
copyBtn.addEventListener('click', handleCopy);
openBtn.addEventListener('click', () => bypassedUrl && openTab(bypassedUrl));
pasteBtn.addEventListener('click', handlePaste);
clearHistoryBtn.addEventListener('click', clearHistory);

urlInput.addEventListener('input', updateDetectBadge);
urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    handleBypass();
  }
});

// ---------- Init ----------
urlInput.focus();
loadHistory();
detectCurrentTab();

// =====================================================
// Main: bypass
// =====================================================
async function handleBypass() {
  const url = urlInput.value.trim();

  if (!url) return showError('Please enter a URL');
  if (!isValidUrl(url)) return showError('Please enter a valid URL');

  hideAll();
  setBusy(true);

  try {
    const response = await fetch(API_CONFIG.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url })
    });

    let data;
    try {
      data = await response.json();
    } catch (_) {
      return showError(`Server returned an invalid response (HTTP ${response.status})`);
    }

    if (data.success && data.direct) {
      bypassedUrl = data.direct;
      showResult(bypassedUrl);
      await saveToHistory(url, data.direct);
    } else {
      showError(data.error || 'Bypass failed. Please try again.');
    }
  } catch (err) {
    console.error('Bypass error:', err);
    showError(`Network error: ${err.message}. Check your internet connection or whether the server is running.`);
  } finally {
    setBusy(false);
  }
}

// =====================================================
// UI helpers
// =====================================================
function setBusy(busy) {
  loading.classList.toggle('hidden', !busy);
  bypassBtn.disabled = busy;
  bypassLabel.textContent = busy ? 'Bypassing…' : 'Bypass Link';
}

function showResult(url) {
  resultUrl.textContent = url;
  resultSection.classList.remove('hidden');
}

function showError(message) {
  error.textContent = message;
  error.classList.remove('hidden');
  clearTimeout(errorTimer);
  errorTimer = setTimeout(() => error.classList.add('hidden'), 4000);
}

function hideAll() {
  resultSection.classList.add('hidden');
  error.classList.add('hidden');
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
}

function updateDetectBadge() {
  detectBadge.classList.toggle('hidden', !isSupported(urlInput.value.trim()));
}

// =====================================================
// Clipboard
// =====================================================
function handleCopy() {
  if (!bypassedUrl) return;
  navigator.clipboard.writeText(bypassedUrl).then(() => {
    const original = copyBtn.innerHTML;
    copyBtn.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path d="M5 13L9 17L19 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      Copied!`;
    copyBtn.classList.add('copied');
    setTimeout(() => {
      copyBtn.innerHTML = original;
      copyBtn.classList.remove('copied');
    }, 2000);
  }).catch((err) => {
    console.error('Copy error:', err);
    showError('Failed to copy URL');
  });
}

async function handlePaste() {
  try {
    const text = (await navigator.clipboard.readText()).trim();
    if (!text) return showToast('Clipboard is empty');
    urlInput.value = text;
    updateDetectBadge();
    urlInput.focus();
  } catch (err) {
    console.error('Paste error:', err);
    showToast('Cannot read clipboard');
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

// Auto-fill from the current tab if it is a supported site
function detectCurrentTab() {
  if (!hasTabs || !chrome.tabs.query) return;
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const currentUrl = tabs && tabs[0] && tabs[0].url;
    if (currentUrl && isSupported(currentUrl)) {
      urlInput.value = currentUrl;
      updateDetectBadge();
    }
  });
}

// =====================================================
// History
// =====================================================
async function saveToHistory(originalUrl, destinationUrl) {
  try {
    let history = await storageGet();

    history = history.filter((item) => item.destinationUrl !== destinationUrl);
    history.unshift({ originalUrl, destinationUrl, timestamp: Date.now() });
    history = history.slice(0, MAX_HISTORY);

    await storageSet(history);
    loadHistory();
  } catch (err) {
    console.error('Error saving history:', err);
  }
}

async function loadHistory() {
  try {
    const history = await storageGet();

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
      row.onclick = () => openTab(item.destinationUrl);

      const original = document.createElement('div');
      original.className = 'history-item-original';
      original.textContent = item.originalUrl;

      const dest = document.createElement('div');
      dest.className = 'history-item-destination';
      dest.textContent = item.destinationUrl;

      const time = document.createElement('div');
      time.className = 'history-item-time';
      time.textContent = getTimeAgo(item.timestamp);

      row.append(original, dest, time);
      historyList.appendChild(row);
    });
  } catch (err) {
    console.error('Error loading history:', err);
  }
}

async function clearHistory() {
  try {
    await storageSet([]);
    historySection.classList.add('hidden');
    historyList.innerHTML = '';
  } catch (err) {
    console.error('Error clearing history:', err);
  }
}

function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);

  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hrs ago`;
  return `${Math.floor(seconds / 86400)} days ago`;
}
