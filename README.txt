ASTRA CAMERA — PWA

ISI FOLDER
- index.html: antarmuka aplikasi
- app.js: logika kamera, foto, video, efek, galeri
- manifest.webmanifest: metadata instalasi PWA
- sw.js: cache/offline shell
- icon.svg: ikon aplikasi

CARA MENJALANKAN
1. Upload semua file ke satu folder hosting statis.
2. Hosting harus HTTPS (Netlify, GitHub Pages, atau Cloudflare Pages).
3. Buka URL hosting di Chrome Android.
4. Izinkan akses kamera.
5. Gunakan tombol BUKA KAMERA.

CATATAN PENTING
- MediaDevices/getUserMedia dan Service Worker memerlukan secure context (HTTPS atau localhost).
- Hasil foto JPG. Video memakai MIME yang didukung browser (biasanya WebM di Chrome).
- Live mode mencoba membuat klip dari potongan MediaRecorder sebelum/sesudah shutter. Dukungan dan keberhasilan pemutaran bergantung browser; ini bukan Apple Live Photo.
- Efek filter adalah pemrosesan CSS pada preview dan canvas saat mengambil foto.
- Zoom hardware, torch, exposure, resolusi maksimum, dan mode kamera bergantung dukungan perangkat/browser.
- Mode yang ditampilkan hanya FOTO, VIDEO, dan LIVE karena semuanya punya alur fungsi nyata. Portrait depth segmentation dan Cinematic Apple tidak disediakan oleh API browser standar, jadi tidak ditampilkan sebagai tombol palsu.
- Galeri internal memakai IndexedDB di browser. Ekspor/download perlu dilakukan agar file masuk ke penyimpanan perangkat.
- PWA offline hanya menyimpan shell aplikasi. Kamera tetap membutuhkan perangkat dan izin kamera.

PENGUJIAN
- Uji di Chrome Android versi terbaru.
- Pastikan izin kamera diberikan.
- Tes kamera depan/belakang, foto, video, filter, dan galeri.
- Tes Live secara terpisah karena implementasi ring-buffer MediaRecorder memiliki perbedaan antar-browser.
