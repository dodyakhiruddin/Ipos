# Implementasi Pemenuhan Parsial (Partial Fulfillment / Sisa Pesanan) untuk SO & PO

Menghadirkan pelacakan pemenuhan barang per baris item pada Pesanan Penjualan (SO) dan Pesanan Pembelian (PO) secara penuh di seluruh siklus transaksi—mulai dari pembuatan pesanan, penarikan sebagian/bertahap ke faktur Penjualan & Pembelian, pembaruan stok serta Kartu Stok berbasis selisih qty, hingga penyesuaian pada Edit Transaksi dan Laporan.

## User Review & Critical Decisions

> [!IMPORTANT] Seluruh keputusan desain dan alur kerja berikut telah dikonfirmasi bersama pengguna pada tahap klarifikasi sebelum implementasi dimulai.

- **Cakupan Edit Transaksi**: Logika edit qty item parsial (termasuk `Qty = 0`), penguncian hapus item asal pesanan, dan tombol `Tarik SO` diterapkan di **keduanya**: tab **Edit Faktur Penjualan / Pembelian** serta modal **Edit Data Transaksi** dari riwayat/laporan.
- **Penanganan Stok Saat Tarik SO**: Jika stok gudang kosong atau lebih kecil dari `sisa_qty` pesanan saat `Tarik SO` ke Penjualan, sistem mengisi otomatis sesuai stok tersedia (atau `0` bila stok kosong) disertai notifikasi peringatan rincian item yang disesuaikan.
- **Tampilan Grid & Tombol Hapus**: Tabel item pada form Pesanan dan Faktur menambahkan kolom informasi pelacakan (`Terproses` dan `Sisa` pada SO/PO) serta kolom aksi **ikon Hapus** yang dinonaktifkan/dikunci untuk item yang sudah masuk transaksi (SO/PO) atau berasal dari Pesanan (Faktur), berdampingan dengan pintasan tombol keyboard `Delete`.
- **Penamaan & Visibilitas Status Pesanan**: Status dokumen SO/PO otomatis diklasifikasikan menjadi `TERBUKA` (belum ada item terproses), `TERPROSES SEBAGIAN` (sebagian terproses atau ada sisa/item tambahan baru), dan `SELESAI` (semua baris memiliki `sisa_qty == 0`), lengkap dengan kolom **Status** pada tabel daftar SO & PO.

---

## 1. Overview & Core Concept

- **What It Does**: Mengubah relasi Pesanan (SO/PO) ke Faktur (Penjualan/Pembelian) dari pola satu-kali-tutup (*all-or-nothing*) menjadi pelacakan parsial per baris item (`qty_pesan`, `qty_terproses`, `sisa_qty`). Satu SO atau PO dapat dipenuhi dalam beberapa faktur bertahap, diedit jumlahnya (atau ditambah baris item baru), dan direkonsiliasi otomatis setiap kali faktur dibuat, diubah, atau dihapus.
- **Target Audience / Persona**: Kasir, staf gudang/pembelian, dan admin toko pada aplikasi POS desktop-web **DONET CELL [GROSIRDONET]** yang menangani pemesanan bertahap, barang inden/kosong sebagian, serta revisi pesanan dari pelanggan maupun supplier.
- **Key Value**: Menghilangkan kebutuhan membuat nota pesanan ganda saat pengiriman/penerimaan barang dilakukan bertahap, menjaga integritas audit transaksi & Kartu Stok berbasis selisih qty, serta memastikan sisa pesanan selalu terpantau akurat di daftar `Tarik SO` / `Tarik PO`.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Pembuatan & Edit Pesanan (SO / PO)**:
     - Saat membuat SO/PO baru, status awal otomatis `TERBUKA` dan setiap baris item menampilkan `Qty Pesan`, `Terproses (0)`, `Sisa (= Qty Pesan)`, serta tombol ikon hapus aktif.
     - Saat mengedit SO/PO yang sudah pernah ditarik ke faktur (`qty_terproses > 0`), baris tersebut terkunci dari penghapusan (klik ikon hapus atau tekan `Delete` menampilkan pesan *"Item sudah masuk transaksi, tidak dapat dihapus"*) dan kode barangnya tidak dapat diganti.
     - Pengguna tetap boleh menaikkan atau menurunkan `Qty Pesan` selama `qty_pesan >= qty_terproses`, serta boleh menambah baris item baru (`qty_terproses = 0`). Jika sebelumnya statusnya `SELESAI`, penambahan qty atau baris baru otomatis mengubah status dokumen kembali menjadi `TERPROSES SEBAGIAN` sehingga muncul lagi di `Tarik SO / Tarik PO`.
     - Pada daftar SO & PO, tombol `Hapus` dokumen dinonaktifkan jika masih ada baris dengan `qty_terproses > 0`.
  2. **Penarikan Pesanan ke Faktur Baru & Edit Faktur (Penjualan / Pembelian)**:
     - Ketika pengguna mengklik `Tarik SO` / `Tarik PO` (atau tombol cepat `Proses SO` / `Terima PO`), sistem hanya menarik item dengan `sisa_qty > 0`.
     - Jika kode item dari pesanan sudah ada di faktur (misalnya baris lama yang diisi `0` atau parsial `5` sebelum pesanan dinaikkan ke `7`), sistem menambahkan/memperbarui `Qty` baris tersebut tanpa menduplikasi baris; jika belum ada, item ditambahkan sebagai baris baru.
     - Di faktur Penjualan, jika stok gudang tidak mencukupi untuk memenuhi `sisa_qty`, sistem mengisi `Qty` sesuai stok tersedia (minimal `0`) dan memunculkan dialog/toast peringatan.
     - Baris yang berasal dari pesanan ditandai sebagai item pesanan: ikon hapus dan tombol `Delete` dinonaktifkan, sementara pengguna tetap leluasa mengisi `Qty = 0` atau qty parsial dan menyimpannya (baris `Qty = 0` tetap tersimpan di faktur dengan `Subtotal = 0`).
  3. **Edit Data Transaksi (Modal Riwayat / Laporan)**:
     - Untuk transaksi `POS` yang memiliki rincian item, daftar item pada modal Edit Data Transaksi tampil interaktif dengan input `Qty` (mengizinkan `0`), penanda kunci hapus untuk item asal SO, serta tombol `Tarik Sisa SO` bila terhubung ke SO yang masih memiliki `sisa_qty > 0`.
     - Setiap perubahan `Qty` otomatis memperbarui total modal, total jual, dan laba bersih, lalu saat disimpan menyesuaikan stok barang, mencatat selisih qty ke Kartu Stok, dan menghitung ulang `qty_terproses` serta status SO terkait.

- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Mempertahankan gaya utilitas korporat **iPOS 5** berkerapatan tinggi (*high-density enterprise grid*) dengan tata letak MDI tab dan Ribbon biru yang sudah ada.
  - *Color Palette & Mood*: Permukaan netral terang (`#FFFFFF` / `#EEF4FB`), aksen biru korporat (`--btn-blue: #1967D2`, `--navy-dark: #0F294A`), serta warna status semantik berpasangan label teks eksplisit (tanpa *pill* dekoratif berlebihan):
    - `TERBUKA`: Biru muda / teks `#1E40AF`
    - `TERPROSES SEBAGIAN`: Amber / teks `#92400E`
    - `SELESAI`: Hijau emerald / teks `#065F46`
    - `BATAL`: Merah rose / teks `#991B1B`
  - *Typography & Hierarchy*: Menjaga font antarmuka sistem (`Segoe UI` / tipografi terkonfigurasi) dengan penomoran tabular rata kanan (`font-mono tabular-nums`) pada seluruh kolom `Qty`, `Terproses`, `Sisa`, `Harga`, dan `Subtotal`.
  - *Component Styling & Layout*: Grid spreadsheet 1px solid (`#D5E2EF`), tinggi baris padat (`20px–28px`), tombol aksi tunggal sebaris (`whitespace-nowrap`), dan ikon gembok/hapus terpadu pada kolom `Aksi`.

- **Interactive Feedback & Motion**:
  - Validasi seketika (<150ms) saat `Qty` diedit melebihi stok (Penjualan) atau kurang dari `qty_terproses` (SO/PO), disertai pesan informatif.
  - Peringatan ringkas saat `Tarik SO` menyesuaikan qty karena stok kosong/kurang, serta penolakan eksplisit *"Item sudah masuk transaksi, tidak dapat dihapus"* saat mencoba menghapus baris terproses.

---

## 3. Key Product Decisions & Trade-Offs

- **Rekonsiliasi Berbasis Sumber Kebenaran Tunggal (Faktur Aktif → Pesanan)**:
  - *Chosen Approach*: `qty_terproses` setiap item pada SO/PO selalu dihitung ulang secara deterministik dari penjumlahan `Qty` seluruh faktur Penjualan/Pembelian aktif yang memiliki `soRef` / `poRef` ke pesanan terkait, dan fungsi rekonsiliasi ini juga dijalankan saat memuat data awal untuk migrasi otomatis data lama (`DIPESAN` → `TERBUKA` / `TERPROSES SEBAGIAN` / `SELESAI`).
  - *Why*: Mencegah ketidaksinkronan angka (*drift*) ketika faktur diedit berkali-kali, dibatalkan, atau disinkronkan antar-perangkat via SSE/IndexedDB/Supabase.
  - *Alternatives Considered*: Menambah/mengurangi `qty_terproses` secara inkremental saja di setiap aksi simpan. Ditolak karena rawan selisih kumulatif jika terjadi pembatalan atau edit ulang beruntun.

- **Mutasi Stok & Kartu Stok Berbasis Selisih Qty (*Net Delta*) saat Edit**:
  - *Chosen Approach*: Saat mengedit faktur Penjualan atau Pembelian (termasuk di modal Edit Data Transaksi), sistem membandingkan `qty_baru` vs `qty_lama` per kode barang dan hanya memutasi stok serta mencatat entri `stockLedger` sebesar selisih bersih (`delta = newQty - oldQty`), tanpa menulis mutasi untuk baris `Qty = 0` yang tidak berubah.
  - *Why*: Kartu Stok tetap bersih, akurat, dan bebas dari entri bolak-balik yang membingungkan ketika pengguna hanya mengubah 1–2 item atau menyimpan item `Qty = 0`.
  - *Alternatives Considered*: Rollback penuh seluruh item lalu tulis ulang semua item keluar/masuk di Kartu Stok. Ditolak karena mengotori riwayat Kartu Stok dan melanggar kebutuhan pembaruan stok sesuai selisih perubahan qty.

- **Idempotensi `Tarik SO / Tarik PO` pada Faktur yang Sedang Diedit**:
  - *Chosen Approach*: Saat menarik sisa pesanan ke faktur yang sedang dibuka/diedit, sistem menghitung porsi perubahan yang belum tersimpan pada draft saat ini agar klik `Tarik SO / Tarik PO` berulang kali tidak menggandakan penambahan qty melampaui `sisa_qty` sebenarnya.
  - *Why*: Menghindari kesalahan input ganda bila pengguna tidak sengaja menekan tombol tarik pesanan lebih dari sekali sebelum menyimpan faktur.
  - *Alternatives Considered*: Selalu menambahkan mentah `sisa_qty` setiap klik. Ditolak karena berisiko melebihi kapasitas pesanan saat pengguna mengklik dua kali sebelum menyimpan.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                         GLOBAL STATE (appState)                             │
│  purchaseOrders[] ◄──(poRef)── purchaseRecords[]                            │
│  salesOrders[]    ◄──(soRef)── transactions[] (module: POS)                 │
│  items[] (stock)  ◄──(delta)── stockLedger[] (Kartu Stok)                   │
└──────────────┬───────────────────────────────────────────┬──────────────────┘
               │ recomputeOrderFulfillment()               │ netDeltaStock()
               ▼                                           ▼
┌───────────────────────────────┐           ┌─────────────────────────────────┐
│     MESIN PESANAN (SO/PO)     │           │    MESIN FAKTUR & EDIT TRX      │
│ • Daftar SO / PO (+ Status)   │           │ • Penjualan & Pembelian Form    │
│ • Form Edit SO / PO           │◄──Tarik──►│ • Modal Edit Data Transaksi     │
│   - Kolom Terproses & Sisa    │  SO / PO  │ • Izinkan Qty = 0 & Parsial     │
│   - Kunci hapus jika > 0      │ (sisa>0)  │ • Kunci hapus item asal pesanan │
│   - Edit Qty >= Terproses     │           │ • Merge item kode sama          │
│   - Tambah baris baru bebas   │           │ • Cap stok saat Tarik SO        │
└───────────────────────────────┘           └─────────────────────────────────┘
```

- **Data Model & State**:
  - **Item Baris Pesanan** (`purchaseOrders[].items[]` & `salesOrders[].items[]`):
    - `code`, `name`, `cost` / `price`
    - `qty` (`qty_pesan`), `qtyTerproses` (`qty_terproses`), `sisaQty` (`sisa_qty = max(0, qty - qtyTerproses)`), `subtotal` (`qty * harga`)
    - *Header dokumen*: `status` bernilai `'TERBUKA'`, `'TERPROSES SEBAGIAN'`, `'SELESAI'`, atau `'BATAL'` (hanya jika `qty_terproses == 0`).
  - **Item Baris Faktur** (`purchaseRecords[].items[]` & `transactions[].items[]`):
    - `code`, `name`, `qty` (mengizinkan `0`), `cost` / `price`, `subtotal` (`0` jika `qty == 0`), `fromOrder` (penanda baris berasal dari SO/PO terkait sehingga dilindungi dari penghapusan).
  - **Normalisasi & Kompatibilitas**:
    - `normalizeOrderItems` dan `normalizeSalesItems` mempertahankan nilai `qty === 0` (tidak lagi memaksa fallback `|| 1`).
    - Data lama berstatus `'DIPESAN'` otomatis dinormalisasi saat inisialisasi/rekonsiliasi menjadi `'TERBUKA'`, `'TERPROSES SEBAGIAN'`, atau `'SELESAI'` sesuai jumlah `qty_terproses` pada faktur yang terhubung.

- **Interactive Component & State Mapping**:
  - **Form & Tabel Grid (`renderTxGridTable`)**:
    - Menampilkan kolom dinamis sesuai tipe form: `Terproses` & `Sisa` pada mode `po`/`so`, serta kolom tombol `Hapus` di semua form grid transaksi (`po`, `so`, `buy`, `sale`, `ret`, `sret`).
    - Tombol `Delete` keyboard dan tombol ikon hapus memanggil handler validasi: menolak hapus dengan pesan *"Item sudah masuk transaksi, tidak dapat dihapus"* pada SO/PO jika `qtyTerproses > 0`, dan menonaktifkan penghapusan pada Faktur jika `fromOrder === true` (sambil mengarahkan pengisian `Qty = 0` bila item tidak jadi dikirim/diterima).
  - **Tarik Pesanan (`openTxOrderPicker`, `applySelectedPoToPurchaseForm`, `applySelectedSoToSaleForm`)**:
    - Daftar `Tarik SO` / `Tarik PO` dan baris pending di tabel riwayat Penjualan/Pembelian hanya menampilkan pesanan dengan minimal 1 baris `sisa_qty > 0` (status `TERBUKA` atau `TERPROSES SEBAGIAN`), lengkap dengan ringkasan sisa qty per item.
    - Merge cerdas mencocokkan `code` secara *case-insensitive*, memperbarui baris yang sudah ada (termasuk yang bernilai `0`) dengan tambahan `pullQty`, dan menambahkan baris baru untuk item yang belum ada di faktur.
  - **Simpan & Hapus Transaksi (`submitPurchaseStock`, `saveSaleRecord`, `saveEditedTransaction`, `deleteSelectedPurchase`, `deleteSelectedSale`, `confirmDeleteTransaction`)**:
    - Menghitung selisih qty (`newQty - oldQty`) per item untuk memperbarui `items[].stock` dan menulis entri `stockLedger` (Kartu Stok).
    - Memanggil rekonsiliasi `recomputeOrderFulfillment` untuk dokumen `poRef` / `soRef` terkait (termasuk saat referensi pesanan berubah atau faktur dihapus) sebelum menyimpan state dan me-refresh seluruh tampilan serta Laporan.
