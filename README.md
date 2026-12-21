# IELTS Prep Pro Studio

Website bimbel IELTS pribadi dengan seluruh fitur terbuka penuh (berjalan 100% di sisi browser / static site, cocok untuk **GitHub Pages** gratis tanpa beli domain).

## Isi File
- `index.html` — Struktur halaman utama
- `styles.css` — Tampilan responsif (mode terang & gelap)
- `data.js` — Bank kosakata (Basic → Advanced), 6 modul Grammar + kuis, prompt Speaking & Writing
- `app.js` — Logika interaktif (AI Speaking Lab berbasis Web Speech API, Writing Evaluator, Flashcard 3D, Error Log, Kalkulator Band)

## Cara Publikasi Gratis di GitHub Pages
1. Login ke [GitHub](https://github.com) lalu klik **New Repository**.
2. Beri nama repo (mis. `ielts-prep-pro`), pilih **Public**, lalu klik **Create repository**.
3. Klik **uploading an existing file**, lalu upload keempat file (`index.html`, `styles.css`, `data.js`, `app.js`) — pastikan `index.html` berada di folder paling luar (root).
4. Klik **Commit changes**.
5. Buka tab **Settings → Pages**.
6. Di bagian **Build and deployment**, pilih:
   - Source: **Deploy from a branch**
   - Branch: **main** dan folder **`/ (root)`**
7. Klik **Save**. Tunggu 1–2 menit, lalu situs gratis Anda aktif di:
   `https://<username-github>.github.io/ielts-prep-pro/`

## Catatan Penggunaan
- Untuk fitur mikrofon live di **AI Speaking Lab**, gunakan **Google Chrome** atau **Microsoft Edge** (wajib lewat `https://` seperti GitHub Pages atau Wix).
- Semua progres belajar, kosakata kustom, dan Error Log disimpan otomatis di `localStorage` browser Anda.
