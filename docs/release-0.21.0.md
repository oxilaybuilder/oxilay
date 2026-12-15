# Oxilay 0.21.0

## Menyusun halaman

- Menu Oxilay berada setelah Dashboard WordPress pada urutan menu bawaan. Halaman yang sudah memiliki dokumen atau draf Oxilay mendapatkan penanda **Oxilay** di Pages. Buka **Edit with Oxilay** di toolbar editor blok atau di bawah judul pada editor klasik.
- Di **Container → Layout → Content width**, pilih **Full Width** untuk mengisi lebar induk, **Boxed** untuk membatasi dan memusatkan isi dengan latar selebar induk, atau **Custom** untuk menetapkan lebar container. Pilih perangkat untuk membuat override. **Inherit** kembali memakai mode perangkat yang lebih besar.
- Atur lebar boxed bawaan melalui **Site Settings → Layout → Boxed width**. Nilai awalnya 1140 px. Pengaturan per container menggantikan nilai global. Lebar induk tetap membatasi isi. Jika tema membatasi halaman, gunakan **Page Settings → Page layout → Oxilay Full Width**.
- **Page Settings** tersedia untuk semua jenis template. Header dan footer menggunakan **Oxilay Canvas** secara default sehingga editor hanya menampilkan bagian itu. Di situs publik, kondisi template tetap menentukan tempat header dan footer tampil. Kelola kondisi lewat menu judul halaman atau saat menerbitkan.

## Mengelola konten

Area tambah elemen berada sesudah isi dokumen selama mengedit. Klik **+**, seret widget, atau klik kanan untuk membuka tindakan dokumen. Area ini tidak masuk ke halaman publik.

1. Klik kanan elemen dan pilih **Copy to other site**. Untuk seluruh dokumen, klik kanan area bawah dan pilih **Copy all content**.
2. Pada situs tujuan, pilih **Paste from other site** di area bawah, tempel isi clipboard, lalu pilih **Insert content**. Jika izin clipboard terbatas, salin teks dari dialog.
3. Oxilay memvalidasi dokumen dan membuat ID baru. Pilih ulang media dan menu lokal pada situs tujuan. Periksa tautan, warna global, serta pengaturan addon. Fitur ini menyalin struktur dan gaya Oxilay, tanpa memindahkan berkas Media Library, template conditions, atau pengaturan situs.
4. **Delete all content** meminta konfirmasi. Gunakan **Undo** untuk memulihkan elemen selama sesi editor. Simpan atau terbitkan setelah memeriksa hasilnya.

## Widget

- **Tabs** menyediakan satu container per tab. Pilih tab lalu klik tambah atau seret widget ke panel. Urutkan, salin, dan hapus tab melalui daftar item. Widget di dalamnya mengikuti tab. Konten teks lama dipertahankan.
- **Accordion → Behavior & layout → Open mode** menyediakan Single open atau Multiple open. Gunakan **Open item** bernilai 0 agar semua tertutup saat dibuka.
- **Navigation Menu** menyediakan Hover atau Click, animasi Slide atau Fade, serta tombol mobile dengan label dan ikon buka/tutup. Pilih breakpoint Mobile hingga 767 px atau Tablet hingga 1024 px. Menu blok dengan konten kompleks seperti Search tetap memakai renderer WordPress.
- **Icon → Style → Icon appearance** menyediakan Icon size dan warna. **Testimonial** mendukung ikon kutipan yang dapat diganti dan rating hingga lima bintang.
- **Image Carousel** menggunakan SwiperJS 12.2.0 lokal. Pilih slideshow untuk mengatur autoplay, jeda, transisi, dan indikator. Dukungan pengurangan gerakan tetap aktif.

## Pengujian

Pengujian terisolasi menggunakan WordPress 7.2, Hello Elementor dan Chrome. Pengujian meliputi panel 28 elemen, penyimpanan tab bersarang, perpindahan elemen dengan Rust/WASM dan JavaScript, navigasi bertingkat, carousel, semua jenis template, dan simulasi clipboard dengan asal situs berbeda. Penilaian ini belum mencakup seluruh browser, tema, addon, atau transfer media lintas instalasi.
