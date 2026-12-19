/**
 * PengaturanIcons - Koleksi ikon SVG solid/flat berwarna bergaya desktop IPOS 5
 * untuk Ribbon Tab Pengaturan (32x32 tombol besar & 16x16 tombol kecil).
 */
(function (global) {
    'use strict';

    const ICONS = {
        // [Grup Sistem - Ikon Besar 32x32]
        // Data User: Dua karakter pengguna (wanita berjilbab/rambut abu-abu kebiruan di kiri belakang, pria berbaju biru dengan wajah krem di kanan depan)
        data_user: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Wanita di kiri belakang -->
                <path d="M3 25.5C3 21.4 6.1 19 10.2 19C14.3 19 17.4 21.4 17.4 25.5H3Z" fill="#78909C"/>
                <path d="M5.2 13.5C5.2 8.4 7.4 5.5 10.8 5.5C14.2 5.5 16.4 8.4 16.4 13.5L16.9 18.2C15.5 18.8 14.3 18.5 14 17V13H7.6V17C7.3 18.5 6.1 18.8 4.7 18.2L5.2 13.5Z" fill="#607D8B"/>
                <path d="M6.4 9.5C7.6 6.8 9.6 5.9 12 6.2C13.6 6.4 14.8 7.4 15.4 9.5C13.8 7.6 11.8 7.2 10 7.4C8.4 7.6 7.2 8.3 6.4 9.5Z" fill="#90A4AE"/>
                <ellipse cx="10.8" cy="12.2" rx="3.7" ry="4.3" fill="#FAD2A6"/>
                <path d="M7.1 11.2C8 8.6 10.2 7.9 12.4 8.2C13.6 8.4 14.2 9.3 14.4 11.2C13.2 9.6 11.9 9.2 10.6 9.2C9.1 9.2 8 9.8 7.1 11.2Z" fill="#455A64"/>
                <!-- Pria di kanan depan -->
                <path d="M11.5 28.5C11.5 23.4 15.3 20.5 20.5 20.5C25.7 20.5 29.5 23.4 29.5 28.5H11.5Z" fill="#1976D2"/>
                <polygon points="18,20.5 20.5,26.2 23,20.5" fill="#FFFFFF"/>
                <path d="M18 20.5L16.5 23L18.8 24L20 21.5Z" fill="#1565C0"/>
                <path d="M23 20.5L24.5 23L22.2 24L21 21.5Z" fill="#1565C0"/>
                <rect x="18.6" y="17.8" width="3.8" height="3.2" rx="1.2" fill="#E6A870"/>
                <circle cx="20.5" cy="13.5" r="4.6" fill="#FFCC80"/>
                <path d="M15.8 12.7C15.8 9.4 18.1 7.8 20.5 7.8C22.9 7.8 25.2 9.4 25.2 12.7C24.2 10.6 22.6 10 20.5 10C18.4 10 16.8 10.6 15.8 12.7Z" fill="#5D534A"/>
            </svg>`,

        // Data Perusahaan: Ikon rumah minimalis berdinding krem/putih tulang dengan atap dan pintu cokelat
        data_perusahaan: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Dinding rumah krem/putih tulang -->
                <path d="M6.5 14L16 6.2L25.5 14V27.5H6.5V14Z" fill="#F5EFE6"/>
                <!-- Bayangan tipis di bawah atap -->
                <path d="M6.5 14L16 6.2L25.5 14V15.8L16 8L6.5 15.8V14Z" fill="#DDD2C2"/>
                <!-- Atap cokelat -->
                <path d="M3.5 14.5L16 4.2L28.5 14.5L26.8 16.6L16 7.7L5.2 16.6L3.5 14.5Z" fill="#6D4C41"/>
                <!-- Jendela 4 kotak kecil di tengah atas -->
                <rect x="13.4" y="12.2" width="5.2" height="5" rx="0.4" fill="#6D4C41"/>
                <rect x="14.1" y="12.9" width="1.6" height="1.5" fill="#F5EFE6"/>
                <rect x="16.3" y="12.9" width="1.6" height="1.5" fill="#F5EFE6"/>
                <rect x="14.1" y="15" width="1.6" height="1.5" fill="#F5EFE6"/>
                <rect x="16.3" y="15" width="1.6" height="1.5" fill="#F5EFE6"/>
                <!-- Pintu cokelat -->
                <rect x="13.5" y="19.5" width="5" height="8" rx="0.4" fill="#6D4C41"/>
                <circle cx="17.3" cy="23.7" r="0.55" fill="#F5EFE6"/>
            </svg>`,

        // Pengaturan Umum: Ikon roda gigi (gear) berwarna abu-abu metalik solid
        pengaturan_umum: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path fill-rule="evenodd" clip-rule="evenodd" d="M13.7 3.5H18.3L18.9 6.6C19.8 6.9 20.6 7.2 21.4 7.7L24 5.9L27.2 9.1L25.4 11.7C25.9 12.5 26.2 13.3 26.5 14.2L29.5 14.8V19.4L26.5 20C26.2 20.9 25.9 21.7 25.4 22.5L27.2 25.1L24 28.3L21.4 26.5C20.6 27 19.8 27.3 18.9 27.6L18.3 30.5H13.7L13.1 27.6C12.2 27.3 11.4 27 10.6 26.5L8 28.3L4.8 25.1L6.6 22.5C6.1 21.7 5.8 20.9 5.5 20L2.5 19.4V14.8L5.5 14.2C5.8 13.3 6.1 12.5 6.6 11.7L4.8 9.1L8 5.9L10.6 7.7C11.4 7.2 12.2 6.9 13.1 6.6L13.7 3.5ZM16 12.5C13.5 12.5 11.5 14.5 11.5 17C11.5 19.5 13.5 21.5 16 21.5C18.5 21.5 20.5 19.5 20.5 17C20.5 14.5 18.5 12.5 16 12.5Z" fill="#B0B5BA"/>
                <path fill-rule="evenodd" clip-rule="evenodd" d="M16 10.4C12.4 10.4 9.4 13.4 9.4 17C9.4 20.6 12.4 23.6 16 23.6C19.6 23.6 22.6 20.6 22.6 17C22.6 13.4 19.6 10.4 16 10.4ZM16 12.7C13.6 12.7 11.7 14.6 11.7 17C11.7 19.4 13.6 21.3 16 21.3C18.4 21.3 20.3 19.4 20.3 17C20.3 14.6 18.4 12.7 16 12.7Z" fill="#7D848B"/>
            </svg>`,

        // [Grup Sistem - Ikon Kecil 16x16]
        // Periode Transaksi: Ikon kalender putih dengan header hijau dan grid tanggal kecil
        periode: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="1.5" y="2.5" width="13" height="12" rx="1.4" fill="#FFFFFF"/>
                <path d="M1.5 3.9C1.5 3.13 2.13 2.5 2.9 2.5H13.1C13.87 2.5 14.5 3.13 14.5 3.9V5.8H1.5V3.9Z" fill="#2E7D32"/>
                <rect x="3.8" y="1.1" width="1.6" height="2.4" rx="0.6" fill="#43A047"/>
                <rect x="10.6" y="1.1" width="1.6" height="2.4" rx="0.6" fill="#43A047"/>
                <rect x="3" y="7" width="1.8" height="1.6" rx="0.3" fill="#546E7A"/>
                <rect x="5.7" y="7" width="1.8" height="1.6" rx="0.3" fill="#546E7A"/>
                <rect x="8.5" y="7" width="1.8" height="1.6" rx="0.3" fill="#43A047"/>
                <rect x="11.2" y="7" width="1.8" height="1.6" rx="0.3" fill="#546E7A"/>
                <rect x="3" y="9.4" width="1.8" height="1.6" rx="0.3" fill="#546E7A"/>
                <rect x="5.7" y="9.4" width="1.8" height="1.6" rx="0.3" fill="#E53935"/>
                <rect x="8.5" y="9.4" width="1.8" height="1.6" rx="0.3" fill="#E53935"/>
                <rect x="11.2" y="9.4" width="1.8" height="1.6" rx="0.3" fill="#546E7A"/>
                <rect x="3" y="11.8" width="1.8" height="1.6" rx="0.3" fill="#546E7A"/>
                <rect x="5.7" y="11.8" width="1.8" height="1.6" rx="0.3" fill="#E53935"/>
                <rect x="8.5" y="11.8" width="1.8" height="1.6" rx="0.3" fill="#E53935"/>
                <rect x="11.2" y="11.8" width="1.8" height="1.6" rx="0.3" fill="#546E7A"/>
            </svg>`,

        // Setting Nomor: Badge lingkaran biru solid bertuliskan angka "1" putih di tengah
        setting_nomor: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="#1E88E5"/>
                <path d="M7.6 4.1H9.2V11.9H7.4V6L5.8 7V5.4L7.6 4.1Z" fill="#FFFFFF"/>
            </svg>`,

        // Mini Printer: Ikon printer struk kecil berwarna abu-abu gelap/hitam dengan kertas putih keluar dari atas dan bawah
        printer: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kertas keluar atas -->
                <rect x="4.5" y="1.2" width="7" height="3.8" rx="0.5" fill="#ECEFF1"/>
                <rect x="5.6" y="2.3" width="4.8" height="0.8" fill="#90A4AE"/>
                <!-- Badan printer struk gelap -->
                <rect x="1.5" y="4.5" width="13" height="6.8" rx="1.2" fill="#263238"/>
                <rect x="1.5" y="4.5" width="13" height="2" rx="0.8" fill="#37474F"/>
                <circle cx="12.2" cy="7.1" r="0.7" fill="#29B6F6"/>
                <!-- Kertas keluar bawah -->
                <rect x="4.3" y="9.2" width="7.4" height="5.6" rx="0.5" fill="#FFFFFF"/>
                <rect x="5.5" y="10.8" width="5" height="0.9" fill="#546E7A"/>
                <rect x="5.5" y="12.5" width="3.8" height="0.9" fill="#78909C"/>
            </svg>`,

        // Customer Display: Ikon layar monitor solid berwarna ungu dengan dudukan bawah ungu gelap
        customer_display: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="1.3" y="2" width="13.4" height="9.4" rx="1.1" fill="#7B1FA2"/>
                <rect x="2.7" y="3.3" width="10.6" height="6.7" rx="0.4" fill="#FFFFFF"/>
                <rect x="6.5" y="11.4" width="3" height="1.8" fill="#4A148C"/>
                <rect x="4" y="13" width="8" height="1.7" rx="0.6" fill="#6A1B9A"/>
            </svg>`,

        // Tema: Ikon 4 kotak kecil (grid 2x2) berwarna-warni (ungu, biru, kuning, merah/oranye)
        tema: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="1.8" y="1.8" width="5.5" height="5.5" rx="0.6" fill="#8E24AA"/>
                <rect x="8.7" y="1.8" width="5.5" height="5.5" rx="0.6" fill="#1E88E5"/>
                <rect x="1.8" y="8.7" width="5.5" height="5.5" rx="0.6" fill="#FDD835"/>
                <rect x="8.7" y="8.7" width="5.5" height="5.5" rx="0.6" fill="#E53935"/>
            </svg>`,

        // Informasi: Badge lingkaran hijau zaitun solid bertuliskan huruf "i" putih di tengah
        informasi: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="#7CB342"/>
                <circle cx="8" cy="4.4" r="1.05" fill="#FFFFFF"/>
                <rect x="7.05" y="6.4" width="1.9" height="5.5" rx="0.5" fill="#FFFFFF"/>
            </svg>`,

        // Log Aktivitas: Ikon dua jejak telapak kaki berwarna abu-abu gelap/hitam
        log_aktivitas: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Jejak kiri -->
                <ellipse cx="5" cy="4.5" rx="1.9" ry="2.7" transform="rotate(-8 5 4.5)" fill="#1F2937"/>
                <ellipse cx="5.4" cy="8.8" rx="1.4" ry="1.6" fill="#1F2937"/>
                <!-- Jejak kanan -->
                <ellipse cx="10.8" cy="7.2" rx="1.9" ry="2.7" transform="rotate(8 10.8 7.2)" fill="#263238"/>
                <ellipse cx="10.4" cy="11.6" rx="1.4" ry="1.6" fill="#263238"/>
            </svg>`,

        // Analisa Kesalahan Sistem: Ikon dua panah melingkar berwarna ungu (refresh/sync)
        analisa_sistem: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M3.2 6.8C3.8 4.4 5.9 2.7 8.4 2.7C10.5 2.7 12.4 3.9 13.2 5.7" stroke="#8E24AA" stroke-width="2" stroke-linecap="round"/>
                <polygon points="14.2,3.2 13.9,7.1 10.3,5.8" fill="#8E24AA"/>
                <path d="M12.8 9.2C12.2 11.6 10.1 13.3 7.6 13.3C5.5 13.3 3.6 12.1 2.8 10.3" stroke="#7B1FA2" stroke-width="2" stroke-linecap="round"/>
                <polygon points="1.8,12.8 2.1,8.9 5.7,10.2" fill="#7B1FA2"/>
            </svg>`,

        // Daftar Modul Terbuka: Ikon folder terbuka berwarna hijau dengan lembaran dokumen putih di dalamnya
        modul_terbuka: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Bagian belakang folder -->
                <path d="M1.5 3.2C1.5 2.65 1.95 2.2 2.5 2.2H6.1L7.3 3.6H12.8C13.35 3.6 13.8 4.05 13.8 4.6V12.5H1.5V3.2Z" fill="#2E7D32"/>
                <!-- Lembaran dokumen putih -->
                <rect x="3.2" y="4.6" width="9.2" height="5" rx="0.4" fill="#FFFFFF"/>
                <rect x="4.5" y="5.6" width="5.5" height="0.8" fill="#90A4AE"/>
                <!-- Flap depan folder terbuka -->
                <path d="M1.5 12.8L3.4 6.8H14.8L12.9 12.8H1.5Z" fill="#66BB6A" stroke="#2E7D32" stroke-width="0.6" stroke-linejoin="round"/>
            </svg>`,

        // Panduan: Badge lingkaran biru solid bertuliskan tanda tanya "?" putih di tengah
        panduan: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="#1E88E5"/>
                <path d="M5.9 5.9C5.9 4.55 6.85 3.7 8.15 3.7C9.45 3.7 10.35 4.45 10.35 5.65C10.35 6.75 9.35 7.2 8.7 7.75C8.2 8.15 8.05 8.55 8.05 9.3" stroke="#FFFFFF" stroke-width="1.65" stroke-linecap="round" fill="none"/>
                <circle cx="8.05" cy="11.6" r="1.05" fill="#FFFFFF"/>
            </svg>`,

        // [Grup Import & Export - Ikon Besar 32x32]
        // Import Dari Excel: Kotak hijau tua Microsoft Excel dengan huruf "X" putih di kiri dan grid sel putih di kanan
        import_excel: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Lembar grid putih di kanan -->
                <rect x="13" y="5.5" width="15" height="21" rx="1" fill="#FFFFFF" stroke="#1D6F42" stroke-width="1.2"/>
                <rect x="17.5" y="8" width="3.8" height="2.4" fill="#217346"/>
                <rect x="22.4" y="8" width="3.8" height="2.4" fill="#217346"/>
                <rect x="17.5" y="11.7" width="3.8" height="2.4" fill="#217346"/>
                <rect x="22.4" y="11.7" width="3.8" height="2.4" fill="#217346"/>
                <rect x="17.5" y="15.4" width="3.8" height="2.4" fill="#217346"/>
                <rect x="22.4" y="15.4" width="3.8" height="2.4" fill="#217346"/>
                <rect x="17.5" y="19.1" width="3.8" height="2.4" fill="#217346"/>
                <rect x="22.4" y="19.1" width="3.8" height="2.4" fill="#217346"/>
                <rect x="17.5" y="22.7" width="3.8" height="2" fill="#217346"/>
                <rect x="22.4" y="22.7" width="3.8" height="2" fill="#217346"/>
                <!-- Cover hijau tua Excel di kiri -->
                <polygon points="4,6.2 18.2,3.6 18.2,28.4 4,25.8" fill="#1D6F42"/>
                <!-- Huruf X putih di kiri -->
                <path d="M8.1 11.2L14.1 20.8M14.1 11.2L8.1 20.8" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="square"/>
            </svg>`,

        // Versi Lama: Kotak hijau tua dengan ikon panah putih tebal mengarah ke kanan masuk ke dalam kotak
        versi_lama: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kotak hijau tua latar ikon -->
                <rect x="4" y="4" width="24" height="24" rx="2" fill="#236B28"/>
                <!-- Bingkai kotak masuk di kanan (garis putih tebal) -->
                <path d="M14.5 9H22.2C23.1 9 23.8 9.7 23.8 10.6V21.4C23.8 22.3 23.1 23 22.2 23H14.5" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                <!-- Panah putih tebal mengarah ke kanan masuk ke dalam kotak -->
                <path d="M5.5 13.8H12.8V10.5L19.2 16L12.8 21.5V18.2H5.5V13.8Z" fill="#1B5E20" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
            </svg>`,

        // Export Ke Excel: Kotak hijau tua Microsoft Excel dengan huruf "X" putih di kiri dan grid sel putih di kanan
        export_excel: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Lembar grid putih di kanan -->
                <rect x="13" y="5.5" width="15" height="21" rx="1" fill="#FFFFFF" stroke="#1D6F42" stroke-width="1.2"/>
                <rect x="17.5" y="8" width="3.8" height="2.4" fill="#217346"/>
                <rect x="22.4" y="8" width="3.8" height="2.4" fill="#217346"/>
                <rect x="17.5" y="11.7" width="3.8" height="2.4" fill="#217346"/>
                <rect x="22.4" y="11.7" width="3.8" height="2.4" fill="#217346"/>
                <rect x="17.5" y="15.4" width="3.8" height="2.4" fill="#217346"/>
                <rect x="22.4" y="15.4" width="3.8" height="2.4" fill="#217346"/>
                <rect x="17.5" y="19.1" width="3.8" height="2.4" fill="#217346"/>
                <rect x="22.4" y="19.1" width="3.8" height="2.4" fill="#217346"/>
                <rect x="17.5" y="22.7" width="3.8" height="2" fill="#217346"/>
                <rect x="22.4" y="22.7" width="3.8" height="2" fill="#217346"/>
                <!-- Cover hijau tua Excel di kiri -->
                <polygon points="4,6.2 18.2,3.6 18.2,28.4 4,25.8" fill="#1D6F42"/>
                <!-- Huruf X putih di kiri -->
                <path d="M8.1 11.2L14.1 20.8M14.1 11.2L8.1 20.8" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="square"/>
            </svg>`,

        // [Grup Database - Ikon Kecil 16x16]
        // Backup & Restore: Tumpukan 3 tabung silinder database berwarna merah/oranye cerah
        backup_restore: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M2.2 10.2V12.8C2.2 14.1 4.8 15 8 15C11.2 15 13.8 14.1 13.8 12.8V10.2C13.8 11.5 11.2 12.4 8 12.4C4.8 12.4 2.2 11.5 2.2 10.2Z" fill="#D32F2F"/>
                <path d="M2.2 6.8V9.4C2.2 10.7 4.8 11.6 8 11.6C11.2 11.6 13.8 10.7 13.8 9.4V6.8C13.8 8.1 11.2 9 8 9C4.8 9 2.2 8.1 2.2 6.8Z" fill="#E53935"/>
                <path d="M2.2 3.3V6C2.2 7.3 4.8 8.2 8 8.2C11.2 8.2 13.8 7.3 13.8 6V3.3H2.2Z" fill="#F4511E"/>
                <ellipse cx="8" cy="3.3" rx="5.8" ry="2.1" fill="#FF7043"/>
            </svg>`,

        // Kosongkan Data: Tumpukan 3 tabung silinder database berwarna abu-abu gelap/hitam
        kosongkan_data: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M2.2 10.2V12.8C2.2 14.1 4.8 15 8 15C11.2 15 13.8 14.1 13.8 12.8V10.2C13.8 11.5 11.2 12.4 8 12.4C4.8 12.4 2.2 11.5 2.2 10.2Z" fill="#111827"/>
                <path d="M2.2 6.8V9.4C2.2 10.7 4.8 11.6 8 11.6C11.2 11.6 13.8 10.7 13.8 9.4V6.8C13.8 8.1 11.2 9 8 9C4.8 9 2.2 8.1 2.2 6.8Z" fill="#1F2937"/>
                <path d="M2.2 3.3V6C2.2 7.3 4.8 8.2 8 8.2C11.2 8.2 13.8 7.3 13.8 6V3.3H2.2Z" fill="#263238"/>
                <ellipse cx="8" cy="3.3" rx="5.8" ry="2.1" fill="#455A64"/>
            </svg>`,

        // Pengaturan Database: Tumpukan 3 tabung silinder database berwarna biru cerah
        pengaturan_db: `
            <svg class="ipos5-flat-svg ipos5-flat-pengaturan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M2.2 10.2V12.8C2.2 14.1 4.8 15 8 15C11.2 15 13.8 14.1 13.8 12.8V10.2C13.8 11.5 11.2 12.4 8 12.4C4.8 12.4 2.2 11.5 2.2 10.2Z" fill="#0277BD"/>
                <path d="M2.2 6.8V9.4C2.2 10.7 4.8 11.6 8 11.6C11.2 11.6 13.8 10.7 13.8 9.4V6.8C13.8 8.1 11.2 9 8 9C4.8 9 2.2 8.1 2.2 6.8Z" fill="#0288D1"/>
                <path d="M2.2 3.3V6C2.2 7.3 4.8 8.2 8 8.2C11.2 8.2 13.8 7.3 13.8 6V3.3H2.2Z" fill="#039BE5"/>
                <ellipse cx="8" cy="3.3" rx="5.8" ry="2.1" fill="#4FC3F7"/>
            </svg>`
    };

    function getIconSvg(key) {
        return ICONS[key] || '';
    }

    global.PengaturanIcons = {
        ICONS,
        getIconSvg
    };
})(typeof window !== 'undefined' ? window : globalThis);
