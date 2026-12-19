# Alur Masuk & Koneksi Sesi Multi-Database Bergaya iPos 5 Profesional

Mengubah alur masuk aplikasi POS menjadi 3 langkah berurutan bergaya Program Toko iPos 5 Profesional (**Koneksi Database → Login → Header Bar Aktif & Menu Utama**) dengan penyimpanan sesi murni di `sessionStorage`, dukungan banyak tab/jendela independen, pemilihan server lokal/cloud, serta **Mode Hanya Baca (Arsip)**—tanpa menyentuh sedikit pun logika inti FIFO, HPP, penguncian item/faktur, harga Umum/Grosir, struktur JSON `.data`, maupun endpoint transaksi.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Seluruh keputusan utama berikut telah dikonfirmasi dan akan menjadi acuan mutlak saat eksekusi kode.

- **Confirmed Decision 1 (Daftar Database `.data/tenants`)**: Menambahkan satu endpoint baca-saja `GET /api/tenants` pada server untuk membaca daftar berkas tenant di folder `.data/tenants`, tanpa mengubah endpoint transaksi maupun FIFO yang sudah ada.
- **Confirmed Decision 2 (Daftar Server Bawaan)**: Kolom **1. Pilih Server** menyediakan pilihan bawaan **Server Lokal** (origin/IP LAN saat ini) dan **Cloud Supabase**, disertai pengelola **Data Catatan Server** untuk menambah, mengubah, dan menghapus alamat IP/URL server maupun konfigurasi Supabase kustom.
- **Confirmed Decision 3 (Mode Hanya Baca / Arsip)**: Saat dicentang, seluruh aksi simpan, ubah, hapus, mutasi FIFO ke server, dan sinkronisasi tulis diblokir total di sisi antarmuka; pengguna tetap dapat membuka menu, mencari data, melihat laporan, dan mencetak pratinjau tanpa risiko mengubah data arsip.
- **Confirmed Decision 4 (Posisi Header Bar Aktif)**: Ditempatkan sebagai baris tipis paling atas di atas bar menu utama hijau tua, menampilkan `User : [Nama] | Server : [Nama Server] | Database : [NAMA_DB]` serta tombol **Ganti Database**.

---

## 1. Overview & Core Concept

- **What It Does**: Menggantikan perilaku auto-login berbasis `localStorage` dengan alur gerbang 3 langkah yang identik secara tata letak dengan iPos 5 Profesional:
  1. Setiap tab atau jendela baru selalu memulai dari **Modal Koneksi Database** (2 kolom: Pilih Server di kiri, Pilih Database & Mode Hanya Baca di kanan).
  2. Setelah memilih ikon database, pengguna masuk ke **Modal Login** (input User & Password yang diverifikasi terhadap daftar akun milik database terpilih).
  3. Setelah terautentikasi, **Header Bar Aktif** di paling atas menampilkan identitas User, Server, Database (dengan penanda oranye/amber bila Mode Hanya Baca aktif), dan tombol **Ganti Database**.
- **Target Audience / Persona**: Kasir, admin toko, dan pemilik usaha yang sering memeriksa arsip bulan lalu atau membuka beberapa cabang/periode sekaligus pada tab browser yang berbeda.
- **Key Value**:
  - **Isolasi Multi-Tab Sejati**: Memungkinkan dua jendela/tab browser membuka database atau mode yang berbeda secara bersamaan tanpa saling menimpa sesi.
  - **Keamanan Sesi & Arsip**: Menutup tab otomatis mengakhiri sesi; arsip bulan lalu terlindungi penuh dari perubahan tidak disengaja.
  - **Zero Core Regression**: Logika bisnis inti (FIFO, HPP, penguncian faktur, harga Umum/Grosir, dan skema JSON) tetap utuh 100%.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Tab/Jendela Baru Dibuka (Belum Ada Sesi di `sessionStorage`)**:
   - Layar utama berada di balik overlay gelap lembut, langsung menampilkan **Modal Koneksi Database**.
   - Kolom kiri otomatis mengecek kesehatan server terpilih dan menampilkan teks status hijau (*"Server database sudah siap. Silahkan pilih Database atau Buat Database."*) atau merah (*"Gagal koneksi ke server..."*).
   - Kolom kanan memuat ikon-ikon database silinder dari server terpilih. Pengguna dapat mengklik **"Buat Database"** untuk membuat database baru, mencentang **"Mode Hanya Baca (Arsip)"**, lalu mengklik ganda ikon database atau menekan tombol **"Pilih"**.
2. **Tahap Login**:
   - Modal Koneksi Database tertutup dan langsung membuka **Modal Login — [NAMA_DB]** (menampilkan lencana oranye/amber *"HANYA BACA (ARSIP)"* jika mode arsip aktif).
   - Pengguna mengisi **User** dan **Password** lalu menekan **Masuk** (atau klik **DB / Ganti Database** untuk kembali ke langkah 1).
   - Sistem memverifikasi kredensial terhadap daftar `users` di database terpilih pada server terpilih, lalu menyimpan sesi ke `sessionStorage` tab tersebut.
3. **Workspace Aktif & Ganti Database**:
   - Pengguna masuk ke Menu Utama dengan **Header Bar Aktif** di baris paling atas.
   - Klik **Ganti Database** kapan saja dari Header Bar Aktif untuk kembali ke Modal Koneksi Database tanpa merusak sesi tab lain.
   - Klik **Logout** untuk keluar dari user aktif dan kembali ke alur Login/Koneksi Database.

### Visual Identity & Theme

- **Aesthetic Direction**: Utilitarian desktop POS klasik bergaya iPos 5 (tata letak dialog presisi, ikon silinder database, kontrol ringkas satu baris) yang dipadukan sepenuhnya dengan palet hijau tua & aksen emas khas aplikasi ini—**tanpa warna silver atau biru Windows dari gambar referensi**.
- **Color Palette & Mood**:
  - *Primary Dark Forest Green*: `#0c261b` (Header Bar Aktif paling atas) & `#133b22` (Title bar modal, menu utama, tombol aksi primer).
  - *Structural Surface*: `#18492b` (Panel kontrol sekunder), `#F4F9F6` (Latar belakang isi dialog), `#FFFFFF` (Kotak daftar server & ikon database), border hairline `#CBD5E1` / `#A7F3D0`.
  - *Accents*: Emas `#EAB308` / `#FBBF24` untuk sorotan ikon aktif dan judul, Hijau status `#16A34A` untuk koneksi siap, Merah `#DC2626` untuk server offline, dan Oranye/Amber `#D97706` / `#F59E0B` untuk penanda **Mode Hanya Baca (Arsip)**.
- **Typography & Hierarchy**: Mempertahankan pasangan huruf aplikasi (`Plus Jakarta Sans` / `Segoe UI` untuk label dialog, `JetBrains Mono` dengan `tabular-nums` untuk nama database, IP server, dan jam/status).
- **Component Styling & Layout**:
  - Modal **Koneksi Database** (2 kolom sejajar `grid-cols-1 sm:grid-cols-12`): Kolom kiri 5 bagian (*"1. Pilih Server"* dengan dropdown/kotak ikon server, tombol **"Data Catatan Server"**, dan indikator status koneksi), Kolom kanan 7 bagian (*"2. Pilih Database"* dengan grid ikon silinder database scrollable, tombol **"Buat Database"**, **"Petunjuk"**, **"Pilih"**, **"Tutup"**, serta checkbox **"Mode Hanya Baca (Arsip)"**), diikuti baris status koneksi di bagian bawah dialog persis seperti tata letak referensi.
  - Modal **Login**: Ikon pengguna & kunci bertema hijau tua-emas di sisi kiri, dua baris input sejajar kanan (*User :*, *Password :*) di sisi kanan, serta tombol footer (*Ganti Database*, *Masuk*, *Tutup*).
  - **Header Bar Aktif**: Satu baris horizontal tipis di puncak layar (`h-[28px]`, `whitespace-nowrap`) berisi informasi teks bersih dengan pemisah `|` (tanpa tumpukan pill berlebihan) dan satu tombol aksi **"Ganti Database"** di kanan.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Pemisahan `sessionStorage` vs `localStorage`**:
  - *Chosen Approach*: Sesi aktif (server terpilih, nama database, mode hanya baca, status login, user aktif) disimpan **eksklusif di `sessionStorage`**, sedangkan `localStorage` hanya menyimpan daftar bookmark *"Data Catatan Server"* dan kredensial biometrik perangkat.
  - *Why*: Menutup tab otomatis membersihkan sesi sehingga membuka ulang aplikasi selalu mulai dari alur Koneksi Database → Login, dan dua tab dapat terhubung ke database berbeda secara simultan tanpa bentrok.
  - *Alternatives Considered*: Menggunakan `localStorage` atau cookie global—ditolak karena tab baru akan langsung mewarisi sesi tab lama dan saling menimpa saat ganti database.

- **Decision 2 — Endpoint Baca-Saja Daftar Tenant & Dukungan Server Jarak Jauh**:
  - *Chosen Approach*: Menambahkan satu rute `GET /api/tenants` yang hanya membaca daftar nama berkas di `.data/tenants`, serta membuat pembungkus URL dasar server terpilih di frontend sehingga server Lokal/LAN (`/api/sync/...`, `/api/tenants`) maupun Cloud Supabase dapat diakses sesuai server yang dipilih di kolom kiri.
  - *Why*: Memungkinkan daftar ikon database selalu sinkron dengan isi folder `.data/tenants` secara nyata tanpa hardcode dan tanpa mengubah satu baris pun endpoint transaksi/FIFO yang ada.
  - *Alternatives Considered*: Menyimpan daftar database hanya di array statis frontend—ditolak karena database baru di folder `.data/tenants` tidak akan muncul otomatis.

- **Decision 3 — Penegakan Mode Hanya Baca (Arsip) Menyeluruh di Frontend**:
  - *Chosen Approach*: Mengaktifkan flag sesi `isReadOnlyMode` yang memblokir fungsi penyimpanan lokal/remote (`saveAppState`, `syncNow`, penulisan IndexedDB) serta mencegah pengiriman permintaan mutasi ke server, sambil menampilkan banner/indikator oranye pada Header Bar Aktif.
  - *Why*: Menjamin data arsip bulan lalu benar-benar aman dari klik tidak sengaja saat melihat laporan, kartu stok, atau faktur lama.
  - *Alternatives Considered*: Sekadar mematikan sinkronisasi cloud—ditolak karena perubahan masih bisa masuk ke penyimpanan lokal browser dan membingungkan pengguna.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    BROWSER TAB / WINDOW (ISOLATED)                      │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ sessionStorage: { serverId, serverUrl, dbName, readOnly, user }   │  │
│  └───────────────┬───────────────────────────────────┬───────────────┘  │
│                  ▼                                   ▼                  │
│  ┌───────────────────────────────┐   ┌───────────────────────────────┐  │
│  │ 1. Modal Koneksi Database     │   │ 2. Modal Login                │  │
│  │  • Kolom 1: Pilih Server      ├──►│  • Verifikasi akun thd DB     │  │
│  │  • Data Catatan Server        │   │  • Tombol DB / Masuk / Tutup  │  │
│  │  • Status Koneksi (Hijau/Merah)│  └───────────────┬───────────────┘  │
│  │  • Kolom 2: Ikon DB (.data)   │                   ▼                  │
│  │  • Buat DB & Mode Hanya Baca  │   ┌───────────────────────────────┐  │
│  └───────────────────────────────┘   │ 3. Header Bar Aktif & App     │  │
│                                      │  • User | Server | DB (Amber) │  │
│                                      │  • Tombol Ganti Database      │  │
│                                      │  • Guard Simpan saat Arsip    │  │
│                                      └───────────────┬───────────────┘  │
└──────────────────────────────────────────────────────┼──────────────────┘
                                                       │
           ┌───────────────────────────────────────────┴───────────────┐
           ▼ (Server Lokal / LAN IP)                                   ▼ (Cloud)
┌──────────────────────────────────┐                        ┌─────────────────────┐
│ Express Server                   │                        │ Supabase Client     │
│  • GET /api/tenants (Baca-Saja)  │                        │  • donet_cell_state │
│  • GET / PUT /api/sync/:tid      │                        └─────────────────────┘
│  • /api/fifo/:tid/* (Tidak Diubah)│
└──────────────────────────────────┘
```

### Data Model & State

- **Server Bookmark List** (tersimpan di `localStorage` agar daftar catatan server tidak hilang saat browser ditutup):
  - Daftar objek `{ id, name, type ('local' | 'remote' | 'supabase'), url, supabaseUrl, supabaseKey, note }`.
  - Bawaan awal: `LOCALHOST (Server Lokal)` (origin saat ini) dan `CLOUD (Supabase)` (menggunakan konfigurasi Supabase bila tersedia, atau dapat diisi lewat Data Catatan Server).
- **Tab Session State** (tersimpan murni di `sessionStorage` per-tab):
  - `{ step: 'db' | 'login' | 'ready', serverId, serverName, serverType, serverUrl, supabaseUrl, supabaseKey, dbName, readOnlyMode, isLoggedIn, username, rawUsername, role, location }`.
  - IndexedDB lokal dan kunci meta sinkron tetap dipisahkan per `activeDatabaseName`, dan pada tab berbeda tidak saling memicu auto-login maupun saling menimpa sesi.

### Interactive Component & State Mapping

- **Boot Sequence Tab Baru**:
  - Membaca `sessionStorage` tab saat ini (sama sekali tidak membaca sesi login/DB aktif dari `localStorage`).
  - Jika belum terautentikasi, memunculkan **Modal Koneksi Database** dan langsung melakukan pengecekan status server terpilih + memuat ikon database dari server tersebut.
- **Kolom 1 — Pilih Server & Data Catatan Server**:
  - Mengubah server di dropdown langsung memicu ping ke `GET <serverUrl>/api/tenants` (atau probe tabel `donet_cell_state` untuk Supabase), memperbarui label status (*Hijau* vs *Merah*) dan me-refresh daftar ikon database di Kolom 2.
  - Tombol **Data Catatan Server** membuka panel manajemen untuk tambah/edit/hapus server LAN/IP maupun Cloud Supabase tanpa mengganggu tata letak utama.
- **Kolom 2 — Ikon Database, Buat Database & Mode Hanya Baca**:
  - Menampilkan ikon silinder database dengan highlight hijau-emas untuk item terpilih.
  - Klik **Buat Database** menampilkan form ringkas nama database baru, langsung menginisialisasi data awal ke server terpilih (`PUT /api/sync/tenant_<NAMA>`), lalu menyegarkan daftar ikon.
  - Centang **Mode Hanya Baca (Arsip)** mengaktifkan status read-only pada sesi tab; saat dipilih dan lanjut ke **Modal Login** → **Menu Utama**, seluruh fungsi tulis/simpan/sync keluar dihentikan dengan pesan peringatan non-destruktif.
- **Header Bar Aktif**:
  - Diperbarui setiap kali `updateDatabaseIdentityUI()` dipanggil: menampilkan `User : [Nama]`, `Server : [Nama Server]`, `Database : [NAMA_DB]` (berwarna oranye/amber dengan teks `(HANYA BACA)` jika mode arsip aktif), dan tombol **Ganti Database** yang membuka kembali Modal Koneksi Database.
