/* Accessible single-page navigation, sidebar Back button and API key visibility. */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const sidebar = $('#sidebar');
  if (!sidebar) return;

  // Keep the visual refinements separate from the page markup.
  if (!$('#primeEnhancements')) {
    const stylesheet = document.createElement('link');
    stylesheet.id = 'primeEnhancements';
    stylesheet.rel = 'stylesheet';
    stylesheet.href = 'css/prime-enhancements.css';
    document.head.append(stylesheet);
  }

  const pages = $$('.page');
  const navLinks = $$('[data-page]');
  const titles = {};
  navLinks.forEach(link => {
    if (link.classList.contains('nav-link')) titles[link.dataset.page] = link.textContent.trim();
  });
  const pageTitle = name => titles[name] || $(`#page-${name} h1`)?.textContent.trim() || name;
  const historyStack = [];
  let current = 'overview';

  function show(name, addHistory = true) {
    const page = document.getElementById(`page-${name}`);
    if (!page) return;
    if (addHistory && name !== current) historyStack.push(current);
    current = name;
    pages.forEach(item => item.classList.toggle('active', item === page));
    navLinks.forEach(link => link.classList.toggle('active', link.dataset.page === name));
    const crumb = $('#crumbCurrent');
    if (crumb) crumb.textContent = pageTitle(name);
    document.title = `${pageTitle(name)} · Prime Ultraa Cloud`;
    if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
    if (window.innerWidth <= 820) sidebar.classList.remove('open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const goBack = () => show(historyStack.pop() || 'overview', false);

  // Replaces the former "Menu fitur" box with a Back button above the logo.
  function addSidebarBack() {
    if ($('#sidebarBack')) return;
    const back = document.createElement('button');
    back.type = 'button';
    back.id = 'sidebarBack';
    back.className = 'sidebar-back';
    back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5m6-6-6 6 6 6"/></svg><span>Back</span>';
    sidebar.prepend(back);
  }

  function addBackButtons() {
    pages.forEach(page => {
      if (page.id === 'page-overview') return;
      const head = $('.page-head', page);
      if (!head || $('[data-action="back"]', head)) return;
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'page-back';
      back.dataset.action = 'back';
      back.setAttribute('aria-label', 'Kembali ke halaman sebelumnya');
      back.innerHTML = '<span aria-hidden="true">←</span><span>Kembali</span>';
      head.prepend(back);
    });
  }

  function addApiKeyVisibilityControl() {
    const key = $('#platformKey');
    if (!key || $('#platformKeyToggle')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'platformKeyToggle';
    button.className = 'btn outline key-visibility-toggle';
    button.setAttribute('aria-pressed', 'false');
    button.textContent = 'Tampilkan key demo';
    key.insertAdjacentElement('afterend', button);
    const note = document.createElement('small');
    note.className = 'key-demo-note';
    note.textContent = 'Mode demo: key live belum dikonfigurasi. Nilai ini bukan kredensial produksi.';
    button.insertAdjacentElement('afterend', note);
    button.addEventListener('click', () => {
      const visible = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(visible));
      button.textContent = visible ? 'Sembunyikan key demo' : 'Tampilkan key demo';
      key.classList.toggle('key-revealed', visible);
      key.setAttribute('aria-label', visible ? 'Nilai API key demo (masked)' : 'API key demo disamarkan');
    });
  }

  addSidebarBack();
  addBackButtons();
  addApiKeyVisibilityControl();

  document.addEventListener('click', event => {
    const link = event.target.closest('[data-page]');
    if (link) {
      event.preventDefault();
      show(link.dataset.page);
      return;
    }
    if (event.target.closest('#mobileToggle')) sidebar.classList.toggle('open');
    if (event.target.closest('#sidebarBack, [data-action="back"]')) goBack();
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      sidebar.classList.remove('open');
      $('#profileMenu')?.classList.add('hidden');
    }
    if ((event.altKey || event.metaKey) && event.key === 'ArrowLeft') goBack();
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1) || 'overview', false));
  const initial = location.hash.slice(1);
  show(document.getElementById(`page-${initial}`) ? initial : 'overview', false);
})();
