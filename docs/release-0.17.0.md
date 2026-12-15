# Oxilay 0.17.0 — admin WordPress

14 Desember 2026 · Tahap pertama antarmuka admin

## Alur pengguna

1. Buka **Oxilay → Dashboard**. Saat belum ada halaman Oxilay yang bisa Anda edit, gunakan panduan awal. Tombol **New page** membuat draf setelah Anda memasukkan judul dan menekan **Create & edit**. Untuk halaman WordPress yang sudah ada, gunakan **All WordPress pages → Edit with Oxilay**.
2. **Recently edited** menampilkan maksimal lima halaman. **View all** membuka daftar 15 dokumen per halaman dengan pencarian judul dan filter. **Drafts** memuat draf baru dan halaman yang menunggu persetujuan. **Unpublished changes** menampilkan halaman dengan perubahan Oxilay yang disimpan terpisah dari versi publik. Ikon mata membuka halaman publik. Ikon riwayat pada daftar lengkap membuka panel versi editor.
3. **Theme Builder** mengelola Header, Footer, Single Post, dan 404 Page. Filter lokasi juga memilih jenis template di formulir pembuatan. Kondisi yang ditampilkan berasal dari aturan tersimpan. Template terbit mengikuti kondisi masing-masing. **Switch to draft** memerlukan konfirmasi. Tema WordPress menangani lokasi yang tidak memiliki template yang cocok.
4. **Site Settings** memperlihatkan warna terang, warna gelap, font dan layout. Warna gelap tanpa nilai khusus mengikuti warna terang. Pilih salah satu dari lima halaman terbaru untuk membuka panel Site Settings pada editor atau buat draf baru. Perubahan desain yang disimpan berlaku di seluruh situs.
5. **Settings** menyimpan preferensi Light, Dark atau System untuk akun aktif. Pengaturan ini juga digunakan editor. Warna pengunjung dikendalikan secara terpisah di Site Settings.
6. **Tools** menampilkan informasi sistem dan tautan ke Site Health. **Run checks** menguji indeks REST Oxilay, berkas editor JS dan CSS, serta validitas WASM di browser. Pemeriksaan ini tidak mengubah dokumen dan tidak mengukur kecepatan editor.

## Izin

- Dashboard mengikuti izin WordPress untuk menyunting halaman. Pemeriksaan per dokumen tetap berlaku. Theme Builder dan Site Settings juga memerlukan izin mengelola tampilan tema.
- Settings dan Tools memerlukan hak mengelola opsi situs. Akses editor dapat dinonaktifkan per peran. Jika pengguna memiliki beberapa peran, satu peran yang diblokir cukup untuk menolak akses Oxilay. Pengguna dengan hak mengelola opsi tetap dapat mengelola akses.
- Pengaturan akses ini tidak mengubah kapabilitas WordPress. Pengguna yang diperbolehkan tetap memiliki semua fitur editor yang tersedia menurut hak WordPress mereka. Pembatasan khusus isi, white label, perpustakaan template terpisah, Element Manager dan pengelolaan addon berada di luar tahap ini.
- Saat memasang versi lama, pengaturan pembatasan peran versi ini tidak diterapkan. Periksa izin WordPress sebelum kembali ke versi sebelumnya.

## Kompatibilitas dan pengujian

Tidak ada migrasi dokumen, perubahan biner WASM atau perubahan pada tema publik. Daftar mengenali metadata lama Oxilay, RustPress dan Dacsora. Draf yang dibuat dari dashboard ditandai agar muncul dalam daftar sebelum penyimpanan pertama. Waktu edit Oxilay dicatat mulai versi ini. Tanggal lama menggunakan waktu modifikasi WordPress.

Uji browser pada WordPress 7.2, PHP 8.3, Hello Elementor, dan Chrome di instalasi terisolasi. Cakupan meliputi dashboard pada lebar 1.366, 820 dan 390 piksel, halaman awal, akun editor terbatas, pembatasan dan pemulihan akses, pencarian, paginasi, filter perubahan, pembuatan draf, konfirmasi dan pembatalan pengalihan template ke draf, diagnostik, panel Site Settings dan riwayat.

Jalankan `OXILAY_DESIGN_TEST=1 node tests/admin-dashboard.cjs` pada situs loopback terisolasi dengan akun admin berbahasa Inggris dan setidaknya satu halaman Oxilay yang dapat diedit. Atur OXILAY_STORAGE_STATE dan OXILAY_EDITOR_URL sesuai README. Tes membuat dua draf contoh. OXILAY_SHOTS dapat menunjuk ke direktori tangkapan layar yang tersedia.

Uji PHP riwayat versi menggunakan fixture header seluruh situs dan perlu dijalankan tanpa header aktif dengan prioritas yang sama. Pemeriksaan ulang lulus sesudah header contoh dipindahkan ke draf.
