# Oxilay Editor 0.14.0

14 Desember 2026 · Evaluasi rilis editor WordPress

**Layak untuk beta terbatas di staging.** Alur inti sudah melewati pengujian di bawah. Sebelum distribusi stabil, uji versi minimum WordPress 6.2 dan PHP 7.4 yang tercantum di header plugin, jalankan Plugin Check pada paket, dan periksa aksesibilitas dengan keyboard serta pembaca layar. Uji instalasi, pembaruan dan pemulihan pada salinan situs klien dengan tema dan plugin cache yang akan dipakai. Periksa juga terjemahan semua label sebelum distribusi multibahasa.

## Perbandingan dengan alur Elementor

Perbandingan memakai dokumentasi fitur Elementor dan pengujian langsung Oxilay. Tidak dilakukan pengukuran performa Elementor atau audit kesetaraan semua fitur.

| Acuan | Hasil di Oxilay |
| --- | --- |
| [Pemilih warna](https://elementor.com/help/use-the-color-picker/) | HEX pendek/panjang, kanal RGB dan HSL, slider dan angka opasitas, tombol Transparent dan Opaque. Roda warna memakai dialog browser. Gradien memiliki dua angka opasitas. |
| [Warna global](https://elementor.com/help/view-and-edit-global-colors/) | Palet Light dan Dark, warna kustom, pewarisan dan pratinjau. Warna dasar diperbarui melalui variabel CSS tanpa memuat ulang iframe. Perubahan lokal dapat melepas tautan ke token. |
| [Pintasan](https://elementor.com/help/hotkeys/) dan [menu elemen](https://elementor.com/help/right-click/) | Duplikat, salin dan tempel, Undo/Redo. Paste style melalui menu dan Ctrl/Cmd+Shift+V berlaku untuk tipe elemen yang sama dalam satu sesi dokumen. Clipboard lintas dokumen belum tersedia. |
| [Riwayat](https://elementor.com/help/revision-history-undo-and-redo/) | Riwayat tindakan, draf, versi tersimpan, pemulihan lokal, dan deteksi konflik. Versi dokumen tidak mencadangkan Site Settings atau berkas media. |
| Editor visual | Pemindahan ke container kosong, pengurutan Structure, preset responsif, dan pratinjau publik diuji. Pustaka template lintas situs dan paritas seluruh widget belum diverifikasi. |

## Pemeriksaan kode

- [WordPress Coding Standards](https://developer.wordpress.org/coding-standards/wordpress-coding-standards/) memakai WPCS 3.4.1 dengan ruleset WordPress. Dari 9.377 kesalahan dan 699 peringatan pada pemeriksaan awal menjadi 0 kesalahan dan 0 peringatan pada 35 berkas PHP termasuk contoh addon serta tes. Ada 31 pengecualian lokal beralasan, antara lain nama hook publik, akses transaksi dan lock, navigasi baca saja, validasi dokumen setelah JSON didekode, serta HTML yang di-escape dalam renderer. Tidak ada direktori PHP milik plugin yang dikecualikan.
- JavaScript plugin dan addon memakai ESLint rekomendasi WordPress dan wp-prettier. Satu pengecualian no-alert untuk konfirmasi sebelum membuang perubahan. CSS memakai konfigurasi Stylelint WordPress. Tes Node memakai ESLint recommended dan wp-prettier. Aset Font Awesome disertakan sesuai lisensi aslinya.
- Perubahan mencakup pemisahan kelas SDK, pemuatan kompatibel untuk addon, verifikasi nonce penyegaran sesi dan pemeriksaan transaksi penyimpanan. Lint tidak menjamin keamanan atau penerimaan di [direktori plugin](https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/).
- ZIP instalasi menyertakan Rust, Cargo.lock dan build-wasm.sh. Tes, konfigurasi pengembangan dan contoh addon berada di ZIP source. Untuk memeriksa ulang dari source, jalankan `composer install`, `composer lint`, `npm install`, `npm run lint`, `npm test` dan `cargo test --locked --manifest-path rust/Cargo.toml`.

## Hasil pengujian

Pengujian memakai WordPress 7.2 terisolasi, PHP 8.3.37 untuk browser dan integrasi PHP, serta PHP 8.5.13 untuk integrasi CLI. Tema Hello Elementor 3.5.1 dan Twenty Twenty-Five 1.5 diuji dalam rangkaian terpisah. Tidak semua kombinasi versi dan tema diuji.

- Lulus empat suite PHP untuk 28 widget, dokumen lama, CSS, penolakan gradien cacat, SDK, kontrol, hak akses, versi, retensi dan konflik. Lulus dua tes Node serta satu tes Rust.
- Chromium dengan WASM, Firefox dengan fallback JavaScript dan WebKit dengan WASM lulus skenario opasitas, palet, gradien, Paste style, Undo/Redo, penyimpanan, pembukaan ulang dan hasil publik. Input RGB dan HSL diuji pada rangkaian Hello Elementor. WebKit Playwright tidak menggantikan uji Safari pada perangkat fisik.
- Chromium lulus pemeriksaan container, Structure, grup kontrol, grid, kontrol addon, preset, warna, jarak halaman, pratinjau, pemulihan, sesi, konflik serta isolasi draf. Geometri Canvas Preview pada contoh Hello Elementor cocok dengan tampilan pengunjung di lebar 1366, 820 dan 390 px.
- axe-core memeriksa panel Elements, Style dengan pemilih HSL dan Site Settings, masing-masing dalam mode terang dan gelap. Hasil akhir tanpa pelanggaran terdeteksi pada enam kondisi. Cakupan mengecualikan iframe tema dan konten buatan pengguna.
- Gunakan instalasi uji terpisah sesuai [README](../README.md). Jalankan `OXILAY_DESIGN_TEST=1 node tests/alpha-editor.cjs` dan `OXILAY_DESIGN_TEST=1 node tests/accessibility.cjs` masing-masing di halaman kosong. Pengujian alpha mengubah pengaturan global sementara dan menerbitkan halaman contoh.

## Waktu pemindahan elemen

Chromium lokal, 20 sampel setelah pemanasan per konfigurasi. Waktu dihitung dari pintasan pindah hingga dua frame animasi berikutnya. P95 adalah persentil ke-95. Hasil mencakup waktu penjadwalan browser.

| Heading | WASM median / P95 | JavaScript median / P95 |
| --- | --- | --- |
| 100 | 33,2 / 33,7 ms | 33,3 / 33,8 ms |
| 500 | 33,4 / 33,9 ms | 33,2 / 38,9 ms |
| 1.000 | 43,0 / 50,0 ms | 43,9 / 52,7 ms |

Median kedua mesin berdekatan pada uji ini. Angka ini tidak mengukur durasi pemuatan halaman, waktu render pengunjung atau performa mesin lain.
