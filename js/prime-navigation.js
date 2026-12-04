/* Prime Ultraa Cloud: accessible single-page navigation. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sidebar = $('#sidebar');
  const pages = $$('.page');
  const titles = Object.fromEntries($$('.nav-link[data-page]').map(a => [a.dataset.page, a.textContent.trim()]));
  const history = [];
  let current = 'overview';
  const show = (name, addHistory = true) => {
    const page = $(`#page-${CSS.escape(name)}`);
    if (!page) return;
    if (addHistory && name !== current) history.push(current);
    current = name;
    pages.forEach(p => p.classList.toggle('active', p === page));
    $$('[data-page]').forEach(a => a.classList.toggle('active', a.dataset.page === name));
    const crumb = $('#crumbCurrent');
    if (crumb) crumb.textContent = titles[name] || name;
    document.title = `${titles[name] || name} · Prime Ultraa Cloud`;
    if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
    if (window.innerWidth <= 820) sidebar?.classList.remove('open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-page]');
    if (link) { event.preventDefault(); show(link.dataset.page); }
    if (event.target.closest('#mobileToggle')) sidebar?.classList.toggle('open');
    if (event.target.closest('[data-action="back"]')) show(history.pop() || 'overview', false);
    if (event.target.closest('#sidebarMore')) $('#sidebarMoreMenu')?.classList.toggle('hidden');
    const action = event.target.closest('[data-sidebar-action]')?.dataset.sidebarAction;
    if (action === 'collapse') sidebar?.classList.toggle('collapsed');
    if (action === 'settings') show('settings');
    if (action) $('#sidebarMoreMenu')?.classList.add('hidden');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { sidebar?.classList.remove('open'); $('#profileMenu')?.classList.add('hidden'); $('#sidebarMoreMenu')?.classList.add('hidden'); }
    if ((event.altKey || event.metaKey) && event.key === 'ArrowLeft') show(history.pop() || 'overview', false);
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1) || 'overview', false));
  if (sidebar && !$('#sidebarMore')) {
    const more = document.createElement('button'); more.type = 'button'; more.id = 'sidebarMore'; more.className = 'sidebar-more'; more.setAttribute('aria-expanded', 'false'); more.innerHTML = '<span aria-hidden="true">•••</span><span>More options</span>';
    const menu = document.createElement('div'); menu.id = 'sidebarMoreMenu'; menu.className = 'sidebar-more-menu hidden'; menu.innerHTML = '<button type="button" data-sidebar-action="collapse"><span>↔</span><span>Collapse sidebar</span></button><button type="button" data-sidebar-action="settings"><span>⚙</span><span>Open settings</span></button>';
    const bottom = $('.sidebar-bottom', sidebar); (bottom || sidebar).prepend(menu, more);
  }
  const initial = location.hash.slice(1);
  show($(`#page-${CSS.escape(initial)}`) ? initial : 'overview', false);
})();
