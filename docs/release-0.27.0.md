# Assistant di Oxilay 0.27.0

## Mengaktifkan Assistant

Masuk sebagai administrator dengan akses editor. Di **Oxilay → AI & MCP → Assistant**, pilih penyedia dan periksa URL API. Tempel kunci API penyedia, klik **Connect**, pilih model, lalu klik **Save model**. Untuk layanan tanpa daftar model, masukkan ID model yang tersedia. Gunakan HTTPS kecuali pada lingkungan lokal yang didukung.

Tombol **Assistant** muncul di header admin Oxilay dan editor setelah model tersimpan untuk akun tersebut. Pada layar kecil, cari ikon percakapan. **Disconnect** menghapus koneksi penyedia akun ini dan menyembunyikan tombol. Kunci MCP untuk agen eksternal diatur terpisah. Koneksi agen saja tidak mengaktifkan Assistant.

## Satu percakapan

- **Buka Theme Builder** menampilkan tautan ke pengaturan template.
- **Tampilkan draf** atau **Cari halaman Layanan** menampilkan hingga sepuluh hasil yang dapat diedit. Klik nama untuk membuka editor. **Use layout** mengambil salinan lokal.
- **Buat template header berisi logo, navigasi, dan tombol Hubungi kami** menghasilkan usulan widget. Periksa struktur, jenis dokumen dan judul, lalu pilih **Create draft**. Pilih Page, Header, Footer, Single Post, atau 404 Page. Untuk template, periksa kondisi tampil di Theme Builder sebelum menerbitkan.
- **Buat halaman dari template Promo berjudul Diskon Juli** menyalin layout yang tersimpan. Bila ada beberapa kecocokan, pilih sumbernya. Salinan tidak mengubah sumber.
- Untuk menyesuaikan desain yang sudah tersimpan, pilih **Use layout → Attach layout to next prompt**. Tulis perubahan lalu klik **Send**. Di admin, simpan hasil sebagai dokumen baru atau buka **Update** dan konfirmasi **Replace draft layout** untuk mengganti seluruh isi draf sumber. Jika revisi sumber telah berubah, ambil versi terbaru dahulu. Halaman yang sudah terbit tetap menampilkan versi publik sampai diterbitkan ulang.
- Di editor, pilih **Insert at end** atau **Insert in selected container**. Gunakan Undo atau Redo untuk meninjau hasil sebelum menyimpan.

## Privasi dan waktu tunggu

Perintah navigasi dan pencarian sederhana diproses di WordPress. Pertanyaan lain dikirim ke layanan AI bersama konteks editor, empat warna situs, skema widget, hingga empat giliran percakapan dan usulan AI terakhir jika muat. Layout tersimpan hanya dikirim jika dilampirkan. Jangan lampirkan rahasia atau data pribadi. Lampiran layar berbagi gambar saat mengirim prompt. Menutup panel menghentikan berbagi layar.

Batas waktu pembuatan konten di plugin adalah 240 detik. Server atau penyedia dapat menghentikan permintaan lebih awal. Saat timeout, periksa prompt yang masih ada atau gunakan **Change model**. Plugin tidak mengirim ulang prompt otomatis. Penggunaan API dapat dikenai biaya.
