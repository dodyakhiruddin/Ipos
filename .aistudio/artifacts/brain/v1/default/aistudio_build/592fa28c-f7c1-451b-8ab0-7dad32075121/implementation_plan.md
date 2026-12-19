# Opname Sumber Dana — Implementation Plan

Penambahan fitur **Opname Sumber Dana** untuk rekonsiliasi fisik dan mutasi terhadap seluruh akun Kas Tunai, Bank/M-Banking, serta Saldo Server Pulsa & PPOB di EraPOS, lengkap dengan penyesuaian saldo otomatis, jurnal ganda penyeimbang, riwayat audit *read-only* beserta ekspor PDF, dan isolasi penuh dari alur FIFO maupun stok barang.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Seluruh keputusan desain dan akuntansi berikut telah dikonfirmasi pada tahap klarifikasi dan menjadi acuan utama implementasi:

- **Kode Akun Selisih (Confirmed)**: Menggunakan kode akun persis **`4-900`** (*Pendapatan Selisih Kas & Bank*, saldo normal Kredit) dan **`5-900`** (*Beban Selisih Kas & Bank*, saldo normal Debit) sesuai spesifikasi. Sistem akan memeriksa keberadaan kedua akun tersebut di Daftar Perkiraan dan membuatnya secara otomatis apabila belum tersedia.
- **Pintasan di Tab PPOB (Confirmed)**: Menambahkan **Top Ribbon khusus pada tab PPOB** (sebelumnya kosong pada tampilan desktop) yang menampilkan tombol pintasan **"Opname Saldo"** serta pintasan sub-halaman PPOB agar navigasi tetap seragam dengan gaya desktop EraPOS.
- **Integrasi Laporan Laba Rugi (Confirmed)**: Nilai selisih hasil Opname Sumber Dana pada akun `4-900` dan `5-900` otomatis masuk sebagai pos pendapatan/beban lain di **Laporan Laba Rugi** (baik di tampilan Akuntansi maupun Laporan Rugi/Laba klasik), di samping tercatat di Jurnal Umum, Buku Besar, dan Neraca.
- **Hak Akses Pengguna (Confirmed)**: Menggunakan izin eksisting **`acc.view`** untuk mengakses halaman/riwayat dan **`wallet.manage`** (atau izin akuntansi terkait mutasi saldo) untuk mengeksekusi penyimpanan penyesuaian saldo tanpa menambah kolom izin baru.

---

## 1. Overview & Core Concept

- **What It Does**: Menyediakan lembar kerja rekonsiliasi saldo berbasis tabel interaktif bergaya *spreadsheet* untuk mencocokkan saldo sistem seluruh akun sumber dana (Kas Laci, Bank/M-Banking, dan Server Pulsa/PPOB) dengan saldo aktual di lapangan. Saat disimpan, sistem memperbarui saldo akun aktif, menerbitkan jurnal penyesuaian seimbang otomatis, merekam jejak audit permanen (*read-only*), dan menyediakan laporan cetak/unduh PDF.
- **Target Audience / Persona**: Pemilik konter, admin keuangan, dan kasir penanggung jawab shift yang rutin melakukan tutup kas harian atau audit saldo bank dan server PPOB.
- **Key Value**: Menghilangkan proses koreksi saldo manual satu per satu, menjaga Neraca Saldo dan Laba Rugi tetap *balance* secara akuntansi, serta mencegah perubahan riwayat audit setelah rekonsiliasi disahkan.

---

## 2. User Experience & Visual Design

### Penempatan Menu & Navigasi
- **Menu Utama (Top Ribbon Akuntansi)**: Menambahkan tombol **"Opname Dana"** di kelompok Akuntansi pada Top Ribbon desktop dan ribbon seluler/drawer (sejajar dengan *Daftar Perkiraan*, *Daftar Jurnal*, dan *Mutasi Saldo*).
- **Pintasan Cepat (Top Ribbon PPOB)**: Mengaktifkan Top Ribbon pada tab PPOB berisi tombol pintasan **"Opname Saldo"** (ditambah pintasan transaksi PPOB) yang langsung membuka tab kerja utama **Opname Sumber Dana** di sistem Tab Navigasi Utama aplikasi.

### Key User Flows
1. **Persiapan Sesi Opname**: Pengguna membuka **Opname Dana** / **Opname Saldo**. Sistem mengisi otomatis *Tanggal & Jam Opname* (waktu lokal saat ini), *Nomor Referensi* (`OPD-YYYYMMDD-XXX` berurutan harian), serta memuat seluruh akun kategori Kas Tunai, Bank/M-Banking, dan Server Pulsa & PPOB beserta saldo sistem terkini.
2. **Filter & Pencarian Cepat**: Pengguna menyaring baris menggunakan tombol segmen kategori (**Semua**, **Kas Tunai**, **Bank / M-Banking**, **Server Pulsa & PPOB**) serta kotak pencarian nama/kode akun. Draf input yang sudah diketik pada baris lain tetap tersimpan selama sesi kerja aktif meski filter diubah.
3. **Pengisian Gaya Spreadsheet**:
   - Pengguna mengetik **Saldo Aktual** dengan pemformatan ribuan otomatis tanpa desimal (contoh: `1.250.000`).
   - Kolom **Selisih** langsung menghitung `Saldo Aktual - Saldo Sistem` secara *real-time*: teks **Merah** + ikon/tanda minus bila tekor (`< 0`), teks **Hijau** + tanda plus bila berlebih (`> 0`), dan **0** netral bila sesuai.
   - Navigasi keyboard cepat: `Enter` atau `Panah Bawah` memindahkan fokus ke baris berikutnya pada kolom yang sama; `Panah Atas` ke baris sebelumnya; `Tab` / `Shift+Tab` berpindah antar kolom input (*Saldo Aktual* ↔ *Keterangan*); setiap kolom dapat diubah lebarnya (*resizable* melalui *drag handle* pada batas header kolom).
   - Kolom **Keterangan** diberi penanda wajib isi apabila baris bersangkutan memiliki `Selisih != 0`.
4. **Ringkasan & Konfirmasi Eksekusi**:
   - Baris ringkasan bawah selalu menampilkan **Total Saldo Sistem**, **Total Saldo Aktual**, dan **Total Selisih Bersih** (menggunakan angka *tabular-nums* rata kanan).
   - Menekan **"Simpan & Sesuaikan Saldo"** memvalidasi input, menampilkan dialog konfirmasi yang merinci jumlah akun terdampak dan total penyesuaian, lalu mengeksekusi pembaruan saldo dan pembuatan jurnal.
5. **Riwayat Opname Dana (Read-Only) & Ekspor PDF**:
   - Tab/sub-tampilan **Riwayat Opname Dana** menampilkan daftar sesi yang telah disahkan dalam mode baca-saja (tanpa tombol edit atau hapus agar jejak audit terjaga), lengkap dengan rincian akun per sesi dan tombol **Cetak / Unduh PDF** berformat dokumen resmi toko.

### Visual Identity & Theme
- **Aesthetic Direction**: Utilitarian enterprise POS & spreadsheet klasik selaras dengan identitas **EraPOS** bertema **Hijau Tua (`#18492b` / `#14532d`)** dan aksen kuning emas (`#fbbf24`) pada ribbon/header tabel, serta permukaan kerja putih/abu-abu bersih dengan garis kisi (*grid*) tegas 1px.
- **Typography & Tabular Discipline**: Mengikuti tipografi sistem EraPOS (`Tahoma` / `Plus Jakarta Sans` untuk label dan kontrol, dipadukan `JetBrains Mono` / `tabular-nums` untuk seluruh kode akun, nomor referensi, dan nominal uang agar kolom angka sejajar vertikal tanpa pergeseran).
- **Color & Accessibility Hygiene**:
  - Status selisih tidak hanya mengandalkan warna merah/hijau—selalu disertai prefiks tanda (`-` / `+`) dan label status tekstual (*Tekor* / *Lebih* / *Sesuai*).
  - Tidak menggunakan kapsul/pil statis yang ramai pada metadata atau label kategori; filter interaktif memakai tombol segmen bersih dan header menjaga satu baris kontrol (`whitespace-nowrap`).
  - Kepadatan grid ringkas (`32px–38px` tinggi baris) dengan batas elevasi datar 1 level agar tabel spreadsheet terasa responsif di layar desktop `1440px` maupun tetap bisa digulir horizontal di layar kecil.

---

## 3. Key Product Decisions & Trade-Offs

- **Keputusan 1 — Pemetaan Kode Akun Selisih (`4-900` & `5-900`)**:
  - *Chosen Approach*: Menggunakan kode `4-900` (*Pendapatan Selisih Kas & Bank*) bertipe `PENDAPATAN` dan `5-900` (*Beban Selisih Kas & Bank*) bertipe `BIAYA` (ditempatkan secara logis sebagai akun beban non-HPP atau beban selisih kas agar tetap terbaca sebagai biaya di Laba Rugi dan tidak tercampur dengan HPP barang dagang).
  - *Why*: Memenuhi permintaan eksplisit pengguna sekaligus menjaga agar beban selisih kas tidak mengacaukan perhitungan Laba Kotor / HPP barang dagang (`5-1000`).
  - *Alternatives Considered*: Memakai `4-9000` dan `6-9000` yang sudah ada (ditolak berdasarkan pilihan pengguna).

- **Keputusan 2 — Struktur Data Terintegrasi & Backward-Compatible**:
  - *Chosen Approach*: Menyimpan riwayat di array `appState.fundOpnames` yang diregistrasikan ke dalam daftar koleksi bawaan dan utilitas pemulihan backup `.data` JSON, sehingga file backup lama tanpa field `fundOpnames` otomatis terinisialisasi `[]` saat diimpor.
  - *Why*: Menjamin kompatibilitas mundur (*backward compatibility*) saat impor/ekspor `.data` JSON dan sinkronisasi snapshot lokal tanpa mengubah skema data lama.
  - *Alternatives Considered*: Menyimpan di kunci `localStorage` terpisah (ditolak karena tidak ikut ter-backup dalam ekspor JSON utama).

- **Keputusan 3 — Pemisahan Ketat dari Modul FIFO & Persediaan**:
  - *Chosen Approach*: Modul Opname Sumber Dana hanya membaca dan menulis ke entitas akuntansi keuangan (`accountingCoa`, `wallets`, `accountingJournals`, dan `fundOpnames`), dengan validasi Tutup Buku Bulanan hanya memanggil pemeriksaan tanggal periode akuntansi tanpa menyentuh layer stok.
  - *Why*: Menghilangkan seluruh risiko regresi pada alur FIFO, layer persediaan, HPP barang, Kartu Stok, Stock Opname Barang, maupun antrean kasir.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Hierarchy

```text
┌───────────────────────────────────────────────────────────────────────────────┐
│                         TOP RIBBON & TAB NAVIGASI UTAMA                       │
│  ┌────────────────────────────────────┐   ┌────────────────────────────────┐  │
│  │ Ribbon Akuntansi ("Opname Dana")   │   │ Ribbon PPOB ("Opname Saldo")   │  │
│  └─────────────────┬──────────────────┘   └───────────────┬────────────────┘  │
└────────────────────┼──────────────────────────────────────┼───────────────────┘
                     └──────────────────┬───────────────────┘
                                        ▼
┌───────────────────────────────────────────────────────────────────────────────┐
│                      PENGENDALI TAB AKUNTANSI (AkuntansiModule)               │
│   Sub-halaman aktif: 'opname_dana' -> merender workspace Opname Sumber Dana   │
└───────────────────────────────────────┬───────────────────────────────────────┘
                                        ▼
┌───────────────────────────────────────────────────────────────────────────────┐
│                   KOMPONEN OPNAME SUMBER DANA (OpnameDana)                    │
│  ┌──────────────────────────────┐     ┌────────────────────────────────────┐  │
│  │ Sub-Tab 1: Lembar Opname     │     │ Sub-Tab 2: Riwayat (Read-Only)     │  │
│  │ • Header (Tanggal, No OPD)   │     │ • Daftar sesi terkunci permanen    │  │
│  │ • Filter Kategori & Cari     │     │ • Detail akun & jurnal per sesi    │  │
│  │ • Grid Spreadsheet Resizable │     │ • Cetak / Unduh Laporan PDF        │  │
│  │ • Navigasi Keyboard          │     └────────────────────────────────────┘  │
│  │ • Ringkasan & Konfirmasi     │                                             │
│  └──────────────┬───────────────┘                                             │
└─────────────────┼─────────────────────────────────────────────────────────────┘
                  ▼
┌───────────────────────────────────────────────────────────────────────────────┐
│                 LAPISAN DATA AKUNTANSI & PENYIMPANAN (AccountingStore)        │
│  1. Validasi Input & Cek Periode Tutup Buku                                   │
│  2. Auto-Provision Akun COA 4-900 & 5-900 jika belum ada                      │
│  3. Posting Jurnal Penyesuaian Umum (appState.accountingJournals)             │
│  4. Sinkronisasi Saldo Akun (appState.wallets & Saldo Perkiraan)              │
│  5. Simpan Sesi Audit Permanen (appState.fundOpnames) + saveAppState()        │
│  6. Integrasi Pos Selisih Kas/Bank ke Perhitungan Laba Rugi                   │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Struktur Objek Data Baru di JSON Utama (`appState.fundOpnames`)

Setiap sesi opname yang berhasil dikonfirmasi akan ditambahkan ke awal array `appState.fundOpnames` dengan skema berikut:

```json
{
  "id": "OPD-20261210-001",
  "refNo": "OPD-20261210-001",
  "dateTime": "2026-12-10T09:15:00.000Z",
  "date": "2026-12-10",
  "user": "ADMIN",
  "categoryFilterSnapshot": "SEMUA",
  "summary": {
    "checkedCount": 5,
    "adjustedCount": 2,
    "totalSystemBalance": 25000000,
    "totalActualBalance": 24925000,
    "netDifference": -75000
  },
  "journalRef": "JRN-OPD-20261210-001",
  "lines": [
    {
      "accountCode": "1-1100",
      "accountName": "Kas Tunai Laci Toko",
      "walletId": "KAS_TOKO",
      "category": "TUNAI",
      "systemBalance": 8500000,
      "actualBalance": 8400000,
      "difference": -100000,
      "note": "Uang kembalian kurang saat shift sore"
    },
    {
      "accountCode": "1-1301",
      "accountName": "Server Order Kuota",
      "walletId": "1-1301",
      "category": "SERVER",
      "systemBalance": 1250000,
      "actualBalance": 1275000,
      "difference": 25000,
      "note": "Bonus komisi server belum tercatat"
    }
  ],
  "locked": true,
  "createdAt": "2026-12-10T09:15:08.120Z"
}
```

- **Backward Compatibility**: Koleksi `fundOpnames` didaftarkan pada daftar inisialisasi default serta daftar pemulihan JSON (`DATA_COLLECTIONS`), sehingga file `.data` JSON lama otomatis mengisi `fundOpnames: []` tanpa error, dan ekspor `.data` JSON baru menyertakan seluruh riwayat opname secara utuh.

### Alur Validasi Input & Posting Jurnal Penyesuaian Otomatis

1. **Penyaringan Baris Diproses**:
   - Hanya baris dengan kolom **Saldo Aktual** yang benar-benar diisi oleh pengguna (`rawValue !== ''`) dan memiliki `Selisih != 0` yang diproses.
   - Baris yang dibiarkan kosong atau memiliki `Selisih === 0` diabaikan dari penyesuaian saldo dan jurnal.
2. **Validasi Pra-Simpan**:
   - Tolak eksekusi jika tidak ada satu pun baris yang memiliki `Selisih != 0` (tampilkan pesan informatif).
   - Wajibkan kolom **Keterangan** tidak kosong pada setiap baris yang memiliki `Selisih != 0`; sorot sel keterangan yang kosong dan fokuskan kursor otomatis ke baris tersebut bila ada yang terlewat.
   - Periksa izin pengguna (`acc.view` + `wallet.manage` atau admin) serta validasi apakah tanggal opname berada pada periode **Tutup Buku Bulanan** yang masih terbuka.
3. **Auto-Provision Akun Selisih di Daftar Perkiraan**:
   - Cek akun **`4-900`** (*Pendapatan Selisih Kas & Bank*, tipe `PENDAPATAN`, saldo normal `KREDIT`). Jika belum ada, sisipkan ke `appState.accountingCoa`.
   - Cek akun **`5-900`** (*Beban Selisih Kas & Bank*, tipe `BIAYA`, saldo normal `DEBIT`). Jika belum ada, sisipkan ke `appState.accountingCoa`.
4. **Pembentukan Jurnal Penyesuaian Umum (Single Balanced Entry per Sesi)**:
   - Untuk setiap akun berselisih:
     - **Jika `Selisih < 0` (saldo riil berkurang / tekor)** sebesar `absDiff`:
       - **Debit**: `5-900` (*Beban Selisih Kas & Bank*) = `absDiff`
       - **Kredit**: Akun Sumber Dana terkait (`accountCode`) = `absDiff`
     - **Jika `Selisih > 0` (saldo riil bertambah / lebih)** sebesar `absDiff`:
       - **Debit**: Akun Sumber Dana terkait (`accountCode`) = `absDiff`
       - **Kredit**: `4-900` (*Pendapatan Selisih Kas & Bank*) = `absDiff`
   - Total Debit dipastikan sama persis dengan Total Kredit sebelum disimpan ke `appState.accountingJournals` dengan kategori `MANUAL` / `PENYESUAIAN` (ditandai `isOpnameAdjustment: true` dan `sourceRef: opnameId` agar tidak bisa dihapus/diedit sembarangan dari Daftar Jurnal).
5. **Pembaruan Saldo & Sinkronisasi Laba Rugi**:
   - Memperbarui nilai saldo dompet terkait pada `appState.wallets[walletId]` agar sama persis dengan **Saldo Aktual** (`actualBalance`).
   - Memicu sinkronisasi lintas modul (Daftar Perkiraan, Kas/Dompet, PPOB, Neraca, Buku Besar, dan Laporan Laba Rugi).
   - Memperbarui perhitungan **Laba Rugi** agar jurnal penyesuaian pada akun `4-900` dan `5-900` ikut dijumlahkan dalam rentang periode tanggal aktif sebagai pos *Pendapatan Selisih Kas & Bank* dan *Beban Selisih Kas & Bank*.

### Jaminan Isolasi Sistem (100% Aman dari FIFO, Stok & Kasir)

| Modul / Alur Eksisting | Status Interaksi | Mekanisme Pengamanan |
| :--- | :--- | :--- |
| Mesin FIFO & Layer Stok (`stockLayers`, `stockLayerAllocations`) | **Tidak Tersentuh** | Modul Opname Sumber Dana tidak mengimpor, memanggil, maupun memutasi fungsi alokasi layer atau antrean FIFO sama sekali. |
| Nilai HPP & Kartu Stok (`stockLedger`, `items.stock`, `items.cost`) | **Tidak Tersentuh** | Tidak ada mutasi kuantitas barang maupun harga pokok; perhitungan HPP penjualan dan retur tetap 100% terisolasi. |
| Stock Opname Barang (`stockOpnames`) | **Tidak Tersentuh** | Memakai state terpisah (`fundOpnames`) dan kode referensi berbeda (`OPD-*`), terpisah total dari form maupun riwayat Stock Opname Barang. |
| Transaksi Kasir POS, Pembelian & Service (`transactions`, `purchaseRecords`) | **Tidak Tersentuh** | Tidak membuat atau mengubah record transaksi penjualan/pembelian; rekonsiliasi saldo hanya melalui jurnal penyesuaian keuangan dan sinkronisasi saldo akun kas/bank/PPOB. |

### Interactive Component & State Mapping

- **Kontrol Header & Filter**: Input *Tanggal & Jam Opname* memperbarui state sesi; pencarian dan tombol filter kategori memfilter tampilan baris tanpa menghapus draf nilai yang sudah diisi pada baris tersembunyi.
- **Grid Spreadsheet Resizable & Keyboard Handler**:
  - Setiap header kolom memiliki pegangan geser (*resize handle*) dengan lebar kolom tersimpan dalam state UI selama sesi.
  - Input nominal memformat angka secara langsung (*live grouping* ribuan tanpa desimal) sambil menyimpan nilai numerik bersih pada draf baris, lalu menghitung ulang kolom *Selisih* dan panel total bawah seketika.
  - Penanganan tombol keyboard (`keydown` untuk `Enter`, `ArrowUp`, `ArrowDown`, `Tab`) memetakan indeks baris aktif di DOM untuk memindahkan fokus secara mulus antar baris input yang sedang tampil.
- **Dialog Konfirmasi & Riwayat Read-Only**:
  - Konfirmasi menggunakan modal internal bergaya desktop EraPOS (bukan `window.alert`/`window.open` native yang diblokir iFrame) yang menampilkan ringkasan akun terdampak sebelum menulis ke `appState`.
  - Panel **Riwayat Opname Dana** hanya membaca `appState.fundOpnames`, menampilkan rincian baris per dokumen, serta merender lembar cetak HTML siap cetak/unduh PDF melalui mekanisme pratinjau cetak aplikasi yang sudah ada.
