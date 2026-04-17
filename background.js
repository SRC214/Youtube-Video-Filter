const DEFAULT_SETTINGS = {
  enabled: true,
  titleKeywords: [],
  channelKeywords: [],
  caseSensitive: false,
  wholeWord: false,
  hideMode: 'remove',
  stats: {
    totalBlocked: 0,
    todayBlocked: 0,
    todayDate: ''
  }
};

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get(null);
  const merged = { ...DEFAULT_SETTINGS, ...stored };
  if (!stored.stats) merged.stats = DEFAULT_SETTINGS.stats;
  await chrome.storage.local.set(merged);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'incrementBlocked') {
    incrementBlocked(msg.count || 1).then(sendResponse);
    return true;
  }
  if (msg.type === 'resetStats') {
    chrome.storage.local.set({
      stats: { totalBlocked: 0, todayBlocked: 0, todayDate: todayString() }
    }).then(() => sendResponse({ ok: true }));
    return true;
  }
});

async function incrementBlocked(count) {
  const { stats = DEFAULT_SETTINGS.stats } = await chrome.storage.local.get('stats');
  const today = todayString();
  const next = {
    totalBlocked: (stats.totalBlocked || 0) + count,
    todayBlocked: (stats.todayDate === today ? (stats.todayBlocked || 0) : 0) + count,
    todayDate: today
  };
  await chrome.storage.local.set({ stats: next });
  return next;
}

function todayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
