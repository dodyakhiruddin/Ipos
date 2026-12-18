/**
 * LaporanIcons - Koleksi ikon SVG flat/solid bergaya desktop IPOS 5
 * untuk Ribbon Tab Laporan (32x32).
 */
(function (global) {
    'use strict';

    const DOC_REPORT_SVG = `
            <svg class="ipos5-flat-svg ipos5-flat-laporan" width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Badan kertas/dokumen solid dengan sudut kanan atas terlipat -->
                <path d="M6 3H20L26 9V29H6V3Z" fill="#FBC02D"/>
                <!-- Rongga isi dokumen warna hijau tua gelap -->
                <path d="M8.3 5.3H18.4V10.6H23.7V26.7H8.3V5.3Z" fill="#1B5E20"/>
                <!-- Lipatan sudut kanan atas (dog-ear crease) warna oranye hangat -->
                <path d="M20 3L26 9H20V3Z" fill="#FFA000"/>
                <path d="M20.9 4.9L24.1 8.1H20.9V4.9Z" fill="#1B5E20"/>
                <!-- Garis-garis teks laporan berwarna kuning/oranye hangat di atas latar hijau tua -->
                <rect x="10.2" y="7.1" width="6.8" height="2" rx="0.2" fill="#FBC02D"/>
                <rect x="10.2" y="11.1" width="11.6" height="2" rx="0.2" fill="#FBC02D"/>
                <rect x="10.2" y="15" width="11.6" height="2" rx="0.2" fill="#FBC02D"/>
                <rect x="10.2" y="18.9" width="11.6" height="2" rx="0.2" fill="#FBC02D"/>
                <rect x="10.2" y="22.8" width="11.6" height="2" rx="0.2" fill="#FBC02D"/>
            </svg>`;

    const ICONS = {
        report_doc: DOC_REPORT_SVG,
        master: DOC_REPORT_SVG,
        pembelian: DOC_REPORT_SVG,
        penjualan: DOC_REPORT_SVG,
        perakitan: DOC_REPORT_SVG,
        hutang: DOC_REPORT_SVG,
        piutang: DOC_REPORT_SVG,
        persediaan: DOC_REPORT_SVG,
        daftar_perkiraan: DOC_REPORT_SVG,
        kas: DOC_REPORT_SVG,
        deposit: DOC_REPORT_SVG,
        laba_jual: DOC_REPORT_SVG,
        data_jurnal: DOC_REPORT_SVG,
        buku_besar: DOC_REPORT_SVG,
        keuangan: DOC_REPORT_SVG,
        kas_akhir: DOC_REPORT_SVG
    };

    function getIconSvg(key) {
        return ICONS[key] || DOC_REPORT_SVG;
    }

    global.LaporanIcons = {
        ICONS,
        getIconSvg
    };
})(typeof window !== 'undefined' ? window : globalThis);
