/**
 * PenjualanIcons - Koleksi ikon SVG flat/solid berwarna-warni bergaya desktop IPOS 5
 * untuk Ribbon Penjualan (36x36 tombol besar).
 */
(function (global) {
    'use strict';

    const ICONS = {
        // 1. Pesanan Penjualan: Kardus cokelat/oranye terbuka dengan kertas daftar putih dan pensil oranye
        pesanan_penjualan: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <polygon points="18,3.5 28.5,8.7 18,13.9 7.5,8.7" fill="#FFB74D"/>
                <polygon points="18,5.6 25.2,9 18,12.4 10.8,9" fill="#BF360C"/>
                <polygon points="7.5,8.7 18,13.9 18,26 7.5,20.8" fill="#E65100"/>
                <polygon points="28.5,8.7 18,13.9 18,26 28.5,20.8" fill="#F57C00"/>
                <polygon points="7.5,8.7 12.8,6.1 18,8.7 12.8,11.3" fill="#FFA726"/>
                <polygon points="28.5,8.7 23.2,6.1 18,8.7 23.2,11.3" fill="#FB8C00"/>
                <path d="M21.2 21.2V17H19.9L21.9 14.5L23.9 17H22.6V21.2H21.2Z" fill="#FFFFFF"/>
                <path d="M25 19.7V15.5H23.7L25.7 13L27.7 15.5H26.4V19.7H25Z" fill="#FFFFFF"/>
                <path d="M5.5 11.5H14.5L17.2 14.2V26.8H5.5V11.5Z" fill="#FFFFFF" stroke="#90A4AE" stroke-width="0.9" stroke-linejoin="round"/>
                <polygon points="14.5,11.5 14.5,14.2 17.2,14.2" fill="#CFD8DC"/>
                <rect x="7.3" y="14.6" width="1.6" height="1.6" rx="0.3" fill="#FB8C00"/>
                <rect x="10" y="14.8" width="5.2" height="1.2" rx="0.4" fill="#607D8B"/>
                <rect x="7.3" y="17.8" width="1.6" height="1.6" rx="0.3" fill="#FB8C00"/>
                <rect x="10" y="18" width="5.2" height="1.2" rx="0.4" fill="#607D8B"/>
                <rect x="7.3" y="21" width="1.6" height="1.6" rx="0.3" fill="#FB8C00"/>
                <rect x="10" y="21.2" width="4.2" height="1.2" rx="0.4" fill="#607D8B"/>
                <polygon points="10.4,26 12.1,22.4 14.4,24.7" fill="#FFE0B2"/>
                <polygon points="10.4,26 11.1,24.5 11.9,25.3" fill="#37474F"/>
                <polygon points="12.1,22.4 18.6,15.9 20.9,18.2 14.4,24.7" fill="#FB8C00"/>
                <polygon points="13.2,23.5 19.7,17 20.9,18.2 14.4,24.7" fill="#E65100"/>
                <polygon points="18.6,15.9 19.8,14.7 22.1,17 20.9,18.2" fill="#CFD8DC"/>
                <polygon points="19.8,14.7 20.9,13.6 23.2,15.9 22.1,17" fill="#D84315"/>
            </svg>`,

        // 2. Daftar Penjualan: Keranjang belanja biru dengan kertas daftar putih di depannya
        daftar_penjualan: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Barang warna-warni di dalam keranjang -->
                <rect x="7.5" y="7.5" width="4.6" height="5" rx="0.7" fill="#43A047"/>
                <rect x="12.5" y="6.2" width="4.8" height="6.2" rx="0.7" fill="#FB8C00"/>
                <rect x="17.8" y="8" width="4.2" height="4.5" rx="0.7" fill="#FDD835"/>
                <!-- Keranjang belanja biru -->
                <path d="M5 11.5H24.5L22.2 22.5H7.3L5 11.5Z" fill="#1E88E5" stroke="#1565C0" stroke-width="0.8" stroke-linejoin="round"/>
                <rect x="4" y="10.2" width="21.5" height="2.4" rx="1" fill="#42A5F5"/>
                <!-- Pegangan keranjang -->
                <path d="M8.5 10.6L11.5 5.2" stroke="#90CAF9" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M21 10.6L18 5.2" stroke="#90CAF9" stroke-width="1.8" stroke-linecap="round"/>
                <!-- Kisi-kisi keranjang -->
                <path d="M9.2 14V20.5M12.7 14V20.5M16.3 14V20.5M19.8 14V20.5" stroke="#90CAF9" stroke-width="1.1" stroke-linecap="round"/>
                <!-- Kertas daftar putih di kanan depan -->
                <path d="M14.2 13.8H25.2L27.5 16.1V28.2H14.2V13.8Z" fill="#FFFFFF" stroke="#78909C" stroke-width="0.9" stroke-linejoin="round"/>
                <polygon points="25.2,13.8 25.2,16.1 27.5,16.1" fill="#CFD8DC"/>
                <rect x="16.2" y="17.2" width="1.7" height="1.7" rx="0.3" fill="#1E88E5"/>
                <rect x="19" y="17.4" width="6.2" height="1.3" rx="0.4" fill="#546E7A"/>
                <rect x="16.2" y="20.4" width="1.7" height="1.7" rx="0.3" fill="#43A047"/>
                <rect x="19" y="20.6" width="6.2" height="1.3" rx="0.4" fill="#546E7A"/>
                <rect x="16.2" y="23.6" width="1.7" height="1.7" rx="0.3" fill="#FB8C00"/>
                <rect x="19" y="23.8" width="5" height="1.3" rx="0.4" fill="#546E7A"/>
            </svg>`,

        // 3. Daftar Penjualan Kasir: Karakter wanita berkemeja biru dengan keranjang belanja biru di belakangnya
        daftar_penjualan_kasir: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Keranjang belanja biru di kiri belakang -->
                <path d="M3 12.2H17.2L15.4 22H4.8L3 12.2Z" fill="#1565C0" stroke="#0D47A1" stroke-width="0.7" stroke-linejoin="round"/>
                <rect x="2.2" y="11" width="15.8" height="2" rx="0.8" fill="#42A5F5"/>
                <path d="M5.6 11.4L8.2 6.8" stroke="#90CAF9" stroke-width="1.6" stroke-linecap="round"/>
                <path d="M14.4 11.4L11.8 6.8" stroke="#90CAF9" stroke-width="1.6" stroke-linecap="round"/>
                <path d="M6.3 14.3V19.8M9.3 14.3V19.8M12.3 14.3V19.8" stroke="#90CAF9" stroke-width="1" stroke-linecap="round"/>
                <!-- Wanita berkemeja biru di kanan depan -->
                <path d="M10.5 28.8C10.5 23.8 14.2 21 19.6 21C25 21 28.7 23.8 28.7 28.8H10.5Z" fill="#1E88E5"/>
                <polygon points="17.1,21 19.6,26.6 22.1,21" fill="#FFFFFF"/>
                <path d="M13.6 16.4C13.6 10.4 15.8 7 19.6 7C23.4 7 25.6 10.4 25.6 16.4L26.2 21.6C24.7 22.2 23.1 21.9 22.8 20V15.4H16.4V20C16.1 21.9 14.5 22.2 13 21.6L13.6 16.4Z" fill="#546E7A"/>
                <ellipse cx="19.6" cy="14" rx="4" ry="4.7" fill="#FFCA7A"/>
                <path d="M15.6 12.9C16.5 10 19 9.2 21.4 9.6C22.8 9.8 23.5 10.8 23.7 12.9C22.3 11.2 21 10.8 19.6 10.8C18 10.8 16.7 11.4 15.6 12.9Z" fill="#37474F"/>
                <circle cx="15.3" cy="16" r="0.85" fill="#90CAF9"/>
                <circle cx="23.9" cy="16" r="0.85" fill="#90CAF9"/>
            </svg>`,

        // 4. History Harga Jual: Ikon jam biru dengan panah melingkar hijau berlawanan jarum jam
        history_harga_jual: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="16.5" cy="16" r="10.2" fill="#4FC3F7"/>
                <path d="M16.5 4.8C22.7 4.8 27.7 9.8 27.7 16C27.7 22.2 22.7 27.2 16.5 27.2C14.7 27.2 13 26.8 11.5 26" stroke="#0277BD" stroke-width="3.2" stroke-linecap="round"/>
                <path d="M16.5 9.5V16.2L20.8 19.1" stroke="#01579B" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="16.5" cy="16" r="1.4" fill="#01579B"/>
                <path d="M14.5 5.4C9.5 6.2 5.7 10.6 5.7 15.9C5.7 18.7 6.8 21.3 8.6 23.2" stroke="#22C55E" stroke-width="3.4" stroke-linecap="round"/>
                <polygon points="4.3,23.2 11.2,25.8 10.4,18.7" fill="#22C55E"/>
            </svg>`,

        // 5. Tukar Tambah: Kardus terbuka cokelat dengan panah hijau mengarah masuk ke atas dan badge lingkaran merah bertanda + putih
        tukar_tambah: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kardus terbuka cokelat/kraft -->
                <polygon points="5.5,14.5 23.5,14.5 23.5,27.5 5.5,27.5" fill="#D49B38"/>
                <polygon points="16.5,14.5 23.5,14.5 23.5,27.5 16.5,27.5" fill="#B77E22"/>
                <polygon points="5.5,14.5 8.5,10 20.5,10 23.5,14.5" fill="#8D5B14"/>
                <!-- Flap kardus kiri & kanan -->
                <polygon points="5.5,14.5 2.5,11.2 6.8,10.2 9.2,14.5" fill="#F2C86B"/>
                <polygon points="23.5,14.5 26.5,11.2 22.2,10.2 19.8,14.5" fill="#E6B24E"/>
                <!-- Panah hijau mengarah masuk ke dalam kardus dari atas -->
                <path d="M12.2 3.2H16.8V8.8H19.8L14.5 14.3L9.2 8.8H12.2V3.2Z" fill="#22C55E" stroke="#14532D" stroke-width="0.6" stroke-linejoin="round"/>
                <!-- Badge lingkaran merah bertanda + putih di kanan depan -->
                <circle cx="22.8" cy="21.8" r="6.6" fill="#E53935" stroke="#FFFFFF" stroke-width="1.3"/>
                <path d="M22.8 18.2V25.4M19.2 21.8H26.4" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round"/>
            </svg>`,

        // 6. Daftar Pembayaran: Karakter wanita berkemeja biru dengan badge lingkaran hijau bertuliskan $ putih
        daftar_pembayaran: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M4.2 28.5C4.2 23.4 8 20.4 13.6 20.4C19.2 20.4 23 23.4 23 28.5H4.2Z" fill="#1E88E5"/>
                <polygon points="11,20.4 13.6,26.3 16.2,20.4" fill="#FFFFFF"/>
                <path d="M7.6 15.6C7.6 9.5 9.8 5.9 13.6 5.9C17.4 5.9 19.6 9.5 19.6 15.6L20.3 21C18.7 21.6 17.1 21.3 16.8 19.4V14.7H10.4V19.4C10.1 21.3 8.5 21.6 6.9 21L7.6 15.6Z" fill="#546E7A"/>
                <ellipse cx="13.6" cy="13.2" rx="4.1" ry="4.8" fill="#FFCA7A"/>
                <path d="M9.5 12.1C10.4 9.1 13 8.3 15.4 8.7C16.8 8.9 17.6 9.9 17.8 12.1C16.4 10.4 15 9.9 13.6 9.9C11.9 9.9 10.6 10.6 9.5 12.1Z" fill="#37474F"/>
                <circle cx="9.2" cy="15.3" r="0.85" fill="#90CAF9"/>
                <circle cx="18" cy="15.3" r="0.85" fill="#90CAF9"/>
                <!-- Badge lingkaran hijau bertuliskan $ putih -->
                <circle cx="22.8" cy="22.6" r="6.6" fill="#00A86B" stroke="#FFFFFF" stroke-width="1.3"/>
                <path d="M22.8 18.2V27M24.7 20.2C24.7 19.3 23.8 18.8 22.8 18.8C21.6 18.8 20.9 19.4 20.9 20.3C20.9 21.1 21.6 21.6 22.8 21.9C24 22.2 24.8 22.7 24.8 23.6C24.8 24.6 24 25.2 22.8 25.2C21.5 25.2 20.8 24.6 20.8 23.7" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        // 7. Status Lunas BG/Cek: Karakter wanita berkemeja biru dengan tanda centang hijau tebal
        status_lunas_bg_cek: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M4.2 28.5C4.2 23.4 8 20.4 13.6 20.4C19.2 20.4 23 23.4 23 28.5H4.2Z" fill="#1E88E5"/>
                <polygon points="11,20.4 13.6,26.3 16.2,20.4" fill="#FFFFFF"/>
                <path d="M7.6 15.6C7.6 9.5 9.8 5.9 13.6 5.9C17.4 5.9 19.6 9.5 19.6 15.6L20.3 21C18.7 21.6 17.1 21.3 16.8 19.4V14.7H10.4V19.4C10.1 21.3 8.5 21.6 6.9 21L7.6 15.6Z" fill="#546E7A"/>
                <ellipse cx="13.6" cy="13.2" rx="4.1" ry="4.8" fill="#FFCA7A"/>
                <path d="M9.5 12.1C10.4 9.1 13 8.3 15.4 8.7C16.8 8.9 17.6 9.9 17.8 12.1C16.4 10.4 15 9.9 13.6 9.9C11.9 9.9 10.6 10.6 9.5 12.1Z" fill="#37474F"/>
                <circle cx="9.2" cy="15.3" r="0.85" fill="#90CAF9"/>
                <circle cx="18" cy="15.3" r="0.85" fill="#90CAF9"/>
                <!-- Tanda centang hijau tebal dengan halo putih -->
                <path d="M15.4 22.2L19.6 26.4L28.4 15.8" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M15.4 22.2L19.6 26.4L28.4 15.8" stroke="#00A86B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        // 8. Retur Penjualan: Kardus cokelat/oranye dengan panah melengkung biru mengarah ke kiri
        retur_penjualan: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <polygon points="16,4 27,9.5 16,15 5,9.5" fill="#FFB74D"/>
                <polygon points="16,6.2 23.5,9.8 16,13.4 8.5,9.8" fill="#BF360C"/>
                <polygon points="5,9.5 16,15 16,27.5 5,22" fill="#E65100"/>
                <polygon points="27,9.5 16,15 16,27.5 27,22" fill="#F57C00"/>
                <polygon points="5,9.5 10.5,6.7 16,9.5 10.5,12.3" fill="#FFA726"/>
                <polygon points="27,9.5 21.5,6.7 16,9.5 21.5,12.3" fill="#FB8C00"/>
                <polygon points="9,11 16,7.5 17.8,8.4 10.8,11.9" fill="#FFFFFF" fill-opacity="0.92"/>
                <path d="M22.5 21V16.6H21L23.2 14L25.4 16.6H23.9V21H22.5Z" fill="#FFFFFF"/>
                <!-- Panah melengkung biru mengarah ke kiri -->
                <path d="M25.6 25.4C24 20.6 19.8 18.8 15.2 20.2L16.2 22.3L9.8 20.9L13.5 15.4L14.4 17.5C20.2 15.7 26.2 18.5 28 24.4L25.6 25.4Z" fill="#1E88E5" stroke="#FFFFFF" stroke-width="1.15" stroke-linejoin="round"/>
            </svg>`,

        // 9. Point Penjualan: Karakter wanita berkemeja biru dengan 3 lingkaran warna-warni (merah, biru, hijau) di kanan bawah
        point_penjualan: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M4.2 28.5C4.2 23.4 8 20.4 13.6 20.4C19.2 20.4 23 23.4 23 28.5H4.2Z" fill="#1E88E5"/>
                <polygon points="11,20.4 13.6,26.3 16.2,20.4" fill="#FFFFFF"/>
                <path d="M7.6 15.6C7.6 9.5 9.8 5.9 13.6 5.9C17.4 5.9 19.6 9.5 19.6 15.6L20.3 21C18.7 21.6 17.1 21.3 16.8 19.4V14.7H10.4V19.4C10.1 21.3 8.5 21.6 6.9 21L7.6 15.6Z" fill="#546E7A"/>
                <ellipse cx="13.6" cy="13.2" rx="4.1" ry="4.8" fill="#FFCA7A"/>
                <path d="M9.5 12.1C10.4 9.1 13 8.3 15.4 8.7C16.8 8.9 17.6 9.9 17.8 12.1C16.4 10.4 15 9.9 13.6 9.9C11.9 9.9 10.6 10.6 9.5 12.1Z" fill="#37474F"/>
                <circle cx="9.2" cy="15.3" r="0.85" fill="#90CAF9"/>
                <circle cx="18" cy="15.3" r="0.85" fill="#90CAF9"/>
                <!-- 3 lingkaran warna-warni (merah, biru, hijau) di kanan bawah -->
                <circle cx="22.8" cy="19.6" r="3.9" fill="#E53935" stroke="#FFFFFF" stroke-width="0.9"/>
                <circle cx="19.8" cy="24.2" r="3.9" fill="#1E88E5" stroke="#FFFFFF" stroke-width="0.9"/>
                <circle cx="25.5" cy="24.2" r="3.9" fill="#43A047" stroke="#FFFFFF" stroke-width="0.9"/>
            </svg>`,

        // 10. Dft Pembayaran Sales: Karakter pria bertopi merah dan baju kerja biru/putih dengan kertas daftar putih
        dft_pembayaran_sales: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M3.8 28.5C3.8 23.5 7.8 20.4 13.5 20.4C19.2 20.4 23.2 23.5 23.2 28.5H3.8Z" fill="#FFFFFF"/>
                <path d="M7.5 21.4H9.8V28.5H7.5V21.4ZM17.2 21.4H19.5V28.5H17.2V21.4Z" fill="#1565C0"/>
                <rect x="7.5" y="24.2" width="12" height="4.3" fill="#1565C0"/>
                <rect x="11.5" y="17.5" width="4" height="3.3" rx="1.2" fill="#F5B041"/>
                <circle cx="13.5" cy="13" r="4.8" fill="#FFCA7A"/>
                <path d="M8.5 10.8C8.5 7.4 10.7 5.5 13.5 5.5C16.3 5.5 18.5 7.4 18.5 10.8H8.5Z" fill="#E53935"/>
                <path d="M7.9 10.5H20C20.5 10.5 20.7 11.2 20 11.6H7.9V10.5Z" fill="#C62828"/>
                <!-- Kertas daftar putih di kanan bawah -->
                <path d="M16.2 15.2H26L28.2 17.4V28.8H16.2V15.2Z" fill="#FFFFFF" stroke="#78909C" stroke-width="0.9" stroke-linejoin="round"/>
                <polygon points="26,15.2 26,17.4 28.2,17.4" fill="#CFD8DC"/>
                <rect x="18" y="18.3" width="1.6" height="1.6" rx="0.3" fill="#1565C0"/>
                <rect x="20.6" y="18.5" width="5.6" height="1.2" rx="0.4" fill="#546E7A"/>
                <rect x="18" y="21.3" width="1.6" height="1.6" rx="0.3" fill="#E53935"/>
                <rect x="20.6" y="21.5" width="5.6" height="1.2" rx="0.4" fill="#546E7A"/>
                <rect x="18" y="24.3" width="1.6" height="1.6" rx="0.3" fill="#43A047"/>
                <rect x="20.6" y="24.5" width="4.5" height="1.2" rx="0.4" fill="#546E7A"/>
            </svg>`,

        // 11. Status Lunas BG/Cek Sales: Karakter pria bertopi merah dan baju kerja biru/putih dengan tanda centang hijau tebal
        status_lunas_bg_cek_sales: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M3.8 28.5C3.8 23.5 7.8 20.4 13.5 20.4C19.2 20.4 23.2 23.5 23.2 28.5H3.8Z" fill="#FFFFFF"/>
                <path d="M7.5 21.4H9.8V28.5H7.5V21.4ZM17.2 21.4H19.5V28.5H17.2V21.4Z" fill="#1565C0"/>
                <rect x="7.5" y="24.2" width="12" height="4.3" fill="#1565C0"/>
                <rect x="11.5" y="17.5" width="4" height="3.3" rx="1.2" fill="#F5B041"/>
                <circle cx="13.5" cy="13" r="4.8" fill="#FFCA7A"/>
                <path d="M8.5 10.8C8.5 7.4 10.7 5.5 13.5 5.5C16.3 5.5 18.5 7.4 18.5 10.8H8.5Z" fill="#E53935"/>
                <path d="M7.9 10.5H20C20.5 10.5 20.7 11.2 20 11.6H7.9V10.5Z" fill="#C62828"/>
                <!-- Tanda centang hijau tebal dengan halo putih -->
                <path d="M15.4 22.2L19.6 26.4L28.4 15.8" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M15.4 22.2L19.6 26.4L28.4 15.8" stroke="#00A86B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        // 12. Data Pengiriman: Kurir naik motor berwarna oranye/biru
        data_pengiriman: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Roda belakang & depan -->
                <circle cx="7.8" cy="24.2" r="3.6" fill="#263238"/>
                <circle cx="7.8" cy="24.2" r="1.6" fill="#CFD8DC"/>
                <circle cx="24.2" cy="24.2" r="3.6" fill="#263238"/>
                <circle cx="24.2" cy="24.2" r="1.6" fill="#CFD8DC"/>
                <!-- Kotak barang di belakang motor -->
                <rect x="4" y="13.8" width="6.8" height="5.4" rx="0.8" fill="#FB8C00" stroke="#E65100" stroke-width="0.7"/>
                <!-- Bodi motor oranye & biru -->
                <path d="M5.5 21.8H19.8L22.6 15.2H20.4L18.4 19.8H9.5L7.5 18.2H5.5V21.8Z" fill="#F57C00"/>
                <path d="M19.8 14.2L22.8 14.6L25 22.6H22.2L19.8 14.2Z" fill="#FB8C00"/>
                <path d="M10.8 19.2H17.8L16.5 22.2H9.8L10.8 19.2Z" fill="#1E88E5"/>
                <rect x="19" y="12.2" width="3.5" height="1.6" rx="0.7" fill="#546E7A"/>
                <!-- Kurir berjaket & helm biru -->
                <circle cx="17.2" cy="7.8" r="3.3" fill="#0288D1"/>
                <path d="M18.2 6.8H20.8C21 7.8 20.5 8.8 19.4 9.2H17.8V6.8Z" fill="#E1F5FE"/>
                <path d="M13.6 11.4H18.4L20.5 16.2H16.6L15.4 13.8L13.6 19.2H11.4L13.6 11.4Z" fill="#1E88E5"/>
                <path d="M17.2 13.2L21.2 13.4" stroke="#FFCA7A" stroke-width="1.9" stroke-linecap="round"/>
            </svg>`,

        // 13. Ekspor CSV Faktur Pajak Keluaran: Dokumen hijau solid bertuliskan CSV putih
        ekspor_csv_pajak: `
            <svg class="ipos5-flat-svg ipos5-flat-penjualan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M6.5 3.5H20.5L25.5 8.5V28.5H6.5V3.5Z" fill="#22C55E" stroke="#86EFAC" stroke-width="0.9" stroke-linejoin="round"/>
                <polygon points="20.5,3.5 20.5,8.5 25.5,8.5" fill="#86EFAC"/>
                <rect x="8.5" y="12" width="15" height="9" rx="1.2" fill="#15803D"/>
                <text x="16" y="18.6" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Tahoma, Arial, sans-serif" font-size="6.8" font-weight="700" letter-spacing="0.3">CSV</text>
                <rect x="9.5" y="23.2" width="13" height="1.3" rx="0.5" fill="#BBF7D0"/>
                <rect x="9.5" y="25.6" width="9" height="1.3" rx="0.5" fill="#BBF7D0"/>
            </svg>`
    };

    function getIconSvg(key) {
        return ICONS[key] || '';
    }

    global.PenjualanIcons = {
        ICONS,
        getIconSvg
    };
})(window);
