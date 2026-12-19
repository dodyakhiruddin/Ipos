# Sistem Inventori & Akuntansi FIFO Ketat (Tahap 1: Pondasi Database, Mesin FIFO & Migrasi Stok Awal)

Rencana ini membangun pondasi mesin inventori metode **FIFO (First In, First Out)** berstandar Program Toko iPos 5 secara hibrida pada server lokal Laragon dan Supabase Cloud. Tahap 1 mencakup skema database beserta RPC atomik di Supabase, mesin FIFO lokal yang identik untuk operasi offline, migrasi otomatis stok awal barang yang sudah ada, serta aturan inti pembentukan dan pemotongan layer pada transaksi pembelian dan penjualan.

## User Review & Critical Decisions

> [!IMPORTANT]
> Seluruh keputusan arsitektur kunci berikut telah dikonfirmasi pada tahap klarifikasi dan menjadi acuan utama implementasi Tahap 1:

- **Pemisahan Layer Per Gudang**: Lapisan stok FIFO dipisahkan per kombinasi `tenant_id`, `item_code`, dan `warehouse_code` (default `UTM` untuk Gudang Utama, serta mendukung kode gudang lain pada data master gudang).
- **Isolasi Multi-Toko (`tenant_id`)**: Tabel `stock_layers`, `stock_layer_allocations`, dan `accounting_periods` di Supabase maupun penyimpanan lokal menyertakan `tenant_id` agar antar toko/database terisolasi penuh.
- **Kebijakan Pengaturan "Izinkan Stok Minus"**: Secara default penjualan ditolak jika total sisa layer di gudang tidak mencukupi. Jika pengaturan *Izinkan Stok Minus* diaktifkan dan stok layer habis, selisih minus sementara memakai harga beli terakhir item sebagai HPP estimasi dan ditandai sebagai porsi defisit untuk direkalkulasi otomatis saat stok baru masuk.
- **Alur Eksekusi Dual-Mode (Offline-First + Cloud Sync)**: Mesin FIFO berjalan secara penuh dan atomik di server lokal (`.data`) agar kasir tetap beroperasi saat internet mati, sementara saat mode Supabase aktif, mutasi dan rekalkulasi dieksekusi melalui PostgreSQL RPC (`rpc_consume_fifo` dan `rpc_recalculate_item_fifo`) serta disinkronkan dengan penyimpanan lokal.

---

## 1. Overview & Core Concept

- **Apa yang Dibangun**:
  1. **Skema Relasional & RPC FIFO di Supabase**: Tiga tabel inti (`stock_layers`, `stock_layer_allocations`, `accounting_periods`) dilengkapi fungsi PostgreSQL transaksional dengan row-locking `FOR UPDATE` serta prosedur rekalkulasi kronologis.
  2. **Mesin FIFO Lokal Identik**: Modul inventori FIFO di server lokal yang menyimpan data terstruktur di folder `.data` per tenant dengan logika pemecahan layer (*split layer*), validasi periode tutup buku, dan rekalkulasi yang 100% setara dengan RPC Supabase.
  3. **Migrasi Stok Awal Otomatis (`migrateExistingStockToFifo`)**: Utilitas idempoten sekali jalan yang membaca seluruh item dengan `stock > 0` yang belum memiliki `stock_layers`, lalu membentuk layer awal bertipe `SALDO_AWAL` per gudang menggunakan harga pokok terakhir barang.
  4. **Aturan Inti Transaksi Masuk & Keluar**: Pembelian, Saldo Awal, dan Retur Penjualan membentuk layer baru berurutan berdasarkan `trx_timestamp` (tanggal + jam lokal); Penjualan dan Item Keluar memotong layer tertua (`qty_remaining > 0`) dan memecah HPP (*split layer*) bila kuantitas melewati sisa layer pertama, lalu menyimpan rincian alokasi dan total HPP akurat ke detail transaksi.
- **Target Pengguna**: Pemilik toko, admin gudang, dan kasir pada aplikasi POS DONET CELL yang membutuhkan perhitungan HPP serta laba kotor akurat per batch harga beli, baik saat online maupun offline di Laragon.
- **Nilai Utama**: Menghilangkan distorsi HPP akibat perubahan harga beli supplier dari waktu ke waktu, menjaga kesesuaian nilai persediaan dengan kartu stok per gudang, serta mencegah manipulasi transaksi pada bulan yang sudah tutup buku.

---

## 2. User Experience & Visual Design

Tahap 1 berfokus pada pondasi mesin FIFO, skema data, dan aturan transaksi inti tanpa merombak tampilan utama yang sudah ada, dengan penyesuaian antarmuka minimal yang menyatu dengan tema desktop hijau-emas **DONET CELL iPos 5**:

- **Key User Flows**:
  1. **Migrasi Otomatis Saat Startup / Buka Database**: Ketika aplikasi memuat state tenant yang belum memiliki layer FIFO untuk item berstok `> 0`, sistem menjalankan `migrateExistingStockToFifo` secara otomatis (atau melalui tombol sinkronisasi manual di Pengaturan Akuntansi/Database) dengan notifikasi toast ringkas jumlah item & layer awal yang terbentuk.
  2. **Pengaturan "Izinkan Stok Minus"**: Tersedia toggle pengaturan di panel Pengaturan Umum / Akuntansi (default **Nonaktif**) yang mengontrol apakah kasir & faktur penjualan menolak transaksi ketika stok layer gudang habis atau mengizinkannya dengan pencatatan defisit sementara.
  3. **Transaksi Pembelian & Saldo Awal**: Saat faktur pembelian disimpan, setiap baris item mengonversi kuantitas ke satuan dasar terkecil, menghitung `unit_cost` per satuan dasar (memperhitungkan potongan/diskon item bila ada), lalu menambahkan layer baru di urutan kronologis `trx_timestamp`.
  4. **Transaksi Kasir & Faktur Penjualan**:
     - Sebelum transaksi disimpan, mesin FIFO mengecek kecukupan `SUM(qty_remaining)` pada gudang aktif serta status kunci `accounting_periods` untuk bulan/tahun tanggal transaksi.
     - Jika stok kurang dan *Izinkan Stok Minus* nonaktif, dialog peringatan iPos 5 muncul menampilkan sisa stok riil layer.
     - Jika valid, mesin memotong layer tertua secara berurutan, memecah baris alokasi jika melewati batas layer, menghitung `total_hpp` presisi (lalu `unit_cost` rata-rata tertimbang khusus baris penjualan tersebut), dan menyimpannya di detail item penjualan (`modal`, `profit`, serta referensi alokasi layer).
- **Visual Identity & Theme**: Tetap menggunakan gaya utilitas desktop korporat iPos 5 yang sudah terpasang (`#133b22` hijau tua, `#eab308` aksen emas, `#F4F9F6` latar workspace, tipografi `Inter` + angka tabular `JetBrains Mono`).
- **Interactive Feedback**: Dialog peringatan stok presisi, indikator kunci periode tutup buku saat tanggal transaksi masuk periode tertutup, dan badge/log ringkas hasil migrasi stok awal.

---

## 3. Key Product Decisions & Trade-Offs

- **Keputusan 1: Kuantitas Berbasis Satuan Dasar Terkecil (`base_qty`)**
  - *Pendekatan*: Seluruh `qty_in`, `qty_remaining`, `qty_taken`, dan `unit_cost` pada `stock_layers` maupun `stock_layer_allocations` selalu disimpan dalam satuan dasar terkecil (`NUMERIC(18, 4)` untuk qty, `NUMERIC(18, 2)` atau presisi tinggi untuk biaya/subtotal), dengan fungsi konversi `toBaseQty(qty, unit, item)` di sisi klien & server.
  - *Alasan*: Mendukung multi-satuan (misalnya beli 1 BOX isi 10 PCS, jual 3 PCS) tanpa pecahan layer yang tidak sinkron.
  - *Alternatif yang Ditolak*: Menyimpan layer dalam satuan transaksi campuran, karena akan menyebabkan kesalahan hitung HPP saat satuan beli berbeda dengan satuan jual.

- **Keputusan 2: Penguncian Row (`FOR UPDATE`) di Supabase + Serialized Lock Per Item-Gudang di Node.js**
  - *Pendekatan*: Di PostgreSQL, `rpc_consume_fifo` mengunci baris `stock_layers` kandidat dengan `SELECT ... FOR UPDATE` dalam satu transaksi database. Di `server.js`, antrean kunci in-memory per kunci `(tenantId, itemCode, warehouseCode)` memastikan dua kasir bersamaan tidak memotong layer yang sama secara paralel.
  - *Alasan*: Mencegah *race condition* atau pemotongan ganda (*double-spend*) pada layer yang sama saat beberapa terminal kasir melakukan checkout bersamaan.

- **Keputusan 3: Rekalkulasi Kronologis (`rpc_recalculate_item_fifo`)**
  - *Pendekatan*: Menyediakan prosedur rekalkulasi ulang seluruh mutasi masuk & keluar untuk kombinasi `(tenant_id, item_code, warehouse_code)` berdasarkan urutan `trx_timestamp` + urutan prioritas masuk sebelum keluar pada detik yang sama.
  - *Alasan*: Dibutuhkan untuk memperbaiki HPP sementara jika terjadi transaksi backdated (edit tanggal transaksi lama), edit/hapus faktur, atau pelunasan porsi *stok minus* ketika pembelian baru masuk.

- **Keputusan 4: Penanganan Periode Tutup Buku (`accounting_periods`)**
  - *Pendekatan*: Tabel `accounting_periods` menyimpan status `is_closed` per `(tenant_id, period_year, period_month)`. Setiap fungsi konsumsi maupun pembentukan layer memeriksa apakah bulan/tahun dari `trx_timestamp` sudah terkunci sebelum mengubah layer.
  - *Alasan*: Menjaga integritas laporan laba rugi dan neraca periode sebelumnya agar tidak berubah diam-diam oleh transaksi mundur.

---

## 4. Technical Architecture & Data Strategy

### Arsitektur Sistem Dual-Mode FIFO (Offline-First + Supabase Sync)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       APLIKASI POS (Browser Client)                     │
│  ┌──────────────┐   ┌──────────────────┐   ┌─────────────────────────┐  │
│  │ Kasir / Jual │   │ Pembelian / Masuk│   │ Migrasi & Pengaturan    │  │
│  └──────┬───────┘   └────────┬─────────┘   └────────────┬────────────┘  │
│         └────────────────────┼──────────────────────────┘               │
│                              ▼                                          │
│                   [ FIFO Client Adapter ]                               │
│         ┌────────────────────┴────────────────────┐                     │
│         │ Mode Lokal / Offline                    │ Mode Supabase Cloud │
└─────────┼─────────────────────────────────────────┼─────────────────────┘
          ▼                                         ▼
┌───────────────────────────────┐     ┌───────────────────────────────────┐
│  LOCAL SERVER (server.js)     │     │       SUPABASE POSTGRESQL         │
│  ┌─────────────────────────┐  │     │  ┌─────────────────────────────┐  │
│  │ Express FIFO Endpoints  │  │     │  │ RPC Atomik (FOR UPDATE)     │  │
│  │ + Item/Warehouse Mutex  │  │     │  │ - rpc_consume_fifo          │  │
│  └───────────┬─────────────┘  │     │  │ - rpc_create_stock_layer    │  │
│              ▼                │     │  │ - rpc_recalculate_item_fifo │  │
│  ┌─────────────────────────┐  │     │  └──────────────┬──────────────┘  │
│  │ FIFO Engine (Identik)   │  │     │                 ▼                 │
│  └───────────┬─────────────┘  │     │  ┌─────────────────────────────┐  │
│              ▼                │     │  │ Tabel Relasional + RLS      │  │
│  ┌─────────────────────────┐  │     │  │ - stock_layers              │  │
│  │ Penyimpanan Lokal .data │  │     │  │ - stock_layer_allocations   │  │
│  │ (per tenant JSON atomik)│  │     │  │ - accounting_periods        │  │
│  └─────────────────────────┘  │     │  └─────────────────────────────┘  │
└───────────────────────────────┘     └───────────────────────────────────┘
```

### Struktur Data & Relasi Entitas

1. **`stock_layers`** (Sumber Pertambahan Stok)
   - Kolom utama: `id` (UUID/BIGSERIAL PK), `tenant_id`, `item_code`, `warehouse_code` (default `'UTM'`), `source_type` (`'SALDO_AWAL' | 'PEMBELIAN' | 'RETUR_JUAL' | 'STOK_MASUK' | 'TRANSFER_MASUK' | 'OPNAME_PLUS'`), `source_doc_no`, `source_detail_id`, `trx_timestamp` (`TIMESTAMPTZ`), `qty_in` (`NUMERIC(18,4)`), `qty_remaining` (`NUMERIC(18,4)`), `unit_cost` (`NUMERIC(18,4)`), `created_at`.
   - Indeks utama: `(tenant_id, item_code, warehouse_code, trx_timestamp ASC, id ASC)` dengan partial index `WHERE qty_remaining > 0` untuk pencarian layer tertua super cepat.

2. **`stock_layer_allocations`** (Jejak Pemotongan & Pemecahan HPP)
   - Kolom utama: `id` (UUID/BIGSERIAL PK), `tenant_id`, `layer_id` (FK nullable ke `stock_layers.id` — `NULL` hanya untuk porsi defisit saat *Izinkan Stok Minus* aktif), `item_code`, `warehouse_code`, `out_type` (`'PENJUALAN' | 'RETUR_BELI' | 'STOK_KELUAR' | 'TRANSFER_KELUAR' | 'OPNAME_MINUS'`), `out_doc_no`, `out_detail_id`, `trx_timestamp` (`TIMESTAMPTZ`), `qty_taken` (`NUMERIC(18,4)`), `unit_cost` (`NUMERIC(18,4)`), `subtotal_hpp` (`NUMERIC(18,4)`), `is_deficit` (`BOOLEAN DEFAULT FALSE`), `created_at`.
   - Indeks utama: `(tenant_id, out_doc_no, out_detail_id)` dan `(tenant_id, item_code, warehouse_code, trx_timestamp ASC)`.

3. **`accounting_periods`** (Penguncian Periode Tutup Buku Bulanan)
   - Kolom utama: `id`, `tenant_id`, `period_month` (1–12), `period_year`, `is_closed` (`BOOLEAN DEFAULT FALSE`), `closed_at` (`TIMESTAMPTZ`), `closed_by`.
   - Constraint unik: `UNIQUE (tenant_id, period_year, period_month)`.

4. **Penyimpanan Lokal Terstruktur di `.data`**
   - Di server lokal Node.js, setiap tenant menyimpan ledger FIFO terisolasi bersama mekanisme penulisan atomik (*write-temp + rename*) yang sudah digunakan oleh `server.js`, mencerminkan tiga koleksi identik (`stock_layers`, `stock_layer_allocations`, `accounting_periods`) agar mudah disinkronkan saat koneksi Supabase kembali online.

### Alur Algoritma Inti Mesin FIFO

1. **Alur Barang Masuk (`createStockLayer`)**:
   - Validasi periode `accounting_periods` (`is_closed === false`).
   - Konversi kuantitas transaksi ke satuan dasar terkecil dan hitung `unit_cost` per satuan dasar.
   - Sisipkan record baru ke `stock_layers` dengan `qty_remaining = qty_in`.
   - Jika terdapat alokasi berstatus `is_deficit = true` untuk `(tenant_id, item_code, warehouse_code)` atau tanggal transaksi lebih awal daripada mutasi keluar yang sudah ada, jalankan `recalculateItemFifo` secara otomatis agar alokasi dan HPP tersinkron rapi.

2. **Alur Barang Keluar (`consumeFifo`)**:
   - Validasi periode `accounting_periods` (`is_closed === false`).
   - Ambil seluruh layer aktif (`qty_remaining > 0`) untuk `(tenant_id, item_code, warehouse_code)` urut `trx_timestamp ASC, id ASC` (dengan `FOR UPDATE` di PostgreSQL / mutex per item-gudang di Node.js).
   - Hitung total stok tersedia. Jika `requestedQty > totalAvailable` dan pengaturan `allowNegativeStock` nonaktif, batalkan transaksi secara atomik dan kembalikan pesan penolakan terstruktur.
   - Loop pemotongan layer tertua:
     - `take = Math.min(remainingNeed, layer.qty_remaining)`
     - Kurangi `layer.qty_remaining -= take`
     - Catat baris ke `stock_layer_allocations` dengan `subtotal_hpp = take * layer.unit_cost`
     - Akumulasi `total_hpp += subtotal_hpp`
   - Jika `remainingNeed > 0` dan `allowNegativeStock` aktif:
     - Catat sisa `remainingNeed` ke `stock_layer_allocations` dengan `layer_id = NULL`, `is_deficit = true`, `unit_cost = fallbackLastCost`, dan `subtotal_hpp = remainingNeed * fallbackLastCost`.
   - Kembalikan `{ total_hpp, avg_unit_cost, allocations }` ke transaksi penjualan untuk disimpan pada detail item (`cost`, `modal`, `profit`, `fifoAllocations`).

3. **Alur Migrasi Stok Awal (`migrateExistingStockToFifo`)**:
   - Memindai seluruh `items` per gudang aktif (`stockByLoc` atau `stock` di gudang default `UTM`).
   - Untuk setiap item dengan `qty > 0` yang belum memiliki satu pun baris di `stock_layers` untuk `(tenant_id, item_code, warehouse_code)`, bentuk 1 layer `SALDO_AWAL` bertanggal `settings.tanggal_saldo_awal` (atau waktu migrasi awal), `source_doc_no = 'MIGRASI-SALDO-AWAL'`, dan `unit_cost = Number(item.cost) || 0`.
   - Bersifat *idempotent*: aman dijalankan ulang berkali-kali tanpa menggandakan layer awal yang sudah ada.

### Perlindungan Keamanan & Integritas Data

- **Validasi Tenant & Pembatasan Jalur Berkas**: Semua parameter `tenant_id` divalidasi dengan pola ketat dan setiap jalur berkas di `.data` dinormalisasi serta dipastikan tetap berada di dalam direktori dasar tenant untuk mencegah akses lintas direktori.
- **Query Terparameter & Row-Level Security (RLS)**: Seluruh fungsi SQL menggunakan parameter terikat (*parameterized arguments*) di PostgreSQL RPC dengan kebijakan RLS pada tabel FIFO serta pengecekan periode tertutup di sisi server/database.
- **Validasi Input & Konsistensi Atomik**: Seluruh payload API FIFO di `server.js` memvalidasi tipe angka positif (`qty > 0`, `unit_cost >= 0`), timestamp valid, serta mengembalikan rollback penuh bila terjadi kegagalan di tengah proses.
