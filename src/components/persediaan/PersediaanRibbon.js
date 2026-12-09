/**
 * PersediaanRibbon - Ikon vektor outline Emas (#fbbf24) di atas Hijau Tua (#18492b)
 * bergaya klasik Toko iPos 5.0 untuk menu Persediaan.
 */
(function (global) {
    'use strict';

    const CLASSIC_ICONS = {
        daftar_item: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <path d="M18 4 5 10.5v15L18 32l13-6.5v-15L18 4z" fill="rgba(251,191,36,0.14)" stroke="#fbbf24" stroke-width="1.6" stroke-linejoin="round"/>
                <path d="M5 10.5 18 17l13-6.5" fill="none" stroke="#fbbf24" stroke-width="1.5"/>
                <line x1="18" y1="17" x2="18" y2="32" stroke="#fbbf24" stroke-width="1.5"/>
                <path d="M11.5 7.2 24.5 13.7" stroke="#fde047" stroke-width="1.4"/>
            </svg>`,

        item_masuk: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="11" y="5" width="20" height="22" rx="1.8" fill="rgba(251,191,36,0.14)" stroke="#fbbf24" stroke-width="1.6"/>
                <path d="M11 11h20" stroke="#fbbf24" stroke-width="1.4"/>
                <path d="M18 5v6" stroke="#fde047" stroke-width="1.4"/>
                <path d="M3 19.5h9.5V16l7.5 6-7.5 6v-3.5H3z" fill="#fbbf24" stroke="#18492b" stroke-width="1.3" stroke-linejoin="round"/>
            </svg>`,

        item_keluar: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="11" y="5" width="20" height="22" rx="1.8" fill="rgba(251,191,36,0.14)" stroke="#fbbf24" stroke-width="1.6"/>
                <path d="M11 11h20" stroke="#fbbf24" stroke-width="1.4"/>
                <path d="M18 5v6" stroke="#fde047" stroke-width="1.4"/>
                <path d="M20.5 19.5H11V16l-7.5 6 7.5 6v-3.5h9.5z" fill="#fbbf24" stroke="#18492b" stroke-width="1.3" stroke-linejoin="round"/>
            </svg>`,

        item_transfer: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="3" y="7" width="12" height="12" rx="1.5" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.5"/>
                <rect x="21" y="17" width="12" height="12" rx="1.5" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.5"/>
                <path d="M17.5 11.5h7.2V8.8l5.3 4.2-5.3 4.2v-2.7h-7.2z" fill="#fbbf24" stroke="#18492b" stroke-width="1" stroke-linejoin="round"/>
                <path d="M18.5 24.5h-7.2v2.7L6 23l5.3-4.2v2.7h7.2z" fill="#fde047" stroke="#18492b" stroke-width="1" stroke-linejoin="round"/>
            </svg>`,

        saldo_awal_item: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="5" y="4" width="21" height="27" rx="1.5" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-width="1.5"/>
                <g stroke="#fbbf24" stroke-width="1.3" stroke-linecap="round">
                    <line x1="9" y1="9.5" x2="22" y2="9.5"/>
                    <line x1="9" y1="14" x2="22" y2="14"/>
                    <line x1="9" y1="18.5" x2="18" y2="18.5"/>
                    <line x1="9" y1="23" x2="16" y2="23"/>
                </g>
                <g transform="translate(24.5,21.5) rotate(-42)">
                    <rect x="-8" y="-2.8" width="13" height="5.6" rx="0.6" fill="#fbbf24" stroke="#18492b" stroke-width="0.9"/>
                    <rect x="5" y="-2.8" width="2.4" height="5.6" fill="#fde047"/>
                    <polygon points="-8,-2.8 -12.5,0 -8,2.8" fill="#fde047"/>
                </g>
            </svg>`,

        kartu_stok: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="6" y="4" width="24" height="28" rx="1.8" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-width="1.6"/>
                <rect x="13" y="2" width="10" height="4" rx="1" fill="#fbbf24"/>
                <line x1="10" y1="12" x2="26" y2="12" stroke="#fbbf24" stroke-width="1.4"/>
                <line x1="10" y1="17" x2="26" y2="17" stroke="#fbbf24" stroke-width="1.4"/>
                <line x1="10" y1="22" x2="26" y2="22" stroke="#fbbf24" stroke-width="1.4"/>
                <line x1="10" y1="27" x2="20" y2="27" stroke="#fde047" stroke-width="1.4"/>
            </svg>`,

        stok_opname: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="5" y="4" width="24" height="28" rx="1.8" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-width="1.6"/>
                <path d="M10 12h14M10 18h10M10 24h8" stroke="#fbbf24" stroke-width="1.4" stroke-linecap="round"/>
                <circle cx="24" cy="24" r="7" fill="#fbbf24" stroke="#18492b" stroke-width="1.3"/>
                <path d="m20.8 24 2.2 2.2 4.2-4.2" fill="none" stroke="#18492b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        cetak_opname: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <path d="M10 13V5h16v8" fill="rgba(251,191,36,0.14)" stroke="#fbbf24" stroke-width="1.5"/>
                <rect x="4" y="13" width="28" height="11" rx="2" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1.6"/>
                <rect x="10" y="20" width="16" height="11" rx="1" fill="#18492b" stroke="#fbbf24" stroke-width="1.5"/>
                <line x1="13" y1="24" x2="23" y2="24" stroke="#fbbf24" stroke-width="1.3"/>
                <line x1="13" y1="27.5" x2="21" y2="27.5" stroke="#fde047" stroke-width="1.3"/>
            </svg>`,

        stok_minimum: `
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <path d="M10 2.5 18 16.5H2L10 2.5z" fill="rgba(251,191,36,0.2)" stroke="#fbbf24" stroke-width="1.5" stroke-linejoin="round"/>
                <line x1="10" y1="8" x2="10" y2="12" stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round"/>
                <circle cx="10" cy="14.3" r="0.9" fill="#fbbf24"/>
            </svg>`,

        daftar_gudang: `
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <path d="M2 8 10 3l8 5v9H2V8z" fill="rgba(251,191,36,0.16)" stroke="#fbbf24" stroke-width="1.4" stroke-linejoin="round"/>
                <rect x="6" y="11" width="8" height="6" fill="none" stroke="#fde047" stroke-width="1.2"/>
                <line x1="6" y1="14" x2="14" y2="14" stroke="#fde047" stroke-width="1.2"/>
            </svg>`
    };

    const RIBBON_GROUPS = [
        {
            title: 'Transaksi',
            items: [
                { key: 'item_masuk', label: 'Item Masuk', icon: 'item_masuk' },
                { key: 'item_keluar', label: 'Item Keluar', icon: 'item_keluar' },
                { key: 'item_transfer', label: 'Item\nTransfer', icon: 'item_transfer' },
                { key: 'stok_opname', label: 'Stok\nOpname', icon: 'stok_opname' }
            ]
        },
        {
            title: 'Saldo & Stok',
            items: [
                { key: 'saldo_awal_item', label: 'Saldo Awal\nItem', icon: 'saldo_awal_item' },
                { key: 'kartu_stok', label: 'Kartu Stok', icon: 'kartu_stok' }
            ]
        },
        {
            title: 'Master & Kontrol',
            items: [
                { key: 'daftar_item', label: 'Daftar Item', icon: 'daftar_item' },
                { key: 'stok_minimum', label: 'Stok Minimum', icon: 'stok_minimum', small: true },
                { key: 'daftar_gudang', label: 'Daftar Gudang', icon: 'daftar_gudang', small: true },
                { key: 'cetak_opname', label: 'Cetak Opname', icon: 'cetak_opname', small: true }
            ]
        }
    ];

    function getIconSvg(key) {
        return CLASSIC_ICONS[key] || CLASSIC_ICONS.daftar_item;
    }

    function render(activeKey) {
        const parts = [];
        RIBBON_GROUPS.forEach((grp, idx) => {
            if (idx > 0) parts.push('<div class="ipos5-ribbon-sep" aria-hidden="true"></div>');
            const chunks = [];
            let smallBuffer = [];
            const flushSmall = () => {
                for (let i = 0; i < smallBuffer.length; i += 3) {
                    const colHtml = smallBuffer.slice(i, i + 3).map(it => {
                        const isAct = activeKey === it.key;
                        return `<button type="button" class="ipos5-rib-btn-sm ${isAct ? 'active' : ''}" data-prs-nav="${it.key}">
                            <span class="ipos5-rib-ico-sm">${getIconSvg(it.icon)}</span>
                            <span>${String(it.label).replace(/\n/g, ' ')}</span>
                        </button>`;
                    }).join('');
                    chunks.push(`<div class="ipos5-rib-stack">${colHtml}</div>`);
                }
                smallBuffer = [];
            };
            grp.items.forEach(it => {
                if (it.small) smallBuffer.push(it);
                else {
                    flushSmall();
                    const isAct = activeKey === it.key;
                    const labelHtml = String(it.label).replace(/\n/g, '<br>');
                    chunks.push(`<button type="button" class="ipos5-rib-btn ${isAct ? 'active' : ''}" data-prs-nav="${it.key}" title="${String(it.label).replace(/\n/g, ' ')}">
                        <span class="ipos5-rib-ico">${getIconSvg(it.icon)}</span>
                        <span class="ipos5-rib-lbl">${labelHtml}</span>
                    </button>`);
                }
            });
            flushSmall();

            parts.push(`
                <div class="ipos5-ribbon-group">
                    <div class="ipos5-ribbon-items">${chunks.join('')}</div>
                    <div class="ipos5-ribbon-grp-label">${grp.title}</div>
                </div>
            `);
        });
        return `<div class="ipos5-ribbon-bar"><div class="ipos5-ribbon-scroll">${parts.join('')}</div></div>`;
    }

    global.PersediaanRibbon = {
        CLASSIC_ICONS,
        RIBBON_GROUPS,
        getIconSvg,
        render
    };
})(window);
