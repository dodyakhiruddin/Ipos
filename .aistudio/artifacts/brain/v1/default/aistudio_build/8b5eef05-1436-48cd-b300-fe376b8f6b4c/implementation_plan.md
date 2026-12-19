# Penguncian Tampilan Gudang & Dept. ke GROSIRDONET pada Form Transaksi

Menghilangkan opsi pilihan gudang `UTM` pada tampilan antarmuka (UI) dan mengunci field `Dept.` / `Gudang` menjadi `GROSIRDONET` pada lima form transaksi (Pembelian, Pesanan Penjualan, Tambah Penjualan, Perakitan, dan Kasir Cepat), tanpa mengubah logika FIFO, perhitungan stok, data historis tenant, maupun jurnal akuntansi.

## User Review & Critical Decisions

> [!IMPORTANT]
> Seluruh data stok dan layer FIFO historis tercatat pada kode gudang `UTM`. Sesuai konfirmasi Anda, lapisan UI dikunci visualnya ke `GROSIRDONET` sementara resolusi gudang internal untuk engine FIFO tetap dipertahankan ke `UTM` agar saldo stok, HPP FIFO, kartu stok, dan jurnal akuntansi tetap akurat dan tidak terganggu.

- **Confirmed Decision 1 — Pemisahan Tampilan UI (`GROSIRDONET`) & Gudang FIFO (`UTM`)**: Field yang tampil di layar menampilkan dan mengunci nilai `GROSIRDONET`, sedangkan pembacaan/pemotongan layer stok FIFO di belakang layar tetap merujuk pada `UTM` tanpa menyentuh rumus stok maupun database tenant.
- **Confirmed Decision 2 — Form Perakitan**: Dropdown `Gudang` yang sebelumnya menampilkan opsi `UTM` diganti menjadi kolom input teks terkunci (`readonly` + `disabled`) bertuliskan `GROSIRDONET`.
- **Confirmed Decision 3 — Kasir Cepat (POS)**: Menambahkan kolom `Dept.` terkunci (`readonly` + `disabled`) bertuliskan `GROSIRDONET` di area header Kasir Cepat agar konsisten dengan form transaksi lainnya.
- **Confirmed Decision 4 — Pesanan Penjualan & Pembelian (serta Pesanan Pembelian)**: Menghapus opsi `<option value="UTM">` dari elemen dropdown tersembunyi di DOM UI sambil mempertahankan fallback aman `UTM` pada level logika penyimpanan agar transaksi dan riwayat tetap berjalan normal.

---

## 1. Overview & Core Concept

- **What It Does**: Menyeragamkan seluruh lima form transaksi utama agar operator toko hanya melihat departemen/gudang aktif `GROSIRDONET` dalam keadaan terkunci, sehingga tidak ada kebingungan memilih kode gudang `UTM` atau gudang lain saat membuat transaksi baru.
- **Target Audience / Persona**: Kasir, admin pembelian, dan operator perakitan voucher/perdana di operasional harian toko.
- **Key Value**: Mencegah kesalahan input gudang pada antarmuka transaksi sekaligus menjaga 100% integritas layer stok FIFO, HPP, data tenant tersimpan, dan jurnal akuntansi yang sudah berjalan.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Pembelian & Pesanan Pembelian**: Saat kasir/admin membuka form Pembelian atau Pesanan Pembelian (baru maupun edit/reset), kolom `Masuk ke` dan `Dept.` tampil terkunci bertuliskan `GROSIRDONET` tanpa dropdown pilihan `UTM`.
2. **Pesanan Penjualan (SO)**: Saat membuka form Pesanan Penjualan, kolom `Dept` tampil terkunci bertuliskan `GROSIRDONET` dan tidak ada opsi `UTM` pada elemen dropdown form UI.
3. **Tambah Penjualan**: Saat membuka atau mereset form Tambah Penjualan, kolom `Dept.` tampil terkunci bertuliskan `GROSIRDONET`.
4. **Perakitan (Voucher & Perdana)**: Saat membuka form Perakitan, dropdown `Gudang` tidak lagi menampilkan `UTM - Gudang Utama`, melainkan kolom terkunci bertuliskan `GROSIRDONET` dengan tampilan konsisten bersama kolom `Bagian / Unit` yang juga terkunci.
5. **Kasir Cepat (POS)**: Di header Kasir Cepat (sejajar dengan nomor faktur dan tanggal), tampil kolom ringkas terkunci bertuliskan `GROSIRDONET` sehingga kasir langsung melihat departemen aktif tanpa dapat mengubahnya.

### Visual Identity & Theme
- **Aesthetic Direction**: Mempertahankan tema enterprise POS yang rapi, padat, dan fungsional (*high-density operational workspace*) dengan warna latar kolom terkunci abu-abu lembut dan teks hijau tua khas header form yang sudah ada.
- **Color Palette & Mood**:
  - Latar kontrol terkunci: permukaan netral redup (`bg-slate-100`) dengan border halus (`border-slate-300`) untuk menandakan status non-interaktif secara jelas.
  - Teks nilai departemen: hijau gelap tegas (`text-[#133b22]`, semibold) agar tetap mudah dibaca namun tidak terlihat dapat diedit.
- **Typography & Hierarchy**: Ukuran label dan nilai `11px`–`12px` kompak, `tabular-nums` pada angka/tanggal/jam, dan `truncate` untuk mencegah teks meluber pada layar sempit.
- **Component Styling & Layout**: Menggunakan tinggi kontrol seragam (`22px` pada header form kompak, dan kontrol header sebaris pada Perakitan & Kasir Cepat) dengan atribut `readonly` + `disabled` (serta `tabindex="-1"` bila diperlukan agar fokus keyboard langsung melompat ke input barang/pelanggan).

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Dekopling Nilai Tampil UI (`GROSIRDONET`) dari Kunci Gudang FIFO (`UTM`)**
  - *Chosen Approach*: Mengunci seluruh tampilan UI field `Dept.`/`Gudang` menjadi `GROSIRDONET` (dan mengisi properti `dept: "GROSIRDONET"` pada transaksi baru), sementara fungsi resolusi gudang FIFO (`warehouseCode`) tetap menggunakan kode gudang aktif sistem (`UTM` / gudang catatan historis saat edit).
  - *Why*: Memastikan stok tersedia, pemotongan batch FIFO, HPP, kartu stok, dan saldo lokasi yang sudah tercatat di `UTM` tidak mendadak terbaca `0` atau terpecah ke gudang baru.
  - *Alternatives Considered*: Mengubah `warehouseCode` menjadi `GROSIRDONET` secara langsung — ditolak karena akan memutus keterbacaan seluruh layer stok `UTM` yang sudah tersimpan dan melanggar aturan larangan menyentuh logika/data FIFO.

- **Decision 2 — Penggantian Dropdown Perakitan dengan Input Terkunci**
  - *Chosen Approach*: Mengganti elemen `<select>` gudang pada form Perakitan menjadi `<input type="text" readonly disabled value="GROSIRDONET">` disertai elemen nilai gudang tersembunyi/internal yang tetap menjaga kompatibilitas fungsi edit nota lama maupun perakitan baru.
  - *Why*: Menghilangkan opsi `UTM` secara visual di antarmuka sekaligus menjaga konsistensi perilaku saat form dibuka, direset, atau dipakai mengedit nota perakitan lama.
  - *Alternatives Considered*: Menghapus baris gudang dari layar — ditolak karena operator tetap perlu melihat identitas `GROSIRDONET` pada header form.

- **Decision 3 — Penambahan Indikator Dept. Terkunci di Header Kasir Cepat**
  - *Chosen Approach*: Menambahkan kontrol teks `readonly disabled` berlabel `Dept.` dengan nilai `GROSIRDONET` di baris kontrol kanan header Kasir Cepat, sambil membiarkan input lokasi tersembunyi tetap utuh untuk resolusi stok FIFO.
  - *Why*: Memberikan kejelasan visual yang seragam di seluruh lima form transaksi tanpa menambah beban klik atau mengganggu shortcut keyboard kasir (`F2`, `F3`, `F10`).
  - *Alternatives Considered*: Membiarkan Kasir Cepat tanpa tampilan `GROSIRDONET` — ditolak karena user menginginkan seluruh 5 form menampilkan penguncian ke `GROSIRDONET`.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Flow
```
┌───────────────────────────────────────────────────────────────────────────┐
│                    Lapisan Antarmuka 5 Form Transaksi (UI)                │
├──────────────────┬──────────────────┬──────────────────┬──────────────────┤
│ Pembelian & PO   │ Pesanan & Jual   │    Perakitan     │   Kasir Cepat    │
│ Masuk ke / Dept. │ Dept. terkunci   │ Gudang terkunci  │ Dept. terkunci   │
│ = GROSIRDONET    │ = GROSIRDONET    │ = GROSIRDONET    │ = GROSIRDONET    │
│ (tanpa opsi UTM) │ (tanpa opsi UTM) │ (tanpa dropdown) │ (readonly/locked)│
└────────┬─────────┴────────┬─────────┴────────┬─────────┴────────┬─────────┘
         │                  │                  │                  │
         ▼                  ▼                  ▼                  ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                Lapisan Pengendali Form Frontend (Client JS)               │
│ • Mengisi nilai tampil 'GROSIRDONET' saat buka form baru, edit, & reset   │
│ • Menyertakan dept: 'GROSIRDONET' pada catatan transaksi baru di frontend │
│ • Tetap meresolusi warehouseCode FIFO ke 'UTM' (atau warehouse nota edit) │
└────────────────────────────────────┬──────────────────────────────────────┘
                                     │
                                     ▼ (TIDAK DIUBAH)
┌───────────────────────────────────────────────────────────────────────────┐
│         Engine FIFO, Kartu Stok, Jurnal Akuntansi & Penyimpanan JSON      │
│   (Logika perhitungan stok, layer FIFO, & data tenant tetap utuh 100%)    │
└───────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State
- **Nilai Tampilan UI (`dept` / label gudang form)**: Selalu bernilai `'GROSIRDONET'` pada kelima form (`Pembelian`, `Pesanan Penjualan`, `Tambah Penjualan`, `Perakitan`, dan `Kasir Cepat`), dengan status `readonly` dan `disabled` sehingga tidak dapat diubah oleh pengguna.
- **Catatan Transaksi Baru**: Transaksi baru yang dibuat dari kelima form menyertakan `dept: 'GROSIRDONET'` (diambil dari field UI yang terkunci) tanpa mengubah struktur field `warehouse` / `warehouseCode` yang sudah ada maupun memodifikasi data historis di folder tenant.
- **State FIFO & Gudang Internal**: Seluruh pemanggilan stok tersedia, penguncian periode, pembuatan layer masuk, dan konsumsi FIFO tetap berjalan melalui jalur gudang internal yang sudah ada (`UTM`).

### Interactive Component & Handler Mapping
- **Form Pembelian & Pesanan Pembelian**:
  - Inisialisasi buka form baru, buka form edit, dan reset form pasca-simpan mengunci nilai `Masuk ke` dan `Dept.` ke `'GROSIRDONET'`.
  - Opsi `<option value="UTM">` dihapus dari elemen dropdown form UI, dengan fallback aman `'UTM'` dipertahankan di fungsi simpan apabila properti `warehouse` dibutuhkan.
- **Form Pesanan Penjualan (SO)**:
  - Inisialisasi buka form baru, edit, dan reset mengunci field `Dept` ke `'GROSIRDONET'`.
  - Opsi `<option value="UTM">` dihapus dari elemen dropdown form UI sambil mempertahankan fallback aman di fungsi simpan.
- **Form Tambah Penjualan**:
  - Inisialisasi buka form baru, edit, dan reset mengunci field `Dept.` ke `'GROSIRDONET'`.
  - Validasi dan pemotongan FIFO tetap memanggil resolusi lokasi aktif tanpa perubahan rumus.
- **Form Perakitan**:
  - Kontrol `<select>` pada field `Gudang` diganti menjadi `<input type="text" readonly disabled value="GROSIRDONET">` (tampilan terkunci), disertai sinkronisasi saat buka form baru, edit nota lama, maupun reset form.
  - Pembaca gudang internal Perakitan tetap mengembalikan kode gudang `UTM` (atau kode gudang asli nota saat mode edit) agar simulasi HPP FIFO bahan baku dan pembuatan layer barang jadi tetap berjalan mulus.
- **Layar Kasir Cepat (POS)**:
  - Menambahkan field `Dept.` terkunci (`GROSIRDONET`) di header POS yang langsung terlihat saat layar Kasir Cepat dibuka.
  - Handler checkout POS tetap membaca lokasi gudang internal dari mekanisme lokasi aktif (`UTM`) dan mencatat `dept: 'GROSIRDONET'` pada objek transaksi baru.
