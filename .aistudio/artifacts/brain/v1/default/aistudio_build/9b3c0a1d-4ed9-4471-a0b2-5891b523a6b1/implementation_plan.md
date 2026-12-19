# Perbaikan Penguncian Saldo Historis Opname Dana & Pengamanan Form Saldo Awal Perkiraan

Menyelesaikan bug hilangnya nilai `saldo_sistem` historis pada saat Edit/Hapus dokumen **Opname Dana** (`OPD-...`) serta mengamankan input pengguna pada form **Saldo Awal Perkiraan** (`0001/SA/UTM`) tanpa menyentuh sedikit pun logika FIFO, batch layer stok, maupun perhitungan HPP.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Seluruh pilihan alur dan antarmuka berikut telah dikonfirmasi pada tahap klarifikasi dan menjadi acuan implementasi.

- **Confirmed Decision 1 (Snapshot Saldo Sistem & Rekonstruksi Data Lama)**: Saat dokumen Opname Dana baru disimpan, sistem mengunci snapshot `saldo_sistem` untuk seluruh akun kas/bank/server pada waktu opname. Untuk riwayat lama yang belum memiliki snapshot lengkap pada suatu akun, sistem menggunakan nilai tersimpan jika tersedia atau merekonstruksi saldo historis secara kronologis dari riwayat mutasi kas hingga timestamp opname tersebut.
- **Confirmed Decision 2 (Waktu Peringatan Edit/Hapus Opname Lama)**: Dialog peringatan konfirmasi tegas langsung muncul segera ketika pengguna menekan tombol **Edit** atau **Hapus** pada riwayat Opname Dana yang tanggal/waktunya lebih lama daripada dokumen Opname Dana atau transaksi lain setelahnya.
- **Confirmed Decision 3 (Gaya Dialog Konfirmasi)**: Seluruh dialog konfirmasi (peringatan Edit/Hapus Opname lama dan peringatan **Ambil Saldo Dompet & Stok Saat Ini**) menggunakan modal dialog internal aplikasi bertema hijau tua iPos 5 (`#1B5E20` / `#14532d`, serta bottom-sheet pada tampilan Mobile PPOB), tanpa dialog bawaan browser.
- **Confirmed Decision 4 (Perilaku Tanggal Saldo Awal)**: Mengubah kotak input **Tanggal Saldo Awal** hanya memperbarui tanggal di state draft tanpa mereset atau menimpa nominal saldo awal yang sedang diketik, lalu menerapkan tanggal tersebut ke jurnal pembuka `0001/SA/UTM` saat tombol **Simpan Saldo Awal** ditekan.

---

## 1. Overview & Core Concept

- **What It Does**:
  1. Mengunci snapshot historis `saldo_sistem` per akun saat transaksi Opname Dana dibuat sehingga mode Edit selalu menampilkan dan menghitung selisih terhadap `saldo_sistem` pada tanggal dokumen tersebut—bukan saldo berjalan hari ini.
  2. Memperbarui saldo dompet dan jurnal penyesuaian (`JRN-OPD-...`) saat Edit hanya sebesar perubahan selisih dokumen tersebut (`selisihBaru - selisihLama`), sehingga saldo berjalan di laporan **Riwayat Sumber Dana** tetap akurat secara kronologis tanpa menimpa mutasi transaksi setelahnya.
  3. Menambahkan peringatan konfirmasi tegas saat pengguna mengedit atau menghapus Opname Dana yang posisinya lebih lama dari Opname Dana atau transaksi kas lain setelahnya.
  4. Menambahkan modal konfirmasi tegas sebelum aksi **Ambil Saldo Dompet & Stok Saat Ini** menimpa form **Saldo Awal Perkiraan**, serta mengisolasi perubahan input **Tanggal Saldo Awal** agar tidak mengganggu nominal yang sedang diketik.
- **Target Audience / Persona**: Pemilik toko, admin keuangan, dan kasir/operator EraPOS yang melakukan rekonsiliasi kas/bank/server harian serta pembukuan saldo awal.
- **Key Value**: Menghilangkan risiko rusaknya saldo berjalan historis saat koreksi opname lampau dan mencegah hilangnya input manual saldo awal akibat penimpaan tak disengaja.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Simpan Opname Dana Baru**:
     - Pengguna mengisi `Saldo Aktual (Input)` pada lembar kerja Opname Dana (Desktop Akuntansi maupun Mobile PPOB) dan menyimpan dokumen.
     - Sistem mengunci snapshot `saldo_sistem` historis seluruh akun sumber dana ke dalam record opname bersama detail baris akun yang diperiksa/disesuaikan.
  2. **Edit Riwayat Opname Dana Lama**:
     - Pengguna membuka tab **Riwayat Opname Dana** dan menekan **Edit** pada dokumen lama (misalnya `OPD-20261214-001`).
     - Sistem langsung memeriksa apakah ada Opname Dana atau transaksi sumber dana yang waktunya lebih baru dari dokumen tersebut. Jika ada, modal peringatan tegas tampil menjelaskan jumlah opname/transaksi setelahnya dan dampak penyesuaian selisih kronologis sebelum masuk ke Mode Edit.
     - Setelah dikonfirmasi, lembar kerja Mode Edit menampilkan `Saldo Sistem` yang terkunci dari snapshot historis dokumen tersebut (tidak menarik saldo live hari ini).
     - Saat pengguna mengubah `Saldo Aktual (Input)`, `Selisih` dihitung murni dari `Saldo Aktual (Input) - Saldo Sistem Historis`.
     - Saat disimpan, jurnal `JRN-OPD-...` diperbarui dan saldo berjalan sumber dana hanya digeser sebesar delta perubahan selisih (`selisihBaru - selisihLama`).
  3. **Hapus Riwayat Opname Dana Lama**:
     - Pengguna menekan **Hapus** pada dokumen opname. Jika ada opname/transaksi lain setelahnya, modal konfirmasi hapus menampilkan blok peringatan tegas berwarna merah/amber yang merinci dokumen/transaksi setelahnya sebelum tombol **Ya, Hapus & Pulihkan Saldo** dijalankan.
  4. **Saldo Awal Perkiraan**:
     - Pengguna mengetik nominal pada tabel Saldo Awal Perkiraan dan mengubah **Tanggal Saldo Awal** kapan saja—seluruh angka input tetap terjaga dan tidak tertimpa/reset.
     - Saat tombol **Ambil Saldo Dompet & Stok Saat Ini** ditekan, muncul modal konfirmasi bertema hijau tua yang menegaskan bahwa saldo berjalan detik ini akan ditarik dan menimpa seluruh angka input Saldo Awal Perkiraan yang sudah ada.
- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Mempertahankan 100% tampilan utilitas akuntansi iPos 5 yang sudah ada.
  - *Color Palette & Mood*: Hijau tua khas EraPOS (`#1B5E20` / `#14532d`) untuk header, tombol utama, dan modal; warna aksen amber (`amber-50` / `amber-700`) untuk penanda Mode Edit & peringatan kronologis; warna merah (`red-700` / `red-800`) untuk konfirmasi hapus dan status tekor.
  - *Typography & Layout*: Tata letak tabel, lebar kolom resizable, ukuran font, serta alur cetak/unduh PDF dipertahankan persis seperti semula tanpa perubahan gaya.
- **Interactive Feedback**:
  - Banner Mode Edit menampilkan informasi bahwa `Saldo Sistem` terkunci pada nilai historis dokumen asli beserta penanda tanggal transaksi.
  - Toast notifikasi informatif muncul setelah simpan perubahan, hapus, atau pemuatan saldo awal dikonfirmasi.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 (Perhitungan Selisih & Mutasi Saldo Kronologis pada Edit Opname)**:
  - *Chosen Approach*: Mengganti logika penimpaan langsung saldo dompet (`wallet = actualBalance`) saat Edit dengan mekanisme **selisih delta (`delta = newDiff - oldDiff`)**, di mana `newDiff = actualBalance - lockedHistoricalSystemBalance`.
  - *Why*: Menimpa saldo dompet langsung dengan `actualBalance` lampau akan menghapus seluruh transaksi penjualan, pembelian, PPOB, dan mutasi kas yang terjadi setelah opname tersebut. Pergeseran berbasis `delta` memastikan saldo dompet berjalan saat ini dan saldo berjalan pada **Riwayat Sumber Dana** tetap sinkron secara kronologis.
  - *Alternatives Considered*: Menghitung ulang seluruh transaksi dari nol untuk menimpa saldo live — ditolak karena berisiko menyentuh asumsi saldo awal lama dan jauh lebih rentan terhadap perubahan histori.
- **Decision 2 (Rekonstruksi Snapshot untuk Riwayat Opname Lama)**:
  - *Chosen Approach*: Menyimpan peta snapshot seluruh akun (`systemSnapshots`) pada setiap opname baru. Untuk record lama yang belum memilikinya, nilai `systemBalance` yang sudah tercatat pada baris dokumen langsung dikunci; untuk akun yang belum tercatat pada record lama, saldo historis pada waktu opname direkonstruksi dari posisi saldo berjalan dikurangi mutasi kas setelah timestamp opname tersebut.
  - *Why*: Menjamin konsistensi antara dokumen lama dan baru tanpa memerlukan migrasi data destruktif.
- **Decision 3 (Isolasi Penuh Modul FIFO, Layer Batch Stok, dan HPP)**:
  - *Chosen Approach*: Seluruh perubahan hanya menyentuh lapisan akuntansi kas/dompet (Opname Dana & form Saldo Awal Perkiraan). Fungsi `getTotalPhysicalStockAssetValue` hanya dibaca secara *read-only* ketika pengguna secara eksplisit mengonfirmasi tombol **Ambil Saldo Dompet & Stok Saat Ini**, sama seperti perilaku sebelumnya.
  - *Why*: Memenuhi aturan mutlak untuk tidak mengubah logika stok barang, batch layer FIFO, HPP, maupun mutasi persediaan di seluruh aplikasi.

---

## 4. Technical Architecture & Data Strategy

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         ANTARMUKA PENGGUNA (UI)                           │
├─────────────────────────────────────┬─────────────────────────────────────┤
│   Opname Dana (Desktop & Mobile)    │      Saldo Awal Perkiraan           │
│                                     │                                     │
│  [Klik Edit/Hapus pada OPD Lama]    │  [Ubah Tanggal Saldo Awal]          │
│         │                           │         │                           │
│         ▼                           │         ▼                           │
│  Cek Kronologi (Opname/Tx Baru?)    │  Update state.saDate SAJA           │
│    ├─ Ya ─► Modal Peringatan Tegas  │  (Nominal draft tetap aman)         │
│    └─ Tdk ─► Lanjut Edit / Hapus    │                                     │
│         │                           │  [Klik Ambil Saldo Dompet & Stok]   │
│         ▼                           │         │                           │
│  Mode Edit:                         │         ▼                           │
│   • Saldo Sistem = Snapshot Terkunci│  Modal Konfirmasi Peringatan Tegas  │
│   • Selisih = Aktual - Saldo Sistem │    ├─ Batal ─► Draft tidak berubah  │
│   • Simpan ─► Delta = NewDiff-OldDiff│    └─ Ya    ─► Timpa draft live    │
└──────────────────┬──────────────────┴──────────────────┬──────────────────┘
                   │                                     │
                   ▼                                     ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                    STORE AKUNTANSI & SINKRONISASI KAS                     │
│                                                                           │
│  • Simpan/Edit Opname:                                                    │
│    1. Kunci `systemSnapshots` & `systemBalance` per baris akun            │
│    2. Terapkan pergeseran saldo dompet = `currentWallet - oldDiff + newDiff`│
│    3. Perbarui jurnal `JRN-OPD-...` sesuai `newDiff` terbaru              │
│    4. Laporan Riwayat Sumber Dana membaca saldo & jurnal secara sinkron   │
│                                                                           │
│  • Simpan Saldo Awal:                                                     │
│    1. Terapkan `saDate` ke `0001/SA/UTM` & `openingBalances.date`         │
│                                                                           │
│  [ZONA TERISOLASI - TIDAK DISENTUH]: FIFO Engine, Batch Layers, HPP, Stok │
└───────────────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - **Record `fundOpnames`**: Ditambah properti `systemSnapshots` (peta `{ [accountCode]: systemBalance }` untuk seluruh akun kas/bank/server pada saat opname disimpan) serta mempertahankan `systemBalance`, `actualBalance`, dan `difference` pada `lines` dan `checkedLines` agar nilai `saldo_sistem` historis terkunci permanen.
  - **State Form Opname (Desktop & Mobile)**: Menyimpan `lockedSystemBalances` aktif selama Mode Edit dan state modal peringatan kronologis (`chronologyWarning`) untuk aksi Edit maupun Hapus.
  - **State Form Saldo Awal Perkiraan**: Menyimpan `confirmPullOpen` untuk modal konfirmasi penarikan saldo dompet & stok live, sementara `state.saDate` dan `state.saDraft` terpisah sepenuhnya sehingga perubahan tanggal tidak mereset nominal draft.
- **Interactive Component & State Mapping**:
  - **Pemeriksa Kronologi (`getOpnameChronologyImpact`)**: Membandingkan timestamp opname target terhadap opname lain dan mutasi sumber dana (`collectCashMovements` / transaksi terkait), menghasilkan ringkasan jumlah opname dan transaksi yang terjadi setelahnya untuk ditampilkan pada modal peringatan Edit/Hapus.
  - **Penghitung Saldo Sistem Terkunci (`resolveHistoricalOpnameSystemBalance`)**: Dalam Mode Edit, membaca prioritas dari `systemSnapshots[code]` -> `checkedLines`/`lines[code].systemBalance` -> rekonstruksi kronologis mutasi kas historis hingga waktu dokumen.
  - **Eksekusi Simpan Edit (`saveFundOpname`)**: Menghitung `oldDiff` dan `newDiff` per akun, menggeser saldo dompet dengan rumus `currentWallet - oldDiff + newDiff`, serta memperbarui jurnal `JRN-OPD-...` tanpa menimpa mutasi transaksi setelahnya.
