/* Shared toast and icon rendering helpers. */
(() => {
  let timer;
  window.PrimeToast = (message, error = false) => {
    let toast = document.getElementById('toast');
    if (!toast) { toast = document.createElement('div'); toast.id = 'toast'; toast.className = 'toast'; toast.setAttribute('role','status'); document.body.append(toast); }
    toast.textContent = message; toast.classList.toggle('error', Boolean(error)); toast.style.color = error ? '#b44b4b' : ''; toast.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => toast.classList.remove('show'), 2800);
  };
  window.PrimeCopy = async text => { try { await navigator.clipboard.writeText(text); window.PrimeToast('Copied to clipboard.'); } catch { window.PrimeToast('Unable to access clipboard.', true); } };
  const icons = {
    grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    bot:'<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4m-5 5h.01M17 12h.01M8 16h8"/>', code:'<path d="m8 17-5-5 5-5m8 10 5-5-5-5m-2-7-4 20"/>', blocks:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>', layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 5 9 5 9-5"/>', receipt:'<path d="M4 3h16v18l-4-2-4 2-4-2-4 2V3Z"/><path d="M8 8h8m-8 4h8"/>', key:'<circle cx="8" cy="15" r="5"/><path d="m11.5 11.5 8-8L22 6l-2 2 2 2-3 3-2-2-2 2"/>', activity:'<path d="M3 12h4l3-8 4 16 3-8h4"/>', settings:'<circle cx="12" cy="12" r="3"/><path d="M19 13.5a7.5 7.5 0 0 0 0-3l2-1.5-2-3.5-3 1a8 8 0 0 0-2-1L13.5 2h-4L9 5a8 8 0 0 0-2 1L4 5 2 8.5 4 10a7 7 0 0 0 0 4l-2 1.5L4 19l3-1a8 8 0 0 0 2 1l.5 3h4l.5-3a8 8 0 0 0 2-1l3 1 2-3.5z"/>', 'life-buoy':'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="m5.6 5.6 4.3 4.3m4.2 4.2 4.3 4.3m0-12.8-4.3 4.3m-4.2 4.2-4.3 4.3"/>', menu:'<path d="M4 6h16M4 12h16M4 18h16"/>', bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4"/>', 'chevron-down':'<path d="m6 9 6 6 6-6"/>', refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3"/>', server:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M11 7h6m-6 11h6"/>', 'arrow-right':'<path d="M5 12h14m-7-7 7 7-7 7"/>', qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM19 14h2m-7 7v-2m4 0h2v2h-2z"/>'
  };
  const renderIcons = () => document.querySelectorAll('[data-icon]').forEach(el => { const path = icons[el.dataset.icon]; if (path && !el.querySelector('svg')) el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`; });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderIcons, {once:true}); else renderIcons();
})();
