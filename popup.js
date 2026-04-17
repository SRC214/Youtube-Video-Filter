(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const els = {
    toggleEnabled: $('toggleEnabled'),
    statToday: $('statToday'),
    statTotal: $('statTotal'),
    tabs: document.querySelectorAll('.tab'),
    panes: document.querySelectorAll('.pane'),
    inputTitle: $('inputTitle'),
    addTitle: $('addTitle'),
    listTitle: $('listTitle'),
    emptyTitle: $('emptyTitle'),
    inputChannel: $('inputChannel'),
    addChannel: $('addChannel'),
    listChannel: $('listChannel'),
    emptyChannel: $('emptyChannel'),
    caseSensitive: $('caseSensitive'),
    wholeWord: $('wholeWord'),
    hideModeInputs: document.querySelectorAll('input[name="hideMode"]'),
    btnExport: $('btnExport'),
    btnImport: $('btnImport'),
    fileImport: $('fileImport'),
    btnResetStats: $('btnResetStats'),
    btnClearAll: $('btnClearAll'),
    toast: $('toast')
  };

  const state = {
    enabled: true,
    titleKeywords: [],
    channelKeywords: [],
    caseSensitive: false,
    wholeWord: false,
    hideMode: 'remove',
    stats: { totalBlocked: 0, todayBlocked: 0, todayDate: '' }
  };

  init();

  async function init() {
    await loadFromStorage();
    bindEvents();
    render();

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.stats) {
        state.stats = changes.stats.newValue || state.stats;
        renderStats();
      }
    });
  }

  async function loadFromStorage() {
    const s = await chrome.storage.local.get(null);
    state.enabled = s.enabled !== false;
    state.titleKeywords = Array.isArray(s.titleKeywords) ? s.titleKeywords : [];
    state.channelKeywords = Array.isArray(s.channelKeywords) ? s.channelKeywords : [];
    state.caseSensitive = !!s.caseSensitive;
    state.wholeWord = !!s.wholeWord;
    state.hideMode = s.hideMode === 'blur' ? 'blur' : 'remove';
    state.stats = s.stats || state.stats;
  }

  async function save(partial) {
    Object.assign(state, partial);
    await chrome.storage.local.set(partial);
  }

  function bindEvents() {
    els.toggleEnabled.addEventListener('change', () => {
      save({ enabled: els.toggleEnabled.checked });
      toast(els.toggleEnabled.checked ? '已启用屏蔽' : '已暂停屏蔽');
    });

    els.tabs.forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    bindAdd(els.inputTitle, els.addTitle, 'titleKeywords');
    bindAdd(els.inputChannel, els.addChannel, 'channelKeywords');

    els.caseSensitive.addEventListener('change', () => save({ caseSensitive: els.caseSensitive.checked }));
    els.wholeWord.addEventListener('change', () => save({ wholeWord: els.wholeWord.checked }));
    els.hideModeInputs.forEach(r => {
      r.addEventListener('change', () => {
        if (r.checked) save({ hideMode: r.value });
      });
    });

    els.btnExport.addEventListener('click', exportConfig);
    els.btnImport.addEventListener('click', () => els.fileImport.click());
    els.fileImport.addEventListener('change', importConfig);

    els.btnResetStats.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'resetStats' }).catch(() => {});
      state.stats = { totalBlocked: 0, todayBlocked: 0, todayDate: '' };
      renderStats();
      toast('统计已清零');
    });

    els.btnClearAll.addEventListener('click', async () => {
      if (!confirm('确定清空所有标题与频道关键词？此操作不可撤销。')) return;
      await save({ titleKeywords: [], channelKeywords: [] });
      renderLists();
      toast('已清空所有关键词');
    });
  }

  function bindAdd(input, button, field) {
    const addAction = () => {
      const val = input.value.trim();
      if (!val) return;
      const list = state[field].slice();
      const exists = list.some(k => k.toLowerCase() === val.toLowerCase());
      if (exists) {
        toast('关键词已存在');
        input.value = '';
        return;
      }
      list.push(val);
      save({ [field]: list }).then(() => {
        input.value = '';
        renderLists();
        toast('已添加');
        input.focus();
      });
    };
    button.addEventListener('click', addAction);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addAction();
      }
    });
  }

  function switchTab(name) {
    els.tabs.forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    els.panes.forEach(p => p.classList.toggle('active', p.id === `pane-${name}`));
  }

  function render() {
    els.toggleEnabled.checked = state.enabled;
    els.caseSensitive.checked = state.caseSensitive;
    els.wholeWord.checked = state.wholeWord;
    els.hideModeInputs.forEach(r => { r.checked = r.value === state.hideMode; });
    renderLists();
    renderStats();
  }

  function renderStats() {
    els.statToday.textContent = state.stats?.todayBlocked || 0;
    els.statTotal.textContent = state.stats?.totalBlocked || 0;
  }

  function renderLists() {
    renderList(els.listTitle, els.emptyTitle, state.titleKeywords, 'titleKeywords');
    renderList(els.listChannel, els.emptyChannel, state.channelKeywords, 'channelKeywords');
  }

  function renderList(ul, emptyEl, items, field) {
    ul.innerHTML = '';
    if (!items || items.length === 0) {
      emptyEl.classList.add('show');
      return;
    }
    emptyEl.classList.remove('show');
    const frag = document.createDocumentFragment();
    items.forEach((kw, idx) => {
      const li = document.createElement('li');
      const text = document.createElement('span');
      text.className = 'text';
      text.textContent = kw;
      text.title = kw;
      const btn = document.createElement('button');
      btn.className = 'remove';
      btn.type = 'button';
      btn.textContent = '×';
      btn.title = '删除';
      btn.addEventListener('click', async () => {
        const next = state[field].slice();
        next.splice(idx, 1);
        await save({ [field]: next });
        renderLists();
        toast('已删除');
      });
      li.appendChild(text);
      li.appendChild(btn);
      frag.appendChild(li);
    });
    ul.appendChild(frag);
  }

  function exportConfig() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      enabled: state.enabled,
      titleKeywords: state.titleKeywords,
      channelKeywords: state.channelKeywords,
      caseSensitive: state.caseSensitive,
      wholeWord: state.wholeWord,
      hideMode: state.hideMode
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `youtube-filter-config-${todayStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('配置已导出');
  }

  function importConfig(evt) {
    const file = evt.target.files && evt.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result);
        const next = {
          enabled: typeof data.enabled === 'boolean' ? data.enabled : state.enabled,
          titleKeywords: Array.isArray(data.titleKeywords) ? dedupe(data.titleKeywords) : state.titleKeywords,
          channelKeywords: Array.isArray(data.channelKeywords) ? dedupe(data.channelKeywords) : state.channelKeywords,
          caseSensitive: !!data.caseSensitive,
          wholeWord: !!data.wholeWord,
          hideMode: data.hideMode === 'blur' ? 'blur' : 'remove'
        };
        await save(next);
        render();
        toast('配置已导入');
      } catch (e) {
        toast('导入失败：文件格式错误');
      } finally {
        els.fileImport.value = '';
      }
    };
    reader.readAsText(file);
  }

  function dedupe(arr) {
    const seen = new Set();
    const out = [];
    for (const v of arr) {
      if (typeof v !== 'string') continue;
      const s = v.trim();
      if (!s) continue;
      const key = s.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
    }
    return out;
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  }

  let toastTimer;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1600);
  }
})();
