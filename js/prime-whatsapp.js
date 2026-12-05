/* WhatsApp connection panels and the demo console. Nothing here connects to WhatsApp. */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const toast = (message, error = false) => window.PrimeToast?.(message, error);
  const digits = value => String(value || '').replace(/\D/g, '');
  const isEN = () => document.documentElement.lang === 'en';
  const L = (en, id) => (isEN() ? en : id);
  const validPhone = input => digits(input?.value).length >= 9 && digits(input?.value).length <= 15;

  if (!document.getElementById('primeConsoleStyles')) {
    const stylesheet = document.createElement('link');
    stylesheet.id = 'primeConsoleStyles';
    stylesheet.rel = 'stylesheet';
    stylesheet.href = 'css/prime-console.css';
    document.head.append(stylesheet);
  }

  const TEXT = {
    title: ['Console', 'Console'],
    subtitle: ['Live log and bot statistics', 'Log dan statistik bot secara realtime'],
    status: ['Status', 'Status'],
    uptime: ['Uptime', 'Uptime'],
    incoming: ['Incoming messages', 'Pesan masuk'],
    outgoing: ['Outgoing messages', 'Pesan keluar'],
    chats: ['Active chats', 'Chat aktif'],
    latency: ['Latency', 'Latensi'],
    clear: ['Clear log', 'Bersihkan log'],
    disconnect: ['Disconnect', 'Putuskan sesi'],
    demo: ['Demo mode: connection and statistics are simulated and not linked to real WhatsApp.', 'Mode demo: koneksi dan statistik disimulasikan, tidak terhubung ke WhatsApp sungguhan.'],
    offline: ['Offline', 'Offline'],
    connecting: ['Connecting', 'Menghubungkan'],
    connected: ['Connected', 'Terhubung']
  };
  const PILL = { offline: 'amber', connecting: 'blue', connected: 'green' };
  const SAMPLE = ['Halo, apakah layanan masih aktif?', 'Saya mau tanya harga paket Pro.', 'Terima kasih, sangat membantu.', 'Bisa minta bantuan setup bot?'];
  const session = { status: 'offline', startedAt: 0, timers: [], stats: { in: 0, out: 0, chats: 0, latency: 0 } };
  const tx = key => TEXT[key][isEN() ? 0 : 1];
  let lastLang = '';

  // Writes only when the text really changed. Writing identical text still creates DOM
  // mutations, which the language observer reacts to, so an unconditional write loops forever.
  const setText = (el, value) => {
    if (el && el.textContent !== String(value)) el.textContent = value;
  };

  // Replaces the "Device sessions" panel with the console, placed under the connect panel.
  function mountConsole() {
    const columns = $('#page-bot .columns');
    if (!columns || $('#botConsole')) return;
    $('#pane-qr')?.closest('article')?.classList.add('connect-panel');
    const panel = document.createElement('article');
    panel.id = 'botConsole';
    panel.className = 'panel console-panel';
    panel.innerHTML = `
      <div class="panel-head"><div><h3 data-c="title"></h3><p data-c="subtitle"></p></div><span class="pill amber" id="consoleStatus"></span></div>
      <div class="console-stats">
        <div class="console-stat"><label data-c="status"></label><strong id="statStatus">—</strong></div>
        <div class="console-stat"><label data-c="uptime"></label><strong id="statUptime">—</strong></div>
        <div class="console-stat"><label data-c="incoming"></label><strong id="statIn">0</strong></div>
        <div class="console-stat"><label data-c="outgoing"></label><strong id="statOut">0</strong></div>
        <div class="console-stat"><label data-c="chats"></label><strong id="statChats">0</strong></div>
        <div class="console-stat"><label data-c="latency"></label><strong id="statLatency">—</strong></div>
      </div>
      <div class="console-log" id="consoleLog" role="log" aria-live="polite"></div>
      <div class="console-foot">
        <small class="hint" data-c="demo"></small>
        <div class="button-row">
          <button type="button" class="btn outline" id="consoleClear" data-c="clear"></button>
          <button type="button" class="btn outline" id="consoleDisconnect" data-c="disconnect" disabled></button>
        </div>
      </div>`;
    const sessionsPanel = $$(':scope > article', columns).find(article => !article.querySelector('#pane-qr'));
    if (sessionsPanel) sessionsPanel.replaceWith(panel);
    else columns.append(panel);
  }

  function renderStats() {
    const on = session.status === 'connected';
    const { stats } = session;
    setText($('#statStatus'), tx(session.status));
    setText($('#statUptime'), on ? formatUptime(Math.floor((Date.now() - session.startedAt) / 1000)) : '—');
    setText($('#statIn'), stats.in);
    setText($('#statOut'), stats.out);
    setText($('#statChats'), stats.chats);
    setText($('#statLatency'), on ? `${stats.latency} ms` : '—');
  }

  function renderStatus() {
    const pill = $('#consoleStatus');
    if (pill) {
      const className = `pill ${PILL[session.status]}`;
      if (pill.className !== className) pill.className = className;
      setText(pill, tx(session.status));
    }
    const disconnect = $('#consoleDisconnect');
    if (disconnect) disconnect.disabled = session.status === 'offline';
    renderStats();
  }

  // Labels are rewritten only when the language actually changes.
  function renderLabels() {
    const lang = document.documentElement.lang;
    if (lang !== lastLang) {
      lastLang = lang;
      $$('#botConsole [data-c]').forEach(el => setText(el, tx(el.dataset.c)));
    }
    renderStatus();
  }

  function log(level, text) {
    const box = $('#consoleLog');
    if (!box) return;
    const time = new Date().toLocaleTimeString('en-GB', { hour12: false });
    const line = document.createElement('div');
    line.className = 'log-line';
    line.innerHTML = `<span class="t">${time}</span><span class="lvl lvl-${level}">${level.toUpperCase()}</span><span class="msg"></span>`;
    line.querySelector('.msg').textContent = text;
    box.append(line);
    while (box.children.length > 80) box.firstElementChild.remove();
    box.scrollTop = box.scrollHeight;
  }

  function formatUptime(total) {
    const pad = n => String(n).padStart(2, '0');
    return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  }

  function clearTimers() {
    session.timers.forEach(id => { clearTimeout(id); clearInterval(id); });
    session.timers = [];
  }

  function later(ms, task) {
    session.timers.push(setTimeout(task, ms));
  }

  function randomActivity() {
    const stats = session.stats;
    stats.chats = Math.min(12, Math.max(1, stats.chats + (Math.random() < 0.5 ? -1 : 1)));
    const roll = Math.random();
    if (roll < 0.45) {
      stats.in += 1;
      log('msg', `${L('Incoming', 'Masuk')}: "${SAMPLE[Math.floor(Math.random() * SAMPLE.length)]}"`);
    } else if (roll < 0.75) {
      stats.out += 1;
      log('ok', L('Auto reply sent to a chat.', 'Balasan otomatis terkirim ke chat.'));
    } else {
      log('info', 'Heartbeat OK.');
    }
  }

  function startSession(method, number) {
    if (session.status !== 'offline') {
      log('warn', L('A session is already active. Disconnect it first.', 'Sesi sudah aktif. Putuskan dulu sebelum membuat sesi baru.'));
      return;
    }
    const masked = `+${number.slice(0, 3)} ••• ${number.slice(-4)}`;
    clearTimers();
    session.status = 'connecting';
    session.stats = { in: 0, out: 0, chats: 0, latency: 0 };
    renderStatus();
    log('info', L(`Starting demo session for ${masked}`, `Memulai sesi demo untuk ${masked}`));
    later(900, () => log('info', method === 'qr'
      ? L('QR code created (demo). Scan it from WhatsApp to link the device.', 'QR dibuat (demo). Pindai dari WhatsApp untuk menautkan perangkat.')
      : L('Pairing code created (demo). Enter it in WhatsApp.', 'Kode pairing dibuat (demo). Masukkan kodenya di WhatsApp.')));
    later(2400, () => log('wait', L('Waiting for device confirmation...', 'Menunggu konfirmasi perangkat...')));
    later(4200, () => {
      session.status = 'connected';
      session.startedAt = Date.now();
      session.stats = { in: 0, out: 0, chats: 2, latency: 42 };
      renderStatus();
      log('ok', L('WhatsApp connected successfully (demo).', 'WhatsApp berhasil terhubung (demo).'));
      let seconds = 0;
      session.timers.push(setInterval(() => {
        seconds += 1;
        if (seconds % 2 === 0) session.stats.latency = 28 + Math.floor(Math.random() * 68);
        if (seconds % 3 === 0) randomActivity();
        renderStats();
      }, 1000));
    });
  }

  function stopSession() {
    if (session.status === 'offline') return;
    clearTimers();
    session.status = 'offline';
    session.stats = { in: 0, out: 0, chats: 0, latency: 0 };
    renderStatus();
    log('warn', L('Session disconnected (demo).', 'Sesi diputuskan (demo).'));
  }

  mountConsole();

  const init = () => {
    renderLabels();
    new MutationObserver(renderLabels).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    log('info', L('Console ready. Enter a number, then generate a pairing code or QR preview.', 'Console siap. Masukkan nomor, lalu buat pratinjau kode pairing atau QR.'));

    $$('.tab').forEach(tab => tab.addEventListener('click', () => {
      const key = tab.dataset.tab;
      $$('.tab').forEach(item => item.classList.toggle('active', item === tab));
      $$('.tab-pane').forEach(pane => pane.classList.toggle('active', pane.id === `pane-${key}`));
    }));

    ['qrPhone', 'pairPhone'].forEach(id => $(`#${id}`)?.addEventListener('input', event => {
      event.target.value = event.target.value.replace(/[^\d]/g, '').slice(0, 15);
    }));

    $('#generateQr')?.addEventListener('click', () => {
      const phone = $('#qrPhone');
      if (!validPhone(phone)) {
        toast(L('Enter a WhatsApp number with country code (9–15 digits).', 'Masukkan nomor WhatsApp dengan kode negara (9–15 digit).'), true);
        phone?.focus();
        return;
      }
      const frame = $('#qrFrame');
      if (!frame) return;
      // Decorative QR-like preview only; it never represents an actual WhatsApp session.
      let seed = 0;
      for (const c of digits(phone.value)) seed = (seed * 31 + Number(c)) >>> 0;
      const cells = Array.from({ length: 225 }, (_, i) => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed >>> 29) > 3 ? '1' : '0'; });
      const svg = `<svg viewBox="0 0 15 15" role="img" aria-label="Simulated QR preview" shape-rendering="crispEdges"><rect width="15" height="15" fill="white"/>${cells.map((v, i) => v === '1' ? `<rect x="${i % 15}" y="${Math.floor(i / 15)}" width="1" height="1" fill="#142b40"/>` : '').join('')}${[[0, 0], [10, 0], [0, 10]].map(([x, y]) => `<rect x="${x}" y="${y}" width="5" height="5" fill="white" stroke="#142b40"/><rect x="${x + 1}" y="${y + 1}" width="3" height="3" fill="#142b40"/><rect x="${x + 2}" y="${y + 2}" width="1" height="1" fill="white"/>`).join('')}</svg>`;
      frame.innerHTML = `<div class="qr-preview">${svg}<small>SIMULATED PREVIEW · NOT SCANNABLE</small></div>`;
      toast(L('QR preview created. This is not a real WhatsApp QR.', 'Pratinjau dibuat. Ini bukan QR WhatsApp sungguhan.'));
      startSession('qr', digits(phone.value));
    });

    $('#generatePair')?.addEventListener('click', () => {
      const phone = $('#pairPhone');
      if (!validPhone(phone)) {
        toast(L('Enter a WhatsApp number with country code (9–15 digits).', 'Masukkan nomor WhatsApp dengan kode negara (9–15 digit).'), true);
        phone?.focus();
        return;
      }
      const code = Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('').match(/.{1,4}/g).join('-');
      const result = $('#pairResult');
      if (!result) return;
      result.classList.remove('hidden');
      result.innerHTML = `<strong>${code}</strong><small>${L('DEMO PAIRING CODE · Not connected to WhatsApp', 'KODE PAIRING DEMO · Tidak terhubung ke WhatsApp')}</small><button type="button" class="btn outline" data-copy="${code}">${L('Copy code', 'Salin kode')}</button>`;
      toast(L('Demo code created. It cannot link a WhatsApp account.', 'Kode demo dibuat. Kode ini tidak dapat menautkan akun WhatsApp.'));
      startSession('pair', digits(phone.value));
    });

    $('#consoleClear')?.addEventListener('click', () => {
      const box = $('#consoleLog');
      if (box) box.innerHTML = '';
    });
    $('#consoleDisconnect')?.addEventListener('click', stopSession);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
