# Menghubungkan Oxilay 0.26.2

Buka **WordPress → Oxilay → AI & MCP**. Pilih sesuai tempat Anda ingin mengetik prompt. Satu koneksi saja sudah cukup.

| Saya ingin bekerja di | Bagian | URL | Kunci |
| --- | --- | --- | --- |
| Codex, Antigravity, Claude, Cursor, atau VS Code | MCP access | Salin **MCP server URL** dari situs Anda | Kunci Oxilay berawalan `oxm_` |
| Dashboard atau editor WordPress | Ask Oxilay | Otomatis sesuai penyedia | API key dari penyedia pilihan Anda |

## Menghubungkan agen ke WordPress

1. Di **MCP access**, klik **Copy URL**. Contoh alamatnya `https://contoh.id/wp-json/oxilay/v1/mcp`. Selalu salin alamat dari situs Anda karena subfolder dan pengaturan permalink dapat mengubahnya.
2. Jika belum ada kunci, pilih **New drafts only** untuk membuat draf baru. Pilih masa berlaku dan klik **Create access key → Copy key**. Simpan di pengelola kata sandi. Kunci hanya ditampilkan sekali. Jika kunci sudah aktif, gunakan salinan Anda. Jika agen sudah tersambung, langsung ke langkah 4.
3. Buka pengaturan MCP di aplikasi. Pilih **Streamable HTTP**, isi nama bebas seperti `oxilay`, tempel URL dan kunci, lalu simpan. Jika kolomnya **Bearer token**, tempel kunci saja. Jika aplikasi meminta header, isi nama `Authorization` dan nilai `Bearer oxm_…` dengan satu spasi dan kunci lengkap. Pilih satu cara saja.
4. Minta agen **“Panggil oxilay_site. Sebutkan nama situs, tingkat akses, dan jumlah widget. Jangan simpan perubahan.”** Cek hasilnya dan lihat **Last tool** saat kembali ke AI & MCP. Status **MCP key active** hanya menjelaskan status kunci.

Kunci Oxilay memberikan akses ke situs sesuai izin yang dipilih. Aplikasi agen memakai akun AI sendiri. Jangan masukkan rahasia ke prompt, URL, repositori, atau berkas proyek bersama.

### Pilih aplikasi Anda

Di **Connection guide**, pilih aplikasi untuk memperoleh konfigurasi dengan URL situs yang sudah terisi. Jika menggunakan **Manual configuration**, gabungkan entri baru dengan konfigurasi pribadi yang ada. Ganti seluruh teks `<OXILAY_KEY>` secara lokal.

- **[Codex](https://developers.openai.com/codex/config-reference/)** — buka pengaturan MCP dan tambahkan server HTTP dengan URL serta header di atas. Jika tersedia, **Add to Codex** juga dapat memperbarui profil pribadi `~/.codex/config.toml`. Pilihan menyimpan kunci di berkas pribadi menggunakan teks biasa. Hindari menambahkan alamat yang sudah tersimpan.
- **[Antigravity](https://developers.google.com/knowledge/mcp)** — buka menu **… → MCP Servers → Manage MCP Servers → View raw config** pada panel Agent. Di WordPress, pilih **Antigravity → Copy configuration**. Gabungkan entri `oxilay` di bawah `mcpServers` pada konfigurasi pribadi. Isikan kunci, simpan dan segarkan daftar server. Contoh Oxilay memakai `serverUrl`.
- **[Claude Code](https://code.claude.com/docs/en/mcp)** — pilih **Claude Code** di panduan. Tambahkan entri `oxilay` ke `mcpServers` di `~/.claude.json` dengan `type` bernilai `http`. Simpan dan periksa melalui `/mcp`.
- **Claude Desktop untuk localhost** — pilih **Download for Claude Desktop**, buka berkas `.mcpb` lalu masukkan kunci Oxilay. URL sudah disertakan. Jika berkas tidak terbuka, gunakan **Settings → Extensions → Advanced settings → Install Extension**.
- **[Claude untuk situs publik](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)** — buka **Settings → Connectors → Add custom connector**. Isi URL HTTPS publik. Bila tersedia, pilih **API key → Send as → Authorization: Bearer**, lalu tempel kunci tanpa awalan Bearer. Konektor cloud tidak dapat menjangkau localhost.
- **Cursor** — pilih **Add to Cursor**, pilih profil pribadi `~/.cursor/mcp.json`, lalu ikuti dialog penyimpanan. Tautan alternatif **Open in Cursor** memerlukan variabel lingkungan `OXILAY_MCP_KEY` di Cursor.
- **VS Code** — klik **Open in VS Code**, konfirmasi pemasangan di profil pengguna, mulai server dan masukkan kunci saat diminta.

Pemasangan melalui pemilih berkas memerlukan browser yang mendukung akses berkas lokal, misalnya Chrome atau Edge desktop. Jika alat belum muncul, segarkan daftar alat atau buka percakapan baru sesuai aplikasi. Oxilay tidak memerlukan proses pendamping.

## Chat langsung di WordPress

1. Buka **Ask Oxilay** sebagai administrator yang memiliki akses editor. Pilih [OpenAI](https://platform.openai.com/api-keys), [Claude](https://platform.claude.com/settings/keys) atau [Gemini](https://aistudio.google.com/apikey). URL terisi otomatis. Gunakan **Get API key** jika perlu membuat kunci penyedia. Login aplikasi agen dan kunci MCP tidak memberikan akses API ini.
2. Periksa alamat tujuan, masukkan **Provider API key**, lalu klik **Connect**. Oxilay memuat daftar model dari penyedia tanpa mengirim prompt.
3. Pilih **Chat model → Save model** untuk menyimpan koneksi dan model. Bila akun sudah terhubung, daftar dimuat otomatis. Gunakan **Refresh models** untuk memperbaruinya kapan saja. Pilihan lama tetap berlaku sampai Anda menyimpan penggantinya. Tidak perlu memasukkan kunci lagi untuk mengganti model.
4. Klik **Open assistant** atau tombol mengambang **Ask Oxilay**. Pilih **Chat** untuk bertanya, **Template** untuk menyusun widget, atau **AI drafts** untuk meninjau draf. Contoh prompt untuk Template — *Buat bagian pembuka jasa desain interior dengan judul, deskripsi singkat dan tombol konsultasi.* Tinjau sebelum menyisipkan atau menerbitkan.
5. Anda dapat menutup browser dan kembali tanpa mengulang konfigurasi. **Disconnect** menghapus kunci API yang disimpan untuk akun Anda di situs ini. Untuk mencabut kunci di sisi penyedia, gunakan dashboard penyedia.

Daftar model berasal dari [Gemini](https://ai.google.dev/api/models), [OpenAI](https://developers.openai.com/api/reference/resources/models/methods/list/) atau [Claude](https://platform.claude.com/docs/en/api/models/list). Oxilay menyaring model khusus seperti embedding dan audio. Ketersediaan di daftar tidak menjamin kuota, izin untuk setiap permintaan, atau dukungan gambar. Penggunaan chat dapat dikenakan biaya.

Gemini menggunakan [generateContent](https://ai.google.dev/api/generate-content) secara langsung. Alamat kompatibilitas Gemini yang sudah tersimpan tetap dikenali. Untuk **Custom**, gunakan URL HTTPS publik seperti `https://api.contoh.id/v1`. Layanan harus mendukung Chat Completions dan autentikasi Bearer. Bila endpoint `/models` tidak tersedia, masukkan ID secara manual. Saat menyimpan, Oxilay mengirim satu prompt uji singkat ke layanan tersebut.

Kunci API disimpan terenkripsi per akun dan situs menggunakan PHP Sodium. Perubahan salt autentikasi WordPress dapat mengharuskan pengisian ulang. Saat mengirim prompt, penyedia menerima konteks editor dan percakapan terakhir. Template juga menyertakan nama kontrol dan empat warna situs. Berbagi layar bersifat pilihan. Sembunyikan informasi sensitif sebelum mengirim. Tutup panel untuk menghentikannya.

## Jika koneksi gagal

| Gejala | Langkah |
| --- | --- |
| MCP 401 | Jalankan **Test a saved MCP key**. Jika lolos, periksa profil ganda untuk URL yang sama dan header Bearer ganda. Jika gagal, periksa masa berlaku, situs asal kunci, dan penerusan header Authorization di server. |
| Kunci MCP hilang | WordPress hanya menyimpan hash. **Revoke key** memutus semua klien lama. Buat pengganti hanya jika perlu dan perbarui klien tersebut. |
| Ask Oxilay 401 | Periksa kecocokan penyedia, URL, dan API key. Gunakan kunci mentah tanpa Bearer. Tidak perlu mencabut kunci MCP. |
| Model ditolak atau 404 | Klik **Refresh models**, pilih **Chat model**, lalu klik **Save model**. Pastikan URL menunjuk ke API. |
| Batas pemakaian atau 429 | Periksa saldo, kuota dan batas permintaan penyedia. |
| HTTP 500, 502, 503, 504 | Penyedia sedang bermasalah atau responsnya terlalu lama. Coba lagi nanti atau pilih model lain. Oxilay tidak mengirim ulang prompt otomatis. |
| Waktu tunggu habis | Oxilay mengulang pemeriksaan model Gemini sekali jika terjadi timeout. Periksa koneksi HTTPS dari server ke `generativelanguage.googleapis.com` bila masalah berlanjut. |
| Tidak dapat menjangkau layanan | Pastikan agen bisa mengakses situs. Untuk Ask Oxilay, periksa koneksi HTTPS keluar dari server WordPress. |
