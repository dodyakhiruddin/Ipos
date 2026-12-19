/**
 * PembelianIcons - Koleksi ikon SVG flat/solid berwarna-warni bergaya desktop IPOS 5
 * untuk Ribbon Pembelian (32x32 tombol besar).
 */
(function (global) {
    'use strict';

    const ICONS = {
        // Grup 1 - Pesanan Pembelian: Kardus cokelat/oranye terbuka dengan kertas daftar putih dan pensil oranye di depan sudut kiri bawah
        pesanan_pembelian: `
            <svg class="ipos5-flat-svg ipos5-flat-pembelian" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kardus terbuka di kanan/belakang -->
                <polygon points="18,3.5 28.5,8.7 18,13.9 7.5,8.7" fill="#FFB74D"/>
                <polygon points="18,5.6 25.2,9 18,12.4 10.8,9" fill="#BF360C"/>
                <polygon points="7.5,8.7 18,13.9 18,26 7.5,20.8" fill="#E65100"/>
                <polygon points="28.5,8.7 18,13.9 18,26 28.5,20.8" fill="#F57C00"/>
                <polygon points="7.5,8.7 12.8,6.1 18,8.7 12.8,11.3" fill="#FFA726"/>
                <polygon points="28.5,8.7 23.2,6.1 18,8.7 23.2,11.3" fill="#FB8C00"/>
                <!-- Dua panah putih ke atas di sisi kanan kardus -->
                <path d="M21.2 21.2V17H19.9L21.9 14.5L23.9 17H22.6V21.2H21.2Z" fill="#FFFFFF"/>
                <path d="M25 19.7V15.5H23.7L25.7 13L27.7 15.5H26.4V19.7H25Z" fill="#FFFFFF"/>
                <!-- Kertas daftar putih di depan kiri -->
                <path d="M5.5 11.5H14.5L17.2 14.2V26.8H5.5V11.5Z" fill="#FFFFFF" stroke="#90A4AE" stroke-width="0.9" stroke-linejoin="round"/>
                <polygon points="14.5,11.5 14.5,14.2 17.2,14.2" fill="#CFD8DC"/>
                <rect x="7.3" y="14.6" width="1.6" height="1.6" rx="0.3" fill="#FB8C00"/>
                <rect x="10" y="14.8" width="5.2" height="1.2" rx="0.4" fill="#607D8B"/>
                <rect x="7.3" y="17.8" width="1.6" height="1.6" rx="0.3" fill="#FB8C00"/>
                <rect x="10" y="18" width="5.2" height="1.2" rx="0.4" fill="#607D8B"/>
                <rect x="7.3" y="21" width="1.6" height="1.6" rx="0.3" fill="#FB8C00"/>
                <rect x="10" y="21.2" width="4.2" height="1.2" rx="0.4" fill="#607D8B"/>
                <!-- Pensil oranye diagonal di sudut kiri bawah -->
                <g transform="translate(0,0)">
                    <polygon points="10.4,26 12.1,22.4 14.4,24.7" fill="#FFE0B2"/>
                    <polygon points="10.4,26 11.1,24.5 11.9,25.3" fill="#37474F"/>
                    <polygon points="12.1,22.4 18.6,15.9 20.9,18.2 14.4,24.7" fill="#FB8C00"/>
                    <polygon points="13.2,23.5 19.7,17 20.9,18.2 14.4,24.7" fill="#E65100"/>
                    <polygon points="18.6,15.9 19.8,14.7 22.1,17 20.9,18.2" fill="#CFD8DC"/>
                    <polygon points="19.8,14.7 20.9,13.6 23.2,15.9 22.1,17" fill="#D84315"/>
                </g>
            </svg>`,

        // Grup 2 - Daftar Pembelian: Kardus cokelat/oranye dengan dua panah putih ke atas dan badge lingkaran hijau bertuliskan $ putih di sudut kiri bawah
        daftar_pembelian: `
            <svg class="ipos5-flat-svg ipos5-flat-pembelian" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kardus cokelat/oranye -->
                <polygon points="17.5,3.5 28.5,9 17.5,14.5 6.5,9" fill="#FFB74D"/>
                <polygon points="17.5,5.7 25,9.3 17.5,12.9 10,9.3" fill="#BF360C"/>
                <polygon points="6.5,9 17.5,14.5 17.5,27 6.5,21.5" fill="#E65100"/>
                <polygon points="28.5,9 17.5,14.5 17.5,27 28.5,21.5" fill="#F57C00"/>
                <polygon points="6.5,9 12,6.2 17.5,9 12,11.8" fill="#FFA726"/>
                <polygon points="28.5,9 23,6.2 17.5,9 23,11.8" fill="#FB8C00"/>
                <!-- Aksen pita putih tipis pada sisi tutup kardus -->
                <polygon points="10.2,10.8 17.8,7 19.6,7.9 12,11.7" fill="#FFFFFF" fill-opacity="0.9"/>
                <!-- Dua panah putih ke atas di sisi kanan kardus -->
                <path d="M20.6 22V17.4H19.1L21.4 14.7L23.7 17.4H22.2V22H20.6Z" fill="#FFFFFF"/>
                <path d="M24.6 20.4V15.8H23.1L25.4 13.1L27.7 15.8H26.2V20.4H24.6Z" fill="#FFFFFF"/>
                <!-- Badge lingkaran hijau bertuliskan $ putih di sudut kiri bawah -->
                <circle cx="10" cy="22.2" r="6.8" fill="#00A86B" stroke="#FFFFFF" stroke-width="1.3"/>
                <path d="M10 17.6V26.8M12 19.7C12 18.8 11.1 18.3 10 18.3C8.8 18.3 8 18.9 8 19.8C8 20.7 8.8 21.2 10 21.5C11.2 21.8 12.1 22.3 12.1 23.3C12.1 24.3 11.2 24.9 10 24.9C8.7 24.9 7.9 24.3 7.9 23.4" stroke="#FFFFFF" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        // Grup 2 - History Harga Beli: Ikon jam biru dengan panah melingkar hijau mengarah berlawanan jarum jam di sisi kiri
        history_harga_beli: `
            <svg class="ipos5-flat-svg ipos5-flat-pembelian" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Dial jam biru terang agar jarum jam terbaca tajam di background hijau tua -->
                <circle cx="16.5" cy="16" r="10.2" fill="#E1F5FE"/>
                <!-- Busur jam biru di sisi kanan & bawah -->
                <path d="M16.5 4.8C22.7 4.8 27.7 9.8 27.7 16C27.7 22.2 22.7 27.2 16.5 27.2C14.7 27.2 13 26.8 11.5 26" stroke="#0277BD" stroke-width="3.2" stroke-linecap="round"/>
                <!-- Jarum jam biru -->
                <path d="M16.5 9.5V16.2L20.8 19.1" stroke="#01579B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="16.5" cy="16" r="1.4" fill="#01579B"/>
                <!-- Panah melingkar hijau berlawanan jarum jam di sisi kiri -->
                <path d="M14.5 5.4C9.5 6.2 5.7 10.6 5.7 15.9C5.7 18.7 6.8 21.3 8.6 23.2" stroke="#22C55E" stroke-width="3.4" stroke-linecap="round"/>
                <polygon points="4.3,23.2 11.2,25.8 10.4,18.7" fill="#22C55E"/>
            </svg>`,

        // Grup 3 - Daftar Pembayaran: Karakter pria berjas abu-abu dan dasi merah dengan badge lingkaran hijau bertuliskan $ putih di kanan bawah
        daftar_pembayaran: `
            <svg class="ipos5-flat-svg ipos5-flat-pembelian" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Pria berjas abu-abu & dasi merah -->
                <path d="M3.5 28.5C3.5 23 8 20 14 20C20 20 24.5 23 24.5 28.5H3.5Z" fill="#78909C"/>
                <polygon points="10.7,20 14,27.8 17.3,20" fill="#FFFFFF"/>
                <polygon points="13.1,21 14.9,21 14.6,26.8 14,27.8 13.4,26.8" fill="#E53935"/>
                <path d="M10.7 20L9.2 22.5L11.7 23.5L13.1 20.7Z" fill="#546E7A"/>
                <path d="M17.3 20L18.8 22.5L16.3 23.5L14.9 20.7Z" fill="#546E7A"/>
                <rect x="11.9" y="16.7" width="4.2" height="3.7" rx="1.4" fill="#F5B041"/>
                <circle cx="14" cy="11.8" r="5.2" fill="#FFCA7A"/>
                <path d="M8.7 11C8.7 7.3 11.2 5.4 14 5.4C16.8 5.4 19.3 7.3 19.3 11C18.2 8.7 16.4 8.1 14 8.1C11.6 8.1 9.8 8.7 8.7 11Z" fill="#607D8B"/>
                <!-- Badge lingkaran hijau bertuliskan $ putih di kanan bawah -->
                <circle cx="22.8" cy="22.8" r="6.6" fill="#00A86B" stroke="#FFFFFF" stroke-width="1.3"/>
                <path d="M22.8 18.4V27.2M24.7 20.4C24.7 19.5 23.8 19 22.8 19C21.6 19 20.9 19.6 20.9 20.5C20.9 21.3 21.6 21.8 22.8 22.1C24 22.4 24.8 22.9 24.8 23.8C24.8 24.8 24 25.4 22.8 25.4C21.5 25.4 20.8 24.8 20.8 23.9" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        // Grup 3 - Status Lunas BG/Cek: Karakter pria berjas abu-abu dan dasi merah dengan tanda centang hijau tebal di kanan bawah
        status_lunas_bg_cek: `
            <svg class="ipos5-flat-svg ipos5-flat-pembelian" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Pria berjas abu-abu & dasi merah -->
                <path d="M3.5 28.5C3.5 23 8 20 14 20C20 20 24.5 23 24.5 28.5H3.5Z" fill="#78909C"/>
                <polygon points="10.7,20 14,27.8 17.3,20" fill="#FFFFFF"/>
                <polygon points="13.1,21 14.9,21 14.6,26.8 14,27.8 13.4,26.8" fill="#E53935"/>
                <path d="M10.7 20L9.2 22.5L11.7 23.5L13.1 20.7Z" fill="#546E7A"/>
                <path d="M17.3 20L18.8 22.5L16.3 23.5L14.9 20.7Z" fill="#546E7A"/>
                <rect x="11.9" y="16.7" width="4.2" height="3.7" rx="1.4" fill="#F5B041"/>
                <circle cx="14" cy="11.8" r="5.2" fill="#FFCA7A"/>
                <path d="M8.7 11C8.7 7.3 11.2 5.4 14 5.4C16.8 5.4 19.3 7.3 19.3 11C18.2 8.7 16.4 8.1 14 8.1C11.6 8.1 9.8 8.7 8.7 11Z" fill="#607D8B"/>
                <!-- Tanda centang hijau tebal di kanan bawah dengan garis tepi putih -->
                <path d="M15.4 22.2L19.6 26.4L28.4 15.8" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M15.4 22.2L19.6 26.4L28.4 15.8" stroke="#00A86B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        // Grup 4 - Retur Pembelian: Kardus cokelat/oranye dengan dua panah putih ke atas dan panah melengkung merah mengarah ke kanan di bagian atas
        retur_pembelian: `
            <svg class="ipos5-flat-svg ipos5-flat-pembelian" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kardus cokelat/oranye -->
                <polygon points="15.5,6.5 26.5,12 15.5,17.5 4.5,12" fill="#FFB74D"/>
                <polygon points="15.5,8.7 23,12.3 15.5,15.9 8,12.3" fill="#BF360C"/>
                <polygon points="4.5,12 15.5,17.5 15.5,29 4.5,23.5" fill="#E65100"/>
                <polygon points="26.5,12 15.5,17.5 15.5,29 26.5,23.5" fill="#F57C00"/>
                <polygon points="4.5,12 10,9.2 15.5,12 10,14.8" fill="#FFA726"/>
                <polygon points="26.5,12 21,9.2 15.5,12 21,14.8" fill="#FB8C00"/>
                <!-- Aksen pita putih di sisi kiri atas kardus -->
                <polygon points="8.6,12.4 15.4,9 17.2,9.9 10.4,13.3" fill="#FFFFFF" fill-opacity="0.92"/>
                <!-- Dua panah putih ke atas di sisi kanan kardus -->
                <path d="M18.6 24.4V19.9H17.1L19.4 17.2L21.7 19.9H20.2V24.4H18.6Z" fill="#FFFFFF"/>
                <path d="M22.6 22.8V18.3H21.1L23.4 15.6L25.7 18.3H24.2V22.8H22.6Z" fill="#FFFFFF"/>
                <!-- Panah melengkung merah mengarah ke kanan di bagian atas dengan halo putih -->
                <path d="M12.2 12.2C13.6 7.5 18.6 5.6 23.4 7.3L22.2 9.4L28.8 8.9L25.3 3.2L24.2 5.2C18.3 3 11.7 5.6 9.8 11.5L12.2 12.2Z" fill="#E53935" stroke="#FFFFFF" stroke-width="1.2" stroke-linejoin="round"/>
            </svg>`,

        // Grup 5 - Cashback Pembelian: Uang kertas hijau dengan koin emas dan badge panah kembali / $
        cashback: `
            <svg class="ipos5-flat-svg ipos5-flat-pembelian" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Lembar uang hijau -->
                <rect x="3" y="6.5" width="21" height="13" rx="2" fill="#43A047" stroke="#FFFFFF" stroke-width="1"/>
                <rect x="5" y="8.5" width="17" height="9" rx="1" fill="#66BB6A"/>
                <circle cx="13.5" cy="13" r="3" fill="#2E7D32"/>
                <circle cx="7" cy="13" r="1" fill="#E8F5E9"/>
                <circle cx="20" cy="13" r="1" fill="#E8F5E9"/>
                <!-- Koin emas cashback di kanan bawah -->
                <circle cx="22" cy="21.5" r="7" fill="#FFB300" stroke="#FFFFFF" stroke-width="1.3"/>
                <circle cx="22" cy="21.5" r="5.1" fill="#F57C00"/>
                <path d="M22 17.5V25.5M23.7 19.3C23.7 18.6 22.9 18.1 22 18.1C21 18.1 20.3 18.7 20.3 19.4C20.3 20.1 21 20.6 22 20.8C23 21.1 23.8 21.5 23.8 22.3C23.8 23.2 23 23.7 22 23.7C20.9 23.7 20.2 23.1 20.2 22.4" stroke="#FFFFFF" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        // Grup 5 - Scan Nota: Nota putih dengan bingkai kamera biru dan garis laser hijau
        scan_nota: `
            <svg class="ipos5-flat-svg ipos5-flat-pembelian" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kertas nota putih -->
                <path d="M8 4H24V27.5L21.3 25.8L18.7 27.5L16 25.8L13.3 27.5L10.7 25.8L8 27.5V4Z" fill="#FFFFFF" stroke="#90A4AE" stroke-width="0.9" stroke-linejoin="round"/>
                <rect x="11" y="7.5" width="10" height="1.6" rx="0.5" fill="#1E88E5"/>
                <rect x="11" y="11" width="7.5" height="1.4" rx="0.5" fill="#78909C"/>
                <rect x="11" y="13.8" width="9.5" height="1.4" rx="0.5" fill="#78909C"/>
                <rect x="11" y="20" width="6" height="1.5" rx="0.5" fill="#546E7A"/>
                <!-- Sudut scanner biru -->
                <path d="M4.5 9.5V5.5C4.5 4.7 5.2 4 6 4H9.5" stroke="#29B6F6" stroke-width="2" stroke-linecap="round"/>
                <path d="M27.5 9.5V5.5C27.5 4.7 26.8 4 26 4H22.5" stroke="#29B6F6" stroke-width="2" stroke-linecap="round"/>
                <path d="M4.5 22.5V26.5C4.5 27.3 5.2 28 6 28H9.5" stroke="#29B6F6" stroke-width="2" stroke-linecap="round"/>
                <path d="M27.5 22.5V26.5C27.5 27.3 26.8 28 26 28H22.5" stroke="#29B6F6" stroke-width="2" stroke-linecap="round"/>
                <!-- Garis laser scan hijau terang -->
                <rect x="4" y="16.2" width="24" height="2.2" rx="1.1" fill="#00E676" stroke="#1B5E20" stroke-width="0.5"/>
            </svg>`
    };

    function getIconSvg(key) {
        return ICONS[key] || '';
    }

    global.PembelianIcons = {
        ICONS,
        getIconSvg
    };
})(window);
