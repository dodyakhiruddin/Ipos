/**
 * IconThemeManager - Pengelola tema ikon global EraPOS (Navbar Menu Utama & Pita Ribbon Submenu).
 * Menyimpan pilihan di localStorage ('erapos_icon_theme') dan menerapkan gaya Lucide + CSS state
 * tanpa mengubah struktur HTML, height, padding, maupun font-size navbar/ribbon.
 */
(function (global) {
    'use strict';

    const STORAGE_KEY = 'erapos_icon_theme';
    const DEFAULT_THEME = 'klasik-warna';

    const THEMES = [
        {
            id: 'klasik-warna',
            name: 'Klasik Warna',
            subtitle: 'Default — Gaya iPos 5 Clean',
            description: 'Latar navbar & ribbon putih-abu terang (#F3F6F4) dengan ikon Lucide berwarna-warni tegas sesuai kategori menu.',
            strokeWidth: 1.8,
            navBg: '#F3F6F4',
            ribbonBg: '#F3F6F4',
            previewAccent: '#16A34A'
        },
        {
            id: 'minimalis-monokrom',
            name: 'Minimalis Monokrom',
            subtitle: 'Hijau Tua EraPOS',
            description: 'Mengembalikan tampilan klasik EraPOS dengan latar pita hijau tua (#1B5E20) dan ikon garis tipis putih / kuning lembut yang seragam.',
            strokeWidth: 1.5,
            navBg: '#144718',
            ribbonBg: '#1B5E20',
            previewAccent: '#FEF08A'
        },
        {
            id: 'soft-badge',
            name: 'Soft Badge Modern',
            subtitle: 'Kotak Warna Lembut',
            description: 'Setiap ikon dibungkus kotak rounded kecil dengan warna latar pastel transparan sesuai kategori menunya agar rapi dan mudah dibedakan.',
            strokeWidth: 1.85,
            navBg: '#FFFFFF',
            ribbonBg: '#F8FAFC',
            previewAccent: '#2563EB'
        },
        {
            id: 'bold-kontras',
            name: 'Bold Kontras Tinggi',
            subtitle: 'Tegas & Jelas untuk Layar Jauh',
            description: 'Menggunakan garis ikon lebih tebal (strokeWidth 2.5), warna primer kontras tinggi, dan aksen tombol aktif yang sangat jelas untuk layar monitor/TV.',
            strokeWidth: 2.5,
            navBg: '#FFFFFF',
            ribbonBg: '#FFFFFF',
            previewAccent: '#1D4ED8'
        }
    ];

    const VALID_THEME_IDS = THEMES.map(t => t.id);

    // Warna kategori menu utama sesuai spesifikasi
    const CATEGORY_PALETTE = {
        masterdata:   { color: '#D97706', bold: '#B45309', softBg: 'rgba(217, 119, 6, 0.14)',  softBorder: 'rgba(217, 119, 6, 0.28)' },   // Amber
        pembelian:    { color: '#EA580C', bold: '#C2410C', softBg: 'rgba(234, 88, 12, 0.14)',  softBorder: 'rgba(234, 88, 12, 0.28)' },   // Oranye
        kasir:        { color: '#16A34A', bold: '#15803D', softBg: 'rgba(22, 163, 74, 0.14)',  softBorder: 'rgba(22, 163, 74, 0.28)' },   // Hijau
        cetakvoucher: { color: '#0891B2', bold: '#0E7490', softBg: 'rgba(8, 145, 178, 0.14)',  softBorder: 'rgba(8, 145, 178, 0.28)' },   // Cyan
        ppob:         { color: '#2563EB', bold: '#1D4ED8', softBg: 'rgba(37, 99, 235, 0.14)',  softBorder: 'rgba(37, 99, 235, 0.28)' },   // Biru
        servicehp:    { color: '#0D9488', bold: '#0F766E', softBg: 'rgba(13, 148, 136, 0.14)', softBorder: 'rgba(13, 148, 136, 0.28)' },  // Toska
        persediaan:   { color: '#A16207', bold: '#78350F', softBg: 'rgba(161, 98, 7, 0.15)',  softBorder: 'rgba(161, 98, 7, 0.30)' },   // Cokelat Emas
        sumberdana:   { color: '#059669', bold: '#047857', softBg: 'rgba(5, 150, 105, 0.14)',  softBorder: 'rgba(5, 150, 105, 0.28)' },  // Emerald
        akuntansi:    { color: '#4F46E5', bold: '#4338CA', softBg: 'rgba(79, 70, 229, 0.14)',  softBorder: 'rgba(79, 70, 229, 0.28)' },  // Indigo
        laporan:      { color: '#E11D48', bold: '#BE123C', softBg: 'rgba(225, 29, 72, 0.14)',  softBorder: 'rgba(225, 29, 72, 0.28)' },  // Merah Koral
        pengaturan:   { color: '#475569', bold: '#1E293B', softBg: 'rgba(71, 85, 105, 0.13)',  softBorder: 'rgba(71, 85, 105, 0.26)' },  // Slate
        petunjuk:     { color: '#65A30D', bold: '#4D7C0F', softBg: 'rgba(101, 163, 13, 0.14)', softBorder: 'rgba(101, 163, 13, 0.28)' }   // Lime
    };

    const NAV_ICON_MAP = {
        masterdata:   'FolderOpen',
        pembelian:    'ShoppingCart',
        kasir:        'Banknote',
        cetakvoucher: 'Cog',
        ppob:         'Smartphone',
        servicehp:    'Wrench',
        persediaan:   'Package',
        sumberdana:   'Wallet',
        akuntansi:    'Calculator',
        laporan:      'BarChart3',
        pengaturan:   'SlidersHorizontal',
        petunjuk:     'BookOpen'
    };

    const FA_TO_LUCIDE = {
        'fa-home': 'Home',
        'fa-boxes': 'Boxes',
        'fa-truck': 'Truck',
        'fa-users': 'Users',
        'fa-user-tie': 'Briefcase',
        'fa-layer-group': 'Layers',
        'fa-clipboard-list': 'ClipboardList',
        'fa-tasks': 'LayoutGrid',
        'fa-print': 'Printer',
        'fa-tags': 'Tags',
        'fa-plus-circle': 'SquarePlus',
        'fa-cash-register': 'Calculator',
        'fa-bolt': 'Zap',
        'fa-university': 'Landmark',
        'fa-camera': 'Camera',
        'fa-file-invoice': 'FileText',
        'fa-file-invoice-dollar': 'FileSpreadsheet',
        'fa-tools': 'Wrench',
        'fa-wallet': 'Wallet',
        'fa-chart-line': 'LineChart',
        'fa-chart-pie': 'PieChart',
        'fa-chart-bar': 'BarChart3',
        'fa-undo-alt': 'Undo2',
        'fa-undo': 'Undo2',
        'fa-hand-holding-usd': 'Coins',
        'fa-coins': 'Coins',
        'fa-search': 'Search',
        'fa-mobile-alt': 'Smartphone',
        'fa-exchange-alt': 'ArrowLeftRight',
        'fa-money-bill-wave': 'Banknote',
        'fa-money-check-alt': 'CreditCard',
        'fa-receipt': 'Receipt',
        'fa-list-alt': 'ClipboardList',
        'fa-sim-card': 'Cpu',
        'fa-book': 'Book',
        'fa-book-open': 'BookOpen',
        'fa-balance-scale': 'Scale',
        'fa-landmark': 'Landmark',
        'fa-database': 'Database',
        'fa-file-excel': 'FileSpreadsheet',
        'fa-store': 'Store',
        'fa-users-cog': 'UserCog',
        'fa-cloud': 'Cloud',
        'fa-hdd': 'HardDrive',
        'fa-user-shield': 'ShieldCheck',
        'fa-barcode': 'Barcode',
        'fa-piggy-bank': 'PiggyBank',
        'fa-percent': 'Percent',
        'fa-history': 'History',
        'fa-clipboard-check': 'ClipboardCheck',
        'fa-sign-out-alt': 'LogOut',
        'fa-sign-in-alt': 'LogIn',
        'fa-sliders-h': 'SlidersHorizontal',
        'fa-calendar-alt': 'CalendarRange',
        'fa-hashtag': 'Hash',
        'fa-id-badge': 'IdCard',
        'fa-desktop': 'Monitor',
        'fa-palette': 'Palette',
        'fa-info-circle': 'Info',
        'fa-exclamation-triangle': 'AlertTriangle',
        'fa-window-restore': 'AppWindow',
        'fa-question-circle': 'BookOpenCheck',
        'fa-file-export': 'FileOutput',
        'fa-shield-alt': 'ShieldCheck',
        'fa-sitemap': 'Layers',
        'fa-lock': 'Lock',
        'fa-sync-alt': 'RotateCcw',
        'fa-check-circle': 'BadgeCheck',
        'fa-moon': 'Moon',
        'fa-leaf': 'Leaf',
        'fa-toggle-on': 'ToggleRight',
        'fa-download': 'Download',
        'fa-upload': 'Upload',
        'fa-clock': 'Clock',
        'fa-eraser': 'Eraser'
    };

    const PREFIX_TO_LUCIDE = {
        prs: {
            item_masuk: 'PackagePlus',
            item_keluar: 'PackageMinus',
            item_transfer: 'ArrowRightLeft',
            saldo_awal_item: 'ClipboardCheck',
            stok_opname: 'ClipboardList',
            perbaikan_saldo: 'RotateCcw'
        },
        acc: {
            daftar_perkiraan: 'BookMarked',
            kas_masuk: 'ArrowDownToLine',
            kas_keluar: 'ArrowUpFromLine',
            kas_transfer: 'ArrowLeftRight',
            deposit_pelanggan: 'Users',
            deposit_supplier: 'Truck',
            deposit_saldo: 'Wallet',
            daftar_jurnal: 'BookOpen',
            buku_besar: 'Book',
            labarugi: 'TrendingUp',
            neraca: 'Scale',
            saldo_awal_pencil: 'PenLine',
            setting_perkiraan: 'SlidersHorizontal',
            tutup_buku_bulanan: 'Lock',
            tutup_tahun: 'CalendarCheck2',
            opname_dana: 'ClipboardCheck'
        },
        pgt: {
            data_user: 'UserCog',
            data_perusahaan: 'Building2',
            pengaturan_umum: 'Settings2',
            periode: 'CalendarRange',
            setting_nomor: 'Hash',
            printer: 'Printer',
            customer_display: 'Monitor',
            tema: 'Palette',
            tema_ikon: 'SwatchBook',
            informasi: 'Info',
            log_aktivitas: 'Activity',
            analisa_sistem: 'AlertTriangle',
            modul_terbuka: 'AppWindow',
            panduan: 'BookOpenCheck',
            import_excel: 'FileUp',
            versi_lama: 'History',
            export_excel: 'FileDown',
            backup_restore: 'HardDrive',
            kosongkan_data: 'Trash2',
            pengaturan_db: 'Database',
            cloud_sync: 'Cloud'
        }
    };

    const _svgCache = new Map();

    function normalizeThemeId(raw) {
        const val = String(raw || '').trim();
        return VALID_THEME_IDS.includes(val) ? val : DEFAULT_THEME;
    }

    function getTheme() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved && VALID_THEME_IDS.includes(saved)) return saved;
        } catch (_) {}
        return DEFAULT_THEME;
    }

    function getThemeMeta(themeId) {
        const id = normalizeThemeId(themeId || getTheme());
        return THEMES.find(t => t.id === id) || THEMES[0];
    }

    function getStrokeWidthForTheme(themeId) {
        return getThemeMeta(themeId).strokeWidth;
    }

    function resolveLucideName(ic) {
        if (!ic) return 'LayoutGrid';
        const s = String(ic).trim();
        if (s.includes(':')) {
            const idx = s.indexOf(':');
            const prefix = s.slice(0, idx);
            const key = s.slice(idx + 1);
            if (PREFIX_TO_LUCIDE[prefix] && PREFIX_TO_LUCIDE[prefix][key]) {
                return PREFIX_TO_LUCIDE[prefix][key];
            }
        }
        if (FA_TO_LUCIDE[s]) return FA_TO_LUCIDE[s];
        const nodes = global.LucideIconNodes;
        const L = global.lucide;
        if ((nodes && nodes[s]) || (L && (L[s] || L.icons?.[s]))) return s;
        return 'LayoutGrid';
    }

    function escapeAttr(val) {
        return String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function serializeIconNodes(nodes) {
        if (!Array.isArray(nodes)) return '';
        return nodes.map(node => {
            if (!Array.isArray(node) || !node[0]) return '';
            const tag = String(node[0]).replace(/[^a-zA-Z0-9_-]/g, '');
            const attrs = node[1] && typeof node[1] === 'object' ? node[1] : {};
            const attrStr = Object.entries(attrs)
                .map(([k, v]) => ` ${k}="${escapeAttr(v)}"`)
                .join('');
            const children = Array.isArray(node[2]) ? serializeIconNodes(node[2]) : '';
            return children ? `<${tag}${attrStr}>${children}</${tag}>` : `<${tag}${attrStr}/>`;
        }).join('');
    }

    function renderLucide(pascalName, size = 24, strokeWidth = 1.8, extraClass = '') {
        const sw = Number(strokeWidth) || 1.8;
        const sz = Number(size) || 24;
        const requested = String(pascalName || '').trim() || 'LayoutGrid';
        const cacheKey = `${requested}|${sz}|${sw}|${extraClass}`;
        if (_svgCache.has(cacheKey)) return _svgCache.get(cacheKey);

        const nodesMap = global.LucideIconNodes;
        const L = global.lucide;
        const iconNodes =
            (nodesMap && (nodesMap[requested] || nodesMap.LayoutGrid)) ||
            (L && (L[requested] || L.icons?.[requested] || L.LayoutGrid || L.icons?.LayoutGrid));

        if (Array.isArray(iconNodes) && iconNodes.length > 0) {
            const cls = `lucide-theme-svg${extraClass ? ' ' + extraClass : ''}`;
            const inner = serializeIconNodes(iconNodes);
            const html = `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="${escapeAttr(cls)}">${inner}</svg>`;
            _svgCache.set(cacheKey, html);
            return html;
        }

        if (L && typeof L.createElement === 'function' && iconNodes) {
            try {
                const el = L.createElement(iconNodes, {
                    width: sz,
                    height: sz,
                    'stroke-width': sw,
                    'aria-hidden': 'true',
                    class: `lucide-theme-svg${extraClass ? ' ' + extraClass : ''}`
                });
                const html = el.outerHTML;
                _svgCache.set(cacheKey, html);
                return html;
            } catch (_) {}
        }

        // Fallback ikon grid terstruktur (bukan lingkaran)
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="lucide-theme-svg"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>`;
    }

    function renderRibbonIcon(ic, small = false, themeId = null) {
        const tId = normalizeThemeId(themeId || getTheme());
        const sw = getStrokeWidthForTheme(tId);
        const size = small ? (tId === 'soft-badge' ? 11 : 15) : (tId === 'soft-badge' ? 19 : 24);
        const pascalName = resolveLucideName(ic);
        return renderLucide(pascalName, size, sw);
    }

    function renderPrefixedIcon(prefix, key, small = false, themeId = null) {
        return renderRibbonIcon(`${prefix}:${key}`, small, themeId);
    }

    function hexToRgba(hex, alpha) {
        const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || '').trim());
        if (!m) return `rgba(37, 99, 235, ${alpha})`;
        return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`;
    }

    function darkenHex(hex) {
        const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || '').trim());
        if (!m) return '#1E293B';
        const f = 0.78;
        const r = Math.max(0, Math.round(parseInt(m[1], 16) * f));
        const g = Math.max(0, Math.round(parseInt(m[2], 16) * f));
        const b = Math.max(0, Math.round(parseInt(m[3], 16) * f));
        return `#${[r, g, b].map(x => x.toString(16).padStart(2, '0')).join('')}`;
    }

    function getRibbonIconPalette(tabId, itemColor) {
        const catPal = CATEGORY_PALETTE[tabId];
        const base = (itemColor && itemColor !== '#FACC15' && itemColor !== '#fbbf24')
            ? itemColor
            : (catPal ? catPal.color : '#2563EB');
        return {
            color: base,
            bold: (itemColor && itemColor !== '#FACC15' && itemColor !== '#fbbf24') ? darkenHex(base) : (catPal ? catPal.bold : '#1E40AF'),
            softBg: hexToRgba(base, 0.14),
            softBorder: hexToRgba(base, 0.28)
        };
    }

    function injectStyles() {
        let st = document.getElementById('erapos-icon-theme-styles');
        if (!st) {
            st = document.createElement('style');
            st.id = 'erapos-icon-theme-styles';
            document.head.appendChild(st);
        }
        st.textContent = `
            /* ===== ICON THEME SYSTEM (JANGAN UBAH HEIGHT, PADDING, FONT-SIZE NAVBAR & RIBBON) ===== */

            /* Tampilkan ikon Lucide pada Navbar Menu Utama tanpa mengubah padding/height item */
            .ipos-sidebar-item > i {
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                width: 16px !important;
                height: 16px !important;
                margin-right: 5px !important;
                flex-shrink: 0 !important;
                font-style: normal !important;
                line-height: 1 !important;
            }
            .ipos-sidebar-item > i::before {
                content: none !important;
                display: none !important;
            }
            .ipos-sidebar-item > i svg {
                width: 13px !important;
                height: 13px !important;
                display: block !important;
            }

            /* -----------------------------------------------------------------------
             * TEMA 1: KLASIK WARNA (Default — Gaya iPos 5 Clean)
             * Latar navbar & ribbon putih/abu terang (#F3F6F4), ikon berwarna-warni tegas
             * ----------------------------------------------------------------------- */
            body[data-icon-theme="klasik-warna"] .ipos-sidebar,
            body[data-icon-theme="klasik-warna"] #navbar-menu-scroll {
                background: #F3F6F4 !important;
                border-bottom: 1px solid #D3DFD8 !important;
                color: #1E2923 !important;
                box-shadow: none !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos-sidebar-item {
                color: #1E2923 !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos-sidebar-item:hover {
                background: rgba(22, 163, 74, 0.08) !important;
                color: #0F291A !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos-sidebar-item.active {
                background: #FFFFFF !important;
                color: #0F291A !important;
                border: 1px solid #B7CCC0 !important;
                box-shadow: inset 0 -2px 0 #16A34A !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos-sidebar-item > i {
                color: var(--nav-ico-color, #1E2923) !important;
                background: transparent !important;
                border: none !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos-sidebar-item > i svg {
                stroke-width: 1.8 !important;
            }
            body[data-icon-theme="klasik-warna"] #topbar-logout-btn {
                background: #FFF1F2 !important;
                border: 1px solid #FECDD3 !important;
                color: #BE123C !important;
            }
            body[data-icon-theme="klasik-warna"] #topbar-logout-btn:hover {
                background: #FFE4E6 !important;
                border-color: #FDA4AF !important;
                color: #9F1239 !important;
            }

            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan,
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar {
                background: #F3F6F4 !important;
                border-bottom: 1px solid #CBD8D0 !important;
            }
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-sep,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-sep,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-sep {
                border-left-color: #CBD8D0 !important;
            }
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-stack {
                border-right-color: #D5E0D9 !important;
            }
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-stack,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-stack {
                border-right-color: transparent !important;
            }
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-lbl,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-dd-caret {
                color: #1E2923 !important;
            }
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-group-label {
                color: #52665B !important;
            }
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn:hover,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm:hover {
                background: #FFFFFF !important;
                border-color: #C2D3C8 !important;
                color: #0F291A !important;
            }
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn.active,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn.open,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm.open {
                background: #FFFFFF !important;
                border-color: #B7CCC0 !important;
                color: #0F291A !important;
                box-shadow: inset 0 -2px 0 #16A34A !important;
            }
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-lbl,
            body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active {
                color: #14532D !important;
                font-weight: 700 !important;
            }
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-ico,
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-ico-sm,
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico,
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm,
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico,
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm {
                color: var(--rib-ico-color, #16A34A) !important;
                background: transparent !important;
                border: none !important;
            }
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-ico svg,
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg {
                width: 24px !important;
                height: 24px !important;
                stroke-width: 1.8 !important;
                color: inherit !important;
            }
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon .ipos-rib-ico-sm svg,
            html body[data-icon-theme="klasik-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg {
                width: 14px !important;
                height: 14px !important;
                stroke-width: 1.8 !important;
                color: inherit !important;
            }
            /* Mobile ribbon bar (.ipos5-ribbon-bar) */
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-ribbon-sep {
                border-left-color: #CBD8D0 !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-rib-lbl,
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-rib-btn-sm {
                color: #1E2923 !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-ribbon-grp-label {
                color: #52665B !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-rib-btn.active,
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-rib-btn-sm.active {
                background: #FFFFFF !important;
                border-color: #B7CCC0 !important;
                box-shadow: inset 0 -2px 0 #16A34A !important;
                color: #14532D !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-rib-btn.active .ipos5-rib-lbl {
                color: #14532D !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-rib-ico,
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-rib-ico-sm {
                color: #4F46E5 !important;
            }
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-rib-ico svg,
            body[data-icon-theme="klasik-warna"] .ipos5-ribbon-bar .ipos5-rib-ico-sm svg {
                stroke-width: 1.8 !important;
            }

            /* -----------------------------------------------------------------------
             * TEMA 2: MINIMALIS MONOKROM (Hijau Tua EraPOS)
             * Latar pita hijau tua (#1B5E20), ikon garis tipis putih / kuning lembut
             * ----------------------------------------------------------------------- */
            body[data-icon-theme="minimalis-monokrom"] .ipos-sidebar,
            body[data-icon-theme="minimalis-monokrom"] #navbar-menu-scroll {
                background: #144718 !important;
                border-bottom: 1px solid #0E3311 !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="minimalis-monokrom"] .ipos-sidebar-item {
                color: #E2F5E6 !important;
            }
            body[data-icon-theme="minimalis-monokrom"] .ipos-sidebar-item:hover {
                background: rgba(255, 255, 255, 0.11) !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="minimalis-monokrom"] .ipos-sidebar-item.active {
                background: rgba(250, 204, 21, 0.16) !important;
                color: #FFFFFF !important;
                border: 1px solid #FDE047 !important;
                box-shadow: inset 0 -2px 0 #FACC15 !important;
            }
            body[data-icon-theme="minimalis-monokrom"] .ipos-sidebar-item > i {
                color: #FEF08A !important;
                background: transparent !important;
                border: none !important;
            }
            body[data-icon-theme="minimalis-monokrom"] .ipos-sidebar-item.active > i {
                color: #FFFFFF !important;
            }
            body[data-icon-theme="minimalis-monokrom"] .ipos-sidebar-item > i svg {
                stroke-width: 1.5 !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #topbar-logout-btn {
                background: rgba(255, 255, 255, 0.12) !important;
                border: 1px solid rgba(254, 205, 211, 0.45) !important;
                color: #FFE4E6 !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #topbar-logout-btn:hover {
                background: #DC2626 !important;
                border-color: #FCA5A5 !important;
                color: #FFFFFF !important;
            }

            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan,
            body[data-icon-theme="minimalis-monokrom"] .ipos5-ribbon-bar {
                background: #1B5E20 !important;
                border-bottom: 1px solid #144718 !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-sep,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-sep,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-sep {
                border-left-color: rgba(255, 255, 255, 0.18) !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-stack {
                border-right-color: rgba(255, 255, 255, 0.16) !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-stack,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-stack {
                border-right-color: transparent !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-lbl,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn-sm {
                color: #F8FAFC !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-dd-caret {
                color: #FEF08A !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-group-label {
                color: rgba(248, 250, 252, 0.8) !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn:hover,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn-sm:hover {
                background: rgba(255, 255, 255, 0.10) !important;
                border-color: rgba(255, 255, 255, 0.20) !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn.active,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn.open,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn-sm.open {
                background: rgba(11, 46, 16, 0.65) !important;
                border-color: rgba(253, 224, 71, 0.5) !important;
                box-shadow: inset 0 -2px 0 #FEF08A !important;
            }
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-lbl,
            body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active {
                color: #FEF08A !important;
                font-weight: 600 !important;
            }
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-ico,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-ico-sm,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm {
                color: #FEF08A !important;
                background: transparent !important;
                border: none !important;
            }
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-ico,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active .ipos-rib-ico-sm,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.active .ipos-rib-ico,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.active .ipos-rib-ico-sm {
                color: #FFFFFF !important;
            }
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-ico svg,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg {
                width: 24px !important;
                height: 24px !important;
                stroke-width: 1.5 !important;
                color: inherit !important;
            }
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon .ipos-rib-ico-sm svg,
            html body[data-icon-theme="minimalis-monokrom"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg {
                width: 14px !important;
                height: 14px !important;
                stroke-width: 1.5 !important;
                color: inherit !important;
            }
            body[data-icon-theme="minimalis-monokrom"] .ipos5-ribbon-bar .ipos5-rib-ico,
            body[data-icon-theme="minimalis-monokrom"] .ipos5-ribbon-bar .ipos5-rib-ico-sm {
                color: #FEF08A !important;
            }
            body[data-icon-theme="minimalis-monokrom"] .ipos5-ribbon-bar .ipos5-rib-ico svg,
            body[data-icon-theme="minimalis-monokrom"] .ipos5-ribbon-bar .ipos5-rib-ico-sm svg {
                stroke-width: 1.5 !important;
            }

            /* -----------------------------------------------------------------------
             * TEMA 3: SOFT BADGE MODERN (Kotak Warna Lembut)
             * Ikon dibungkus kotak rounded kecil dengan warna pastel transparan
             * ----------------------------------------------------------------------- */
            body[data-icon-theme="soft-badge"] .ipos-sidebar,
            body[data-icon-theme="soft-badge"] #navbar-menu-scroll {
                background: #FFFFFF !important;
                border-bottom: 1px solid #E2E8F0 !important;
                color: #1E293B !important;
                box-shadow: none !important;
            }
            body[data-icon-theme="soft-badge"] .ipos-sidebar-item {
                color: #334155 !important;
            }
            body[data-icon-theme="soft-badge"] .ipos-sidebar-item:hover {
                background: #F1F5F9 !important;
                color: #0F172A !important;
            }
            body[data-icon-theme="soft-badge"] .ipos-sidebar-item.active {
                background: #F8FAFC !important;
                color: #0F172A !important;
                border: 1px solid #CBD5E1 !important;
                box-shadow: inset 0 -2px 0 #2563EB !important;
                font-weight: 600 !important;
            }
            body[data-icon-theme="soft-badge"] .ipos-sidebar-item > i {
                color: var(--nav-ico-color, #2563EB) !important;
                background: var(--nav-ico-soft, rgba(37, 99, 235, 0.13)) !important;
                border: 1px solid var(--nav-ico-border, rgba(37, 99, 235, 0.22)) !important;
                border-radius: 4px !important;
            }
            body[data-icon-theme="soft-badge"] .ipos-sidebar-item > i svg {
                width: 11px !important;
                height: 11px !important;
                stroke-width: 1.9 !important;
            }
            body[data-icon-theme="soft-badge"] #topbar-logout-btn {
                background: #FFF1F2 !important;
                border: 1px solid #FECDD3 !important;
                color: #BE123C !important;
            }
            body[data-icon-theme="soft-badge"] #topbar-logout-btn:hover {
                background: #FFE4E6 !important;
                border-color: #FDA4AF !important;
            }

            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan,
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar {
                background: #F8FAFC !important;
                border-bottom: 1px solid #E2E8F0 !important;
            }
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-sep,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-sep,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-sep {
                border-left-color: #E2E8F0 !important;
            }
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-stack {
                border-right-color: #E2E8F0 !important;
            }
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-stack,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-stack {
                border-right-color: transparent !important;
            }
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-lbl,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn-sm,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-dd-caret {
                color: #1E293B !important;
            }
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-group-label {
                color: #64748B !important;
            }
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn:hover,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn-sm:hover {
                background: #FFFFFF !important;
                border-color: #CBD5E1 !important;
                color: #0F172A !important;
            }
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn.active,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn.open,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn-sm.open {
                background: #FFFFFF !important;
                border-color: #93C5FD !important;
                color: #1E3A8A !important;
                box-shadow: inset 0 -2px 0 #2563EB !important;
            }
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-lbl,
            body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active {
                color: #1E40AF !important;
                font-weight: 700 !important;
            }
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-ico,
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico,
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico {
                color: var(--rib-ico-color, #2563EB) !important;
                background: var(--rib-ico-soft, rgba(37, 99, 235, 0.13)) !important;
                border: 1px solid var(--rib-ico-border, rgba(37, 99, 235, 0.24)) !important;
                border-radius: 8px !important;
            }
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-ico-sm,
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm,
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm {
                color: var(--rib-ico-color, #2563EB) !important;
                background: var(--rib-ico-soft, rgba(37, 99, 235, 0.13)) !important;
                border: 1px solid var(--rib-ico-border, rgba(37, 99, 235, 0.24)) !important;
                border-radius: 4px !important;
            }
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-ico svg {
                width: 19px !important;
                height: 19px !important;
                stroke-width: 1.85 !important;
                color: inherit !important;
            }
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg {
                width: 17px !important;
                height: 17px !important;
                stroke-width: 1.85 !important;
                color: inherit !important;
            }
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon .ipos-rib-ico-sm svg,
            html body[data-icon-theme="soft-badge"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg {
                width: 10px !important;
                height: 10px !important;
                stroke-width: 1.9 !important;
                color: inherit !important;
            }
            /* Mobile ribbon bar (.ipos5-ribbon-bar) */
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-ribbon-sep {
                border-left-color: #E2E8F0 !important;
            }
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-lbl,
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-btn-sm {
                color: #1E293B !important;
            }
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-ribbon-grp-label {
                color: #64748B !important;
            }
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-btn.active,
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-btn-sm.active {
                background: #FFFFFF !important;
                border-color: #93C5FD !important;
                box-shadow: inset 0 -2px 0 #2563EB !important;
                color: #1E40AF !important;
            }
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-btn.active .ipos5-rib-lbl {
                color: #1E40AF !important;
            }
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-ico,
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-ico-sm {
                color: #4F46E5 !important;
                background: rgba(79, 70, 229, 0.13) !important;
                border: 1px solid rgba(79, 70, 229, 0.24) !important;
                border-radius: 7px !important;
            }
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-ico-sm {
                border-radius: 4px !important;
            }
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-ico svg,
            body[data-icon-theme="soft-badge"] .ipos5-ribbon-bar .ipos5-rib-ico-sm svg {
                stroke-width: 1.85 !important;
            }

            /* -----------------------------------------------------------------------
             * TEMA 4: BOLD KONTRAS TINGGI (Tegas & Jelas untuk Layar Jauh)
             * strokeWidth 2.5, warna primer kontras tinggi, aksen tombol aktif sangat jelas
             * ----------------------------------------------------------------------- */
            body[data-icon-theme="bold-kontras"] .ipos-sidebar,
            body[data-icon-theme="bold-kontras"] #navbar-menu-scroll {
                background: #FFFFFF !important;
                border-bottom: 1px solid #94A3B8 !important;
                color: #0F172A !important;
                box-shadow: none !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos-sidebar-item {
                color: #0F172A !important;
                font-weight: 700 !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos-sidebar-item:hover {
                background: #E2E8F0 !important;
                color: #000000 !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos-sidebar-item.active {
                background: #0F172A !important;
                color: #FFFFFF !important;
                border: 1px solid #0F172A !important;
                box-shadow: inset 0 -2px 0 #FACC15 !important;
                font-weight: 700 !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos-sidebar-item > i {
                color: var(--nav-ico-bold, #1D4ED8) !important;
                background: transparent !important;
                border: none !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos-sidebar-item.active > i {
                color: #FACC15 !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos-sidebar-item > i svg {
                width: 14px !important;
                height: 14px !important;
                stroke-width: 2.5 !important;
            }
            body[data-icon-theme="bold-kontras"] #topbar-logout-btn {
                background: #DC2626 !important;
                border: 1px solid #991B1B !important;
                color: #FFFFFF !important;
                font-weight: 700 !important;
            }
            body[data-icon-theme="bold-kontras"] #topbar-logout-btn:hover {
                background: #B91C1C !important;
            }

            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan,
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar {
                background: #FFFFFF !important;
                border-bottom: 1px solid #94A3B8 !important;
            }
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-sep,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-sep,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-sep {
                border-left-color: #94A3B8 !important;
            }
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-stack {
                border-right-color: #CBD5E1 !important;
            }
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-stack,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-stack {
                border-right-color: transparent !important;
            }
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-lbl,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn-sm,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-dd-caret {
                color: #0F172A !important;
                font-weight: 600 !important;
            }
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-group-label {
                color: #334155 !important;
                font-weight: 700 !important;
            }
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn:hover,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn-sm:hover {
                background: #EFF6FF !important;
                border-color: #1D4ED8 !important;
                color: #0F172A !important;
            }
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn.active,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn.open,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn-sm.open {
                background: #1D4ED8 !important;
                border-color: #1E3A8A !important;
                color: #FFFFFF !important;
                box-shadow: inset 0 -2px 0 #FACC15 !important;
            }
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-lbl,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-dd-caret,
            body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active .ipos-rib-dd-caret {
                color: #FFFFFF !important;
                font-weight: 700 !important;
            }
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-ico,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-ico-sm,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm {
                color: var(--rib-ico-bold, #1D4ED8) !important;
                background: transparent !important;
                border: none !important;
            }
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-ico,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn.open .ipos-rib-ico,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active .ipos-rib-ico-sm,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-btn-sm.open .ipos-rib-ico-sm,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.active .ipos-rib-ico,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.active .ipos-rib-ico-sm {
                color: #FEF08A !important;
            }
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-ico svg {
                width: 25px !important;
                height: 25px !important;
                stroke-width: 2.5 !important;
                color: inherit !important;
            }
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg {
                width: 23px !important;
                height: 23px !important;
                stroke-width: 2.5 !important;
                color: inherit !important;
            }
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon .ipos-rib-ico-sm svg,
            html body[data-icon-theme="bold-kontras"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg {
                width: 14px !important;
                height: 14px !important;
                stroke-width: 2.5 !important;
                color: inherit !important;
            }
            /* Mobile ribbon bar (.ipos5-ribbon-bar) */
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-ribbon-sep {
                border-left-color: #94A3B8 !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-lbl,
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-btn-sm {
                color: #0F172A !important;
                font-weight: 600 !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-ribbon-grp-label {
                color: #334155 !important;
                font-weight: 700 !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-btn.active,
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-btn-sm.active {
                background: #1D4ED8 !important;
                border-color: #1E3A8A !important;
                box-shadow: inset 0 -2px 0 #FACC15 !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-btn.active .ipos5-rib-lbl {
                color: #FFFFFF !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-ico,
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-ico-sm {
                color: #1D4ED8 !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-btn.active .ipos5-rib-ico,
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-btn-sm.active .ipos5-rib-ico-sm {
                color: #FEF08A !important;
            }
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-ico svg,
            body[data-icon-theme="bold-kontras"] .ipos5-ribbon-bar .ipos5-rib-ico-sm svg {
                stroke-width: 2.5 !important;
            }
        `;
    }

    function applyNavbarIcons(themeId) {
        const tId = normalizeThemeId(themeId || getTheme());
        const sw = getStrokeWidthForTheme(tId);
        const navIds = Object.keys(NAV_ICON_MAP);
        navIds.forEach(tabId => {
            const btn = document.getElementById('nav-' + tabId);
            if (!btn) return;
            const pal = CATEGORY_PALETTE[tabId] || CATEGORY_PALETTE.masterdata;
            btn.style.setProperty('--nav-ico-color', pal.color);
            btn.style.setProperty('--nav-ico-bold', pal.bold);
            btn.style.setProperty('--nav-ico-soft', pal.softBg);
            btn.style.setProperty('--nav-ico-border', pal.softBorder);

            let icoEl = btn.querySelector(':scope > i');
            if (!icoEl) {
                icoEl = document.createElement('i');
                btn.insertBefore(icoEl, btn.firstChild);
            }
            const sz = tId === 'soft-badge' ? 11 : (tId === 'bold-kontras' ? 14 : 13);
            icoEl.innerHTML = renderLucide(NAV_ICON_MAP[tabId], sz, sw);
        });
    }

    function applyThemeToDom(themeId) {
        const chosen = normalizeThemeId(themeId);
        injectStyles();
        const root = document.documentElement;
        const body = document.body;
        if (root) {
            root.setAttribute('data-icon-theme', chosen);
            VALID_THEME_IDS.forEach(id => root.classList.remove('erapos-icon-theme-' + id));
            root.classList.add('erapos-icon-theme-' + chosen);
        }
        if (body) {
            body.setAttribute('data-icon-theme', chosen);
            VALID_THEME_IDS.forEach(id => body.classList.remove('erapos-icon-theme-' + id));
            body.classList.add('erapos-icon-theme-' + chosen);
        }
        applyNavbarIcons(chosen);
        return chosen;
    }

    function setTheme(themeId, opts = {}) {
        const chosen = applyThemeToDom(themeId);
        try {
            localStorage.setItem(STORAGE_KEY, chosen);
        } catch (_) {}

        try {
            if (global.PengaturanStore && typeof global.PengaturanStore.ensureConfig === 'function') {
                const cfg = global.PengaturanStore.ensureConfig();
                cfg.tema.iconTheme = chosen;
            }
        } catch (_) {}

        if (typeof global.renderDesktopRibbon === 'function') {
            global.renderDesktopRibbon();
        }
        if (typeof global.renderMobileHomeMenuGrid === 'function') {
            global.renderMobileHomeMenuGrid();
        }
        if (!opts.skipActiveTabRefresh && global.activeSubState?.pengaturan === 'tema_ikon' && global.PengaturanModule?.renderPane) {
            global.PengaturanModule.renderPane('tema_ikon');
        }
        return chosen;
    }

    function init() {
        const saved = getTheme();
        applyThemeToDom(saved);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    global.IconThemeManager = {
        STORAGE_KEY,
        DEFAULT_THEME,
        THEMES,
        CATEGORY_PALETTE,
        NAV_ICON_MAP,
        normalizeThemeId,
        getTheme,
        getThemeMeta,
        getStrokeWidthForTheme,
        resolveLucideName,
        renderLucide,
        renderRibbonIcon,
        renderPrefixedIcon,
        getRibbonIconPalette,
        applyNavbarIcons,
        applyThemeToDom,
        setTheme,
        init
    };
})(window);
