/**
 * MasterDataIcons - Koleksi ikon SVG flat/solid berwarna-warni bergaya desktop IPOS 5
 * untuk Ribbon Master Data (32x32 tombol besar & 16x16 grid kecil).
 */
(function (global) {
    'use strict';

    const ICONS = {
        // Grup 1
        menu_utama: `
            <svg class="ipos5-flat-svg" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="2" y="2" width="28" height="28" rx="6" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>
                <path d="M8.5 15.5V24.5H23.5V15.5L16 9.5L8.5 15.5Z" fill="#FFFFFF"/>
                <path d="M6 15.2L16 7L26 15.2L24.2 17.2L16 10.4L7.8 17.2L6 15.2Z" fill="#1E88E5"/>
                <path d="M16 7L26 15.2L24.2 17.2L16 10.4V7Z" fill="#F57C00"/>
                <rect x="13.5" y="18" width="5" height="6.5" rx="0.8" fill="#E65100"/>
                <rect x="14.6" y="13.2" width="2.8" height="2.4" rx="0.5" fill="#1E88E5"/>
            </svg>`,

        // Grup 2 - Besar (Daftar Item: Kardus cokelat/oranye terbuka dengan dua panah putih ke atas)
        daftar_item: `
            <svg class="ipos5-flat-svg" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <polygon points="16,4 27,9.5 16,15 5,9.5" fill="#FFB74D"/>
                <polygon points="16,6.2 23.5,9.8 16,13.4 8.5,9.8" fill="#BF360C"/>
                <polygon points="5,9.5 16,15 16,28 5,22.5" fill="#E65100"/>
                <polygon points="27,9.5 16,15 16,28 27,22.5" fill="#F57C00"/>
                <polygon points="5,9.5 10.5,6.7 16,9.5 10.5,12.3" fill="#FFA726"/>
                <polygon points="27,9.5 21.5,6.7 16,9.5 21.5,12.3" fill="#FB8C00"/>
                <path d="M19.5 22.8V18.2H18L20.3 15.5L22.6 18.2H21.1V22.8H19.5Z" fill="#FFFFFF"/>
                <path d="M23.5 21.2V16.6H22L24.3 13.9L26.6 16.6H25.1V21.2H23.5Z" fill="#FFFFFF"/>
            </svg>`,

        // Grup 2 - Kecil (16x16)
        item_baru: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="#43A047"/>
                <circle cx="8" cy="8" r="6.2" stroke="#81C784" stroke-width="0.8"/>
                <path d="M7.1 4.2H8.9V7.1H11.8V8.9H8.9V11.8H7.1V8.9H4.2V7.1H7.1V4.2Z" fill="#FFFFFF"/>
            </svg>`,

        kartu_stok: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="2.2" y="1.5" width="11.6" height="13" rx="1.5" fill="#1E88E5"/>
                <rect x="2.2" y="1.5" width="11.6" height="2.8" rx="1" fill="#0D47A1"/>
                <rect x="4" y="6" width="8" height="1.3" rx="0.5" fill="#FFFFFF"/>
                <rect x="4" y="8.6" width="8" height="1.3" rx="0.5" fill="#FFFFFF"/>
                <rect x="4" y="11.2" width="5.5" height="1.3" rx="0.5" fill="#E3F2FD"/>
            </svg>`,

        barcode: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="1" y="2" width="14" height="12" rx="1.2" fill="#FFFFFF"/>
                <rect x="2.2" y="3.5" width="1.2" height="9" fill="#111827"/>
                <rect x="4.1" y="3.5" width="0.8" height="9" fill="#111827"/>
                <rect x="5.6" y="3.5" width="1.5" height="9" fill="#111827"/>
                <rect x="7.8" y="3.5" width="0.8" height="9" fill="#111827"/>
                <rect x="9.3" y="3.5" width="1.4" height="9" fill="#111827"/>
                <rect x="11.4" y="3.5" width="0.8" height="9" fill="#111827"/>
                <rect x="12.8" y="3.5" width="1" height="9" fill="#111827"/>
            </svg>`,

        datasheet: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="1.5" y="2" width="13" height="12" rx="1.2" fill="#E3F2FD" stroke="#1565C0" stroke-width="0.9"/>
                <rect x="1.5" y="2" width="13" height="3.2" rx="1" fill="#0D47A1"/>
                <rect x="2.5" y="6.2" width="3.2" height="2" fill="#42A5F5"/>
                <rect x="6.4" y="6.2" width="3.2" height="2" fill="#42A5F5"/>
                <rect x="10.3" y="6.2" width="3.2" height="2" fill="#42A5F5"/>
                <rect x="2.5" y="8.8" width="3.2" height="2" fill="#64B5F6"/>
                <rect x="6.4" y="8.8" width="3.2" height="2" fill="#64B5F6"/>
                <rect x="10.3" y="8.8" width="3.2" height="2" fill="#64B5F6"/>
                <rect x="2.5" y="11.4" width="3.2" height="1.8" fill="#1E88E5"/>
                <rect x="6.4" y="11.4" width="3.2" height="1.8" fill="#1E88E5"/>
                <rect x="10.3" y="11.4" width="3.2" height="1.8" fill="#1E88E5"/>
            </svg>`,

        disk_periode: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="#E53935"/>
                <circle cx="5.6" cy="5.7" r="1.3" fill="#FFFFFF"/>
                <circle cx="10.4" cy="10.3" r="1.3" fill="#FFFFFF"/>
                <path d="M10.8 4.6L5.2 11.4" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/>
            </svg>`,

        periode_promosi: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="1.5" y="2.5" width="13" height="12" rx="1.5" fill="#FFFFFF"/>
                <path d="M1.5 4C1.5 3.17 2.17 2.5 3 2.5H13C13.83 2.5 14.5 3.17 14.5 4V5.8H1.5V4Z" fill="#546E7A"/>
                <rect x="3.8" y="1.2" width="1.6" height="2.4" rx="0.6" fill="#2E7D32"/>
                <rect x="10.6" y="1.2" width="1.6" height="2.4" rx="0.6" fill="#2E7D32"/>
                <rect x="3.2" y="7.2" width="2" height="1.8" rx="0.3" fill="#43A047"/>
                <rect x="6.9" y="7.2" width="2" height="1.8" rx="0.3" fill="#43A047"/>
                <rect x="10.6" y="7.2" width="2" height="1.8" rx="0.3" fill="#78909C"/>
                <rect x="3.2" y="10.4" width="2" height="1.8" rx="0.3" fill="#78909C"/>
                <rect x="6.9" y="10.4" width="2" height="1.8" rx="0.3" fill="#E53935"/>
                <rect x="10.6" y="10.4" width="2" height="1.8" rx="0.3" fill="#43A047"/>
            </svg>`,

        // Grup 3 - Besar (32x32)
        daftar_supplier: `
            <svg class="ipos5-flat-svg" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M5 29C5 23.5 9.5 20.5 16 20.5C22.5 20.5 27 23.5 27 29H5Z" fill="#78909C"/>
                <polygon points="12.5,20.5 16,28.5 19.5,20.5" fill="#FFFFFF"/>
                <polygon points="15,21.5 17,21.5 16.7,27.5 16,28.5 15.3,27.5" fill="#E53935"/>
                <path d="M12.5 20.5L11 23L13.5 24L15 21.2Z" fill="#546E7A"/>
                <path d="M19.5 20.5L21 23L18.5 24L17 21.2Z" fill="#546E7A"/>
                <rect x="13.8" y="17.2" width="4.4" height="3.8" rx="1.5" fill="#F5B041"/>
                <circle cx="16" cy="12" r="5.5" fill="#FFCA7A"/>
                <path d="M10.4 11.2C10.4 7.4 13 5.5 16 5.5C19 5.5 21.6 7.4 21.6 11.2C20.5 8.8 18.6 8.2 16 8.2C13.4 8.2 11.5 8.8 10.4 11.2Z" fill="#607D8B"/>
            </svg>`,

        daftar_pelanggan: `
            <svg class="ipos5-flat-svg" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M6 29C6 23.6 10 20.5 16 20.5C22 20.5 26 23.6 26 29H6Z" fill="#1E88E5"/>
                <polygon points="13.2,20.5 16,26.8 18.8,20.5" fill="#FFFFFF"/>
                <path d="M9.5 15.5C9.5 9 11.8 5.2 16 5.2C20.2 5.2 22.5 9 22.5 15.5L23.2 21.2C21.5 21.8 19.8 21.5 19.5 19.5V14.5H12.5V19.5C12.2 21.5 10.5 21.8 8.8 21.2L9.5 15.5Z" fill="#455A64"/>
                <ellipse cx="16" cy="13" rx="4.4" ry="5.2" fill="#FFCC80"/>
                <path d="M11.6 11.8C12.6 8.6 15.4 7.8 18 8.2C19.5 8.4 20.3 9.5 20.5 11.8C19 10 17.5 9.5 16 9.5C14.2 9.5 12.8 10.2 11.6 11.8Z" fill="#37474F"/>
                <circle cx="11.3" cy="15.2" r="0.9" fill="#90CAF9"/>
                <circle cx="20.7" cy="15.2" r="0.9" fill="#90CAF9"/>
            </svg>`,

        daftar_sales: `
            <svg class="ipos5-flat-svg" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M5.5 29C5.5 23.8 9.8 20.5 16 20.5C22.2 20.5 26.5 23.8 26.5 29H5.5Z" fill="#FFFFFF"/>
                <path d="M9.5 21.5H12V29H9.5V21.5ZM20 21.5H22.5V29H20V21.5Z" fill="#1565C0"/>
                <rect x="9.5" y="24.5" width="13" height="4.5" fill="#1565C0"/>
                <rect x="13.8" y="17.5" width="4.4" height="3.5" rx="1.4" fill="#F5B041"/>
                <circle cx="16" cy="12.8" r="5" fill="#FFCA7A"/>
                <path d="M10.8 10.5C10.8 7 13.1 5 16 5C18.9 5 21.2 7 21.2 10.5H10.8Z" fill="#E53935"/>
                <path d="M10.2 10.2H22.8C23.3 10.2 23.6 11 22.8 11.4H10.2V10.2Z" fill="#C62828"/>
            </svg>`,

        // Grup 3 - Kecil (16x16)
        grup_pelanggan: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="10.8" cy="5.2" r="2.3" fill="#E65100"/>
                <path d="M7.6 13.5C7.6 10.7 9.1 9.2 11.3 9.2C13.5 9.2 14.8 10.7 14.8 13.5H7.6Z" fill="#E65100"/>
                <circle cx="5.8" cy="5.8" r="2.6" fill="#FB8C00"/>
                <path d="M1.4 14C1.4 10.8 3.2 9.2 5.8 9.2C8.4 9.2 10.2 10.8 10.2 14H1.4Z" fill="#FB8C00"/>
            </svg>`,

        point_pelanggan: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="8" cy="8" r="6.8" fill="#F57C00"/>
                <circle cx="8" cy="8" r="5.1" fill="#FFA726"/>
                <circle cx="8" cy="8" r="2.1" fill="#FFFFFF"/>
            </svg>`,

        wilayah: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="8" cy="8" r="6.8" fill="#29B6F6"/>
                <path d="M5.2 2.5C6.8 2.8 7.5 4.2 6.8 5.5C6.1 6.8 4.4 6.6 4.2 8.2C4 9.8 5.6 10.5 6.4 11.8C6.9 12.7 6.3 14.1 5.4 14.4C3.1 13.3 1.4 10.9 1.4 8C1.4 5.5 3 3.4 5.2 2.5Z" fill="#43A047"/>
                <path d="M10.4 3.2C12.2 4.1 13.8 5.9 14.4 8C14.1 9.5 13 10.6 11.5 10.6C10.2 10.6 9.5 9.4 9.8 8.2C10.1 7 11.2 6.2 10.5 5.1C9.8 4.1 9.6 3.5 10.4 3.2Z" fill="#66BB6A"/>
                <circle cx="8" cy="8" r="6.8" stroke="#0288D1" stroke-width="0.7"/>
            </svg>`,

        // Grup 4 - Kecil 3 Kolom (16x16)
        satuan: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <polygon points="8,1.8 14,4.8 8,7.8 2,4.8" fill="#F48FB1"/>
                <polygon points="2,4.8 8,7.8 8,14.2 2,11.2" fill="#EC407A"/>
                <polygon points="14,4.8 8,7.8 8,14.2 14,11.2" fill="#F06292"/>
                <path d="M5 3.3L11 6.3M11 3.3L5 6.3" stroke="#FFFFFF" stroke-width="0.9" stroke-linecap="round"/>
                <path d="M3.6 7.8L6.4 9.2" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round"/>
            </svg>`,

        jenis: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M4.2 6.8C4.2 4.8 5.9 3.2 8 3.2C10.1 3.2 11.8 4.8 11.8 6.8" fill="#4DB6AC"/>
                <path d="M2.2 7H13.8L12.6 13.5H3.4L2.2 7Z" fill="#26A69A"/>
                <rect x="1.5" y="6" width="13" height="1.8" rx="0.7" fill="#00897B"/>
                <path d="M5.4 8.8V11.8M8 8.8V11.8M10.6 8.8V11.8" stroke="#B2DFDB" stroke-width="1" stroke-linecap="round"/>
            </svg>`,

        bank: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <polygon points="8,1.6 14.5,5.2 1.5,5.2" fill="#7E57C2"/>
                <rect x="2.2" y="5.4" width="11.6" height="1.3" fill="#9575CD"/>
                <rect x="3.1" y="6.8" width="1.7" height="5.5" fill="#7E57C2"/>
                <rect x="6" y="6.8" width="1.7" height="5.5" fill="#7E57C2"/>
                <rect x="8.8" y="6.8" width="1.7" height="5.5" fill="#7E57C2"/>
                <rect x="11.4" y="6.8" width="1.7" height="5.5" fill="#7E57C2"/>
                <rect x="1.5" y="12.5" width="13" height="1.9" rx="0.5" fill="#5E35B1"/>
            </svg>`,

        dept_gudang: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <polygon points="8,2 14.5,6.2 1.5,6.2" fill="#FDD835"/>
                <rect x="2.2" y="6.2" width="11.6" height="8" fill="#FBC02D"/>
                <rect x="3.6" y="7.6" width="2" height="1.8" fill="#1B5E20"/>
                <rect x="6.9" y="7.6" width="2" height="1.8" fill="#1B5E20"/>
                <rect x="10.2" y="7.6" width="2" height="1.8" fill="#1B5E20"/>
                <rect x="3.6" y="10.6" width="2" height="1.8" fill="#1B5E20"/>
                <rect x="6.8" y="10.4" width="2.4" height="3.8" fill="#5D4037"/>
                <rect x="10.2" y="10.6" width="2" height="1.8" fill="#1B5E20"/>
            </svg>`,

        merek: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M8.5 4.2C8.5 2.7 9.6 1.6 11 1.5C11.1 2.9 10 4.1 8.5 4.2Z" fill="#64B5F6"/>
                <path d="M12.6 10.6C12.2 11.6 11.5 13.4 10.3 13.5C9.5 13.5 9.1 13 8.1 13C7.1 13 6.6 13.5 5.9 13.5C4.6 13.5 3.3 11.3 3.3 8.9C3.3 6.4 4.8 5.1 6.3 5.1C7.2 5.1 7.8 5.6 8.3 5.6C8.8 5.6 9.6 5 10.6 5.1C11.5 5.2 12.4 5.6 12.9 6.5C11.2 7.4 11.5 9.8 12.6 10.6Z" fill="#29B6F6"/>
            </svg>`,

        ongkir: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="3.8" cy="12.2" r="2" fill="#37474F" stroke="#CFD8DC" stroke-width="0.6"/>
                <circle cx="12.2" cy="12.2" r="2" fill="#37474F" stroke="#CFD8DC" stroke-width="0.6"/>
                <rect x="2" y="6.8" width="4.2" height="3.2" rx="0.5" fill="#FB8C00"/>
                <path d="M5.5 10.8H11.5L13.2 8.2H9.6L8.2 10.8H5.5Z" fill="#1E88E5"/>
                <circle cx="8.6" cy="4.2" r="1.7" fill="#FB8C00"/>
                <path d="M7 6.2H9.8L11 8.4H7.6L7 6.2Z" fill="#1565C0"/>
            </svg>`,

        emoney: `
            <svg class="ipos5-flat-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="8" cy="8" r="6.8" fill="#E8F5E9"/>
                <path d="M10.4 9.5C10 10.2 9.2 10.6 8.3 10.6C6.9 10.6 5.9 9.5 5.9 8C5.9 6.5 6.9 5.4 8.3 5.4C9.5 5.4 10.4 6.2 10.4 7.5V9.1C10.4 9.8 10.9 10.3 11.6 10.3C12.5 10.3 13.2 9.4 13.2 8C13.2 5 10.9 2.9 8 2.9C5 2.9 2.8 5.1 2.8 8.1C2.8 11.1 5 13.2 8.1 13.2C9.5 13.2 10.8 12.7 11.7 11.9" stroke="#111827" stroke-width="1.5" stroke-linecap="round" fill="none"/>
                <circle cx="8.2" cy="8" r="1.4" fill="none" stroke="#1B5E20" stroke-width="1.2"/>
            </svg>`,

        // Grup 5 - Stok & Harga (32x32, dipertahankan sesuai instruksi)
        cetak_opname: `
            <svg class="ipos5-flat-svg" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="8.5" y="4" width="15" height="7" rx="1" fill="#FFFFFF" stroke="#CFD8DC" stroke-width="1"/>
                <rect x="4" y="10" width="24" height="12" rx="2.2" fill="#0288D1"/>
                <rect x="4" y="10" width="24" height="3.5" rx="1.5" fill="#0277BD"/>
                <circle cx="24" cy="14" r="1.2" fill="#81C784"/>
                <rect x="8" y="16.5" width="16" height="11.5" rx="1" fill="#FFFFFF"/>
                <rect x="10.5" y="19" width="7" height="1.6" rx="0.6" fill="#546E7A"/>
                <rect x="10.5" y="22" width="11" height="1.6" rx="0.6" fill="#78909C"/>
                <rect x="10.5" y="24.8" width="6" height="1.6" rx="0.6" fill="#78909C"/>
                <path d="M19.2 19.6L20.5 21L23 18.2" stroke="#2E7D32" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        daftar_harga: `
            <svg class="ipos5-flat-svg" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M17.2 4.5H26.5C27.3 4.5 28 5.2 28 6V15.3L15.6 27.7C14.8 28.5 13.5 28.5 12.7 27.7L4.3 19.3C3.5 18.5 3.5 17.2 4.3 16.4L16.7 4C16.9 3.8 17.1 4.5 17.2 4.5Z" fill="#FFB300"/>
                <path d="M17.2 4.5H26.5C27.3 4.5 28 5.2 28 6V15.3L15.6 27.7C14.8 28.5 13.5 28.5 12.7 27.7L9.5 24.5L23.5 10.5V4.5H17.2Z" fill="#FB8C00"/>
                <circle cx="23" cy="9.5" r="2.2" fill="#FFFFFF"/>
                <path d="M11.5 16.5L15.5 12.5M14.2 19.2L19.5 13.9" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
            </svg>`
    };

    function getIconSvg(key) {
        return ICONS[key] || '';
    }

    global.MasterDataIcons = {
        ICONS,
        getIconSvg
    };
})(window);
