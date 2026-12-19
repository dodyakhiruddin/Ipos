# Perbaikan Arsitektur State Multi-Tab Modul Perakitan Voucher & Perdana

Menyamakan manajemen state multi-tab pada modul **Perakitan Voucher** dan **Perakitan Perdana** agar bekerja seperti modul Pembelian: setiap tab menyimpan state formulir dan item secara terisolasi per `tabId`, nota yang sama tidak pernah terbuka ganda, dan tanggal serta jam asli transaksi tetap terkunci saat menyimpan ulang dalam mode Edit.

## User Review & Critical Decisions

> [!IMPORTANT]
> Rencana ini memfokuskan seluruh perubahan pada isolasi state per-tab di modul Perakitan Voucher & Perakitan Perdana serta pelestarian timestamp asli saat Edit, tanpa menyentuh rumus stok, validasi saldo gudang/akun, urutan layering HPP FIFO, maupun mekanisme rollback transaksi yang sudah berjalan.

- **Confirmed Direction — Pola State per-Tab seperti Modul Pembelian**: Setiap tab Perakitan (baik mode Baru untuk Voucher/Perdana maupun mode Edit per nomor nota) menyimpan seluruh header, metadata edit, dan array item secara terpisah di `draftState` milik masing-masing `tabId`, bukan bergantung pada state global bersama yang mudah tertimpa.
- **Confirmed Direction — Anti-Duplikasi Berbasis Nomor Nota**: Membuka Edit pada nota yang sudah terbuka di salah satu tab langsung mengaktifkan dan memfokuskan tab tersebut; membuka nota dengan nomor berbeda membuat tab baru dengan `tabId` unik tanpa memengaruhi tab lain yang sudah terbuka.
- **Confirmed Direction — Kunci Tanggal & Jam Asli Saat Edit**: Menambahkan tampilan kolom **Jam** pada header Perakitan (sejajar dengan pola Modul Pembelian) yang memuat tanggal & jam asli transaksi (`date`/`time`/`created_at`) saat mode Edit, sehingga menekan **Simpan [F11]** mempertahankan timestamp awal kecuali Tanggal atau Jam diubah secara manual oleh pengguna.

---

## 1. Overview & Core Concept

- **What It Does**: Mengisolasi siklus hidup formulir **Perakitan Voucher** dan **Perakitan Perdana** ke dalam state per-tab (`tabId`) yang mandiri, sehingga pengguna dapat membuka tab Baru maupun beberapa tab Edit nota berbeda secara bersamaan (3+ tab sekaligus) tanpa saling menimpa isi form, grid item, mode perakitan, maupun indeks transaksi.
- **Target Audience / Persona**: Operator gudang dan admin kasir EraPOS yang sering membuka beberapa nota perakitan atau membandingkan/mengedit nota Voucher dan Perdana secara paralel.
- **Key Value**:
  - Nol risiko data nota tertukar atau tertimpa saat berpindah antar-tab Perakitan atau saat ada transaksi baru ditambahkan di tab lain.
  - Konsistensi penuh dengan perilaku multi-tab Modul Pembelian yang sudah stabil.
  - Rekaman waktu (`date` & `time`) nota lama tetap akurat untuk urutan kronologis HPP FIFO ketika hanya kolom lain yang diubah.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Membuka Form Baru**: Pengguna mengklik *Perakitan Voucher Baru* atau *Perakitan Perdana Baru*. Masing-masing membuka tab baru dengan `tabId` dan state kosong yang bersih (No. Nota baru, Tanggal hari ini, Jam saat ini, Gudang aktif, Akun Keluar kosong, Mode Bayar *Saldo Inject*, Catatan kosong, dan 1 baris draft kosong).
  2. **Membuka Beberapa Tab Edit Sekaligus**: Pengguna memilih nota `RKT-...` atau `RKP-...` lalu klik *Edit*. Jika nota tersebut belum terbuka di tab mana pun, aplikasi membuka tab baru dengan `tabId` unik dan mengisi state khusus milik tab itu. Jika nomor nota yang sama sudah terbuka di salah satu tab, aplikasi langsung berpindah fokus ke tab tersebut tanpa membuat duplikat dan tanpa me-reset perubahan yang sedang dikerjakan di tab itu.
  3. **Berpindah Antar-Tab & Menyimpan**: Saat pengguna berpindah dari Tab A ke Tab B lalu kembali ke Tab A, seluruh isi header, daftar baris item, status edit, pilihan baris aktif, dan nilai nominal tetap persis seperti kondisi terakhir masing-masing tab, sementara indikator stok/saldo gudang dan saldo akun diperbarui mengikuti data master terbaru.
  4. **Menyimpan Edit Transaksi Lama**: Saat tab Edit dibuka, kolom **Tanggal** dan **Jam** menampilkan tanggal dan jam asli nota tersebut. Jika pengguna mengubah catatan, akun, atau item lalu menekan **Simpan [F11]**, sistem mempertahankan tanggal dan jam asli transaksi. Jika pengguna mengubah Tanggal atau Jam secara manual, sistem menggabungkan nilai Tanggal dan Jam baru tersebut.

- **Visual Identity & Layout Alignment**:
  - Mempertahankan sepenuhnya tata letak klasik EraPOS (`ipos-tx-form`, palet `#eef3fb`, `#11381d`, font monospace untuk nomor nota/angka) tanpa mengubah gaya visual utama.
  - Menambahkan field input **Jam** (`type="time" step="1"`) pada area header form Perakitan (mengikuti pola ringkas di header Modul Pembelian) dengan mode *read-write* sehingga waktu transaksi terlihat jelas dan hanya berubah jika diedit manual.

- **Interactive Feedback**:
  - Tombol aksi footer (*Simpan [F11]*, *Preview & Print*, *Hapus*) tetap disinkronkan secara otomatis berdasarkan perbandingan state tab aktif terhadap baseline bersihnya (*dirty state*) serta validitas baris nota pada tab aktif.
  - Pesan toast sukses, peringatan stok bahan baku, dan dialog konfirmasi tutup tab yang belum disimpan tetap bekerja per tab secara akurat.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Isolasi State per-Tab (`tab.draftState`) + Lookup Berbasis Nomor Nota**
  - *Chosen Approach*: Menyimpan seluruh state form Perakitan (termasuk `docNo`, `assemblyType`, `warehouse`, `date`, `time`, `originalTsIso`, `sourceWallet`, `note`, `footerNote`, `selectedRowIdx`, `editIndex`, dan deep-copy `items`) di objek `draftState` milik masing-masing tab, serta me-resolve `editIdx` saat penyimpanan berdasarkan `No. Nota` (`docNo`) yang tersimpan di tab tersebut—persis seperti pola Modul Pembelian.
  - *Why*: Jika ada tab lain yang menambah atau menghapus nota (yang menggeser indeks array daftar produksi), tab Edit yang masih terbuka tidak akan salah menimpa indeks transaksi lain.
  - *Alternatives Considered*: Membatasi hanya 1 tab Perakitan global; ditolak karena pengguna secara eksplisit membutuhkan kapabilitas membuka 3+ tab sekaligus seperti Modul Pembelian.

- **Decision 2 — Penyimpanan Kolom Jam Eksplisit + Pelestarian Timestamp Awal**
  - *Chosen Approach*: Menambahkan kontrol `Jam` pada header Perakitan dan menyimpan `originalTsIso` + `originalDate` + `originalTime` pada state tab saat membuka mode Edit. Saat menyimpan, jika nilai Tanggal dan Jam di form sama dengan nilai awal transaksi, timestamp asli (`originalTsIso`) diteruskan apa adanya; jika salah satu diubah manual, timestamp digabung dari nilai Tanggal + Jam input form.
  - *Why*: Menjamin waktu transaksi lama (`date`/`time`/`created_at`) tidak pernah bergeser ke jam tombol Simpan diklik, sehingga urutan kronologis kartu stok dan FIFO tidak ikut tergeser secara tidak sengaja.
  - *Alternatives Considered*: Hanya mengandalkan `dateInputToIso` tanpa field Jam; ditolak karena kehilangan presisi jam bila tanggal diubah atau bila record lama menyimpan `time` terpisah dari `date`.

- **Decision 3 — Strict Non-Modification Boundary**
  - *Chosen Approach*: Seluruh kalkulasi alokasi multi-zero FIFO, validasi stok gudang (`allowNegative: false`), validasi kecukupan saldo akun keluar, perhitungan HPP baru, dan orkestrasi rollback/replay transaksi terdampak tetap berjalan melalui fungsi yang sudah ada tanpa modifikasi rumus apa pun.
  - *Why*: Menghindari regresi pada integritas akuntansi dan persediaan.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                     Daftar Riwayat / Ribbon Perakitan                   │
│   (Baru Voucher / Baru Perdana / Edit Nota RKT-... / RKP-...)           │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                Tab Manager & Anti-Duplicate Guard                       │
│  • Baru Voucher  -> tabId unik per mode Baru (reset saat diminta Baru)  │
│  • Baru Perdana  -> tabId unik per mode Baru (reset saat diminta Baru)  │
│  • Edit Nota     -> cek open tabs by modalId + normalized No. Nota      │
│                     ├─ Sudah terbuka -> fokuskan tab existing (reuse)   │
│                     └─ Nota berbeda  -> buat tab baru + paneEl terisolasi│
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
             ┌──────────────────┴──────────────────┐
             ▼                                     ▼
┌───────────────────────────────┐     ┌───────────────────────────────┐
│   Tab A (tabId: rakit-...)    │     │   Tab B (tabId: edit-RKT-...) │
│  • paneEl (DOM ID ter-stash)  │     │  • paneEl (DOM ID ter-stash)  │
│  • draftState:                │     │  • draftState:                │
│    - docNo, isEdit, editIdx   │     │    - docNo, isEdit, editIdx   │
│    - assemblyType, warehouse  │     │    - assemblyType, warehouse  │
│    - date, time, originalIso  │     │    - date, time, originalIso  │
│    - sourceWallet, note       │     │    - sourceWallet, note       │
│    - items[], selectedRowIdx  │     │    - items[], selectedRowIdx  │
│    - cleanFingerprint         │     │    - cleanFingerprint         │
└───────────────┬───────────────┘     └───────────────┬───────────────┘
                │   Switch Tab: Save Prev -> Stash IDs │
                │               Restore IDs -> Hydrate │
                └──────────────────┬──────────────────┘
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                Save Handler & Existing Calculation Engine               │
│  • Resolve target record by No. Nota (fallback-safe jika index bergeser)│
│  • Tentukan trxIso: pertahankan originalIso jika Tanggal & Jam tak ubah │
│  • Panggil CascadeEngine & FifoEngine yang ada (TIDAK DIUBAH)           │
└─────────────────────────────────────────────────────────────────────────┘
```

- **Data Model & Per-Tab State**:
  Setiap tab form Perakitan memegang `tab.draftState` dengan struktur lengkap:
  - Identitas & Mode: `docNo`, `isEdit`, `editIndex`, `assemblyType` (`VOUCHER` atau `PERDANA`).
  - Header Transaksi: `warehouse`, `date` (`YYYY-MM-DD`), `time` (`HH:MM:SS`), `originalTsIso`, `originalDate`, `originalTime`, `sourceWallet`, `note`, `footerNote`.
  - Grid & Seleksi: `vfDraftItems` (array baris item hasil *deep clone* agar mutasi di satu tab tidak menyentuh tab lain), `selectedRowIdx`, `selectedColName`.
  - Dirty Tracking: `cleanFingerprint` mencakup seluruh field header (termasuk `vf-form-time`) dan daftar item ternormalisasi.

- **Interactive Component & State Mapping**:
  - **Pembukaan Tab (`openVoucherFormTab`)**:
    - Melakukan reset bersih seluruh referensi kerja aktif sebelum hidrasi tab baru.
    - Jika mode Edit: memeriksa seluruh tab Perakitan yang sedang terbuka berdasarkan nomor nota (`docNo`) yang dinormalisasi; jika cocok, langsung beralih ke tab tersebut tanpa membuat tab baru dan tanpa menimpa isinya.
    - Jika mode Baru atau Edit nota berbeda: membuat/mengaktifkan pane dengan `tabId` unik, memuat ulang opsi gudang (mempertahankan gudang asli nota saat Edit) dan daftar saldo akun keluar terbaru, mengisi Tanggal & Jam asli transaksi (saat Edit) atau waktu saat ini (saat Baru), merender tabel item, serta mengambil `cleanFingerprint` awal.
  - **Perpindahan Antar-Tab (`saveFormTabDraftState` / `restoreFormTabDraftState`)**:
    - Saat meninggalkan tab Perakitan: menyalin nilai seluruh kontrol DOM header, `originalTsIso`, seleksi baris aktif, dan salinan array `vfDraftItems` ke `tab.draftState`, lalu men-stash ID DOM pane tersebut.
    - Saat kembali ke tab Perakitan: memulihkan ID DOM pane, memulihkan seluruh variabel kerja aktif (`vfDraftItems`, seleksi baris, konteks edit/nota) dari `tab.draftState`, menyegarkan opsi saldo akun keluar dan info saldo gudang terbaru, merender ulang ringkasan & tabel draft di scope pane aktif, memperbarui `vfGridRefs` khusus pane tersebut, dan menyinkronkan status tombol footer.
  - **Penyimpanan & Transisi Mode (`processVoucherAssembly` / `saveVoucherAssemblyEdit`)**:
    - Seluruh pembacaan input header dan tabel dibatasi pada pane tab aktif.
    - Pada mode Edit, lookup nota target selalu diverifikasi terhadap `No. Nota` (`docNo`) agar kebal terhadap pergeseran indeks akibat simpan/hapus di tab lain.
    - Timestamp transaksi (`trxIso`) mempertahankan timestamp asli transaksi (`originalTsIso` / `rawOld.date` + `rawOld.time` / `rawOld.created_at`) jika nilai Tanggal dan Jam pada form belum diubah secara manual oleh pengguna; apabila diubah manual, timestamp dibangun ulang dari kombinasi Tanggal dan Jam form.
    - Setelah simpan berhasil, status tab ditransisikan ke `edit-rakit-<docNo>` dengan `originalTsIso` dan `cleanFingerprint` diperbarui.

- **Strict Invariants (Untouched)**:
  - Tidak ada perubahan pada fungsi perhitungan stok barang, validasi saldo gudang/akun, algoritma pengurutan maupun konsumsi/pembuatan layer HPP FIFO, maupun alur rollback/replay transaksi pada mesin cascade dan FIFO yang sudah ada.
