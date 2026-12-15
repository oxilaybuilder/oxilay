# Oxilay 0.15.0 — hasil pengujian editor

14 Desember 2026 · Kandidat untuk pengujian di staging

## Perubahan untuk pengguna dan developer

- Jika WASM terhenti di tengah operasi, mesin JavaScript meneruskan perubahan melalui salinan dokumen yang sudah ada. Undo dan redo dipertahankan. Editor memberi tahu pengguna ketika beralih mesin.
- Editor menolak ID ganda, struktur anak yang salah, dan pemindahan yang melebihi kedalaman yang diterima server. Jika kanvas gagal diperbarui setelah perubahan, editor menandai dokumen telah berubah lalu memuat pratinjau kembali.
- Structure mempertahankan baris saat pemilihan berubah dan saat membuka urutan baru dalam satu induk. Jika browser mendukungnya, pemindahan mempertahankan fokus elemen.
- Semua penulisan dokumen REST harus menyertakan `revision` dari GET terakhir atau respons simpan terakhir. Revisi kosong atau hilang menghasilkan 428, revisi kedaluwarsa menghasilkan 409. Perbarui integrasi eksternal termasuk yang memakai namespace lama. Pertahankan salinan lokal jika ada konflik.
- Server menolak draf yang rusak. Saat publikasi sukses, kedua kunci draf lama dan baru dibersihkan agar draf lama tidak muncul kembali. Dokumen lama tetap disimpan pada kunci metadata yang sama ketika dikonversi.
- Skrip build berada di paket source. ZIP instalasi memuat source Rust, Cargo.lock dan instruksi membangun WASM di readme.txt.

## Bukti pengujian lokal

| Lingkungan | Hasil |
| --- | --- |
| WordPress 6.2 dengan PHP 7.4, 8.0, 8.1 | Empat rangkaian uji PHP lulus pada setiap versi |
| WordPress 7.2 dengan PHP 8.2, 8.3, 8.4, 8.5 | Empat rangkaian uji PHP lulus pada setiap versi |
| Hello Elementor, Twenty Twenty-Three dan Twenty Twenty-Five | Header dan footer tepat sekali, pengecualian, dua artikel dinamis, template draf dan status HTTP 404 lulus |
| Elementor 4.4.3 aktif | Alur publik pada Twenty Twenty-Five lulus. Kunjungan admin pertama dialihkan ke onboarding Elementor. Setelah onboarding, drag-and-drop, pindah, undo/redo, simpan dan buka ulang lulus pada Hello Elementor |
| Chromium | Uji WASM yang gagal setelah mutasi, tab renderer berhenti mendadak setelah pencadangan, pemulihan, konflik, sesi berakhir, offline dan autosave 30 detik lulus |
| Firefox dan WebKit Playwright | Firefox lulus uji pemulihan dalam mode JavaScript. WebKit lulus uji warna, gaya, penerbitan dan halaman publik dengan WASM |
| Data | Uji kegagalan tulis riwayat mengembalikan revisi draf, riwayat dan dokumen publik sebelumnya. Uji data lintas versi 0.14.0 → 0.15.0 → 0.14.0 → 0.15.0 mempertahankan draf dan warna ponsel |
| Kode | WPCS 37 berkas PHP tanpa kesalahan atau peringatan, dengan pengecualian lokal terdokumentasi. ESLint, Stylelint, tujuh tes Node dan satu tes Rust lulus |

Pemeriksaan meliputi 28 widget pada level PHP. Setiap kombinasi tema, browser, versi PHP dan widget tidak diuji secara terpisah. Layar publik berasal dari situs lokal tanpa plugin cache. Situs uji memblokir HTTP eksternal sehingga pemeriksaan pembaruan WordPress tidak dapat terhubung. Log juga mencatat peringatan deprecation di Elementor.

## Performa Structure

Satu halaman sintetis berisi 5.000 Heading sejajar. Chromium mengukur waktu dari pintasan pemindahan hingga dua frame berikutnya, 20 sampel sesudah pemanasan. Pada dua pengujian berurutan, median WASM berubah dari 175,1 menjadi 169,7 ms dan JavaScript dari 202,7 menjadi 150,8 ms. P95 WASM berubah dari 202,7 menjadi 227,0 ms dan JavaScript dari 290,6 menjadi 231,6 ms. Hasil berubah sesuai beban mesin. Interaksi pada ukuran tersebut masih lambat dan data ini belum menunjukkan keunggulan WASM.

## Pengujian ulang

Gunakan **instalasi terisolasi**. Tes berikut mengubah data. Ikuti petunjuk variabel lingkungan di README. Gunakan halaman kosong yang berbeda untuk setiap tes browser.

- Jalankan `php tests/design.php`, `php tests/addon-sdk.php`, `php tests/group-controls.php` dan `OXILAY_DESIGN_TEST=1 php tests/versions.php` dengan OXILAY_WP_LOAD.
- Gunakan `OXILAY_DESIGN_TEST=1 php tests/site.php` pada situs loopback dengan server HTTP terpisah. Tes membuat dan menghapus konten contoh.
- Gunakan `OXILAY_DESIGN_TEST=1 OXILAY_ENGINE=wasm OXILAY_CRASH_TEST=1 node tests/recovery-editor.cjs` di Chromium untuk menghentikan renderer tab uji. Uji waktu autosave memakai OXILAY_WAIT_AUTOSAVE=1.
- Untuk menguji 5.000 elemen, gunakan `OXILAY_DESIGN_TEST=1 OXILAY_STRESS=1 node tests/benchmark-editor.cjs`.
- Pengujian upgrade memakai `php tests/upgrade.php create` pada versi lama, lalu argumen `upgrade ID`, `rollback ID`, `verify ID`, dan `remove ID` pada versi yang sesuai. Gunakan ID keluaran create, OXILAY_DESIGN_TEST=1 dan OXILAY_TEST_VERSION sesuai versi aktif di setiap langkah.

## Sebelum rilis stabil

Uji sesi penyuntingan berjam-jam, perangkat sentuh dan pembaca layar, serta situs klien dengan cache dan addon aktual. Lakukan tinjauan keamanan independen. Uji pemulihan di atas membutuhkan salinan IndexedDB yang telah selesai ditulis. Perubahan yang masih berada di input atau belum tercadangkan dapat hilang bila proses browser berhenti.
