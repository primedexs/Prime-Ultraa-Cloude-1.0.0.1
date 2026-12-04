/* Prime Ultraa Cloud: profile preferences and appearance controls.
 * Kept independent of navigation handlers to avoid duplicate click toggles.
 */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const get = (key, fallback = '') => {
    try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
  };
  const set = (key, value) => {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
  };
  const initials = name => (name || 'Default User').trim().split(/\s+/).map(part => part[0] || '').join('').slice(0, 2).toUpperCase();
  const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  const icons = {
    moon: '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19 13.5a7.5 7.5 0 0 0 0-3l2-1.5-2-3.5-2.4 1a8 8 0 0 0-2.6-1.5L13.5 2h-4L9 5a8 8 0 0 0-2.6 1.5l-2.4-1-2 3.5 2 1.5a7.5 7.5 0 0 0 0 3l-2 1.5 2 3.5 2.4-1A8 8 0 0 0 9 19l.5 3h4l.5-3a8 8 0 0 0 2.6-1.5l2.4 1 2-3.5z" transform="translate(-1 -1) scale(.92)"/>'
  };

  function toast(message, error = false) {
    if (typeof window.PrimeToast === 'function') window.PrimeToast(message, error);
    else {
      const el = $('#toast');
      if (el) { el.textContent = message; el.classList.add('show'); window.setTimeout(() => el.classList.remove('show'), 2200); }
    }
  }

  function setTheme(theme) {
    const value = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = value;
    set('prime_theme', value);
    const button = $('#primeTheme');
    if (button) {
      button.innerHTML = `${icon(icons[value === 'dark' ? 'sun' : 'moon'])}<span class="sr-only">Toggle theme</span>`;
      button.title = value === 'dark' ? 'Light mode' : 'Dark mode';
      button.setAttribute('aria-label', button.title);
    }
  }

  function addPreferences() {
    const actions = $('.top-actions');
    if (!actions) return;
    if (!$('#primeTheme')) {
      const theme = document.createElement('button');
      theme.type = 'button'; theme.id = 'primeTheme'; theme.className = 'icon-btn preference-toggle';
      theme.addEventListener('click', () => setTheme(get('prime_theme', 'light') === 'dark' ? 'light' : 'dark'));
      actions.insertBefore(theme, $('.profile-wrap', actions) || null);
    }
    if (!$('#primeLanguage')) {
      const language = document.createElement('button');
      language.type = 'button'; language.id = 'primeLanguage'; language.className = 'icon-btn preference-toggle language-toggle';
      language.innerHTML = `${icon(icons.globe)}<span class="language-code"></span>`;
      language.title = 'Change language';
      language.addEventListener('click', () => {
        const next = get('prime_language', 'id') === 'id' ? 'en' : 'id';
        set('prime_language', next);
        language.querySelector('.language-code').textContent = next.toUpperCase();
        document.documentElement.lang = next;
      });
      actions.insertBefore(language, $('.profile-wrap', actions) || null);
    }
    $('#primeLanguage .language-code').textContent = get('prime_language', 'id').toUpperCase();
  }

  function setupProfile() {
    const trigger = $('#profileTrigger');
    const menu = $('#profileMenu');
    if (!trigger || !menu) return;
    const name = get('prime_name', 'Default User');
    const email = get('prime_email', 'user@primeultraa.cloud');
    const photo = get('prime_photo');
    const nameEl = $('#headerName');
    if (nameEl) nameEl.textContent = name;
    $('#headerRole') && ($('#headerRole').textContent = 'Premium member');
    const avatar = $('#avatarSmall');
    if (avatar) {
      avatar.textContent = photo ? '' : initials(name);
      avatar.style.backgroundImage = photo ? `url("${photo}")` : '';
      avatar.classList.toggle('has-photo', Boolean(photo));
    }
    menu.innerHTML = '<div class="profile-card-head"><span class="avatar profile-card-avatar" id="primeProfileAvatar"></span><div><strong id="primeProfileName"></strong><small id="primeProfileEmail"></small></div></div><button type="button" class="profile-menu-action" id="primeOpenSettings">' + icon(icons.settings) + '<span>Manage profile</span></button>';
    $('#primeProfileName').textContent = name;
    $('#primeProfileEmail').textContent = email;
    const cardAvatar = $('#primeProfileAvatar');
    cardAvatar.textContent = photo ? '' : initials(name);
    if (photo) cardAvatar.style.backgroundImage = `url("${photo}")`;
    trigger.setAttribute('aria-haspopup', 'true');
    trigger.setAttribute('aria-expanded', 'false');
    // One click handler only; the previous enhancement registered a second toggle,
    // which immediately re-closed the menu.
    trigger.addEventListener('click', event => {
      event.stopPropagation();
      const open = menu.classList.toggle('hidden') === false;
      trigger.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', event => {
      if (!menu.contains(event.target) && !trigger.contains(event.target)) {
        menu.classList.add('hidden');
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
    $('#primeOpenSettings').addEventListener('click', () => {
      menu.classList.add('hidden');
      $('[data-page="settings"]')?.click();
    });
  }

  function setupSettings() {
    const nameInput = $('#settingsName');
    const emailInput = $('#settingsEmail');
    const photoInput = $('#settingsPhoto');
    const saveButton = $('#saveProfile');
    if (!saveButton) return;
    if (nameInput) nameInput.value = get('prime_name', nameInput.value || 'Default User');
    if (emailInput) emailInput.value = get('prime_email', emailInput.value || 'user@primeultraa.cloud');
    if (photoInput) photoInput.accept = 'image/*';

    saveButton.addEventListener('click', event => {
      event.preventDefault();
      const name = (nameInput?.value || '').trim();
      const email = (emailInput?.value || '').trim();
      if (!name || !email) { toast('Masukkan nama dan alamat email yang valid.', true); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('Format email tidak valid.', true); return; }
      const file = photoInput?.files?.[0];
      if (file && (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024)) {
        toast('Pilih gambar maksimal 2 MB.', true); return;
      }
      const saveData = photo => {
        if (!set('prime_name', name) || !set('prime_email', email) || (photo && !set('prime_photo', photo))) {
          toast('Tidak dapat menyimpan data. Ruang penyimpanan browser mungkin penuh.', true); return;
        }
        if ($('#headerName')) $('#headerName').textContent = name;
        if ($('#primeProfileName')) $('#primeProfileName').textContent = name;
        if ($('#primeProfileEmail')) $('#primeProfileEmail').textContent = email;
        const small = $('#avatarSmall');
        if (small) { small.textContent = photo ? '' : initials(name); small.style.backgroundImage = photo ? `url("${photo}")` : ''; small.classList.toggle('has-photo', Boolean(photo)); }
        const large = $('#primeProfileAvatar');
        if (large) { large.textContent = photo ? '' : initials(name); large.style.backgroundImage = photo ? `url("${photo}")` : ''; }
        toast('Profil berhasil disimpan.');
      };
      if (file) {
        const reader = new FileReader();
        reader.onload = () => saveData(String(reader.result));
        reader.onerror = () => toast('Gambar tidak dapat dibaca.', true);
        reader.readAsDataURL(file);
      } else saveData(null);
    });
  }

  function init() {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet'; stylesheet.href = 'css/prime-polish.css'; document.head.append(stylesheet);
    addPreferences();
    setTheme(get('prime_theme', 'light'));
    document.documentElement.lang = get('prime_language', 'id');
    setupProfile();
    setupSettings();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
