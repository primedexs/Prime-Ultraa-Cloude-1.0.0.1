/* Dashboard sections: profile, subscription, usage, API keys, Prime AI Support, and settings.
   Account values come from the backend only. A raw API key is shown once and kept only in the DOM. */
import { h, isEnglish, notify, setBusy, stateBlock, t } from './dom.js';
import { del, get, patch, post } from './api.js';

const CHAT_LIMIT = 1000;
const HISTORY_LIMIT = 12;
const NO_RETRY = new Set(['quota_exceeded', 'rate_limited', 'invalid_input', 'message_too_long', 'unauthenticated', 'not_configured', 'disabled', 'forbidden_origin']);
const SOURCE_LABEL = {
  api_key: ['API key', 'API key'],
  session: ['Sesi', 'Session'],
  support_chat: ['Prime AI Support', 'Prime AI Support'],
};

const MESSAGES = {
  invalid_credentials: ['Email atau password salah.', 'Incorrect email or password.'],
  unauthenticated: ['Sesi Anda telah berakhir. Silakan masuk kembali.', 'Your session has ended. Please log in again.'],
  quota_exceeded: ['Kuota 24 jam Anda sudah habis.', 'Your 24-hour quota is used up.'],
  rate_limited: ['Terlalu banyak permintaan. Coba lagi sebentar.', 'Too many requests. Please try again shortly.'],
  plan_not_allowed: ['Paket Free tidak dapat membuat API key. Pilih paket berbayar terlebih dahulu.', 'The Free plan cannot create API keys. Choose a paid plan first.'],
  key_limit_reached: ['Batas API key aktif sudah tercapai. Cabut salah satu kunci untuk membuat yang baru.', 'You have reached the active key limit. Revoke a key to create a new one.'],
  invalid_key_name: ['Nama API key harus 1 sampai 60 karakter.', 'API key name must be 1 to 60 characters.'],
  invalid_display_name: ['Nama tampilan harus 1 sampai 80 karakter.', 'Display name must be 1 to 80 characters.'],
  not_configured: ['Prime AI Support belum dikonfigurasi. Hubungi admin.', 'Prime AI Support is not configured yet. Please contact the admin.'],
  disabled: ['Prime AI Support sedang nonaktif.', 'Prime AI Support is currently unavailable.'],
  upstream_error: ['Layanan AI sedang sibuk. Silakan coba lagi.', 'The AI service is busy. Please try again.'],
  timeout: ['Permintaan terlalu lama. Silakan coba lagi.', 'The request took too long. Please try again.'],
  network_error: ['Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 'Could not reach the server. Check your internet connection.'],
  internal_error: ['Terjadi kesalahan di server. Silakan coba lagi.', 'Something went wrong on the server. Please try again.'],
  forbidden_origin: ['Permintaan ditolak. Buka situs dari alamat resmi.', 'Request rejected. Open the site from the official address.'],
};

// Prime AI Support conversation: kept in memory only, cleared on logout.
const support = { messages: [], failure: null, pending: false, quota: null };

function messageFor(error) {
  const pair = MESSAGES[error?.code];
  if (pair) return t(pair[0], pair[1]);
  return error?.message || t('Permintaan belum berhasil. Silakan coba lagi.', 'The request did not succeed. Please try again.');
}

const locale = () => (isEnglish() ? 'en-US' : 'id-ID');
const number = (value) => Number(value).toLocaleString(locale());
const rupiah = (value) => `Rp${number(value)}`;
const dateTime = (iso) => new Date(iso).toLocaleString(isEnglish() ? 'en-GB' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const limitText = (limit) => (limit === null || limit === undefined
  ? t('Tanpa batas', 'Unlimited')
  : `${number(limit)} ${t('request / 24 jam', 'requests / 24 hours')}`);
const sourceLabel = (source) => (SOURCE_LABEL[source] ? t(SOURCE_LABEL[source][0], SOURCE_LABEL[source][1]) : source);

const heading = (kicker, title) => h('div', { class: 'page-head' },
  h('div', {}, h('small', { class: 'eyebrow' }, kicker), h('h1', {}, title)));
const panel = (...children) => h('section', { class: 'panel', style: 'margin-top:15px' }, ...children);
const detail = (label, value) => h('div', { class: 'detail' }, h('span', {}, label), h('b', {}, value));
const stat = (label, value, hint) => h('article', { class: 'stat' }, h('label', {}, label), h('strong', {}, value), h('small', {}, hint));
const retryButton = (action) => h('button', { class: 'btn primary', type: 'button', onClick: action }, t('Coba lagi', 'Try again'));
const errorLine = () => h('p', { class: 'muted', role: 'alert', style: 'color:#b44b4b', hidden: true });

function setError(node, message) {
  node.textContent = message || '';
  node.hidden = !message;
}

function loading(view, message) {
  view.replaceChildren(stateBlock('info', message));
}

function failed(view, error, reload) {
  view.replaceChildren(stateBlock('error', messageFor(error), retryButton(reload)));
}

/* ---------- Profile ---------- */

async function renderProfile(view) {
  loading(view, t('Memuat profil…', 'Loading profile…'));
  let data;
  try {
    data = await get('/api/profile');
  } catch (error) {
    return failed(view, error, () => renderProfile(view));
  }

  const name = h('input', { type: 'text', name: 'display_name', maxlength: 80, autocomplete: 'name' });
  name.value = data.profile?.display_name ?? '';
  const email = h('input', { type: 'email', disabled: true });
  email.value = data.user?.email ?? '';
  const feedback = errorLine();
  const save = h('button', { class: 'btn primary', type: 'submit' }, t('Simpan profil', 'Save profile'));

  const onSubmit = async (event) => {
    event.preventDefault();
    const value = name.value.trim();
    if (value.length > 80) {
      return setError(feedback, t('Nama tampilan maksimal 80 karakter.', 'Display name can be at most 80 characters.'));
    }
    setError(feedback, '');
    setBusy(save, true, t('Menyimpan…', 'Saving…'));
    try {
      await patch('/api/profile', { display_name: value || null });
      notify(t('Profil berhasil disimpan.', 'Profile saved.'));
    } catch (error) {
      setError(feedback, messageFor(error));
    } finally {
      setBusy(save, false);
    }
  };

  const form = h('form', { class: 'settings', novalidate: true, onSubmit },
    h('label', {}, t('Nama tampilan', 'Display name'), name),
    h('label', {}, t('Email', 'Email'), email),
    feedback,
    save);

  view.replaceChildren(
    heading(t('PROFIL', 'PROFILE'), t('Profil', 'Profile')),
    panel(form),
    panel(
      h('h3', {}, t('Foto profil', 'Profile photo')),
      h('p', { class: 'muted' }, t('Belum tersedia.', 'Not available yet.'))
    )
  );
}

/* ---------- Subscription ---------- */

async function renderSubscription(view) {
  loading(view, t('Memuat langganan…', 'Loading subscription…'));
  try {
    const [account, catalogue] = await Promise.all([get('/api/profile'), get('/api/plans')]);
    const { plan, subscription } = account;
    const priceNodes = plan.price_idr
      ? [rupiah(plan.price_idr), h('small', {}, ` / ${t('bulan', 'month')}`)]
      : ['Rp0'];

    const planRows = (catalogue.plans ?? []).map((item) => {
      const current = item.code === plan.code
        ? h('span', { class: 'pill green', style: 'margin-left:8px' }, t('Aktif', 'Current'))
        : null;
      const keys = item.api_keys_allowed
        ? `${t('Ya, maks', 'Yes, max')} ${item.max_active_keys}`
        : t('Tidak', 'No');
      return h('tr', {},
        h('td', {}, item.name, current),
        h('td', {}, item.price_idr ? rupiah(item.price_idr) : 'Rp0'),
        h('td', {}, limitText(item.request_limit_24h)),
        h('td', {}, keys));
    });

    const headers = [t('Paket', 'Plan'), t('Harga', 'Price'), t('Kuota', 'Quota'), t('API key', 'API keys')]
      .map((label) => h('th', {}, label));

    view.replaceChildren(
      heading(t('LANGGANAN', 'SUBSCRIPTION'), t('Langganan', 'Subscription')),
      panel(
        h('h3', {}, plan.name),
        h('div', { class: 'price' }, ...priceNodes),
        detail(t('Kuota', 'Quota'), limitText(plan.request_limit_24h)),
        detail(t('Kunci API', 'API keys'), plan.api_keys_allowed ? `${t('hingga', 'up to')} ${plan.max_active_keys}` : t('Tidak tersedia', 'Not available')),
        detail(t('Berakhir', 'Ends'), subscription ? dateTime(subscription.ends_at) : t('Tidak ada tanggal berakhir', 'No end date')),
        h('p', { class: 'muted' }, t(
          'Paket berbayar diaktifkan oleh admin setelah pembayaran dikonfirmasi. Setelah masa aktif habis, akun otomatis kembali ke Free.',
          'Paid plans are activated by an admin after payment is confirmed. When the period ends, the account automatically returns to Free.'
        ))
      ),
      panel(
        h('h3', {}, t('Semua paket', 'All plans')),
        h('div', { class: 'table-scroll' },
          h('table', {},
            h('thead', {}, h('tr', {}, ...headers)),
            h('tbody', {}, planRows)))
      )
    );
  } catch (error) {
    failed(view, error, () => renderSubscription(view));
  }
}

/* ---------- Usage ---------- */

async function renderUsage(view) {
  loading(view, t('Memuat penggunaan…', 'Loading usage…'));
  try {
    const usage = await get('/api/usage');
    const q = usage.quota;
    const max = Math.max(1, ...usage.daily.map((bucket) => bucket.count));
    const bars = usage.daily.map((bucket) => h('i', {
      style: `height:${Math.max(4, Math.round((bucket.count / max) * 100))}%`,
      title: number(bucket.count),
    }));

    const recentRows = (usage.recent ?? []).map((row) => h('tr', {},
      h('td', {}, dateTime(row.created_at)),
      h('td', {}, h('code', {}, row.endpoint)),
      h('td', {}, sourceLabel(row.source))));

    const headerCells = [t('Waktu', 'Time'), 'Endpoint', t('Sumber', 'Source')].map((label) => h('th', {}, label));
    const recentTable = recentRows.length === 0
      ? h('p', { class: 'muted' }, t('Belum ada permintaan yang tercatat.', 'No requests recorded yet.'))
      : h('div', { class: 'table-scroll' },
          h('table', {},
            h('thead', {}, h('tr', {}, ...headerCells)),
            h('tbody', {}, recentRows)));

    view.replaceChildren(
      heading(t('PENGGUNAAN API', 'API USAGE'), t('Penggunaan API', 'API Usage')),
      panel(
        h('h3', {}, t('Kuota 24 jam', 'Quota (24 hours)')),
        h('div', { class: 'stats' },
          stat(t('Paket', 'Plan'), usage.plan.name, t('Paket yang berlaku sekarang', 'Plan in effect now')),
          stat(t('Batas', 'Limit'), q.limit === null ? t('Tanpa batas', 'Unlimited') : number(q.limit), t('Per 24 jam bergulir', 'Per rolling 24 hours')),
          stat(t('Terpakai', 'Used'), number(q.used), q.reset_at ? `${t('Reset', 'Resets')} ${dateTime(q.reset_at)}` : t('Belum ada pemakaian', 'No usage yet')),
          stat(t('Sisa', 'Remaining'), q.remaining === null ? t('Tanpa batas', 'Unlimited') : number(q.remaining), t('Dihitung per akun', 'Counted per account')))
      ),
      panel(
        h('h3', {}, t('7 hari terakhir', 'Last 7 days')),
        h('p', { class: 'muted' }, t('Setiap batang mencakup 24 jam bergulir.', 'Each bar covers a rolling 24-hour window.')),
        h('div', {
          class: 'bars',
          style: 'height:120px',
          role: 'img',
          'aria-label': t('Grafik pemakaian 7 hari terakhir', 'Usage chart for the last 7 days'),
        }, bars)
      ),
      panel(h('h3', {}, t('Permintaan terbaru', 'Recent requests')), recentTable)
    );
  } catch (error) {
    failed(view, error, () => renderUsage(view));
  }
}

/* ---------- API keys ---------- */

function revealPanel(reveal) {
  const copy = h('button', { class: 'btn primary', type: 'button' }, t('Salin kunci', 'Copy key'));
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(reveal.rawKey);
      notify(t('API key disalin.', 'API key copied.'));
    } catch {
      notify(t('Tidak dapat menyalin otomatis. Salin kunci secara manual.', 'Automatic copy failed. Copy the key manually.'), true);
    }
  });
  return h('section', { class: 'panel key-panel', style: 'margin-top:15px' },
    h('h3', {}, t('API key baru: ', 'New API key: '), reveal.name),
    h('p', { class: 'notice' }, t(
      'Simpan kunci ini sekarang. Demi keamanan, kunci tidak akan ditampilkan lagi.',
      'Save this key now. For security, it will not be shown again.'
    )),
    h('code', {}, reveal.rawKey),
    h('div', { class: 'button-row', style: 'margin-top:12px' }, copy));
}

function keyRow(view, key) {
  const active = key.status === 'active';
  const revoke = h('button', { class: 'btn outline', type: 'button', disabled: !active }, t('Cabut', 'Revoke'));
  revoke.addEventListener('click', async () => {
    const question = t(
      'Cabut API key ini? Aplikasi yang memakainya akan berhenti bekerja.',
      'Revoke this API key? Applications that use it will stop working.'
    );
    if (!window.confirm(question)) return;
    setBusy(revoke, true, t('Mencabut…', 'Revoking…'));
    try {
      await del(`/api/keys/${encodeURIComponent(key.id)}`);
      notify(t('API key dicabut.', 'API key revoked.'));
      await renderKeys(view);
    } catch (error) {
      notify(messageFor(error), true);
      setBusy(revoke, false);
    }
  });

  const statusNode = active
    ? h('span', { class: 'status ok' }, t('Aktif', 'Active'))
    : h('span', { class: 'muted' }, t('Dicabut', 'Revoked'));

  return h('tr', {},
    h('td', {}, key.name),
    h('td', {}, h('code', {}, key.key_prefix)),
    h('td', {}, statusNode),
    h('td', {}, dateTime(key.created_at)),
    h('td', {}, revoke));
}

function keysPage(view, data, reveal) {
  const canCreate = data.api_keys_allowed && data.active_count < data.limit;
  const rows = data.keys ?? [];

  const summary = [
    h('h3', {}, t('Ringkasan', 'Summary')),
    detail(t('Paket', 'Plan'), data.plan.name),
    detail(t('Kunci aktif', 'Active keys'), data.api_keys_allowed
      ? `${data.active_count} / ${data.limit}`
      : t('Tidak tersedia di Free', 'Not available on Free')),
  ];
  if (!data.api_keys_allowed) {
    summary.push(h('p', { class: 'muted' }, t(
      'Paket Free tidak dapat membuat API key. Pilih paket berbayar terlebih dahulu.',
      'The Free plan cannot create API keys. Choose a paid plan first.'
    )));
  } else if (!canCreate) {
    summary.push(h('p', { class: 'muted' }, t(
      'Batas API key aktif sudah tercapai. Cabut salah satu kunci untuk membuat yang baru.',
      'You have reached the active key limit. Revoke a key to create a new one.'
    )));
  }

  const name = h('input', {
    type: 'text',
    name: 'name',
    maxlength: 60,
    disabled: !canCreate,
    placeholder: t('Contoh: Aplikasi produksi', 'Example: Production app'),
  });
  const feedback = errorLine();
  const create = h('button', { class: 'btn primary', type: 'submit', disabled: !canCreate }, t('Buat API key', 'Create API key'));

  const onSubmit = async (event) => {
    event.preventDefault();
    const value = name.value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (value.length < 1 || value.length > 60) {
      return setError(feedback, t('Nama API key harus 1 sampai 60 karakter.', 'API key name must be 1 to 60 characters.'));
    }
    setError(feedback, '');
    setBusy(create, true, t('Membuat…', 'Creating…'));
    try {
      const created = await post('/api/keys', { name: value });
      notify(t('API key dibuat. Salin sekarang, kunci tidak akan ditampilkan lagi.', 'API key created. Copy it now; it will not be shown again.'));
      return renderKeys(view, { rawKey: created.raw_key, name: value });
    } catch (error) {
      setError(feedback, messageFor(error));
      setBusy(create, false);
    }
  };

  const form = h('form', { class: 'settings', novalidate: true, onSubmit },
    h('label', {}, t('Nama API key', 'API key name'), name),
    feedback,
    create);

  const headerCells = [t('Nama', 'Name'), t('Prefiks', 'Prefix'), 'Status', t('Dibuat', 'Created'), ''].map((label) => h('th', {}, label));
  const table = rows.length === 0
    ? h('p', { class: 'muted' }, t('Belum ada API key. Buat satu untuk mulai menggunakan API.', 'No API keys yet. Create one to start using the API.'))
    : h('div', { class: 'table-scroll' },
        h('table', {},
          h('thead', {}, h('tr', {}, ...headerCells)),
          h('tbody', {}, rows.map((key) => keyRow(view, key)))));

  const nodes = [
    heading(t('KUNCI API', 'API KEYS'), t('Kunci API', 'API Keys')),
    panel(...summary),
  ];
  if (reveal) nodes.push(revealPanel(reveal));
  nodes.push(panel(form));
  nodes.push(panel(h('h3', {}, t('Daftar API key', 'Your API keys')), table));
  return nodes;
}

async function renderKeys(view, reveal = null) {
  loading(view, t('Memuat API key…', 'Loading API keys…'));
  let data;
  try {
    data = await get('/api/keys');
  } catch (error) {
    return failed(view, error, () => renderKeys(view));
  }
  view.replaceChildren(...keysPage(view, data, reveal));
}

/* ---------- Prime AI Support ---------- */

function quotaText(quota) {
  const remaining = quota.remaining === null ? t('Tanpa batas', 'Unlimited') : number(quota.remaining);
  const limit = quota.limit === null ? '∞' : number(quota.limit);
  return `${t('Sisa kuota', 'Remaining quota')}: ${remaining} / ${limit} ${t('request dalam 24 jam', 'requests in 24 hours')}`;
}

function messageNode(message) {
  const who = message.role === 'user' ? t('Anda', 'You') : 'Prime AI';
  const time = new Date(message.at).toLocaleTimeString(isEnglish() ? 'en-GB' : 'id-ID', { hour: '2-digit', minute: '2-digit' });
  return h('div', { class: `app-msg ${message.role === 'user' ? 'app-msg-user' : 'app-msg-ai'}` },
    h('small', { class: 'muted' }, `${who} · ${time}`),
    h('p', {}, message.text));
}

function renderSupport(view) {
  const log = h('div', { class: 'app-chat-log', role: 'log', 'aria-live': 'polite' });
  const quotaLine = h('p', { class: 'muted' });
  const feedback = h('div', {});
  const input = h('textarea', {
    rows: 2,
    maxlength: CHAT_LIMIT,
    'aria-label': t('Pesan', 'Message'),
    placeholder: t('Tulis pertanyaan tentang Prime Ultraa Cloud…', 'Ask a question about Prime Ultraa Cloud…'),
  });
  const send = h('button', { class: 'btn primary', type: 'submit' }, t('Kirim', 'Send'));
  const reset = h('button', { class: 'btn outline', type: 'button' }, t('Percakapan baru', 'New conversation'));

  function paint() {
    const nodes = support.messages.map(messageNode);
    if (support.pending) {
      nodes.push(h('div', { class: 'app-msg app-msg-ai app-typing' },
        h('p', {}, t('Prime AI sedang mengetik…', 'Prime AI is typing…'))));
    }
    log.replaceChildren(...nodes);
    log.scrollTop = log.scrollHeight;

    quotaLine.textContent = support.quota ? quotaText(support.quota) : '';

    const failure = support.failure;
    const failureNodes = failure
      ? [stateBlock('error', failure.message, failure.retryable ? retryButton(retryFailed) : null)]
      : [];
    feedback.replaceChildren(...failureNodes);

    send.disabled = support.pending;
    input.disabled = support.pending;
    reset.disabled = support.pending;
  }

  async function ask(text, history) {
    support.pending = true;
    support.failure = null;
    paint();
    try {
      const data = await post('/api/support/chat', { message: text, history });
      support.messages.push({ role: 'model', text: data.reply, at: Date.now() });
      support.quota = data.quota ?? support.quota;
    } catch (error) {
      if (error?.code === 'quota_exceeded' && error.details) {
        support.quota = {
          plan: error.details.plan,
          limit: error.details.limit,
          used: error.details.used,
          remaining: 0,
          reset_at: error.details.reset_at,
        };
      }
      support.failure = {
        text,
        history,
        message: messageFor(error),
        retryable: !NO_RETRY.has(error?.code),
      };
    } finally {
      support.pending = false;
      paint();
    }
  }

  function retryFailed() {
    const failure = support.failure;
    if (failure) ask(failure.text, failure.history);
  }

  function submit(event) {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || support.pending) return;
    if (text.length > CHAT_LIMIT) {
      return notify(t(`Pesan maksimal ${CHAT_LIMIT} karakter.`, `Messages can be at most ${CHAT_LIMIT} characters.`), true);
    }
    const history = support.messages
      .slice(-HISTORY_LIMIT)
      .map((message) => ({ role: message.role, text: message.text }));
    support.messages.push({ role: 'user', text, at: Date.now() });
    input.value = '';
    ask(text, history);
  }

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      input.form?.requestSubmit();
    }
  });

  reset.addEventListener('click', () => {
    support.messages = [];
    support.failure = null;
    paint();
  });

  const form = h('form', { class: 'app-chat-form', onSubmit: submit },
    input,
    h('div', { class: 'button-row' }, send, reset));

  view.replaceChildren(
    heading('PRIME AI SUPPORT', 'Prime AI Support'),
    panel(
      h('p', { class: 'muted' }, t(
        'Prime AI Support hanya menjawab pertanyaan tentang layanan Prime Ultraa Cloud. Percakapan hanya tersimpan selama halaman ini dibuka.',
        'Prime AI Support only answers questions about Prime Ultraa Cloud. The conversation is kept only while this page stays open.'
      )),
      quotaLine,
      log,
      feedback,
      form
    )
  );
  paint();
}

/* ---------- Settings ---------- */

function renderSettings(view, ctx) {
  const dark = document.documentElement.dataset.theme === 'dark';
  const english = isEnglish();

  const themeButton = h('button', { class: 'btn outline', type: 'button' },
    dark ? t('Pakai mode terang', 'Use light mode') : t('Pakai mode gelap', 'Use dark mode'));
  themeButton.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('prefs:change', { detail: { theme: dark ? 'light' : 'dark' } }));
  });

  const languageButton = h('button', { class: 'btn outline', type: 'button' },
    english ? 'Gunakan Bahasa Indonesia' : 'Use English');
  languageButton.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('prefs:change', { detail: { lang: english ? 'id' : 'en' } }));
  });

  const logoutButton = h('button', { class: 'btn outline', type: 'button' }, t('Keluar', 'Log out'));
  logoutButton.addEventListener('click', () => window.dispatchEvent(new CustomEvent('app:logout')));

  view.replaceChildren(
    heading(t('PENGATURAN', 'SETTINGS'), t('Pengaturan', 'Settings')),
    panel(
      h('h3', {}, t('Akun', 'Account')),
      detail(t('Email', 'Email'), ctx?.auth?.user?.email ?? '-'),
      h('p', { class: 'muted' }, t('Mengganti email dan password belum tersedia.', 'Changing your email or password is not available yet.'))
    ),
    panel(
      h('h3', {}, t('Tampilan', 'Display')),
      h('div', { class: 'button-row' }, themeButton, languageButton)
    ),
    panel(
      h('h3', {}, t('Sesi', 'Session')),
      h('p', { class: 'muted' }, t('Keluar hanya mengakhiri sesi di perangkat ini.', 'Logging out only ends the session on this device.')),
      h('div', { class: 'button-row' }, logoutButton)
    )
  );
}

/* ---------- Exports ---------- */

export function renderSection(section, view, ctx) {
  if (section === 'profile') return renderProfile(view);
  if (section === 'subscription') return renderSubscription(view);
  if (section === 'usage') return renderUsage(view);
  if (section === 'keys') return renderKeys(view);
  if (section === 'support') return renderSupport(view);
  if (section === 'settings') return renderSettings(view, ctx);
  return null;
}

// Called on logout or session expiry. Clears the in-memory Prime AI Support conversation.
export function resetAccountState() {
  support.messages = [];
  support.failure = null;
  support.pending = false;
  support.quota = null;
}