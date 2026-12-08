(() => {
  'use strict';

  const data = window.COMPONENTS_DATA;
  if (!data) {
    console.error('COMPONENTS_DATA not loaded');
    return;
  }

  const bySlug = new Map(data.items.map((it) => [it.slug, it]));
  const sectionsById = new Map(data.sections.map((s) => [s.id, s]));

  // DOM
  const brandHomeLink = document.getElementById('brandHomeLink');
  const totalBadge = document.getElementById('totalBadge');
  const pillsEl = document.getElementById('categoryPills');
  const sectionBar = document.getElementById('sectionBar');
  const backToSectionsBtn = document.getElementById('backToSectionsBtn');
  const sectionHeading = document.getElementById('sectionHeading');
  const sectionSub = document.getElementById('sectionSub');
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
  let activeSection = 'all'; // 'all' (shows 15 section cards) or a sectionId
  let query = '';
  let currentItem = null;
  let modalMode = 'preview';
  let viewport = 'desktop';
  let previewTheme = 'light';
  let currentCodeText = '';
  let toastTimer = null;

  if (totalBadge) totalBadge.textContent = String(data.items.length);

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function extractSnippet(it) {
    if (it.files && it.files[0] && it.files[0].name === 'component.html') {
      return it.files[0].content;
    }
    const m = it.fullHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (!m) return it.fullHtml.trim();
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

  function syncAllMiniFramesTheme(theme) {
    gridEl.querySelectorAll('.mini-frame-box iframe').forEach((ifr) => {
      try {
        const docEl = ifr.contentDocument && ifr.contentDocument.documentElement;
        if (docEl) docEl.setAttribute('data-bs-theme', theme);
      } catch (_) {}
    });
  }

  function applySiteTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('ui-components-theme', theme);
    } catch (_) {}
    if (themeIconSun && themeIconMoon) {
      themeIconSun.classList.toggle('hidden', theme !== 'dark');
      themeIconMoon.classList.toggle('hidden', theme === 'dark');
    }
    syncAllMiniFramesTheme(theme);
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem('ui-components-theme');
    } catch (_) {}
    const initial =
      saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applySiteTheme(initial);
  }

  // Scale mini-preview iframes cleanly to fit card width
  function scaleMiniFrames() {
    const siteTheme = document.documentElement.getAttribute('data-theme') || 'light';
    gridEl.querySelectorAll('.mini-frame-box').forEach((box) => {
      const ifr = box.querySelector('iframe');
      if (!ifr) return;
      const boxW = box.clientWidth;
      const boxH = box.clientHeight;
      if (!boxW || !boxH) return;
      const targetW = Number(box.dataset.scaleWidth || 1080);
      const scale = boxW / targetW;
      const targetH = Math.ceil(boxH / scale);
      ifr.style.width = `${targetW}px`;
      ifr.style.height = `${targetH}px`;
      ifr.style.transform = `scale(${scale})`;

      if (!ifr.dataset.themed) {
        ifr.addEventListener('load', () => {
          try {
            const docEl = ifr.contentDocument && ifr.contentDocument.documentElement;
            if (docEl) {
              const curTheme = document.documentElement.getAttribute('data-theme') || siteTheme;
              docEl.setAttribute('data-bs-theme', curTheme);
            }
          } catch (_) {}
        });
        ifr.dataset.themed = '1';
      }
    });
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scaleMiniFrames) : null;
  if (ro && gridEl) ro.observe(gridEl);

  function renderPills() {
    const counts = new Map();
    data.items.forEach((it) => {
      counts.set(it.sectionId, (counts.get(it.sectionId) || 0) + 1);
    });

    const items = [
      { id: 'all', title: 'All Sections', count: data.sections.length },
      ...data.sections.map((s) => ({
        id: s.id,
        title: s.title,
        count: counts.get(s.id) || 0,
      })),
    ];

    pillsEl.innerHTML = items
      .map(
        (p) => `
      <button type="button" class="pill ${activeSection === p.id ? 'active' : ''}" data-sec="${esc(p.id)}">
        <span>${esc(p.title)}</span>
        <span class="pill-num">${p.count}</span>
      </button>`
      )
      .join('');
  }

  function renderView() {
    const q = query.trim().toLowerCase();

    // Case 1: Overview of all 15 sections (when no section selected and no search query)
    if (activeSection === 'all' && !q) {
      sectionBar.classList.add('hidden');
      emptyEl.classList.add('hidden');
      gridEl.classList.remove('hidden');

      const counts = new Map();
      data.items.forEach((it) => counts.set(it.sectionId, (counts.get(it.sectionId) || 0) + 1));

      resultMetaEl.textContent = `${data.sections.length} component sections · ${data.items.length} total items`;

      gridEl.innerHTML = data.sections
        .map((sec) => {
          const count = counts.get(sec.id) || 0;
          return `
          <article class="card section-card" data-open-sec="${esc(sec.id)}" tabindex="0" role="button" aria-label="Open ${esc(sec.title)} section">
            <div class="card-thumb">
              <img src="${esc(sec.thumb)}" alt="${esc(sec.title)} preview" loading="lazy">
            </div>
            <div class="card-body">
              <div class="card-head">
                <h2 class="card-title">${esc(sec.title)}</h2>
                <span class="card-tag">${count}</span>
              </div>
              <p class="card-desc">${esc(sec.description)}</p>
              <div class="section-card-meta">
                <span>${count} separated ${count === 1 ? 'item' : 'items'}</span>
                <span class="section-card-arrow">Open →</span>
              </div>
            </div>
          </article>`;
        })
        .join('');
      return;
    }

    // Case 2: Inside a specific section OR global search across separated items
    const secObj = activeSection !== 'all' ? sectionsById.get(activeSection) : null;
    if (secObj && !q) {
      sectionBar.classList.remove('hidden');
      sectionHeading.textContent = secObj.title;
      sectionSub.textContent = secObj.description;
    } else if (secObj && q) {
      sectionBar.classList.remove('hidden');
      sectionHeading.textContent = `${secObj.title} — Search`;
      sectionSub.textContent = `Filtering within ${secObj.title}`;
    } else {
      sectionBar.classList.add('hidden');
    }

    const list = data.items.filter((it) => {
      if (activeSection !== 'all' && it.sectionId !== activeSection) return false;
      if (!q) return true;
      const sTitle = (sectionsById.get(it.sectionId)?.title || '').toLowerCase();
      return (
        it.name.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q) ||
        sTitle.includes(q) ||
        it.slug.toLowerCase().includes(q)
      );
    });

    resultMetaEl.textContent = secObj
      ? `${list.length} ${list.length === 1 ? 'component' : 'components'} in ${secObj.title}`
      : `${list.length} matching components`;

    emptyEl.classList.toggle('hidden', list.length > 0);
    gridEl.classList.toggle('hidden', list.length === 0);

    gridEl.innerHTML = list
      .map((it) => {
        const sTitle = sectionsById.get(it.sectionId)?.title || it.sectionId;
        const thumbMarkup =
          it.previewMode === 'iframe'
            ? `<div class="mini-frame-box" data-scale-width="${it.scaleWidth || 1080}">
                 <iframe src="${esc(it.previewUrl)}" loading="lazy" tabindex="-1" title="${esc(it.name)} mini preview"></iframe>
               </div>`
            : `<img src="${esc(it.thumb)}" srcset="${esc(it.thumb)}, ${esc(it.thumb2x)} 2x" alt="${esc(it.name)}" loading="lazy">`;

        return `
        <article class="card">
          <div class="card-thumb" data-preview="${esc(it.slug)}" tabindex="0" role="button" aria-label="Preview ${esc(it.name)}">
            ${thumbMarkup}
          </div>
          <div class="card-body">
            <div class="card-head">
              <h2 class="card-title">${esc(it.name)}</h2>
              <span class="card-tag">${esc(it.rtl ? 'RTL' : sTitle)}</span>
            </div>
            <p class="card-desc">${esc(it.description)}</p>
            <div class="card-actions">
              <button type="button" class="btn btn-primary" data-preview="${esc(it.slug)}">Preview</button>
              <button type="button" class="btn btn-ghost" data-copy="${esc(it.slug)}">Copy HTML</button>
            </div>
          </div>
        </article>`;
      })
      .join('');

    requestAnimationFrame(scaleMiniFrames);
  }

  function selectSection(secId, updateHash = true) {
    activeSection = sectionsById.has(secId) ? secId : 'all';
    renderPills();
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (updateHash && window.history && window.history.replaceState) {
      if (activeSection === 'all') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } else {
        window.history.replaceState(null, '', `#section=${encodeURIComponent(activeSection)}`);
      }
    }
  }

  // Modal helpers
  function syncModalIframeTheme() {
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
    syncModalIframeTheme();
  }

  function renderCode(it, tabId = 'full') {
    const tabs = [
      { id: 'full', label: 'Full HTML', content: it.fullHtml },
      { id: 'snippet', label: 'Snippet', content: extractSnippet(it) },
      ...it.files.map((f, i) => ({ id: `f-${i}`, label: f.name, content: f.content })),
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
    const it = bySlug.get(slug);
    if (!it) return;
    currentItem = it;

    modalTitle.textContent = it.name;
    modalCat.textContent = sectionsById.get(it.sectionId)?.title || it.sectionId;
    modalOpenLink.href = it.previewUrl;

    const siteTheme = document.documentElement.getAttribute('data-theme') || 'light';
    setPreviewTheme(siteTheme);
    setViewport('desktop');
    setModalMode('preview');
    renderCode(it, 'full');

    previewIframe.src = it.previewUrl;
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
    if (window.history && window.history.replaceState) {
      if (activeSection !== 'all') {
        window.history.replaceState(null, '', `#section=${encodeURIComponent(activeSection)}`);
      } else {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
  }

  // Events
  document.addEventListener('click', (e) => {
    const openSecCard = e.target.closest('[data-open-sec]');
    if (openSecCard) {
      selectSection(openSecCard.getAttribute('data-open-sec'));
      return;
    }

    const secPill = e.target.closest('[data-sec]');
    if (secPill) {
      selectSection(secPill.getAttribute('data-sec'));
      return;
    }

    const prevBtn = e.target.closest('[data-preview]');
    if (prevBtn) {
      openModal(prevBtn.getAttribute('data-preview'));
      return;
    }

    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      const it = bySlug.get(copyBtn.getAttribute('data-copy'));
      if (it) {
        copyText(it.fullHtml, copyBtn, 'Copied!');
        showToast(`Copied "${it.name}" HTML`);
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
    if (ctabBtn && currentItem) {
      renderCode(currentItem, ctabBtn.getAttribute('data-ctab'));
      return;
    }

    if (e.target === modalEl) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.matches('.section-card[data-open-sec]') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      selectSection(e.target.getAttribute('data-open-sec'));
      return;
    }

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

  brandHomeLink.addEventListener('click', (e) => {
    e.preventDefault();
    query = '';
    searchInput.value = '';
    selectSection('all');
  });

  backToSectionsBtn.addEventListener('click', () => {
    query = '';
    searchInput.value = '';
    selectSection('all');
  });

  searchInput.addEventListener('input', (e) => {
    query = e.target.value;
    renderView();
  });

  resetBtn.addEventListener('click', () => {
    query = '';
    searchInput.value = '';
    selectSection('all');
  });

  themeToggleBtn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applySiteTheme(cur === 'dark' ? 'light' : 'dark');
  });

  previewIframe.addEventListener('load', syncModalIframeTheme);
  modalCloseBtn.addEventListener('click', closeModal);

  modalCopyHtmlBtn.addEventListener('click', () => {
    if (!currentItem) return;
    copyText(currentItem.fullHtml, modalCopyHtmlBtn, 'Copied!');
    showToast(`Copied "${currentItem.name}" full HTML`);
  });

  modalCopySnippetBtn.addEventListener('click', () => {
    if (!currentItem) return;
    copyText(extractSnippet(currentItem), modalCopySnippetBtn, 'Copied!');
    showToast(`Copied "${currentItem.name}" snippet`);
  });

  modalCopyFileBtn.addEventListener('click', () => {
    if (!currentCodeText) return;
    copyText(currentCodeText, modalCopyFileBtn, 'Copied!');
    showToast('Copied file contents');
  });

  // Init
  initTheme();
  const hash = window.location.hash;
  const secMatch = hash.match(/^#section=([a-z0-9-]+)$/i);
  const prevMatch = hash.match(/^#preview=([a-z0-9-]+)$/i);

  if (secMatch && sectionsById.has(secMatch[1])) {
    activeSection = secMatch[1];
  } else if (prevMatch && bySlug.has(prevMatch[1])) {
    activeSection = bySlug.get(prevMatch[1]).sectionId;
  }

  renderPills();
  renderView();

  if (prevMatch && bySlug.has(prevMatch[1])) {
    openModal(prevMatch[1]);
  }
})();
