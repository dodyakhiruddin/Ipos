# Perbaikan Tata Letak Cetak Opname Voucher

Perbaikan menyeluruh pada generator lembar **Cetak Opname Voucher** agar setiap tulisan item terbaca jelas tanpa tertimpa garis, dilengkapi garis pemisah antar-kolom (**Kode Voucher**, **Sistem**, **Fisik**, **Selisih**) serta header judul pemisah untuk setiap provider (**Axis**, **Indosat**, **Telkomsel**, **Smart**, **Three**, **XL**, dll.) pada tampilan preview, unduh PNG/JPG, dan cetak A4.

## User Review & Critical Decisions

> [!IMPORTANT] Seluruh permintaan revisi telah dimasukkan ke dalam rencana ini dan siap ditinjau kembali sebelum pengerjaan kode dilakukan.

- **Cakupan Perbaikan**: Menyelaraskan rendering pada preview layar, ekspor gambar PNG/JPG (`html2canvas`), dan cetak kertas A4.
- **Garis Antar-Kolom**: Menambahkan garis vertikal pemisah yang tegas di antara kolom **Kode Voucher**, **Sistem**, **Fisik**, dan **Selisih** (lengkap dengan bingkai tabel yang rapi) disertai padding kiri-kanan agar teks dan angka tidak menempel ke garis.
- **Header Judul Per Provider**: Menambahkan baris judul pembeda untuk setiap provider (misalnya **AXIS**, **INDOSAT**, **TELKOMSEL**, **SMART**, **THREE**, **XL**) sebelum daftar itemnya—dan mengulang header tersebut bila satu provider berlanjut ke kolom atau halaman berikutnya agar tetap mudah dikenali.
- **Keterbacaan & Format Kertas**: Tetap mempertahankan jarak baris yang lega (tanpa menimpa teks), 4 kolom utama, dan format setengah kertas A4 (**Atas** / **Bawah**) dengan pemisahan halaman otomatis.

## 1. Overview & Core Concept

- **What It Does**: Menghasilkan lembar kerja stok opname khusus item berkategori awalan `V` (Voucher) dalam format setengah kertas A4 yang rapi, memiliki kotak isian jelas untuk ditulis tangan, dan terkelompok berdasarkan nama provider.
- **Target Audience / Persona**: Kasir, petugas gudang, dan admin toko yang melakukan penghitungan fisik voucher harian maupun berkala.
- **Key Value**: Menghilangkan masalah teks terpotong/terhalang garis sekaligus mempermudah pencarian dan pengisian stok fisik berkat pemisah kolom vertikal dan judul provider yang jelas.

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. Pengguna membuka menu **Master Data → Cetak Opname Voucher**.
  2. Pengguna memilih tanggal cetak, posisi kertas (**Atas** atau **Bawah**), filter kategori, dan opsi sembunyikan stok 0.
  3. Area **Preview** menampilkan tabel grid penuh (garis horizontal & vertikal antar-kolom) dengan header biru navy di puncak tiap kolom dan sub-header judul untuk masing-masing provider (**AXIS**, **XL**, **THREE**, dll.).
  4. Pengguna mengklik **Unduh PNG**, **Unduh JPG**, atau **Cetak A4**, dan memperoleh hasil cetakan/gambar dengan jarak teks aman dari garis serta pengelompokan provider yang identik.
- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Lembar kerja operasional berstruktur grid tegas di atas latar putih bersih (`#FFFFFF`) agar nyaman dibaca sekilas dan diisi menggunakan pulpen.
  - *Color Palette*:
    - Header kolom utama: latar biru navy (`#0F3D7A`), teks putih (`#FFFFFF`), dengan garis pemisah vertikal tipis antar-judul kolom.
    - Header judul provider: latar biru muda lembut (`#E0ECFF`), teks biru navy tebal huruf kapital (`#0F3D7A`) dengan aksen garis batas biru navy (`#0F3D7A`) sehingga langsung memisahkan grup provider seperti **AXIS**, **XL**, atau **THREE**.
    - Baris item: teks gelap pekat (`#0F172A`), garis pemisah baris abu-abu (`#94A3B8`), dan garis pemisah vertikal antar-kolom (`#94A3B8`) agar kolom **Sistem**, **Fisik**, dan **Selisih** membentuk kotak yang jelas.
  - *Typography & Hierarchy*: Font sans-serif yang stabil di `html2canvas` (`Tahoma, Verdana, Arial, sans-serif`) dengan ukuran item minimal `8px` hingga `10px`, `line-height` longgar (`1.35–1.45`), padding vertikal dan horizontal yang aman (`padding: 3.5px 5px 4.5px`), serta `tabular-nums` rata kanan pada kolom **Sistem**.
  - *Component Styling & Layout*: Menggunakan struktur baris CSS Grid (`grid-template-columns`) yang menggantikan sel `<td>` berhimpit (`border-collapse` + `overflow: hidden` vertikal), sehingga `html2canvas` tidak menggeser baseline huruf ke atas garis bawah maupun garis samping.
- **Interactive Feedback**: Info ringkasan (`#ov-info`) memperbarui jumlah item voucher, jumlah lembar A4, posisi cetak, dan jumlah kolom aktif secara real-time saat filter atau posisi diubah.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Baris CSS Grid Berkotak Penuh (Garis Vertikal + Horizontal dengan Padding Aman)**
  - *Chosen Approach*: Membangun tabel dengan baris CSS Grid (`minmax(0, 1fr)` untuk Kode Voucher, serta lebar tetap untuk Sistem, Fisik, Selisih) yang diberi `border-right` antar-kolom, `border-bottom` antar-baris, serta padding dalam yang cukup di keempat sisi sel.
  - *Why*: Mengatasi bug baseline `html2canvas` pada elemen `<td>` yang membuat tulisan terhalang garis, sekaligus memenuhi kebutuhan garis pemisah vertikal antar-kolom agar pengisian kolom **Fisik** dan **Selisih** tidak meleset baris atau kolomnya.
  - *Alternatives Considered*: Memakai `border-collapse: collapse` pada `<table>` standar — tetap rentan terhadap pergeseran posisi teks dan garis saat diekspor ke PNG/JPG via `html2canvas`.
- **Decision 2: Penyisipan Header Judul Provider & Paginasi Berbasis Tinggi Aktual**
  - *Chosen Approach*: Mengelompokkan item secara berurutan per provider (`plStripV(item.category)`), menyisipkan baris judul provider penuh selebar 4 kolom pada setiap pergantian provider (serta di awal kolom lanjutan bila terpecah antar-kolom), dan membagi kolom/halaman berdasarkan perhitungan tinggi aktual tiap baris item + header provider.
  - *Why*: Menjamin judul provider (**AXIS**, **XL**, **THREE**, dll.) selalu muncul jelas tanpa membuat isi kolom melampaui batas setengah halaman A4 (`561px`) atau bertabrakan dengan baris tanda tangan dan garis potong tengah.
  - *Alternatives Considered*: Hanya menebalkan garis batas atas antar-provider — kurang terbaca sekilas dibanding judul teks nama provider.

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Panel Kontrol Cetak Opname Voucher                 │
│  [Tanggal]  [Posisi: Atas/Bawah]  [Kategori]  [Sembunyikan Stok 0]   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ (memicu pembaruan)
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    Generator Halaman A4 (ovPageHtmls)                │
│  1. Filter & urutkan item voucher (ovItems) berdasarkan provider     │
│  2. Ukur lebar kode terpanjang (Canvas 2D) + padding → pilih 1–4 col │
│  3. Bangun daftar entry terpadu: [Header Provider] + [Baris Item]    │
│  4. Render baris CSS Grid berkotak penuh (garis vertikal & horizon.) │
│  5. Bagi kolom & halaman A4 sesuai tinggi aktual ruang setengah A4   │
└──────────┬───────────────────────────────────┬───────────────────────┘
           │                                   │
           ▼                                   ▼
┌────────────────────────┐         ┌───────────────────────────────────┐
│   Preview Layar        │         │  Renderer Kanvas (ovCanvases)     │
│   (#ov-preview)        │         │  html2canvas (scale: 3.125)       │
└────────────────────────┘         └──────────┬──────────────┬─────────┘
                                              │              │
                                              ▼              ▼
                                   ┌───────────────┐  ┌───────────────┐
                                   │ Unduh PNG/JPG │  │   Cetak A4    │
                                   └───────────────┘  └───────────────┘
```

- **Data Model & State**:
  - Sumber data tetap mengambil item berawalan kategori `V` dari `appState.items` melalui `plVItems()` dan `ovItems()`.
  - Nama provider untuk header diambil bersih dari `plStripV(item.category)` (mis. `V.AXIS` → `AXIS`, `V.XL` → `XL`, `V.THREE` → `THREE`).
  - `ovMeta` menyimpan ringkasan (`total`, `pages`, `cols`, `font`) untuk ditampilkan pada `#ov-info`.
- **Interactive Component & State Mapping**:
  - Pengubahan input tanggal, posisi kertas, kategori, atau checkbox stok 0 langsung memanggil `renderOpnameCetak()` untuk memperbarui `#ov-preview` dan `#ov-info`.
  - Tombol **Unduh PNG / JPG** (`ovExport`) dan **Cetak A4** (`ovPrint`) memanggil `ovCanvases()` yang merender ulang markup dari `ovPageHtmls()` pada lebar `794px` sebelum dikonversi menjadi gambar atau dikirim ke dialog cetak.
  - Tombol **Export Excel** (`ovExportExcel`) tetap dipertahankan sebagaimana mestinya.
