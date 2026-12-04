/* WhatsApp connection panels are explicitly front-end-only simulations. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s); const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toast = (m, error = false) => window.PrimeToast?.(m, error);
  const digits = input => (input?.value || '').replace(/\D/g, '');
  const validPhone = input => digits(input).length >= 9 && digits(input).length <= 15;
  const init = () => {
    const tabs = $$('.tab'), panes = $$('.tab-pane');
    tabs.forEach(tab => tab.addEventListener('click', () => { const key = tab.dataset.tab; tabs.forEach(x => x.classList.toggle('active', x === tab)); panes.forEach(x => x.classList.toggle('active', x.id === `pane-${key}`)); }));
    $('#generateQr')?.addEventListener('click', () => {
      const phone = $('#qrPhone'); if (!validPhone(phone)) { toast('Masukkan nomor WhatsApp dengan kode negara (9–15 digit).', true); phone?.focus(); return; }
      const frame = $('#qrFrame'); if (!frame) return;
      // Decorative QR-like preview only; never represents an actual WhatsApp session.
      let seed = 0; for (const c of digits(phone)) seed = (seed * 31 + Number(c)) >>> 0;
      const cells = Array.from({length: 225}, (_, i) => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed >>> 29) > 3 ? '1' : '0'; });
      const svg = `<svg viewBox="0 0 15 15" role="img" aria-label="Simulated QR preview" shape-rendering="crispEdges"><rect width="15" height="15" fill="white"/>${cells.map((v,i)=>v==='1'?`<rect x="${i%15}" y="${Math.floor(i/15)}" width="1" height="1" fill="#142b40"/>`:'').join('')}${[[0,0],[10,0],[0,10]].map(([x,y])=>`<rect x="${x}" y="${y}" width="5" height="5" fill="white" stroke="#142b40"/><rect x="${x+1}" y="${y+1}" width="3" height="3" fill="#142b40"/><rect x="${x+2}" y="${y+2}" width="1" height="1" fill="white"/>`).join('')}</svg>`;
      frame.innerHTML = `<div class="qr-preview">${svg}<small>SIMULATED PREVIEW · NOT SCANNABLE</small></div>`;
      toast('Pratinjau dibuat. Ini bukan QR WhatsApp sungguhan.');
    });
    $('#generatePair')?.addEventListener('click', () => {
      const phone = $('#pairPhone'); if (!validPhone(phone)) { toast('Masukkan nomor WhatsApp dengan kode negara (9–15 digit).', true); phone?.focus(); return; }
      const code = Array.from({length: 8}, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('').match(/.{1,4}/g).join('-');
      const result = $('#pairResult'); if (!result) return;
      result.classList.remove('hidden'); result.innerHTML = `<strong>${code}</strong><small>DEMO PAIRING CODE · Tidak terhubung ke WhatsApp</small><button type="button" class="btn outline" data-copy="${code}">Copy code</button>`;
      toast('Kode demo dibuat. Kode ini tidak dapat menautkan akun WhatsApp.');
    });
    $('#qrPhone')?.addEventListener('input', e => { e.target.value = e.target.value.replace(/[^\d]/g, '').slice(0,15); });
    $('#pairPhone')?.addEventListener('input', e => { e.target.value = e.target.value.replace(/[^\d]/g, '').slice(0,15); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();
