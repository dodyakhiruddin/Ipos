# Auto-Recalculate Harga Jual Saat Perubahan Pelanggan (iPos 5 Behavior)

Menambahkan pembaruan harga jual otomatis (*auto-recalculate selling price*) ketika pengguna mengganti pilihan Pelanggan pada form **Pesanan Penjualan (SO)** dan **Faktur Penjualan** yang sudah berisi daftar barang, tanpa menghapus item, tanpa mengubah kuantitas, dan tanpa menyentuh logika stok maupun antrean FIFO.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Keputusan berikut telah dikonfirmasi pada tahap klarifikasi awal dan menjadi acuan utama implementasi:
> - **Cakupan Form**: Pembaruan harga otomatis diterapkan pada **Pesanan Penjualan (SO)** dan **Faktur Penjualan** (sedangkan Kasir Cepat/POS sudah menghitung harga jual secara dinamis per grup pelanggan saat keranjang dirender).
> - **Perlindungan Harga Manual**: Baris item yang harganya sudah diubah secara manual oleh pengguna sebelum mengganti pelanggan akan **dipertahankan otomatis tanpa pop-up konfirmasi**, sementara baris berharga otomatis langsung menyesuaikan level harga pelanggan baru.
> - **Item Terkait SO / Terproses Sebagian**: Baris pada Faktur Penjualan yang berasal dari tarik SO serta baris SO yang sudah memiliki kuantitas terproses akan **mempertahankan harga kesepakatan SO** dan tidak ikut ditimpa.
> - **Batas Ketat FIFO & Stok**: Seluruh logika FIFO, batch pembelian, tanggal masuk barang, mutasi stok, validasi stok gudang, dan perhitungan HPP tidak diubah sama sekali.

---

### 1. Overview & Core Concept

- **What It Does**: Ketika pengguna sudah memasukkan item ke keranjang transaksi dengan pelanggan awal (misalnya `UMUM` / belum dipilih) lalu mengganti pelanggan ke grup harga berbeda (misalnya `RESELLER` atau `VIP`), sistem otomatis menghitung ulang harga satuan jual, subtotal baris, diskon nota berbasis persentase, PPN, grand total, dan sisa/kembalian sesuai tingkatan harga pelanggan baru. Jika item tidak memiliki harga khusus/grosir (kosong atau `0`), sistem otomatis jatuh kembali (*fallback*) ke harga jual umum/default item.
- **Target Audience / Persona**: Staf admin penjualan dan kasir yang sering melayani pelanggan reseller/langganan namun baru memilih nama pelanggan setelah mengetik atau memindai barang.
- **Key Value**: Menghilangkan pekerjaan ulang menghapus dan menginput ulang item satu per satu ketika pelanggan dipilih belakangan, sekaligus mencegah salah tagih harga retail ke pelanggan grosir/reseller seperti perilaku standar Program Toko iPos 5.

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Input Awal (Pelanggan Default / UMUM)**: Pengguna membuka form Pesanan Penjualan (SO) atau Faktur Penjualan dan menginput beberapa item (termasuk memilih barang melalui quick-add / scanner maupun mengubah qty, catatan, atau diskon). Harga awal mengikuti harga umum/default.
  2. **Edit Harga Manual (Opsional)**: Jika pengguna mengetik harga sendiri pada baris tertentu (misalnya harga negosiasi khusus), baris tersebut otomatis ditandai sebagai *harga manual*.
  3. **Penggantian Pelanggan**: Pengguna memilih atau mengganti Pelanggan di header form (`UMUM` → `RESELLER`/`VIP`, atau sebaliknya).
  4. **Pembaruan Harga Instan & Terjaga**:
     - Baris berharga otomatis langsung diperbarui ke harga level pelanggan baru (dengan *fallback* ke harga umum jika harga grosir/khusus bernilai kosong atau `0`).
     - Baris dengan *harga manual* serta baris terkunci dari SO tetap mempertahankan harga sebelumnya.
     - Baris quick-add (`*`) yang sedang diisi namun belum di-commit juga ikut menyelaraskan harga draft-nya bila belum diubah manual.
     - Urutan baris, qty, satuan, potongan/diskon item, dan catatan item tetap utuh 100%.
     - Ringkasan total (Subtotal, Diskon Nota %, PPN, Grand Total, Kekurangan/Kembalian) ikut terhitung ulang seketika.
- **Visual Identity & Feedback**:
  - Mempertahankan desain form bergaya iPos yang sudah ada tanpa menambah dialog pengganggu (*blocking pop-up*).
  - Memberikan notifikasi *toast* ringkas dan informatif saat penggantian pelanggan benar-benar memperbarui harga item (misalnya menginformasikan berapa baris yang diperbarui ke grup harga pelanggan baru dan berapa baris berharga manual yang dipertahankan), serta penanda visual ringan (*tooltip*/aksen halus pada sel harga manual) agar admin mudah mengenali baris yang tidak ikut berubah otomatis.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Pelacakan Status Harga Manual Per Baris (`isManualPrice`)**
  - *Chosen Approach*: Menyimpan penanda boolean per baris draft (`isManualPrice`) yang diset `true` hanya ketika pengguna mengubah kolom harga secara langsung, dan diset `false` saat item baru ditambahkan atau kode item diganti. Pada transaksi edit dokumen tersimpan, sistem membandingkan harga tersimpan dengan harga grup pelanggan dokumen saat dimuat untuk menentukan status awal penanda secara akurat.
  - *Why*: Menjamin harga negosiasi/manual tidak tertimpa secara paksa tanpa membingungkan pengguna dengan dialog konfirmasi berulang setiap kali mengganti pelanggan.
  - *Alternatives Considered*: Memunculkan dialog konfirmasi setiap pergantian pelanggan — ditolak sesuai pilihan pengguna agar alur input cepat seperti iPos 5 tetap mulus.

- **Decision 2: Penjagaan Baris Terkunci SO (`fromOrder` & `qtyTerproses > 0`)**
  - *Chosen Approach*: Melewati baris Faktur Penjualan yang ditarik dari SO serta baris SO yang sudah memiliki `qtyTerproses > 0` saat pembaruan harga otomatis berlangsung.
  - *Why*: Menjaga konsistensi nilai kontrak pesanan yang sudah diproses sebagian atau sudah disepakati pada dokumen SO sumber.
  - *Alternatives Considered*: Memaksa hitung ulang seluruh baris termasuk item dari SO — ditolak karena berisiko menimbulkan selisih nilai antara faktur dan pesanan asal.

- **Decision 3: Isolasi Penuh dari Lapisan FIFO, Batch, dan HPP**
  - *Chosen Approach*: Pembaruan hanya memutasi properti harga jual (`price`) dan `subtotal` pada array state draft UI sebelum transaksi disimpan, lalu memicu ulang perhitungan ringkasan tampilan total transaksi.
  - *Why*: Di aplikasi ini, alokasi batch FIFO dan perhitungan HPP baru dieksekusi saat proses simpan transaksi berdasarkan `qty`, `cost` master/layer, dan `warehouse`, terpisah total dari harga jual di grid draft.

---

### 4. Technical Architecture & Data Strategy

- **Architecture & Component Diagram**:

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Header Form Transaksi (Pesanan Penjualan SO  /  Faktur Penjualan)    │
│   └─ Dropdown Pelanggan (onChange)                                   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ memicu handler perubahan pelanggan
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│ Koordinator Pembaruan Harga Jual (Customer Price Sync)               │
│   ├─ Baca Pelanggan aktif (Mendukung tab MDI aktif)                  │
│   └─ Iterasi setiap baris draft keranjang                            │
└───────────┬──────────────────────────┬───────────────────────────────┘
            │                          │
            ▼ (Skip / Pertahankan)     ▼ (Hitung Ulang Harga Jual)
┌───────────────────────────┐  ┌───────────────────────────────────────┐
│ Baris Terjaga:            │  │ Resolver Harga Pelanggan              │
│ • isManualPrice === true  │  │  • Cek grup pelanggan (UMUM/RESELLER/ │
│ • SO: qtyTerproses > 0    │  │    VIP)                               │
│ • Faktur: fromOrder=true  │  │  • Ambil wholesalePrice jika > 0      │
└───────────────────────────┘  │  • Fallback ke price (UMUM) jika 0/   │
                               │    kosong                             │
                               └───────────────────┬───────────────────┘
                                                   │
                                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│ Pembaruan State Draft & Render UI (Tanpa Mengubah Item/Qty/FIFO)     │
│   ├─ Update unit price & subtotal baris (qty, catatan, urutan utuh)  │
│   ├─ Update baris Quick-Add (*) jika belum diedit manual             │
│   ├─ Recalc Summary: Subtotal, Diskon Nota, PPN, Grand Total, Sisa   │
│   └─ Tampilkan toast ringkas hasil penyesuaian harga                 │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│ ZONA TIDAK TERSENTUH (Read-Only / Zero Modification)                 │
│   • Engine FIFO & alokasi layer stok masuk/keluar                    │
│   • Batch pembelian, tanggal masuk, dan perhitungan HPP              │
│   • Validasi ketersediaan stok & struktur payload simpan database    │
└──────────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - **Master Pelanggan**: Memiliki atribut `name` dan `group` (`UMUM`, `RESELLER`, `VIP`).
  - **Master Barang**: Memiliki atribut `price` (harga jual umum/retail) dan `wholesalePrice` (harga jual khusus/grosir/reseller), terpisah dari `cost` (HPP).
  - **Baris Draft Transaksi (`soDraftItems` & `saleDraftItems`)**: Menambahkan properti state sementara `isManualPrice` (boolean) dan opsional `manualPriceOriginal` hanya pada siklus hidup form draft untuk membedakan harga hasil sistem dengan harga suntingan manual pengguna.
  - **Draft Quick-Add (`soQuickAddDraft`)**: Menambahkan flag serupa `isManualPrice` agar baris `*` yang sudah terisi kode barang namun belum di-Enter juga ikut terbarui jika pengguna mengganti pelanggan di tengah pengisian.

- **Interactive Component & State Mapping**:
  - **Pemilih Pelanggan pada Form SO**: Handler `onSoCustomerChanged` akan memperbarui panel info pelanggan, lalu memanggil fungsi sinkronisasi harga jual baris SO (termasuk draft baris quick-add) sebelum merender ulang grid tabel SO dan menghitung ulang ringkasan SO (diskon nota, PPN, grand total, kekurangan DP).
  - **Pemilih Pelanggan pada Form Faktur Penjualan**: Handler `syncSaleItemPrice` (yang sebelumnya kosong) akan mengiterasi baris draft penjualan aktif, melewati baris manual dan baris `fromOrder`, memperbarui harga jual dan subtotal sesuai grup pelanggan terpilih via resolver harga, merender ulang grid tabel penjualan, serta menyegarkan total dan lencana bukti transfer.
  - **Resolver Harga Pelanggan**: Fungsi `getItemPriceForCustomer` dipertegas agar selalu melakukan *fallback* berurutan: bila grup pelanggan adalah `RESELLER` atau `VIP`, gunakan harga khusus/grosir hanya jika bernilai numerik positif (`> 0`); jika kosong, `null`, `undefined`, atau `<= 0`, gunakan harga umum (`item.price`), dan tetap aman bernilai `0` jika keduanya kosong.
  - **Pelacak Edit Harga Manual pada Input Grid**:
    - Pada input kolom harga di grid SO (`onSoRowFieldInput`, `onSoQuickAddInput`) dan grid Faktur Penjualan (`onTxGridCellInput`), saat nilai harga diubah langsung oleh pengguna dan berbeda dari harga otomatis sistem, `isManualPrice` ditandai `true`.
    - Saat item dipilih ulang atau kode barang baru diinputkan, `isManualPrice` direset ke `false`.
    - Saat membuka dokumen SO atau Faktur Penjualan lama dalam mode Edit, inisialisasi baris memeriksa apakah harga tersimpan berbeda dari harga default grup pelanggan dokumen tersebut; jika berbeda, `isManualPrice` otomatis bernilai `true` agar harga historis/negosiasi tidak tertimpa secara tidak sengaja bila pelanggan diganti.
  - **Dukungan Multi-Tab MDI**: Seluruh pembacaan elemen pelanggan pada form aktif menggunakan helper elemen tab aktif (`getActiveFormEl`) terlebih dahulu sebelum fallback ke lookup ID global, sehingga fitur bekerja akurat meskipun pengguna membuka lebih dari satu tab form transaksi secara bersamaan.
  - **Konfirmasi Eksplisit Batasan FIFO & Stok**: Tidak ada perubahan pada fungsi konsumsi FIFO, pembalikan alokasi FIFO, layer persediaan, antrean batch pembelian, tanggal transaksi stok, perhitungan HPP, maupun skema payload transaksi yang dikirim ke penyimpanan/database.
