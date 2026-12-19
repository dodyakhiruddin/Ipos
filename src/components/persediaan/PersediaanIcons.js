/**
 * PersediaanIcons - Koleksi ikon SVG flat/solid berwarna-warni bergaya desktop IPOS 5
 * untuk Ribbon Persediaan (36x36 tombol besar & 16x16 tombol Export/Import).
 */
(function (global) {
    'use strict';

    // Reusable base cardboard box matching the IPOS 5 Persediaan reference image:
    // isometric orange/brown carton with top seam notch and two upward white arrows on right face.
    function boxBase(offsetX = 0, offsetY = 0) {
        return `
            <g transform="translate(${offsetX}, ${offsetY})">
                <!-- Top face -->
                <polygon points="16.5,4 27.5,9.4 16.5,14.8 5.5,9.4" fill="#F57C00"/>
                <!-- Subtle lighter bevel along top back edges -->
                <polygon points="16.5,4 27.5,9.4 25.9,10.2 16.5,5.6 7.1,10.2 5.5,9.4" fill="#FB8C00"/>
                <!-- Front-left face (darker orange/brown) -->
                <polygon points="5.5,9.4 16.5,14.8 16.5,27 5.5,21.6" fill="#D96200"/>
                <!-- Front-right face (brighter orange) -->
                <polygon points="27.5,9.4 16.5,14.8 16.5,27 27.5,21.6" fill="#EF7D00"/>
                <!-- Dark carton top flap/seam notch matching reference -->
                <path d="M16.5 4L10.3 7.1L12.6 8.3L8.8 10.3V13.8L10.4 14.6V10.9L14.8 8.6L16.5 9.5" fill="#4E2100"/>
                <!-- Two white upward arrows on right face -->
                <path d="M19.8 22.1V17.7H18.4L20.6 15.1L22.8 17.7H21.4V22.1H19.8Z" fill="#FFFFFF"/>
                <path d="M23.6 20.5V16.1H22.2L24.4 13.5L26.6 16.1H25.2V20.5H23.6Z" fill="#FFFFFF"/>
            </g>
        `;
    }

    const ICONS = {
        // 1. Daftar Item Masuk: Kardus cokelat/oranye terbuka dengan lingkaran hijau bertanda + putih di sudut kiri bawah
        item_masuk: `
            <svg class="ipos5-flat-svg ipos5-flat-persediaan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                ${boxBase(1.5, -0.5)}
                <circle cx="9.2" cy="21.8" r="6.7" fill="#00A86B" stroke="#FFFFFF" stroke-width="1.35"/>
                <path d="M9.2 18.2V25.4M5.6 21.8H12.8" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round"/>
            </svg>`,

        // 2. Daftar Item Keluar: Kardus cokelat/oranye terbuka dengan lingkaran merah bertanda - putih di sudut kiri bawah
        item_keluar: `
            <svg class="ipos5-flat-svg ipos5-flat-persediaan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                ${boxBase(1.5, -0.5)}
                <circle cx="9.2" cy="21.8" r="6.7" fill="#E53935" stroke="#FFFFFF" stroke-width="1.35"/>
                <path d="M5.7 21.8H12.7" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round"/>
            </svg>`,

        // 3. Saldo Awal Item: Kardus cokelat/oranye terbuka dengan lingkaran biru bertuliskan 1 putih di sudut kiri bawah
        saldo_awal_item: `
            <svg class="ipos5-flat-svg ipos5-flat-persediaan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                ${boxBase(1.5, -0.5)}
                <circle cx="9.2" cy="21.8" r="6.7" fill="#1E88E5" stroke="#FFFFFF" stroke-width="1.35"/>
                <path d="M7.4 19.3L9.4 17.8H10.6V25.5H8.8V19.7L7.4 20.6V19.3Z" fill="#FFFFFF"/>
            </svg>`,

        // 4. Stok Opname: Kardus cokelat/oranye terbuka dengan ikon tanda timbangan/keseimbangan hijau + dan merah - di depan
        stok_opname: `
            <svg class="ipos5-flat-svg ipos5-flat-persediaan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                ${boxBase(1.5, -0.5)}
                <!-- Hijau + dengan halo putih -->
                <path d="M8.6 12.2H11.8V15.4H15V18.6H11.8V21.8H8.6V18.6H5.4V15.4H8.6V12.2Z" fill="#00B06B" stroke="#FFFFFF" stroke-width="1.15" stroke-linejoin="round"/>
                <!-- Merah - di bawahnya dengan halo putih -->
                <rect x="4.8" y="23.2" width="10.8" height="3.2" rx="0.5" fill="#E53935" stroke="#FFFFFF" stroke-width="1.15"/>
            </svg>`,

        // 5. Serial Manajemen: Kardus cokelat/oranye polos dengan detail panah putih ke atas
        serial_manajemen: `
            <svg class="ipos5-flat-svg ipos5-flat-persediaan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                ${boxBase(-0.5, 0.5)}
            </svg>`,

        // 6. Proses Perbaikan Saldo: Ikon roda gigi / gear abu-abu mekanik
        perbaikan_saldo: `
            <svg class="ipos5-flat-svg ipos5-flat-persediaan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Outer gear body + 10 mechanical teeth -->
                <path d="M14.4 3.2H17.6L18.2 6.1C19.2 6.3 20.1 6.7 21 7.2L23.4 5.5L25.7 7.8L24 10.2C24.5 11.1 24.9 12 25.1 13L28 13.6V16.8L25.1 17.4C24.9 18.4 24.5 19.3 24 20.2L25.7 22.6L23.4 24.9L21 23.2C20.1 23.7 19.2 24.1 18.2 24.3L17.6 27.2H14.4L13.8 24.3C12.8 24.1 11.9 23.7 11 23.2L8.6 24.9L6.3 22.6L8 20.2C7.5 19.3 7.1 18.4 6.9 17.4L4 16.8V13.6L6.9 13C7.1 12 7.5 11.1 8 10.2L6.3 7.8L8.6 5.5L11 7.2C11.9 6.7 12.8 6.3 13.8 6.1L14.4 3.2Z" fill="#7D8690"/>
                <!-- Subtle inner recessed mechanical ring -->
                <circle cx="16" cy="15.2" r="5.7" fill="#5D6670"/>
                <!-- Center bore hole matching dark green ribbon background -->
                <circle cx="16" cy="15.2" r="2.8" fill="#1B5E20"/>
            </svg>`,

        // 7. Transfer Item: Kardus cokelat/oranye dengan sepasang panah vertikal merah & hijau (atas-bawah) di depan
        item_transfer: `
            <svg class="ipos5-flat-svg ipos5-flat-persediaan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                ${boxBase(1.5, -0.5)}
                <!-- Panah merah ke bawah di sebelah kiri -->
                <path d="M7.6 11.8H11.6V18.8H14.2L9.6 24.6L5 18.8H7.6V11.8Z" fill="#E53935" stroke="#FFFFFF" stroke-width="1.1" stroke-linejoin="round"/>
                <!-- Panah hijau ke atas di sebelah kanan -->
                <path d="M13.6 19.8H17.6V12.8H20.2L15.6 7L11 12.8H13.6V19.8Z" fill="#00B074" stroke="#FFFFFF" stroke-width="1.1" stroke-linejoin="round"/>
            </svg>`,

        // 8. Transfer Item Beda Lokasi: Kardus cokelat/oranye dengan ikon disket simpan biru
        transfer_beda_lokasi: `
            <svg class="ipos5-flat-svg ipos5-flat-persediaan" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                ${boxBase(1.5, -0.5)}
                <!-- Disket simpan biru di kiri bawah depan -->
                <path d="M4.2 14.5H15.2L17.4 16.7V27.6H4.2V14.5Z" fill="#1565C0" stroke="#FFFFFF" stroke-width="1.1" stroke-linejoin="round"/>
                <!-- Shutter atas putih dengan celah biru -->
                <rect x="6.5" y="14.9" width="7.2" height="4.7" rx="0.4" fill="#FFFFFF"/>
                <rect x="11.2" y="15.5" width="1.5" height="3.2" fill="#1565C0"/>
                <!-- Label bawah putih -->
                <rect x="6.2" y="21.2" width="9.2" height="5.6" rx="0.4" fill="#FFFFFF"/>
                <rect x="7.5" y="22.8" width="6.6" height="1" rx="0.3" fill="#64B5F6"/>
                <rect x="7.5" y="24.6" width="5" height="1" rx="0.3" fill="#90CAF9"/>
            </svg>`,

        // 9. Export/Import (3 Menu): Ikon disket merah / file data merah kecil (16x16)
        export_import: `
            <svg class="ipos5-flat-svg ipos5-flat-persediaan-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M2 1.8H12.2L14 3.6V14.2H2V1.8Z" fill="#D32F2F"/>
                <rect x="4.2" y="2" width="6.2" height="4.8" rx="0.3" fill="#FFFFFF"/>
                <rect x="8.3" y="2.6" width="1.3" height="3.4" fill="#D32F2F"/>
                <rect x="4" y="9.4" width="8" height="4.6" rx="0.3" fill="#B71C1C"/>
            </svg>`
    };

    function getIconSvg(key) {
        return ICONS[key] || '';
    }

    global.PersediaanIcons = {
        ICONS,
        getIconSvg
    };
})(window);
