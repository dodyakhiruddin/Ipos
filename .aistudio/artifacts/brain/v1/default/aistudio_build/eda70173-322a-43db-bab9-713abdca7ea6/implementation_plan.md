# Edit & Auto Update Transaksi (Cascade Recalculation) ala IPOS 5

Menghadirkan kemampuan edit dan hapus bebas hambatan pada dokumen stok masuk (**Pembelian**, **Perakitan Voucher**, dan **Perakitan Perdana**) meskipun layer FIFO-nya sudah terpakai transaksi keluar, lengkap dengan proses hitung ulang kronologis otomatis (*Cascade Update*), modal progres `"Update Transaksi: [Nomor Nota]"`, serta *snapshot & rollback* otomatis jika terjadi stok minus.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Keputusan berikut telah dikonfirmasi pada tahap klarifikasi dan menjadi acuan mutlak selama implementasi:

- **Hapus Dokumen Terpakai**: Menghapus dokumen Pembelian atau Perakitan yang layer FIFO-nya sudah terpakai akan langsung menjalankan *Cascade Update* (dan otomatis *rollback* jika stok transaksi berikutnya menjadi minus).
- **Aturan Stok Minus Saat Cascade**: Meskipun pengaturan *"Izinkan Stok Minus"* di toko sedang aktif, proses *Cascade Update* **tetap menolak dan melakukan rollback** apabila ada transaksi berikutnya yang stoknya kurang dari nol (`< 0`), demi menjaga integritas mutlak HPP dan layer FIFO.
- **Cakupan Transaksi Keluar yang Di-Replay**: Selain **Penjualan**, **Kasir Cepat**, dan **Perakitan berikutnya**, seluruh transaksi stok keluar lain yang terdampak setelah tanggal & jam nota yang diedit (termasuk **Retur Pembelian**, **Item Keluar**, **Stok Opname kurang**, dan **Pemakaian Sparepart Service**) ikut dihitung ulang secara kronologis.

---

## 1. Overview & Core Concept

- **What It Does**:
  - Membuka kunci edit/hapus pada seluruh baris barang maupun header dokumen **Pembelian**, **Perakitan Voucher**, dan **Perakitan Perdana** yang layer FIFO-nya sudah terpakai (kecuali jika dokumen berada pada periode **Tutup Buku Bulanan**).
  - Saat user menekan **Simpan [F11]** pada editan atau melakukan hapus dokumen, sistem langsung memicu **Cascade Update** secara otomatis tanpa dialog konfirmasi *Ya/Tidak*.
  - Selama pemrosesan, UI menampilkan **Modal Progress Bar** bergaya IPOS 5 dengan teks dinamis `Update Transaksi: [Nomor Nota]` untuk setiap transaksi terdampak secara kronologis.
  - Seluruh perhitungan FIFO, HPP, kartu stok, saldo kas/bank/deposit, utang/piutang, dan jurnal akuntansi dihitung ulang berurutan menggunakan fungsi existing di mesin FIFO server tanpa mengubah rumus inti FIFO maupun struktur jurnal akuntansi dan tanpa mereset data tenant yang ada.
- **Target Audience / Persona**: Admin Gudang, Staf Pembelian, dan Operator Perakitan Voucher/Perdana yang perlu mengoreksi kesalahan input harga beli, biaya inject, diskon, tanggal/jam, atau kuantitas pada faktur lama tanpa harus menghapus seluruh penjualan sesudahnya secara manual.
- **Key Value**: Menghilangkan kebuntuan operasional akibat kunci FIFO (*"sudah terpakai transaksi keluar"*), memastikan HPP dan laba kotor historis tetap akurat 100%, serta melindungi database dari kerusakan melalui *in-memory snapshot & automatic rollback*.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Edit Pembelian / Perakitan (Langsung Simpan [F11])**:
   - User membuka faktur Pembelian atau nota Perakitan Voucher/Perdana lama yang sebagian/seluruh stoknya sudah terjual atau dirakit ulang.
   - Seluruh kolom (Kode Barang, Qty, Harga Beli / Biaya Inject, Diskon, Tanggal & Jam, Supplier/Dompet) kini dapat diubah dan baris dapat dihapus/ditambah tanpa pemblokiran FIFO.
   - User menekan **Simpan [F11]**.
   - Tanpa popup konfirmasi *Ya/Tidak*, sistem langsung membuat cadangan penuh di memori, menampilkan **Modal Progress Bar** (`Update Transaksi: [Nomor Nota]`), menjalankan rekalkulasi kronologis, lalu menutup modal dan menampilkan toast sukses beserta ringkasan jumlah transaksi yang diperbarui.
2. **Hapus Pembelian / Perakitan**:
   - User memilih faktur Pembelian atau nota Perakitan dan menekan Hapus.
   - Jika layer sudah terpakai, sistem langsung menjalankan *Cascade Update* untuk menguji apakah stok transaksi berikutnya masih mencukupi dari layer lain yang tersedia.
   - Jika mencukupi, transaksi berikutnya otomatis ter-update ke layer baru; jika tidak mencukupi (`< 0`), seluruh perubahan dibatalkan otomatis.
3. **Rollback Otomatis Saat Stok Minus atau Error**:
   - Jika pada transaksi ke-$k$ (misalnya `JLN-20261201-004`) stok item menjadi `< 0` atau melewati batas periode tertutup, proses berhenti seketika.
   - Sistem memulihkan seluruh state klien dan state FIFO server dari *snapshot*, menutup modal progres, dan menampilkan dialog peringatan yang menyebutkan nomor nota serta item penyebab minus.

### Visual Identity & Modal Progress Bar (IPOS 5 Enterprise Dashboard Style)

- **Aesthetic Direction**: Utilitarian enterprise SaaS desktop (*high-density clarity*), menyatu dengan desain form transaksi dan dialog IPOS yang sudah ada.
- **Color Palette & Mood**:
  - Kanvas modal bersih putih (`#FFFFFF`) dengan border halus 1px (`#E2E8F0`), teks utama slate gelap (`#0F172A`), dan teks sekunder (`#475569`).
  - Aksen tunggal fokus pada progress bar menggunakan hijau khas IPOS/simpan (`#18492B` / `#16A34A`) dengan animasi lebar halus dan latar jalur netral (`#E2E8F0`).
  - Peringatan rollback menggunakan aksen merah error (`#DC2626`) dengan label teks eksplisit (bukan warna saja).
- **Typography & Hierarchy**:
  - Menggunakan pasangan font aplikasi saat ini (*Plus Jakarta Sans* / *DM Sans* untuk judul & status, serta `font-mono tabular-nums` untuk nomor nota, penghitung progres `12 / 48`, dan persentase `%`).
  - Zero-pill & anti-slop: tidak ada pill badge dekoratif, tidak ada pulsing dot, tidak ada border kiri tebal (`border-l-4`), tidak ada teks telemetry palsu.
- **Component Layout Modal Progress**:
  - Overlay non-dismissible (`backdrop-blur-[1px] bg-slate-900/40`) agar user tidak mengubah data saat replay berlangsung.
  - Judul singkat: `Memperbarui Transaksi Terdampak`.
  - Teks dinamis utama tepat di atas progress bar: **`Update Transaksi: [Nomor Nota]`** (font monospace tebal agar nomor nota tidak bergeser).
  - Progress bar tunggal + baris metadata teks polos di bawahnya: `Memproses 4 dari 18 transaksi · 22%` dengan angka `tabular-nums`.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Orchestrator Wrapper di Luar Rumus Inti Mesin FIFO**
  - *Chosen Approach*: Membuat modul orchestrator khusus (klien + endpoint wrapper snapshot/restore ringan di server) yang memanggil fungsi existing mesin FIFO secara berurutan (reverse dari transaksi terbaru ke terlama, simpan dokumen baru, lalu replay maju dari terlama ke terbaru).
  - *Why*: Memenuhi aturan mutlak untuk **tidak mengubah rumus inti perhitungan FIFO, metode penilaian HPP, maupun struktur jurnal akuntansi**, sekaligus tetap dapat memancarkan progres real-time per nomor nota ke UI.
  - *Alternatives Considered*: Menulis ulang logika replay monolitik di dalam endpoint batch server — ditolak karena berisiko menyentuh logika inti FIFO server dan menyulitkan tampilan progres per-nota secara real-time ala IPOS 5.

- **Decision 2: Dual Snapshot (Client Deep-Clone + Server FIFO State Snapshot)**
  - *Chosen Approach*: Sebelum *Cascade Update* dimulai, ambil *deep clone* penuh dari `appState` di memori klien DAN cadangan state FIFO server di memori server (melalui endpoint snapshot/restore sementara). Jika terjadi error atau stok `< 0` pada transaksi mana pun, kembalikan keduanya secara atomik.
  - *Why*: Fungsi FIFO existing langsung menulis perubahan ke file FIFO tenant pada setiap panggilan `consumeFifo` / `createStockLayer` / `reverseFifoDoc`. Tanpa snapshot sisi server, kegagalan di transaksi ke-10 akan meninggalkan file FIFO server dalam kondisi setengah ter-replay.
  - *Alternatives Considered*: Dry-run simulasi terpisah tanpa menyentuh server — ditolak karena berpotensi memicu divergensi logika dari fungsi existing server.

- **Decision 3: Penanganan Perakitan Berantai (Chained Assembly Replay)**
  - *Chosen Approach*: Memperlakukan **Perakitan Voucher** dan **Perakitan Perdana** sebagai node transaksi dua arah (*consume bahan baku* -> *bentuk layer barang jadi dengan HPP baru*) di dalam antrean replay kronologis.
  - *Why*: Jika Pembelian Kartu Perdana Zero/Voucher Zero diedit harganya, maka Perakitan berikutnya yang memakai bahan baku tersebut akan berubah HPP hasil rakitannya, dan Penjualan sesudah Perakitan tersebut otomatis mewarisi HPP baru tersebut.
  - *Alternatives Considered*: Hanya me-replay transaksi keluar `OUT` tanpa menghitung ulang HPP layer masuk dari Perakitan lanjutan — ditolak karena akan membuat HPP barang jadi rakitan dan laba penjualan menjadi usang.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                        UI LAYER (Pembelian & Perakitan)                  │
│  [Form Pembelian]   [Form Perakitan Voucher]   [Form Perakitan Perdana]  │
│        │                       │                          │              │
│        └───────────────┬───────┴──────────────────────────┘              │
│                        ▼ (Simpan [F11] / Hapus - Tanpa Konfirmasi)       │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │               Cascade Update Orchestrator (Client)                 │  │
│  │  1. Deep-Clone Snapshot (appState + FIFO Server Snapshot)          │  │
│  │  2. Kumpulkan & Urutkan Kronologis Semua Transaksi >= Cutoff Ts    │  │
│  │  3. Tampilkan Modal Progress Bar ("Update Transaksi: [Nomor Nota]")│  │
│  │  4. Unwind (Terbaru -> Terlama) via FifoEngine.reverseFifoDoc      │  │
│  │  5. Terapkan Perubahan Dokumen Induk (Pembelian / Perakitan)       │  │
│  │  6. Replay Maju (Terlama -> Terbaru) dengan allowNegative = false  │  │
│  │  7. Sukses -> Rekonsiliasi Saldo & Jurnal | Gagal -> Rollback Penuh│  │
│  └───────────────┬────────────────────────────────────────┬───────────┘  │
└──────────────────┼────────────────────────────────────────┼──────────────┘
                   │ HTTP /api/fifo/:tenantId/*             │ State Sync
                   ▼                                        ▼
┌──────────────────────────────────────┐  ┌────────────────────────────────┐
│   Server FIFO Wrapper & Endpoints    │  │  Tenant Data & Akuntansi Store │
│  - Snapshot & Restore State In-Mem   │  │  - items (stock, stockByLoc,   │
│  - Panggil Fungsi Existing:          │  │    cost), stockLedger          │
│    reverseFifoDoc, createStockLayer, │  │  - wallets, debtsReceivables   │
│    consumeFifo, recalculateItemFifo  │  │  - AccountingStore Journals    │
│  (Rumus Inti FIFO TIDAK DIUBAH)      │  │  (Histori .data/tenants aman)  │
└──────────────────────────────────────┘  └────────────────────────────────┘
```

### Data Model & Timeline Scope

- **Dokumen Pemicu (*Source Stock-In*)**:
  - `PEMBELIAN` (`purchaseRecords`): membentuk layer masuk, mengubah `wallets` (tunai) atau `debtsReceivables` (tempo `UTANG`), serta status pemenuhan PO (`poRef`).
  - `PERAKITAN VOUCHER` & `PERAKITAN PERDANA` (`voucherProductions`): memotong layer bahan baku (`PERAKITAN_KELUAR`), memotong saldo inject (`wallets`), dan membentuk layer barang jadi (`PERAKITAN_MASUK`) dengan HPP = `(HPP FIFO bahan baku + biaya inject netto) / qty`.
- **Dokumen Terdampak dalam Antrean Replay Kronologis** (seluruh transaksi di gudang/lokasi yang sama atau lintas transaksi dengan timestamp `>= min(oldTs, newTs)`):
  1. `PENJUALAN` & `KASIR CEPAT` (`transactions` dengan `module === 'POS'`): hitung ulang alokasi FIFO & HPP (`modal`, `profit`, `items[].cost`, `items[].totalHpp`, `items[].fifoAllocations`) tanpa mengubah harga jual ke pelanggan.
  2. `SERVICE` (`transactions` dengan `module === 'SERVICE'` yang memotong sparepart): hitung ulang alokasi FIFO & modal pemakaian sparepart.
  3. `PERAKITAN VOUCHER` & `PERAKITAN PERDANA` lanjutan (`voucherProductions`): hitung ulang pemakaian FIFO bahan baku, hitung ulang HPP barang jadi (`zeroCost`, `totalZeroCost`, `newHpp`, `totalModal`), lalu bentuk ulang layer barang jadi dengan HPP terbaru.
  4. `RETUR PEMBELIAN` (`purchaseReturns`): potong ulang layer FIFO barang yang diretur.
  5. `ITEM KELUAR` (`stockOuts`) & `STOK OPNAME` berselisih kurang (`stockOpnames`): potong ulang layer FIFO sesuai kuantitas keluar.
  6. Dokumen stok masuk sisipan di antara rentang waktu (seperti `PEMBELIAN` lain, `RETUR PENJUALAN`, `ITEM MASUK`, `STOK OPNAME` lebih) yang layer-nya sudah ada tetap berada pada posisi kronologisnya sehingga replay maju membaca urutan batch FIFO secara persis sesuai tanggal & jam.

### Langkah Teknis Eksekusi & Alur State

1. **Endpoint Wrapper Snapshot & Restore di Server FIFO**:
   - Tambahkan fungsi pembungkus non-intrusif di modul server FIFO + rute `/api/fifo/:tenantId/snapshot` (membuat dan mengembalikan salinan memori cadangan dengan ID token) dan `/api/fifo/:tenantId/restore-snapshot` (mengembalikan `.data/fifo/<tid>.json` beserta cache memori ke kondisi sebelum Cascade jika terjadi abort/error, lalu membersihkan snapshot).
   - Sama sekali **tidak menyentuh** logika `recalculateItemFifoInStore`, `createStockLayer`, `consumeFifo`, maupun rumus HPP di modul FIFO server.

2. **Pembukaan Kunci Edit & Hapus di UI**:
   - **Pembelian**: Hapus pemblokiran `buyFifoLocked` pada input kode barang, harga beli, potongan/diskon, qty minimal, hapus baris item, dan hapus faktur (`getPurchaseLockReason` hanya mengecek Tutup Buku Bulanan, bukan pemakaian layer).
   - **Perakitan Voucher & Perdana**: Hapus validasi penolakan stok terpakai pada `saveVoucherAssemblyEdit` dan `deleteVoucherAssemblyByIndex`; tetap pertahankan validasi **Tutup Buku Bulanan** serta validasi kelengkapan form (item, qty $\ge 1$, akun keluar).
   - Hilangkan dialog konfirmasi *Ya/Tidak* pada saat user menekan **Simpan [F11]** ketika mengedit Pembelian atau Perakitan agar langsung mengeksekusi *Cascade Update*.

3. **Mesin Cascade Update & Modal Progress Bar**:
   - Buat modul orchestrator `CascadeEngine` yang terhubung ke UI Modal Progress Bar (`Update Transaksi: [Nomor Nota]`).
   - **Fase Persiapan & Snapshot**:
     - Kunci interaksi UI dengan Modal Progress Bar.
     - Simpan deep clone penuh `appState` di memori klien dan panggil snapshot FIFO server.
   - **Fase Identifikasi & Pengurutan Kronologis**:
     - Hitung `cutoffTimestamp = min(oldTimestamp, newTimestamp)`.
     - Kumpulkan seluruh transaksi terdampak (`>= cutoffTimestamp`) beserta timestamp presisi (`date + time`), urutkan menaik secara kronologis *(FIFO timeline order)*.
     - Jika ada transaksi terdampak yang berada di bulan **Tutup Buku**, hentikan segera dan rollback.
   - **Fase Unwind (Reverse Terurut dari Terbaru ke Terlama)**:
     - Untuk setiap transaksi terdampak dari yang paling baru ke yang paling lama, panggil `FifoEngine.reverseFifoDoc(docNo, dir)` (`OUT` untuk penjualan/retur beli/item keluar/service; `BOTH` untuk perakitan). Karena dibalik dari yang paling baru, layer lebih lama otomatis pulih ke `qty_remaining === qty_in` sehingga `reverseFifoDoc` existing berjalan mulus tanpa error kunci.
     - Setelah semua transaksi sesudahnya ter-unwind, panggil `FifoEngine.reverseFifoDoc` untuk dokumen Pembelian (`IN`) atau Perakitan (`BOTH`) yang sedang diedit/dihapus.
   - **Fase Apply Dokumen Induk & Replay Kronologis**:
     - Terapkan hasil edit dokumen Pembelian (`createStockLayer` + update hutang/kas/PO) atau edit Perakitan (`consumeFifo` bahan baku dengan `allowNegative: false` + `createStockLayer` barang jadi + update kas inject), atau lewati jika mode Hapus.
     - Iterasi seluruh daftar transaksi terdampak secara kronologis dari paling awal hingga paling akhir:
       - Perbarui teks modal menjadi `Update Transaksi: [Nomor Nota]` dan persentase progress bar, beri jeda *animation frame* agar UI ter-render mulus.
       - Jalankan ulang pemotongan FIFO menggunakan `FifoEngine.consumeFifo` dengan `allowNegative: false` (selalu ketat `< 0` ditolak).
       - Untuk Perakitan lanjutan, hitung ulang HPP barang jadi dan panggil `FifoEngine.createStockLayer`.
       - Perbarui rincian `items[].cost`, `totalHpp`, `modal`, `profit`, serta catat ulang entri `stockLedger` (kartu stok) dengan saldo berjalan yang akurat.
   - **Fase Finalisasi atau Rollback Otomatis**:
     - **Jika berhasil semua**: Sinkronkan `items[].stock`, `items[].stockByLoc`, dan `items[].cost` dengan kondisi layer akhir FIFO; rapikan urutan kronologis `stockLedger` beserta saldo berjalannya; segarkan proyeksi jurnal di `AccountingStore` (dan sinkronkan jika ada jurnal tersimpan); panggil `saveAppState()` dan segarkan seluruh tabel/tampilan aktif.
     - **Jika terjadi stok `< 0` atau error apa pun**: Segera batalkan sisa antrean, pulihkan `appState` dari deep clone memori klien, panggil `/api/fifo/:tenantId/restore-snapshot` serta `FifoEngine.refreshMirrorFromLocalServer()`, tutup modal progress, dan tampilkan popup peringatan informatif berisi nomor nota & barang yang menyebabkan stok minus.
