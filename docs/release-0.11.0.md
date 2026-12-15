# Oxilay Editor 0.11.0

Kandidat beta publik, 14 Desember 2026. Fokus rilis ini adalah perlindungan perubahan editor dan pemulihan dokumen.

## Perubahan alur kerja

Gunakan Ctrl/Cmd+S untuk menyimpan draf dokumen. Klik **Save changes** atau **Publish** untuk memperbarui halaman publik. Untuk pengaturan global, **Save site settings** tetap merupakan tindakan tersendiri.

**History → Versions** berisi daftar salinan pemulihan di browser ini dan versi dokumen yang tersimpan di WordPress. Tinjau isi setelah memulihkan. Gunakan **Undo** untuk membatalkan pemulihan dokumen dalam sesi yang sama. Pengaturan global dipulihkan melalui salinan browser dan bisa dibatalkan dengan **Discard** di Site Settings. Ketentuan penyimpanan dan batas riwayat dijelaskan dalam [panduan editor](../README.md).

## Pengujian lokal

Pengujian memakai instalasi WordPress sementara dengan PHP 8.3 dan MySQL 8.0. Halaman dan akun pengujian terpisah dari situs pengguna.

| Pengujian | Hasil |
|---|---|
| Kontrol PHP, validasi gaya, preset dan SDK | Lulus termasuk perenderan 26 tipe widget |
| Versi dokumen halaman dan template | Lulus untuk pembatasan akses, konflik, isolasi draf, penggabungan autosave, batas 20 versi dan pembersihan |
| Chrome dengan WASM, Firefox dengan JS, WebKit dengan WASM | Lulus untuk Ctrl+S, penutupan tab, pemulihan, undo/redo, pengaturan global lokal, konflik dua tab, pemutusan koneksi, simulasi HTTP 401/503 dan perpanjangan nonce |
| Studio dengan Hello Elementor | Lulus untuk drag-and-drop, urutan elemen, kontrol responsif, global, pratinjau langsung, penyimpanan dan pemuatan ulang |
| Twenty Twenty-Five | Lulus untuk pemulihan dan perbandingan geometri kanvas dengan halaman publik di desktop, tablet dan ponsel |
| Rust dan JavaScript | Uji unit perpindahan dan pengujian store dengan mesin WASM terkompilasi serta fallback JS lulus |

## Pengukuran interaksi

Uji terisolasi di Chrome memakai halaman berisi Heading sejajar. Jendela berukuran 1440 × 860. Setelah dua percobaan awal, pengujian melakukan 20 perpindahan posisi pertama dan kedua dengan Alt+panah. Skrip memeriksa urutan DOM kanvas dan menghitung durasi hingga dua frame berikutnya. Angka dalam milidetik.

| Widget | Median WASM | P95 WASM | Median JS | P95 JS |
|---:|---:|---:|---:|---:|
| 100 | 33,2 | 33,8 | 33,3 | 34,0 |
| 500 | 33,3 | 33,8 | 33,5 | 33,8 |
| 1.000 | 33,2 | 33,6 | 33,4 | 45,6 |

Median mendekati dua interval layar 60 Hz. Hasil ini tidak membuktikan keunggulan umum salah satu mesin. Uji belum mengukur kecepatan pemuatan halaman kompleks, FPS selama menyeret, penggunaan memori selama satu jam, atau beban banyak editor pada satu server.

## Batas pengujian

Pengujian WebKit menggunakan Playwright di Linux. Pengujian sesi menggunakan nonce kedaluwarsa dan simulasi penolakan autentikasi. Sebelum rilis stabil, lakukan uji sesi panjang, masuk ulang interaktif dengan konfigurasi autentikasi situs tujuan, Safari dan perangkat sentuh fisik, kombinasi plugin pihak ketiga serta pemulihan melalui cadangan basis data. Uji kompatibilitas minimum WordPress dan PHP pada lingkungan terpisah. Simpan cadangan berkas serta basis data sebelum menaikkan versi di situs klien.
