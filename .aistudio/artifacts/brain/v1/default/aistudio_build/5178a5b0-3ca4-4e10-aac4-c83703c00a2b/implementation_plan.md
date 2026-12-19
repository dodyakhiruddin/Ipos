# Revisi Menu Tab Pengaturan, Hapus Perkiraan, & Format Input Nominal Uang

Penyesuaian antarmuka Ribbon Pengaturan agar tampil padat dalam satu layar tanpa scrollbar horizontal, penambahan fitur hapus akun di modal Edit Perkiraan beserta dialog konfirmasi kustom, serta penyeragaman seluruh kolom input nominal uang ke format teks dengan pemisah ribuan titik otomatis tanpa mengubah logika inti FIFO, HPP, penguncian transaksi/item, maupun backend `server.js`.

## User Review & Critical Decisions

> [!IMPORTANT]
> Keputusan berikut telah dikonfirmasi melalui klarifikasi pengguna dan menjadi acuan utama implementasi:

- **Dialog Konfirmasi Hapus Perkiraan**: Menggunakan modal konfirmasi kustom bertema hijau tua aplikasi (bukan dialog `confirm()` bawaan browser) dengan pesan *"Apakah Anda yakin ingin menghapus perkiraan [Kode - Nama Akun]?"*.
- **Aturan Proteksi Penghapusan Perkiraan**: Penghapusan akun dicegah apabila akun masih digunakan pada jurnal transaksi, mapping pengaturan perkiraan sistem, tertaut dengan dompet aktif, atau merupakan akun Header yang masih memiliki akun turunan. Jika memenuhi syarat dan termasuk akun bawaan, kode yang dihapus dicatat agar tidak muncul kembali saat inisialisasi ulang.
- **Format Input Nominal Uang**: Menggunakan bilangan bulat dengan pemisah ribuan titik otomatis (contoh: `71.677`) tanpa desimal koma maupun penambahan `,00` otomatis, dan dikonversi menjadi angka murni saat disimpan ke state/JSON.
- **Batas Larangan Perubahan**: Logika inti FIFO, perhitungan HPP, mekanisme penguncian transaksi/item, tampilan tabel, tema hijau tua, navigasi keyboard, serta kode backend `server.js` tidak diubah sama sekali.

---

## 1. Overview & Core Concept

- **What It Does**: Menyempurnakan tiga area pengalaman pengguna sekaligus: (1) pemadatan Ribbon tab Pengaturan agar seluruh ikon besar, ikon kecil bertumpuk, dan grup hingga *Cloud & Sync* muat utuh dalam satu layar desktop; (2) kemampuan menghapus akun perkiraan langsung dari popup Edit Perkiraan secara aman; dan (3) konsistensi input nominal uang bertitik ribuan di seluruh modul aplikasi.
- **Target Audience / Persona**: Kasir, staf administrasi toko, dan pemilik usaha yang mengelola master perkiraan akuntansi, saldo awal, serta pengaturan sistem harian pada layar desktop.
- **Key Value**: Menghilangkan kebutuhan scroll horizontal pada menu Pengaturan, mempercepat pengelolaan Bagan Akun (COA) tanpa merusak integritas jurnal, dan mencegah salah baca digit nominal uang saat entri data.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Menu Tab Pengaturan**: Pengguna mengklik tab utama Pengaturan dan langsung melihat seluruh grup (*Master & Umum*, *Konfigurasi & Analisa Sistem*, *Data Excel & Versi*, serta *Database* termasuk *Cloud & Sync*) tersusun rapat dalam satu baris layar tanpa scrollbar horizontal, dengan label kelompok tetap terbaca jelas di bagian bawah.
2. **Hapus Perkiraan dari Modal Edit**: Pengguna membuka Daftar Perkiraan, mengklik tombol Edit pada baris akun, lalu melihat tombol merah **Hapus Perkiraan** di sisi kiri tombol **Batal** pada footer modal. Mengklik tombol tersebut memunculkan dialog konfirmasi kustom bertema hijau tua; jika akun aman dihapus dan pengguna menyetujui, akun terhapus dari daftar dan state tersimpan. Jika akun masih terpakai di jurnal, dompet, mapping sistem, atau memiliki sub-akun, sistem menolak dengan pesan penjelas.
3. **Input Nominal Uang Bertitik Ribuan**: Di setiap kolom nominal uang (termasuk Nominal Saldo Awal Perkiraan, Saldo Awal Item, Kas Masuk/Keluar/Transfer, Deposit, Jurnal Manual, Biaya Persediaan, dan Detail/Kwitansi Service), mengetik angka langsung memformat ribuan dengan titik secara real-time (misal `71677` menjadi `71.677`) sambil mempertahankan posisi kursor dan navigasi keyboard (Tab/Enter/Panah), lalu menyimpan angka murni ke state.

### Visual Identity & Layout Specs

- **Ribbon Tab Pengaturan** (Hijau Tua `#144524` & Kuning Emas `#FACC15`):
  - Ikon Besar: `28px` (`w-7 h-7`)
  - Ikon Kecil: `14px` (`w-3.5 h-3.5`)
  - Font Label: `10px` (`text-[10px] leading-tight whitespace-nowrap`)
  - Jarak Ikon ke Label: `4px` (`gap-1` / `mt-1` / `ml-1`)
  - Padding & Kerapatan: `px-1.5 py-1` dengan celah antartombol/antargrup dipersempit agar total lebar seluruh grup muat 100% di viewport desktop standar tanpa horizontal scrollbar, sambil tetap menjaga label kelompok di bagian bawah.
- **Modal Konfirmasi & Tombol Hapus Perkiraan**:
  - Tombol **Hapus Perkiraan** di footer kiri modal Edit Perkiraan menggunakan gaya bahaya merah (`bg-red-600 hover:bg-red-700 text-white`) sejajar dengan tombol **Batal** dan **Simpan Perkiraan** di kanan.
  - Modal konfirmasi kustom menggunakan header hijau tua iPos 5.0 dengan teks konfirmasi eksplisit serta tombol **Batal** dan **Ya, Hapus**.
- **Konsistensi Tampilan & Navigasi**:
  - Seluruh tabel, warna hijau tua, border grid, dan shortcut keyboard (termasuk panah kiri/kanan/atas/bawah serta Enter antar sel pada grid Saldo Awal Item) tetap berjalan identik.

---

## 3. Key Product Decisions & Trade-Offs

- **Pemadatan Ribbon Khusus Tab Pengaturan vs Global Ribbon**:
  - *Chosen Approach*: Pembatasan penyesuaian hanya pada scope Ribbon Pengaturan agar ukuran, proporsi, dan label tab utama lain (Master Data, Pembelian, Penjualan, Akuntansi, Persediaan) tidak berubah.
  - *Why*: Menjaga stabilitas visual seluruh aplikasi sesuai instruksi agar tidak mengubah modul lain.
- **Proteksi Penghapusan COA + Pelacakan Kode Bawaan Terhapus**:
  - *Chosen Approach*: Memeriksa referensi akun pada jurnal tersimpan, jurnal proyeksi otomatis, mapping setting perkiraan, tautan dompet, dan sub-akun sebelum mengizinkan hapus; sekaligus mencatat kode bawaan yang dihapus agar tidak dipulihkan otomatis saat reload.
  - *Why*: Mencegah akun yatim pada buku besar/neraca sekaligus memastikan akun yang sengaja dihapus pengguna benar-benar hilang permanen.
- **Penyeragaman Input Nominal Uang ke Teks Bertitik Ribuan**:
  - *Chosen Approach*: Menggunakan atribut `type="text"` (`inputmode="numeric"`) dengan formatter ribuan titik bilangan bulat yang memelihara posisi kursor saat mengetik dan menyediakan nilai numerik bersih saat dibaca oleh handler penyimpanan.
  - *Why*: Browser memblokir titik ribuan pada `type="number"` dan sering memicu perubahan angka tidak sengaja lewat scroll mouse; konversi ke bilangan bulat murni saat penyimpanan menjaga konsistensi JSON/state tanpa `,00` maupun pembulatan ganda yang merusak kalkulasi.

---

## 4. Technical Architecture & Data Strategy

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         UI & INTERACTION LAYER                            │
├───────────────────────────┬───────────────────────┬───────────────────────┤
│   Pengaturan Ribbon       │   Daftar Perkiraan    │   Kolom Nominal Uang  │
│  - Ikon 28px / 14px       │  - Modal Edit         │  - type="text"        │
│  - Label 10px, gap 4px    │  - Tombol Hapus Merah │  - inputmode="numeric"│
│  - Layout rapat px-1.5    │  - Modal Konfirmasi   │  - Titik ribuan (.)   │
└─────────────┬─────────────┴───────────┬───────────┴───────────┬───────────┘
              │                         │                       │
              ▼                         ▼                       ▼
┌───────────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
│   Ribbon Style & Config   │ │  Validasi & Aksi    │ │  Formatter & Parser │
│  - Tanpa scroll horizontal│ │  - Cek jurnal/map   │ │  - Tampilan: 71.677 │
│  - Grup bawah tetap ada   │ │  - Cek dompet/child │ │  - Simpan: Number() │
└───────────────────────────┘ └──────────┬──────────┘ └──────────┬──────────┘
                                         │                       │
                                         ▼                       ▼
                              ┌─────────────────────────────────────────────┐
                              │         Client State & Persistence          │
                              │  - COA + daftar kode bawaan terhapus        │
                              │  - Angka murni (tanpa mengubah FIFO/HPP)    │
                              └─────────────────────────────────────────────┘
```

### Interactive Component & State Mapping

- **Ribbon Pengaturan**: Menyesuaikan ukuran SVG ikon besar (`28px`) dan ikon kecil (`14px`), ukuran font label (`10px`), jarak ikon-label (`4px`), serta padding horizontal/vertikal rapat (`px-1.5 py-1`) pada grup dan tombol tanpa menyembunyikan label grup bawah dan tanpa mengubah logika pembukaan sub-modul maupun hak akses.
- **Modal Edit Perkiraan & Penghapusan**:
  - Saat mode Edit aktif (`isEdit === true`), footer modal menampilkan tombol **Hapus Perkiraan** (merah) di sebelah kiri tombol **Batal**.
  - Klik tombol membuka state modal konfirmasi kustom yang menampilkan `[Kode - Nama Akun]`.
  - Konfirmasi memanggil fungsi hapus di store akuntansi: memvalidasi apakah kode dipakai di jurnal, setting mapping, tautan dompet, atau memiliki akun anak. Jika lolos, akun dihapus dari daftar COA, kode bawaan (bila termasuk seed) dicatat ke daftar pengecualian re-seed, state disimpan, dan tampilan tabel Daftar Perkiraan diperbarui.
- **Kolom Input Nominal Uang**:
  - Mengaudit dan memperbarui seluruh input nominal uang yang masih bertipe `number` (Saldo Awal Perkiraan, Kas Masuk/Keluar/Transfer, Deposit Pelanggan/Supplier/Saldo, Debit/Kredit Jurnal Manual, Harga Pokok Persediaan, Harga Pokok Saldo Awal Item, Modal/Harga Service Detail & Kwitansi) menjadi `type="text"` bertitik ribuan otomatis.
  - Memastikan handler `oninput` dan fungsi simpan di setiap modul mengonversi string bertitik menjadi angka murni sebelum perhitungan subtotal, keseimbangan debit-kredit, dan penyimpanan ke state/JSON, serta mempertahankan navigasi tombol panah dan `Enter` pada tabel.
  - Input non-uang (seperti `Qty`, `Tahun`, `Digit Count`, `No Terakhir`, `Persen %`, `Hari Tempo`, `Kalibrasi mm`, `Level COA`, `Threshold`) tetap dibiarkan sesuai fungsinya agar tidak mengganggu input desimal kalibrasi/persentase maupun stepper angka.
