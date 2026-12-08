(() => {
  'use strict';

  const data = window.BOOTSTRAP_EXAMPLES_DATA;
  if (!data) {
    console.error('BOOTSTRAP_EXAMPLES_DATA not loaded');
    return;
  }

  const bySlug = new Map(data.examples.map((ex) => [ex.slug, ex]));

  // DOM
  const pillsEl = document.getElementById('categoryPills');
  const gridEl = document.getElementById('templatesGrid');
  const emptyEl = document.getElementById('emptyState');
  const searchInput = document.getElementById('searchInput');
  const resultMetaEl = document.getElementById('resultMeta');
  const resetBtn = document.getElementById('resetBtn');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIconSun = document.getElementById('themeIconSun');
  const themeIconMoon = document.getElementById('themeIconMoon');

  // Preview Modal DOM
  const modalEl = document.getElementById('previewModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalCat = document.getElementById('modalCat');
  const previewStage = document.getElementById('previewStage');
  const frameWrap = document.getElementById('frameWrap');
  const previewIframe = document.getElementById('previewIframe');
  const codeWrap = document.getElementById('codeWrap');
  const codeTabsEl = document.getElementById('codeTabs');
  const codePreEl = document.getElementById('codePre');
  const modalCopyHtmlBtn = document.getElementById('modalCopyHtmlBtn');
  const modalCopySnippetBtn = document.getElementById('modalCopySnippetBtn');
  const modalCopyFileBtn = document.getElementById('modalCopyFileBtn');
  const modalOpenLink = document.getElementById('modalOpenLink');
  const modalCloseBtn = document.getElementById('modalCloseBtn');
  const toastEl = document.getElementById('toast');

  // State
  let activeCategory = 'all';
  let query = '';
  let currentEx = null;
  let modalMode = 'preview'; // 'preview' | 'code'
  let viewport = 'desktop'; // 'desktop' | 'mobile'
  let previewTheme = 'light'; // 'light' | 'dark'
  let currentCodeText = '';
  let toastTimer = null;

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function extractSnippet(ex) {
    const m = ex.fullHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (!m) return ex.fullHtml.trim();
    return m[1]
      .replace(/\s*<script[^>]*src="https:\/\/cdn\.jsdelivr\.net\/npm\/bootstrap@[^"]+"[^>]*><\/script>\s*/gi, '\n')
      .trim();
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function copyText(text, btn, label = 'Copied!') {
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (_) {
        ok = false;
      }
      document.body.removeChild(ta);
      return ok;
    };

    const done = () => {
      if (!btn) return;
      if (!btn.dataset.orig) btn.dataset.orig = btn.innerHTML;
      btn.textContent = label;
      btn.classList.add('btn-copied');
      clearTimeout(btn._t);
      btn._t = setTimeout(() => {
        btn.innerHTML = btn.dataset.orig;
        btn.classList.remove('btn-copied');
      }, 1500);
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => {
        if (fallback()) done();
      });
    } else if (fallback()) {
      done();
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(done).catch(() => {});
    }
  }

  // Site theme
  function applySiteTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('ui-templates-theme', theme);
    } catch (_) {}
    if (themeIconSun && themeIconMoon) {
      themeIconSun.classList.toggle('hidden', theme !== 'dark');
      themeIconMoon.classList.toggle('hidden', theme === 'dark');
    }
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem('ui-templates-theme');
    } catch (_) {}
    const initial =
      saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applySiteTheme(initial);
  }

  // Filter Pills
  function renderPills() {
    const counts = new Map();
    data.examples.forEach((ex) => {
      counts.set(ex.categoryId, (counts.get(ex.categoryId) || 0) + 1);
    });

    const items = [
      { id: 'all', title: 'All', count: data.examples.length },
      ...data.categories.map((c) => ({
        id: c.id,
        title: c.title,
        count: counts.get(c.id) || 0,
      })),
    ];

    pillsEl.innerHTML = items
      .map(
        (p) => `
      <button type="button" class="pill ${activeCategory === p.id ? 'active' : ''}" data-cat="${esc(p.id)}">
        <span>${esc(p.title)}</span>
        <span class="pill-num">${p.count}</span>
      </button>`
      )
      .join('');
  }

  // Grid
  function renderGrid() {
    const q = query.trim().toLowerCase();
    const list = data.examples.filter((ex) => {
      if (activeCategory !== 'all' && ex.categoryId !== activeCategory) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.description.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q) ||
        ex.slug.toLowerCase().includes(q)
      );
    });

    resultMetaEl.textContent = `${list.length} of ${data.examples.length} templates`;
    emptyEl.classList.toggle('hidden', list.length > 0);
    gridEl.classList.toggle('hidden', list.length === 0);

    gridEl.innerHTML = list
      .map(
        (ex) => `
      <article class="card">
        <div class="card-thumb" data-preview="${esc(ex.slug)}" tabindex="0" role="button" aria-label="Preview ${esc(ex.name)}">
          <img src="${esc(ex.thumb)}" srcset="${esc(ex.thumb)}, ${esc(ex.thumb2x)} 2x" alt="${esc(ex.name)}" loading="lazy">
        </div>
        <div class="card-body">
          <div class="card-head">
            <h2 class="card-title">${esc(ex.name)}</h2>
            <span class="card-tag">${esc(ex.rtl ? 'RTL' : ex.category)}</span>
          </div>
          <p class="card-desc">${esc(ex.description)}</p>
          <div class="card-actions">
            <button type="button" class="btn btn-primary" data-preview="${esc(ex.slug)}">Preview</button>
            <button type="button" class="btn btn-ghost" data-copy="${esc(ex.slug)}">Copy HTML</button>
          </div>
        </div>
      </article>`
      )
      .join('');
  }

  // Modal helpers
  function syncIframeTheme() {
    try {
      const docEl = previewIframe.contentDocument && previewIframe.contentDocument.documentElement;
      if (docEl) docEl.setAttribute('data-bs-theme', previewTheme);
    } catch (_) {}
  }

  function setModalMode(mode) {
    modalMode = mode;
    document.querySelectorAll('[data-mode]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-mode') === mode);
    });
    previewStage.classList.toggle('hidden', mode !== 'preview');
    codeWrap.classList.toggle('hidden', mode !== 'code');
  }

  function setViewport(vp) {
    viewport = vp;
    document.querySelectorAll('[data-vp]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-vp') === vp);
    });
    if (vp === 'mobile') {
      previewStage.classList.add('mobile-mode');
      frameWrap.style.width = '390px';
    } else {
      previewStage.classList.remove('mobile-mode');
      frameWrap.style.width = '100%';
    }
  }

  function setPreviewTheme(theme) {
    previewTheme = theme;
    document.querySelectorAll('[data-ptheme]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-ptheme') === theme);
    });
    syncIframeTheme();
  }

  function renderCode(ex, tabId = 'full') {
    const tabs = [
      { id: 'full', label: 'Full HTML', content: ex.fullHtml },
      { id: 'snippet', label: 'Snippet', content: extractSnippet(ex) },
      ...ex.files.map((f, i) => ({ id: `f-${i}`, label: f.name, content: f.content })),
    ];
    const active = tabs.find((t) => t.id === tabId) || tabs[0];
    currentCodeText = active.content;
    codeTabsEl.innerHTML = tabs
      .map(
        (t) =>
          `<button type="button" class="code-tab ${t.id === active.id ? 'active' : ''}" data-ctab="${esc(t.id)}">${esc(t.label)}</button>`
      )
      .join('');
    codePreEl.textContent = active.content;
  }

  function openModal(slug) {
    const ex = bySlug.get(slug);
    if (!ex) return;
    currentEx = ex;

    modalTitle.textContent = ex.name;
    modalCat.textContent = ex.category;
    modalOpenLink.href = ex.previewUrl;

    const siteTheme = document.documentElement.getAttribute('data-theme') || 'light';
    setPreviewTheme(siteTheme);
    setViewport('desktop');
    setModalMode('preview');
    renderCode(ex, 'full');

    previewIframe.src = ex.previewUrl;
    modalEl.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', `#preview=${encodeURIComponent(slug)}`);
    }
  }

  function closeModal() {
    modalEl.classList.add('hidden');
    previewIframe.src = 'about:blank';
    document.body.style.overflow = '';
    if (window.history && window.history.replaceState && window.location.hash.startsWith('#preview=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  // Events
  document.addEventListener('click', (e) => {
    const catBtn = e.target.closest('[data-cat]');
    if (catBtn) {
      activeCategory = catBtn.getAttribute('data-cat');
      renderPills();
      renderGrid();
      return;
    }

    const prevBtn = e.target.closest('[data-preview]');
    if (prevBtn) {
      openModal(prevBtn.getAttribute('data-preview'));
      return;
    }

    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      const ex = bySlug.get(copyBtn.getAttribute('data-copy'));
      if (ex) {
        copyText(ex.fullHtml, copyBtn, 'Copied!');
        showToast(`Copied "${ex.name}" HTML`);
      }
      return;
    }

    const modeBtn = e.target.closest('[data-mode]');
    if (modeBtn) {
      setModalMode(modeBtn.getAttribute('data-mode'));
      return;
    }

    const vpBtn = e.target.closest('[data-vp]');
    if (vpBtn) {
      setViewport(vpBtn.getAttribute('data-vp'));
      return;
    }

    const ptBtn = e.target.closest('[data-ptheme]');
    if (ptBtn) {
      setPreviewTheme(ptBtn.getAttribute('data-ptheme'));
      return;
    }

    const ctabBtn = e.target.closest('[data-ctab]');
    if (ctabBtn && currentEx) {
      renderCode(currentEx, ctabBtn.getAttribute('data-ctab'));
      return;
    }

    if (e.target === modalEl) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.matches('.card-thumb[data-preview]') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openModal(e.target.getAttribute('data-preview'));
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
      return;
    }

    if (e.key === 'Escape' && !modalEl.classList.contains('hidden')) {
      closeModal();
    }
  });

  searchInput.addEventListener('input', (e) => {
    query = e.target.value;
    renderGrid();
  });

  resetBtn.addEventListener('click', () => {
    activeCategory = 'all';
    query = '';
    searchInput.value = '';
    renderPills();
    renderGrid();
  });

  themeToggleBtn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applySiteTheme(cur === 'dark' ? 'light' : 'dark');
  });

  previewIframe.addEventListener('load', syncIframeTheme);
  modalCloseBtn.addEventListener('click', closeModal);

  modalCopyHtmlBtn.addEventListener('click', () => {
    if (!currentEx) return;
    copyText(currentEx.fullHtml, modalCopyHtmlBtn, 'Copied!');
    showToast(`Copied "${currentEx.name}" full HTML`);
  });

  modalCopySnippetBtn.addEventListener('click', () => {
    if (!currentEx) return;
    copyText(extractSnippet(currentEx), modalCopySnippetBtn, 'Copied!');
    showToast(`Copied "${currentEx.name}" snippet`);
  });

  modalCopyFileBtn.addEventListener('click', () => {
    if (!currentCodeText) return;
    copyText(currentCodeText, modalCopyFileBtn, 'Copied!');
    showToast('Copied file contents');
  });

  // Init
  initTheme();
  renderPills();
  renderGrid();

  const hashMatch = window.location.hash.match(/^#preview=([a-z0-9-]+)$/i);
  if (hashMatch && bySlug.has(hashMatch[1])) {
    openModal(hashMatch[1]);
  }
})();
