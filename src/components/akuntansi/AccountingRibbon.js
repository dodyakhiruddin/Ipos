/**
 * AccountingRibbon - Ribbon horizontal 6 kelompok model klasik Toko iPos 5.0
 * Mempertahankan tema Hijau Tua (#18492b) dengan ikon Kuning Emas (#fbbf24)
 * serta susunan 6 kelompok standar dan tumpukan 3-baris pada grup Pengaturan.
 */
(function (global) {
    'use strict';

    const CLASSIC_ICONS = {
        daftar_perkiraan: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="8" y="3" width="20" height="30" rx="1.5" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-width="1.6"/>
                <rect x="28" y="6" width="3.5" height="4.8" rx="0.8" fill="#fbbf24"/>
                <rect x="28" y="12.3" width="3.5" height="4.8" rx="0.8" fill="#f59e0b"/>
                <rect x="28" y="18.6" width="3.5" height="4.8" rx="0.8" fill="#fde047"/>
                <rect x="28" y="24.9" width="3.5" height="4.6" rx="0.8" fill="#fbbf24"/>
                <g stroke="#fbbf24" stroke-width="1.4" stroke-linecap="round">
                    <line x1="12" y1="9" x2="24.5" y2="9"/>
                    <line x1="12" y1="13.5" x2="24.5" y2="13.5"/>
                    <line x1="12" y1="18" x2="24.5" y2="18"/>
                    <line x1="12" y1="22.5" x2="24.5" y2="22.5"/>
                    <line x1="12" y1="27" x2="24.5" y2="27"/>
                </g>
                <g fill="none" stroke="#fde047" stroke-width="1.6" stroke-linecap="round">
                    <path d="M5.5 7.5h4.5"/><path d="M5.5 12h4.5"/><path d="M5.5 16.5h4.5"/>
                    <path d="M5.5 21h4.5"/><path d="M5.5 25.5h4.5"/><path d="M5.5 30h4.5"/>
                </g>
            </svg>`,

        kas_masuk: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="8" y="6" width="23" height="20" rx="2.5" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.6"/>
                <path d="M8 8.5A2.5 2.5 0 0 1 10.5 6H27a2.5 2.5 0 0 1 2.5 2.5V10H8V8.5z" fill="rgba(251,191,36,0.32)"/>
                <rect x="21" y="12.5" width="11" height="7" rx="1.5" fill="#18492b" stroke="#fbbf24" stroke-width="1.4"/>
                <circle cx="24.5" cy="16" r="1.4" fill="#fbbf24"/>
                <path d="M3 20.5h9.5V17l7.5 6-7.5 6v-3.5H3z" fill="#fbbf24" stroke="#18492b" stroke-width="1.3" stroke-linejoin="round"/>
            </svg>`,

        kas_keluar: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="8" y="6" width="23" height="20" rx="2.5" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.6"/>
                <path d="M8 8.5A2.5 2.5 0 0 1 10.5 6H27a2.5 2.5 0 0 1 2.5 2.5V10H8V8.5z" fill="rgba(251,191,36,0.32)"/>
                <rect x="21" y="12.5" width="11" height="7" rx="1.5" fill="#18492b" stroke="#fbbf24" stroke-width="1.4"/>
                <circle cx="24.5" cy="16" r="1.4" fill="#fbbf24"/>
                <path d="M19.5 20.5H10V17l-7.5 6 7.5 6v-3.5h9.5z" fill="#fbbf24" stroke="#18492b" stroke-width="1.3" stroke-linejoin="round"/>
            </svg>`,

        kas_transfer: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="9" y="6" width="22" height="20" rx="2.5" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.6"/>
                <path d="M9 8.5A2.5 2.5 0 0 1 11.5 6H28a2.5 2.5 0 0 1 2.5 2.5V10H9V8.5z" fill="rgba(251,191,36,0.32)"/>
                <rect x="21.5" y="12.5" width="10.5" height="7" rx="1.5" fill="#18492b" stroke="#fbbf24" stroke-width="1.4"/>
                <circle cx="24.8" cy="16" r="1.3" fill="#fbbf24"/>
                <path d="M18.5 11.5H9.5V8.3L2.5 13.5l7 5.2v-3.2h9z" fill="#fbbf24" stroke="#18492b" stroke-width="1.2" stroke-linejoin="round"/>
                <path d="M3 22.5h8.5v-3.2l7 5.2-7 5.2v-3.2H3z" fill="#fde047" stroke="#18492b" stroke-width="1.2" stroke-linejoin="round"/>
            </svg>`,

        deposit_pelanggan: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="4" y="3" width="21" height="28" rx="1.2" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-width="1.5"/>
                <rect x="7" y="7" width="3" height="2.4" fill="#fbbf24"/>
                <rect x="7" y="11.5" width="3" height="2.4" fill="#fbbf24"/>
                <rect x="7" y="16" width="3" height="2.4" fill="#fbbf24"/>
                <rect x="7" y="20.5" width="3" height="2.4" fill="#fbbf24"/>
                <rect x="7" y="25" width="3" height="2.4" fill="#fbbf24"/>
                <g stroke="#fbbf24" stroke-width="1.3" stroke-linecap="round">
                    <line x1="12" y1="8.2" x2="22" y2="8.2"/>
                    <line x1="12" y1="12.7" x2="22" y2="12.7"/>
                    <line x1="12" y1="17.2" x2="20" y2="17.2"/>
                    <line x1="12" y1="21.7" x2="18" y2="21.7"/>
                    <line x1="12" y1="26.2" x2="17" y2="26.2"/>
                </g>
                <path d="M17 33c0-4.2 3.2-6.8 7.5-6.8S32 28.8 32 33z" fill="#fbbf24" stroke="#18492b" stroke-width="1.2"/>
                <path d="M22.2 26.5l2.3 2.5 2.3-2.5z" fill="#18492b"/>
                <circle cx="24.5" cy="18.2" r="4.5" fill="#fbbf24" stroke="#18492b" stroke-width="1.2"/>
                <path d="M19.8 17.5c.8-2.8 2.6-4.2 4.7-4.2 2.1 0 3.9 1.4 4.7 4.2-1.4-1.3-3-1.8-4.7-1.8-1.7 0-3.3.5-4.7 1.8z" fill="#18492b"/>
            </svg>`,

        deposit_supplier: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="4" y="3" width="21" height="28" rx="1.2" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-width="1.5"/>
                <rect x="7" y="7" width="3" height="2.4" fill="#fbbf24"/>
                <rect x="7" y="11.5" width="3" height="2.4" fill="#fbbf24"/>
                <rect x="7" y="16" width="3" height="2.4" fill="#fbbf24"/>
                <rect x="7" y="20.5" width="3" height="2.4" fill="#fbbf24"/>
                <rect x="7" y="25" width="3" height="2.4" fill="#fbbf24"/>
                <g stroke="#fbbf24" stroke-width="1.3" stroke-linecap="round">
                    <line x1="12" y1="8.2" x2="22" y2="8.2"/>
                    <line x1="12" y1="12.7" x2="22" y2="12.7"/>
                    <line x1="12" y1="17.2" x2="20" y2="17.2"/>
                    <line x1="12" y1="21.7" x2="18" y2="21.7"/>
                    <line x1="12" y1="26.2" x2="17" y2="26.2"/>
                </g>
                <path d="M17 33c0-4.2 3.2-6.8 7.5-6.8S32 28.8 32 33z" fill="#fbbf24" stroke="#18492b" stroke-width="1.2"/>
                <path d="M22.2 26.2l2.3 5.2 2.3-5.2z" fill="#18492b"/>
                <path d="M23.8 26.6h1.4l-.2 4.3h-1z" fill="#fbbf24"/>
                <circle cx="24.5" cy="18.2" r="4.3" fill="#fbbf24" stroke="#18492b" stroke-width="1.2"/>
            </svg>`,

        deposit_saldo: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="5" y="3" width="21" height="28" rx="1.2" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-width="1.5"/>
                <g stroke="#fbbf24" stroke-width="1.3" stroke-linecap="round">
                    <line x1="9" y1="8.5" x2="22" y2="8.5"/>
                    <line x1="9" y1="12.5" x2="22" y2="12.5"/>
                    <line x1="15" y1="16.5" x2="22" y2="16.5"/>
                    <line x1="15" y1="20.5" x2="20" y2="20.5"/>
                </g>
                <text x="7.5" y="27.5" font-family="Arial, sans-serif" font-weight="900" font-size="15.5" fill="#fbbf24">$</text>
                <g transform="translate(24,20) rotate(-42)">
                    <rect x="-8" y="-2.8" width="13" height="5.6" rx="0.6" fill="#fbbf24" stroke="#18492b" stroke-width="0.9"/>
                    <rect x="5" y="-2.8" width="2.4" height="5.6" fill="#fde047"/>
                    <rect x="7.4" y="-2.8" width="2.4" height="5.6" rx="0.8" fill="#fbbf24"/>
                    <polygon points="-8,-2.8 -12.5,0 -8,2.8" fill="#fde047"/>
                    <polygon points="-11,-0.9 -12.5,0 -11,0.9" fill="#18492b"/>
                </g>
            </svg>`,

        daftar_jurnal: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="7" y="3" width="19.5" height="28.5" rx="1.5" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-width="1.5"/>
                <rect x="26.5" y="6" width="3.5" height="4.8" rx="0.8" fill="#fbbf24"/>
                <rect x="26.5" y="12.2" width="3.5" height="4.8" rx="0.8" fill="#fde047"/>
                <rect x="26.5" y="18.4" width="3.5" height="4.8" rx="0.8" fill="#fbbf24"/>
                <g stroke="#fbbf24" stroke-width="1.3" stroke-linecap="round">
                    <line x1="11" y1="8.8" x2="23" y2="8.8"/>
                    <line x1="11" y1="13" x2="23" y2="13"/>
                    <line x1="11" y1="17.2" x2="20" y2="17.2"/>
                    <line x1="11" y1="21.4" x2="18" y2="21.4"/>
                    <line x1="11" y1="25.6" x2="17" y2="25.6"/>
                </g>
                <g fill="none" stroke="#fde047" stroke-width="1.5" stroke-linecap="round">
                    <path d="M4.5 7.5h4.2"/><path d="M4.5 11.8h4.2"/><path d="M4.5 16.1h4.2"/>
                    <path d="M4.5 20.4h4.2"/><path d="M4.5 24.7h4.2"/><path d="M4.5 29h4.2"/>
                </g>
                <circle cx="24.5" cy="25" r="7.5" fill="#fbbf24" stroke="#18492b" stroke-width="1.4"/>
                <text x="24.5" y="29" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="11.5" fill="#18492b">$</text>
            </svg>`,

        buku_besar: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="8" y="3" width="21" height="29" rx="1.5" fill="rgba(251,191,36,0.2)" stroke="#fbbf24" stroke-width="1.6"/>
                <rect x="8" y="3" width="4" height="29" rx="1" fill="#fbbf24"/>
                <rect x="10.5" y="28.5" width="17.5" height="2.4" rx="0.5" fill="#fde047"/>
                <text x="20.5" y="21.5" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="15" fill="#fbbf24">$</text>
            </svg>`,

        labarugi: `
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <rect x="2" y="2" width="16" height="16" rx="2.5" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.4"/>
                <rect x="5" y="10" width="2.2" height="5" fill="#fbbf24"/>
                <rect x="8.9" y="7" width="2.2" height="8" fill="#fbbf24"/>
                <rect x="12.8" y="4.8" width="2.2" height="10.2" fill="#fde047"/>
            </svg>`,

        neraca: `
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <rect x="2" y="2" width="16" height="16" rx="2.5" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.4"/>
                <path d="M10 4.5L4.5 7.5h11L10 4.5z" fill="#fbbf24"/>
                <rect x="5.5" y="8.5" width="1.8" height="5" fill="#fbbf24"/>
                <rect x="9.1" y="8.5" width="1.8" height="5" fill="#fbbf24"/>
                <rect x="12.7" y="8.5" width="1.8" height="5" fill="#fbbf24"/>
                <rect x="4.5" y="14.2" width="11" height="1.5" fill="#fbbf24"/>
            </svg>`,

        saldo_awal_pencil: `
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <circle cx="10" cy="10" r="8.5" fill="#fbbf24"/>
                <g transform="translate(10,10) rotate(-45)">
                    <rect x="-4.5" y="-1.7" width="7.2" height="3.4" rx="0.5" fill="#18492b"/>
                    <polygon points="-4.5,-1.7 -7.3,0 -4.5,1.7" fill="#18492b"/>
                    <rect x="3.3" y="-1.7" width="1.8" height="3.4" rx="0.5" fill="#133b22"/>
                </g>
            </svg>`,

        setting_perkiraan: `
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <path fill="#fbbf24" d="M8.6 2h2.8l.4 2.1c.5.1 1 .3 1.4.6l1.8-1.2 2 2-1.2 1.8c.3.4.5.9.6 1.4l2.1.4v2.8l-2.1.4c-.1.5-.3 1-.6 1.4l1.2 1.8-2 2-1.8-1.2c-.4.3-.9.5-1.4.6L11.4 18H8.6l-.4-2.1c-.5-.1-1-.3-1.4-.6L5 16.5l-2-2 1.2-1.8c-.3-.4-.5-.9-.6-1.4L1.5 11.4V8.6l2.1-.4c.1-.5.3-1 .6-1.4L3 5l2-2 1.8 1.2c.4-.3.9-.5 1.4-.6L8.6 2z"/>
                <circle cx="10" cy="10" r="3.1" fill="#18492b"/>
            </svg>`,

        tutup_tahun: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <path fill="#fbbf24" d="M15.4 3.5h5.2l.8 3.9c.9.3 1.8.6 2.6 1.1l3.3-2.2 3.7 3.7-2.2 3.3c.5.8.8 1.7 1.1 2.6l3.9.8v5.2l-3.9.8c-.3.9-.6 1.8-1.1 2.6l2.2 3.3-3.7 3.7-3.3-2.2c-.8.5-1.7.8-2.6 1.1l-.8 3.9h-5.2l-.8-3.9c-.9-.3-1.8-.6-2.6-1.1l-3.3 2.2-3.7-3.7 2.2-3.3c-.5-.8-.8-1.7-1.1-2.6l-3.9-.8v-5.2l3.9-.8c.3-.9.6-1.8 1.1-2.6L5 10l3.7-3.7 3.3 2.2c.8-.5 1.7-.8 2.6-1.1l.8-3.9z"/>
                <circle cx="18" cy="18" r="5.6" fill="#18492b"/>
            </svg>`,

        tutup_buku_bulanan: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="6" y="15" width="24" height="16" rx="2.5" fill="rgba(251,191,36,0.2)" stroke="#fbbf24" stroke-width="1.8"/>
                <path d="M11.5 15v-4.2a6.5 6.5 0 0 1 13 0V15" fill="none" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>
                <circle cx="18" cy="22.2" r="2.1" fill="#fbbf24"/>
                <path d="M18 24.2v3.2" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
            </svg>`,

        opname_dana: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="6" y="5" width="21" height="27" rx="2" fill="rgba(251,191,36,0.14)" stroke="#fbbf24" stroke-width="1.6"/>
                <rect x="11.5" y="2.5" width="10" height="4.5" rx="1.2" fill="#fbbf24"/>
                <g stroke="#fbbf24" stroke-width="1.4" stroke-linecap="round">
                    <line x1="10" y1="12.5" x2="18.5" y2="12.5"/>
                    <line x1="10" y1="17.5" x2="17" y2="17.5"/>
                    <line x1="10" y1="22.5" x2="16" y2="22.5"/>
                </g>
                <circle cx="25.5" cy="24.5" r="7" fill="#18492b" stroke="#fbbf24" stroke-width="1.6"/>
                <path d="M22.3 24.6l2.1 2.2 4.3-4.6" fill="none" stroke="#fde047" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`
    };

    const RIBBON_GROUPS = [
        {
            id: 'data_perkiraan',
            label: 'Data Perkiraan',
            items: [
                { id: 'daftar_perkiraan', label: 'Daftar\nPerkiraan', iconKey: 'daftar_perkiraan', title: 'Daftar Perkiraan' }
            ]
        },
        {
            id: 'kas',
            label: 'Kas',
            items: [
                { id: 'kas_masuk', label: 'Kas Masuk', iconKey: 'kas_masuk', title: 'Kas Masuk' },
                { id: 'kas_keluar', label: 'Kas Keluar', iconKey: 'kas_keluar', title: 'Kas Keluar' },
                { id: 'kas_transfer', label: 'Mutasi Kas', iconKey: 'kas_transfer', title: 'Mutasi Kas' }
            ]
        },
        {
            id: 'deposit',
            label: 'Deposit',
            items: [
                { id: 'deposit_pelanggan', label: 'Deposit\nPelanggan', iconKey: 'deposit_pelanggan', title: 'Deposit Pelanggan' },
                { id: 'deposit_supplier', label: 'Deposit Ke\nSupplier', iconKey: 'deposit_supplier', title: 'Deposit Ke Supplier' },
                { id: 'deposit_saldo', label: 'Deposit\nSaldo', iconKey: 'deposit_saldo', title: 'Deposit Saldo (PPOB & BRILink)' }
            ]
        },
        {
            id: 'akuntansi',
            label: 'Akuntansi',
            items: [
                { id: 'daftar_jurnal', label: 'Daftar\nJurnal', iconKey: 'daftar_jurnal', title: 'Daftar Jurnal' },
                { id: 'buku_besar', label: 'Buku Besar', iconKey: 'buku_besar', title: 'Buku Besar' },
                { id: 'labarugi', label: 'Laba Rugi', iconKey: 'labarugi', title: 'Laporan Laba Rugi', small: true },
                { id: 'neraca', label: 'Neraca', iconKey: 'neraca', title: 'Neraca Keuangan', small: true }
            ]
        },
        {
            id: 'pengaturan',
            label: 'Pengaturan',
            items: [
                { id: 'saldo_awal_perkiraan', label: 'Saldo Awal Perkiraan', iconKey: 'saldo_awal_pencil', title: 'Saldo Awal Perkiraan', small: true },
                { id: 'saldo_awal_hutang', label: 'Saldo Awal Hutang', iconKey: 'saldo_awal_pencil', title: 'Saldo Awal Hutang', small: true },
                { id: 'saldo_awal_piutang', label: 'Saldo Awal Piutang', iconKey: 'saldo_awal_pencil', title: 'Saldo Awal Piutang', small: true },
                { id: 'setting_perkiraan', label: 'Setting Perkiraan', iconKey: 'setting_perkiraan', title: 'Setting Perkiraan', small: true }
            ]
        },
        {
            id: 'proses_data',
            label: 'Proses Data',
            items: [
                { id: 'tutup_buku_bulanan', label: 'Tutup Buku\nBulanan', iconKey: 'tutup_buku_bulanan', title: 'Tutup Buku Bulanan (Kunci Periode)' },
                { id: 'tutup_tahun', label: 'Proses\nTutup Tahun', iconKey: 'tutup_tahun', title: 'Proses Tutup Tahun' }
            ]
        }
    ];

    function getIconSvg(iconKey, small = false) {
        if (global.IconThemeManager && typeof global.IconThemeManager.renderPrefixedIcon === 'function') {
            return global.IconThemeManager.renderPrefixedIcon('acc', iconKey, small);
        }
        return CLASSIC_ICONS[iconKey] || '';
    }

    function renderGroupItems(items, activeTabId, esc) {
        const chunks = [];
        let smallBuf = [];
        const renderItem = (item) => {
            const active = activeTabId === item.id
                || (item.id === 'kas_masuk' && activeTabId === 'tambah_kas_masuk')
                || (item.id === 'kas_keluar' && activeTabId === 'tambah_kas_keluar')
                || (item.id === 'kas_transfer' && activeTabId === 'tambah_kas_transfer');
            const labelHtml = esc(item.label).replace(/\n/g, '<br>');
            const ico = getIconSvg(item.iconKey, Boolean(item.small));
            if (item.small) {
                return `
                    <button type="button"
                        onclick="AkuntansiModule.setTab('${item.id}')"
                        class="ipos5-rib-btn-sm ${active ? 'active' : ''}"
                        title="${esc(item.title || item.label.replace(/\n/g, ' '))}">
                        <span class="ipos5-rib-ico-sm">${ico}</span>
                        <span>${labelHtml}</span>
                    </button>`;
            }
            return `
                <button type="button"
                    onclick="AkuntansiModule.setTab('${item.id}')"
                    class="ipos5-rib-btn ${active ? 'active' : ''}"
                    title="${esc(item.title || item.label.replace(/\n/g, ' '))}">
                    <span class="ipos5-rib-ico">${ico}</span>
                    <span class="ipos5-rib-lbl">${labelHtml}</span>
                </button>`;
        };
        const flushSmall = () => {
            for (let i = 0; i < smallBuf.length; i += 3) {
                const col = smallBuf.slice(i, i + 3).map(renderItem).join('');
                chunks.push(`<div class="ipos5-rib-stack">${col}</div>`);
            }
            smallBuf = [];
        };
        items.forEach((it) => {
            if (it.small) smallBuf.push(it);
            else {
                flushSmall();
                chunks.push(renderItem(it));
            }
        });
        flushSmall();
        return chunks.join('');
    }

    function render(activeTabId) {
        const esc = global.AccountingStore.esc;
        return `
            <div class="ipos5-ribbon-bar">
                <div class="ipos5-ribbon-scroll">
                    ${RIBBON_GROUPS.map((grp, gIdx) => `
                        <div class="ipos5-ribbon-group">
                            <div class="ipos5-ribbon-items">
                                ${renderGroupItems(grp.items, activeTabId, esc)}
                            </div>
                            <div class="ipos5-ribbon-grp-label">${esc(grp.label)}</div>
                        </div>
                        ${gIdx < RIBBON_GROUPS.length - 1 ? '<div class="ipos5-ribbon-sep" aria-hidden="true"></div>' : ''}
                    `).join('')}
                </div>
            </div>
        `;
    }

    global.AccountingRibbon = {
        CLASSIC_ICONS,
        RIBBON_GROUPS,
        getIconSvg,
        render
    };
})(window);
