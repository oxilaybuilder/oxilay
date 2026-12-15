# Membuat addon Oxilay

Sejak Oxilay 0.5.0, widget bawaan dan widget addon menggunakan registri yang sama. Buat addon sebagai plugin WordPress tersendiri. Beri awalan milik addon pada ID widget, tipe kontrol, dan handle aset. Pertahankan ID setelah rilis karena dokumen menyimpan ID tersebut.

Pola manager, registrasi kontrol, section, dan widget mengikuti alur developer Elementor. Gunakan namespace, hook, serta bentuk nilai Oxilay di bawah saat memindahkan kode addon. [Registrasi widget Elementor](https://developers.elementor.com/docs/managers/registering-widgets/) · [Registrasi kontrol Elementor](https://developers.elementor.com/docs/managers/registering-controls/) · [Kontrol widget](https://developers.elementor.com/docs/widgets/widget-controls/)

## Memindahkan addon versi 0.4

Gunakan `Oxilay\Builder` sebagai namespace PHP, `oxilay_register_element()` dan `oxilay_register_control()` sebagai fungsi publik, serta awalan `oxilay/` untuk hook PHP. Di JavaScript gunakan objek `Oxilay`, awalan hook `oxilay.` dan dependensi skrip `oxilay-sdk`. Pertahankan ID widget, tipe kontrol dan nama field agar dokumen yang sudah disimpan bisa dipakai lagi.

## Widget pertama

Kode berikut bisa menjadi isi utama plugin WordPress setelah header plugin. Saat pengguna memilih **Studio Note** di panel Elements, editor membuat kontrol Content dan Style dari definisi PHP. Preview dan halaman publik memakai callback render yang sama.

```php
add_action('oxilay/elements/register', static function () {
    oxilay_register_element('studio-note', array(
        'label' => 'Studio Note',
        'icon' => 'edit',
        'controls' => static function ($widget) {
            $widget->start_controls_section('note', array('label' => 'Note'));
            $widget->add_control('message', array(
                'type' => 'text', 'label' => 'Message', 'default' => 'Hello',
            ));
            $widget->end_controls_section();

            $widget->start_controls_section('appearance', array('label' => 'Appearance', 'tab' => 'Style'));
            $widget->add_responsive_control('ink', array(
                'type' => 'color', 'label' => 'Text color',
                'selectors' => array('{{WRAPPER}} .studio-note' => 'color: {{VALUE}}'),
            ));
            $widget->end_controls_section();
        },
        'render' => static function ($settings, $widget) {
            return '<p class="studio-note">' . esc_html($settings['message']) . '</p>';
        },
    ));
});
```

Untuk widget sederhana, ganti callback `controls` dengan array `fields` yang memetakan ID ke definisi kontrol. Oxilay memasukkannya ke section Content. Untuk menambah bagian yang dapat ditata dari panel standar, daftarkan `parts => array('caption')` dan beri atribut `data-part="caption"` pada markup.

## Kelas dan API publik

Semua kelas SDK berada dalam namespace `Oxilay\Builder`. Fungsi dengan awalan `oxilay_` berada dalam namespace global.

| API | Kontrak |
| --- | --- |
| `oxilay_register_element($id, $args)` atau `oxilay_register_element($widget)` | Mendaftarkan definisi fungsional atau objek `Widget_Base`. Versi fungsional menerima `label`, `icon` (nama Dashicon), `controls` atau `fields`, `parts`, `scripts`, `styles`, dan callback `render($settings, $widget)` yang mengembalikan HTML. |
| `oxilay_register_control($id, $args)` atau `oxilay_register_control($control)` | Mendaftarkan tipe kontrol. Versi fungsional menerima `default`, `sanitize($value, $field)` dan callback opsional `enqueue()` untuk skrip UI editor. |
| `oxilay_elements_manager()` dan `oxilay_controls_manager()` | Kedua manager memiliki `register($object)`, `get($id)` dan `all()`. Hasil registrasi adalah `true` atau `WP_Error`, termasuk untuk ID duplikat. |
| `Widget_Base` | Implementasikan `get_name()`, `get_title()`, `register_controls()` dan `render()`. Pada metode render, keluarkan HTML dengan `echo`, baca nilai melalui `get_settings_for_display($key)`, identitas instance melalui `get_id()` dan konteks post melalui `get_context_id()`. |
| `Control_Base` | Implementasikan `get_type()` dan `sanitize_value($value, array $field)`. Override `get_default_value()` dan `enqueue()` sesuai kebutuhan. |
| `Controls_Manager` | Menyediakan konstanta tipe seperti `TEXT`, `MEDIA`, `WYSIWYG`, `SELECT`, `SLIDER`, serta `TAB_CONTENT`, `TAB_LAYOUT`, `TAB_STYLE`, `TAB_ADVANCED`. Layout dipakai container. |
| `Repeater` | Panggil `add_control($id, $args)` per subfield, lalu berikan `$repeater->get_controls()` sebagai `fields` pada kontrol bertipe `items`. |

Muat file yang mewarisi kelas SDK di callback registrasi. Dengan begitu addon dapat diaktifkan sebelum builder. Escape nilai saat menghasilkan HTML sesuai konteks dengan fungsi WordPress seperti `esc_html()`, `esc_attr()`, dan `esc_url()`.

## Kontrol yang tersedia

| Tipe di skema | Nilai dalam dokumen |
| --- | --- |
| `text`, `textarea`, `url`, `icon` | String. Icon menyimpan karakter atau simbol yang dipilih. |
| `rich` | String HTML dengan format terbatas. |
| `number`, `switcher` | Angka atau boolean, sesuai tipe. |
| `select`, `choose`, `multiselect` | Definisikan `options` sebagai pasangan nilai dan label. Select dan Choose menyimpan satu string, Multiselect menyimpan daftar string. |
| `image`, `gallery`, `menu` | ID attachment, daftar ID attachment, atau ID menu. Media memakai WordPress Media Library. |
| `css-value` | String CSS untuk properti pada argumen `property`, misalnya `font-size`. Kontrol yang sama dipakai panel Layout, Style dan Advanced. |
| `color` | Warna heksadesimal, `transparent`, `inherit`, atau string kosong. |
| `slider` | Objek berisi `size` dan `unit`. Opsi mencakup `min`, `max`, `step` dan `size_units`. |
| `dimensions` | Objek berisi `top`, `right`, `bottom`, `left` dan `unit`. |
| `items` | Daftar objek dengan skema subfield. Editor mendukung tambah, hapus dan urutkan. |

Gunakan `add_control()` antara `start_controls_section()` dan `end_controls_section()`. Satu ID field harus unik di seluruh widget. Gunakan `condition => array('show_caption' => true)` untuk menampilkan kontrol saat switcher aktif. Tambahan `!` pada akhir kunci membalik kondisi. Beberapa kunci menggunakan logika AND. Daftar nilai pada satu kunci menggunakan logika OR. Nilai tersembunyi tetap tersimpan. Untuk markup kondisional, periksa nilainya dalam metode render.

Dengan `add_responsive_control()`, field utama menyimpan nilai desktop. Sufiks `_tablet` dan `_mobile` menyimpan override. String kosong pada override mewarisi perangkat yang lebih besar. Di editor, gunakan pemilih perangkat pada toolbar dan tombol **Reset to inherited**. CSS tablet berlaku sampai 1024 px dan ponsel sampai 767 px.

Pada `selectors`, gunakan `{{WRAPPER}}` untuk membatasi CSS pada instance widget. Gunakan `{{VALUE}}` untuk nilai sederhana, `{{SIZE}}{{UNIT}}` untuk slider, dan `{{TOP}}`, `{{RIGHT}}`, `{{BOTTOM}}`, `{{LEFT}}`, `{{UNIT}}` untuk dimensions. Properti dan nilai diperiksa dengan aturan CSS builder. Untuk sekumpulan kontrol standar, gunakan `add_group_control()` di dalam section. Oxilay menyediakan 11 grup yang merujuk pada [registri Elementor Core](https://github.com/elementor/elementor/tree/main/includes/controls/groups) dan tiga grup tambahan. Contoh berikut menampilkan dua properti dalam satu grup yang dibuka melalui ikon pensil.

```php
$this->add_group_control('typography', array(
    'name' => 'heading',
    'label' => 'Heading typography',
    'selector' => '{{WRAPPER}} h2',
    'include' => array('font-family', 'font-weight'),
    'responsive' => true,
));
```

Gunakan `include` atau `exclude` untuk memilih properti dan `condition` untuk menampilkan grup berdasarkan nilai kontrol lain. Filter `oxilay/controls/groups` menerima peta grup dan instance widget. Nilai CSS tetap mengikuti aturan validasi properti Oxilay.

Kontrol `Controls_Manager::ICONS` menyimpan ID seperti `fa:solid:star` atau `fa:brands:instagram`. Gunakan `oxilay_icon_html($settings['icon'])` untuk merender aset lokal atau karakter lama. Untuk ikon dekoratif, tambahkan `aria-hidden="true"` pada pembungkus. Beri nama aksesibel pada tautan atau tombol yang hanya berisi ikon.

## Daftar Group Control

| ID untuk `add_group_control()` | Fungsi | Penggunaan pada widget bawaan |
|---|---|---|
| `background` | Warna, gambar, gradien, posisi, ukuran dan opasitas | Style → Background |
| `border` | Jenis garis, ketebalan per sisi, warna, radius | Style → Border |
| `typography` | Font, ukuran, ketebalan, tinggi baris dan spasi | Style → Typography pada teks |
| `image-size` | Resolusi Media Library atau batas lebar dan tinggi | Content → Image Size atau Poster Image Size |
| `box-shadow` | Offset, blur, spread, warna dan posisi | Style → Box shadow |
| `css-filter` | Blur, brightness, contrast, saturation, hue | Style → CSS Filters |
| `text-shadow` | Offset, blur dan warna bayangan | Style → Text shadow |
| `flex-container` | Arah, wrap, alignment dan jarak | Layout pada Container Flexbox |
| `grid-container` | Baris, kolom, auto flow, alignment dan jarak | Layout pada Container Grid dan Gallery |
| `flex-item` | Align self, order, grow, shrink dan basis | Advanced → Flex Item pada anak container |
| `text-stroke` | Ketebalan dan warna garis teks | Style → Text Stroke |
| `size` | Lebar dan tinggi termasuk batas ukuran | Advanced → Size |
| `spacing` | Margin dan padding | Advanced → Spacing |
| `transform` | Transformasi dan durasi transisi | Advanced → Motion effects |

Editor menampilkan setiap grup sebagai tombol pensil yang membuka popover. Kontrol pilihan nilai global tetap bisa dibuka dari dalam grup. Bagian utama dalam `start_controls_section()` tetap tersedia untuk menyusun panel. Nilai ukuran disimpan dalam format asli kontrol. Kontrol CSS menyimpan satu nilai seperti `2rem`, sedangkan slider SDK menyimpan pasangan `size` dan `unit`.

Widget addon memperoleh pemilih preset pada grup gaya standar Oxilay. Daftar properti yang dapat ditautkan tersedia melalui `oxilay_preset_groups()`. Saat merender gaya sendiri, gunakan `oxilay_resolve_presets($style)` pada gaya dokumen yang sudah divalidasi untuk mendapatkan nilai CSS per perangkat, bagian, dan keadaan. Kontrol konten dan grup dengan selector kustom dari `add_group_control()` tetap menyimpan nilai di properti widget.

Grup CSS menerima `selector` dan membuat override perangkat secara otomatis. Nilai `responsive => false` menonaktifkan override untuk grup tersebut. Gunakan `oxilay_group_controls()` untuk mendapatkan daftar properti yang tersedia. Pilih salah satu grup layout untuk satu target agar deklarasi `display` tidak saling menimpa.

```php
$this->start_controls_section('media');
$this->add_control('photo', array('type'=>'image'));
$this->add_group_control('image-size', array(
    'name'=>'portrait',
    'default'=>'medium',
    'include'=>array('thumbnail','medium','large','full','custom'),
));
$this->end_controls_section();

$this->start_controls_section('effects', array('tab'=>'Style'));
$this->add_group_control('css-filter', array(
    'name'=>'portrait_fx',
    'selector'=>'{{WRAPPER}} img',
));
$this->end_controls_section();
```

Image Size disimpan sebagai pengaturan konten. Nama `portrait` menghasilkan `portrait_resolution`, `portrait_width`, dan `portrait_height`. Di dalam metode `render()`, teruskan nama grup ke helper untuk mendapatkan nama resolusi WordPress atau pasangan dimensi piksel.

```php
$props = $this->get_settings_for_display();
echo oxilay_image($props['photo'], oxilay_image_size($props, 'portrait'));
```

## Kontrol kustom yang bisa dipakai ulang

Daftarkan sanitizer melalui PHP dan view melalui JavaScript. Setiap widget dapat memakai kontrol tersebut dengan `'type' => 'studio-rating'`.

```php
add_action('oxilay/controls/register', static function () {
    oxilay_register_control('studio-rating', array(
        'default' => 3,
        'sanitize' => static function ($v) { return min(5, max(1, intval($v))); },
        'enqueue' => static function () {
            wp_enqueue_script('studio-rating-ui', plugins_url('rating.js', __FILE__),
                array('oxilay-sdk'), '1.0', true);
        },
    ));
});
```

```js
// rating.js
Oxilay.registerControl('studio-rating', ({value, onChange, attrs, ui}) => {
  const values = {1:'★', 2:'★★', 3:'★★★', 4:'★★★★', 5:'★★★★★'};
  return ui.select(values, value, v => onChange(Number(v)), attrs);
});
```

View menerima `{key, field, value, onChange, config, attrs, ui}` dan mengembalikan elemen DOM. Gunakan `onChange(nilai)` untuk memperbarui dokumen, riwayat undo, dan kanvas. Nilai harus dapat disimpan sebagai JSON. Tipe UI yang didaftarkan dua kali menghasilkan `TypeError`.

## Hook PHP

| Hook | Jenis dan argumen |
| --- | --- |
| `oxilay/controls/register`, `oxilay/elements/register` | Action dengan manager terkait. Kontrol didaftarkan lebih dahulu. |
| `oxilay/register_assets`, `oxilay/init` | Action untuk mendaftarkan handle dan menerima notifikasi setelah registrasi. |
| `oxilay/element/section_end` | Action `($widget, $section_id)` sebelum section ditutup. Panggil `add_control()` untuk menyisipkan field pada widget tertentu. |
| `oxilay/element/register_controls` | Action `($widget)` sesudah deklarasi kontrol widget. Tambahkan section baru di sini. |
| `oxilay/editor/enqueue`, `oxilay/frontend/enqueue` | Action untuk aset editor (menerima ID dokumen) dan halaman builder. Untuk aset widget, daftarkan handle sekali lalu kembalikan melalui `get_script_depends()` atau `get_style_depends()`. |
| `oxilay/widget/before_render`, `oxilay/widget/after_render` | Action `($widget)` di dalam wrapper widget. |
| `oxilay/widget/html` | Filter `($html, $widget)`. Kembalikan HTML isi widget. |
| `oxilay/document/before_validate` | Filter `($document, $post_id)` sebelum validasi saat menyimpan melalui REST. |
| `oxilay/document/saved` | Action `($post_id, $document, $intent)` setelah penyimpanan berhasil. |

## Event dan filter JavaScript

Gunakan `Oxilay.hooks`, yang menyediakan `wp.hooks` asli WordPress. Tambahkan namespace milik addon sebagai argumen kedua `addAction()` dan `addFilter()`. Skrip editor berjalan di jendela admin. Skrip widget berjalan di iframe pratinjau dan di halaman pengunjung.

| Nama | Pemakaian |
| --- | --- |
| `oxilay.editorReady` | Action `(postId)` setelah panel editor memuat dokumen. |
| `oxilay.documentChanged` | Action `(command, postId)` setelah perintah edit, undo, atau redo diterapkan pada dokumen. |
| `oxilay.controlView` | Filter `(element, context)` untuk membungkus atau mengganti view sebuah kontrol. Kembalikan elemen DOM. |
| `oxilay.elementReady` dan `oxilay.elementReady.<widget-id>` | Action global `(element, type)` atau spesifik `(element)`. Gunakan untuk menginisialisasi perilaku instance pada muatan pertama maupun setelah render ulang kanvas. |
| `oxilay.elementRemoved` dan `oxilay.elementRemoved.<widget-id>` | Action dengan argumen serupa ketika instance terlepas dari DOM. Gunakan untuk melepas listener global dan timer. |

Saat addon widget dinonaktifkan, halaman publik melewati widget itu. Editor menampilkan penanda dan mempertahankan datanya saat halaman disimpan. Mengaktifkan kembali addon dengan ID yang sama memulihkan widget. Contoh lengkap **Oxilay Callout** tersedia sebagai plugin terpisah dalam distribusi. [Acuan lifecycle JavaScript Elementor](https://developers.elementor.com/docs/hooks/js/)


## Menjalankan uji integrasi

Pada instalasi WordPress uji dengan Oxilay aktif, jalankan `OXILAY_WP_LOAD=/path/ke/wp-load.php php tests/addon-sdk.php` untuk memeriksa registrasi, validasi, hook, repeater dan CSS. Untuk pengujian browser, aktifkan addon contoh dan sediakan satu halaman uji terbit yang kosong. Dengan Playwright tersedia, atur `OXILAY_EDITOR_URL` ke editor halaman itu dan `OXILAY_STORAGE_STATE` ke berkas sesi login, lalu jalankan `node tests/addon-editor.cjs`. Uji ini menambahkan dan menerbitkan widget. Gunakan halaman kosong lain dan `OXILAY_ENGINE=js` untuk mengulang melalui fallback JavaScript.

## Design controls in Oxilay 0.9

The widget inspector and PHP SDK share the property definitions returned by `oxilay_group_controls()`. Built-in widget styles store the active device, element part and interaction state. A shorthand such as `border-width: 2px 4px 2px 4px` preserves independent edges. Existing SDK slider controls keep their original size and unit format. `box-shadow` supports an optional inset position. Background images use Media Library IDs or a validated linear or radial gradient.

Use `OxilayDesign.field()` for global color, family and length pickers. The globe opens the searchable list and supports unlinking. The editor reads the per-user theme from `_oxilay_editor_theme` and resolves it to `data-theme="light"` or `data-theme="dark"` on `#oxilay-editor`. Addon panels can use `--surface`, `--field`, `--line`, `--text`, `--secondary` and `--ox-brand` from that element. Keep editor theme rules scoped to the editor.

The standard `color` control can reference a global color. PHP receives the CSS value, for example `var(--oxilay-primary)`. Global colors support `primary`, `secondary`, `text` and `accent`. Use `var(--oxilay-font-primary)` and the corresponding three other names for font families. Prefer the control's `selectors` mapping so values are checked against the CSS property grammar. A custom widget rendering color values outside CSS should handle references explicitly.

The editor loads `oxilay-design` for reusable UI controls. A custom control can return `OxilayDesign.field('color', value, onChange, 'Label color')` or `OxilayDesign.spacing('padding', values, onChange)` from its renderer. Spacing emits a map of changed longhand properties, for example `{'padding-left':'8px'}`. Merge these changes with existing values and validate each property in the PHP control. Register the editor script with a dependency on `oxilay-design` if calling the helpers at load time.
