/* App entry point: boot, session check, preferences, sidebar, routing, auth screens, and overview.
   The other dashboard sections are rendered by dashboard.js. Theme and language are display preferences only. */
import { $, h, notify, setBusy, stateBlock, t, isEnglish } from './dom.js';
import { get, isPrimaryOrigin, PRIMARY_ORIGIN } from './api.js';
import { login, logout, register, restoreSession, validateLogin, validateRegistration } from './auth.js';
import { createRouter } from './router.js';
import { applyStaticText, getLanguage, setLanguage } from './i18n.js';
import { renderSection, resetAccountState } from './dashboard.js';

// Keys written by the old demo, including raw API keys. They are removed from this browser on every load.
const LEGACY_KEYS = [
  'prime_name', 'prime_email', 'prime_photo', 'prime_role', 'prime_plan',
  'prime_custom_keys', 'prime_logs', 'prime_plugins', 'prime_api_keys', 'prime_console',
];

const SECTIONS = {
  overview: ['Ringkasan', 'Overview'],
  support: ['Prime AI Support', 'Prime AI Support'],
  subscription: ['Langganan', 'Subscription'],
  usage: ['Penggunaan API', 'API Usage'],
  profile: ['Profil', 'Profile'],
  keys: ['Kunci API', 'API Keys'],
  settings: ['Pengaturan', 'Settings'],
};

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

const $sidebar = $('#sidebar');
const $nav = $('#nav');
const $logout = $('#logoutButton');
const $view = $('#view');
const $crumb = $('#crumb');

let current = null; // last rendered route, reused when the language changes
let routerStarted = false;

function messageFor(error) {
  const pair = ERRORS[error?.code];
  if (pair) return t(pair[0], pair[1]);
  return error?.message || t('Terjadi kesalahan. Silakan coba lagi.', 'Something went wrong. Please try again.');
}

function formatNumber(value) {
  return Number(value).toLocaleString(isEnglish() ? 'en-US' : 'id-ID');
}

function formatDate(iso) {
  return new Date(iso).toLocaleString(isEnglish() ? 'en-GB' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' });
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

function updateAvatar(user) {
  const email = user?.email || '';
  $('#userAvatar').textContent = email ? email.charAt(0).toUpperCase() : '?';
}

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

function authPanel(children) {
  return h('div', { class: 'auth-wrap' }, h('section', { class: 'panel settings auth-card' }, children));
}

function renderLogin() {
  const feedback = errorLine();
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', maxlength: 254, required: true });
  const password = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', maxlength: 72, required: true });
  const submit = h('button', { class: 'btn primary wide', type: 'submit' }, t('Masuk', 'Log in'));

  const form = h('form', {
    novalidate: true,
    onSubmit: async (event) => {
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
    },
  },
  h('h1', {}, t('Masuk ke Prime Ultraa Cloud', 'Log in to Prime Ultraa Cloud')),
  h('label', {}, t('Email', 'Email'), email),
  h('label', {}, t('Password', 'Password'), h('div', { class: 'app-password-row' }, password, passwordToggle(password))),
  feedback,
  submit,
  h('p', { class: 'muted' }, t('Belum punya akun? ', 'No account yet? '), h('a', { href: '#/register' }, t('Daftar', 'Register'))));

  $view.replaceChildren(authPanel(form));
}

function renderRegisterSent(email) {
  $view.replaceChildren(authPanel([
    h('h1', {}, t('Cek email Anda', 'Check your email')),
    h('p', { class: 'muted' }, t(
      `Kami mengirim tautan konfirmasi ke ${email}. Klik tautan itu untuk mengaktifkan akun.`,
      `We sent a confirmation link to ${email}. Click it to activate your account.`
    )),
    h('p', { class: 'muted' }, t('Tidak menerima email? Periksa folder spam.', "Didn't get the email? Check your spam folder.")),
    h('a', { class: 'btn outline wide', href: '#/login' }, t('Ke halaman masuk', 'Go to log in')),
  ]));
}

function renderRegister() {
  const feedback = errorLine();
  const name = h('input', { type: 'text', name: 'display_name', autocomplete: 'name', maxlength: 80 });
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', maxlength: 254, required: true });
  const password = h('input', { type: 'password', name: 'password', autocomplete: 'new-password', maxlength: 72, required: true });
  const submit = h('button', { class: 'btn primary wide', type: 'submit' }, t('Daftar', 'Register'));

  const form = h('form', {
    novalidate: true,
    onSubmit: async (event) => {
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
    },
  },
  h('h1', {}, t('Buat akun', 'Create account')),
  h('label', {}, t('Nama tampilan (opsional)', 'Display name (optional)'), name),
  h('label', {}, t('Email', 'Email'), email),
  h('label', {}, t('Password (8–72 karakter)', 'Password (8–72 characters)'), h('div', { class: 'app-password-row' }, password, passwordToggle(password))),
  feedback,
  submit,
  h('p', { class: 'muted' }, t('Sudah punya akun? ', 'Already registered? '), h('a', { href: '#/login' }, t('Masuk', 'Log in'))));

  $view.replaceChildren(authPanel(form));
}

function statCard(label, value, hint) {
  return h('article', { class: 'stat' }, h('label', {}, label), h('strong', {}, value), h('small', {}, hint));
}

function overviewNodes(account, usage, keys) {
  const quota = usage.quota;
  const name = account.profile?.display_name || account.user?.email || '';
  const subscriptionHint = account.subscription
    ? t(`Berakhir ${formatDate(account.subscription.ends_at)}`, `Ends ${formatDate(account.subscription.ends_at)}`)
    : t('Tidak ada langganan berbayar aktif', 'No active paid subscription');
  const keyValue = keys.api_keys_allowed
    ? `${keys.active_count} / ${keys.limit}`
    : t('Tidak tersedia di Free', 'Not available on Free');
  const max = Math.max(1, ...usage.daily.map((bucket) => bucket.count));

  const bars = h('div', {
    class: 'bars',
    style: 'height:120px',
    role: 'img',
    'aria-label': t('Grafik pemakaian 7 hari terakhir', 'Usage chart, last 7 days'),
  }, usage.daily.map((bucket) => h('i', {
    style: `height:${Math.max(4, Math.round((bucket.count / max) * 100))}%`,
    title: formatNumber(bucket.count),
  })));

  return [
    h('div', { class: 'page-head' }, h('div', {},
      h('small', { class: 'eyebrow' }, t('RINGKASAN', 'OVERVIEW')),
      h('h1', {}, t('Halo, ', 'Hello, '), name))),
    h('div', { class: 'stats' },
      statCard(t('Paket aktif', 'Current plan'), account.plan.name, subscriptionHint),
      statCard(t('Kuota 24 jam', 'Quota (24 hours)'),
        quota.limit === null ? t('Tanpa batas', 'Unlimited') : formatNumber(quota.limit),
        quota.reset_at ? t(`Reset ${formatDate(quota.reset_at)}`, `Resets ${formatDate(quota.reset_at)}`) : t('Belum ada pemakaian', 'No usage yet')),
      statCard(t('Sisa kuota', 'Remaining quota'),
        quota.remaining === null ? t('Tanpa batas', 'Unlimited') : formatNumber(quota.remaining),
        t(`Terpakai ${formatNumber(quota.used)}`, `Used ${formatNumber(quota.used)}`)),
      statCard(t('Kunci API aktif', 'Active API keys'), keyValue, t('Batas mengikuti paket', 'Limited by your plan'))),
    h('section', { class: 'panel', style: 'margin-top:15px' },
      h('h3', {}, t('Pemakaian 7 hari terakhir', 'Usage, last 7 days')),
      h('p', { class: 'muted' }, t('Setiap batang mencakup 24 jam bergulir.', 'Each bar covers a rolling 24-hour window.')),
      bars),
  ];
}

async function renderOverview() {
  $view.replaceChildren(stateBlock('info', t('Memuat data akun…', 'Loading your account…')));
  try {
    const [account, usage, keys] = await Promise.all([get('/api/profile'), get('/api/usage'), get('/api/keys')]);
    $view.replaceChildren(...overviewNodes(account, usage, keys));
  } catch (failure) {
    $view.replaceChildren(stateBlock('error', messageFor(failure), retryButton(renderOverview)));
  }
}

function renderRoute(route) {
  current = route;
  const { page, section, auth } = route;
  const dashboard = page === 'dashboard';
  const active = SECTIONS[section] ? section : 'overview';

  $nav.classList.toggle('hidden', !dashboard);
  $logout.classList.toggle('hidden', !dashboard);
  $sidebar.classList.remove('open');
  for (const link of document.querySelectorAll('.nav-link')) {
    link.classList.toggle('active', link.dataset.section === active);
  }

  if (!dashboard) {
    $crumb.textContent = page === 'register' ? t('Daftar', 'Register') : t('Masuk', 'Log in');
    return page === 'register' ? renderRegister() : renderLogin();
  }

  const [idTitle, enTitle] = SECTIONS[active];
  $crumb.textContent = t(idTitle, enTitle);
  updateAvatar(auth.user);
  if (active === 'overview') return renderOverview();
  return renderSection(active, $view, { auth });
}

const router = createRouter({ render: renderRoute });

async function checkSession() {
  $view.replaceChildren(stateBlock('info', t('Memeriksa sesi…', 'Checking your session…')));
  try {
    await restoreSession();
  } catch (failure) {
    $view.replaceChildren(stateBlock('error', messageFor(failure), retryButton(checkSession)));
    return;
  }
  if (routerStarted) return router.refresh();
  routerStarted = true;
  return router.start();
}

// The GitHub Pages mirror cannot hold a session. It sends visitors to the primary origin and makes no API calls.
function renderMirror() {
  $nav.classList.add('hidden');
  $logout.classList.add('hidden');
  $crumb.textContent = '';
  $view.replaceChildren(authPanel([
    h('h1', {}, t('Buka alamat resmi', 'Open the official site')),
    h('p', { class: 'muted' }, t(
      'Masuk dan dashboard hanya tersedia di alamat resmi Prime Ultraa Cloud.',
      'Log in and the dashboard are only available on the official Prime Ultraa Cloud address.'
    )),
    h('a', { class: 'btn primary wide', href: PRIMARY_ORIGIN }, PRIMARY_ORIGIN),
  ]));
}

async function onLogout() {
  setBusy($logout, true, t('Keluar…', 'Logging out…'));
  try {
    await logout();
    notify(t('Anda sudah keluar.', 'You have been logged out.'));
  } catch (failure) {
    notify(messageFor(failure), true);
  } finally {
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
  $logout.addEventListener('click', onLogout);
  window.addEventListener('prefs:change', onPrefsChange);
  window.addEventListener('app:logout', onLogout);
  window.addEventListener('session:expired', () => {
    notify(t('Sesi berakhir. Silakan masuk kembali.', 'Your session ended. Please log in again.'), true);
  });
}

async function boot() {
  clearLegacyStorage();
  loadPreferences();
  loadAppStyles();
  wireControls();

  if (!isPrimaryOrigin()) return renderMirror();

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
