/* Profile, preferences and appearance for Prime Ultraa Cloud. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const get = (k, fallback = '') => { try { return localStorage.getItem(k) ?? fallback; } catch { return fallback; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
  const initials = s => (s || 'Default User').trim().split(/\s+/).map(x => x[0] || '').join('').slice(0, 2).toUpperCase();
  const labels = {
    en: { 'Ringkasan':'Overview','Bot WhatsApp':'WhatsApp Bot','Endpoint API':'API Endpoints','Pusat Plugin':'Plugin Center','Langganan':'Subscription','Transaksi':'Transactions','Kunci API':'API Keys','Log API':'API Logs','Pengaturan':'Settings','Pusat Bantuan':'Help Center','Ruang kerja':'Workspace','RUANG KERJA':'WORKSPACE','MANAJEMEN':'MANAGEMENT','Butuh bantuan?':'Need assistance?','Buka pusat bantuan →':'Open help center →','Nama tampilan':'Display name','Alamat email':'Email address','Foto profil':'Profile photo','Simpan profil':'Save profile','Kelola profil dan preferensi aplikasi.':'Manage profile details and application preferences.','Pantau infrastruktur bot dan aktivitas API Anda.':'Monitor your bot infrastructure and API activity in one place.','Segarkan data':'Refresh data','Ringkasan penggunaan':'Usage summary','Aktivitas API terbaru':'Recent API activity','Paket saat ini':'Current plan','Atur langganan':'Manage subscription','Kembali':'Back','Buka Bot WhatsApp':'Open WhatsApp Bot','Perbarui profil':'Update profile','Mode simulasi':'SIMULATION MODE','Buat pratinjau QR':'Generate QR preview','Buat pratinjau kode pairing':'Generate pairing preview','Endpoint API':'API Endpoints','Cari endpoint...':'Search endpoints...','Pusat plugin':'Plugin Center','Paket langganan':'Subscription plans','Buat Kunci API':'Generate API Key','Salin Kunci API':'Copy API Key','Mode terang':'Light mode','Mode gelap':'Dark mode','Profil berhasil disimpan.':'Profile saved successfully.','Format email tidak valid.':'Invalid email format.' },
    id: { 'Overview':'Ringkasan','WhatsApp Bot':'Bot WhatsApp','API Endpoints':'Endpoint API','Plugin Center':'Pusat Plugin','Subscription':'Langganan','Transactions':'Transaksi','API Keys':'Kunci API','API Logs':'Log API','Settings':'Pengaturan','Help Center':'Pusat Bantuan','Workspace':'Ruang kerja','WORKSPACE':'RUANG KERJA','MANAGEMENT':'MANAJEMEN','Need assistance?':'Butuh bantuan?','Open help center →':'Buka pusat bantuan →','Display name':'Nama tampilan','Email address':'Alamat email','Profile photo':'Foto profil','Save profile':'Simpan profil','Manage profile details and application preferences.':'Kelola profil dan preferensi aplikasi.','Monitor your bot infrastructure and API activity in one place.':'Pantau infrastruktur bot dan aktivitas API Anda.','Refresh data':'Segarkan data','Usage summary':'Ringkasan penggunaan','Recent API activity':'Aktivitas API terbaru','Current plan':'Paket saat ini','Manage subscription':'Atur langganan','Back':'Kembali','Open WhatsApp Bot':'Buka Bot WhatsApp','Update profile':'Perbarui profil','SIMULATION MODE':'MODE SIMULASI','Generate QR preview':'Buat pratinjau QR','Generate pairing preview':'Buat pratinjau kode pairing','Search endpoints...':'Cari endpoint...','Subscription plans':'Paket langganan','Generate API Key':'Buat Kunci API','Copy API Key':'Salin Kunci API','Light mode':'Mode terang','Dark mode':'Mode gelap','Profile saved successfully.':'Profil berhasil disimpan.','Invalid email format.':'Format email tidak valid.' }
  };
  const translate = lang => {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => { const key = el.dataset.i18n; if (labels[lang]?.[key]) el.textContent = labels[lang][key]; });
    document.querySelectorAll('[data-page]').forEach(el => { const raw = el.dataset.originalLabel || el.textContent.trim(); if (!el.dataset.originalLabel) el.dataset.originalLabel = raw; el.childNodes.forEach(n => { if (n.nodeType === 3 && n.nodeValue.trim()) n.nodeValue = (labels[lang]?.[n.nodeValue.trim()] || labels[lang === 'id' ? 'en' : 'id']?.[n.nodeValue.trim()] || n.nodeValue).replace(/^.*$/, labels[lang]?.[n.nodeValue.trim()] || n.nodeValue); }); });
    const code = $('#primeLanguage .language-code'); if (code) code.textContent = lang.toUpperCase();
  };
  const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  const paths = { moon:'<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>', sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', globe:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0-20"/>' };
  const setTheme = theme => {
    theme = theme === 'dark' ? 'dark' : 'light'; document.documentElement.dataset.theme = theme; set('prime_theme', theme);
    const button = $('#primeTheme'); if (button) { button.innerHTML = `${icon(paths[theme === 'dark' ? 'sun' : 'moon'])}<span class="sr-only">Toggle theme</span>`; button.title = theme === 'dark' ? 'Light mode' : 'Dark mode'; button.setAttribute('aria-label', button.title); }
  };
  const addControl = (id, content, title, action) => {
    if ($('#' + id)) return;
    const host = $('.top-actions'); if (!host) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'icon-btn preference-toggle'; b.innerHTML = content; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', action); host.insertBefore(b, $('.profile-wrap', host) || null);
  };
  const renderProfile = () => {
    const name = get('prime_name', 'Default User'), email = get('prime_email', 'user@primeultraa.cloud'), photo = get('prime_photo');
    if ($('#headerName')) $('#headerName').textContent = name;
    if ($('#headerRole')) $('#headerRole').textContent = get('prime_role', 'Premium member');
    const avatar = $('#avatarSmall');
    if (avatar) { avatar.textContent = photo ? '' : initials(name); avatar.style.backgroundImage = photo ? `url("${photo}")` : ''; avatar.classList.toggle('has-photo', Boolean(photo)); }
    const menu = $('#profileMenu');
    if (menu) {
      menu.innerHTML = '<div class="profile-card-head"><span class="avatar profile-card-avatar" id="primeProfileAvatar"></span><div><strong id="primeProfileName"></strong><small id="primeProfileEmail"></small></div></div><button type="button" class="profile-menu-action" id="primeOpenSettings">⚙ <span>Manage profile</span></button>';
      $('#primeProfileName').textContent = name; $('#primeProfileEmail').textContent = email;
      const a = $('#primeProfileAvatar'); a.textContent = photo ? '' : initials(name); a.style.backgroundImage = photo ? `url("${photo}")` : '';
    }
  };
  const init = () => {
    addControl('primeTheme', '', 'Toggle theme', () => setTheme(get('prime_theme', 'light') === 'dark' ? 'light' : 'dark'));
    addControl('primeLanguage', `${icon(paths.globe)}<span class="language-code"></span>`, 'Change language', () => { const next = get('prime_language', 'id') === 'id' ? 'en' : 'id'; set('prime_language', next); translate(next); window.PrimeToast?.(next === 'id' ? 'Bahasa Indonesia' : 'English'); });
    setTheme(get('prime_theme', 'light')); translate(get('prime_language', 'id'));
    const trigger = $('#profileTrigger'), menu = $('#profileMenu'); renderProfile();
    trigger?.addEventListener('click', e => { e.stopPropagation(); const open = menu?.classList.toggle('hidden') === false; trigger.setAttribute('aria-expanded', String(open)); });
    document.addEventListener('click', e => { if (menu && !menu.contains(e.target) && !trigger?.contains(e.target)) { menu.classList.add('hidden'); trigger?.setAttribute('aria-expanded', 'false'); } });
    $('#primeOpenSettings')?.addEventListener('click', () => { menu?.classList.add('hidden'); document.querySelector('[data-page="settings"]')?.click(); });
    const nameInput = $('#settingsName'), emailInput = $('#settingsEmail'), photoInput = $('#settingsPhoto'), saveButton = $('#saveProfile');
    if (nameInput) nameInput.value = get('prime_name', nameInput.value || 'Default User');
    if (emailInput) emailInput.value = get('prime_email', emailInput.value || 'user@primeultraa.cloud');
    if (photoInput) photoInput.accept = 'image/*';
    const updatePreview = src => {
      if (!photoInput?.parentElement) return;
      let preview = $('#primePhotoPreview'); if (!preview) { preview = document.createElement('div'); preview.id = 'primePhotoPreview'; preview.className = 'profile-photo-preview'; photoInput.parentElement.insertBefore(preview, photoInput); }
      preview.innerHTML = '<span class="avatar preview-avatar"></span><span><strong>Profile picture</strong><small>JPG, PNG, GIF or WebP · max 2 MB</small></span>';
      const av = $('.preview-avatar', preview), image = src || get('prime_photo'); av.textContent = image ? '' : initials(nameInput?.value || get('prime_name', 'Default User')); av.style.backgroundImage = image ? `url("${image}")` : '';
    };
    updatePreview();
    photoInput?.addEventListener('change', () => { const f = photoInput.files?.[0]; if (!f) return; if (!f.type.startsWith('image/') || f.size > 2 * 1024 * 1024) { window.PrimeToast?.('Pilih gambar maksimal 2 MB.', true); photoInput.value = ''; return; } const r = new FileReader(); r.onload = () => updatePreview(String(r.result)); r.readAsDataURL(f); });
    nameInput?.addEventListener('input', () => { if (!get('prime_photo')) updatePreview(); });
    saveButton?.addEventListener('click', e => {
      e.preventDefault(); const name = nameInput?.value.trim(), email = emailInput?.value.trim();
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) { window.PrimeToast?.('Masukkan nama dan email yang valid.', true); return; }
      const finish = photo => { if (!set('prime_name', name) || !set('prime_email', email) || (photo && !set('prime_photo', photo))) { window.PrimeToast?.('Penyimpanan browser penuh.', true); return; } renderProfile(); updatePreview(photo || get('prime_photo')); window.PrimeToast?.('Profil berhasil disimpan.'); };
      const f = photoInput?.files?.[0]; if (f) { const r = new FileReader(); r.onload = () => finish(String(r.result)); r.onerror = () => window.PrimeToast?.('Gagal membaca foto.', true); r.readAsDataURL(f); } else finish(get('prime_photo'));
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();
