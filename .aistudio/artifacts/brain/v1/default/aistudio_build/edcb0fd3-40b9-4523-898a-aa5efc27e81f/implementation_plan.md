# Revisi Perilaku Tombol Simpan & Manajemen Tab Pada Enam Modul Transaksi

Mengubah perilaku tombol **Simpan [F11]** pada keenam modul transaksi (Pesanan Pembelian, Pembelian, Pesanan Penjualan, Penjualan, Perakitan Voucher, dan Perakitan Perdana) agar tab transaksi tetap terbuka menampilkan data yang baru disimpan dalam mode Edit/Lihat, sekaligus menjaga perilaku tombol **Baru [F9]**, **Cetak**, **Hapus**, dan **Tutup** tetap konsisten dengan standar iPos tanpa menyentuh logika stok, FIFO, HPP, cascade recalculation, jurnal akuntansi, maupun struktur database.

## User Review & Critical Decisions

> [!IMPORTANT]
> Semua keputusan utama perilaku UI telah dikonfirmasi bersama pengguna sebelum pelaksanaan perubahan kode.

- **Tombol Hapus pada Form Pembelian & Penjualan (Terkonfirmasi)**: Menambahkan tombol **Hapus** pada toolbar bawah form Pembelian dan form Penjualan agar seragam dengan form Pesanan Pembelian, Pesanan Penjualan, Perakitan Voucher, dan Perakitan Perdana.
- **Perilaku Tombol Baru [F9] di Mode Edit (Terkonfirmasi)**: Menekan tombol **Baru [F9]** (atau shortcut keyboard `F9`) di dalam tab transaksi yang sedang berada pada mode Edit/Lihat akan mereset formulir di dalam **tab aktif tersebut di tempat** menjadi transaksi baru yang kosong.
- **Perilaku Tab Setelah Hapus dari Dalam Form (Terkonfirmasi)**: Jika pengguna menekan tombol **Hapus** di dalam tab transaksi mode Edit dan penghapusan berhasil, tab transaksi tersebut akan **ditutup otomatis** agar tidak menyisakan tampilan data yang sudah terhapus.
- **Batasan Ketat (Strict Guardrails)**: Tidak ada perubahan sama sekali pada mesin FIFO, perhitungan stok/HPP, cascade recalculation, jurnal akuntansi, sinkronisasi server, maupun skema/struktur JSON database.

## 1. Overview & Core Concept

- **What It Does**: Menghentikan auto-reset ke form kosong setelah tombol **Simpan** ditekan pada enam modul transaksi, dan menggantinya dengan transisi mulus ke **mode Edit/Lihat** pada tab yang sama untuk transaksi yang baru saja disimpan.
- **Target Audience / Persona**: Kasir, staf pembelian/gudang, dan admin keuangan yang terbiasa memeriksa ulang nota tersimpan, mencetak dokumen, atau mengedit item setelah menyimpan transaksi seperti alur desktop iPos Profesional.
- **Key Value**: Menghilangkan kebingungan saat form tiba-tiba kosong setelah disimpan, memungkinkan aksi **Cetak** atau **Hapus** langsung dari transaksi yang barusan disimpan, serta tetap menjaga data tab **Daftar** di latar belakang selalu terbarui.

## 2. User Experience & Visual Design

### Key User Flows

```
┌──────────────────────┐   Klik Simpan [F11]    ┌────────────────────────────────────────┐
│  Mode Tambah / Edit  │ ─────────────────────► │   Mode Edit / Lihat (Tab Tetap Buka)   │
│  (Simpan: Aktif)     │   Simpan Berhasil      │   - Judul Tab: "Edit [Modul] : [No]"   │
│  - Input/Edit Item   │                        │   - Tombol Simpan: Nonaktif (Clean)    │
└──────────────────────┘                        │   - Tombol Cetak & Hapus: Aktif        │
          ▲                                     │   - Tab Daftar di Latar: Refresh       │
          │                                     └───────────────────┬────────────────────┘
          │   Ada Perubahan Data (Dirty)                            │
          ├─────────────────────────────────────────────────────────┤
          │                                                         │ Klik Baru [F9]
          │   Klik Baru [F9] (Reset di tempat)                      ▼
          └─────────────────────────────────────── [Form Direset Jadi Transaksi Baru Kosong]
                                                   (No Baru, Tanggal Hari Ini, Item Kosong)
```

1. **Saat Simpan Berhasil (Transaksi Baru maupun Edit)**:
   - Tab tetap terbuka dan fokus tetap berada di tab transaksi tersebut (tidak dialihkan ke tab Daftar).
   - Judul tab berubah menjadi format mode Edit dengan nomor transaksi tersimpan:
     - `Edit Pesanan Pembelian : [No Transaksi]`
     - `Edit Pembelian : [No Transaksi]`
     - `Edit Pesanan Penjualan : [No Transaksi]`
     - `Edit Penjualan : [No Transaksi]`
     - `Edit Perakitan Voucher : [No Transaksi]`
     - `Edit Perakitan Perdana : [No Transaksi]`
   - ID/metadata tab aktif diselaraskan menjadi tab mode Edit untuk transaksi tersebut sehingga tidak muncul tab duplikat apabila pengguna membuka ulang transaksi yang sama dari tab Daftar.
   - Indeks edit dan field form disinkronkan dengan rekaman yang baru disimpan (termasuk status pemenuhan order, nomor nota efektif, atau akun tersimpan).
   - Tombol **Simpan [F11]** dinonaktifkan secara visual dan fungsional (`disabled` + gaya redup seperti tampilan standar pada gambar referensi), tombol **Cetak / Preview & Print** aktif, dan tombol **Hapus** aktif.
   - Begitu pengguna mengubah field atau item apa pun pada form, state menjadi kotor (*dirty*) dan tombol **Simpan [F11]** aktif kembali secara otomatis.
   - Di latar belakang, pembaruan state memicu penyegaran data daftar agar saat pengguna beralih ke tab Daftar, entri terbaru langsung terlihat.

2. **Saat Tombol Tambah / Baru [F9] Ditekan**:
   - Baik melalui klik tombol di toolbar bawah maupun shortcut keyboard `F9`, seluruh isi formulir di dalam tab aktif di-reset di tempat menjadi transaksi baru yang kosong (nomor faktur/nota baru, tanggal hari ini, item kosong, total `0`, judul tab kembali ke mode Tambah/Baru, tombol **Simpan** kembali aktif).
   - Apabila pengguna membuka transaksi baru dari menu ribbon atau dari tab Daftar, tab baru tetap dibuka/diaktifkan seperti biasa.

3. **Saat Tombol Tutup atau Ikon Silang (`×`) Ditekan**:
   - Tab transaksi hanya tertutup melalui tombol **Tutup** atau ikon silang `×` pada header tab (dengan konfirmasi simpan bila ada perubahan yang belum disimpan, serta penutupan paksa bila dipicu setelah aksi **Hapus**).

### Visual Identity & Styling

- Mempertahankan sepenuhnya bahasa desain desktop iPos existing (latar `#F4F9F6`, panel `#f8fafc`/`#eef3fb`, tombol utama hijau tua `#18492b` / `#11381d`).
- Untuk tombol **Simpan** dalam kondisi nonaktif setelah berhasil simpan, diterapkan kelas/gaya `disabled` yang jelas (latar netral redup, teks/ikon pudar, `cursor-not-allowed`, tanpa efek hover aktif) mengikuti pola visual pada gambar referensi iPos (`Edit Pesanan Pembelian`).
- Tombol **Cetak** (`Preview & Print` / `Cetak`) dan **Hapus** tampil aktif dengan kontras normal saat berada di mode Edit tersimpan; tombol **Cetak** tetap tersedia untuk preview draft atau nota tersimpan, dan tombol **Hapus** pada mode Baru bersih/kosong atau mode Edit tetap terkelola konsisten.

### Interactive Feedback & Edge Cases

- Toast notifikasi sukses tetap tampil setelah simpan berhasil.
- Shortcut `F11` diabaikan apabila tombol **Simpan** sedang dalam status `disabled` (data belum berubah sejak simpan terakhir) sehingga mencegah simpan ganda tanpa perubahan.
- Untuk modul **Penjualan** (termasuk error rollback dari server PostgreSQL) dan modul **Pembelian / Perakitan** (via `CascadeEngine`), transisi ke mode Edit hanya dijalankan apabila proses simpan benar-benar sukses (`ok`).
- Untuk **Hapus** dari dalam form **Pembelian** dan **Penjualan**, validasi izin (`purchase.delete` / `sales.delete`), kunci periode akuntansi, serta proteksi transaksi terpakai/lunas tetap dijalankan sebelum memanggil penghapusan cascade/FIFO yang sudah ada, lalu menutup tab jika penghapusan berhasil.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Pengelolaan Dirty-State Terpusat untuk Tombol Simpan**
  - *Chosen Approach*: Memanfaatkan sistem sidik jari form (*fingerprint baseline*) yang sudah ada untuk mendeteksi kapan form bersih (*clean* setelah simpan atau muat mode Edit) versus berubah (*dirty*), lalu menyinkronkan atribut `disabled` tombol Simpan pada event `input`, `change`, serta pembaruan tabel/item draft.
  - *Why*: Lebih akurat dibanding hanya mendengar satu event ketikan karena perubahan item grid, tombol diskon, pengubah metode bayar, dan dialog sumber dana juga ikut terdeteksi dengan pasti.
  - *Alternatives Considered*: Melacak flag boolean manual di setiap input — berisiko terlewat pada pembaruan programatik atau baris grid.

- **Decision 2: Reset In-Place pada Tab Aktif untuk Baru [F9] dari Dalam Form**
  - *Chosen Approach*: Membedakan pemanggilan dari dalam tab form aktif (klik tombol **Baru [F9]** atau shortcut `F9`) untuk langsung memanggil fungsi reset form di tempat, sementara tombol **Tambah/Baru** dari tab Daftar atau menu ribbon tetap membuka/mengaktifkan tab form baru.
  - *Why*: Memenuhi ekspektasi kasir yang ingin langsung menginput transaksi berikutnya di tab kerja yang sama setelah melihat nota tersimpan, tanpa menumpuk banyak tab.
  - *Alternatives Considered*: Selalu membuat tab baru — bertentangan dengan instruksi reset di dalam tab aktif.

- **Decision 3: Sinkronisasi Identitas Tab Saat Transisi Baru → Edit → Baru**
  - *Chosen Approach*: Memperbarui `tab.id`, `tab.title`, dan `tab.isEdit` pada objek tab aktif saat transaksi baru disimpan (menjadi mode Edit) maupun saat di-reset kembali lewat **Baru [F9]** (kembali ke mode Baru), termasuk memperbarui atribut `id` dan handler pada elemen tab di bar MDI.
  - *Why*: Jika pengguna kemudian membuka tab Daftar dan mengklik ganda transaksi yang barusan disimpan, sistem akan mengenali tab Edit tersebut sudah terbuka dan langsung mengaktifkannya, bukan membuka tab Edit ganda untuk faktur yang sama.
  - *Alternatives Considered*: Membiarkan `tab.id` tetap `*-baru` — berisiko membuka dua tab untuk satu nomor transaksi yang sama.

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Mapping

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       MDI Tab Manager & Dirty Tracker                   │
│  - transisi metadata tab (Baru <-> Edit) tanpa duplikasi tab            │
│  - baseline fingerprint <-> sinkronisasi status disabled tombol Simpan  │
│  - guard shortcut F11 saat tombol Simpan nonaktif                       │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────┐       ┌───────────────┐       ┌───────────────┐
│ Pesanan Beli  │       │   Pembelian   │       │ Pesanan Jual  │
│ & Penjualan   │       │ & Penjualan   │       │ & Perakitan   │
│               │       │               │       │ Voucher/Prdn  │
├───────────────┤       ├───────────────┤       ├───────────────┤
│ Simpan:       │       │ Simpan:       │       │ Simpan:       │
│  -> Edit Mode │       │  -> Edit Mode │       │  -> Edit Mode │
│  -> Clean UI  │       │  -> Clean UI  │       │  -> Clean UI  │
│ Baru [F9]:    │       │ Baru [F9]:    │       │ Baru [F9]:    │
│  -> Reset Tab │       │  -> Reset Tab │       │  -> Reset Tab │
│ Hapus:        │       │ Hapus (Baru): │       │ Hapus:        │
│  -> Tutup Tab │       │  -> Cascade   │       │  -> Tutup Tab │
│               │       │  -> Tutup Tab │       │               │
└───────┬───────┘       └───────┬───────┘       └───────┬───────┘
        │                       │                       │
        └───────────────────────┼───────────────────────┘
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│               Existing Data, Cascade & List Refresh Layer               │
│  (Tidak Dimodifikasi: FIFO Engine, CascadeEngine, saveAppState,         │
│   refreshAllUI, Jurnal Akuntansi, Struktur JSON)                        │
└─────────────────────────────────────────────────────────────────────────┘
```

### Interactive Component & State Mapping

- **Pesanan Pembelian (PO)**:
  - Setelah simpan sukses: perbarui indeks edit ke posisi rekaman pada `appState.purchaseOrders`, pertahankan item & header tersimpan (termasuk pemenuhan baris), ubah judul tab menjadi `Edit Pesanan Pembelian : [ID]`, tandai tab bersih (*clean*), nonaktifkan tombol Simpan, aktifkan Preview & Print serta Hapus, dan biarkan `saveAppState()` memperbarui tab Daftar di latar belakang.
  - Klik **Baru [F9]** / tekan `F9` di dalam form: reset form PO di tempat ke transaksi baru kosong (`Tambah Pesanan`).
  - Klik **Tutup** / `×`: tutup tab (dengan prompt simpan bila dirty).
- **Pembelian (Faktur)**:
  - Setelah `CascadeEngine.runPurchaseSaveCascade` sukses: sinkronkan `edit-purchase-index` ke `selectedPurchaseIndex` (atau pencarian berdasarkan nomor faktur), ubah judul tab menjadi `Edit Pembelian : [ID]`, tandai tab bersih, nonaktifkan tombol Simpan, aktifkan Cetak & tombol Hapus form.
  - Tambah tombol **Hapus** di toolbar bawah form Pembelian yang memanggil handler hapus dari modal (validasi izin & lock, panggil `CascadeEngine.runPurchaseDeleteCascade`, lalu tutup tab paksa).
  - Klik **Baru [F9]** / tekan `F9` di dalam form: reset form Pembelian di tempat ke transaksi baru kosong (`Tambah Pembelian`).
- **Pesanan Penjualan (SO)**:
  - Setelah simpan sukses: perbarui indeks edit ke posisi rekaman pada `appState.salesOrders`, ubah judul tab menjadi `Edit Pesanan Penjualan : [ID]`, tandai tab bersih, nonaktifkan tombol Simpan, aktifkan Preview & Print serta Hapus.
  - Klik **Baru [F9]** / tekan `F9` di dalam form: reset form SO di tempat ke transaksi baru kosong (`Tambah Pesanan`).
- **Penjualan (Faktur)**:
  - Setelah simpan & `saveAppState({ awaitRemote: true })` sukses (serta tidak terkena rollback error stok PostgreSQL): sinkronkan `edit-sale-index` ke indeks faktur pada `appState.transactions`, ubah judul tab menjadi `Edit Penjualan : [ID]`, tandai tab bersih, nonaktifkan tombol Simpan, aktifkan Cetak & tombol Hapus form.
  - Tambah tombol **Hapus** di toolbar bawah form Penjualan yang memanggil handler hapus dari modal (validasi izin & periode terbuka, konfirmasi, balik FIFO & efek transaksi via helper yang sudah ada, simpan state, lalu tutup tab paksa).
  - Klik **Baru [F9]** / tekan `F9` di dalam form: reset form Penjualan di tempat ke transaksi baru kosong (`Tambah Penjualan`).
- **Perakitan Voucher & Perakitan Perdana**:
  - Baik pada alur simpan baru maupun simpan edit via `CascadeEngine.runVoucherAssemblySaveCascade`, ketika sukses: temukan indeks nota efektif pada `appState.voucherProductions`, perbarui `vf-edit-index`, perbarui `vf-note-no` bila dinomori otomatis, muat ulang status mode Edit, ubah judul tab menjadi `Edit Perakitan Voucher : [ID]` atau `Edit Perakitan Perdana : [ID]`, tandai tab bersih, nonaktifkan tombol Simpan, serta aktifkan Preview & Print dan Hapus.
  - Klik **Baru [F9]** / tekan `F9` di dalam form: reset form perakitan di tempat sesuai jenis perakitan aktif (`Perakitan Voucher Baru` / `Perakitan Perdana Baru`).
- **Pemantauan Perubahan Form (Dirty Sync)**:
  - Listener terpusat pada area host form MDI (`input`, `change`) serta pemanggilan sinkronisasi tombol setelah render tabel draft item dan penutupan modal sumber dana memastikan tombol Simpan langsung aktif kembali setiap kali pengguna menyunting data setelah proses Simpan.
