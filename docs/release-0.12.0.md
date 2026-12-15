# Oxilay Editor 0.12.0

14 Desember 2026 · Palet terang dan gelap

## Penggunaan

Di **Site Settings → Design System → Global Colors**, setiap warna memiliki nilai Light dan Dark. Mode awal situs lama adalah Light. Mengosongkan nilai Dark membuatnya mengikuti Light, termasuk saat nilai Light diubah kemudian. Pilih **System** untuk mengikuti perangkat pengunjung. Lihat [panduan warna global](../README.md#warna-global-terang-dan-gelap).

**Preview colors** mengubah pratinjau sesi editor. Widget **Color Mode Switch** bersifat opsional dan menyimpan pilihan pengunjung per situs di browser. Memilih **Site default** menghapus pilihan tersebut. Tinjau kontras teks, latar dan tautan pada kedua palet sebelum menerbitkan.

## Kompatibilitas

Referensi CSS bawaan dan ID warna kustom tetap sama. Opsi desain menambahkan `colorMode` dan `darkColors`. Warna lokal, gaya tema yang tidak memakai variabel Oxilay dan palet antarmuka editor tetap independen. Situs lama tidak memerlukan migrasi dokumen atau perubahan mesin WASM.

## Pengujian lokal

- Pengujian WordPress dengan Hello Elementor dan Twenty Twenty-Five memakai halaman uji dalam layout Oxilay Canvas. Pengujian browser mencakup Chromium, Firefox dan WebKit, dengan Rust/WASM dan fallback JavaScript dalam rangkaian pengujian.
- Pengujian mencakup warna bawaan dan kustom, latar halaman dan konten, sinkronisasi Live Preview, pengosongan nilai Dark, penghapusan warna, mode sistem, pemuatan ulang serta pilihan pengunjung di dua tab.
- Pengujian PHP memeriksa validasi palet dan render 27 widget. Periksa tema, plugin cache dan perangkat yang digunakan pada situs tujuan sebelum peluncuran.
