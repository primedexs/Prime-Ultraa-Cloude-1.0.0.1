/* App entry point. Shows the full dashboard layout. Account data comes only from the backend.
   Sections without a backend show "Belum tersedia". The GitHub Pages mirror never calls the API. */
import { $, $$, h, notify, setBusy, stateBlock, t, isEnglish } from './dom.js';
import { get, isPrimaryOrigin, PRIMARY_ORIGIN } from './api.js';
import { login, logout, register, restoreSession, validateLogin, validateRegistration } from './auth.js';
import { createRouter, parseHash } from './router.js';
import { applyStaticText, getLanguage, setLanguage } from './i18n.js';
import { renderSection, resetAccountState } from './dashboard.js';

// Keys written by the old demo, including raw API keys. They are removed from this browser on every load.
const LEGACY_KEYS = [
  'prime_name', 'prime_email', 'prime_photo', 'prime_role', 'prime_plan',
  'prime_custom_keys', 'prime_logs', 'prime_plugins', 'prime_api_keys', 'prime_console',
];

// Menu and page titles: [Indonesian, English].
const PAGE_TITLES = {
  overview: ['Ringkasan', 'Overview'],
  bot: ['Bot WhatsApp', 'WhatsApp Bot'],
  endpoints: ['Endpoint API', 'API Endpoints'],
  plugins: ['Pusat Plugin', 'Plugin Center'],
  subscription: ['Langganan', 'Subscription'],
  transactions: ['Transaksi', 'Transactions'],
  keys: ['Kunci API', 'API Keys'],
  usage: ['Log API', 'API Logs'],
  settings: ['Pengaturan', 'Settings'],
  agent: ['Agent Human', 'Agent Human'],
  profile: ['Profil', 'Profile'],
  support: ['Prime AI Support', 'Prime AI Support'],
};
// Not connected to a backend yet. They show "Belum tersedia" and never show sample data.
const PLACEHOLDER_SECTIONS = new Set(['bot', 'plugins', 'transactions', 'agent']);
const SOURCE_LABEL = { api_key: 'API key', support_chat: 'Prime AI Support' };

const ERRORS = {
  invalid_credentials: ['Email atau password salah.', 'Incorrect email or password.'],
  email_not_confirmed: ['Konfirmasi email Anda terlebih dahulu. Cek kotak masuk.', 'Please confirm your email first. Check your inbox.'],
  rate_limited: ['Terlalu banyak percobaan. Coba lagi sebentar.', 'Too many attempts. Please try again shortly.'],
  unauthenticated: ['Sesi Anda telah berakhir. Silakan masuk kembali.', 'Your session has ended. Please log in again.'],
  network_error: ['Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 'Could not reach the server. Check your internet connection.'],
  timeout: ['Server terlambat merespons. Silakan coba lagi.', 'The server took too long to respond. Please try again.'],
  auth_unavailable: ['Layanan login sedang tidak tersedia. Coba lagi sebentar.', 'Sign-in is temporarily unavailable. Please try again shortly.'],
  internal_error: ['Terjadi kesalahan di server. Silakan coba lagi.', 'Something went wrong on the server. Please try again.'],
};

const ICON_MOON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const ICON_SUN = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const ICON_SERVER = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/></svg>';

const $sidebar = $('#sidebar');
const $nav = $('#nav');
const $sidebarBottom = $('#sidebarBottom');
const $logout = $('#logoutButton');
const $view = $('#view');
const $crumb = $('#crumb');
const $profileWrap = $('#profileWrap');
const $profileMenu = $('#profileMenu');

let current = null; // last route, reused when the language changes
let routerStarted = false;
let accountCache = null; // result of GET /api/profile, cleared on logout

const view = (nodes) => $view.replaceChildren(...nodes);
const formatNumber = (value) => Number(value).toLocaleString(isEnglish() ? 'en-US' : 'id-ID');
const formatDate = (iso) => new Date(iso).toLocaleString(isEnglish() ? 'en-GB' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const initial = (email) => (email ? email.charAt(0).toUpperCase() : '?');

function messageFor(error) {
  const pair = ERRORS[error?.code];
  if (pair) return t(pair[0], pair[1]);
  return error?.message || t('Terjadi kesalahan. Silakan coba lagi.', 'Something went wrong. Please try again.');
}

function retryButton(action) {
  return h('button', { class: 'btn primary', type: 'button', onClick: action }, t('Coba lagi', 'Try again'));
}

function errorLine() {
  return h('p', { class: 'muted', role: 'alert', style: 'color:#b44b4b', hidden: true });
}

function showError(element, message) {
  element.textContent = message || '';
  element.hidden = !message;
}

// Theme and language are display preferences. They are saved locally and never used for account data.
function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0d1823' : '#f4faff');
  try {
    localStorage.setItem('prime_theme', next);
  } catch {
    // Storage unavailable: the choice lasts for this page only.
  }
  renderToggles();
}

function renderToggles() {
  const dark = document.documentElement.dataset.theme === 'dark';
  const themeButton = $('#themeToggle');
  themeButton.innerHTML = dark ? ICON_SUN : ICON_MOON;
  themeButton.title = dark ? t('Mode terang', 'Light mode') : t('Mode gelap', 'Dark mode');
  themeButton.setAttribute('aria-label', themeButton.title);

  const langButton = $('#langToggle');
  langButton.textContent = getLanguage().toUpperCase();
  langButton.title = t('Ganti bahasa', 'Change language');
  langButton.setAttribute('aria-label', langButton.title);
}

function loadPreferences() {
  let theme = 'light';
  let lang = 'id';
  try {
    theme = localStorage.getItem('prime_theme') === 'dark' ? 'dark' : 'light';
    lang = localStorage.getItem('prime_language') === 'en' ? 'en' : 'id';
  } catch {
    // Defaults.
  }
  document.documentElement.lang = lang;
  applyTheme(theme);
  applyStaticText();
}

function clearLegacyStorage() {
  try {
    for (const key of LEGACY_KEYS) localStorage.removeItem(key);
  } catch {
    // Storage unavailable.
  }
}

function loadAppStyles() {
  if (document.getElementById('appStyles')) return;
  const link = document.createElement('link');
  link.id = 'appStyles';
  link.rel = 'stylesheet';
  link.href = 'css/app.css';
  document.head.append(link);
}

// Sidebar, breadcrumb, and support card texts. Runs on every route, so a language change applies everywhere.
function labelShell() {
  $('#crumbRoot').textContent = t('Ruang kerja', 'Workspace');
  $('#backLabel').textContent = t('Kembali', 'Back');
  $('#navWorkspace').textContent = t('RUANG KERJA', 'WORKSPACE');
  $('#navManagement').textContent = t('MANAJEMEN', 'MANAGEMENT');
  $('#supportTitle').textContent = t('Butuh bantuan?', 'Need assistance?');
  $('#supportText').textContent = t('Kunjungi pusat bantuan untuk panduan setup dan dukungan.', 'Visit our help center for setup guides and support.');
  $('#supportLink').textContent = t('Buka pusat bantuan →', 'Open help center →');
  $logout.textContent = t('Keluar', 'Log out');
  for (const link of $$('.nav-link')) {
    const pair = PAGE_TITLES[link.dataset.section];
    if (pair) link.querySelector('span').textContent = t(pair[0], pair[1]);
  }
}

/* ---------- Profile menu (avatar in the top bar) ---------- */

async function loadAccount() {
  if (!accountCache) accountCache = await get('/api/profile');
  return accountCache;
}

function closeProfileMenu() {
  $profileMenu.classList.add('hidden');
  $('#profileTrigger').setAttribute('aria-expanded', 'false');
}

function updateHeader(auth, account) {
  const email = auth?.user?.email || '';
  $('#headerName').textContent = account?.profile?.display_name || email;
  $('#headerRole').textContent = account?.plan?.name ?? '';
  $('#userAvatar').textContent = initial(email);
  renderProfileMenu(email, account);
}

function renderProfileMenu(email, account) {
  const name = account?.profile?.display_name || email;
  $profileMenu.replaceChildren(
    h('div', { class: 'profile-menu-head' },
      h('span', { class: 'avatar profile-menu-avatar' }, initial(email)),
      h('strong', { class: 'profile-menu-name' }, name),
      h('small', { class: 'profile-menu-email' }, email),
      h('span', { class: 'profile-menu-role' }, account?.plan?.name ?? '')),
    h('div', { class: 'profile-menu-body' },
      h('button', { class: 'profile-menu-action', type: 'button', onClick: () => { closeProfileMenu(); navigate('profile'); } },
        t('Kelola profil', 'Manage profile')),
      h('button', { class: 'profile-menu-action', type: 'button', onClick: () => { closeProfileMenu(); onLogout(); } },
        t('Keluar', 'Log out'))));
}

/* ---------- Dashboard pieces ---------- */

function pageHead(kickerId, kickerEn, title) {
  return h('div', { class: 'page-head' },
    h('div', {}, h('small', { class: 'eyebrow' }, t(kickerId, kickerEn)), h('h1', {}, title)));
}

function sectionHead(title, hint) {
  return h('div', { class: 'section-head' }, h('div', {}, h('h2', {}, title), h('p', {}, hint)));
}

function stat(label, value, hint) {
  return h('article', { class: 'stat' }, h('label', {}, label), h('strong', {}, value), h('small', {}, hint));
}

function hero() {
  const icon = h('i', {});
  icon.innerHTML = ICON_SERVER;
  return h('section', { class: 'hero' },
    h('div', {},
      h('span', { class: 'tag' }, 'PRIME ULTRAA CLOUD'),
      h('h2', {}, t('Ruang kerja otomatisasi Anda, siap berkembang.', 'Your automation workspace, built to scale.')),
      h('p', {}, t('Kelola API key, pemakaian, dan langganan dari satu dashboard.', 'Manage API keys, usage, and your subscription from one dashboard.')),
      h('button', { class: 'btn light', type: 'button', onClick: () => navigate('keys') }, t('Buat API key →', 'Create an API key →'))),
    h('div', { class: 'hero-graphic', 'aria-hidden': 'true' }, h('div', { class: 'orb' }), icon, h('span', {}, 'SECURE CLOUD')));
}

function recentRow(row) {
  return h('tr', {},
    h('td', {}, h('code', {}, row.endpoint)),
    h('td', {}, SOURCE_LABEL[row.source] ?? t('Sesi', 'Session')),
    h('td', {}, formatDate(row.created_at)));
}

function recentTable(rows) {
  if (rows.length === 0) {
    return h('p', { class: 'muted' }, t('Belum ada permintaan yang tercatat.', 'No requests recorded yet.'));
  }
  return h('div', { class: 'table-scroll' },
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Endpoint'), h('th', {}, t('Sumber', 'Source')), h('th', {}, t('Waktu', 'Time')))),
      h('tbody', {}, rows.slice(0, 5).map(recentRow))));
}

function overviewNodes(account, usage, keys) {
  const days = usage.daily ?? [];
  const total = days.reduce((sum, bucket) => sum + bucket.count, 0);
  const peak = Math.max(1, ...days.map((bucket) => bucket.count));
  const bars = h('div', {
    class: 'bars',
    style: 'height:36px;margin-top:10px',
    role: 'img',
    'aria-label': t('Grafik permintaan 7 hari', 'Requests, last 7 days'),
  }, days.map((bucket) => h('i', {
    style: `height:${Math.max(8, Math.round((bucket.count / peak) * 100))}%`,
    title: formatNumber(bucket.count),
  })));
  const unavailable = t('Belum tersedia', 'Not available yet');
  const keyValue = keys.api_keys_allowed
    ? `${keys.active_count} / ${keys.limit}`
    : t('Tidak tersedia di Free', 'Not available on Free');

  return [
    pageHead('RINGKASAN WORKSPACE', 'WORKSPACE OVERVIEW', t('Ringkasan', 'Overview')),
    h('button', { class: 'btn primary', type: 'button', onClick: renderOverview }, t('Segarkan data', 'Refresh data')),
    hero(),
    sectionHead(t('Ringkasan penggunaan', 'Usage summary'), account.plan.name),
    h('div', { class: 'stats' },
      stat(t('Permintaan API', 'API requests'), formatNumber(total), bars),
      stat(t('Bot aktif', 'Active bots'), unavailable, t('Integrasi WhatsApp belum aktif', 'WhatsApp integration is not active yet')),
      stat(t('Plugin aktif', 'Enabled plugins'), unavailable, t('Pusat plugin belum aktif', 'Plugin center is not active yet')),
      stat(t('Kunci API aktif', 'Active API keys'), keyValue, t('Batas mengikuti paket', 'Limited by your plan'))),
    h('section', { class: 'panel', style: 'margin-top:15px' },
      h('div', { class: 'panel-head' },
        h('div', {},
          h('h3', {}, t('Aktivitas API terbaru', 'Recent API activity')),
          h('p', {}, t('Permintaan terbaru di akun Anda', 'Latest requests on your account'))),
        h('a', { href: '#/dashboard/usage' }, t('Lihat semua →', 'View all →'))),
      recentTable(usage.recent ?? [])),
  ];
}

async function renderOverview() {
  view([stateBlock('info', t('Memuat data akun…', 'Loading your account…'))]);
  try {
    const [account, usage, keys] = await Promise.all([loadAccount(), get('/api/usage'), get('/api/keys')]);
    view(overviewNodes(account, usage, keys));
  } catch (failure) {
    view([stateBlock('error', messageFor(failure), retryButton(renderOverview))]);
  }
}

function placeholderNodes(section) {
  const [idTitle, enTitle] = PAGE_TITLES[section];
  return [
    pageHead(idTitle.toUpperCase(), enTitle.toUpperCase(), t(idTitle, enTitle)),
    h('section', { class: 'panel', style: 'margin-top:15px' },
      h('h3', {}, t('Belum tersedia', 'Not available yet')),
      h('p', { class: 'muted' }, t(
        'Fitur ini belum terhubung ke server, jadi tidak ada data yang ditampilkan.',
        'This feature is not connected to the server yet, so no data is shown.'
      ))),
  ];
}

function endpointRow(row) {
  return h('tr', {}, h('td', {}, row[0]), h('td', {}, h('code', {}, row[1])), h('td', {}, row[2]));
}

function endpointNodes() {
  const rows = [
    ['GET', '/api/v1/me', t('Profil dan paket akun', 'Account profile and plan')],
    ['GET', '/api/v1/usage', t('Kuota dan pemakaian 24 jam', 'Quota and usage for 24 hours')],
  ];
  return [
    pageHead('DOKUMENTASI', 'DOCUMENTATION', t('Endpoint API', 'API Endpoints')),
    h('section', { class: 'panel', style: 'margin-top:15px' },
      h('p', { class: 'muted' }, t(
        'Kirim API key di header Authorization: Bearer <API key>. Setiap panggilan memotong satu request dari kuota Anda.',
        'Send your API key in the Authorization: Bearer <API key> header. Each call uses one request from your quota.'
      )),
      h('div', { class: 'table-scroll' },
        h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, t('Metode', 'Method')), h('th', {}, 'Endpoint'), h('th', {}, t('Keterangan', 'Description')))),
          h('tbody', {}, rows.map(endpointRow))))),
  ];
}

/* ---------- GitHub Pages mirror: layout only, no API calls ---------- */

function mirrorNotice() {
  return h('section', { class: 'panel', style: 'margin-bottom:15px' },
    h('h3', {}, t('Pratinjau', 'Preview')),
    h('p', { class: 'muted' }, t(
      'Akun, langganan, dan API key hanya tersedia di alamat resmi.',
      'Accounts, subscriptions, and API keys are only available on the official address.'
    )),
    h('a', { class: 'btn primary', href: PRIMARY_ORIGIN }, t('Buka alamat resmi', 'Open the official site')));
}

function renderMirror(section) {
  if (section === 'overview') {
    const unavailable = t('Belum tersedia', 'Not available yet');
    return view([
      pageHead('RINGKASAN WORKSPACE', 'WORKSPACE OVERVIEW', t('Ringkasan', 'Overview')),
      mirrorNotice(),
      hero(),
      h('div', { class: 'stats' },
        stat(t('Permintaan API', 'API requests'), unavailable, t('Tersedia setelah login', 'Available after sign-in')),
        stat(t('Bot aktif', 'Active bots'), unavailable, t('Integrasi WhatsApp belum aktif', 'WhatsApp integration is not active yet')),
        stat(t('Plugin aktif', 'Enabled plugins'), unavailable, t('Pusat plugin belum aktif', 'Plugin center is not active yet')),
        stat(t('Kunci API aktif', 'Active API keys'), unavailable, t('Tersedia setelah login', 'Available after sign-in'))),
    ]);
  }
  if (section === 'endpoints') return view([mirrorNotice(), ...endpointNodes()]);
  if (PLACEHOLDER_SECTIONS.has(section)) return view([mirrorNotice(), ...placeholderNodes(section)]);
  return view([
    mirrorNotice(),
    stateBlock('info', t('Bagian ini memerlukan login di alamat resmi.', 'This section requires sign-in on the official address.')),
  ]);
}

function startMirror() {
  const show = () => {
    const { section } = parseHash();
    const active = PAGE_TITLES[section] ? section : 'overview';
    renderRoute({ page: 'dashboard', section: active, auth: { user: null }, mirror: true });
  };
  window.addEventListener('hashchange', show);
  show();
}

/* ---------- Routing ---------- */

function renderRoute(route) {
  current = route;
  const { page, section, auth } = route;
  const mirror = route.mirror === true;
  const dashboard = page === 'dashboard';
  const active = PAGE_TITLES[section] ? section : 'overview';

  $nav.classList.toggle('hidden', !dashboard);
  $sidebarBottom.classList.toggle('hidden', !dashboard);
  $logout.classList.toggle('hidden', !dashboard || mirror);
  $sidebar.classList.remove('open');
  closeProfileMenu();
  labelShell();
  for (const link of $$('.nav-link')) {
    link.classList.toggle('active', link.dataset.section === active);
  }

  if (!dashboard) {
    $profileWrap.hidden = true;
    $crumb.textContent = page === 'register' ? t('Daftar', 'Register') : t('Masuk', 'Log in');
    return page === 'register' ? renderRegister() : renderLogin();
  }

  $crumb.textContent = t(PAGE_TITLES[active][0], PAGE_TITLES[active][1]);
  if (mirror) {
    $profileWrap.hidden = true;
    return renderMirror(active);
  }

  $profileWrap.hidden = false;
  loadAccount()
    .then((account) => updateHeader(auth, account))
    .catch(() => updateHeader(auth, null));

  if (active === 'overview') return renderOverview();
  if (active === 'endpoints') return view(endpointNodes());
  if (PLACEHOLDER_SECTIONS.has(active)) return view(placeholderNodes(active));
  return renderSection(active, $view, { auth });
}

const router = createRouter({ render: renderRoute });
const navigate = (section) => router.navigate(`dashboard/${section}`);

async function checkSession() {
  view([stateBlock('info', t('Memeriksa sesi…', 'Checking your session…'))]);
  try {
    await restoreSession();
  } catch (failure) {
    view([stateBlock('error', messageFor(failure), retryButton(checkSession))]);
    return;
  }
  if (routerStarted) return router.refresh();
  routerStarted = true;
  return router.start();
}

/* ---------- Auth screens ---------- */

function passwordToggle(input) {
  const button = h('button', { class: 'btn outline', type: 'button', 'aria-pressed': 'false' }, t('Tampilkan', 'Show'));
  button.addEventListener('click', () => {
    const shown = input.type === 'password';
    input.type = shown ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(shown));
    button.textContent = shown ? t('Sembunyikan', 'Hide') : t('Tampilkan', 'Show');
  });
  return button;
}

function authPanel(content) {
  return h('div', { class: 'auth-wrap' }, h('section', { class: 'panel settings auth-card' }, content));
}

function renderLogin() {
  const feedback = errorLine();
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', maxlength: 254, required: true });
  const password = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', maxlength: 72, required: true });
  const submit = h('button', { class: 'btn primary wide', type: 'submit' }, t('Masuk', 'Log in'));

  const onSubmit = async (event) => {
    event.preventDefault();
    const values = { email: email.value, password: password.value };
    const problems = validateLogin(values);
    showError(feedback, Object.values(problems)[0] || '');
    if (Object.keys(problems).length) return;
    setBusy(submit, true, t('Memproses…', 'Signing in…'));
    try {
      await login(values); // the router moves to the dashboard on auth:changed
    } catch (failure) {
      showError(feedback, messageFor(failure));
      setBusy(submit, false);
    }
  };

  const form = h('form', { novalidate: true, onSubmit },
    h('h1', {}, t('Masuk ke Prime Ultraa Cloud', 'Log in to Prime Ultraa Cloud')),
    h('label', {}, t('Email', 'Email'), email),
    h('label', {}, t('Password', 'Password'), h('div', { class: 'app-password-row' }, password, passwordToggle(password))),
    feedback,
    submit,
    h('p', { class: 'muted' }, t('Belum punya akun? ', 'No account yet? '), h('a', { href: '#/register' }, t('Daftar', 'Register'))));
  view([authPanel(form)]);
}

function renderRegisterSent(email) {
  view([authPanel([
    h('h1', {}, t('Cek email Anda', 'Check your email')),
    h('p', { class: 'muted' }, t(
      `Kami mengirim tautan konfirmasi ke ${email}. Klik tautan itu untuk mengaktifkan akun.`,
      `We sent a confirmation link to ${email}. Click it to activate your account.`
    )),
    h('p', { class: 'muted' }, t('Tidak menerima email? Periksa folder spam.', "Didn't get the email? Check your spam folder.")),
    h('a', { class: 'btn outline wide', href: '#/login' }, t('Ke halaman masuk', 'Go to log in')),
  ])]);
}

function renderRegister() {
  const feedback = errorLine();
  const name = h('input', { type: 'text', name: 'display_name', autocomplete: 'name', maxlength: 80 });
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', maxlength: 254, required: true });
  const password = h('input', { type: 'password', name: 'password', autocomplete: 'new-password', maxlength: 72, required: true });
  const submit = h('button', { class: 'btn primary wide', type: 'submit' }, t('Daftar', 'Register'));

  const onSubmit = async (event) => {
    event.preventDefault();
    const values = { email: email.value, password: password.value, displayName: name.value };
    const problems = validateRegistration(values);
    showError(feedback, Object.values(problems)[0] || '');
    if (Object.keys(problems).length) return;
    setBusy(submit, true, t('Membuat akun…', 'Creating account…'));
    try {
      await register(values);
      renderRegisterSent(values.email.trim());
    } catch (failure) {
      showError(feedback, messageFor(failure));
      setBusy(submit, false);
    }
  };

  const form = h('form', { novalidate: true, onSubmit },
    h('h1', {}, t('Buat akun', 'Create account')),
    h('label', {}, t('Nama tampilan (opsional)', 'Display name (optional)'), name),
    h('label', {}, t('Email', 'Email'), email),
    h('label', {}, t('Password (8–72 karakter)', 'Password (8–72 characters)'), h('div', { class: 'app-password-row' }, password, passwordToggle(password))),
    feedback,
    submit,
    h('p', { class: 'muted' }, t('Sudah punya akun? ', 'Already registered? '), h('a', { href: '#/login' }, t('Masuk', 'Log in'))));
  view([authPanel(form)]);
}

/* ---------- Actions and wiring ---------- */

async function onLogout() {
  closeProfileMenu();
  setBusy($logout, true, t('Keluar…', 'Logging out…'));
  try {
    await logout();
    notify(t('Anda sudah keluar.', 'You have been logged out.'));
  } catch (failure) {
    notify(messageFor(failure), true);
  } finally {
    accountCache = null;
    resetAccountState();
    setBusy($logout, false);
  }
}

// Theme changes do not re-render the view. Language changes re-render it so the text matches.
function onPrefsChange(event) {
  const { theme, lang } = event.detail ?? {};
  if (theme) applyTheme(theme);
  if (lang) {
    setLanguage(lang);
    renderToggles();
    if (current) renderRoute(current);
  }
}

function wireControls() {
  $('#themeToggle').addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  $('#langToggle').addEventListener('click', () => {
    onPrefsChange({ detail: { lang: getLanguage() === 'en' ? 'id' : 'en' } });
  });
  $('#mobileToggle').addEventListener('click', () => $sidebar.classList.toggle('open'));
  $('#sidebarBack').addEventListener('click', () => history.back());
  $('#profileTrigger').addEventListener('click', (event) => {
    event.stopPropagation();
    const open = $profileMenu.classList.toggle('hidden') === false;
    $('#profileTrigger').setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (event) => {
    if (!$profileWrap.contains(event.target)) closeProfileMenu();
  });
  $logout.addEventListener('click', onLogout);
  window.addEventListener('prefs:change', onPrefsChange);
  window.addEventListener('app:logout', onLogout);
  window.addEventListener('auth:changed', (event) => {
    if (event.detail?.status !== 'authenticated') {
      accountCache = null;
      resetAccountState();
    }
  });
  window.addEventListener('session:expired', () => {
    notify(t('Sesi berakhir. Silakan masuk kembali.', 'Your session ended. Please log in again.'), true);
  });
}

async function boot() {
  clearLegacyStorage();
  loadPreferences();
  loadAppStyles();
  wireControls();

  if (!isPrimaryOrigin()) return startMirror();

  // Set by the confirmation link: /?auth=confirmed or /?auth=confirm_failed.
  const outcome = new URLSearchParams(location.search).get('auth');
  if (outcome) history.replaceState(null, '', `${location.pathname}#/login`);

  await checkSession();

  if (outcome === 'confirmed') notify(t('Email berhasil dikonfirmasi. Selamat datang!', 'Email confirmed. Welcome!'));
  if (outcome === 'confirm_failed') {
    notify(t('Tautan konfirmasi tidak valid atau sudah kedaluwarsa.', 'This confirmation link is invalid or has expired.'), true);
  }
}

boot();