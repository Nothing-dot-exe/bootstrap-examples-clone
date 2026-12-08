(() => {
  'use strict';

  const data = window.BOOTSTRAP_EXAMPLES_DATA;
  if (!data) {
    console.error('BOOTSTRAP_EXAMPLES_DATA not loaded');
    return;
  }

  const examplesBySlug = new Map(data.examples.map((ex) => [ex.slug, ex]));

  // DOM references
  const categoriesRoot = document.getElementById('examplesCategoriesRoot');
  const startersGrid = document.getElementById('startersGrid');
  const startersSection = document.getElementById('startersSection');
  const filterPillsEl = document.getElementById('categoryFilterPills');
  const searchInput = document.getElementById('templateSearchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const resultsCountEl = document.getElementById('resultsCountLabel');
  const emptyStateEl = document.getElementById('emptySearchState');
  const resetFiltersBtn = document.getElementById('resetFiltersBtn');

  // Search modal DOM
  const searchDialogEl = document.getElementById('bdSearchDialog');
  const searchDialogInput = document.getElementById('bdSearchDialog-input');
  const searchDialogResults = document.getElementById('bdSearchDialogResults');

  // Preview modal DOM
  const previewModalEl = document.getElementById('previewModal');
  const previewModal = previewModalEl ? new bootstrap.Modal(previewModalEl) : null;
  const previewTitleEl = document.getElementById('previewModalTitle');
  const previewCategoryBadge = document.getElementById('previewCategoryBadge');
  const previewRtlBadge = document.getElementById('previewRtlBadge');
  const previewStageEl = document.getElementById('previewStage');
  const previewFrameShell = document.getElementById('previewFrameShell');
  const previewIframe = document.getElementById('previewIframe');
  const previewViewportLabel = document.getElementById('previewViewportLabel');
  const codeStageEl = document.getElementById('codeStage');
  const codeFileTabsEl = document.getElementById('codeFileTabs');
  const codePreEl = document.getElementById('codePre');
  const codeMetaEl = document.getElementById('codeMetaLabel');
  const copyCurrentCodeBtn = document.getElementById('copyCurrentCodeBtn');
  const modalCopyFullBtn = document.getElementById('modalCopyFullBtn');
  const modalCopySnippetBtn = document.getElementById('modalCopySnippetBtn');
  const modalDownloadBtn = document.getElementById('modalDownloadBtn');
  const modalOpenTabBtn = document.getElementById('modalOpenTabBtn');
  const reloadPreviewBtn = document.getElementById('reloadPreviewBtn');

  // Toast DOM
  const copyToastEl = document.getElementById('copyToast');
  const copyToastBody = document.getElementById('copyToastBody');
  const copyToast = copyToastEl ? new bootstrap.Toast(copyToastEl, { delay: 2400 }) : null;

  // State
  let activeCategory = 'all';
  let searchQuery = '';
  let currentExample = null;
  let currentMode = 'preview'; // 'preview' | 'code'
  let currentViewport = '100%'; // '100%' | '768px' | '375px'
  let currentPreviewTheme = 'auto'; // 'auto' | 'light' | 'dark'
  let currentCodeTabId = 'full';
  let currentCodeText = '';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function extractBodySnippet(ex) {
    const match = ex.fullHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (!match) return ex.fullHtml.trim();
    let body = match[1];
    body = body.replace(/\s*<script[^>]*src="https:\/\/cdn\.jsdelivr\.net\/npm\/bootstrap@[^"]+"[^>]*><\/script>\s*/gi, '\n');
    return body.trim();
  }

  function showToast(message) {
    if (!copyToast || !copyToastBody) return;
    copyToastBody.textContent = message;
    copyToast.show();
  }

  function copyToClipboard(text, triggerBtn, feedbackLabel = 'Copied!') {
    const fallbackCopy = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(ta);
      return ok;
    };

    const indicateSuccess = () => {
      if (triggerBtn) {
        if (!triggerBtn.dataset.origHtml) {
          triggerBtn.dataset.origHtml = triggerBtn.innerHTML;
        }
        triggerBtn.innerHTML = `<svg class="bi me-1" width="14" height="14" fill="currentColor" aria-hidden="true"><use href="#check2"></use></svg>${escapeHtml(feedbackLabel)}`;
        triggerBtn.classList.add('btn-success', 'text-white');
        triggerBtn.classList.remove('btn-outline-secondary', 'btn-bd-primary');
        clearTimeout(triggerBtn._copyTimer);
        triggerBtn._copyTimer = setTimeout(() => {
          triggerBtn.innerHTML = triggerBtn.dataset.origHtml;
          triggerBtn.classList.remove('btn-success', 'text-white');
          if (triggerBtn.dataset.origClass) {
            triggerBtn.className = triggerBtn.dataset.origClass;
          } else {
            triggerBtn.classList.add('btn-outline-secondary');
          }
        }, 1600);
      }
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(indicateSuccess).catch(() => {
        if (fallbackCopy()) indicateSuccess();
      });
    } else {
      if (fallbackCopy()) {
        indicateSuccess();
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(indicateSuccess).catch(() => {});
      }
    }
  }

  function downloadExampleHtml(ex) {
    const blob = new Blob([ex.fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ex.slug}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Downloaded ${ex.slug}.html`);
  }

  // Render Filter Pills
  function renderFilterPills() {
    if (!filterPillsEl) return;
    const totalCount = data.examples.length;
    const counts = new Map();
    data.examples.forEach((ex) => {
      counts.set(ex.categoryId, (counts.get(ex.categoryId) || 0) + 1);
    });

    const pills = [
      { id: 'all', title: 'All Templates', count: totalCount },
      ...data.categories.map((c) => ({
        id: c.id,
        title: c.title,
        count: counts.get(c.id) || 0,
      })),
      { id: 'starters', title: 'Starters', count: data.starters.length },
    ];

    filterPillsEl.innerHTML = pills
      .map(
        (p) => `
      <button type="button"
        class="clone-filter-pill ${activeCategory === p.id ? 'active' : ''}"
        data-filter-category="${escapeHtml(p.id)}">
        ${escapeHtml(p.title)}
        <span class="badge rounded-pill ms-1 ${activeCategory === p.id ? 'bg-white text-dark' : 'text-bg-secondary'}">${p.count}</span>
      </button>`
      )
      .join('');
  }

  // Render Starters
  function renderStarters(query) {
    if (!startersGrid || !startersSection) return;
    const showStarters = activeCategory === 'all' || activeCategory === 'starters';
    const q = query.trim().toLowerCase();
    const matched = data.starters.filter(
      (s) => !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
    );

    if (!showStarters || matched.length === 0) {
      startersSection.classList.add('d-none');
      return 0;
    }

    startersSection.classList.remove('d-none');
    startersGrid.innerHTML = matched
      .map(
        (s, idx) => `
      <article class="col-md-6 col-lg-4 mb-3 d-flex gap-3">
        <svg class="bi fs-5 flex-shrink-0 mt-1" aria-hidden="true"><use xlink:href="#box-seam"></use></svg>
        <div>
          <h3 class="h5 mb-1">
            <a class="d-block link-offset-1" href="${escapeHtml(s.url)}" target="_blank" rel="noopener" id="starter-${idx}">${escapeHtml(s.name)}</a>
          </h3>
          <p class="text-body-secondary mb-1">${escapeHtml(s.description)}</p>
          <p class="mb-0">
            <a class="icon-link small link-secondary link-offset-1" href="${escapeHtml(s.stackblitz)}" target="_blank" rel="noopener" aria-labelledby="edit-${idx} starter-${idx}">
              <svg class="bi flex-shrink-0" aria-hidden="true"><use xlink:href="#lightning-charge-fill"></use></svg>
              <span id="edit-${idx}">Edit in StackBlitz</span>
            </a>
          </p>
        </div>
      </article>`
      )
      .join('');
    return matched.length;
  }

  // Render Examples Grid
  function renderExamples() {
    if (!categoriesRoot) return;
    const q = searchQuery.trim().toLowerCase();
    let visibleExamplesCount = 0;

    const categoryBlocks = data.categories
      .filter((cat) => activeCategory === 'all' || activeCategory === cat.id)
      .map((cat) => {
        const items = data.examples.filter((ex) => {
          if (ex.categoryId !== cat.id) return false;
          if (!q) return true;
          return (
            ex.name.toLowerCase().includes(q) ||
            ex.description.toLowerCase().includes(q) ||
            ex.category.toLowerCase().includes(q) ||
            ex.slug.toLowerCase().includes(q)
          );
        });

        if (items.length === 0) return '';
        visibleExamplesCount += items.length;

        const cardsHtml = items
          .map(
            (ex) => `
          <div class="col-sm-6 col-md-4 col-xl-3 mb-4 example-card" data-slug="${escapeHtml(ex.slug)}">
            <div class="example-thumb-wrap mb-2 border" data-action="preview" data-slug="${escapeHtml(ex.slug)}" tabindex="0" role="button" aria-label="Preview ${escapeHtml(ex.name)}">
              <img class="img-fluid"
                src="${escapeHtml(ex.thumb)}"
                srcset="${escapeHtml(ex.thumb)}, ${escapeHtml(ex.thumb2x)} 2x"
                alt="${escapeHtml(ex.name)} preview thumbnail"
                width="480" height="300" loading="lazy">
              <div class="example-thumb-overlay">
                <span class="btn btn-sm btn-light fw-semibold shadow-sm">
                  <svg class="bi me-1" width="14" height="14" fill="currentColor" aria-hidden="true"><use href="#eye-fill"></use></svg>
                  Live Preview
                </span>
              </div>
            </div>
            <div class="d-flex align-items-center justify-content-between gap-2 mb-1">
              <h3 class="h5 mb-0">
                <a class="link-body-emphasis text-decoration-none stretched-link-none" href="${escapeHtml(ex.previewUrl)}" data-action="preview" data-slug="${escapeHtml(ex.slug)}">${escapeHtml(ex.name)}</a>
              </h3>
              ${ex.rtl ? '<span class="badge text-bg-info-subtle text-info-emphasis border border-info-subtle">RTL</span>' : ''}
            </div>
            <p class="text-body-secondary small mb-2">${escapeHtml(ex.description)}</p>
            <div class="example-actions d-flex align-items-center gap-1 flex-wrap">
              <button type="button" class="btn btn-sm btn-bd-primary d-inline-flex align-items-center" data-action="preview" data-slug="${escapeHtml(ex.slug)}">
                <svg class="bi me-1" width="13" height="13" fill="currentColor" aria-hidden="true"><use href="#eye-fill"></use></svg>
                Preview
              </button>
              <button type="button" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center" data-action="copy-full" data-slug="${escapeHtml(ex.slug)}" data-orig-class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center">
                <svg class="bi me-1" width="13" height="13" fill="currentColor" aria-hidden="true"><use href="#clipboard"></use></svg>
                Copy HTML
              </button>
              <div class="btn-group">
                <button type="button" class="btn btn-sm btn-outline-secondary dropdown-toggle dropdown-toggle-split px-2" data-bs-toggle="dropdown" aria-expanded="false" aria-label="More actions for ${escapeHtml(ex.name)}">
                  <span class="visually-hidden">More options</span>
                </button>
                <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                  <li>
                    <button type="button" class="dropdown-item small d-flex align-items-center gap-2" data-action="copy-snippet" data-slug="${escapeHtml(ex.slug)}">
                      <svg class="bi" width="14" height="14" fill="currentColor" aria-hidden="true"><use href="#code-slash"></use></svg>
                      Copy Body Snippet
                    </button>
                  </li>
                  <li>
                    <button type="button" class="dropdown-item small d-flex align-items-center gap-2" data-action="view-code" data-slug="${escapeHtml(ex.slug)}">
                      <svg class="bi" width="14" height="14" fill="currentColor" aria-hidden="true"><use href="#file-code"></use></svg>
                      Inspect Source Code
                    </button>
                  </li>
                  <li>
                    <button type="button" class="dropdown-item small d-flex align-items-center gap-2" data-action="download" data-slug="${escapeHtml(ex.slug)}">
                      <svg class="bi" width="14" height="14" fill="currentColor" aria-hidden="true"><use href="#download"></use></svg>
                      Download ${escapeHtml(ex.slug)}.html
                    </button>
                  </li>
                  <li><hr class="dropdown-divider"></li>
                  <li>
                    <a class="dropdown-item small d-flex align-items-center gap-2" href="${escapeHtml(ex.previewUrl)}" target="_blank" rel="noopener">
                      <svg class="bi" width="14" height="14" fill="currentColor" aria-hidden="true"><use href="#box-arrow-up-right"></use></svg>
                      Open Standalone Page
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>`
          )
          .join('');

        return `
        <section class="mb-5" id="${escapeHtml(cat.id)}">
          <div class="d-flex align-items-baseline justify-content-between flex-wrap gap-2">
            <h2 class="mb-1">${escapeHtml(cat.title)}</h2>
            <span class="text-body-secondary small">${items.length} ${items.length === 1 ? 'template' : 'templates'}</span>
          </div>
          <p class="text-body-secondary mb-4">${escapeHtml(cat.description)}</p>
          <div class="row">
            ${cardsHtml}
          </div>
        </section>`;
      })
      .filter(Boolean)
      .join('');

    categoriesRoot.innerHTML = categoryBlocks;

    const visibleStartersCount = renderStarters(searchQuery);

    if (resultsCountEl) {
      if (activeCategory === 'starters') {
        resultsCountEl.textContent = `Showing ${visibleStartersCount} starter projects`;
      } else {
        resultsCountEl.textContent = `Showing ${visibleExamplesCount} of ${data.examples.length} templates`;
      }
    }

    if (emptyStateEl) {
      const nothingFound = visibleExamplesCount === 0 && visibleStartersCount === 0;
      emptyStateEl.classList.toggle('d-none', !nothingFound);
    }

    if (clearSearchBtn) {
      clearSearchBtn.classList.toggle('d-none', searchQuery.trim().length === 0);
    }
  }

  // Preview Modal logic
  function applyPreviewViewport(viewport) {
    currentViewport = viewport;
    document.querySelectorAll('[data-viewport]').forEach((btn) => {
      const active = btn.getAttribute('data-viewport') === viewport;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (viewport === '100%') {
      previewStageEl.classList.remove('is-constrained');
      previewFrameShell.style.width = '100%';
      previewViewportLabel.textContent = 'Desktop (100%)';
    } else {
      previewStageEl.classList.add('is-constrained');
      previewFrameShell.style.width = viewport;
      previewViewportLabel.textContent = viewport === '768px' ? 'Tablet (768px)' : 'Mobile (375px)';
    }
  }

  function applyIframeTheme() {
    if (!previewIframe || !previewIframe.contentDocument) return;
    try {
      const docEl = previewIframe.contentDocument.documentElement;
      if (!docEl) return;
      if (currentPreviewTheme === 'auto') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        docEl.setAttribute('data-bs-theme', prefersDark ? 'dark' : 'light');
      } else {
        docEl.setAttribute('data-bs-theme', currentPreviewTheme);
      }
    } catch (err) {
      // Cross-origin guard if ever hosted differently
    }
  }

  function setPreviewTheme(theme) {
    currentPreviewTheme = theme;
    document.querySelectorAll('[data-preview-theme]').forEach((btn) => {
      const active = btn.getAttribute('data-preview-theme') === theme;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    applyIframeTheme();
  }

  function renderCodeViewer(ex, tabId) {
    currentCodeTabId = tabId;
    const tabs = [
      { id: 'full', label: 'Standalone HTML (CDN)', content: ex.fullHtml },
      { id: 'snippet', label: 'Body Snippet', content: extractBodySnippet(ex) },
      ...ex.files.map((f, idx) => ({ id: `file-${idx}`, label: f.name, content: f.content })),
    ];

    const selected = tabs.find((t) => t.id === tabId) || tabs[0];
    currentCodeText = selected.content;

    codeFileTabsEl.innerHTML = tabs
      .map(
        (t) =>
          `<button type="button" class="code-file-tab ${t.id === selected.id ? 'active' : ''}" data-code-tab="${escapeHtml(t.id)}">${escapeHtml(t.label)}</button>`
      )
      .join('');

    codePreEl.textContent = selected.content;
    const lines = selected.content.split('\n').length;
    const kb = (new Blob([selected.content]).size / 1024).toFixed(1);
    codeMetaEl.textContent = `${selected.label} · ${lines} lines · ${kb} KB`;
  }

  function setPreviewMode(mode) {
    currentMode = mode;
    document.querySelectorAll('[data-view-mode]').forEach((btn) => {
      const active = btn.getAttribute('data-view-mode') === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (mode === 'preview') {
      previewStageEl.classList.remove('d-none');
      codeStageEl.classList.add('d-none');
    } else {
      previewStageEl.classList.add('d-none');
      codeStageEl.classList.remove('d-none');
      if (currentExample) {
        renderCodeViewer(currentExample, currentCodeTabId);
      }
    }
  }

  function openPreview(slug, initialMode = 'preview') {
    const ex = examplesBySlug.get(slug);
    if (!ex || !previewModal) return;
    currentExample = ex;

    previewTitleEl.textContent = ex.name;
    previewCategoryBadge.textContent = ex.category;
    previewRtlBadge.classList.toggle('d-none', !ex.rtl);
    modalOpenTabBtn.href = ex.previewUrl;

    // Sync initial preview theme with current site theme
    const siteTheme = document.documentElement.getAttribute('data-bs-theme') || 'light';
    setPreviewTheme(siteTheme === 'dark' ? 'dark' : 'light');

    previewIframe.src = ex.previewUrl;
    currentCodeTabId = 'full';
    renderCodeViewer(ex, 'full');
    setPreviewMode(initialMode);
    applyPreviewViewport(currentViewport);

    previewModal.show();
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', `#preview=${encodeURIComponent(slug)}`);
    }
  }

  // Search Modal rendering
  function renderSearchDialogResults(query) {
    if (!searchDialogResults) return;
    const q = query.trim().toLowerCase();
    const matchedExamples = data.examples
      .filter(
        (ex) =>
          !q ||
          ex.name.toLowerCase().includes(q) ||
          ex.description.toLowerCase().includes(q) ||
          ex.category.toLowerCase().includes(q) ||
          ex.slug.toLowerCase().includes(q)
      )
      .slice(0, q ? 20 : 8);

    if (matchedExamples.length === 0) {
      searchDialogResults.innerHTML = `<div class="text-center text-body-secondary py-4">No templates matched "<strong>${escapeHtml(query)}</strong>".</div>`;
      return;
    }

    searchDialogResults.innerHTML = `
      <div class="small text-body-secondary mb-2 px-1">${q ? `${matchedExamples.length} matching templates` : 'Popular templates'}</div>
      <div class="d-flex flex-column gap-1">
        ${matchedExamples
          .map(
            (ex) => `
          <div class="search-result-item">
            <div class="d-flex align-items-center gap-3 min-w-0">
              <img class="search-result-thumb" src="${escapeHtml(ex.thumb)}" alt="" loading="lazy">
              <div class="min-w-0">
                <div class="fw-semibold text-truncate">${escapeHtml(ex.name)} <span class="badge text-bg-secondary ms-1 fw-normal">${escapeHtml(ex.category)}</span></div>
                <div class="small text-body-secondary text-truncate">${escapeHtml(ex.description)}</div>
              </div>
            </div>
            <div class="d-flex align-items-center gap-1 flex-shrink-0">
              <button type="button" class="btn btn-sm btn-bd-primary" data-search-preview="${escapeHtml(ex.slug)}">Preview</button>
              <button type="button" class="btn btn-sm btn-outline-secondary" data-search-copy="${escapeHtml(ex.slug)}">Copy</button>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  }

  // Event delegation
  document.addEventListener('click', (e) => {
    const filterBtn = e.target.closest('[data-filter-category]');
    if (filterBtn) {
      activeCategory = filterBtn.getAttribute('data-filter-category');
      renderFilterPills();
      renderExamples();
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      const action = actionEl.getAttribute('data-action');
      const slug = actionEl.getAttribute('data-slug');
      const ex = examplesBySlug.get(slug);
      if (!ex) return;

      if (action === 'preview') {
        e.preventDefault();
        openPreview(slug, 'preview');
      } else if (action === 'view-code') {
        e.preventDefault();
        openPreview(slug, 'code');
      } else if (action === 'copy-full') {
        e.preventDefault();
        copyToClipboard(ex.fullHtml, actionEl, 'Copied!');
        showToast(`Copied "${ex.name}" standalone HTML to clipboard.`);
      } else if (action === 'copy-snippet') {
        e.preventDefault();
        copyToClipboard(extractBodySnippet(ex), null);
        showToast(`Copied "${ex.name}" body snippet to clipboard.`);
      } else if (action === 'download') {
        e.preventDefault();
        downloadExampleHtml(ex);
      }
      return;
    }

    const vpBtn = e.target.closest('[data-viewport]');
    if (vpBtn) {
      applyPreviewViewport(vpBtn.getAttribute('data-viewport'));
      return;
    }

    const vmBtn = e.target.closest('[data-view-mode]');
    if (vmBtn) {
      setPreviewMode(vmBtn.getAttribute('data-view-mode'));
      return;
    }

    const ptBtn = e.target.closest('[data-preview-theme]');
    if (ptBtn) {
      setPreviewTheme(ptBtn.getAttribute('data-preview-theme'));
      return;
    }

    const codeTabBtn = e.target.closest('[data-code-tab]');
    if (codeTabBtn && currentExample) {
      renderCodeViewer(currentExample, codeTabBtn.getAttribute('data-code-tab'));
      return;
    }

    const spBtn = e.target.closest('[data-search-preview]');
    if (spBtn) {
      const slug = spBtn.getAttribute('data-search-preview');
      const modalInst = bootstrap.Modal.getInstance(searchDialogEl);
      if (modalInst) modalInst.hide();
      openPreview(slug, 'preview');
      return;
    }

    const scBtn = e.target.closest('[data-search-copy]');
    if (scBtn) {
      const slug = scBtn.getAttribute('data-search-copy');
      const ex = examplesBySlug.get(slug);
      if (ex) {
        copyToClipboard(ex.fullHtml, scBtn, 'Copied!');
        showToast(`Copied "${ex.name}" standalone HTML to clipboard.`);
      }
      return;
    }
  });

  // Keyboard support on thumbnail cards + Ctrl+K search
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('.example-thumb-wrap[data-action="preview"]') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openPreview(e.target.getAttribute('data-slug'), 'preview');
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (searchDialogEl) {
        bootstrap.Modal.getOrCreateInstance(searchDialogEl).show();
      } else if (searchInput) {
        searchInput.focus();
      }
    }
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderExamples();
    });
  }

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      renderExamples();
      if (searchInput) searchInput.focus();
    });
  }

  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', () => {
      activeCategory = 'all';
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      renderFilterPills();
      renderExamples();
    });
  }

  if (searchDialogEl) {
    searchDialogEl.addEventListener('shown.bs.modal', () => {
      renderSearchDialogResults(searchDialogInput ? searchDialogInput.value : '');
      if (searchDialogInput) searchDialogInput.focus();
    });
  }

  if (searchDialogInput) {
    searchDialogInput.addEventListener('input', (e) => {
      renderSearchDialogResults(e.target.value);
    });
  }

  if (previewIframe) {
    previewIframe.addEventListener('load', () => {
      applyIframeTheme();
    });
  }

  if (previewModalEl) {
    previewModalEl.addEventListener('hidden.bs.modal', () => {
      previewIframe.src = 'about:blank';
      if (window.history && window.history.replaceState && window.location.hash.startsWith('#preview=')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    });
  }

  if (reloadPreviewBtn) {
    reloadPreviewBtn.addEventListener('click', () => {
      if (currentExample && previewIframe) {
        previewIframe.src = currentExample.previewUrl;
      }
    });
  }

  if (copyCurrentCodeBtn) {
    copyCurrentCodeBtn.addEventListener('click', () => {
      if (!currentCodeText) return;
      copyToClipboard(currentCodeText, copyCurrentCodeBtn, 'Copied!');
      showToast('Copied selected source code to clipboard.');
    });
  }

  if (modalCopyFullBtn) {
    modalCopyFullBtn.addEventListener('click', () => {
      if (!currentExample) return;
      copyToClipboard(currentExample.fullHtml, modalCopyFullBtn, 'Copied Full HTML!');
      showToast(`Copied "${currentExample.name}" standalone HTML to clipboard.`);
    });
  }

  if (modalCopySnippetBtn) {
    modalCopySnippetBtn.addEventListener('click', () => {
      if (!currentExample) return;
      copyToClipboard(extractBodySnippet(currentExample), modalCopySnippetBtn, 'Copied Snippet!');
      showToast(`Copied "${currentExample.name}" body snippet to clipboard.`);
    });
  }

  if (modalDownloadBtn) {
    modalDownloadBtn.addEventListener('click', () => {
      if (!currentExample) return;
      downloadExampleHtml(currentExample);
    });
  }

  // Initial render
  renderFilterPills();
  renderExamples();

  // Handle deep-link preview hash on load
  const hashMatch = window.location.hash.match(/^#preview=([a-z0-9-]+)$/i);
  if (hashMatch && examplesBySlug.has(hashMatch[1])) {
    openPreview(hashMatch[1], 'preview');
  }
})();
