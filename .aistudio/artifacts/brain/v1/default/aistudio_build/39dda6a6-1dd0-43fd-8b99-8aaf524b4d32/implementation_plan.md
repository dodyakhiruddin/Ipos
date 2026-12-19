# Perombakan Modul Akuntansi Standar Toko iPos 5.0 Edisi Ultimate

Merombak total menu dan halaman Akuntansi menjadi sistem akuntansi pembukuan ganda (*double-entry*) standar **Toko iPos 5.0 Edisi Ultimate** dengan tema hijau tua (`#14532d` / `#166534`), latar abu-abu terang (`#f3f4f6`), dan kepadatan desktop Tahoma 11px yang tersinkronisasi secara langsung dengan saldo dompet PPOB, BRILink, Kasir, Pembelian, dan Biaya Operasional.

## User Review & Critical Decisions

> [!IMPORTANT] Keputusan berikut telah dikonfirmasi pada tahap klarifikasi dan menjadi landasan utama rancangan implementasi.

- **Arsitektur Terintegrasi Repo Saat Ini**: Modul Akuntansi dibangun sebagai modul JavaScript terstruktur yang terhubung langsung ke aplikasi utama dan modul PPOB yang sudah berjalan di atas Express, bukan membangun ulang seluruh aplikasi ke proyek Hydrogen TSX baru.
- **Pertahankan Laporan Keuangan Eksisting**: Laporan **Laba Rugi** dan **Neraca** tetap dipertahankan di dalam kelompok Ribbon Akuntansi agar analisis keuangan yang sudah ada tetap dapat diakses berdampingan dengan **Daftar Jurnal** dan **Buku Besar**.
- **Cakupan Penjurnalan Otomatis Menyeluruh**: Setiap transaksi dari **PPOB & BRILink**, **Kasir Penjualan**, **Pembelian**, **Biaya Operasional**, **Perakitan Voucher/Perdana**, dan **Persediaan/Opname** otomatis terbentuk sebagai entri jurnal di Daftar Jurnal dan Buku Besar.
- **Penyimpanan Terpusat di State Aplikasi**: Seluruh data Perkiraan (COA), Jurnal, Deposit Pelanggan/Supplier, Pengaturan Perkiraan, dan Riwayat Tutup Tahun disimpan di dalam state aplikasi utama sehingga ikut tersinkronisasi ke penyimpanan lokal, server sync multi-perangkat, dan cloud.

---

## 1. Overview & Core Concept

- **What It Does**: Menghadirkan siklus akuntansi penuh bergaya desktop Toko iPos 5.0 Edisi Ultimate langsung di dalam tab Akuntansi: mulai dari pengelolaan Bagan Akun (COA) hierarkis, transaksi Kas Masuk/Keluar/Transfer antar dompet, manajemen Deposit Pelanggan/Supplier/Saldo Server PPOB & BRILink, Daftar Jurnal *master-detail* berkategori, Buku Besar dengan saldo berjalan (*running balance*), hingga Saldo Awal Perkiraan, Saldo Awal Hutang/Piutang, Pemetaan Akun Otomatis, Laba Rugi, Neraca, dan Proses Tutup Tahun.
- **Target Audience / Persona**: Pemilik konter pulsa, agen BRILink, dan kasir/admin keuangan toko retail yang membutuhkan pembukuan rapi sesuai standar iPos 5.0 tanpa harus memindahkan angka secara manual antar modul.
- **Key Value**: Menghilangkan ketidaksinkronan antara saldo operasional konter (Kas Tunai Laci Toko, Rekening Agen BRILink, Deposit Server Pulsa & PPOB) dan laporan pembukuan—ubah saldo di Saldo Awal, Kas Transfer, atau Top-Up Deposit Saldo, maka saldo di halaman Pulsa & Data langsung ikut berubah dan sebaliknya.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Navigasi Ribbon iPos 5.0**: Pengguna memilih menu **Akuntansi** dari bilah menu utama, lalu melihat **Accounting Ribbon** horizontal 6 kelompok dengan garis pemisah vertikal dan label grup di bawah:
     - **Data Perkiraan**: Daftar Perkiraan
     - **Kas**: Kas Masuk, Kas Keluar, Kas Transfer
     - **Deposit**: Deposit Pelanggan, Deposit Supplier, Deposit Saldo (PPOB & BRILink)
     - **Akuntansi**: Daftar Jurnal, Buku Besar, Laba Rugi, Neraca
     - **Pengaturan**: Saldo Awal Perkiraan, Saldo Awal Hutang, Saldo Awal Piutang, Setting Perkiraan
     - **Proses Data**: Proses Tutup Tahun
  2. **Pengelolaan COA & Saldo Awal**: Pengguna membuka **Daftar Perkiraan** untuk melihat pohon akun toko + akun khusus PPOB & BRILink (`1-1100` Kas Tunai Laci Toko, `1-1200` Rekening Agen BRILink, `1-1300` Deposit Server Pulsa & PPOB), menambah/mengedit akun, lalu mengisi **Saldo Awal Perkiraan** yang otomatis mengecek keseimbangan **Aktiva = Pasiva + Modal** dan menerbitkan jurnal pembuka `0001/SA/UTM` serta menyelaraskan saldo dompet aktif.
  3. **Operasional Kas & Top-Up Deposit**: Pengguna melakukan **Kas Masuk**, **Kas Keluar**, **Kas Transfer** (pemindahan dana antar Laci Toko, Rekening BRILink, dan Deposit Server PPOB), atau **Top-Up Deposit Saldo** / **Deposit Pelanggan & Supplier**; saldo dompet langsung terbarui secara *real-time* di modul Pulsa & Data dan tercatat ke Daftar Jurnal kategori Kas/Deposit.
  4. **Audit Jurnal & Buku Besar**: Pengguna membuka **Daftar Jurnal**, memfilter periode/kata kunci, atau berpindah antar sub-tab (`[Pembelian]`, `[Penjualan]`, `[PPOB & BRILink]`, `[Perakitan]`, `[Persediaan]`, `[Kas]`, `[Deposit]`, `[Input Manual]`, `[Semua Jurnal]`). Setiap nomor transaksi dikelompokkan sebagai baris induk dengan penanda `"Baris: N"` serta tombol `+/-` untuk membuka/menutup detail Debit-Kredit. Tombol Tambah/Edit/Hapus hanya aktif pada tab `Input Manual` dengan pengunci keseimbangan **Debit = Kredit**. Pengguna kemudian dapat menelusuri mutasi per akun pada **Buku Besar** lengkap dengan saldo berjalan.
  5. **Tutup Tahun**: Pengguna meninjau ikhtisar laba/rugi tahun berjalan pada **Proses Tutup Tahun**, lalu menutup periode akuntansi untuk memindahkan laba bersih ke akun Laba Ditahan dan mencatat arsip tutup tahun.

- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Desktop enterprise utilitarian khas **Toko iPos 5.0 Edisi Ultimate** — padat informasi, tegas, bebas elemen dekoratif berlebihan, dengan garis grid tabel yang jelas dan hierarki fokus langsung pada angka finansial.
  - *Color Palette & Mood*:
    - Primer Hijau Tua (`#14532d` untuk header/aksen aktif dan `#166534` untuk tombol utama & sorotan Ribbon).
    - Kanvas kerja abu-abu terang (`#f3f4f6`) dipadukan permukaan panel putih bersih (`#ffffff`) dan garis pembatas abu-abu halus (`#d1d5db` / `#cbd5e1`).
    - Warna semantik terbatas pada angka dan status eksplisit: hijau nominal masuk/seimbang, merah selisih tidak seimbang/keluar, dan kuning lembut (`#fefce8` / `#fef9c3`) untuk baris induk transaksi di Daftar Jurnal.
  - *Typography & Hierarchy*:
    - Mengikuti standar spesifik iPos 5.0: font **Tahoma 11px** untuk seluruh kontrol, label Ribbon, input, dan tabel akuntansi agar muat padat tanpa pembungkusan teks dua baris.
    - Angka nominal, kode perkiraan, dan kolom Debit/Kredit/Saldo Berjalan memakai `tabular-nums` rata kanan agar titik ribuan sejajar vertikal sempurna.
  - *Component Styling & Layout*:
    - Kontrol input dan tombol aksi kompak setinggi **22px** dengan sudut **2px** (`rounded-[2px]`), pembatas tegas 1px, tanpa kapsul/pill statis pada metadata, dan lebar kerja penuh pada desktop 1440px dengan tabel yang dapat digulir horizontal pada layar kecil.

- **Interactive Feedback & Motion**:
  - Transisi sub-halaman Ribbon instan ($\le 150\text{ms}$), validasi langsung (*live indicator*) selisih Debit vs Kredit pada Input Jurnal Manual dan keseimbangan Aktiva vs Pasiva+Modal pada Saldo Awal Perkiraan, serta notifikasi toast untuk setiap aksi simpan/hapus/transfer.

---

## 3. Key Product Decisions & Trade-Offs

- **Single Source of Truth untuk Dompet PPOB, BRILink & Akuntansi**:
  - *Chosen Approach*: Memetakan langsung tiga dompet utama (`KAS_TOKO` $\leftrightarrow$ `1-1100`, `SALDO_BRILINK` $\leftrightarrow$ `1-1200`, `SALDO_PULSA` $\leftrightarrow$ `1-1300`) pada state dompet yang sama yang dibaca oleh modul Pulsa & Data, Kasir, Pembelian, dan Biaya Operasional.
  - *Why*: Menjamin tidak ada dua angka saldo berbeda antara layar kasir/PPOB dan laporan Akuntansi, serta menghindari duplikasi logika sync antar perangkat.
  - *Alternatives Considered*: Membuat state dompet khusus Akuntansi lalu menyinkronkannya secara berkala; ditolak karena berisiko menimbulkan selisih (*drift*) saat terjadi transaksi cepat atau konflik multi-tab.

- **Penjurnalan Hibrida (Jurnal Tersimpan + Proyeksi Otomatis Transaksi Operasional)**:
  - *Chosen Approach*: Menyimpan jurnal eksplisit untuk entri Saldo Awal (`0001/SA/UTM`), Kas Masuk/Keluar/Transfer, Deposit Pelanggan/Supplier/PPOB, Input Manual, dan Tutup Tahun di koleksi jurnal persisten; sekaligus memproyeksikan transaksi operasional dari Penjualan, Pembelian, PPOB & BRILink, Perakitan, Stok Opname, dan Biaya Operasional secara deterministik ke dalam format jurnal standar menggunakan pemetaan akun di Setting Perkiraan.
  - *Why*: Data transaksi lama maupun transaksi baru dari modul lain (seperti PPOB & BRILink atau POS) langsung muncul otomatis di Daftar Jurnal dan Buku Besar tanpa memaksa penulisan ulang seluruh fungsi transaksi historis dan tetap aman saat sinkronisasi multi-perangkat maupun saat edit/hapus transaksi asal.
  - *Alternatives Considered*: Menduplikasi setiap transaksi ke array jurnal terpisah saat simpan; berisiko meninggalkan jurnal yatim (*orphan*) apabila transaksi asal diedit atau dihapus di modul lain.

- **Integrasi Ribbon Akuntansi di Dalam Workspace Sekaligus Selaras dengan Ribbon Atas**:
  - *Chosen Approach*: Menyajikan **Accounting Ribbon** 6-kelompok khas iPos 5.0 di bagian atas halaman Akuntansi agar pengguna selalu melihat keenam grup secara lengkap beserta label grupnya, sekaligus menyelaraskan tombol Ribbon atas milik aplikasi agar mengarah ke sub-menu baru yang sama.
  - *Why*: Memenuhi tata letak Ribbon 6-kelompok iPos 5.0 secara utuh baik saat pengguna menavigasi dari tab MDI maupun dari mode responsif.
  - *Alternatives Considered*: Hanya menaruh sebagian tombol di Ribbon atas aplikasi; ditolak karena Ribbon atas memiliki struktur seragam yang tidak menampilkan 6 sub-grup beserta label bawah khusus Akuntansi.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                 Main Application Shell & Global State Store                  │
│   Wallets (KAS_TOKO, SALDO_BRILINK, SALDO_PULSA) + Transactions + Sync       │
└───────────────┬──────────────────────────────────────────┬───────────────────┘
                │ Shared Live Wallet & Transaction Bridge  │
                ▼                                          ▼
┌───────────────────────────────┐        ┌─────────────────────────────────────┐
│   Modul Pulsa & Data / PPOB   │◄──────►│        Accounting Data Store        │
│   Transfer, Tarik, Pulsa,     │        │  • COA (Daftar Perkiraan + Saldo)   │
│   PLN, Mutasi Internal        │        │  • Jurnal Tersimpan & Auto-Jurnal   │
└───────────────────────────────┘        │  • Deposit Pelanggan & Supplier     │
                                         │  • Setting Perkiraan & Tutup Tahun  │
                                         └─────────────────┬───────────────────┘
                                                           │
                                                           ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                        Akuntansi Page Workspace                              │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │  Accounting Ribbon (6 Grup: Data Perkiraan | Kas | Deposit |           │  │
│  │                     Akuntansi | Pengaturan | Proses Data)              │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│  ┌──────────────┬──────────────┬──────────────┬──────────────┬────────────┐  │
│  │ Daftar       │ Kas Masuk /  │ Deposit      │ Daftar       │ Buku Besar │  │
│  │ Perkiraan    │ Keluar /     │ Pelanggan /  │ Jurnal       │ + LabaRugi │  │
│  │ (COA Tree)   │ Transfer     │ Supplier /   │ (Master-     │ + Neraca   │  │
│  │              │              │ Saldo PPOB   │  Detail +/-) │            │  │
│  └──────────────┴──────────────┴──────────────┴──────────────┴────────────┘  │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ Saldo Awal Perkiraan & H/P  |  Setting Perkiraan  | Proses Tutup Tahun │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **Daftar Perkiraan (COA)**: Daftar akun hierarkis bertingkat (`header` / `detail`), kode akun (`1-1100`, `1-1200`, `1-1300`, dst.), nama akun, kelompok (`AKTIVA`, `KEWAJIBAN`, `MODAL`, `PENDAPATAN`, `HPP`, `BIAYA`), saldo normal (`DEBIT` / `KREDIT`), tautan dompet opsional (`linkedWalletId`), dan saldo awal tercatat.
- **Daftar Jurnal**: Entri transaksi pembukuan dengan `noTransaksi`, `tanggal`, `kategori` (`PEMBELIAN`, `PENJUALAN`, `PPOB_BRILINK`, `PERAKITAN`, `PERSEDIAAN`, `KAS`, `DEPOSIT`, `MANUAL`, `SALDO_AWAL`), `keterangan`, `user`, `isManual`, dan daftar baris detail (`accountCode`, `accountName`, `debit`, `kredit`, `memo`).
- **Deposit Pelanggan & Supplier**: Catatan mutasi titipan uang muka pelanggan (menambah kewajiban `Deposit Pelanggan` dan kas masuk) serta uang muka ke supplier/agen (menambah aset `Deposit Supplier` dan kas keluar), ditambah manajemen **Deposit Saldo PPOB & BRILink** yang memutasi langsung dompet `SALDO_PULSA` (`1-1300`) dan `SALDO_BRILINK` (`1-1200`).
- **Setting Perkiraan & Tutup Tahun**: Peta kode akun default untuk setiap peristiwa otomatis (Penjualan Tunai, Penjualan Piutang, Pembelian, HPP, Persediaan, Transaksi PPOB, Transaksi BRILink, Biaya Operasional, Selisih Opname, Laba Ditahan) serta log penutupan periode tahunan.

### Interactive Component & State Mapping

- **Daftar Perkiraan**: Mendukung pencarian/filter kelompok, tombol **Tambah Akun** & **Edit Akun** dengan modal Tahoma 11px, serta menampilkan saldo terkini yang otomatis terhitung dari saldo awal + mutasi jurnal + saldo dompet tertaut.
- **Kas Transaksi**: Tiga mode tab internal (**Kas Masuk**, **Kas Keluar**, **Kas Transfer**) dengan validasi nominal > 0 dan kecukupan saldo sumber, otomatis memperbarui saldo dompet di `appState.wallets`, me-refresh modul PPOB, dan mencatat jurnal kategori `KAS`.
- **Deposit Saldo**: Ringkasan tiga kartu saldo (**Deposit Pelanggan**, **Deposit Supplier**, **Deposit Saldo PPOB & BRILink**), tombol cepat **Top-Up Saldo PPOB / BRILink**, form input mutasi deposit masuk/pakai/kembali, dan tabel riwayat mutasi.
- **Daftar Jurnal**: Filter periode tanggal (`dari` – `sampai`), pencarian kata kunci, 9 sub-tab kategori, baris induk kuning lembut menampilkan No Transaksi, Tanggal, Total, User, `"Baris: N"`, dan tombol `+/-` per transaksi maupun `Expand/Collapse All`. Di tab **Input Manual**, tombol Tambah/Edit/Hapus membuka editor baris jurnal dinamis yang melarang penyimpanan jika `Total Debit !== Total Kredit` atau nilai masih nol.
- **Buku Besar**: Pemilih Kode Perkiraan + filter rentang tanggal yang menghitung Saldo Awal sebelum tanggal mulai, menampilkan setiap baris mutasi dengan referensi No Transaksi, Keterangan, Debit, Kredit, dan Saldo Berjalan sesuai saldo normal akun.
- **Saldo Awal, Setting & Tutup Tahun**:
  - *Saldo Awal Perkiraan*: Input saldo awal per akun detail dengan panel validasi keseimbangan **Total Aktiva vs Total Pasiva + Modal**, tombol simpan yang otomatis membentuk/memperbarui jurnal `0001/SA/UTM` serta menyelaraskan saldo awal dompet tertaut.
  - *Saldo Awal Hutang & Piutang*: Menghubungkan langsung alur pencatatan Saldo Awal Hutang dan Saldo Awal Piutang yang telah ada ke dalam tampilan seragam iPos 5.0.
  - *Setting Perkiraan*: Dropdown pemetaan akun otomatis untuk transaksi penjualan, pembelian, PPOB, BRILink, persediaan, dan tutup buku.
  - *Proses Tutup Tahun*: Pratinjau total Pendapatan, HPP, Biaya, dan Laba/Rugi Bersih periode berjalan, input tanggal & catatan tutup tahun, serta eksekusi jurnal penutup ke Laba Ditahan dengan konfirmasi aman.
