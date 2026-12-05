/* Profile menu, language switch, theme switch and profile settings for Prime Ultraa Cloud. */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const store = {
    get: (key, fallback = '') => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
    set: (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } }
  };

  if (!document.getElementById('primeProfileStyles')) {
    const stylesheet = document.createElement('link');
    stylesheet.id = 'primeProfileStyles';
    stylesheet.rel = 'stylesheet';
    stylesheet.href = 'css/prime-profile.css';
    document.head.append(stylesheet);
  }

  const svg = body => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const ICON = {
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
  };

  // Teks statis halaman utama: English -> Bahasa Indonesia.
  const PAIRS = [
    ['Overview', 'Ringkasan'], ['WhatsApp Bot', 'Bot WhatsApp'], ['API Endpoints', 'Endpoint API'],
    ['Plugin Center', 'Pusat Plugin'], ['Subscription', 'Langganan'], ['Transactions', 'Transaksi'],
    ['API Keys', 'Kunci API'], ['API Logs', 'Log API'], ['Settings', 'Pengaturan'],
    ['Help Center', 'Pusat Bantuan'], ['Back', 'Kembali'], ['Workspace', 'Ruang kerja'],
    ['WORKSPACE', 'RUANG KERJA'], ['MANAGEMENT', 'MANAJEMEN'], ['Need assistance?', 'Butuh bantuan?'],
    ['Premium member', 'Anggota premium'], ['WORKSPACE OVERVIEW', 'RINGKASAN RUANG KERJA'],
    ['Refresh data', 'Segarkan data'], ['Usage summary', 'Ringkasan penggunaan'],
    ['API Requests', 'Permintaan API'], ['Active Bots', 'Bot aktif'],
    ['API Success Rate', 'Tingkat keberhasilan API'], ['Recent API activity', 'Aktivitas API terbaru'],
    ['Current plan', 'Paket saat ini'], ['Manage subscription', 'Atur langganan'],
    ['View all →', 'Lihat semua →'], ['Configure your bot', 'Atur bot Anda'],
    ['Method', 'Metode'], ['Time', 'Waktu'], ['Just now', 'Baru saja'],
    ['WORKSPACE PREFERENCES', 'PREFERENSI RUANG KERJA'], ['Display name', 'Nama tampilan'],
    ['Email address', 'Alamat email'], ['Profile photo', 'Foto profil'], ['Save profile', 'Simpan profil'],
    ['Profile picture', 'Gambar profil'],
    ['JPG, PNG, GIF or WebP · max 2 MB', 'JPG, PNG, GIF atau WebP · maks. 2 MB'],
    ['Manage profile', 'Kelola profil'], ['CONNECTION MANAGEMENT', 'MANAJEMEN KONEKSI'],
    ['SIMULATION MODE', 'MODE SIMULASI'], ['Generate QR preview', 'Buat pratinjau QR'],
    ['Copy base URL', 'Salin URL dasar']
  ];
  const TO_ID = new Map(PAIRS);
  const TO_EN = new Map(PAIRS.map(([en, id]) => [id, en]));
  const RULE_TO_ID = [/^(\d+) enabled · (\d+) available$/, '$1 aktif · $2 tersedia'];
  const RULE_TO_EN = [/^(\d+) aktif · (\d+) tersedia$/, '$1 enabled · $2 available'];

  let lang = store.get('prime_language', 'id') === 'en' ? 'en' : 'id';
  let theme = store.get('prime_theme', 'light') === 'dark' ? 'dark' : 'light';
  const L = (en, id) => (lang === 'id' ? id : en);

  function translateText(key) {
    const map = lang === 'id' ? TO_ID : TO_EN;
    const rule = lang === 'id' ? RULE_TO_ID : RULE_TO_EN;
    if (map.has(key)) return map.get(key);
    return rule[0].test(key) ? key.replace(rule[0], rule[1]) : null;
  }

  // Re-applies the language to text added later by other scripts (menus, toasts, plugin lists).
  const observer = new MutationObserver(() => applyLanguage());
  const OBSERVE = { childList: true, subtree: true, characterData: true };

  function applyLanguage() {
    observer.disconnect();
    document.documentElement.lang = lang;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: node => (/^(SCRIPT|STYLE)$/.test(node.parentNode?.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const raw = node.nodeValue;
      const key = raw.trim();
      const next = key ? translateText(key) : null;
      if (next !== null && next !== key) node.nodeValue = raw.replace(key, () => next);
    });
    document.querySelectorAll('[placeholder]').forEach(el => {
      const next = translateText(el.getAttribute('placeholder').trim());
      if (next !== null) el.setAttribute('placeholder', next);
    });
    renderControls();
    observer.observe(document.body, OBSERVE);
  }

  function renderControls() {
    const themeButton = $('#primeTheme');
    if (themeButton) {
      const label = L(theme === 'dark' ? 'Light mode' : 'Dark mode', theme === 'dark' ? 'Mode terang' : 'Mode gelap');
      themeButton.innerHTML = svg(theme === 'dark' ? ICON.sun : ICON.moon);
      themeButton.title = label;
      themeButton.setAttribute('aria-label', label);
    }
    const languageButton = $('#primeLanguage');
    if (languageButton) {
      const label = L('Change language', 'Ganti bahasa');
      languageButton.innerHTML = svg(ICON.globe) + `<span class="lang-code">${lang.toUpperCase()}</span>`;
      languageButton.title = label;
      languageButton.setAttribute('aria-label', label);
    }
  }

  function setTheme(next) {
    theme = next;
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    store.set('prime_theme', next);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0d1823' : '#f4faff');
    applyLanguage();
  }

  function toggleLanguage() {
    lang = lang === 'id' ? 'en' : 'id';
    store.set('prime_language', lang);
    applyLanguage();
    window.PrimeToast?.(lang === 'id' ? 'Bahasa Indonesia' : 'English');
  }

  function addPreferenceButtons() {
    const actions = $('.top-actions');
    if (!actions || $('#primeTheme')) return;
    const profileWrap = $('.profile-wrap', actions);
    const themeButton = document.createElement('button');
    const languageButton = document.createElement('button');
    themeButton.id = 'primeTheme';
    languageButton.id = 'primeLanguage';
    [themeButton, languageButton].forEach(button => {
      button.type = 'button';
      button.className = 'icon-btn preference-toggle';
      actions.insertBefore(button, profileWrap);
    });
    themeButton.addEventListener('click', () => setTheme(theme === 'dark' ? 'light' : 'dark'));
    languageButton.addEventListener('click', toggleLanguage);
  }

  function initials(name) {
    return (name || 'Default User').trim().split(/\s+/).map(part => part[0] || '').join('').slice(0, 2).toUpperCase();
  }

  function setAvatar(element, name, photo) {
    if (!element) return;
    element.textContent = photo ? '' : initials(name);
    element.style.backgroundImage = photo ? `url("${photo}")` : '';
    element.classList.toggle('has-photo', Boolean(photo));
  }

  function renderProfile() {
    const name = store.get('prime_name', 'Default User');
    const email = store.get('prime_email', 'user@primeultraa.cloud');
    const photo = store.get('prime_photo');
    const role = store.get('prime_role', 'Premium member');
    const headerName = $('#headerName');
    const headerRole = $('#headerRole');
    const menu = $('#profileMenu');
    if (headerName) headerName.textContent = name;
    if (headerRole) headerRole.textContent = role;
    setAvatar($('#avatarSmall'), name, photo);
    if (!menu) return;
    menu.innerHTML = `<div class="profile-menu-head"><span class="avatar profile-menu-avatar" id="primeMenuAvatar"></span><strong class="profile-menu-name"></strong><small class="profile-menu-email"></small><span class="profile-menu-role"></span></div><div class="profile-menu-body"><button type="button" class="profile-menu-action" id="primeOpenSettings">${svg(ICON.user)}<span>Manage profile</span></button></div>`;
    $('.profile-menu-name', menu).textContent = name;
    $('.profile-menu-email', menu).textContent = email;
    $('.profile-menu-role', menu).textContent = role;
    setAvatar($('#primeMenuAvatar', menu), name, photo);
  }

  function initProfileMenu() {
    const trigger = $('#profileTrigger');
    const menu = $('#profileMenu');
    if (!trigger || !menu) return;
    const close = () => {
      menu.classList.add('hidden');
      trigger.setAttribute('aria-expanded', 'false');
    };
    trigger.addEventListener('click', event => {
      event.stopPropagation();
      const open = menu.classList.toggle('hidden') === false;
      trigger.setAttribute('aria-expanded', String(open));
    });
    menu.addEventListener('click', event => {
      if (!event.target.closest('#primeOpenSettings')) return;
      close();
      document.querySelector('[data-page="settings"]')?.click();
    });
    document.addEventListener('click', event => {
      if (!menu.contains(event.target) && !trigger.contains(event.target)) close();
    });
  }

  function initSettings() {
    const nameInput = $('#settingsName');
    const emailInput = $('#settingsEmail');
    const photoInput = $('#settingsPhoto');
    const saveButton = $('#saveProfile');
    if (!nameInput || !emailInput) return;
    nameInput.value = store.get('prime_name', nameInput.value || 'Default User');
    emailInput.value = store.get('prime_email', emailInput.value || 'user@primeultraa.cloud');
    if (photoInput) photoInput.accept = 'image/*';
    const toast = (en, id, error = false) => window.PrimeToast?.(L(en, id), error);

    function updatePreview(src) {
      if (!photoInput?.parentElement) return;
      let preview = $('#primePhotoPreview');
      if (!preview) {
        preview = document.createElement('div');
        preview.id = 'primePhotoPreview';
        preview.className = 'profile-photo-preview';
        preview.innerHTML = '<span class="avatar preview-avatar"></span><span><strong>Profile picture</strong><small>JPG, PNG, GIF or WebP · max 2 MB</small></span>';
        photoInput.parentElement.insertBefore(preview, photoInput);
      }
      setAvatar($('.preview-avatar', preview), nameInput.value.trim() || store.get('prime_name', 'Default User'), src || store.get('prime_photo'));
    }

    updatePreview();
    photoInput?.addEventListener('change', () => {
      const file = photoInput.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) {
        toast('Choose an image up to 2 MB.', 'Pilih gambar maksimal 2 MB.', true);
        photoInput.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => updatePreview(String(reader.result));
      reader.readAsDataURL(file);
    });
    nameInput.addEventListener('input', () => {
      if (!store.get('prime_photo')) updatePreview();
    });
    saveButton?.addEventListener('click', event => {
      event.preventDefault();
      const name = nameInput.value.trim();
      const email = emailInput.value.trim();
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        toast('Enter a valid name and email.', 'Masukkan nama dan email yang valid.', true);
        return;
      }
      const finish = photo => {
        const saved = store.set('prime_name', name) && store.set('prime_email', email) && (!photo || store.set('prime_photo', photo));
        if (!saved) {
          toast('Browser storage is full.', 'Penyimpanan browser penuh.', true);
          return;
        }
        renderProfile();
        updatePreview(photo);
        toast('Profile saved successfully.', 'Profil berhasil disimpan.');
      };
      const file = photoInput?.files?.[0];
      if (!file) {
        finish('');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => finish(String(reader.result));
      reader.onerror = () => toast('Could not read the photo.', 'Gagal membaca foto.', true);
      reader.readAsDataURL(file);
    });
  }

  const init = () => {
    addPreferenceButtons();
    setTheme(theme);
    renderProfile();
    initProfileMenu();
    initSettings();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
