/**
 * PpobServiceIcons - Koleksi ikon SVG flat/solid berwarna bergaya desktop IPOS 5
 * untuk Ribbon PPOB & Service (36x36 tombol besar).
 */
(function (global) {
    'use strict';

    const ICONS = {
        // 1. Jasa Transfer & PPOB: Smartphone gelap dengan layar biru/hijau dan panah bolak-balik (oranye & hijau) di depannya
        jasa_transfer_ppob: `
            <svg class="ipos5-flat-svg ipos5-flat-ppob-service" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <defs>
                    <linearGradient id="ps-ppob-screen-grad" x1="11" y1="6.3" x2="21" y2="24.8" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#38BDF8"/>
                        <stop offset="48%" stop-color="#34D399"/>
                        <stop offset="100%" stop-color="#6366F1"/>
                    </linearGradient>
                </defs>
                <!-- Badan smartphone gelap -->
                <rect x="9.5" y="3.2" width="13" height="25.6" rx="2.3" fill="#263238" stroke="#90A4AE" stroke-width="0.7"/>
                <rect x="10.3" y="4" width="11.4" height="24" rx="1.7" fill="#37474F"/>
                <!-- Speaker atas & tombol home bawah -->
                <rect x="14.2" y="4.8" width="3.6" height="0.8" rx="0.4" fill="#90A4AE"/>
                <circle cx="16" cy="26.5" r="0.9" fill="#90A4AE"/>
                <!-- Layar biru/hijau bercahaya + kilatan garis putih -->
                <rect x="11.1" y="6.3" width="9.8" height="18.5" rx="0.6" fill="url(#ps-ppob-screen-grad)"/>
                <path d="M12.2 14.2L15.4 11.4L14.5 14.8L19.6 10.6" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>
                <path d="M15.8 14.2L18.3 16.5L15.4 19.3L19.4 21.8" stroke="#E0F7FA" stroke-width="0.85" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>
                <!-- Panah hijau ke kanan di depan kanan atas -->
                <path d="M17.2 10.8H22.4V7.8L28.8 12.9L22.4 18V15H17.2V10.8Z" fill="#22C55E" stroke="#14532D" stroke-width="0.65" stroke-linejoin="round"/>
                <path d="M17.7 11.4H22.8V9.3L27.3 12.9H17.7V11.4Z" fill="#86EFAC" opacity="0.4"/>
                <!-- Panah oranye ke kiri di depan kiri bawah -->
                <path d="M14.8 17.6H9.6V14.6L3.2 19.7L9.6 24.8V21.8H14.8V17.6Z" fill="#FB8C00" stroke="#7C2D12" stroke-width="0.65" stroke-linejoin="round"/>
                <path d="M14.3 18.2H9.2V16.1L4.7 19.7H14.3V18.2Z" fill="#FFE0B2" opacity="0.45"/>
            </svg>`,

        // 2. Riwayat Transaksi: Jam bulat biru dengan panah melingkar hijau berlawanan jarum jam
        riwayat_transaksi: `
            <svg class="ipos5-flat-svg ipos5-flat-ppob-service" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Lingkaran jam biru -->
                <circle cx="16.5" cy="16" r="10.2" fill="#81D4FA" stroke="#0277BD" stroke-width="0.75"/>
                <circle cx="16.5" cy="16" r="7.8" fill="#E1F5FE"/>
                <!-- Penanda jam 12, 3, 6, 9 -->
                <path d="M16.5 9.2V10.3M23.3 16H22.2M16.5 22.8V21.7M9.7 16H10.8" stroke="#0277BD" stroke-width="1" stroke-linecap="round"/>
                <!-- Jarum jam -->
                <path d="M16.5 11.2V16L20 19.1" stroke="#01579B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="16.5" cy="16" r="1.2" fill="#01579B"/>
                <!-- Panah melingkar hijau berlawanan jarum jam -->
                <path d="M8.5 8A11.3 11.3 0 1 1 12 26.4" stroke="#14532D" stroke-width="3.2" stroke-linecap="round" opacity="0.35"/>
                <path d="M8.5 8A11.3 11.3 0 1 1 12 26.4" stroke="#4ADE80" stroke-width="2.4" stroke-linecap="round"/>
                <!-- Ekor putus-putus hijau di kiri bawah -->
                <path d="M9.4 24.9A11.3 11.3 0 0 1 5.3 14.5" stroke="#4ADE80" stroke-width="2.2" stroke-dasharray="2.1 2.2" stroke-linecap="round"/>
                <!-- Kepala panah hijau di kiri atas -->
                <polygon points="5.1,10.7 7.4,5.3 11.4,9.1" fill="#4ADE80" stroke="#14532D" stroke-width="0.6" stroke-linejoin="round"/>
            </svg>`,

        // 3. Data Service: Papan klip cokelat dengan kertas daftar putih dan ikon kunci pas biru/abu-abu di kanan bawah
        data_service: `
            <svg class="ipos5-flat-svg ipos5-flat-ppob-service" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Papan klip cokelat -->
                <rect x="5.5" y="4.8" width="18" height="23" rx="1.8" fill="#C68B59" stroke="#7C4D25" stroke-width="0.9"/>
                <!-- Kertas daftar putih -->
                <rect x="7.7" y="7" width="13.6" height="18.6" rx="0.5" fill="#FFFFFF" stroke="#B0BEC5" stroke-width="0.7"/>
                <!-- Klip metalik atas -->
                <path d="M12.4 4.8C12.4 3.4 13.3 2.6 14.5 2.6C15.7 2.6 16.6 3.4 16.6 4.8H12.4Z" fill="#B0BEC5" stroke="#546E7A" stroke-width="0.7"/>
                <rect x="10.2" y="4.3" width="8.6" height="3.2" rx="0.8" fill="#90A4AE" stroke="#546E7A" stroke-width="0.7"/>
                <rect x="11.2" y="5" width="6.6" height="0.8" rx="0.4" fill="#ECEFF1" opacity="0.75"/>
                <!-- Baris centang hijau dan garis teks rapi -->
                <path d="M9.1 10.6L9.9 11.4L11.4 9.7" stroke="#22C55E" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                <rect x="12.6" y="10.1" width="7" height="1.2" rx="0.4" fill="#90A4AE"/>
                <path d="M9.1 14.1L9.9 14.9L11.4 13.2" stroke="#22C55E" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                <rect x="12.6" y="13.6" width="7" height="1.2" rx="0.4" fill="#90A4AE"/>
                <path d="M9.1 17.6L9.9 18.4L11.4 16.7" stroke="#22C55E" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                <rect x="12.6" y="17.1" width="5.6" height="1.2" rx="0.4" fill="#90A4AE"/>
                <path d="M9.1 21.1L9.9 21.9L11.4 20.2" stroke="#22C55E" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                <rect x="12.6" y="20.6" width="4.4" height="1.2" rx="0.4" fill="#90A4AE"/>
                <!-- Kunci pas (wrench) biru/abu-abu di kanan bawah -->
                <g transform="translate(20.8, 21.4) rotate(45)">
                    <path d="M-1.35 -2.6V7.5C-1.35 8.3 -0.75 8.9 0 8.9C0.75 8.9 1.35 8.3 1.35 7.5V-2.6C2.6 -3.15 3.45 -4.4 3.45 -5.85C3.45 -7.25 2.65 -8.45 1.45 -9.05V-5.95H-1.45V-9.05C-2.65 -8.45 -3.45 -7.25 -3.45 -5.85C-3.45 -4.4 -2.6 -3.15 -1.35 -2.6Z" fill="#90A4AE" stroke="#37474F" stroke-width="0.9" stroke-linejoin="round"/>
                    <line x1="0" y1="-1.4" x2="0" y2="6.8" stroke="#CFD8DC" stroke-width="0.9" stroke-linecap="round"/>
                </g>
            </svg>`,

        // 4. Terima Service: Smartphone dengan lingkaran hijau bertanda + putih di kanan bawah
        terima_service: `
            <svg class="ipos5-flat-svg ipos5-flat-ppob-service" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Badan smartphone gelap -->
                <rect x="10" y="3.6" width="13.4" height="23.6" rx="2.1" fill="#37474F" stroke="#90A4AE" stroke-width="0.65"/>
                <rect x="14.9" y="4.7" width="3.6" height="0.8" rx="0.4" fill="#90A4AE"/>
                <!-- Layar terang -->
                <rect x="11.4" y="6.2" width="10.6" height="17.4" rx="0.6" fill="#F8FAFC"/>
                <!-- Ikon headset/CS di layar -->
                <path d="M13.5 14.4V13.2A3.2 3.2 0 0 1 19.9 13.2V14.4" stroke="#1E293B" stroke-width="1.3" stroke-linecap="round"/>
                <rect x="12.6" y="13.5" width="1.6" height="2.8" rx="0.7" fill="#1E293B"/>
                <rect x="19.2" y="13.5" width="1.6" height="2.8" rx="0.7" fill="#1E293B"/>
                <circle cx="16.7" cy="13.6" r="1.7" fill="#475569"/>
                <path d="M19.8 15.8C19.5 17.2 18.2 17.6 17.1 17.6" stroke="#1E293B" stroke-width="1" stroke-linecap="round"/>
                <!-- Aksen tombol oranye bawah layar -->
                <rect x="12.4" y="21.1" width="8.6" height="2" rx="0.5" fill="#F59E0B"/>
                <!-- Tangan kecil memegang ponsel di kiri bawah -->
                <polygon points="4.2,24.2 7.2,21.5 9.8,24.2 6.8,26.9" fill="#1E88E5" stroke="#1565C0" stroke-width="0.5"/>
                <path d="M6.8 22L10.2 18.5C10.9 17.8 11.9 18.6 11.3 19.5L10.4 20.8L12.4 21.3C13.2 21.5 13.3 22.5 12.6 23L9.8 25L6.8 22Z" fill="#FFB74D" stroke="#D97706" stroke-width="0.6" stroke-linejoin="round"/>
                <!-- Lingkaran hijau bertanda + putih di kanan bawah -->
                <circle cx="23.2" cy="22.8" r="6" fill="#22C55E" stroke="#FFFFFF" stroke-width="1.25"/>
                <path d="M23.2 19.8V25.8M20.2 22.8H26.2" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
            </svg>`,

        // 5. Nota Service: Kertas struk/nota putih bergerigi dengan garis teks rapi dan aksen centang hijau
        nota_service: `
            <svg class="ipos5-flat-svg ipos5-flat-ppob-service" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kertas struk/nota putih bergerigi atas & bawah -->
                <path d="M8 4.6L9.8 3.2L11.6 4.6L13.4 3.2L15.2 4.6L17 3.2L18.8 4.6L20.6 3.2L22.4 4.6V27L20.6 28.4L18.8 27L17 28.4L15.2 27L13.4 28.4L11.6 27L9.8 28.4L8 27V4.6Z" fill="#FFFFFF" stroke="#90A4AE" stroke-width="0.85" stroke-linejoin="round"/>
                <!-- Header & garis teks rapi -->
                <rect x="13.7" y="6.2" width="3" height="1.8" rx="0.4" fill="#78909C"/>
                <rect x="10.2" y="9.1" width="10" height="1.5" rx="0.4" fill="#90A4AE"/>
                <rect x="10.2" y="12.6" width="6.2" height="1.2" rx="0.4" fill="#B0BEC5"/>
                <rect x="17.6" y="12.6" width="2.6" height="1.2" rx="0.4" fill="#90A4AE"/>
                <rect x="10.2" y="15.3" width="5.4" height="1.2" rx="0.4" fill="#B0BEC5"/>
                <rect x="17.6" y="15.3" width="2.6" height="1.2" rx="0.4" fill="#90A4AE"/>
                <rect x="10.2" y="18" width="6.6" height="1.2" rx="0.4" fill="#B0BEC5"/>
                <rect x="10.2" y="21" width="7.8" height="1.4" rx="0.4" fill="#78909C"/>
                <!-- Aksen centang hijau di kanan bawah -->
                <path d="M17.2 22.8L20.4 25.9L26.8 18.6" stroke="#14532D" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M17.2 22.8L20.4 25.9L26.8 18.6" stroke="#4ADE80" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`
    };

    function getIconSvg(key) {
        return ICONS[key] || '';
    }

    global.PpobServiceIcons = {
        ICONS,
        getIconSvg
    };
})(window);
