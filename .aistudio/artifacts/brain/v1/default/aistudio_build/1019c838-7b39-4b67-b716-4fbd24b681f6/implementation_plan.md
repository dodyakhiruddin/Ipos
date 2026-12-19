# Penyempurnaan Modul Akuntansi — Opname Sumber Dana (OPD)

Menyempurnakan alur kerja **Opname Sumber Dana** (`OPD`) pada tampilan Desktop Akuntansi maupun Mobile PPOB dengan menjadikan kolom **Keterangan** bersifat opsional (berisi nilai default otomatis saat dikosongkan) serta menambahkan fitur **Edit** dan **Hapus** pada tab **Riwayat Opname Dana** yang membatalkan jurnal penyesuaian dan mutasi sumber dana lama secara bersih sebelum menerapkan penyesuaian baru.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Seluruh keputusan desain dan perilaku utama di bawah ini telah dikonfirmasi dan akan menjadi acuan implementasi. Tidak ada perubahan pada modul FIFO, HPP, Stok Awal, Opname Persediaan Barang, maupun transaksi kasir/pembelian.

- **Confirmed Decision 1 (Cakupan Platform)**: Penyempurnaan diterapkan secara seragam pada tampilan **Desktop Akuntansi (`Opname Sumber Dana`)** dan tampilan **Mobile PPOB (`Opname Saldo`)** agar aturan validasi, format keterangan otomatis, serta alur Edit & Hapus konsisten di seluruh aplikasi.
- **Confirmed Decision 2 (Nomor Referensi pada Mode Edit)**: Saat mengedit sesi opname dari riwayat (misalnya `OPD-20261212-001`), kolom **Nomor Referensi** dipertahankan sesuai referensi aslinya dan dikunci (*read-only*) selama mode Edit agar keterlacakan nomor dokumen tetap terjaga.
- **Confirmed Decision 3 (Konfirmasi Penghapusan Riwayat)**: Ketika pengguna menekan tombol **Hapus** pada baris riwayat, sistem menampilkan **modal konfirmasi detail** yang memuat nomor referensi, nomor jurnal penyesuaian yang akan dibatalkan (`4-900` / `5-900`), serta rincian pemulihan saldo masing-masing akun sumber dana sebelum eksekusi.

---

## 1. Overview & Core Concept

- **What It Does**:
  1. Menghilangkan kewajiban mengisi kolom **Keterangan** pada setiap baris akun yang memiliki selisih (`Selisih ≠ 0`). Bila dikosongkan, sistem otomatis mengisi keterangan berformat *"Penyesuaian Opname Harian - [Nama Sumber Dana]"* ke dalam baris riwayat opname, memo jurnal penyesuaian (`4-900` / `5-900`), serta catatan mutasi **Riwayat Sumber Dana**.
  2. Membuka kemampuan **Edit** dan **Hapus** pada tab **Riwayat Opname Dana** dengan jaminan integritas akuntansi: setiap aksi Edit maupun Hapus membatalkan terlebih dahulu dampak saldo sumber dana (`difference`) dan jurnal penyesuaian lama sebelum menghitung ulang atau mengembalikan saldo sistem.
- **Target Audience / Persona**: Pemilik toko, kasir senior, dan staf admin keuangan yang melakukan rekonsiliasi saldo Kas Tunai, Rekening Bank/M-Banking, serta Server Pulsa/PPOB secara harian melalui desktop maupun perangkat mobile.
- **Key Value**: Mempercepat pencatatan opname harian saat selisih bersifat rutin tanpa terhambat validasi berulang, sekaligus memungkinkan koreksi kesalahan input opname historis tanpa menyebabkan saldo sumber dana atau laba/rugi selisih (`4-900` / `5-900`) terhitung ganda (*double*).

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Alur Keterangan Opsional (Mode Baru & Mode Edit)**:
   - Pengguna mengisi angka **Saldo Aktual** pada Lembar Kerja Opname (Desktop) atau kartu akun (Mobile).
   - Kolom/input keterangan menampilkan placeholder **"Catatan (opsional)"** baik saat sesuai maupun saat terdapat `Selisih ≠ 0`, tanpa penanda error merah atau blokir saat tombol **Simpan & Sesuaikan Saldo** ditekan.
   - Pada modal konfirmasi sebelum simpan, baris dengan keterangan kosong menampilkan pratinjau keterangan otomatis *"Penyesuaian Opname Harian - [Nama Sumber Dana]"* agar pengguna melihat persis teks yang akan masuk ke jurnal dan mutasi.
2. **Alur Edit Sesi Opname dari Riwayat**:
   - Pada tab **Riwayat Opname Dana**, setiap baris referensi menampilkan tombol **Edit** dan **Hapus** di samping **Detail**, **Cetak**, dan **PDF**.
   - Menekan **Edit** memindahkan pengguna ke tab **Lembar Kerja Opname** dalam **Mode Edit** (ditandai banner status edit yang informatif beserta tombol **Batal Edit**), memuat kembali **Tanggal & Jam**, **No. Referensi** (terkunci), angka **Saldo Aktual**, dan **Keterangan** dari sesi yang dipilih.
   - Pada Mode Edit, kolom **Saldo Sistem** untuk setiap akun yang masuk dalam sesi lama ditampilkan sebagai saldo sebelum penyesuaian sesi tersebut diterapkan (*saldo bersih tanpa efek opname lama*), sehingga **Selisih** langsung mencerminkan perbandingan yang akurat terhadap **Saldo Aktual** baru.
   - Menekan **Simpan & Sesuaikan Saldo** (atau **Simpan Perubahan Opname**) membuka modal konfirmasi penyesuaian ulang; setelah disetujui, sistem membatalkan jurnal & mutasi lama lalu mencatat hasil opname yang diperbarui.
3. **Alur Hapus Sesi Opname dari Riwayat**:
   - Menekan **Hapus** pada baris riwayat membuka modal konfirmasi (Desktop modal / Mobile bottom-sheet) yang merinci nomor referensi `OPD-...`, nomor jurnal `JRN-OPD-...` yang akan dihapus, dan pemulihan saldo tiap akun sumber dana.
   - Setelah dikonfirmasi, catatan opname, jurnal penyesuaian (`4-900` / `5-900`), dan entri mutasinya pada **Riwayat Sumber Dana** dihapus, serta saldo sumber dana dikembalikan sebesar lawan selisih sesi tersebut.

### Visual Identity & Theme

- **Aesthetic Direction**: Mempertahankan identitas visual asli aplikasi — gaya tabel akuntansi padat IPOS5 bernuansa hijau hutan (`#14532d`, `#ecfdf5`) dengan garis batas tegas pada Desktop, serta kartu sentuh bersudut lembut (`rounded-2xl`, `#113f22`) dan *bottom-sheet* pada Mobile PPOB.
- **Color Palette & State Signaling**:
  - Warna dominan netral putih (`#ffffff`) dan abu-abu batu (`#f8fafc`), aksen hijau utama untuk aksi simpan/konfirmasi, aksen amber (`#b45309` / `#fef3c7`) untuk banner indikator **Mode Edit** dan tombol **Edit**, serta merah (`#b91c1c` / `#fef2f2`) yang selalu dipasangkan dengan teks/ikon eksplisit untuk tombol **Hapus** dan selisih tekor.
- **Typography & Tabular Discipline**: Seluruh angka saldo sistem, saldo aktual, dan selisih tetap menggunakan `font-mono tabular-nums` rata kanan agar kolom nominal sejajar vertikal tanpa pergeseran (*layout jitter*).
- **Touch Target & Density**:
  - Desktop: Tombol aksi tabel (`Detail`, `Edit`, `Hapus`, `Cetak`, `PDF`) dikemas ringkas dalam satu baris (`whitespace-nowrap shrink-0`) tanpa membungkus baris ke dua baris teks.
  - Mobile: Tombol aksi kartu riwayat dan *bottom-sheet* konfirmasi menjaga tinggi minimum sentuh `40px–44px` agar nyaman dioperasikan satu tangan.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Pembalikan Selisih Secara Diferensial (`wallet - oldDifference`) vs. Menimpa Saldo Historis**:
  - *Chosen Approach*: Saat menghapus atau mengganti sesi opname lama, saldo setiap akun pada penyimpanan dompet dipulihkan dengan rumus `saldoSaatIni - oldLine.difference`, bukan menimpa dengan `oldLine.systemBalance`.
  - *Why*: Jika ada transaksi kasir, transfer, atau mutasi lain yang terjadi *setelah* sesi opname disimpan, menimpa balik dengan `systemBalance` historis akan menghilangkan mutasi setelahnya. Mengurangkan `oldLine.difference` membatalkan murni efek penyesuaian opname tersebut secara matematis sehingga transaksi setelahnya tetap utuh.
  - *Alternatives Considered*: Mengunci agar hanya opname terakhir yang bisa diedit/hapus atau menimpa saldo mentah; ditolak karena membatasi koreksi riwayat dan berisiko merusak saldo berjalan jika sudah ada transaksi lanjutan.

- **Decision 2 — Penggantian Bersih (Atomic Reverse + Re-Post) pada Mode Edit**:
  - *Chosen Approach*: Menyimpan hasil Edit melalui satu operasi transaksi logika di store akuntansi: memvalidasi periode tutup buku (baik tanggal lama maupun tanggal baru), membalik dampak saldo dompet lama, menghapus entri jurnal penyesuaian lama (`JRN-OPD-...`) beserta catatan riwayat opname lama, kemudian menghitung ulang `systemBalance`, `difference`, jurnal baru, dan memperbarui saldo dompet serta catatan riwayat dengan referensi yang sama.
  - *Why*: Menjamin **Riwayat Sumber Dana** (yang membaca langsung dari daftar jurnal penyesuaian) dan laporan Laba/Rugi (`4-900` / `5-900`) tidak pernah memiliki duplikasi jurnal maupun selisih ganda.
  - *Alternatives Considered*: Membuat jurnal pembalik (*reversing entry*) terpisah yang menumpuk di riwayat; ditolak karena permintaan pengguna menghendaki jurnal dan mutasi lama dibatalkan/dihapus dan diganti hasil baru agar riwayat tetap bersih.

- **Decision 3 — Keterangan Default Diisi pada Lapisan Store & Tampilan Pratinjau**:
  - *Chosen Approach*: Keterangan kosong tetap diperbolehkan di input UI (tersimpan sebagai string kosong di draft selama mengetik), dan bila kosong saat dikonfirmasi/disimpan, format *"Penyesuaian Opname Harian - [Nama Sumber Dana]"* diterapkan secara terpusat di fungsi simpan store maupun ditampilkan di pratinjau modal konfirmasi.
  - *Why*: Mengikuti kaidah pemisahan data input dan nilai bawaan sistem — pengguna tidak terganggu saat mengedit draft, namun hasil tersimpan pada record opname, baris jurnal (`memo`), dan Riwayat Sumber Dana selalu konsisten baik dipanggil dari Desktop maupun Mobile.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Flow

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         UI LAYER (Desktop & Mobile)                       │
│                                                                           │
│  ┌─────────────────────────────────┐  ┌────────────────────────────────┐  │
│  │  Desktop: Akuntansi OpnameDana  │  │  Mobile: PPOB Opname Saldo     │  │
│  │  - Placeholder: "Catatan        │  │  - Placeholder: "Catatan       │  │
│  │    (opsional)"                  │  │    (opsional)"                 │  │
│  │  - Banner Mode Edit + Ref Lock  │  │  - Banner Mode Edit + Ref Lock │  │
│  │  - Tab Riwayat: Detail, Edit,   │  │  - Kartu Riwayat: Detail,      │  │
│  │    Hapus, Cetak, PDF            │  │    Edit, Hapus, Cetak, PDF     │  │
│  │  - Modal Konfirmasi Simpan/Hapus│  │  - Bottom-Sheet Simpan/Hapus   │  │
│  └───────────────┬─────────────────┘  └───────────────┬────────────────┘  │
└──────────────────┼────────────────────────────────────┼───────────────────┘
                   │                                    │
                   ▼                                    ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                      ACCOUNTING STORE (OPD Engine)                        │
│                                                                           │
│  saveFundOpname({ ..., editingRecordId })                                 │
│    ├─ Jika editingRecordId ada:                                           │
│    │    1. Cek periode akuntansi terbuka (tanggal lama & baru)            │
│    │    2. Panggil reverseOpnameEffects(oldRecord):                       │
│    │       - Pulihkan wallets[wid] -= oldLine.difference                  │
│    │       - Hapus jurnal lama (sourceRef / noTransaksi === oldRef)       │
│    ├─ Hitung ulang liveBalance, difference, & default note:               │
│    │    note || "Penyesuaian Opname Harian - [Nama Sumber Dana]"          │
│    ├─ Set wallets[wid] = actualBalance & buat jurnal baru (4-900 / 5-900) │
│    └─ Perbarui entri pada appState.fundOpnames & persistAndSyncModules()  │
│                                                                           │
│  deleteFundOpname(recordId)                                               │
│    ├─ Cek periode akuntansi terbuka untuk tanggal record                  │
│    ├─ Pulihkan wallets[wid] -= line.difference                            │
│    ├─ Hapus jurnal terkait di appState.accountingJournals                 │
│    └─ Hapus record di appState.fundOpnames & persistAndSyncModules()      │
└──────────────────┬────────────────────────────────────────────────────────┘
                   │
                   ▼
┌───────────────────────────────────────────────────────────────────────────┐
│               READ-ONLY CONSUMERS & ISOLATION BOUNDARY                    │
│                                                                           │
│  • Laporan Riwayat Sumber Dana -> Membaca accountingJournals secara live  │
│    (jurnal OPD lama otomatis hilang saat dihapus/diganti)                 │
│  • Laba/Rugi & Buku Besar (4-900 / 5-900) -> Membaca accountingJournals   │
│                                                                           │
│  [ISOLATED / TIDAK DISENTUH]                                              │
│  ✕ FIFO Engine / Stock Layers / HPP / Stok Awal / Opname Barang / POS     │
└───────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **State Lembar Kerja (`OpnameDana` Desktop & `mobileOpname` Mobile)**:
  - Menambahkan penanda `editingRecordId` (string ID/ref sesi yang sedang diedit, kosong bila membuat baru) serta `deleteRecordId` (ID sesi yang sedang menunggu konfirmasi hapus).
  - Saat masuk Mode Edit, `drafts` diisi dari `checkedLines` (atau `lines` bila data lama tidak memiliki `checkedLines`) menggunakan nilai angka terformat untuk `actualRaw` dan string asli untuk `note`.
  - Nilai pembanding `Saldo Sistem` pada Mode Edit dihitung sebagai `acc.balance - oldDiff` (di mana `oldDiff` berasal dari `lines` sesi yang sedang diedit untuk akun terkait) agar tampilan selisih di lembar kerja konsisten sebelum maupun sesudah perubahan angka aktual.
- **Record `fundOpnames` & `accountingJournals`**:
  - Mempertahankan struktur JSON yang sudah ada pada `appState.fundOpnames` dan `appState.accountingJournals` (`noTransaksi`, `sourceRef`, `subType: 'OPNAME_SUMBER_DANA'`, `isOpnameAdjustment: true`).
  - Menambahkan metadata opsional `updatedAt` dan `updatedBy` pada record opname hasil Edit tanpa mengubah skema inti sehingga kompatibel penuh dengan data JSON lama.

### Interactive Component & State Mapping

- **Input Keterangan (`onNoteInput` / `onMobileOpnameNoteInput`)**: Menghapus toggle class merah (`border-red-500 bg-red-50/60`), menghapus perhitungan `missingNoteCount` pada ringkasan, serta menyeragamkan placeholder menjadi `"Catatan (opsional)"`.
- **Validasi Simpan (`requestSaveConfirmation` / `requestMobileOpnameSave`)**: Hanya mewajibkan minimal 1 akun memiliki `Selisih ≠ 0`; tidak lagi memblokir penyimpanan ketika `note` kosong. Jika `note` kosong, label keterangan otomatis `"Penyesuaian Opname Harian - [Nama Sumber Dana]"` ditampilkan di modal konfirmasi dan dikirim ke store.
- **Aksi Riwayat (`startEditHistory`, `cancelEditMode`, `requestDeleteHistory`, `executeConfirmedDelete`)**:
  - `startEditHistory(id)` mengambil record dari `getFundOpnameHistory()`, memvalidasi hak akses `wallet.manage` (atau `ADMIN`), memuat header (`dateTime`, `refNo`, `editingRecordId`) dan `drafts`, menutup modal detail jika terbuka, lalu mengaktifkan sub-tab Lembar Kerja.
  - `cancelEditMode()` mengosongkan `editingRecordId` dan `drafts` serta mereset header ke sesi opname baru.
  - `requestDeleteHistory(id)` memvalidasi hak akses, lalu membuka modal konfirmasi hapus berisi dampak akun dan jurnal; `executeConfirmedDelete()` memanggil `deleteFundOpname(id)` di store, merender ulang modul Akuntansi & PPOB, dan menampilkan notifikasi sukses/gagal (termasuk jika periode sudah Tutup Buku).

### Strict Isolation Guarantee

- Seluruh perubahan hanya menyentuh logika dan tampilan **Opname Sumber Dana** pada store akuntansi serta antarmuka Desktop Akuntansi dan Mobile PPOB.
- Tidak ada modifikasi apa pun terhadap `CascadeEngine`, `FifoEngine`, `PersediaanStore`, `server.js` FIFO engine, data `fifo`, `stockOpnames`, `stockIns`, `stockOuts`, `salesOrders`, `purchaseRecords`, maupun saldo awal barang di file JSON.
