/**
 * PersediaanRibbon - Definisi ikon & grup Ribbon bergaya desktop IPOS 5 untuk menu Persediaan.
 * Menggunakan PersediaanIcons (flat/solid berwarna) serta 2 grup: Penyesuaian dan Transfer.
 */
(function (global) {
    'use strict';

    const RIBBON_GROUPS = [
        {
            title: 'Penyesuaian',
            items: [
                { key: 'item_masuk', label: 'Daftar\nItem Masuk', icon: 'item_masuk' },
                { key: 'item_keluar', label: 'Daftar Item\nKeluar', icon: 'item_keluar' },
                { key: 'saldo_awal_item', label: 'Saldo\nAwal Item', icon: 'saldo_awal_item' },
                { key: 'stok_opname', label: 'Stok Opname', icon: 'stok_opname' },
                { key: 'serial_manajemen', label: 'Serial\nManajemen', icon: 'serial_manajemen' },
                { key: 'perbaikan_saldo', label: 'Proses\nPerbaikan Saldo', icon: 'perbaikan_saldo' }
            ]
        },
        {
            title: 'Transfer',
            items: [
                { key: 'item_transfer', label: 'Transfer\nItem', icon: 'item_transfer' },
                { key: 'transfer_beda_lokasi', label: 'Transfer Item\nBeda Lokasi', icon: 'transfer_beda_lokasi' }
            ]
        }
    ];

    function getIconSvg(key, small = false) {
        if (global.PersediaanIcons && typeof global.PersediaanIcons.getIconSvg === 'function') {
            const flat = global.PersediaanIcons.getIconSvg(key);
            if (flat) return flat;
        }
        if (global.IconThemeManager && typeof global.IconThemeManager.renderPrefixedIcon === 'function') {
            return global.IconThemeManager.renderPrefixedIcon('prs', key, small);
        }
        return '';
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
        RIBBON_GROUPS,
        getIconSvg,
        render
    };
})(window);
