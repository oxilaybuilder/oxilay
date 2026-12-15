# Oxilay 0.16.0 — performa editor

14 Desember 2026 · Pra-rilis untuk pengujian di staging

## Perubahan

- Pada dokumen dengan lebih dari 250 elemen, panel Structure hanya memasang baris di sekitar area pandang. Baris yang sedang difokuskan atau diseret tetap tersedia. Cabang yang dilipat dikeluarkan dari urutan navigasi.
- Gunakan ↑, ↓, Home, End, Page Up atau Page Down untuk memindahkan fokus di daftar besar. Tekan Enter untuk memilih. Alt + ↑ atau Alt + ↓ mengubah urutan elemen terpilih.
- Saat elemen berpindah di dalam induk yang sama, editor memperbarui rentang urutan yang berubah. Kanvas menggunakan indeks elemen untuk mengurangi pencarian DOM.
- Tidak ada migrasi data. Format dokumen, biner Rust/WASM dan renderer publik PHP tetap sama.

## Pengukuran lokal

Chrome dengan viewport 1.440 × 860, WordPress 7.2, PHP 8.3, Hello Elementor. Dua versi diuji pada mesin yang sama dengan 5.000 Heading sejajar. Data disisipkan saat membaca dokumen dan tes memblokir penulisan dokumen.

| Metrik | WASM 0.15.0 | WASM 0.16.0 | JavaScript 0.15.0 | JavaScript 0.16.0 |
| --- | ---: | ---: | ---: | ---: |
| Membuka Structure, satu pengukuran | 5.730 ms | 124 ms | 3.719 ms | 94 ms |
| Median perpindahan | 476,2 ms | 88,0 ms | 399,6 ms | 83,2 ms |
| Persentil ke-95 perpindahan | 701,3 ms | 261,7 ms | 604,6 ms | 229,3 ms |
| Baris awal di Structure | 5.000 | 29 | 5.000 | 29 |
| Elemen DOM di dalam daftar | 30.000 | 174 | 30.000 | 174 |
| Elemen di kanvas | 5.000 | 5.000 | 5.000 | 5.000 |

Perpindahan diukur dari pintasan keyboard hingga dua frame animasi berikutnya. Tes memindahkan elemen di bagian atas daftar sebanyak 22 kali, mengabaikan dua sampel pemanasan dan memakai peringkat 10 dan 19 dari 20 sampel terurut untuk median bawah dan persentil ke-95. Waktu membuka panel diukur setelah editor siap. Hasil dipengaruhi beban mesin dan penjadwalan browser. Jumlah elemen DOM tidak mengukur penggunaan memori dalam megabita.

## Uji ulang

Ikuti pengaturan Playwright, OXILAY_EDITOR_URL dan OXILAY_STORAGE_STATE di README. Gunakan instalasi terisolasi dan halaman uji terbit yang kosong. Setiap tes yang menyimpan data memerlukan halaman baru.

- `OXILAY_DESIGN_TEST=1 OXILAY_STRESS=1 node tests/benchmark-editor.cjs` menguji 5.000 elemen dengan kedua mesin, memeriksa urutan kanvas dan Structure, lalu melaporkan jumlah baris dan durasi.
- `OXILAY_DESIGN_TEST=1 OXILAY_ENGINE=wasm node tests/large-structure.cjs` menguji 554 elemen, lipatan bersarang, gerakan keyboard, drag-and-drop antarinduk, undo/redo, penggantian nama, penyimpanan dan pembukaan ulang. Ulangi dengan `OXILAY_ENGINE=js` untuk menguji fallback tanpa WASM dan tanpa metode DOM `moveBefore`. Kedua jalur lulus di Chrome.
- `OXILAY_DESIGN_TEST=1 node tests/structure-editor.cjs` dan `OXILAY_DESIGN_TEST=1 node tests/container-drop.cjs` menguji dokumen kecil dan container kosong.
- Pada halaman uji 554 elemen, pemeriksaan setelah penerbitan menunjukkan ukuran dan posisi widget, area dokumen dan header tema cocok dengan kanvas. Judul halaman juga cocok. Pengujian memakai lebar 1.366, 820 dan 390 piksel dengan `tests/preview-parity.cjs` dan akses jaringan terbatas ke situs uji.

## Batas pengujian

Kanvas tetap merender seluruh dokumen agar ukuran dan posisi widget tidak berubah. Pada halaman sangat besar, sebagian perpindahan masih memerlukan lebih dari 200 ms. Uji sesi panjang, perangkat sentuh, pembaca layar, dan kombinasi tema serta addon klien tetap diperlukan sebelum rilis stabil. Lihat juga [hasil pengujian versi sebelumnya](release-0.15.0.md).
