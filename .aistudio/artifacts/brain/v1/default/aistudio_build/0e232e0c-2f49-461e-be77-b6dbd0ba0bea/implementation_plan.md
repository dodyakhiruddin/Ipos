# Penyempurnaan Alur Tarik Pesanan (SO) pada Faktur Penjualan

Menyempurnakan dialog **Tarik Pesanan (SO)** dan proteksi header **Pelanggan** pada form Faktur Penjualan agar pemilihan pesanan menjadi lebih cepat sesuai pelanggan aktif sekaligus mencegah ketidaksesuaian identitas pelanggan setelah item SO ditarik—tanpa mengubah logika FIFO, stok, maupun harga kesepakatan SO.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Seluruh keputusan alur kerja berikut telah dikonfirmasi dan akan diterapkan konsisten pada mode **Tambah Faktur Baru** maupun **Edit Faktur Penjualan**.

- **Penghapusan Baris Item SO**: Diizinkan menghapus baris item hasil Tarik SO melalui tombol **Hapus Detail** atau aksi hapus baris pada draf. Jika seluruh baris bertanda SO telah dihapus, referensi SO otomatis dilepas dan pilihan Pelanggan dibuka kembali.
- **Kondisi Daftar SO Kosong Saat Terfilter**: Ketika pelanggan yang dipilih di header tidak memiliki SO aktif, modal menampilkan status kosong yang informatif beserta tombol **Tampilkan Semua SO** agar kasir/admin tetap bisa beralih melihat semua SO aktif tanpa menutup dialog.
- **Cakupan Penguncian Kontrol Pelanggan**: Selama masih ada item terhubung SO pada faktur (baik saat buat faktur baru maupun edit faktur yang memiliki Ref SO), dropdown Pelanggan beserta input pencarian cepat dan tombol **Edit** / **Cari Pelanggan** di sebelahnya ikut dikunci.

---

### 1. Overview & Core Concept

- **What It Does**:
  1. Memfilter daftar Pesanan Penjualan (SO) aktif secara otomatis pada modal Tarik Pesanan sesuai Pelanggan yang dipilih di header Faktur Penjualan (apabila bukan `UMUM` atau kosong), lengkap dengan indikator filter aktif dan tombol toggle **Tampilkan Semua SO**.
  2. Mengunci seluruh kontrol pemilihan Pelanggan di header Faktur Penjualan segera setelah SO ditarik masuk, dan membukanya kembali secara otomatis saat seluruh item SO dihapus atau saat form di-reset (`Baru [F9]` / setelah simpan).
- **Target Audience / Persona**: Kasir grosir, admin penjualan, dan staf back-office yang memproses faktur dari Pesanan Penjualan (SO) pelanggan tetap maupun pelanggan umum.
- **Key Value**: Mempercepat pencarian SO milik pelanggan tertentu dan menghilangkan risiko kesalahan human-error berupa penggantian nama pelanggan setelah harga/item kesepakatan SO masuk ke faktur.

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Membuka Tarik Pesanan (SO) dengan Pelanggan Kosong / UMUM**:
     - Kasir membuka Faktur Penjualan baru, Pelanggan masih kosong atau bertipe `UMUM` (termasuk `UMUM (Pelanggan Retail)`).
     - Kasir menekan ikon kaca pembesar pada kolom `Pesanan` → modal menampilkan seluruh daftar SO aktif yang masih memiliki sisa qty untuk diproses.
  2. **Membuka Tarik Pesanan (SO) dengan Pelanggan Tertentu**:
     - Kasir memilih pelanggan (mis. `TOKO BERKAH`) lalu menekan ikon kaca pembesar `Pesanan`.
     - Modal menampilkan bar filter ringkas di atas tabel (`Filter Pelanggan: TOKO BERKAH`) dengan tombol aksi `Tampilkan Semua SO`, dan tabel hanya memuat SO aktif milik `TOKO BERKAH`.
     - Jika pelanggan tersebut belum memiliki SO aktif, area tabel menampilkan pesan kosong yang jelas disertai tombol langsung `Tampilkan Semua SO` untuk menonaktifkan filter sementara.
  3. **Penguncian Pelanggan Setelah SO Ditarik**:
     - Setelah SO dipilih (atau saat membuka Edit Faktur yang sudah terhubung ke sebuah SO), field `Pelanggan` otomatis terisi sesuai pemilik SO dan langsung masuk ke status terkunci (`disabled` dengan latar abu-abu lembut `bg-slate-100` dan tooltip penjelasan).
     - Tombol Edit Pelanggan (`pensil`) dan Cari Pelanggan (`kaca pembesar`) di sebelah kanan dropdown ikut dinonaktifkan dengan opasitas redup agar tidak ada jalur samping untuk mengubah pelanggan.
  4. **Pembukaan Kunci Pelanggan**:
     - Jika kasir menghapus semua baris item SO dari tabel draf, referensi `Ref SO` otomatis dikosongkan (`-`), notifikasi informatif muncul, dan kontrol Pelanggan kembali aktif.
     - Demikian juga ketika kasir menekan tombol `Baru [F9]` atau selesai menyimpan faktur (reset form).
- **Visual Identity & Theme**:
  - Mengikuti tata letak desktop padat ala iPos 5 yang sudah berjalan (`#f8fafc` header/footer, aksen hijau `#18492b` dan biru `sky-700`, font ringkas 11px–12px, serta angka `tabular-nums` pada tabel).
  - Bar filter pelanggan di dalam modal Tarik Pesanan disajikan sebagai kontrol fungsional datar dengan pembatas garis tipis (`border-slate-200`), tanpa lencana pill statis yang berlebihan.
- **Interactive Feedback**:
  - Tombol toggle filter langsung merespons dalam satu klik (`Tampilkan Semua SO` ↔ `Filter: <Pelanggan>`).
  - Kontrol Pelanggan yang terkunci menampilkan tooltip berisi nomor SO pengunci saat diarahkan kursor.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Deteksi Pelanggan UMUM Menggunakan Pencocokan Awalan (`UMUM`)**
  - *Chosen Approach*: Menganggap nilai kosong maupun nama pelanggan yang diawali kata `UMUM` (case-insensitive, mencakup `UMUM` dan `UMUM (Pelanggan Retail)`) sebagai pelanggan non-spesifik yang menampilkan semua SO aktif.
  - *Why*: Data master pelanggan bawaan menggunakan label seperti `UMUM (Pelanggan Retail)` sementara fallback transaksi memakai `UMUM`. Pencocokan eksak saja akan keliru memfilter pelanggan retail seolah pelanggan khusus.
  - *Alternatives Considered*: Hanya mengecek string `'UMUM'` persis, yang berisiko menghasilkan daftar kosong untuk pelanggan retail bawaan.
- **Decision 2: Penguncian Berlaku Berbasis Keberadaan Item Terhubung SO**
  - *Chosen Approach*: Status kunci Pelanggan dievaluasi dari kombinasi `Ref SO` aktif dan adanya minimal satu baris item bertanda berasal dari SO (`fromOrder`). Penghapusan seluruh item SO otomatis membersihkan `Ref SO` sehingga kunci terbuka kembali—selaras dengan mekanisme Tarik Pesanan Pembelian (PO).
  - *Why*: Menjamin konsistensi perilaku antara alur Pembelian (PO) dan Penjualan (SO), serta memenuhi kebutuhan pembatalan item SO di draf tanpa memaksa pengguna menutup atau me-reset seluruh faktur bila sudah ada input lain.
  - *Alternatives Considered*: Tetap melarang penghapusan baris SO dan hanya membuka kunci lewat tombol `Baru [F9]`; opsi ini ditolak sesuai konfirmasi pengguna.
- **Decision 3: Isolasi Ketat terhadap Logika Inti FIFO, Stok, dan Harga SO**
  - *Chosen Approach*: Tidak memodifikasi perhitungan pemotongan layer FIFO, validasi stok gudang, maupun mekanisme harga kesepakatan SO (`fromOrder`) pada saat tarik SO maupun simpan faktur.
  - *Why*: Menjaga integritas akuntansi HPP FIFO dan kesepakatan harga pesanan yang telah teruji.

---

### 4. Technical Architecture & Data Strategy

- **Architecture & Flow Diagram**:

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                      FORM HEADER FAKTUR PENJUALAN                         │
│                                                                           │
│  [Dropdown Pelanggan + Searchable Input] [Edit] [Cari]                    │
│     │                                        ▲                            │
│     │ value (Kosong/UMUM vs Spesifik)        │ lock = hasSoId &&          │
│     ▼                                        │        hasFromOrderItems   │
│  ┌────────────────────────────────────┐      │                            │
│  │    Modal Tarik Pesanan (SO)        │      │                            │
│  │  • Filter otomatis jika spesifik   │      │                            │
│  │  • Toggle "Tampilkan Semua SO"     │──────┴──► Sinkronisasi Kunci      │
│  │  • Empty state + tombol buka semua │           • Baru / Edit / Reset   │
│  └────────────────────────────────────┘           • Hapus Detail Item SO  │
│                                                   • Switch Tab Form       │
└───────────────────────────────────────────────────────────────────────────┘
```

- **State & Component Mapping**:
  - **Picker State**: Menyimpan informasi filter pelanggan aktif (`customerFilter`) serta flag toggle sementara (`showAllCustomers`) selama modal Tarik Pesanan terbuka, dan meresetnya saat modal ditutup.
  - **Source Filtering & Rendering**: Penyedia daftar sumber SO memeriksa `customerFilter` ketika `showAllCustomers` bernilai `false`; renderer daftar memperbarui banner filter, tombol toggle, dan isi tabel (termasuk tombol aksi pada kondisi kosong).
  - **Customer Lock Synchronizer**: Satu fungsi sinkronisasi terpusat membaca `Ref SO` dan status `fromOrder` pada array item draf untuk mengatur properti `disabled`, kelas visual `bg-slate-100`, `pointer-events-none`, serta tooltip pada elemen select asli, input autocomplete searchable-select, tombol panah dropdown, dan tombol aksi Edit/Cari Pelanggan.
  - **Lifecycle Hooks**: Sinkronisasi kunci dijalankan saat menarik SO, membuka form (mode Baru maupun Edit), menghapus item draf, mereset form (`Baru [F9]` / setelah simpan), me-refresh dropdown pelanggan, serta saat berpindah antar-tab form yang terbuka.
