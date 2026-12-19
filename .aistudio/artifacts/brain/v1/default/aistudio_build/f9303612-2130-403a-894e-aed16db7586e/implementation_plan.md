# Penyeragaman Alur Kerja Tab & UX/UI Enam Modul Transaksi

Menyeragamkan perilaku tombol **Simpan**, **Tambah / Baru [F9]**, dan **Tutup** beserta manajemen buka/tutup tab dan penyegaran daftar pada keenam modul transaksi utama (**Pesanan Pembelian**, **Pembelian**, **Pesanan Penjualan (SO)**, **Penjualan**, **Perakitan Voucher**, dan **Perakitan Perdana**) agar seluruh operasional transaksi memiliki ritme kerja yang konsisten, cepat, dan aman dari data ganda. Perubahan sepenuhnya berada pada lapisan antarmuka (UI/UX), manajemen tab MDI, serta reset state formulir di frontend tanpa mengubah logika bisnis atau penyimpanan data.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Seluruh keputusan UX berikut telah dikonfirmasi pada tahap klarifikasi awal dan menjadi acuan utama implementasi:

- **Daftar Riwayat Perakitan Voucher & Perdana**: Tetap menggunakan tab bersama **Daftar Perakitan**, namun sistem secara otomatis menyetel filter jenis (`Perakitan Voucher` atau `Perakitan Perdana`) sesuai dokumen yang baru disimpan atau ditutup.
- **Konfirmasi Reset Tombol Baru [F9]**: Saat tombol **Baru [F9]** (atau pintasan keyboard `F9`) ditekan di dalam tab formulir yang sudah memiliki perubahan belum tersimpan, sistem menampilkan dialog konfirmasi terlebih dahulu sebelum mereset formulir.
- **Konfirmasi Tombol Tutup**: Saat tombol **Tutup** ditekan pada tab formulir yang memiliki perubahan belum tersimpan, sistem tetap menampilkan dialog konfirmasi (Simpan & Tutup / Tutup Tanpa Simpan / Batal) sebelum menutup tab dan mengarahkan kembali ke tab Daftar modul terkait.
- **Label Tombol Input Baru**: Tombol di dalam tab formulir tetap mempertahankan label **`Baru [F9]`**, sedangkan tombol di halaman Daftar tetap menggunakan **`Tambah`** (atau **`Perakitan Voucher Baru`** / **`Perakitan Perdana Baru`**) agar operator kasir dan gudang tidak perlu beradaptasi ulang terhadap nama tombol yang sudah dikenal.

> [!WARNING]
> **Batasan Ketat (Strict Guardrails)**: Mesin FIFO, perhitungan HPP, proses *cascade recalculation* otomatis pada Pembelian dan Perakitan, jurnal akuntansi otomatis, aturan penguncian transaksi/periode tutup buku, serta struktur data JSON dan database tenant **tidak akan disentuh atau dimodifikasi sama sekali**.

---

## 1. Overview & Core Concept

- **What It Does**: Menghadirkan siklus hidup tab formulir yang seragam di enam modul transaksi:
  1. **Simpan**: Menyimpan transaksi (baru maupun edit) -> menuntaskan proses cetak struk/nota jika aktif -> menutup tab formulir secara otomatis -> kembali ke tab **Daftar** masing-masing modul -> menyegarkan tabel Daftar sehingga transaksi yang baru disimpan langsung terlihat di baris teratas/terbaru.
  2. **Tambah / Baru [F9]**: Dari halaman **Daftar**, membuka tab formulir baru yang kosong. Dari dalam tab formulir yang sedang terbuka (baik mode input baru maupun mode edit), mengonfirmasi jika ada draf kotor lalu mereset seluruh state formulir di tab tersebut menjadi transaksi baru kosong lengkap dengan pembaruan judul tab.
  3. **Tutup**: Menutup tab transaksi secara manual (dengan penjagaan konfirmasi bila ada perubahan belum disimpan) dan selalu mengembalikan layar ke tab **Daftar** modul terkait.
- **Target Audience / Persona**: Kasir, admin penjualan, staf pembelian/gudang, serta operator perakitan voucher & kartu perdana yang bekerja dengan ritme input berulang (*high-throughput back-office & POS*).
- **Key Value**: Menghilangkan kebingungan setelah menekan **Simpan** (sebelumnya form tetap terbuka dalam kondisi reset sehingga terasa seperti belum tersimpan atau berisiko terinput ulang), mencegah penumpukan tab edit/baru yang tidak tertutup, dan memastikan operator selalu langsung melihat hasil transaksi terbarunya di tabel Daftar.

---

## 2. User Experience & Visual Design

### Key User Flows

```
[Halaman Daftar Modul]
   │
   ├── Klik "Tambah" / "Perakitan Baru" ──► Buka Tab Formulir Baru (Mode Input)
   │
   ├── Klik Ganda / "Edit" Baris ─────────► Buka Tab Formulir Edit (Judul: Edit ...)
   │
   ▼
[Tab Formulir Transaksi Aktif]
   │
   ├── Tekan "Simpan" [F11]
   │      ├── Validasi & Simpan Data (+ Cetak Otomatis jika aktif)
   │      ├── Jika Gagal ──► Tab Tetap Terbuka & Tampilkan Pesan Error
   │      └── Jika Sukses ─► Tutup Tab Form Otomatis
   │                          ──► Buka/Fokus Tab Daftar Modul (+ Auto-Filter Jenis utk Perakitan)
   │                          ──► Set Urutan "Terbaru" & Refresh Tabel Daftar (Baris Teratas)
   │
   ├── Tekan "Baru [F9]" / Tombol F9
   │      ├── Cek Perubahan Belum Disimpan (Dirty Check)
   │      ├── Jika Kotor ──► Dialog Konfirmasi Reset
   │      └── Reset State In-Place pada Tab Aktif:
   │             • Nomor transaksi otomatis baru
   │             • Tanggal & jam saat ini
   │             • Daftar item / bahan baku / hasil rakit kosong
   │             • Supplier / Pelanggan / Akun kembali kosong/default
   │             • Subtotal, diskon, pajak, DP, & grand total kembali 0
   │             • Judul tab berubah menjadi mode input baru
   │
   └── Tekan "Tutup"
          ├── Cek Perubahan Belum Disimpan (Dirty Check)
          │      • Ya (Simpan) ──► Jalankan Simpan & Tutup ke Daftar
          │      • Tidak       ──► Tutup Tanpa Simpan & Kembali ke Daftar Modul
          │      • Batal       ──► Tetap di Tab Formulir
          └── Jika Bersih ────► Tutup Tab & Kembali ke Tab Daftar Modul
```

### Visual Identity & Theme

- **Aesthetic Direction**: Mempertahankan desain antarmuka kompak ala ERP desktop klasik yang sudah ada di aplikasi (*high-density workspace*, tabel grid tajam, dan bar tab MDI).
- **Color Palette & Mood**: Tetap menggunakan palet eksisting hijau IPOS (`#18492b` / `#133b22`), aksen emas tombol simpan (`#eab308` / `#facc15`), latar abu-abu lembut (`bg-slate-50` / `#F4F9F6`), serta indikator warna status masing-masing modul tanpa perubahan tema visual.
- **Typography & Hierarchy**: Mempertahankan ukuran kontrol ringkas (`text-xs` / `11px–12px`), font monospasi untuk nomor faktur, tanggal/jam, dan nominal rupiah, serta judul tab dinamis yang jelas membedakan mode **`Tambah ...` / `Perakitan ... Baru`** dengan mode **`Edit ...`**.
- **Component Styling & Layout**: Seluruh posisi tombol footer (`Baru [F9]`, `Simpan [F11]`, `Edit`, `Preview & Print` / `Cetak`, `Hapus`, dan `Tutup` di pojok kanan) dipertahankan agar ergonomis dan familiar bagi pengguna lama.

### Interactive Feedback & Motion

- **Toast & Alert Konsisten**: Toast sukses tetap muncul setelah penyimpanan berhasil dan tab berpindah ke Daftar, sehingga pengguna mendapat konfirmasi ganda (notifikasi visual + munculnya baris baru di bagian atas tabel Daftar).
- **Penyorotan Baris Baru/Teredit**: Setelah kembali ke tab Daftar, baris transaksi yang baru disimpan dipilih/disorot (*row selection highlight*) agar mudah langsung dicek, dicetak ulang, atau dibagikan.
- **Perlindungan Draf Kotor**: Penjagaan dirty-state (`isFormTabDirty`) diperbarui setiap kali tab direset ke mode input baru agar tab yang baru dikosongkan tidak memicu konfirmasi palsu jika langsung ditutup.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Reset In-Place pada Tab Saat Menekan `Baru [F9]` vs Membuka Tab Baru Terpisah**
  - *Chosen Approach*: Saat berada di dalam tab transaksi yang sedang terbuka (termasuk saat mode **Edit**), tombol `Baru [F9]` mereset tab yang **sedang aktif** secara *in-place* menjadi formulir input baru yang kosong, mengubah `isEdit` menjadi `false`, dan memperbarui judul tab.
  - *Why*: Mencegah penumpukan tab duplikat saat kasir/admin berpindah dari melihat faktur lama ke membuat faktur baru, serta sesuai langsung dengan spesifikasi alur kerja yang diminta.
  - *Alternatives Considered*: Membuka tab `*-baru` baru sambil membiarkan tab edit terbuka — ditolak karena menyisakan tab edit usang dan tidak mereset form aktif sesuai permintaan.

- **Decision 2: Normalisasi Filter Daftar Saat Kembali dari Simpan**
  - *Chosen Approach*: Sebelum merender ulang tabel Daftar setelah **Simpan**, sistem memastikan dropdown urutan (`Urutkan`) berada pada mode **`Terbaru`**, menyesuaikan filter jenis pada **Daftar Perakitan** (`VOUCHER` atau `PERDANA`), serta melonggarkan filter tanggal/pencarian hanya jika transaksi yang baru disimpan akan tersembunyi oleh filter aktif (misalnya pengguna sebelumnya memfilter tanggal lama atau mengetik kata kunci pencarian lain).
  - *Why*: Menjamin transaksi yang baru disimpan selalu langsung tampak di baris paling atas tabel Daftar tanpa harus memodifikasi tanggal dokumen asli atau struktur data transaksi yang dipakai mesin FIFO/akuntansi.
  - *Alternatives Considered*: Mengubah timestamp `date` transaksi edit menjadi `now()` — ditolak keras karena melanggar *strict guardrail* (akan mengacaukan kronologi replay FIFO dan HPP).

- **Decision 3: Koordinasi Tutup Tab saat Konfirmasi "Simpan & Tutup"**
  - *Chosen Approach*: Memusatkan logika penutupan pasca-simpan dan penutupan manual ke dalam satu koordinator navigasi tab modul (*module list router*) sehingga baik klik tombol **Simpan** langsung maupun klik **Tutup -> Ya (Simpan)** sama-sama menutup tab form sekali saja dan mendarat tepat di tab **Daftar** modul tersebut (bukan kembali ke Dashboard atau tab riwayat sebelumnya).
  - *Why*: Menghindari konflik ganda antara handler simpan dan handler tutup tab MDI ketika pengguna menutup tab dari Dashboard atau modul lain.
  - *Alternatives Considered*: Mengandalkan riwayat tab global (`tabHistory`) — ditolak karena jika form dibuka dari Menu Utama atau Ribbon, `Tutup` tidak akan mengarah ke Daftar modul.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Tab & Form Lifecycle Coordinator                     │
│  (Mapping 6 Modul: PO, Pembelian, SO, Penjualan, Rakit Voucher/Perdana) │
└────────────┬──────────────────────┬──────────────────────┬──────────────┘
             │                      │                      │
             ▼                      ▼                      ▼
┌─────────────────────┐  ┌─────────────────────┐  ┌───────────────────────┐
│   Aksi "Simpan"     │  │ Aksi "Tambah/Baru"  │  │     Aksi "Tutup"      │
├─────────────────────┤  ├─────────────────────┤  ├───────────────────────┤
│ 1. Validasi & Simpan│  │ • Dari Daftar:      │  │ 1. Cek Dirty State    │
│    (via Engine/Store│  │   Buka/Fokus Tab    │  │ 2. Konfirmasi jika    │
│    eksisting)       │  │   Input Baru Kosong │  │    ada perubahan      │
│ 2. Tunggu Cetak jika│  │ • Dari Dalam Tab:   │  │    (Ya -> alur Simpan)│
│    fitur cetak aktif│  │   Konfirmasi jika   │  │ 3. Tutup Tab Tanpa    │
│ 3. Tutup Tab Form   │  │   kotor -> Reset    │  │    Simpan             │
│    tanpa re-prompt  │  │   state in-place &  │  │ 4. Navigasi ke Tab    │
│ 4. Buka Tab Daftar  │  │   ubah judul tab    │  │    Daftar Modul       │
│ 5. Set Sort Terbaru │  └─────────────────────┘  └───────────────────────┘
│    & Render Tabel   │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────────────────────────────────────────────────────────┐
│               Lapisan Bisnis & Penyimpanan (TIDAK DIUBAH)               │
│  FifoEngine • CascadeEngine • AccountingStore • Persediaan • Tenant DB  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **Registri Konfigurasi Navigasi Modul (Frontend UI Only)**: Peta konfigurasi untuk ke-6 modul yang memetakan identitas form (`po-form-modal`, `purchase-form-modal`, `so-form-modal`, `sale-form-modal`, dan `vf-form-modal` dengan pembeda `assemblyType` `VOUCHER` vs `PERDANA`) ke:
  - Target view & sub-tab Daftar (`pembelian:po`, `pembelian:pembelian`, `kasir:so`, `kasir:jual`, `cetakvoucher`).
  - Prefix filter tabel Daftar (`po`, `beli`, `so`, `jual`, `vf`) beserta fungsi render masing-masing.
  - Fungsi reset form in-place dan judul tab mode input baru.
- **State Tab Form Aktif**:
  - `isEdit`: Status boolean tab form (`true` saat mengedit dokumen, berubah menjadi `false` saat direset melalui `Baru [F9]`).
  - `assemblyType`: Khusus formulir Perakitan, mempertahankan jenis aktif (`VOUCHER` atau `PERDANA`) ketika direset di dalam tab maupun saat menentukan auto-filter di Daftar Perakitan.
  - `cleanFingerprint`: Sidik jari baseline formulir untuk deteksi perubahan belum tersimpan (*dirty check*) yang selalu diperbarui setelah proses reset.

### Interactive Component & State Mapping

| Modul Transaksi | Aksi Simpan Berhasil | Aksi `Tambah` (dari Daftar) / `Baru [F9]` (di dalam Tab) | Aksi `Tutup` (Form Tab) |
| :--- | :--- | :--- | :--- |
| **1. Pesanan Pembelian** | Tutup tab form -> buka Daftar Pesanan Pembelian -> set urutan `Terbaru` & refresh tabel PO | Dari Daftar: buka tab `Tambah Pesanan`. Di tab: konfirmasi jika kotor -> reset no PO, tanggal/jam kini, supplier, item, diskon/PPN/DP ke `0`, judul ke `Tambah Pesanan` | Cek dirty -> konfirmasi jika ada perubahan -> tutup tab -> buka Daftar Pesanan Pembelian |
| **2. Pembelian** | Tutup tab form -> buka Daftar Pembelian -> set urutan `Terbaru` & refresh tabel Pembelian | Dari Daftar: buka tab `Tambah Pembelian`. Di tab: konfirmasi jika kotor -> reset no faktur `BLI`, tanggal/jam kini, supplier, ref PO, mode bayar/tempo, item & total ke `0`, judul ke `Tambah Pembelian` | Cek dirty -> konfirmasi jika ada perubahan -> tutup tab -> buka Daftar Pembelian |
| **3. Pesanan Penjualan (SO)** | Tutup tab form -> buka Daftar Pesanan Penjualan -> set urutan `Terbaru` & refresh tabel SO | Dari Daftar: buka tab `Tambah Pesanan`. Di tab: konfirmasi jika kotor -> reset no SO, tanggal/jam kini, pelanggan, item, diskon/PPN/DP ke `0`, judul ke `Tambah Pesanan` | Cek dirty -> konfirmasi jika ada perubahan -> tutup tab -> buka Daftar Pesanan Penjualan |
| **4. Penjualan** | Tutup tab form -> buka Daftar Penjualan -> set urutan `Terbaru` & refresh tabel Penjualan | Dari Daftar: buka tab `Tambah Penjualan`. Di tab: konfirmasi jika kotor -> reset no faktur `JUA`, tanggal/jam kini, pelanggan & kunci pelanggan, ref SO, bukti transfer, item & total ke `0`, judul ke `Tambah Penjualan` | Cek dirty -> konfirmasi jika ada perubahan -> tutup tab -> buka Daftar Penjualan |
| **5. Perakitan Voucher** | Tutup tab form -> buka Daftar Perakitan -> set filter jenis `VOUCHER`, urutan `Terbaru` & refresh riwayat | Dari Daftar: buka tab `Perakitan Voucher Baru`. Di tab: konfirmasi jika kotor -> reset no nota, tanggal kini, akun keluar, catatan, tabel bahan/hasil ke 1 baris kosong & total ke `0`, judul ke `Perakitan Voucher Baru` | Cek dirty -> konfirmasi jika ada perubahan -> tutup tab -> buka Daftar Perakitan (filter `VOUCHER`) |
| **6. Perakitan Perdana** | Tutup tab form -> buka Daftar Perakitan -> set filter jenis `PERDANA`, urutan `Terbaru` & refresh riwayat | Dari Daftar: buka tab `Perakitan Perdana Baru`. Di tab: konfirmasi jika kotor -> reset no nota, tanggal kini, akun keluar, catatan, tabel bahan/hasil ke 1 baris kosong & total ke `0`, judul ke `Perakitan Perdana Baru` | Cek dirty -> konfirmasi jika ada perubahan -> tutup tab -> buka Daftar Perakitan (filter `PERDANA`) |

### Key Sequences & Integrations

1. **Alur Simpan Aman dengan Penjagaan Tab**:
   - Handler simpan masing-masing modul tetap menjalankan validasi input, pengecekan periode tutup buku, dan eksekusi penyimpanan/`CascadeEngine` eksisting tanpa modifikasi logika stok atau jurnal.
   - Hanya ketika status penyimpanan sukses (`true`), koordinator menyelesaikan penutupan tab form (melewati dialog konfirmasi draf kotor karena baru tersimpan), memindahkan fokus ke tab Daftar modul terkait, memastikan transaksi tersimpan tidak terhalang filter pencarian/urutan, lalu memanggil render ulang tabel Daftar dan menyorot baris transaksi yang baru disimpan.
2. **Alur Reset Formulir In-Place (`Baru [F9]` dan tombol keyboard `F9`)**:
   - Membedakan pemanggilan dari halaman Daftar/menu (membuka atau mengaktifkan tab input baru) dengan pemanggilan dari dalam tab formulir aktif (baik tombol `Baru [F9]` di footer maupun penekanan tombol keyboard `F9`).
   - Di dalam tab aktif: memeriksa `isFormTabDirty`, menampilkan dialog konfirmasi jika terdapat perubahan belum tersimpan, lalu memanggil fungsi reset formulir masing-masing modul (`resetPoFormForNew`, `resetPurchaseFormForNew`, `resetSoFormForNew`, `resetSaleFormForNew`, atau `resetVoucherFormForNew`), memperbarui `tab.isEdit = false`, memperbarui ID/judul tab agar konsisten, membersihkan status *dirty*, dan memfokuskan kursor ke baris input item pertama.
3. **Alur Penutupan Manual (`Tutup` & Ikon Close Tab)**:
   - Saat tab formulir dari salah satu dari 6 modul ditutup melalui tombol **Tutup** atau kontrol penutup tab, sistem tetap menjalankan pemeriksaan perubahan belum tersimpan sesuai preferensi yang dikonfirmasi, lalu setelah penutupan tab form selesai, mengarahkan tampilan aktif langsung ke tab Daftar modul asal (membuka tab Daftar apabila sebelumnya belum terbuka).
