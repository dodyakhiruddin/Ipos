/**
 * AccountingRibbon - Ribbon horizontal 6 kelompok standar Toko iPos 5.0 Edisi Ultimate
 */
(function (global) {
    'use strict';

    const RIBBON_GROUPS = [
        {
            id: 'data_perkiraan',
            label: 'Data Perkiraan',
            items: [
                { id: 'daftar_perkiraan', label: 'Daftar\nPerkiraan', icon: 'fa-sitemap', color: '#14532d' }
            ]
        },
        {
            id: 'kas',
            label: 'Kas',
            items: [
                { id: 'kas_masuk', label: 'Kas\nMasuk', icon: 'fa-arrow-circle-down', color: '#15803d' },
                { id: 'kas_keluar', label: 'Kas\nKeluar', icon: 'fa-arrow-circle-up', color: '#b91c1c' },
                { id: 'kas_transfer', label: 'Kas\nTransfer', icon: 'fa-exchange-alt', color: '#0369a1' }
            ]
        },
        {
            id: 'deposit',
            label: 'Deposit',
            items: [
                { id: 'deposit_pelanggan', label: 'Deposit\nPelanggan', icon: 'fa-user-tag', color: '#0f766e' },
                { id: 'deposit_supplier', label: 'Deposit\nSupplier', icon: 'fa-truck-loading', color: '#b45309' },
                { id: 'deposit_saldo', label: 'Deposit Saldo\nPPOB/BRILink', icon: 'fa-wallet', color: '#166534' }
            ]
        },
        {
            id: 'akuntansi',
            label: 'Akuntansi',
            items: [
                { id: 'daftar_jurnal', label: 'Daftar\nJurnal', icon: 'fa-book-open', color: '#14532d' },
                { id: 'buku_besar', label: 'Buku\nBesar', icon: 'fa-file-invoice-dollar', color: '#1d4ed8' },
                { id: 'labarugi', label: 'Laba\nRugi', icon: 'fa-balance-scale', color: '#047857' },
                { id: 'neraca', label: 'Neraca', icon: 'fa-landmark', color: '#4338ca' }
            ]
        },
        {
            id: 'pengaturan',
            label: 'Pengaturan',
            items: [
                { id: 'saldo_awal_perkiraan', label: 'Saldo Awal\nPerkiraan', icon: 'fa-coins', color: '#b45309' },
                { id: 'saldo_awal_hutang', label: 'Saldo Awal\nHutang', icon: 'fa-file-invoice', color: '#be123c' },
                { id: 'saldo_awal_piutang', label: 'Saldo Awal\nPiutang', icon: 'fa-hand-holding-usd', color: '#0284c7' },
                { id: 'setting_perkiraan', label: 'Setting\nPerkiraan', icon: 'fa-sliders-h', color: '#334155' }
            ]
        },
        {
            id: 'proses_data',
            label: 'Proses Data',
            items: [
                { id: 'tutup_tahun', label: 'Proses\nTutup Tahun', icon: 'fa-calendar-check', color: '#14532d' }
            ]
        }
    ];

    function render(activeTabId) {
        const esc = global.AccountingStore.esc;
        return `
            <div class="ipos5-ribbon-bar">
                <div class="ipos5-ribbon-scroll">
                    ${RIBBON_GROUPS.map((grp, gIdx) => `
                        <div class="ipos5-ribbon-group ${gIdx < RIBBON_GROUPS.length - 1 ? 'ipos5-ribbon-group-sep' : ''}">
                            <div class="ipos5-ribbon-items">
                                ${grp.items.map(item => {
                                    const active = activeTabId === item.id;
                                    const labelHtml = esc(item.label).replace(/\n/g, '<br>');
                                    return `
                                        <button type="button"
                                            onclick="AkuntansiModule.setTab('${item.id}')"
                                            class="ipos5-rib-btn ${active ? 'active' : ''}"
                                            title="${esc(item.label.replace(/\n/g, ' '))}">
                                            <span class="ipos5-rib-ico" style="color:${active ? '#14532d' : item.color}">
                                                <i class="fas ${item.icon}"></i>
                                            </span>
                                            <span class="ipos5-rib-lbl">${labelHtml}</span>
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                            <div class="ipos5-ribbon-grp-label">${esc(grp.label)}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    global.AccountingRibbon = {
        RIBBON_GROUPS,
        render
    };
})(window);
