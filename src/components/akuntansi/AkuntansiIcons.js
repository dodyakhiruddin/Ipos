/**
 * AkuntansiIcons - Koleksi ikon SVG flat/solid berwarna-warni bergaya desktop IPOS 5
 * untuk Ribbon Akuntansi (36x36 tombol besar & 16x16 tombol kecil Pengaturan).
 */
(function (global) {
    'use strict';

    const ICONS = {
        // 1. Daftar Perkiraan: Buku catatan/agenda spiral putih dengan garis teks dan pembatas warna-warni di kanan
        daftar_perkiraan: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Pembatas indeks warna-warni di kanan -->
                <rect x="22.8" y="5.4" width="3.7" height="4.8" rx="0.8" fill="#43A047"/>
                <rect x="22.8" y="10.8" width="3.7" height="4.8" rx="0.8" fill="#E53935"/>
                <rect x="22.8" y="16.2" width="3.7" height="4.8" rx="0.8" fill="#1E88E5"/>
                <rect x="22.8" y="21.6" width="3.7" height="4.8" rx="0.8" fill="#8E24AA"/>
                <!-- Badan buku agenda putih -->
                <rect x="7.5" y="4" width="16.3" height="24" rx="1.2" fill="#FFFFFF" stroke="#B0BEC5" stroke-width="0.9"/>
                <!-- Bayangan tipis di sisi kiri halaman -->
                <rect x="8" y="4.5" width="2.2" height="23" fill="#ECEFF1"/>
                <!-- Garis teks abu-abu di dalam buku -->
                <rect x="11.4" y="7.4" width="10.2" height="1.3" rx="0.4" fill="#90A4AE"/>
                <rect x="11.4" y="10.8" width="10.2" height="1.3" rx="0.4" fill="#B0BEC5"/>
                <rect x="11.4" y="14.2" width="10.2" height="1.3" rx="0.4" fill="#90A4AE"/>
                <rect x="11.4" y="17.6" width="10.2" height="1.3" rx="0.4" fill="#B0BEC5"/>
                <rect x="11.4" y="21" width="10.2" height="1.3" rx="0.4" fill="#90A4AE"/>
                <rect x="11.4" y="24.4" width="7.6" height="1.3" rx="0.4" fill="#B0BEC5"/>
                <!-- Ring spiral di sisi kiri -->
                <rect x="4.8" y="6.2" width="4.4" height="1.5" rx="0.75" fill="#546E7A"/>
                <rect x="4.8" y="9.4" width="4.4" height="1.5" rx="0.75" fill="#546E7A"/>
                <rect x="4.8" y="12.6" width="4.4" height="1.5" rx="0.75" fill="#546E7A"/>
                <rect x="4.8" y="15.8" width="4.4" height="1.5" rx="0.75" fill="#546E7A"/>
                <rect x="4.8" y="19" width="4.4" height="1.5" rx="0.75" fill="#546E7A"/>
                <rect x="4.8" y="22.2" width="4.4" height="1.5" rx="0.75" fill="#546E7A"/>
                <rect x="4.8" y="25.4" width="4.4" height="1.5" rx="0.75" fill="#546E7A"/>
            </svg>`,

        // 2. Kas Masuk: Dompet ungu dengan panah hijau mengarah masuk ke kanan
        kas_masuk: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Lipatan atas dompet -->
                <path d="M8.5 6.8C8.5 5.6 9.5 4.8 10.7 4.8H25.2C26.4 4.8 27.2 5.6 27.2 6.8V9H8.5V6.8Z" fill="#7B1FA2"/>
                <!-- Badan utama dompet ungu -->
                <rect x="7.5" y="7.5" width="20.5" height="18" rx="2.4" fill="#8E24AA"/>
                <!-- Garis jahitan/lipatan halus atas -->
                <path d="M9.5 9.6H26" stroke="#BA68C8" stroke-width="0.9" stroke-opacity="0.65"/>
                <!-- Pengait kancing dompet di sisi kanan -->
                <rect x="19.5" y="13.5" width="9.8" height="5.8" rx="2.3" fill="#AB47BC" stroke="#6A1B9A" stroke-width="0.7"/>
                <circle cx="22.2" cy="16.4" r="1.45" fill="#F3E5F5"/>
                <!-- Panah hijau mengarah masuk ke kanan -->
                <path d="M3.2 18.8H9.8V15.4L16.5 21L9.8 26.6V23.2H3.2V18.8Z" fill="#00B86B" stroke="#FFFFFF" stroke-width="1.3" stroke-linejoin="round"/>
            </svg>`,

        // 3. Kas Keluar: Dompet ungu dengan panah merah/oranye mengarah keluar ke kiri
        kas_keluar: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Lipatan atas dompet -->
                <path d="M8.5 6.8C8.5 5.6 9.5 4.8 10.7 4.8H25.2C26.4 4.8 27.2 5.6 27.2 6.8V9H8.5V6.8Z" fill="#7B1FA2"/>
                <!-- Badan utama dompet ungu -->
                <rect x="7.5" y="7.5" width="20.5" height="18" rx="2.4" fill="#8E24AA"/>
                <path d="M9.5 9.6H26" stroke="#BA68C8" stroke-width="0.9" stroke-opacity="0.65"/>
                <!-- Pengait kancing dompet di sisi kanan -->
                <rect x="19.5" y="13.5" width="9.8" height="5.8" rx="2.3" fill="#AB47BC" stroke="#6A1B9A" stroke-width="0.7"/>
                <circle cx="22.2" cy="16.4" r="1.45" fill="#F3E5F5"/>
                <!-- Panah merah/oranye mengarah keluar ke kiri -->
                <path d="M16.5 18.8H9.9V15.4L3.2 21L9.9 26.6V23.2H16.5V18.8Z" fill="#F44336" stroke="#FFFFFF" stroke-width="1.3" stroke-linejoin="round"/>
            </svg>`,

        // 4. Kas Transfer: Dompet ungu dengan sepasang panah bolak-balik (merah ke kiri di atas, hijau ke kanan di bawah)
        kas_transfer: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Lipatan atas dompet -->
                <path d="M9 6.8C9 5.6 10 4.8 11.2 4.8H25.5C26.7 4.8 27.5 5.6 27.5 6.8V9H9V6.8Z" fill="#7B1FA2"/>
                <!-- Badan utama dompet ungu -->
                <rect x="8" y="7.5" width="20" height="18" rx="2.4" fill="#8E24AA"/>
                <path d="M10 9.6H26.2" stroke="#BA68C8" stroke-width="0.9" stroke-opacity="0.65"/>
                <!-- Pengait kancing dompet di sisi kanan -->
                <rect x="19.8" y="13.5" width="9.5" height="5.8" rx="2.3" fill="#AB47BC" stroke="#6A1B9A" stroke-width="0.7"/>
                <circle cx="22.4" cy="16.4" r="1.4" fill="#F3E5F5"/>
                <!-- Panah merah ke kiri di atas -->
                <path d="M16 8.3H9.5V5.2L3.2 10.3L9.5 15.4V12.3H16V8.3Z" fill="#F44336" stroke="#FFFFFF" stroke-width="1.2" stroke-linejoin="round"/>
                <!-- Panah hijau ke kanan di bawah -->
                <path d="M3.2 19.6H9.7V16.5L16 21.6L9.7 26.7V23.6H3.2V19.6Z" fill="#00B86B" stroke="#FFFFFF" stroke-width="1.2" stroke-linejoin="round"/>
            </svg>`,

        // 5. Deposit Pelanggan: Kertas daftar putih di belakang karakter wanita berkemeja biru
        deposit_pelanggan: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kertas daftar putih di kiri belakang -->
                <rect x="4" y="3.5" width="16.5" height="22.5" rx="1" fill="#FFFFFF" stroke="#90A4AE" stroke-width="0.9"/>
                <rect x="6.4" y="6.8" width="2.1" height="2.1" rx="0.3" fill="#FB8C00"/>
                <rect x="9.7" y="7.2" width="8.2" height="1.3" rx="0.4" fill="#607D8B"/>
                <rect x="6.4" y="10.8" width="2.1" height="2.1" rx="0.3" fill="#FB8C00"/>
                <rect x="9.7" y="11.2" width="8.2" height="1.3" rx="0.4" fill="#607D8B"/>
                <rect x="6.4" y="14.8" width="2.1" height="2.1" rx="0.3" fill="#FB8C00"/>
                <rect x="9.7" y="15.2" width="6.5" height="1.3" rx="0.4" fill="#607D8B"/>
                <rect x="6.4" y="18.8" width="2.1" height="2.1" rx="0.3" fill="#FB8C00"/>
                <rect x="9.7" y="19.2" width="5.5" height="1.3" rx="0.4" fill="#607D8B"/>
                <!-- Karakter wanita berkemeja biru di kanan depan -->
                <path d="M11 28.8C11 23.8 14.8 20.8 20.1 20.8C25.4 20.8 29.2 23.8 29.2 28.8H11Z" fill="#1E88E5"/>
                <polygon points="17.5,20.8 20.1,26.6 22.7,20.8" fill="#FFFFFF"/>
                <!-- Rambut & wajah -->
                <path d="M14 16.5C14 10.3 16.2 6.8 20.1 6.8C24 6.8 26.2 10.3 26.2 16.5L26.8 21.6C25.2 22.2 23.6 21.9 23.3 20V15.4H16.9V20C16.6 21.9 15 22.2 13.4 21.6L14 16.5Z" fill="#546E7A"/>
                <ellipse cx="20.1" cy="14" rx="4.1" ry="4.8" fill="#FFCA7A"/>
                <path d="M16 12.9C16.9 9.9 19.5 9.1 21.9 9.5C23.3 9.7 24.1 10.8 24.3 12.9C22.9 11.2 21.5 10.7 20.1 10.7C18.4 10.7 17.1 11.4 16 12.9Z" fill="#37474F"/>
                <circle cx="15.7" cy="16.1" r="0.85" fill="#90CAF9"/>
                <circle cx="24.5" cy="16.1" r="0.85" fill="#90CAF9"/>
            </svg>`,

        // 6. Deposit Ke Supplier: Kertas daftar putih di belakang karakter pria berjas abu-abu/dasi merah
        deposit_supplier: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kertas daftar putih di kiri belakang -->
                <rect x="4" y="3.5" width="16.5" height="22.5" rx="1" fill="#FFFFFF" stroke="#90A4AE" stroke-width="0.9"/>
                <rect x="6.4" y="6.8" width="2.1" height="2.1" rx="0.3" fill="#FB8C00"/>
                <rect x="9.7" y="7.2" width="8.2" height="1.3" rx="0.4" fill="#607D8B"/>
                <rect x="6.4" y="10.8" width="2.1" height="2.1" rx="0.3" fill="#FB8C00"/>
                <rect x="9.7" y="11.2" width="8.2" height="1.3" rx="0.4" fill="#607D8B"/>
                <rect x="6.4" y="14.8" width="2.1" height="2.1" rx="0.3" fill="#FB8C00"/>
                <rect x="9.7" y="15.2" width="6.5" height="1.3" rx="0.4" fill="#607D8B"/>
                <rect x="6.4" y="18.8" width="2.1" height="2.1" rx="0.3" fill="#FB8C00"/>
                <rect x="9.7" y="19.2" width="5.5" height="1.3" rx="0.4" fill="#607D8B"/>
                <!-- Karakter pria berjas abu-abu & dasi merah di kanan depan -->
                <path d="M10.8 28.8C10.8 23.6 14.8 20.6 20.2 20.6C25.6 20.6 29.6 23.6 29.6 28.8H10.8Z" fill="#78909C"/>
                <polygon points="17.2,20.6 20.2,28 23.2,20.6" fill="#FFFFFF"/>
                <polygon points="19.3,21.5 21.1,21.5 20.8,27 20.2,28 19.6,27" fill="#E53935"/>
                <path d="M17.2 20.6L15.8 23L18.1 24L19.3 21.3Z" fill="#546E7A"/>
                <path d="M23.2 20.6L24.6 23L22.3 24L21.1 21.3Z" fill="#546E7A"/>
                <rect x="18.3" y="17.5" width="3.8" height="3.5" rx="1.3" fill="#F5B041"/>
                <circle cx="20.2" cy="13" r="4.8" fill="#FFCA7A"/>
                <path d="M15.3 12.2C15.3 8.8 17.6 7 20.2 7C22.8 7 25.1 8.8 25.1 12.2C24.1 10.1 22.4 9.5 20.2 9.5C18 9.5 16.3 10.1 15.3 12.2Z" fill="#607D8B"/>
            </svg>`,

        // 7. Deposit Saldo: Kertas daftar putih dengan tanda $ hijau dan pensil oranye miring
        deposit_saldo: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Kertas daftar putih dengan sudut terlipat -->
                <path d="M5.5 3.5H19.5L23.2 7.2V27.5H5.5V3.5Z" fill="#FFFFFF" stroke="#90A4AE" stroke-width="0.9" stroke-linejoin="round"/>
                <polygon points="19.5,3.5 19.5,7.2 23.2,7.2" fill="#CFD8DC"/>
                <!-- Baris checklist -->
                <rect x="7.8" y="7.2" width="2" height="2" rx="0.3" fill="#FB8C00"/>
                <rect x="11" y="7.6" width="8.5" height="1.3" rx="0.4" fill="#607D8B"/>
                <rect x="7.8" y="10.8" width="2" height="2" rx="0.3" fill="#FB8C00"/>
                <rect x="11" y="11.2" width="8.5" height="1.3" rx="0.4" fill="#607D8B"/>
                <rect x="7.8" y="14.4" width="2" height="2" rx="0.3" fill="#FB8C00"/>
                <rect x="11" y="14.8" width="6.5" height="1.3" rx="0.4" fill="#607D8B"/>
                <!-- Tanda $ hijau di kiri bawah kertas -->
                <path d="M10.4 16.8V26.2M12.7 19C12.7 18 11.7 17.4 10.4 17.4C9 17.4 8.1 18.1 8.1 19.1C8.1 20.1 9 20.7 10.4 21C11.9 21.3 12.8 21.9 12.8 23C12.8 24.1 11.8 24.8 10.4 24.8C8.9 24.8 8 24.1 8 23.1" stroke="#00A86B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <!-- Pensil oranye miring di kanan bawah -->
                <polygon points="14.2,26.8 16.1,22.8 18.8,25.5" fill="#FFE0B2"/>
                <polygon points="14.2,26.8 15,25.1 15.9,26" fill="#37474F"/>
                <polygon points="16.1,22.8 23.5,15.4 26.2,18.1 18.8,25.5" fill="#FB8C00"/>
                <polygon points="17.4,24.1 24.8,16.7 26.2,18.1 18.8,25.5" fill="#E65100"/>
                <polygon points="23.5,15.4 24.8,14.1 27.5,16.8 26.2,18.1" fill="#CFD8DC"/>
                <polygon points="24.8,14.1 26,12.9 28.7,15.6 27.5,16.8" fill="#D84315"/>
            </svg>`,

        // 8. Daftar Jurnal: Buku spiral putih dengan lingkaran hijau bertanda $ putih di kanan bawah
        daftar_jurnal: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Pembatas indeks warna-warni di kanan -->
                <rect x="20.8" y="5.4" width="3.5" height="4.5" rx="0.8" fill="#43A047"/>
                <rect x="20.8" y="10.5" width="3.5" height="4.5" rx="0.8" fill="#E53935"/>
                <rect x="20.8" y="15.6" width="3.5" height="4.5" rx="0.8" fill="#1E88E5"/>
                <rect x="20.8" y="20.7" width="3.5" height="4.5" rx="0.8" fill="#8E24AA"/>
                <!-- Badan buku spiral putih -->
                <rect x="6.5" y="4" width="15.3" height="23" rx="1.2" fill="#FFFFFF" stroke="#B0BEC5" stroke-width="0.9"/>
                <rect x="7" y="4.5" width="2" height="22" fill="#ECEFF1"/>
                <rect x="10.2" y="7.2" width="9.4" height="1.3" rx="0.4" fill="#90A4AE"/>
                <rect x="10.2" y="10.5" width="9.4" height="1.3" rx="0.4" fill="#B0BEC5"/>
                <rect x="10.2" y="13.8" width="9.4" height="1.3" rx="0.4" fill="#90A4AE"/>
                <rect x="10.2" y="17.1" width="7.2" height="1.3" rx="0.4" fill="#B0BEC5"/>
                <rect x="10.2" y="20.4" width="6.2" height="1.3" rx="0.4" fill="#90A4AE"/>
                <!-- Ring spiral kiri -->
                <rect x="4" y="6.2" width="4.1" height="1.4" rx="0.7" fill="#546E7A"/>
                <rect x="4" y="9.3" width="4.1" height="1.4" rx="0.7" fill="#546E7A"/>
                <rect x="4" y="12.4" width="4.1" height="1.4" rx="0.7" fill="#546E7A"/>
                <rect x="4" y="15.5" width="4.1" height="1.4" rx="0.7" fill="#546E7A"/>
                <rect x="4" y="18.6" width="4.1" height="1.4" rx="0.7" fill="#546E7A"/>
                <rect x="4" y="21.7" width="4.1" height="1.4" rx="0.7" fill="#546E7A"/>
                <rect x="4" y="24.8" width="4.1" height="1.4" rx="0.7" fill="#546E7A"/>
                <!-- Lingkaran hijau bertanda $ putih di kanan bawah -->
                <circle cx="21.8" cy="21.8" r="7" fill="#00A86B" stroke="#FFFFFF" stroke-width="1.35"/>
                <path d="M21.8 17V26.6M23.8 19.2C23.8 18.2 22.9 17.7 21.8 17.7C20.6 17.7 19.8 18.3 19.8 19.2C19.8 20.1 20.6 20.6 21.8 20.9C23 21.2 23.9 21.7 23.9 22.7C23.9 23.7 23 24.3 21.8 24.3C20.5 24.3 19.7 23.7 19.7 22.8" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        // 9. Buku Besar: Buku tebal bersampul merah solid dengan tulisan $ putih di tengah
        buku_besar: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Sampul utama merah solid -->
                <rect x="7.5" y="3.8" width="17" height="24.4" rx="1.8" fill="#E53935"/>
                <!-- Punggung buku merah lebih gelap di sisi kiri -->
                <path d="M7.5 5.6C7.5 4.6 8.3 3.8 9.3 3.8H11V28.2H9.3C8.3 28.2 7.5 27.4 7.5 26.4V5.6Z" fill="#B71C1C"/>
                <!-- Blok halaman putih di bagian bawah buku -->
                <path d="M10.2 24.6H24.5V26.6H10.2C9.5 26.6 9.5 24.6 10.2 24.6Z" fill="#FFFFFF"/>
                <!-- Bibir sampul bawah merah -->
                <path d="M9.3 26.8H24.5V27.6C24.5 28 24.1 28.2 23.6 28.2H9.3C8.5 28.2 8 27.5 8.3 26.8H9.3Z" fill="#C62828"/>
                <!-- Simbol $ putih tebal di tengah sampul -->
                <path d="M17.2 8.8V20.6M19.8 11.4C19.8 10.2 18.6 9.5 17.2 9.5C15.6 9.5 14.6 10.3 14.6 11.5C14.6 12.7 15.6 13.4 17.2 13.8C18.8 14.2 19.9 14.9 19.9 16.2C19.9 17.5 18.8 18.3 17.2 18.3C15.5 18.3 14.5 17.5 14.5 16.3" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        // 10. Saldo Awal (Perkiraan / Hutang / Piutang): Ikon pensil putih di dalam lingkaran ungu kecil (16x16)
        saldo_awal_pencil: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="#8E24AA"/>
                <g transform="translate(8,8) rotate(-45)">
                    <rect x="-3.4" y="-1.45" width="5.8" height="2.9" rx="0.4" fill="#FFFFFF"/>
                    <polygon points="-3.4,-1.45 -5.8,0 -3.4,1.45" fill="#FFFFFF"/>
                    <rect x="2.9" y="-1.45" width="1.5" height="2.9" rx="0.4" fill="#E1BEE7"/>
                </g>
            </svg>`,

        // 11. Setting Perkiraan: Ikon roda gigi/gear hijau toska kecil (16x16)
        setting_perkiraan: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi-sm" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M6.8 1.5H9.2L9.6 3.3C10.2 3.5 10.7 3.7 11.2 4L12.7 3L14.3 4.6L13.3 6.1C13.6 6.6 13.8 7.1 14 7.7L15.8 8.1V10.5L14 10.9C13.8 11.5 13.6 12 13.3 12.5L14.3 14L12.7 15.6L11.2 14.6C10.7 14.9 10.2 15.1 9.6 15.3L9.2 17.1H6.8L6.4 15.3C5.8 15.1 5.3 14.9 4.8 14.6L3.3 15.6L1.7 14L2.7 12.5C2.4 12 2.2 11.5 2 10.9L0.2 10.5V8.1L2 7.7C2.2 7.1 2.4 6.6 2.7 6.1L1.7 4.6L3.3 3L4.8 4C5.3 3.7 5.8 3.5 6.4 3.3L6.8 1.5Z" transform="translate(0,-1.3)" fill="#00A896"/>
                <circle cx="8" cy="8" r="3.1" fill="#00796B"/>
                <circle cx="8" cy="8" r="1.65" fill="#1B5E20"/>
            </svg>`,

        // 12. Proses Tutup Tahun: Ikon roda gigi/gear abu-abu mekanik besar (36x36)
        tutup_tahun: `
            <svg class="ipos5-flat-svg ipos5-flat-akuntansi" width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M14.2 3.2H17.8L18.5 6.3C19.6 6.5 20.6 7 21.5 7.5L24.1 5.7L26.6 8.2L24.8 10.8C25.3 11.7 25.8 12.7 26 13.8L29.1 14.5V18.1L26 18.8C25.8 19.9 25.3 20.9 24.8 21.8L26.6 24.4L24.1 26.9L21.5 25.1C20.6 25.6 19.6 26.1 18.5 26.3L17.8 29.4H14.2L13.5 26.3C12.4 26.1 11.4 25.6 10.5 25.1L7.9 26.9L5.4 24.4L7.2 21.8C6.7 20.9 6.2 19.9 6 18.8L2.9 18.1V14.5L6 13.8C6.2 12.7 6.7 11.7 7.2 10.8L5.4 8.2L7.9 5.7L10.5 7.5C11.4 7 12.4 6.5 13.5 6.3L14.2 3.2Z" fill="#7D8690"/>
                <circle cx="16" cy="16.3" r="6.1" fill="#5D6670"/>
                <circle cx="16" cy="16.3" r="3" fill="#1B5E20"/>
            </svg>`
    };

    function getIconSvg(key) {
        return ICONS[key] || '';
    }

    global.AkuntansiIcons = {
        ICONS,
        getIconSvg
    };
})(window);
