# Prime Ultraa Cloud · Full Rebuild
https://primedexs.github.io/Prime-Ultraa-Cloude-1.0.0.1/

Ini adalah source code frontend lengkap hasil rebuild berdasarkan struktur halaman dan fitur yang ada pada repository Prime Ultraa Cloud sebelumnya.

## Struktur
- `index.html` — entry point GitHub Pages.
- `css/prime-theme.css` — seluruh styling responsif.
- `js/prime-icons.js` — SVG icon registry.
- `js/prime-navigation.js` — sidebar, nested page navigation, dan tombol Back.
- `js/prime-profile.js` — profile, premium summary, avatar, settings, login/logout demo.
- `js/prime-api.js` — endpoint directory, plugin center, paket, API key demo.
- `js/prime-whatsapp.js` — input nomor, QR preview, pairing preview.
- `js/prime-core.js` — toast dan utilitas aplikasi.

## Deploy
Upload seluruh isi ZIP ke root repository GitHub Pages, timpa file lama, lalu commit. `index.html` harus tetap bernama demikian agar GitHub Pages mengenali halaman utama.

## Batasan demo
Login/logout, profil, API key, plugin, transaksi, pairing, dan QR masih simulasi frontend. QR yang dirender bukan QR pairing WhatsApp. Integrasi WhatsApp asli perlu backend sesi yang sah; API key demo tidak aman untuk produksi. Pembayaran tidak diproses sungguhan.
