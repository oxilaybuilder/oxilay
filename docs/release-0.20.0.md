# Oxilay 0.20.0

Versi uji untuk editor, Site Settings, dan widget bawaan.

## Mengatur warna

Klik kotak warna pada widget atau di **Oxilay → Site Settings**. Geser penanda pada bidang warna untuk mengubah saturasi dan kecerahan. Gunakan penggeser pelangi untuk memilih rona dan penggeser bercorak untuk mengatur **Alpha**. Tombol panah juga bekerja di bidang warna. Tahan Shift untuk langkah lebih besar.

- Pilih **HEX**, **RGB**, atau **HSL**. Kode `#22446680` memberi warna biru tua dengan alpha sekitar 50%. Alpha hanya berlaku untuk warna tersebut. Misalnya, latar transparan tetap bisa memiliki teks solid.
- Klik **Transparent** untuk mengatur alpha ke 0%, lalu **Opaque** untuk mengembalikannya ke 100%. Klik sampel awal untuk mengembalikan warna saat pemilih dibuka. **Reset** pada kolom opsional menghapus nilai khusus sehingga pengaturan induk berlaku kembali.
- Untuk gradien, buka warna pertama dan kedua secara terpisah. Warna bayangan juga memiliki alpha sendiri. Saat mengedit palet global, simpan dengan **Save site settings**.
- Pemilih warna dimuat dari plugin tanpa layanan pihak ketiga. Format penyimpanan tetap kompatibel dengan warna HEX lama.

## Menata elemen

- Buka **Advanced → Motion effects** untuk memilih animasi masuk, durasi, jeda, dan kurva kecepatan. Klik **Replay entrance** untuk melihat ulang di kanvas. Pilihan mencakup Fade, empat arah Slide, Zoom, Pop, dan Reveal. Gunakan efek hover opsional untuk tombol, media, ikon, kotak, dan testimonial.
- Pilih bagian widget di **Style → Element part** untuk menyesuaikan teks, jarak, ukuran, dan efek yang berlaku untuk bagian tersebut.
- **Gallery** dan **Image Carousel** menerima beberapa gambar dari Media Library. Lipat daftar item saat mengatur banyak gambar. Pilih rasio gambar dan aktifkan lightbox pada galeri atau atur transisi dan waktu putar pada carousel.
- Pengunjung dapat menggeser carousel, memakai panah keyboard, atau memilih titik navigasi. Putar otomatis berhenti sementara di luar layar. Animasi dan putar otomatis carousel mengikuti preferensi pengurangan gerakan.
- **Tabs** mendukung susunan horizontal dan vertikal serta navigasi keyboard. **Accordion** memiliki opsi untuk membuka satu item saja. Menu klasik dapat memakai tombol navigasi pada layar kecil.
- Atur posisi media pada **Image Box** dan **Icon Box**, rating pada **Testimonial**, teks tombol pada **Search**, serta tingkat judul pada **Post Title**.

## Cakupan pemeriksaan

Pengujian lokal memakai WordPress 7.2, Hello Elementor, dan Chrome. Sebanyak 28 elemen termasuk Container diperiksa pada panel editor, penyimpanan dan render PHP, serta halaman uji pada lebar 320, 390, 768, dan 1100 piksel. Alur warna diuji melalui Rust/WASM dan fallback JavaScript. Pemeriksaan otomatis axe mencakup panel Elements, Style dengan pemilih warna, serta Site Settings dalam tampilan terang dan gelap, tanpa iframe tema.

Pengujian ini belum mencakup seluruh kombinasi pengaturan, pemutaran video eksternal, semua tema, atau browser lain. Uji halaman lama dan widget yang dipakai situs klien di staging sebelum pemasangan produksi.
