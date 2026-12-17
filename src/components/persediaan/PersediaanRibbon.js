/**
 * PersediaanRibbon - Ikon vektor outline Emas (#fbbf24) di atas Hijau Tua (#18492b)
 * bergaya klasik Toko iPos 5.0 untuk menu Persediaan.
 * Susunan menu: Daftar Item Masuk, Daftar Item Keluar, Saldo Awal Item,
 * Stock Opname, dan Proses Perbaikan Saldo.
 */
(function (global) {
    'use strict';

    const CLASSIC_ICONS = {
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
                <rect x="4" y="6" width="12" height="14" rx="1.5" fill="rgba(251,191,36,0.14)" stroke="#fbbf24" stroke-width="1.5"/>
                <rect x="20" y="16" width="12" height="14" rx="1.5" fill="rgba(251,191,36,0.22)" stroke="#fde047" stroke-width="1.5"/>
                <path d="M17.5 10.5h7v-2.8l4.5 4.3-4.5 4.3v-2.8h-7z" fill="#fbbf24" stroke="#18492b" stroke-width="1.1" stroke-linejoin="round"/>
                <path d="M18.5 25.5h-7v2.8L7 24l4.5-4.3v2.8h7z" fill="#fde047" stroke="#18492b" stroke-width="1.1" stroke-linejoin="round"/>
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

        stok_opname: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <rect x="5" y="4" width="24" height="28" rx="1.8" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-width="1.6"/>
                <path d="M10 12h14M10 18h10M10 24h8" stroke="#fbbf24" stroke-width="1.4" stroke-linecap="round"/>
                <circle cx="24" cy="24" r="7" fill="#fbbf24" stroke="#18492b" stroke-width="1.3"/>
                <path d="m20.8 24 2.2 2.2 4.2-4.2" fill="none" stroke="#18492b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,

        perbaikan_saldo: `
            <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
                <circle cx="15" cy="18" r="5" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.6"/>
                <path d="M15 8v2.5M15 25.5V28M5 18h2.5M22.5 18H25M7.9 10.9l1.8 1.8M20.3 23.3l1.8 1.8M22.1 10.9l-1.8 1.8M9.7 23.3l-1.8 1.8" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
                <circle cx="26.5" cy="11.5" r="5" fill="#fbbf24" stroke="#18492b" stroke-width="1.2"/>
                <path d="M24.2 11.5a2.3 2.3 0 0 1 3.9-1.6m.7 1.6a2.3 2.3 0 0 1-3.9 1.6" fill="none" stroke="#18492b" stroke-width="1.5" stroke-linecap="round"/>
            </svg>`
    };

    const RIBBON_GROUPS = [
        {
            title: 'Transaksi Persediaan',
            items: [
                { key: 'item_masuk', label: 'Daftar Item\nMasuk', icon: 'item_masuk' },
                { key: 'item_keluar', label: 'Daftar Item\nKeluar', icon: 'item_keluar' },
                { key: 'item_transfer', label: 'Transfer\nGudang', icon: 'item_transfer' }
            ]
        },
        {
            title: 'Saldo & Opname',
            items: [
                { key: 'saldo_awal_item', label: 'Saldo Awal\nItem', icon: 'saldo_awal_item' },
                { key: 'stok_opname', label: 'Stock\nOpname', icon: 'stok_opname' },
                { key: 'perbaikan_saldo', label: 'Perbaikan Saldo\n& Hitung Ulang HPP', icon: 'perbaikan_saldo' }
            ]
        }
    ];

    function getIconSvg(key, small = false) {
        if (global.IconThemeManager && typeof global.IconThemeManager.renderPrefixedIcon === 'function') {
            return global.IconThemeManager.renderPrefixedIcon('prs', key, small);
        }
        return CLASSIC_ICONS[key] || CLASSIC_ICONS.item_masuk;
    }

    function render(activeKey) {
        const parts = [];
        RIBBON_GROUPS.forEach((grp, idx) => {
            if (idx > 0) parts.push('<div class="ipos5-ribbon-sep" aria-hidden="true"></div>');
            const chunks = grp.items.map(it => {
                const isAct = activeKey === it.key;
                const labelHtml = String(it.label).replace(/\n/g, '<br>');
                return `<button type="button" class="ipos5-rib-btn ${isAct ? 'active' : ''}" data-prs-nav="${it.key}" title="${String(it.label).replace(/\n/g, ' ')}">
                    <span class="ipos5-rib-ico">${getIconSvg(it.icon)}</span>
                    <span class="ipos5-rib-lbl">${labelHtml}</span>
                </button>`;
            });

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
