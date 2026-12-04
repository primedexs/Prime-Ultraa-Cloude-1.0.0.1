/* Prime Ultraa Cloud interface polish: accessible profile, navigation and preferences. */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const storage = {
    get(key, fallback = '') { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, value); return true; } catch { return false; } }
  };
  const icon = (name) => {
    const paths = {
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
      moon: '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
      globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/>',
      dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
      back: '<path d="m15 18-6-6 6-6M20 12H9"/>',
      user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/>',
      gear: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" transform="translate(-2 -2)"/>',
      close: '<path d="m18 6-12 12M6 6l12 12"/>',
      image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
      check: '<path d="m5 12 4 4L19 6"/>'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.user}</svg>`;
  };
  const text = {
    en: { 'Overview':'Overview','WhatsApp Bot':'WhatsApp Bot','API Endpoints':'API Endpoints','Plugin Center':'Plugin Center','Subscription':'Subscription','Transactions':'Transactions','API Keys':'API Keys','API Logs':'API Logs','Settings':'Settings','Help Center':'Help Center','WORKSPACE':'WORKSPACE','MANAGEMENT':'MANAGEMENT','Need assistance?':'Need assistance?','Open help center →':'Open help center →','Workspace':'Workspace','Default User':'Default User','Premium member':'Premium member','Display name':'Display name','Email address':'Email address','Profile photo':'Profile photo','Save profile':'Save profile','Manage profile details and application preferences.':'Manage profile details and application preferences.','Monitor your bot infrastructure and API activity in one place.':'Monitor your bot infrastructure and API activity in one place.','Back':'Back','Appearance':'Appearance','Language':'Language','Light mode':'Light mode','Dark mode':'Dark mode','English':'English','Bahasa Indonesia':'Bahasa Indonesia','Profile updated successfully.':'Profile updated successfully.','Choose a profile photo':'Choose a profile photo','Photo is too large. Please choose an image under 2 MB.':'Photo is too large. Please choose an image under 2 MB.','Sidebar options':'Sidebar options','Collapse sidebar':'Collapse sidebar','Expand sidebar':'Expand sidebar','Open settings':'Open settings' },
    id: { 'Overview':'Ringkasan','WhatsApp Bot':'Bot WhatsApp','API Endpoints':'Endpoint API','Plugin Center':'Pusat Plugin','Subscription':'Langganan','Transactions':'Transaksi','API Keys':'Kunci API','API Logs':'Log API','Settings':'Pengaturan','Help Center':'Pusat Bantuan','WORKSPACE':'RUANG KERJA','MANAGEMENT':'MANAJEMEN','Need assistance?':'Butuh bantuan?','Open help center →':'Buka pusat bantuan →','Workspace':'Ruang kerja','Default User':'Pengguna Default','Premium member':'Anggota Premium','Display name':'Nama tampilan','Email address':'Alamat email','Profile photo':'Foto profil','Save profile':'Simpan profil','Manage profile details and application preferences.':'Kelola profil dan preferensi aplikasi.','Monitor your bot infrastructure and API activity in one place.':'Pantau infrastruktur bot dan aktivitas API Anda.','Back':'Kembali','Appearance':'Tampilan','Language':'Bahasa','Light mode':'Mode terang','Dark mode':'Mode gelap','English':'Inggris','Bahasa Indonesia':'Bahasa Indonesia','Profile updated successfully.':'Profil berhasil diperbarui.','Choose a profile photo':'Pilih foto profil','Photo is too large. Please choose an image under 2 MB.':'Foto terlalu besar. Pilih gambar di bawah 2 MB.','Sidebar options':'Opsi bilah samping','Collapse sidebar':'Ciutkan bilah samping','Expand sidebar':'Perluas bilah samping','Open settings':'Buka pengaturan' }
  };
  const originalText = new WeakMap();
  let applyingLanguage = false;
  function translate(lang = storage.get('prime_language', 'id')) {
    const dictionary = text[lang] || text.id;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    applyingLanguage = true;
    nodes.forEach(node => {
      if (!originalText.has(node)) originalText.set(node, node.nodeValue);
      let value = originalText.get(node);
      Object.entries(dictionary).sort((a, b) => b[0].length - a[0].length).forEach(([from, to]) => {
        value = value.split(from).join(to);
      });
      if (node.nodeValue !== value) node.nodeValue = value;
    });
    applyingLanguage = false;
    document.documentElement.lang = lang;
    const langButton = $('#primeLanguage');
    if (langButton) langButton.setAttribute('aria-label', lang === 'id' ? 'Switch language to English' : 'Ganti bahasa ke Indonesia');
  }
  function toast(message) {
    if (typeof window.PrimeToast === 'function') window.PrimeToast(message);
    else {
      let el = $('#toast');
      if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.append(el); }
      el.textContent = message; el.classList.add('show'); window.setTimeout(() => el.classList.remove('show'), 2400);
    }
  }
  function applyPhoto(photo) {
    const avatar = $('#avatarSmall');
    if (!avatar) return;
    if (photo) {
      avatar.textContent = '';
      avatar.style.backgroundImage = `url("${photo}")`;
      avatar.classList.add('has-photo');
    } else {
      avatar.style.backgroundImage = '';
      avatar.classList.remove('has-photo');
      const name = storage.get('prime_name', 'Default User');
      avatar.textContent = name.split(/\s+/).map(part => part[0] || '').join('').slice(0, 2).toUpperCase();
    }
  }
  function addPreferencesControls() {
    const actions = $('.top-actions');
    if (!actions || $('#primeTheme')) return;
    const themeButton = document.createElement('button');
    themeButton.type = 'button'; themeButton.id = 'primeTheme'; themeButton.className = 'icon-btn preference-toggle';
    themeButton.innerHTML = `${icon(storage.get('prime_theme', 'light') === 'dark' ? 'sun' : 'moon')}<span class="sr-only">Toggle dark or light mode</span>`;
    themeButton.title = storage.get('prime_theme', 'light') === 'dark' ? 'Light mode' : 'Dark mode';
    themeButton.addEventListener('click', () => setTheme(storage.get('prime_theme', 'light') === 'dark' ? 'light' : 'dark'));
    const languageButton = document.createElement('button');
    languageButton.type = 'button'; languageButton.id = 'primeLanguage'; languageButton.className = 'icon-btn preference-toggle language-toggle';
    languageButton.innerHTML = `${icon('globe')}<span class="language-code">${storage.get('prime_language', 'id') === 'id' ? 'ID' : 'EN'}</span>`;
    languageButton.title = 'Change language';
    languageButton.addEventListener('click', () => {
      const lang = storage.get('prime_language', 'id') === 'id' ? 'en' : 'id';
      storage.set('prime_language', lang); languageButton.querySelector('.language-code').textContent = lang.toUpperCase();
      translate(lang);
    });
    const profileWrap = $('.profile-wrap', actions);
    actions.insertBefore(themeButton, profileWrap || null);
    actions.insertBefore(languageButton, profileWrap || null);
  }
  function setTheme(theme) {
    storage.set('prime_theme', theme);
    document.documentElement.dataset.theme = theme;
    const button = $('#primeTheme');
    if (button) {
      button.innerHTML = `${icon(theme === 'dark' ? 'sun' : 'moon')}<span class="sr-only">Toggle dark or light mode</span>`;
      button.title = theme === 'dark' ? 'Light mode' : 'Dark mode';
      button.setAttribute('aria-label', button.title);
    }
  }
  function enhanceProfile() {
    const trigger = $('#profileTrigger'), menu = $('#profileMenu');
    if (!trigger || !menu) return;
    const name = storage.get('prime_name', 'Default User');
    const email = storage.get('prime_email', 'user@primeultraa.cloud');
    const nameEl = $('#headerName');
    const roleEl = $('#headerRole');
    if (nameEl) nameEl.textContent = name;
    if (roleEl) roleEl.textContent = 'Premium member';
    applyPhoto(storage.get('prime_photo'));
    menu.innerHTML = `<div class="profile-card-head"><span class="avatar profile-card-avatar" id="primeProfileAvatar"></span><div><strong id="primeProfileName"></strong><small id="primeProfileEmail"></small></div></div><button type="button" class="profile-menu-action" data-page="settings">${icon('gear')}<span>Manage profile</span></button>`;
    $('#primeProfileName').textContent = name;
    $('#primeProfileEmail').textContent = email;
    const cardAvatar = $('#primeProfileAvatar');
    const photo = storage.get('prime_photo');
    if (photo) cardAvatar.style.backgroundImage = `url("${photo}")`;
    else cardAvatar.textContent = name.split(/\s+/).map(part => part[0] || '').join('').slice(0, 2).toUpperCase();
    trigger.setAttribute('aria-haspopup', 'true');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', event => { event.stopPropagation(); menu.classList.toggle('hidden'); trigger.setAttribute('aria-expanded', String(!menu.classList.contains('hidden'))); });
    document.addEventListener('click', event => { if (!menu.contains(event.target) && !trigger.contains(event.target)) { menu.classList.add('hidden'); trigger.setAttribute('aria-expanded', 'false'); } });
  }
  function enhanceSettings() {
    const settings = $('#page-settings');
    if (!settings) return;
    const nameInput = $('#settingsName'), emailInput = $('#settingsEmail'), photoInput = $('#settingsPhoto');
    if (nameInput) nameInput.value = storage.get('prime_name', nameInput.value || 'Default User');
    if (emailInput) emailInput.value = storage.get('prime_email', emailInput.value || 'user@primeultraa.cloud');
    if (!photoInput) return;
    photoInput.accept = 'image/*';
    photoInput.setAttribute('aria-label', 'Choose a profile photo');
    let preview = $('#primePhotoPreview');
    if (!preview) {
      preview = document.createElement('div'); preview.id = 'primePhotoPreview'; preview.className = 'profile-photo-preview';
      photoInput.parentElement.insertBefore(preview, photoInput);
    }
    function updatePreview(src) {
      const photo = src || storage.get('prime_photo');
      const displayName = nameInput?.value || storage.get('prime_name', 'Default User');
      preview.innerHTML = `<span class="avatar preview-avatar"></span><span><strong>Profile picture</strong><small>Choose any JPG, PNG, GIF or WebP image (max 2 MB).</small></span>`;
      const avatar = $('.preview-avatar', preview);
      if (photo) avatar.style.backgroundImage = `url("${photo}")`;
      else avatar.textContent = displayName.split(/\s+/).map(part => part[0] || '').join('').slice(0, 2).toUpperCase();
    }
    updatePreview();
    photoInput.addEventListener('change', () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { toast('Please select a valid image file.'); photoInput.value = ''; return; }
      if (file.size > 2 * 1024 * 1024) { toast(text.id['Photo is too large. Please choose an image under 2 MB.']); photoInput.value = ''; return; }
      const reader = new FileReader();
      reader.onload = () => updatePreview(String(reader.result));
      reader.readAsDataURL(file);
    });
    nameInput?.addEventListener('input', () => { if (!storage.get('prime_photo')) updatePreview(); });
    $('#saveProfile')?.addEventListener('click', event => {
      event.preventDefault();
      const save = $('#saveProfile');
      const newName = (nameInput?.value || '').trim();
      const newEmail = (emailInput?.value || '').trim();
      if (!newName || !newEmail) { toast('Please enter a name and email address.'); return; }
      storage.set('prime_name', newName); storage.set('prime_email', newEmail);
      const file = photoInput.files && photoInput.files[0];
      const finish = () => {
        if ($('#headerName')) $('#headerName').textContent = newName;
        $('#primeProfileName') && ($('#primeProfileName').textContent = newName);
        $('#primeProfileEmail') && ($('#primeProfileEmail').textContent = newEmail);
        applyPhoto(storage.get('prime_photo'));
        const cardAvatar = $('#primeProfileAvatar');
        if (cardAvatar) {
          const photo = storage.get('prime_photo');
          cardAvatar.style.backgroundImage = photo ? `url("${photo}")` : '';
          cardAvatar.textContent = photo ? '' : newName.split(/\s+/).map(part => part[0] || '').join('').slice(0, 2).toUpperCase();
        }
        if (save) save.innerHTML = `${icon('check')} Saved`;
        toast(text[storage.get('prime_language', 'id')]['Profile updated successfully.']);
        window.setTimeout(() => { if (save) save.textContent = 'Save profile'; }, 1800);
      };
      if (file) {
        const reader = new FileReader();
        reader.onload = () => {
          if (!storage.set('prime_photo', String(reader.result))) { toast('Unable to save this image in browser storage.'); return; }
          finish();
        };
        reader.onerror = () => toast('Could not read the selected image.');
        reader.readAsDataURL(file);
      } else finish();
    });
  }
  function enhanceNavigation() {
    const sidebar = $('#sidebar');
    const links = $$('[data-page]');
    let history = [];
    let ignoreHistory = false;
    const currentPage = () => $('.page.active')?.id.replace(/^page-/, '') || 'overview';
    const titleFor = page => ($(`[data-page="${page}"]`)?.textContent || page).trim();
    function goBack() {
      const previous = history.pop() || 'overview';
      ignoreHistory = true;
      const link = $(`[data-page="${previous}"]`);
      if (link) link.click();
      window.setTimeout(() => { ignoreHistory = false; }, 0);
    }
    document.addEventListener('click', event => {
      const link = event.target.closest('[data-page]');
      if (!link || ignoreHistory) return;
      const next = link.getAttribute('data-page');
      const current = currentPage();
      if (next && current !== next && current !== 'overview') history.push(current);
    }, true);
    $$('.page').forEach(page => {
      const head = $('.page-head', page);
      if (!head || $('.page-back', head)) return;
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'page-back'; button.innerHTML = `${icon('back')}<span>Back</span>`;
      button.setAttribute('aria-label', 'Back to previous menu');
      button.addEventListener('click', goBack);
      head.insertBefore(button, head.firstChild);
    });
    if (sidebar && !$('#sidebarMore')) {
      const more = document.createElement('button');
      more.type = 'button'; more.id = 'sidebarMore'; more.className = 'sidebar-more';
      more.setAttribute('aria-label', 'Sidebar options'); more.setAttribute('aria-expanded', 'false');
      more.innerHTML = `${icon('dots')}<span>More options</span>`;
      const menu = document.createElement('div'); menu.className = 'sidebar-more-menu hidden'; menu.id = 'sidebarMoreMenu';
      menu.innerHTML = `<button type="button" data-sidebar-action="collapse">${icon('dots')}<span>Collapse sidebar</span></button><button type="button" data-sidebar-action="settings">${icon('gear')}<span>Open settings</span></button>`;
      const bottom = $('.sidebar-bottom', sidebar);
      (bottom || sidebar).prepend(more, menu);
      more.addEventListener('click', event => { event.stopPropagation(); menu.classList.toggle('hidden'); more.setAttribute('aria-expanded', String(!menu.classList.contains('hidden'))); });
      menu.addEventListener('click', event => {
        const action = event.target.closest('[data-sidebar-action]')?.dataset.sidebarAction;
        if (action === 'collapse') {
          sidebar.classList.toggle('collapsed');
          const label = $('[data-sidebar-action="collapse"] span', menu);
          if (label) label.textContent = sidebar.classList.contains('collapsed') ? 'Expand sidebar' : 'Collapse sidebar';
        }
        if (action === 'settings') $('[data-page="settings"]', sidebar)?.click();
        menu.classList.add('hidden'); more.setAttribute('aria-expanded', 'false');
      });
      document.addEventListener('click', event => { if (!menu.contains(event.target) && !more.contains(event.target)) menu.classList.add('hidden'); });
    }
    const mobileToggle = $('#mobileToggle');
    mobileToggle?.addEventListener('click', () => sidebar?.classList.toggle('open'));
    links.forEach(link => link.addEventListener('click', () => { if (window.innerWidth <= 820) sidebar?.classList.remove('open'); }));
    document.addEventListener('keydown', event => { if (event.key === 'Escape') { $('#profileMenu')?.classList.add('hidden'); $('#sidebarMoreMenu')?.classList.add('hidden'); sidebar?.classList.remove('open'); } });
  }

  function init() {
    const styleLink = document.createElement('link');
    styleLink.rel = 'stylesheet'; styleLink.href = 'css/prime-polish.css'; document.head.append(styleLink);
    addPreferencesControls();
    setTheme(storage.get('prime_theme', 'light'));
    enhanceProfile(); enhanceSettings(); enhanceNavigation();
    const language = storage.get('prime_language', 'id');
    const code = $('#primeLanguage .language-code'); if (code) code.textContent = language.toUpperCase();
    translate(language);
    const observer = new MutationObserver(records => {
      if (applyingLanguage) return;
      if (records.some(record => record.addedNodes.length)) translate(storage.get('prime_language', 'id'));
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
