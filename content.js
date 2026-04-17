(() => {
  'use strict';

  const VIDEO_SELECTORS = [
    'ytd-rich-item-renderer',
    'ytd-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-playlist-video-renderer',
    'ytd-reel-item-renderer',
    'ytd-rich-grid-slim-media',
    'ytd-compact-radio-renderer',
    'ytd-radio-renderer',
    'ytd-shelf-renderer',
    'ytd-reel-video-renderer',
    'ytm-shorts-lockup-view-model',
    'ytd-movie-renderer',
    'yt-lockup-view-model'
  ];

  const TITLE_SELECTORS = [
    '#video-title',
    'a#video-title-link',
    'yt-formatted-string#video-title',
    'h3 a',
    'span#video-title',
    '.yt-lockup-metadata-view-model-wiz__title',
    '.shortsLockupViewModelHostMetadataTitle',
    'h3.shortsLockupViewModelHostOutsideMetadataTitle'
  ];

  const CHANNEL_SELECTORS = [
    'ytd-channel-name #text a',
    'ytd-channel-name a',
    'ytd-channel-name yt-formatted-string',
    '#channel-name #text',
    '#channel-name a',
    '#channel-name',
    '#text.ytd-channel-name',
    '.ytd-channel-name',
    '.yt-content-metadata-view-model-wiz__metadata-row a',
    '.yt-content-metadata-view-model-wiz__metadata-row',
    '.shortsLockupViewModelHostMetadataSubhead',
    'ytd-video-meta-block #byline',
    '#byline'
  ];

  const CHANNEL_LINK_PATTERN = /^\/(@|channel\/|c\/|user\/)/;

  const state = {
    enabled: true,
    titleKeywords: [],
    channelKeywords: [],
    caseSensitive: false,
    wholeWord: false,
    hideMode: 'remove',
    countedKeys: new Set(),
    pendingReport: 0,
    reportTimer: null
  };

  loadSettings().then(() => {
    runInitialScan();
    observeDOM();
    observeNavigation();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let changed = false;
    for (const key of ['enabled', 'titleKeywords', 'channelKeywords', 'caseSensitive', 'wholeWord', 'hideMode']) {
      if (changes[key]) {
        state[key] = changes[key].newValue ?? state[key];
        changed = true;
      }
    }
    if (changed) rescanAll();
  });

  async function loadSettings() {
    const stored = await chrome.storage.local.get([
      'enabled', 'titleKeywords', 'channelKeywords', 'caseSensitive', 'wholeWord', 'hideMode'
    ]);
    state.enabled = stored.enabled !== false;
    state.titleKeywords = Array.isArray(stored.titleKeywords) ? stored.titleKeywords : [];
    state.channelKeywords = Array.isArray(stored.channelKeywords) ? stored.channelKeywords : [];
    state.caseSensitive = !!stored.caseSensitive;
    state.wholeWord = !!stored.wholeWord;
    state.hideMode = stored.hideMode === 'blur' ? 'blur' : 'remove';
  }

  function runInitialScan() {
    if (document.body) scanAll();
    else document.addEventListener('DOMContentLoaded', scanAll, { once: true });
  }

  function observeDOM() {
    const observer = new MutationObserver(throttle(() => scanAll(), 250));
    const start = () => {
      if (!document.body) return false;
      observer.observe(document.body, { childList: true, subtree: true });
      return true;
    };
    if (!start()) {
      const wait = setInterval(() => { if (start()) clearInterval(wait); }, 200);
    }
  }

  function observeNavigation() {
    window.addEventListener('yt-navigate-finish', () => setTimeout(scanAll, 300));
    window.addEventListener('yt-page-data-updated', () => setTimeout(scanAll, 300));
  }

  function scanAll() {
    if (!state.enabled) {
      restoreAll();
      return;
    }
    const selector = VIDEO_SELECTORS.join(',');
    const nodes = document.querySelectorAll(selector);
    let blocked = 0;
    for (const node of nodes) {
      if (processNode(node)) blocked++;
    }
    if (blocked > 0) reportBlocked(blocked);
  }

  function rescanAll() {
    restoreAll();
    scanAll();
  }

  function restoreAll() {
    const hidden = document.querySelectorAll('[data-yvf-hidden]');
    hidden.forEach(el => {
      el.removeAttribute('data-yvf-hidden');
      el.removeAttribute('data-yvf-reason');
    });
  }

  function processNode(node) {
    if (!node || !node.isConnected) return false;

    const title = extractText(node, TITLE_SELECTORS);
    const channel = extractChannel(node);
    if (!title && !channel) return false;

    const titleMatch = matchKeyword(title, state.titleKeywords);
    const channelMatch = matchKeyword(channel, state.channelKeywords);

    if (titleMatch || channelMatch) {
      const reason = titleMatch ? `title:${titleMatch}` : `channel:${channelMatch}`;
      const alreadyHidden = node.getAttribute('data-yvf-hidden') === state.hideMode
        && node.getAttribute('data-yvf-reason') === reason;
      if (!alreadyHidden) {
        node.setAttribute('data-yvf-hidden', state.hideMode);
        node.setAttribute('data-yvf-reason', reason);
      }
      const key = getNodeKey(node, title, channel);
      if (!state.countedKeys.has(key)) {
        state.countedKeys.add(key);
        return true;
      }
      return false;
    }

    if (node.hasAttribute('data-yvf-hidden')) {
      node.removeAttribute('data-yvf-hidden');
      node.removeAttribute('data-yvf-reason');
    }
    return false;
  }

  function getNodeKey(node, title, channel) {
    const link = node.querySelector('a[href*="/watch?v="], a[href*="/shorts/"]');
    if (link) {
      const href = link.getAttribute('href') || '';
      const vMatch = href.match(/[?&]v=([^&]+)/);
      if (vMatch) return `v:${vMatch[1]}`;
      const sMatch = href.match(/\/shorts\/([^/?#]+)/);
      if (sMatch) return `s:${sMatch[1]}`;
      return `h:${href}`;
    }
    return `t:${(title || '').slice(0, 80)}|c:${(channel || '').slice(0, 40)}`;
  }

  function extractText(node, selectors) {
    for (const sel of selectors) {
      const found = node.querySelector(sel);
      if (found) {
        const text = (found.textContent || found.getAttribute('title') || found.getAttribute('aria-label') || '').trim();
        if (text) return text;
      }
    }
    return '';
  }

  function extractChannel(node) {
    for (const sel of CHANNEL_SELECTORS) {
      const found = node.querySelector(sel);
      if (!found) continue;
      const text = cleanChannelText(found.textContent);
      if (text) return text;
    }
    const links = node.querySelectorAll('a[href]');
    for (const a of links) {
      const href = a.getAttribute('href') || '';
      if (!CHANNEL_LINK_PATTERN.test(href)) continue;
      const text = cleanChannelText(a.textContent)
        || cleanChannelText(a.getAttribute('aria-label'));
      if (text) return text;
    }
    return '';
  }

  function cleanChannelText(raw) {
    if (!raw) return '';
    let s = String(raw).replace(/\s+/g, ' ').trim();
    s = s.replace(/\s*[·•]\s*.*$/, '');
    return s.trim();
  }

  function matchKeyword(text, keywords) {
    if (!text || !keywords || keywords.length === 0) return null;
    const haystack = state.caseSensitive ? text : text.toLowerCase();
    for (const raw of keywords) {
      if (!raw) continue;
      const needle = state.caseSensitive ? raw : raw.toLowerCase();
      if (state.wholeWord) {
        const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}([^\\p{L}\\p{N}]|$)`, state.caseSensitive ? 'u' : 'iu');
        if (re.test(text)) return raw;
      } else if (haystack.includes(needle)) {
        return raw;
      }
    }
    return null;
  }

  function reportBlocked(count) {
    state.sessionBlocked += count;
    state.pendingReport += count;
    if (state.reportTimer) return;
    state.reportTimer = setTimeout(() => {
      const send = state.pendingReport;
      state.pendingReport = 0;
      state.reportTimer = null;
      if (send > 0) {
        try {
          chrome.runtime.sendMessage({ type: 'incrementBlocked', count: send }).catch(() => {});
        } catch (_) { /* ignore */ }
      }
    }, 1000);
  }

  function throttle(fn, wait) {
    let last = 0;
    let timer = null;
    return function () {
      const now = Date.now();
      const remaining = wait - (now - last);
      if (remaining <= 0) {
        last = now;
        fn();
      } else if (!timer) {
        timer = setTimeout(() => {
          last = Date.now();
          timer = null;
          fn();
        }, remaining);
      }
    };
  }
})();
