# Oxilay

Plugin WordPress untuk menyusun halaman dan template tema melalui editor visual fullscreen. Editor memuat mesin Rust/WebAssembly yang disertakan dalam plugin. Halaman publik dirender oleh PHP.

Versi 0.21.0 untuk uji pra-rilis. Lihat [container, tab bersarang, dan navigasi](docs/release-0.21.0.md), [pemilih warna dan widget](docs/release-0.20.0.md), [dashboard baru](docs/release-0.19.0.md), [panduan Site Settings](docs/release-0.18.0.md), [hasil optimasi Structure](docs/release-0.16.0.md), [uji kompatibilitas versi sebelumnya](docs/release-0.15.0.md) serta [perbandingan fitur editor](docs/release-0.14.0.md). Paket instalasi memuat plugin dan source Rust. Paket pengembangan `dist/oxilay-source.zip` juga memuat konfigurasi lint, skrip rilis, tes, dan contoh addon.

## Mulai menggunakan

1. Unduh **oxilay-0.21.0.zip** dari aset GitHub Release atau bangun `dist/oxilay.zip` dari sumber. Unggah ZIP plugin melalui **Plugins → Add Plugin → Upload Plugin**. Aktifkan **Oxilay** pada WordPress 6.2+ dengan PHP 7.4+.
2. Pilih **Pages → Edit with Oxilay**, atau buat halaman di **Oxilay → Dashboard → Pages → Create draft**.
3. Klik **+** untuk membuka panel **Elements**. Gunakan pencarian atau **Show all elements** untuk melihat widget lainnya. Tarik **Container** ke kanvas untuk membuat layout Flexbox. Arahkan widget ke bagian tengah container hingga area drop disorot, lalu lepaskan. Anda juga dapat mengeklik **+** di dalam container kosong dan memilih widget di panel. Untuk menambahkan elemen sejajar, lepaskan di garis tepi container. Di **Structure**, klik panah di kiri elemen yang memiliki anak untuk melipat atau membuka cabangnya. Saat tombol panah mendapat fokus, tekan ← untuk melipat atau → untuk membuka. Status lipatan dipertahankan selama sesi editor. Memindahkan elemen ke dalam cabang tertutup akan membuka cabang tujuan. Seret baris ke garis atas atau bawah elemen lain untuk mengubah urutan. Lepaskan di tengah baris container untuk memasukkan elemen ke dalamnya, atau di **Drop here at page level** untuk memindahkannya ke akhir halaman. Gunakan Undo dan Redo untuk membatalkan atau mengulangi perpindahan. Tombol **Move in** memasukkan elemen ke container sebelumnya. **Move out** memindahkannya sesudah induknya.
   Pada dokumen dengan lebih dari 250 elemen, Structure memuat baris sesuai posisi gulir. Saat fokus di baris, gunakan ↑ dan ↓ untuk berpindah fokus, Home dan End untuk mencapai ujung daftar, serta Page Up dan Page Down untuk melompat per layar. Tekan Enter untuk memilih elemen.
4. Atur isi di **Content**, tata letak container di **Layout**, tampilan bagian widget di **Style**, dan posisi serta jarak di **Advanced**. Pengaturan tablet berlaku hingga 1024 px dan ponsel hingga 767 px. Tombol reset mengembalikan pewarisan dari perangkat yang lebih besar.
5. Klik ikon mata **Live Preview** untuk melihat perubahan di tab terpisah. Klik judul halaman untuk membuka **Page Settings** atau memilih **Save draft**. Pada halaman yang sudah terbit, pengunjung melihat versi sebelumnya hingga Anda memilih **Save changes**. **Publish** menerbitkan halaman draf.
6. Klik logo **Oxilay** di kiri atas untuk membuka **Site Settings**, **User Preferences**, **History**, **Canvas Preview**, dan navigasi ke Theme Builder atau WordPress. Menu mengikuti jenis dokumen dan izin akun. Tutup menu dengan Escape atau klik di luar menu.

## Menyimpan dan memulihkan dokumen

Jika mesin WASM berhenti ketika mengedit, Oxilay beralih ke JavaScript. Simpan draf sebelum menutup editor. Cadangan lokal hanya dapat memulihkan perubahan yang sudah selesai ditulis di browser.

Untuk integrasi REST, baca dokumen melalui GET sebelum menulis dan sertakan nilai `revision` dari respons terakhir saat menyimpan. Tanpa revisi, server mengembalikan HTTP 428. Jika ada revisi yang lebih baru, HTTP 409 meminta Anda memuat ulang dan meninjau perubahan. Jangan menimpa revisi baru secara otomatis. Ketentuan ini juga berlaku pada alias endpoint lama.

- **Ctrl/Cmd+S** menyimpan draf Oxilay, termasuk pada halaman terbit. Klik **Publish** atau **Save changes** untuk menerapkan dokumen ke situs publik. Penerapan pengaturan global tetap memerlukan **Save site settings**. Di panel Site Settings, Ctrl/Cmd+S hanya membuat salinan lokal.
- Editor mencadangkan perubahan yang sudah masuk ke dokumen di IndexedDB setelah sekitar 700 ms. Selesaikan input dengan Tab atau klik di luar kolom. Salinan dipisahkan menurut situs, pengguna, dokumen dan tab. Browser membersihkan salinan lama saat editor memeriksa pemulihan setelah tujuh hari. Salinan dapat hilang bila penyimpanan diblokir, dibersihkan atau kehabisan ruang.
- Selama ada perubahan, editor mencoba menyimpan draf WordPress setiap 30 detik. Bila jaringan terputus, biarkan tab tetap terbuka. Setelah tersambung, editor mencoba menyimpan draf lagi. Kegagalan sementara dicoba ulang hingga tiga kali dengan jeda bertambah. Publikasi yang gagal harus diperiksa secara manual.
- Di **History → Versions**, pilih **Recover copy** untuk pekerjaan dari browser ini atau **Restore version** untuk versi WordPress. Periksa kanvas sebelum menyimpan. Autosave dokumen yang dipulihkan dijeda hingga penyimpanan manual. **History → Actions** menyimpan hingga 200 tindakan dokumen dalam sesi sekarang. **Page actions → Discard local edits** kembali ke penyimpanan WordPress terakhir.
- Jika editor lain sudah menyimpan perubahan, gunakan **Keep copy and reload**, tinjau versi terbaru, lalu buka **Versions**. Pulihkan hanya jika memang ingin mengganti isi editor. Versi dari dua tab tidak digabung otomatis. Bila sesi habis, masuk dengan akun yang sama di tab baru lalu coba simpan kembali.
- Oxilay menyimpan hingga 20 versi dokumen dan pengaturan halaman atau kondisi template dalam opsi WordPress tanpa autoload. Riwayat dipangkas setelah 4 MiB dengan dua versi terkini dipertahankan. Autosave berurutan dari satu akun memakai satu slot. Riwayat dihapus saat dokumen dihapus permanen. Riwayat tidak menyertakan perubahan Site Settings, berkas media, atau isi editor blok WordPress.

## Warna transparan dan salin gaya

Klik kotak warna di panel Style atau Site Settings, baik di editor maupun dashboard. Geser penanda pada bidang warna atau gunakan tombol panah untuk mengubah saturasi dan kecerahan. Pilih HEX, RGB, atau HSL dan atur **Alpha** dengan penggeser atau angka 0–100%. Klik sampel warna awal untuk membatalkan perubahan warna selama pemilih terbuka. **Transparent** mempertahankan warna dasar dengan opasitas nol. **Opaque** mengembalikan opasitas penuh. **Reset** pada kontrol opsional menghapus nilai agar warna diwarisi kembali. Kotak bercorak menunjukkan transparansi. Nilai tanpa warna khusus ditandai sebagai Default.

Kode pendek seperti `#2468` dan kode panjang seperti `#22446680` memuat kanal alpha. Pada pemilih warna, memasukkan HEX tanpa alpha mempertahankan opasitas saat ini. Saat warna widget terhubung ke global, perubahan manual menghasilkan warna lokal. Untuk mengubah seluruh pemakai token, edit warnanya di **Site Settings → Global Colors** lalu klik **Save site settings**. Kedua ujung gradien memiliki opasitas tersendiri.

Gunakan **Ctrl/Cmd+C** pada elemen sumber, pilih elemen sejenis pada dokumen yang sama, lalu tekan **Ctrl/Cmd+Shift+V** atau pilih **Paste style** di menu klik kanan. Gaya responsif dan state disalin tanpa mengubah isi. Undo mengembalikan gaya sebelumnya.

## Navigasi editor

Gunakan **Ctrl/Cmd+K** untuk menemukan elemen di dokumen aktif, membuka panel, dan melihat pintasan. **F2** atau klik kanan lalu **Rename** mengubah nama di Structure tanpa mengubah teks situs. **Expand all** dan **Collapse all** mengatur semua cabang. Di desktop, seret batas sidebar atau gunakan tombol panah saat batasnya mendapat fokus. Klik dua kali untuk mengatur ulang lebar. Browser mengingat lebar untuk akun dan situs ini.

## Pratinjau dan Page Settings

Editor membuka permalink dengan template, stylesheet, header, judul, dan footer dari WordPress. Toolbar admin WordPress disembunyikan dalam pratinjau.

- **Live Preview** membuka satu tab per sesi editor. Klik ikon mata lagi untuk kembali ke tab tersebut. Jika tab ditutup, klik berikutnya membuka tab baru. Izinkan pop-up untuk situs ini jika browser memblokirnya.
- Tab mengikuti perubahan yang sudah diterapkan di editor, termasuk perubahan yang belum disimpan. Selesaikan pengisian kolom dengan Tab atau klik di luar kolom. Widget, undo/redo, pengaturan halaman, dan desain situs diperbarui tanpa memuat ulang tab. Biarkan editor dan halaman pratinjau tetap terbuka di origin yang sama. Jika Anda berpindah ke halaman lain di tab itu, sinkronisasi berhenti untuk melindungi draf. Tutup tab tersebut dan klik ikon mata untuk membuka ulang.
- **Oxilay → Canvas Preview** menyembunyikan panel dan penanda edit di dalam editor. Pilih **Back to editor** untuk kembali.

Buka **Page Settings → General** untuk mengatur judul, excerpt, gambar unggulan, visibilitas judul, dan layout. **Theme default** mengikuti template halaman yang aktif. **Oxilay Full Width** memakai area konten penuh dengan header/footer. **Oxilay Canvas** menampilkan konten tanpa header/footer. Di tab **Style**, atur warna dan gambar latar serta tipografi. Di **Advanced**, atur lebar konten dan jarak per sisi untuk desktop, tablet, atau ponsel. Undo/redo mencakup perubahan Page Settings. Pada halaman yang telah terbit, **Save draft** menyimpan pengaturan secara privat hingga **Save changes**.

## User Preferences

Klik logo **Oxilay → User Preferences**. **Light** dan **Dark** langsung mengubah tampilan editor. **Auto** mengikuti pengaturan perangkat, termasuk ketika perangkat berganti tema selama sesi editor. Pilihan awal adalah Light. WordPress menyimpan pilihan per akun secara otomatis, terpisah dari halaman dan pengaturan situs. Kanvas tetap menggunakan tema dan gaya halaman publik.

## Kontrol editor dan pengaturan situs

Klik dua kali teks Heading untuk menyunting langsung di kanvas. Enter menyimpan perubahan teks di editor dan Escape membatalkannya. Toolbar pada elemen terpilih menyediakan akses ke induk, tambah, edit, duplikat, dan hapus. Klik kanan pada elemen di kanvas atau **Structure** untuk menyalin, menempel, atau mengatur ulang gaya. **Paste style** berlaku untuk jenis widget yang sama. **History** menampilkan riwayat perubahan dokumen selama sesi editor.

Gunakan **Style → Element part** untuk memilih bagian widget, lalu pilih **Normal**, **Hover**, atau **Active**. Grup **Background** mendukung gambar dari Media Library dan gradien linear atau radial. **Border** mengatur jenis, warna, lebar per sisi dan radius per sudut. Tombol rantai menyamakan nilai. Gunakan pensil di **Style → Box shadow** untuk mengatur bayangan luar atau inset, di **Style → Text shadow** untuk mengatur bayangan teks, dan di **Advanced → Motion effects → Transform** untuk mengatur transformasi. Di **Advanced → Spacing**, tombol rantai menyamakan nilai keempat sisi. Di **Responsive**, visibilitas tiap perangkat diatur secara terpisah.

## Grid panduan halaman

Buka **Page Settings → Grid**, pilih desktop, tablet, atau ponsel, lalu aktifkan **Show layout grid**. Tentukan jumlah kolom, jarak antarkolom, margin samping, batas lebar, warna, dan opasitas. Lebar 0 mengikuti lebar kanvas setelah dikurangi margin. Nilai lain membatasi lebar grid dan menempatkannya di tengah.

WordPress menyimpan panduan secara otomatis untuk akun, halaman, dan perangkat yang dipilih. Panduan tidak mengubah tata letak, tidak menghalangi drag-and-drop, dan tidak ikut dalam Canvas Preview, Live Preview, atau halaman publik. Untuk mengatur tata letak elemen di halaman, gunakan **Layout → Container layout → Grid**.

## Group Control

Klik pensil di kanan nama grup untuk membuka panel pengaturan. Klik globe untuk memilih nilai global tanpa menutup grup. Escape menutup panel teratas. Tombol reset grup menghapus pengaturan pada perangkat, bagian elemen, dan state yang sedang aktif.

Semua kontrol ukuran tunggal menggunakan kolom angka. Pilih satuan di sebelah angka. Pilihan `auto` atau `none` tersedia untuk properti yang mendukungnya. Pilih kembali satuan numerik untuk mengisi angka. **Margin**, **Padding**, **Border width** dan **Border radius** memiliki pilihan satuan di atas empat kolom. Pilih **Mix** untuk mengatur satuan setiap sisi secara terpisah. Memilih kembali satuan bersama mengubah satuan semua sisi. Nilai lama seperti `1.25rem` masih dapat ditempel. Untuk **Line height**, pilih tanda garis untuk rasio tanpa satuan. Durasi transisi dapat menggunakan ms atau s.

Lihat [daftar 11 Group Control inti dan 3 grup tambahan](docs/addons.md#daftar-group-control) untuk lokasi setiap kontrol dan integrasi addon.

- **Layout → Container layout** memilih Flexbox atau Grid. Di **Grid Container**, pilih Equal untuk 1–24 kolom atau baris, atau Custom untuk daftar ukuran seperti `1fr 2fr` dan `120px auto`. Grid outline menandai batas item di editor. Di Gallery, pengaturan Layout menggantikan nilai Columns dan Gap dari Content per perangkat. Reset untuk memakai kembali nilai awal.
- **Advanced → Flex Item** mengatur posisi dan ukuran anak container. Grow, shrink, dan basis mengikuti aturan Flexbox.
- **Content → Image Size** memilih ukuran WordPress atau Custom pada Image, Image Box, Testimonial, Gallery, Image Carousel, Site Logo dan Featured Image. Di Video, gunakan **Poster Image Size** untuk poster video lokal. Custom membatasi dimensi gambar mengikuti rasio asli WordPress. Kosongkan satu dimensi untuk memakai dimensi lainnya sebagai batas.
- **Style → Text Stroke** mengatur ketebalan dan warna garis teks. Pilih bagian teks melalui **Element part** bila perlu. **Style → CSS Filters** membuka panel blur, kecerahan, kontras, saturasi, dan hue.

Di **Site Settings**, pengguna dengan izin `edit_theme_options` dapat mengatur empat warna dan keluarga font bawaan, lebar konten, jarak container, tipografi, serta tampilan tombol, gambar dan kolom formulir.

- Di **Global Colors**, buat pasangan warna terang dan gelap untuk setiap warna bawaan atau kustom. Lihat [cara memakai dua palet warna](#warna-global-terang-dan-gelap).
- Di **Global Fonts**, klik **Add font**, lalu isi nama tampilan dan nama keluarga font. Klik globe di samping **Font family** untuk memilih font global. Gunakan font yang dimuat oleh tema atau sudah tersedia di perangkat. Editor tidak mengunggah atau mengunduh berkas font.
- Di **Design System → Global Typography**, gunakan **Add typography** untuk membuat gaya teks bernama. Atur font, ketebalan, ukuran, spasi, dan tinggi baris. Pilih perangkat di panel gaya untuk mengatur nilai tablet dan ponsel.
- Buka **Theme Style → Typography** untuk mengatur teks, tautan dan gaya H1 hingga H6. Centang **Apply to all H2 headings** pada H2, misalnya, untuk menjadikannya gaya dasar semua H2 di dokumen Oxilay. Opsi ini awalnya nonaktif agar tampilan situs lama terjaga.
- Pada widget, klik globe di kanan **Style → Typography** dan pilih Primary, Secondary, Text, Accent, H1 hingga H6, atau gaya kustom. Memilih H1 di sini hanya mengubah tampilan. Tag HTML tetap mengikuti **Content**.
- Buat preset grup lain lewat **Design System → Global Styles → Style group → Add style**, lalu pilih melalui globe pada grup yang sama di widget. Tautan berlaku untuk satu bagian dan keadaan widget di semua perangkat. **Unlink and keep style** atau penyuntingan lokal menyalin nilai gaya ke widget dan melepas tautan grup. Menghapus preset mengembalikan nilai saat ditautkan.
- Di **Global Sizes**, klik **Add size**, beri nama, isi angka seperti `1.5` lalu pilih `rem`. Gunakan menu dengan ikon globe pada pengaturan panjang, termasuk ukuran teks dan jarak. Memilih ukuran untuk margin atau padding menerapkannya pada empat sisi sekaligus.

Tombol globe di ujung kanan kontrol membuka daftar yang dapat dicari. Warna oranye pada tombol menandakan nilai yang tertaut. **Unlink and keep value** memutus tautan dan menyimpan nilai saat ini secara lokal. Tekan Escape untuk menutup panel tanpa memilih. Mengganti nama tidak memutus tautan. Menghapus nilai global kustom mengembalikan setiap tautan ke nilai saat pertama kali ditautkan. Reset grup lokal hanya berlaku pada perangkat aktif. Reset grup tertaut melepas tautan untuk semua perangkat pada bagian dan keadaan widget yang dipilih. Gunakan Undo untuk memulihkan grup.

## Warna dan jarak halaman

Buka **Site Settings → Theme Style → Body**. **Body text color** mengatur warna dasar teks dan **Body background color** mengatur latar seluruh halaman yang memuat Oxilay. Warna teks lama tetap tertaut. **Canvas background** di **Settings → Background** hanya mewarnai area konten dan bisa menutupi sebagian latar halaman.

Gunakan **Site Settings → Settings → Page Spacing** untuk mengatur margin dan padding di empat sisi halaman. Pilih desktop, tablet atau ponsel, lalu gunakan tombol rantai untuk menyamakan sisi. Nilai kosong mewarisi pengaturan layar yang lebih besar. Tombol globe menghubungkan jarak ke **Global Sizes**.

Pengaturan khusus halaman tetap berlaku. Gunakan **Review page colors** untuk membuka **Page Settings → Style**, atau **Review page spacing** untuk membuka **Page Settings → Advanced → Spacing**. Reset nilai khusus agar halaman kembali mengikuti nilai global. Simpan perubahan halaman dan pengaturan situs secara terpisah. Kotak berpola dengan garis miring berarti warna belum ditentukan. Pola tanpa garis menunjukkan transparansi.

## Warna global terang dan gelap

1. Buka logo **Oxilay → Site Settings → Design System → Global Colors**. Pilih **Site color mode**. **Light** mempertahankan desain lama, **Dark** memakai palet gelap, dan **System** mengikuti pengaturan perangkat pengunjung, termasuk saat pengaturan itu berubah.
2. Isi kedua kolom warna dengan pemilih warna atau kode heksadesimal. Kolom **Dark** yang kosong mengikuti **Light**. Kosongkan nilai atau klik reset di kolom Dark untuk memulihkan hubungan tersebut. Klik **Add color** untuk membuat pasangan kustom, misalnya Surface dengan Light `#e5f3f8` dan Dark `#111f31`.
3. Tautkan warna melalui tombol globe di pengaturan widget, halaman atau gaya situs. Untuk menerapkan palet ke seluruh halaman, gunakan **Theme Style → Body**. Pilih Surface untuk **Body background color** dan Text untuk **Body text color**. Periksa kontras di kedua mode. Nilai lokal dan warna dari tema WordPress tetap mengikuti aturan masing-masing.
4. Klik **Preview colors** di samping pilihan perangkat atau gunakan **Preview only** untuk membandingkan kanvas dan tab **Live Preview**. **Site default** menghapus pilihan pratinjau. Pengaturan **User Preferences** hanya mengatur antarmuka editor.
5. Klik **Save site settings** untuk menerapkan palet ke semua dokumen Oxilay. Simpan perubahan widget dan pengaturan halaman melalui **Save changes** atau **Publish**.
6. Tambahkan **Elements → Basic → Light/Dark Button** ke halaman atau header untuk mengganti mode dalam satu klik. Atur label dan visibilitasnya di **Content**. Pengunjung juga dapat menggunakan widget **Color Mode Switch** dengan pilihan Light, Dark, dan Site default untuk kembali ke aturan situs. Browser menyimpan pilihan per situs di penyimpanan lokal dan menyelaraskannya antartab. Bila penyimpanan diblokir, pilihan hanya berlaku di halaman yang terbuka.

## Pustaka ikon

Klik **Choose icon** atau ikon terpilih pada Button, Icon, Icon List, Icon Box atau Social Icons. Cari nama ikon atau pilih kategori Solid, Regular, dan Brands. Aset Font Awesome Free 6.7.2 dibaca dari plugin sendiri. Dokumen lama tetap dapat menampilkan karakter ikon yang sudah disimpan. Lihat [lisensi Font Awesome](assets/fontawesome/LICENSE.txt) untuk atribusi dan persyaratan distribusi.

**Save site settings** langsung mengubah halaman dan template Oxilay yang menggunakan pengaturan itu. **Discard** membatalkan perubahan global yang belum disimpan. Menyimpan halaman dan menyimpan pengaturan situs adalah dua tindakan terpisah. Perubahan global tidak masuk ke riwayat undo halaman.

## Theme Builder

Buka **Oxilay → Theme Builder** untuk membuat Header, Footer, Single Post, atau 404 Page. Gunakan widget dinamis untuk menampilkan logo, nama situs, navigasi, pencarian, judul artikel, gambar unggulan, isi, serta metadata artikel. Pada template Single Post, pilih artikel contoh di panel **Preview article**.

Klik judul template di toolbar untuk mengatur **Conditions** sebelum publikasi. Exclude diproses lebih dulu. Entri tertentu mendapat prioritas di atas kategori, lalu kondisi keseluruhan. Publikasi dengan kondisi yang saling tumpang tindih pada prioritas sama menampilkan pesan konflik. Untuk menonaktifkan template, gunakan **Switch to draft** di daftar Theme Builder. Template 404 mempertahankan status HTTP 404. Integrasi telah diuji dengan Hello Elementor dan Twenty Twenty-Five.

## Data dan kompatibilitas

Plugin utama berada di `oxilay/oxilay.php`. Dokumen baru memakai meta `_oxilay_document` dan template baru memakai post type `oxilay_template`. Oxilay membaca dan memperbarui data yang sudah ada di kunci aslinya, termasuk dokumen RustPress versi 1 dan template Dacsora Builder. Konversi format dokumen versi 1 ke versi 2 terjadi saat disimpan.

API utama memakai `/oxilay/v1/document/{id}` dan `/oxilay/v1/render/{id}`. Endpoint dokumen RustPress dan endpoint Dacsora Builder tetap dilayani untuk integrasi lama.

Akses dokumen mengikuti izin edit WordPress. Pengelolaan template juga memerlukan izin mengedit tema. Editor memeriksa versi dokumen saat menyimpan dan menampilkan konflik bila editor lain lebih dahulu mengubahnya. Jika WASM gagal dimuat, editor menggunakan mesin JavaScript.

## Membangun dan menguji mesin edit

ZIP instalasi menyertakan `assets/wasm/oxilay_core.wasm`. Jika mengambil kode lewat Git atau arsip otomatis **Source code** dari GitHub, kompilasi modul terlebih dahulu. Untuk menguji mesin editor secara terpisah, jalankan perintah berikut.

```sh
rustup target add wasm32-unknown-unknown
bash build-wasm.sh
cargo test --locked --manifest-path rust/Cargo.toml
node --test tests/*.test.cjs
```

## Membuat rilis

Gunakan Rust dan target WASM di atas, Python 3.9+, Node.js 22 dan PHP CLI. Jalankan perintah berikut dari direktori proyek untuk membangun ulang WASM dan menguji paket. Nomor versi harus sama di header plugin, konstanta `OXILAY_VERSION`, `readme.txt` dan `package.json`. Crate Rust memiliki versi tersendiri.

```sh
export SOURCE_DATE_EPOCH="$(git log -1 --format=%ct)"
python3 build-release.py --tag v0.21.0
(cd dist && sha256sum --check oxilay-0.21.0.zip.sha256)
```

Untuk versi baru, sesuaikan nomor versi dan tambahkan catatan di `docs/release-X.Y.Z.md`. Setelah perubahan masuk ke cabang utama, buat tag pada commit yang akan dirilis dan kirim tag ke GitHub.

```sh
git tag -a v0.21.0 -m "Oxilay 0.21.0"
git push origin v0.21.0
```

[GitHub Actions](.github/workflows/release.yml) mengompilasi sumber Rust dari tag dengan dependensi terkunci, menjalankan tes Rust dan Node serta memeriksa sintaks PHP. Setelah semua pemeriksaan lulus, alur ini menerbitkan ZIP instalasi dan SHA-256. Versi 0.x diberi label pra-rilis. Gunakan **Re-run jobs** untuk mengulangi proses yang gagal sebelum publikasi. Rilis yang sudah ada tidak ditimpa.

## Pengujian integrasi

Untuk uji regresi visual, gunakan halaman uji yang sudah terbit, memiliki widget, dan tidak memiliki draf tertunda. Dengan Playwright terpasang, jalankan `node tests/preview-parity.cjs` dengan `OXILAY_EDITOR_URL` berisi URL editor halaman dan `OXILAY_STORAGE_STATE` berisi path sesi login penguji. Uji ini membandingkan geometri kanvas dengan halaman pengunjung pada tiga lebar layar.

Untuk uji kontrol di instalasi WordPress khusus pengujian, arahkan `OXILAY_WP_LOAD` ke `wp-load.php` dan jalankan `php tests/design.php`. Uji interaktif `OXILAY_DESIGN_TEST=1 node tests/design-editor.cjs` memakai variabel Playwright di atas dan harus menggunakan halaman kosong terbit dengan akun pengelola. Uji ini mengubah dan mengembalikan pengaturan global serta menerbitkan konten uji. Gunakan halaman kosong lain dengan `OXILAY_ENGINE=js` untuk menguji fallback.

Uji **Body**, tampilan warna kosong, jarak responsif dan sakelar pengunjung melalui `OXILAY_DESIGN_TEST=1 node tests/body-editor.cjs` pada halaman terbit kosong di instalasi uji. Pilih layout melalui `OXILAY_LAYOUT=canvas`, `full` atau `theme`. Pengujian menerbitkan konten contoh dan memulihkan pengaturan situs setelah selesai.

Jalankan `OXILAY_DESIGN_TEST=1 node tests/color-modes.cjs` pada halaman terbit kosong yang boleh diubah di situs uji. Pengujian menerbitkan halaman contoh, memeriksa palet global, pratinjau, mode perangkat, pilihan pengunjung dan sinkronisasi antartab, lalu memulihkan pengaturan situs. Gunakan `OXILAY_TEST_BROWSER=firefox` atau `webkit` untuk menguji browser Playwright lain.

Uji khusus `OXILAY_DESIGN_TEST=1 node tests/globals-editor.cjs` menggunakan halaman kosong lain pada instalasi uji tersebut. Uji ini menautkan nilai kustom, memeriksa reset grup, ikon dan hasil publik, kemudian memulihkan pengaturan situs.

Jalankan `OXILAY_DESIGN_TEST=1 node tests/live-preview.cjs` pada halaman terbit kosong dengan akun uji administrator. Uji ini membuka dua tab dan memeriksa menu, sinkronisasi tanpa navigasi ulang, penggunaan kembali tab, dan pemisahan draf dari halaman publik.

Untuk menguji tampilan editor, jalankan `OXILAY_DESIGN_TEST=1 node tests/preferences-editor.cjs` pada halaman uji kosong lain. Uji ini mengganti tema akun uji, menguji tampilan grup kontrol, menerbitkan tombol contoh, membandingkan hasil kanvas dan halaman pengunjung, lalu memulihkan tema akun.

Jalankan `php tests/group-controls.php` dengan `OXILAY_WP_LOAD` untuk menguji registrasi semua grup. Uji `OXILAY_DESIGN_TEST=1 node tests/groups-editor.cjs` menerbitkan contoh pada halaman kosong. Atur `OXILAY_MEDIA_ID` ke ID gambar persegi berukuran minimal 60 × 60 di Media Library situs uji untuk memeriksa ukuran gambar dan filter pada halaman publik.

Gunakan halaman uji kosong terpisah untuk `OXILAY_DESIGN_TEST=1 node tests/structure-editor.cjs` dan `OXILAY_DESIGN_TEST=1 node tests/presets-editor.cjs`. Keduanya menerbitkan konten uji. Uji preset mengubah lalu memulihkan pengaturan situs, jadi jalankan di instalasi terisolasi. Tambahkan `OXILAY_ENGINE=js` untuk menguji fallback.

Uji `OXILAY_DESIGN_TEST=1 node tests/popovers-grid.cjs` memerlukan halaman uji kosong. Uji ini menyimpan panduan per perangkat, memeriksa popover bertingkat dan satuan, lalu menerbitkan contoh dan membandingkan hasil dengan halaman publik.

### Pengujian pemulihan dan performa

Gunakan instalasi WordPress terisolasi. Dengan variabel uji di atas, jalankan `OXILAY_DESIGN_TEST=1 php tests/versions.php` untuk riwayat dan izin. Jalankan `OXILAY_DESIGN_TEST=1 node tests/recovery-editor.cjs` pada halaman terbit kosong terpisah per pengujian. Uji ini menerbitkan konten, mensimulasikan gangguan sesi dan server, menguji konflik dua tab serta pemulihan pengaturan lokal. Pilih `OXILAY_TEST_BROWSER=chromium`, `firefox`, atau `webkit`. Tambahkan `OXILAY_WAIT_AUTOSAVE=1` untuk menunggu interval autosave penuh.

`OXILAY_DESIGN_TEST=1 node tests/benchmark-editor.cjs` membandingkan 100, 500 dan 1.000 Heading di Chromium. Uji ini memasukkan data pada respons baca dan memblokir penulisan dokumen. Waktu diukur dari pintasan pindah hingga dua frame animasi berikutnya. Pengujian memeriksa urutan DOM dan menghitung median serta persentil ke-95 dari 20 sampel setelah pemanasan. Angka mencakup penjadwalan frame browser. Tambahkan `OXILAY_STRESS=1` untuk 5.000 elemen. Catat waktu membuka panel, jumlah baris dan elemen DOM yang terpasang, serta waktu perpindahan.

Jalankan `OXILAY_DESIGN_TEST=1 OXILAY_ENGINE=wasm node tests/large-structure.cjs` pada halaman uji terbit yang kosong. Ulangi pada halaman lain dengan `OXILAY_ENGINE=js`. Tes menerbitkan 554 elemen dan memeriksa kembali urutan, induk dan nama setelah halaman dimuat ulang.

## Mengembangkan addon

SDK Oxilay 0.5.0 menyediakan registrasi widget dan kontrol, section, repeater, kondisi, kontrol responsif, grup gaya, serta hook PHP dan JavaScript. Lihat [panduan developer](docs/addons.md) untuk kontrak dan contoh kode. Untuk mencoba SDK, aktifkan plugin contoh dari paket terpisah `dist/oxilay-callout.zip`, lalu pilih **Agency Callout** di panel Elements.
