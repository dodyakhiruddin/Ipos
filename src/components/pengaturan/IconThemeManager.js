/**
 * IconThemeManager - Pengelola tema ikon global EraPOS (Navbar Menu Utama & Pita Ribbon Submenu).
 * Menyimpan pilihan di localStorage ('erapos_icon_theme') dan menerapkan gaya Lucide + CSS state
 * tanpa mengubah struktur HTML, height, padding, maupun font-size navbar/ribbon.
 */
(function (global) {
    'use strict';

    const STORAGE_KEY = 'erapos_icon_theme';
    const MIGRATION_KEY = 'erapos_icon_theme_migrated_v2';
    const DEFAULT_THEME = 'ipos5-hijau';

    const THEMES = [
        {
            id: 'ipos5-hijau',
            name: 'IPOS 5 Soft Green',
            subtitle: 'Default — Klasik Desktop IPOS 5',
            description: 'Gaya desktop Windows IPOS 5 dengan tab bar hijau muda lembut (#DCECDC), pita ribbon & footer grup Soft Green (#E6F2E6), border #C2D6C2, garis aksen atas #1B5E20, dan ikon flat berwarna solid.',
            strokeWidth: 1.75,
            navBg: '#DCECDC',
            ribbonBg: '#E6F2E6',
            previewAccent: '#1B5E20'
        },
        {
            id: 'klasik-warna',
            name: 'Klasik Warna',
            subtitle: 'Gaya iPos 5 Clean Terang',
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
        },
        {
            id: 'hijau-tua-warna',
            name: 'Hijau Tua Warna',
            subtitle: 'Menyatu Hijau EraPOS + Ikon Cerah',
            description: 'Navbar menu utama dan pita ribbon menyatu penuh dalam warna hijau tua EraPOS (#1B5E20) dengan ikon Lucide berwarna cerah di dalam badge kotak semi-transparan.',
            strokeWidth: 1.85,
            navBg: '#1B5E20',
            ribbonBg: '#1B5E20',
            previewAccent: '#2E7D32'
        },
        {
            id: 'clean-hijau-terang',
            name: 'Clean Hijau Terang',
            subtitle: 'Header Hijau Tua + Ribbon Putih Adem',
            description: 'Bar header tetap hijau tua EraPOS (#1B5E20), dipadukan tab navbar & pita ribbon putih-abu lembut yang lega serta tombol submenu aktif hijau tua tegas.',
            strokeWidth: 1.8,
            navBg: '#F3F6F4',
            ribbonBg: '#FFFFFF',
            previewAccent: '#1B5E20'
        }
    ];

    const VALID_THEME_IDS = THEMES.map(t => t.id);

    // Warna kategori menu utama sesuai spesifikasi (termasuk varian cerah Tema 5 & terang-adem Tema 6)
    const CATEGORY_PALETTE = {
        masterdata:   { color: '#D97706', bold: '#B45309', bright: '#FCD34D', t6: '#D97706', softBg: 'rgba(217, 119, 6, 0.14)',  softBorder: 'rgba(217, 119, 6, 0.28)' },   // Amber
        pembelian:    { color: '#EA580C', bold: '#C2410C', bright: '#FDBA74', t6: '#EA580C', softBg: 'rgba(234, 88, 12, 0.14)',  softBorder: 'rgba(234, 88, 12, 0.28)' },   // Oranye
        kasir:        { color: '#16A34A', bold: '#15803D', bright: '#6EE7B7', t6: '#059669', softBg: 'rgba(22, 163, 74, 0.14)',  softBorder: 'rgba(22, 163, 74, 0.28)' },   // Hijau / Emerald
        cetakvoucher: { color: '#0891B2', bold: '#0E7490', bright: '#E2E8F0', t6: '#475569', softBg: 'rgba(8, 145, 178, 0.14)',  softBorder: 'rgba(8, 145, 178, 0.28)' },   // Cyan / Slate
        ppob:         { color: '#2563EB', bold: '#1D4ED8', bright: '#7DD3FC', t6: '#2563EB', softBg: 'rgba(37, 99, 235, 0.14)',  softBorder: 'rgba(37, 99, 235, 0.28)' },   // Biru / Sky
        servicehp:    { color: '#0D9488', bold: '#0F766E', bright: '#5EEAD4', t6: '#0D9488', softBg: 'rgba(13, 148, 136, 0.14)', softBorder: 'rgba(13, 148, 136, 0.28)' },  // Toska
        ppob_service: { color: '#2563EB', bold: '#1D4ED8', bright: '#7DD3FC', t6: '#2563EB', softBg: 'rgba(37, 99, 235, 0.14)',  softBorder: 'rgba(37, 99, 235, 0.28)' },   // Biru / Sky
        persediaan:   { color: '#A16207', bold: '#78350F', bright: '#FDE047', t6: '#B45309', softBg: 'rgba(161, 98, 7, 0.15)',  softBorder: 'rgba(161, 98, 7, 0.30)' },   // Cokelat Emas / Kuning Pasir
        sumberdana:   { color: '#059669', bold: '#047857', bright: '#6EE7B7', t6: '#059669', softBg: 'rgba(5, 150, 105, 0.14)',  softBorder: 'rgba(5, 150, 105, 0.28)' },  // Emerald
        akuntansi:    { color: '#4F46E5', bold: '#4338CA', bright: '#C7D2FE', t6: '#4F46E5', softBg: 'rgba(79, 70, 229, 0.14)',  softBorder: 'rgba(79, 70, 229, 0.28)' },  // Indigo
        laporan:      { color: '#E11D48', bold: '#BE123C', bright: '#FDA4AF', t6: '#E11D48', softBg: 'rgba(225, 29, 72, 0.14)',  softBorder: 'rgba(225, 29, 72, 0.28)' },  // Merah Koral / Rose
        pengaturan:   { color: '#475569', bold: '#1E293B', bright: '#E5E7EB', t6: '#4B5563', softBg: 'rgba(71, 85, 105, 0.13)',  softBorder: 'rgba(71, 85, 105, 0.26)' },  // Abu-abu
        petunjuk:     { color: '#65A30D', bold: '#4D7C0F', bright: '#D9F99D', t6: '#65A30D', softBg: 'rgba(101, 163, 13, 0.14)', softBorder: 'rgba(101, 163, 13, 0.28)' }   // Lime
    };

    const NAV_ICON_MAP = {
        masterdata:   'FolderOpen',
        pembelian:    'ShoppingCart',
        kasir:        'Banknote',
        cetakvoucher: 'Cog',
        ppob:         'Smartphone',
        servicehp:    'Wrench',
        ppob_service: 'Smartphone',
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
            transfer_beda_lokasi: 'Save',
            saldo_awal_item: 'ClipboardCheck',
            stok_opname: 'ClipboardList',
            serial_manajemen: 'Package',
            perbaikan_saldo: 'Settings',
            export_import: 'Save'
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
        },
        ps: {
            jasa_transfer_ppob: 'ArrowLeftRight',
            riwayat_transaksi: 'History',
            data_service: 'ClipboardList',
            terima_service: 'Smartphone',
            nota_service: 'Receipt'
        },
        pkt: {
            daftar_perakitan: 'ClipboardCheck',
            voucher_baru: 'Ticket',
            perdana_baru: 'Cpu'
        },
        rpt: {
            report_doc: 'FileText',
            master: 'FileText',
            pembelian: 'FileText',
            penjualan: 'FileText',
            perakitan: 'FileText',
            hutang: 'FileText',
            piutang: 'FileText',
            persediaan: 'FileText',
            daftar_perkiraan: 'FileText',
            kas: 'FileText',
            deposit: 'FileText',
            laba_jual: 'FileText',
            data_jurnal: 'FileText',
            buku_besar: 'FileText',
            keuangan: 'FileText',
            kas_akhir: 'FileText'
        }
    };

    const _svgCache = new Map();

    function normalizeThemeId(raw) {
        const val = String(raw || '').trim();
        return VALID_THEME_IDS.includes(val) ? val : DEFAULT_THEME;
    }

    function getTheme() {
        try {
            if (!localStorage.getItem(MIGRATION_KEY)) {
                localStorage.setItem(MIGRATION_KEY, '1');
                const prev = localStorage.getItem(STORAGE_KEY);
                if (!prev || prev === 'klasik-warna') {
                    localStorage.setItem(STORAGE_KEY, DEFAULT_THEME);
                    return DEFAULT_THEME;
                }
            }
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
        if (typeof ic === 'string' && ic.startsWith('md:') && global.MasterDataIcons && typeof global.MasterDataIcons.getIconSvg === 'function') {
            const flatSvg = global.MasterDataIcons.getIconSvg(ic.slice(3));
            if (flatSvg) return flatSvg;
        }
        if (typeof ic === 'string' && ic.startsWith('pb:') && global.PembelianIcons && typeof global.PembelianIcons.getIconSvg === 'function') {
            const flatSvg = global.PembelianIcons.getIconSvg(ic.slice(3));
            if (flatSvg) return flatSvg;
        }
        if (typeof ic === 'string' && ic.startsWith('pj:') && global.PenjualanIcons && typeof global.PenjualanIcons.getIconSvg === 'function') {
            const flatSvg = global.PenjualanIcons.getIconSvg(ic.slice(3));
            if (flatSvg) return flatSvg;
        }
        if (typeof ic === 'string' && ic.startsWith('prs:') && global.PersediaanIcons && typeof global.PersediaanIcons.getIconSvg === 'function') {
            const flatSvg = global.PersediaanIcons.getIconSvg(ic.slice(4));
            if (flatSvg) return flatSvg;
        }
        if (typeof ic === 'string' && ic.startsWith('acc:') && global.AkuntansiIcons && typeof global.AkuntansiIcons.getIconSvg === 'function') {
            const flatSvg = global.AkuntansiIcons.getIconSvg(ic.slice(4));
            if (flatSvg) return flatSvg;
        }
        if (typeof ic === 'string' && ic.startsWith('ps:') && global.PpobServiceIcons && typeof global.PpobServiceIcons.getIconSvg === 'function') {
            const flatSvg = global.PpobServiceIcons.getIconSvg(ic.slice(3));
            if (flatSvg) return flatSvg;
        }
        if (typeof ic === 'string' && ic.startsWith('pkt:') && global.PerakitanIcons && typeof global.PerakitanIcons.getIconSvg === 'function') {
            const flatSvg = global.PerakitanIcons.getIconSvg(ic.slice(4));
            if (flatSvg) return flatSvg;
        }
        if (typeof ic === 'string' && ic.startsWith('rpt:') && global.LaporanIcons && typeof global.LaporanIcons.getIconSvg === 'function') {
            const flatSvg = global.LaporanIcons.getIconSvg(ic.slice(4));
            if (flatSvg) return flatSvg;
        }
        if (typeof ic === 'string' && ic.startsWith('pgt:') && global.PengaturanIcons && typeof global.PengaturanIcons.getIconSvg === 'function') {
            const flatSvg = global.PengaturanIcons.getIconSvg(ic.slice(4));
            if (flatSvg) return flatSvg;
        }
        const tId = normalizeThemeId(themeId || getTheme());
        const sw = getStrokeWidthForTheme(tId);
        const isBadge = tId === 'soft-badge' || tId === 'hijau-tua-warna';
        const size = small ? (isBadge ? 11 : 15) : (isBadge ? 19 : 24);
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

    const BRIGHT_HEX_MAP = {
        '#1a73e8': '#93C5FD',
        '#2563eb': '#7DD3FC',
        '#0284c7': '#7DD3FC',
        '#0891b2': '#67E8F9',
        '#ea580c': '#FDBA74',
        '#d97706': '#FCD34D',
        '#a16207': '#FDE047',
        '#b45309': '#FCD34D',
        '#16a34a': '#6EE7B7',
        '#059669': '#6EE7B7',
        '#0d9488': '#5EEAD4',
        '#4f46e5': '#C7D2FE',
        '#7c3aed': '#D8B4FE',
        '#e11d48': '#FDA4AF',
        '#1e293b': '#E2E8F0',
        '#475569': '#E2E8F0',
        '#4b5563': '#E5E7EB',
        '#65a30d': '#D9F99D'
    };

    function getBrightHex(hex, fallback = '#FCD34D') {
        const k = String(hex || '').trim().toLowerCase();
        return BRIGHT_HEX_MAP[k] || fallback;
    }

    function getRibbonIconPalette(tabId, itemColor, itemLabel = '') {
        const catPal = CATEGORY_PALETTE[tabId];
        const base = (itemColor && itemColor !== '#FACC15' && itemColor !== '#fbbf24')
            ? itemColor
            : (catPal ? catPal.color : '#2563EB');
        const bright = getBrightHex(base, catPal ? catPal.bright : '#7DD3FC');

        const lbl = String(itemLabel || '').replace(/\s+/g, ' ').trim();
        let t6Color = base;
        let t6Bright = bright;
        if (/\b(terima|pesanan)\b/i.test(lbl)) {
            t6Color = '#D97706';   // text-amber-600
            t6Bright = '#FCD34D';  // text-amber-300
        } else if (/\b(nota|transaksi|kwitansi|kasir|penjualan)\b/i.test(lbl)) {
            t6Color = '#059669';   // text-emerald-600
            t6Bright = '#6EE7B7';  // text-emerald-300
        } else if (/\b(daftar|data)\b/i.test(lbl)) {
            t6Color = '#0284C7';   // text-sky-600
            t6Bright = '#7DD3FC';  // text-sky-300
        }

        return {
            color: base,
            bold: (itemColor && itemColor !== '#FACC15' && itemColor !== '#fbbf24') ? darkenHex(base) : (catPal ? catPal.bold : '#1E40AF'),
            softBg: hexToRgba(base, 0.14),
            softBorder: hexToRgba(base, 0.28),
            bright,
            t6Color,
            t6Bright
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
            .ipos-rib-grid-3 {
                display: grid;
                grid-template-rows: repeat(3, 22px);
                grid-auto-flow: column;
                column-gap: 8px;
                row-gap: 2px;
                align-self: center;
                flex-shrink: 0;
            }
            .ipos-rib-ico svg.ipos5-flat-svg {
                width: 28px !important;
                height: 28px !important;
            }
            .ipos-rib-ico svg.ipos5-flat-svg.ipos5-flat-person {
                width: 24px !important;
                height: 24px !important;
            }
            .ipos-rib-ico-sm svg.ipos5-flat-svg {
                width: 15px !important;
                height: 15px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-ico {
                width: 32px !important;
                height: 32px !important;
                background: transparent !important;
                border: none !important;
                box-shadow: none !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-ico svg.ipos5-flat-svg,
            html body #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-ico svg.ipos5-flat-pembelian {
                width: 32px !important;
                height: 32px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-ico {
                width: 36px !important;
                height: 36px !important;
                background: transparent !important;
                border: none !important;
                box-shadow: none !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-ico svg.ipos5-flat-svg,
            html body #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-ico svg.ipos5-flat-penjualan {
                width: 36px !important;
                height: 36px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico {
                width: 36px !important;
                height: 36px !important;
                background: transparent !important;
                border: none !important;
                box-shadow: none !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico svg.ipos5-flat-svg,
            html body #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico svg.ipos5-flat-persediaan {
                width: 36px !important;
                height: 36px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico-sm,
            html body #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico-sm svg.ipos5-flat-persediaan-sm {
                width: 16px !important;
                height: 16px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico {
                width: 36px !important;
                height: 36px !important;
                background: transparent !important;
                border: none !important;
                box-shadow: none !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico svg.ipos5-flat-svg,
            html body #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico svg.ipos5-flat-akuntansi {
                width: 36px !important;
                height: 36px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm,
            html body #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm svg.ipos5-flat-akuntansi-sm {
                width: 16px !important;
                height: 16px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-ico {
                width: 36px !important;
                height: 36px !important;
                background: transparent !important;
                border: none !important;
                box-shadow: none !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-ico svg.ipos5-flat-svg,
            html body #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-ico svg.ipos5-flat-ppob-service {
                width: 36px !important;
                height: 36px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-ico {
                width: 34px !important;
                height: 34px !important;
                background: transparent !important;
                border: none !important;
                box-shadow: none !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-ico svg.ipos5-flat-svg,
            html body #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-ico svg.ipos5-flat-perakitan {
                width: 34px !important;
                height: 34px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-ico {
                width: 32px !important;
                height: 32px !important;
                background: transparent !important;
                border: none !important;
                box-shadow: none !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-ico svg.ipos5-flat-svg,
            html body #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-ico svg.ipos5-flat-laporan {
                width: 32px !important;
                height: 32px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico {
                width: 32px !important;
                height: 32px !important;
                background: transparent !important;
                border: none !important;
                box-shadow: none !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg.ipos5-flat-svg,
            html body #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg.ipos5-flat-pengaturan {
                width: 32px !important;
                height: 32px !important;
            }
            html body #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm,
            html body #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg.ipos5-flat-pengaturan-sm {
                width: 16px !important;
                height: 16px !important;
            }

            /* -----------------------------------------------------------------------
             * TEMA 0: IPOS 5 SOFT GREEN (Default — Gaya Desktop Windows IPOS 5)
             * Garis aksen hijau 2px (#1B5E20), Tab Bar #DCECDC, Ribbon & Footer #E6F2E6
             * ----------------------------------------------------------------------- */
            body[data-icon-theme="ipos5-hijau"] #db-identity-top-strip {
                display: block !important;
                height: 2px !important;
                min-height: 2px !important;
                max-height: 2px !important;
                background: #1B5E20 !important;
                box-shadow: none !important;
                flex-shrink: 0 !important;
            }
            @media print {
                body[data-icon-theme="ipos5-hijau"] #db-identity-top-strip {
                    display: none !important;
                }
            }
            @media (min-width: 640px) {
                body[data-icon-theme="ipos5-hijau"] .ipos-sidebar {
                    background: linear-gradient(to top, #C2D6C2 0, #C2D6C2 1px, #DCECDC 1px, #DCECDC 100%) !important;
                    border-bottom: none !important;
                    height: 32px !important;
                    min-height: 32px !important;
                    max-height: 32px !important;
                    box-shadow: none !important;
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                }
                body[data-icon-theme="ipos5-hijau"] #navbar-menu-scroll {
                    background: transparent !important;
                    height: 32px !important;
                    min-height: 32px !important;
                    max-height: 32px !important;
                    display: flex !important;
                    align-items: flex-end !important;
                }
                body[data-icon-theme="ipos5-hijau"] .ipos-sidebar .space-y-0\.5 {
                    height: 32px !important;
                    padding: 0 8px !important;
                    gap: 2px !important;
                    display: flex !important;
                    align-items: flex-end !important;
                }
                body[data-icon-theme="ipos5-hijau"] #navbar-logout-wrap {
                    height: 32px !important;
                    padding: 0 8px 0 4px !important;
                    background: transparent !important;
                }
                body[data-icon-theme="ipos5-hijau"] .ipos-sidebar-item {
                    height: auto !important;
                    min-height: 0 !important;
                    padding: 6px 14px !important;
                    margin: 0 !important;
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                    font-size: 12px !important;
                    font-weight: 500 !important;
                    line-height: 1.2 !important;
                    color: #1B5E20 !important;
                    white-space: nowrap !important;
                    border: 1px solid transparent !important;
                    border-bottom: none !important;
                    border-radius: 4px 4px 0 0 !important;
                    background: transparent !important;
                    box-shadow: none !important;
                }
                body[data-icon-theme="ipos5-hijau"] .ipos-sidebar-item > i {
                    display: none !important;
                }
                body[data-icon-theme="ipos5-hijau"] .ipos-sidebar-item:hover {
                    background: rgba(27, 94, 32, 0.08) !important;
                    color: #0B4828 !important;
                }
                body[data-icon-theme="ipos5-hijau"] .ipos-sidebar-item.active {
                    background: #E6F2E6 !important;
                    color: #0B4828 !important;
                    font-weight: 700 !important;
                    border: 1px solid #C2D6C2 !important;
                    border-bottom: none !important;
                    border-radius: 4px 4px 0 0 !important;
                    box-shadow: none !important;
                    padding: 6px 14px 7px 14px !important;
                    margin-bottom: 0 !important;
                }
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan {
                    height: 88px !important;
                    min-height: 84px !important;
                    max-height: 88px !important;
                    padding: 0 4px !important;
                    gap: 0 !important;
                    display: flex !important;
                    align-items: stretch !important;
                }
            }
            @media (max-width: 639px) {
                body[data-icon-theme="ipos5-hijau"] #navbar-menu-scroll,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon {
                    display: none !important;
                }
            }
            body[data-icon-theme="ipos5-hijau"] #topbar-logout-btn {
                background: #FFF1F2 !important;
                border: 1px solid #FECDD3 !important;
                color: #BE123C !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
            }
            body[data-icon-theme="ipos5-hijau"] #topbar-logout-btn:hover {
                background: #DC2626 !important;
                border-color: #B91C1C !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon,
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi,
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan,
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar {
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                ) !important;
                border-top: none !important;
                border-bottom: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-group {
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                height: 100% !important;
                border-right: none !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-group-items {
                display: flex !important;
                align-items: stretch !important;
                gap: 3px !important;
                padding: 2px 6px 1px 6px !important;
                height: auto !important;
                flex: 1 1 auto !important;
                min-height: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-group-label {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                height: 18px !important;
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.1 !important;
                color: #4B5563 !important;
                text-align: center !important;
                padding: 0 6px !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-sep,
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-sep,
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: none !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 4px 0 !important;
                align-self: stretch !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-btn {
                width: auto !important;
                min-width: 54px !important;
                max-width: 92px !important;
                height: 100% !important;
                min-height: 0 !important;
                padding: 4px 5px 2px 5px !important;
                gap: 2px !important;
                box-sizing: border-box !important;
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: flex-start !important;
                border: 1px solid transparent !important;
                border-radius: 3px !important;
                background: transparent !important;
                color: #1F2937 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                line-height: 1.15 !important;
                text-align: center !important;
                white-space: nowrap !important;
                box-shadow: none !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-btn:hover {
                background: rgba(27, 94, 32, 0.10) !important;
                border: 1px solid #A7C7A7 !important;
                border-radius: 3px !important;
                color: #0B4828 !important;
                box-shadow: none !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-btn.active,
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-btn.open {
                background: rgba(27, 94, 32, 0.14) !important;
                border: 1px solid #86B386 !important;
                border-bottom: 2px solid #1B5E20 !important;
                color: #0B4828 !important;
                box-shadow: none !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-ico {
                width: 36px !important;
                height: 36px !important;
                background: transparent !important;
                border: none !important;
                color: #1B5E20 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                flex-shrink: 0 !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-ico svg.ipos5-flat-svg {
                width: 36px !important;
                height: 36px !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-ico svg.ipos5-flat-svg.ipos5-flat-person {
                width: 30px !important;
                height: 30px !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-ico svg:not(.ipos5-flat-svg) {
                width: 28px !important;
                height: 28px !important;
                stroke-width: 1.75 !important;
                color: inherit !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-lbl {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                font-weight: 400 !important;
                line-height: 1.15 !important;
                color: #1F2937 !important;
                text-align: center !important;
                white-space: nowrap !important;
                overflow: visible !important;
                display: block !important;
                -webkit-line-clamp: unset !important;
                -webkit-box-orient: initial !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-lbl {
                color: #0B4828 !important;
                font-weight: 600 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-grid-3,
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-stack {
                display: grid !important;
                grid-template-rows: repeat(3, 21px) !important;
                grid-auto-flow: column !important;
                column-gap: 8px !important;
                row-gap: 2px !important;
                align-self: center !important;
                border-right: none !important;
                padding: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-btn-sm {
                display: inline-flex !important;
                flex-direction: row !important;
                align-items: center !important;
                justify-content: flex-start !important;
                gap: 5px !important;
                height: 21px !important;
                min-height: 21px !important;
                padding: 0 4px !important;
                border: 1px solid transparent !important;
                border-radius: 3px !important;
                background: transparent !important;
                color: #1F2937 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                font-weight: 400 !important;
                line-height: 1.15 !important;
                white-space: nowrap !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-btn-sm:hover {
                background: rgba(27, 94, 32, 0.10) !important;
                border: 1px solid #A7C7A7 !important;
                border-radius: 3px !important;
                color: #0B4828 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-btn-sm.open {
                background: rgba(27, 94, 32, 0.14) !important;
                border: 1px solid #86B386 !important;
                border-bottom: 2px solid #1B5E20 !important;
                color: #0B4828 !important;
                box-shadow: none !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-ico-sm {
                width: 16px !important;
                height: 16px !important;
                background: transparent !important;
                border: none !important;
                color: #1B5E20 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                flex-shrink: 0 !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-ico-sm svg.ipos5-flat-svg {
                width: 16px !important;
                height: 16px !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-ico-sm svg:not(.ipos5-flat-svg) {
                width: 15px !important;
                height: 15px !important;
                stroke-width: 1.75 !important;
                color: inherit !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon .ipos-rib-dd-caret {
                font-size: 8px !important;
                color: #1F2937 !important;
                opacity: 0.9 !important;
                line-height: 1 !important;
                margin-left: 2px !important;
            }
            /* Pembelian Ribbon: Soft Green (#E6F2E6) + pemisah #C2D6C2 + footer grup (#4B5563) */
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian {
                height: 88px !important;
                min-height: 84px !important;
                max-height: 88px !important;
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                ) !important;
                border-top: none !important;
                border-bottom: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                display: flex !important;
                align-items: stretch !important;
                padding: 0 4px !important;
                gap: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-group {
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                height: 100% !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-group-items {
                display: flex !important;
                align-items: stretch !important;
                gap: 4px !important;
                padding: 2px 8px 1px 8px !important;
                height: auto !important;
                flex: 1 1 auto !important;
                min-height: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-group-label {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                height: 18px !important;
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.1 !important;
                color: #4B5563 !important;
                text-align: center !important;
                padding: 0 8px !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: none !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 4px 0 !important;
                align-self: stretch !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-btn {
                width: auto !important;
                min-width: 72px !important;
                max-width: none !important;
                height: 100% !important;
                padding: 3px 8px 2px 8px !important;
                gap: 3px !important;
                justify-content: flex-start !important;
                align-items: center !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-ico,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-ico svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-ico svg.ipos5-flat-pembelian {
                width: 32px !important;
                height: 32px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian .ipos-rib-lbl {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
                text-align: center !important;
                white-space: nowrap !important;
            }
            /* Penjualan Ribbon: Soft Green (#E6F2E6) + pemisah #C2D6C2 + footer grup (#4B5563) + ikon 36x36 */
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan {
                height: 88px !important;
                min-height: 84px !important;
                max-height: 88px !important;
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                ) !important;
                border-top: none !important;
                border-bottom: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                display: flex !important;
                align-items: stretch !important;
                padding: 0 4px !important;
                gap: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-group {
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                height: 100% !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-group-items {
                display: flex !important;
                align-items: stretch !important;
                gap: 2px !important;
                padding: 2px 6px 1px 6px !important;
                height: auto !important;
                flex: 1 1 auto !important;
                min-height: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-group-label {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                height: 18px !important;
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.1 !important;
                color: #4B5563 !important;
                text-align: center !important;
                padding: 0 8px !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: none !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 4px 0 !important;
                align-self: stretch !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-btn {
                width: auto !important;
                min-width: 56px !important;
                max-width: none !important;
                height: 100% !important;
                padding: 4px 6px !important;
                gap: 2px !important;
                justify-content: flex-start !important;
                align-items: center !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-ico,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-ico svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-ico svg.ipos5-flat-penjualan {
                width: 36px !important;
                height: 36px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan .ipos-rib-lbl {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
                text-align: center !important;
                white-space: nowrap !important;
            }
            /* Persediaan Ribbon: Soft Green (#E6F2E6) + label grup (#4B5563) + ikon 36x36 & 16x16 */
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan {
                height: 88px !important;
                min-height: 84px !important;
                max-height: 88px !important;
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                ) !important;
                border-top: none !important;
                border-bottom: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                display: flex !important;
                align-items: stretch !important;
                padding: 0 4px !important;
                gap: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-group {
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                height: 100% !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-group-items {
                display: flex !important;
                align-items: stretch !important;
                gap: 2px !important;
                padding: 2px 6px 1px 6px !important;
                height: auto !important;
                flex: 1 1 auto !important;
                min-height: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-group-label {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                height: 18px !important;
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.1 !important;
                color: #4B5563 !important;
                text-align: center !important;
                padding: 0 8px !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: none !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 4px 0 !important;
                align-self: stretch !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-subsep {
                display: block !important;
                width: 0 !important;
                height: 54px !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 0 3px !important;
                align-self: center !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-btn {
                width: auto !important;
                min-width: 60px !important;
                max-width: none !important;
                height: 100% !important;
                padding: 4px 6px !important;
                gap: 2px !important;
                justify-content: flex-start !important;
                align-items: center !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico svg.ipos5-flat-persediaan {
                width: 36px !important;
                height: 36px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-lbl {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                font-weight: 400 !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
                text-align: center !important;
                white-space: nowrap !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-grid-3 {
                display: grid !important;
                grid-template-rows: repeat(3, 21px) !important;
                grid-auto-flow: column !important;
                row-gap: 2px !important;
                column-gap: 8px !important;
                align-self: center !important;
                padding: 0 6px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-btn-sm {
                height: 21px !important;
                min-height: 21px !important;
                padding: 0 5px !important;
                gap: 6px !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico-sm,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico-sm svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan .ipos-rib-ico-sm svg.ipos5-flat-persediaan-sm {
                width: 16px !important;
                height: 16px !important;
            }
            /* Akuntansi Ribbon: Soft Green (#E6F2E6) + label grup (#4B5563) + ikon 36x36 & 16x16 */
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi {
                height: 88px !important;
                min-height: 84px !important;
                max-height: 88px !important;
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                ) !important;
                border-top: none !important;
                border-bottom: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                display: flex !important;
                align-items: stretch !important;
                padding: 0 4px !important;
                gap: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-group {
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                height: 100% !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-group-items {
                display: flex !important;
                align-items: stretch !important;
                gap: 2px !important;
                padding: 2px 6px 1px 6px !important;
                height: auto !important;
                flex: 1 1 auto !important;
                min-height: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-group-label {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                height: 18px !important;
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.1 !important;
                color: #4B5563 !important;
                text-align: center !important;
                padding: 0 8px !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: none !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 4px 0 !important;
                align-self: stretch !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn {
                width: auto !important;
                min-width: 58px !important;
                max-width: none !important;
                height: 100% !important;
                padding: 4px 6px !important;
                gap: 2px !important;
                justify-content: flex-start !important;
                align-items: center !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico svg.ipos5-flat-akuntansi {
                width: 36px !important;
                height: 36px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-lbl {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                font-weight: 400 !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
                text-align: center !important;
                white-space: nowrap !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn.active .ipos-rib-lbl {
                color: #0B4828 !important;
                font-weight: 600 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-grid-3 {
                display: grid !important;
                grid-template-rows: repeat(3, 21px) !important;
                grid-auto-flow: column !important;
                row-gap: 2px !important;
                column-gap: 10px !important;
                align-self: center !important;
                padding: 0 6px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn-sm {
                height: 21px !important;
                min-height: 21px !important;
                padding: 0 5px !important;
                gap: 6px !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
                justify-content: flex-start !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm svg.ipos5-flat-akuntansi-sm {
                width: 16px !important;
                height: 16px !important;
            }
            /* PPOB & Service Ribbon: Soft Green (#E6F2E6) + label grup (#4B5563) + ikon 36x36 */
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service {
                height: 88px !important;
                min-height: 84px !important;
                max-height: 88px !important;
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                ) !important;
                border-top: none !important;
                border-bottom: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                display: flex !important;
                align-items: stretch !important;
                padding: 0 4px !important;
                gap: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-group {
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                height: 100% !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-group-items {
                display: flex !important;
                align-items: stretch !important;
                gap: 2px !important;
                padding: 2px 6px 1px 6px !important;
                height: auto !important;
                flex: 1 1 auto !important;
                min-height: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-group-label {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                height: 18px !important;
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                border-radius: 0 !important;
                margin: 0 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.1 !important;
                color: #4B5563 !important;
                text-align: center !important;
                padding: 0 8px !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: none !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 4px 0 !important;
                align-self: stretch !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-btn {
                width: auto !important;
                min-width: 62px !important;
                max-width: none !important;
                height: 100% !important;
                padding: 4px 6px !important;
                gap: 2px !important;
                justify-content: flex-start !important;
                align-items: center !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-ico,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-ico svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-ico svg.ipos5-flat-ppob-service {
                width: 36px !important;
                height: 36px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-lbl {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                font-weight: 400 !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
                text-align: center !important;
                white-space: nowrap !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service .ipos-rib-btn.active .ipos-rib-lbl {
                color: #0B4828 !important;
                font-weight: 600 !important;
            }
            /* Perakitan Ribbon: Soft Green (#E6F2E6) + Custom SVG Berwarna 34x34 + label grup footer (#4B5563) */
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan {
                height: 88px !important;
                min-height: 84px !important;
                max-height: 88px !important;
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                ) !important;
                border-top: none !important;
                border-bottom: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                display: flex !important;
                align-items: stretch !important;
                padding: 0 4px !important;
                gap: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-group {
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                height: 100% !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-group-items {
                display: flex !important;
                align-items: stretch !important;
                gap: 4px !important;
                padding: 2px 6px 1px 6px !important;
                height: auto !important;
                flex: 1 1 auto !important;
                min-height: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-group-label {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                height: 18px !important;
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.1 !important;
                color: #4B5563 !important;
                text-align: center !important;
                padding: 0 8px !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: none !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 4px 0 !important;
                align-self: stretch !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-btn {
                width: auto !important;
                min-width: 82px !important;
                max-width: none !important;
                height: 100% !important;
                min-height: 0 !important;
                padding: 4px 8px 2px 8px !important;
                gap: 2px !important;
                justify-content: flex-start !important;
                align-items: center !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-ico,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-ico svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-ico svg.ipos5-flat-perakitan {
                width: 34px !important;
                height: 34px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-lbl {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                font-weight: 400 !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
                text-align: center !important;
                white-space: nowrap !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan .ipos-rib-btn.active .ipos-rib-lbl {
                color: #0B4828 !important;
                font-weight: 600 !important;
            }
            /* Laporan Ribbon: Soft Green (#E6F2E6) + ikon dokumen 32x32 dirapatkan + label grup footer (#4B5563) */
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan {
                height: 88px !important;
                min-height: 84px !important;
                max-height: 88px !important;
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                ) !important;
                border-top: none !important;
                border-bottom: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                display: flex !important;
                align-items: stretch !important;
                padding: 0 4px !important;
                gap: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-group {
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                height: 100% !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-group-items {
                display: flex !important;
                align-items: stretch !important;
                gap: 2px !important;
                padding: 2px 4px 1px 4px !important;
                height: auto !important;
                flex: 1 1 auto !important;
                min-height: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-group-label {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                height: 18px !important;
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.1 !important;
                color: #4B5563 !important;
                text-align: center !important;
                padding: 0 4px !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: none !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 4px 0 !important;
                align-self: stretch !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-btn {
                width: auto !important;
                min-width: 58px !important;
                max-width: none !important;
                height: 100% !important;
                min-height: 0 !important;
                padding: 4px 4px !important;
                gap: 2px !important;
                justify-content: flex-start !important;
                align-items: center !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-ico,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-ico svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-ico svg.ipos5-flat-laporan {
                width: 32px !important;
                height: 32px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-lbl {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                font-weight: 400 !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
                text-align: center !important;
                white-space: nowrap !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-btn.active .ipos-rib-lbl {
                color: #0B4828 !important;
                font-weight: 600 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan .ipos-rib-dd-caret-below {
                display: inline-block !important;
                margin-left: 0 !important;
                margin-top: 1px !important;
                font-size: 8px !important;
                line-height: 1 !important;
                color: #1F2937 !important;
            }
            /* Pengaturan Ribbon: Soft Green (#E6F2E6) + ikon solid 32x32 & 16x16 + label grup footer (#4B5563) */
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan {
                height: 88px !important;
                min-height: 84px !important;
                max-height: 88px !important;
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                ) !important;
                border-top: none !important;
                border-bottom: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                display: flex !important;
                align-items: stretch !important;
                padding: 0 4px !important;
                gap: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-group {
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                height: 100% !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-group-items {
                display: flex !important;
                align-items: stretch !important;
                gap: 2px !important;
                padding: 2px 6px 1px 6px !important;
                height: auto !important;
                flex: 1 1 auto !important;
                min-height: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-group-label {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
                height: 18px !important;
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.1 !important;
                color: #4B5563 !important;
                text-align: center !important;
                padding: 0 6px !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: none !important;
                border-right: 1px solid #C2D6C2 !important;
                margin: 4px 0 !important;
                align-self: stretch !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn {
                width: auto !important;
                min-width: 56px !important;
                max-width: none !important;
                height: 100% !important;
                min-height: 0 !important;
                padding: 4px 4px !important;
                gap: 2px !important;
                justify-content: flex-start !important;
                align-items: center !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg.ipos5-flat-pengaturan {
                width: 32px !important;
                height: 32px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-lbl {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                font-weight: 400 !important;
                color: #1F2937 !important;
                line-height: 1.15 !important;
                text-align: center !important;
                white-space: nowrap !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.active .ipos-rib-lbl {
                color: #0B4828 !important;
                font-weight: 600 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-dd-caret,
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-dd-caret-below {
                font-size: 8px !important;
                line-height: 1 !important;
                color: #1F2937 !important;
                opacity: 0.95 !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-dd-caret-below {
                display: inline-block !important;
                margin-left: 0 !important;
                margin-top: 1px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-grid-3 {
                display: grid !important;
                grid-template-rows: repeat(3, 20px) !important;
                grid-auto-flow: column !important;
                row-gap: 1px !important;
                column-gap: 6px !important;
                align-self: center !important;
                padding: 0 2px !important;
            }
            body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm {
                display: inline-flex !important;
                flex-direction: row !important;
                align-items: center !important;
                justify-content: flex-start !important;
                gap: 4px !important;
                height: 20px !important;
                min-height: 20px !important;
                padding: 0 4px !important;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
                font-size: 11px !important;
                font-weight: 400 !important;
                line-height: 1.15 !important;
                color: #1F2937 !important;
                white-space: nowrap !important;
            }
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg.ipos5-flat-svg,
            html body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg.ipos5-flat-pengaturan-sm {
                width: 16px !important;
                height: 16px !important;
            }
            @media (max-width: 639px) {
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pembelian,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-penjualan,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-persediaan,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-ppob-service,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-perakitan,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-laporan,
                body[data-icon-theme="ipos5-hijau"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan {
                    display: none !important;
                }
            }
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-ribbon-sep {
                border-left-color: #C2D6C2 !important;
                border-right-color: #C2D6C2 !important;
            }
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-rib-lbl,
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-rib-btn-sm {
                color: #1F2937 !important;
            }
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-ribbon-grp-label {
                background: #E6F2E6 !important;
                border-top: 1px solid #C2D6C2 !important;
                color: #4B5563 !important;
            }
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-rib-btn:hover,
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-rib-btn-sm:hover {
                background: rgba(27, 94, 32, 0.10) !important;
                border: 1px solid #A7C7A7 !important;
                color: #0B4828 !important;
            }
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-rib-btn.active,
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-rib-btn-sm.active {
                background: rgba(27, 94, 32, 0.14) !important;
                border: 1px solid #86B386 !important;
                border-bottom: 2px solid #1B5E20 !important;
                color: #0B4828 !important;
            }
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-rib-ico,
            body[data-icon-theme="ipos5-hijau"] .ipos5-ribbon-bar .ipos5-rib-ico-sm {
                color: #1B5E20 !important;
            }

            /* -----------------------------------------------------------------------
             * TEMA 1: KLASIK WARNA (Gaya iPos 5 Clean Terang)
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
                background: rgba(15, 41, 26, 0.04) !important;
                border-top-color: #D3DFD8 !important;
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
                background: rgba(15, 23, 42, 0.04) !important;
                border-top-color: #E2E8F0 !important;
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
                background: rgba(15, 23, 42, 0.06) !important;
                border-top-color: #CBD5E1 !important;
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

            /* -----------------------------------------------------------------------
             * TEMA 5: HIJAU TUA WARNA (Emerald Full Color)
             * Navbar & Ribbon menyatu penuh (#1B5E20), tab aktif #2E7D32, ikon cerah + badge bg-white/10
             * ----------------------------------------------------------------------- */
            body[data-icon-theme="hijau-tua-warna"] .ipos-sidebar,
            body[data-icon-theme="hijau-tua-warna"] #navbar-menu-scroll {
                background: #1B5E20 !important;
                border-bottom: 1px solid rgba(255, 255, 255, 0.10) !important;
                color: #FFFFFF !important;
                box-shadow: none !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos-sidebar-item {
                color: #E2E8F0 !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos-sidebar-item:hover {
                background: rgba(46, 125, 50, 0.65) !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos-sidebar-item.active {
                background: #2E7D32 !important;
                color: #FFFFFF !important;
                border: 1px solid rgba(255, 255, 255, 0.24) !important;
                box-shadow: inset 0 -2px 0 #86EFAC !important;
                font-weight: 600 !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos-sidebar-item > i {
                color: var(--nav-ico-bright, #FCD34D) !important;
                background: transparent !important;
                border: none !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos-sidebar-item > i svg {
                width: 13px !important;
                height: 13px !important;
                stroke-width: 1.85 !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #topbar-logout-btn {
                background: rgba(255, 255, 255, 0.12) !important;
                border: 1px solid rgba(254, 205, 211, 0.45) !important;
                color: #FFE4E6 !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #topbar-logout-btn:hover {
                background: #DC2626 !important;
                border-color: #FCA5A5 !important;
                color: #FFFFFF !important;
            }

            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan,
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar {
                background: #1B5E20 !important;
                border-bottom: 1px solid #144718 !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-sep,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-sep,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-sep {
                border-left-color: rgba(255, 255, 255, 0.16) !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-stack {
                border-right-color: rgba(255, 255, 255, 0.14) !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-stack,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-stack {
                border-right-color: transparent !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-lbl,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-dd-caret {
                color: #E2E8F0 !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-group-label {
                color: rgba(226, 232, 240, 0.80) !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn:hover,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm:hover {
                background: rgba(46, 125, 50, 0.65) !important;
                border-color: rgba(255, 255, 255, 0.18) !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn:hover .ipos-rib-lbl,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm:hover {
                color: #FFFFFF !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn.active,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn.open,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm.open {
                background: #2E7D32 !important;
                border-color: rgba(255, 255, 255, 0.24) !important;
                color: #FFFFFF !important;
                box-shadow: inset 0 -2px 0 #86EFAC !important;
            }
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-lbl,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-dd-caret,
            body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active .ipos-rib-dd-caret {
                color: #FFFFFF !important;
                font-weight: 600 !important;
            }
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-ico,
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico,
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico {
                color: var(--rib-ico-bright, #FCD34D) !important;
                background: rgba(255, 255, 255, 0.10) !important;
                border: 1px solid rgba(255, 255, 255, 0.16) !important;
                border-radius: 8px !important;
            }
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-ico-sm,
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm,
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm {
                color: var(--rib-ico-bright, #FCD34D) !important;
                background: rgba(255, 255, 255, 0.10) !important;
                border: 1px solid rgba(255, 255, 255, 0.14) !important;
                border-radius: 4px !important;
            }
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-ico svg {
                width: 19px !important;
                height: 19px !important;
                stroke-width: 1.85 !important;
                color: inherit !important;
            }
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg {
                width: 17px !important;
                height: 17px !important;
                stroke-width: 1.85 !important;
                color: inherit !important;
            }
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon .ipos-rib-ico-sm svg,
            html body[data-icon-theme="hijau-tua-warna"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg {
                width: 10px !important;
                height: 10px !important;
                stroke-width: 1.9 !important;
                color: inherit !important;
            }
            /* Mobile ribbon bar (.ipos5-ribbon-bar) */
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-ribbon-sep {
                border-left-color: rgba(255, 255, 255, 0.16) !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-lbl,
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-btn-sm {
                color: #E2E8F0 !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-ribbon-grp-label {
                color: rgba(226, 232, 240, 0.80) !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-btn.active,
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-btn-sm.active {
                background: #2E7D32 !important;
                border-color: rgba(255, 255, 255, 0.24) !important;
                box-shadow: inset 0 -2px 0 #86EFAC !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-btn.active .ipos5-rib-lbl {
                color: #FFFFFF !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-ico,
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-ico-sm {
                color: #C7D2FE !important;
                background: rgba(255, 255, 255, 0.10) !important;
                border: 1px solid rgba(255, 255, 255, 0.16) !important;
                border-radius: 7px !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-ico-sm {
                border-radius: 4px !important;
            }
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-ico svg,
            body[data-icon-theme="hijau-tua-warna"] .ipos5-ribbon-bar .ipos5-rib-ico-sm svg {
                stroke-width: 1.85 !important;
            }

            /* -----------------------------------------------------------------------
             * TEMA 6: CLEAN HIJAU TERANG (iPos 5 Soft)
             * Bar header atas tetap #1B5E20, Navbar #F3F6F4 + Ribbon #FFFFFF,
             * Tab utama aktif putih menyatu ke ribbon, tombol submenu aktif #1B5E20 rounded-md
             * ----------------------------------------------------------------------- */
            body[data-icon-theme="clean-hijau-terang"] .ipos-topbar,
            body[data-icon-theme="clean-hijau-terang"] .ipos-panel-header,
            body[data-icon-theme="clean-hijau-terang"] .ipos-fulltab-header,
            body[data-icon-theme="clean-hijau-terang"] .ipos5-pgt-root > div:first-child,
            body[data-icon-theme="clean-hijau-terang"] #app-status-footer {
                background: #1B5E20 !important;
                border-color: #144718 !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos-sidebar,
            body[data-icon-theme="clean-hijau-terang"] #navbar-menu-scroll {
                background: #F3F6F4 !important;
                border-bottom: 1px solid rgba(6, 78, 59, 0.10) !important;
                color: #1E2923 !important;
                box-shadow: none !important;
            }
            @media (max-width: 639px) {
                body[data-icon-theme="clean-hijau-terang"] .ipos-sidebar {
                    background: #1B5E20 !important;
                    border-bottom: 1px solid #144718 !important;
                    color: #FFFFFF !important;
                }
                body[data-icon-theme="clean-hijau-terang"] #topbar-logout-btn {
                    background: rgba(255, 255, 255, 0.14) !important;
                    border: 1px solid rgba(254, 205, 211, 0.45) !important;
                    color: #FFE4E6 !important;
                }
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos-sidebar-item {
                color: #334155 !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos-sidebar-item:hover {
                background: rgba(27, 94, 32, 0.07) !important;
                color: #1B5E20 !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos-sidebar-item.active {
                background: #FFFFFF !important;
                color: #1B5E20 !important;
                border-top: 1px solid #D1D5DB !important;
                border-left: 1px solid #D1D5DB !important;
                border-right: 1px solid #D1D5DB !important;
                border-bottom: 1px solid #FFFFFF !important;
                box-shadow: none !important;
                font-weight: 700 !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos-sidebar-item > i {
                color: var(--nav-ico-t6, #D97706) !important;
                background: transparent !important;
                border: none !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos-sidebar-item > i svg {
                width: 13px !important;
                height: 13px !important;
                stroke-width: 1.8 !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #topbar-logout-btn {
                background: #FFF1F2 !important;
                border: 1px solid #FECDD3 !important;
                color: #BE123C !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #topbar-logout-btn:hover {
                background: #FFE4E6 !important;
                border-color: #FDA4AF !important;
                color: #9F1239 !important;
            }

            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan,
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar {
                background: #FFFFFF !important;
                border-bottom: 1px solid rgba(6, 78, 59, 0.10) !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-sep,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-sep,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-sep {
                border-left-color: rgba(6, 78, 59, 0.12) !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-stack {
                border-right-color: rgba(6, 78, 59, 0.09) !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-stack,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-stack {
                border-right-color: transparent !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-lbl,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn-sm,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-dd-caret {
                color: #1E293B !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-group-label {
                background: rgba(15, 23, 42, 0.04) !important;
                border-top-color: #E2E8F0 !important;
                color: #64748B !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn:hover,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn-sm:hover {
                background: #ECFDF5 !important;
                border-color: #A7F3D0 !important;
                border-radius: 6px !important;
                color: #1B5E20 !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn:hover .ipos-rib-lbl,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn-sm:hover {
                color: #1B5E20 !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn.active,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn.open,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn-sm.open,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.active,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.open,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.active,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.open,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn.active,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn-sm.active {
                background: #1B5E20 !important;
                border-color: #144718 !important;
                border-radius: 6px !important;
                color: #FFFFFF !important;
                box-shadow: none !important;
            }
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-lbl,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-dd-caret,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active .ipos-rib-dd-caret,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.active .ipos-rib-lbl,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.active,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn.active .ipos-rib-lbl,
            body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn-sm.active {
                color: #FFFFFF !important;
                font-weight: 600 !important;
            }
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-ico,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-ico-sm,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-ico-sm {
                color: var(--rib-ico-t6, #0284C7) !important;
                background: transparent !important;
                border: none !important;
            }
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn.active .ipos-rib-ico,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn.open .ipos-rib-ico,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn-sm.active .ipos-rib-ico-sm,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-btn-sm.open .ipos-rib-ico-sm,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.active .ipos-rib-ico,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.open .ipos-rib-ico,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.active .ipos-rib-ico-sm,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.open .ipos-rib-ico-sm,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn.active .ipos-rib-ico,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-classic-akuntansi .ipos-rib-btn-sm.active .ipos-rib-ico-sm {
                color: var(--rib-ico-t6-bright, #7DD3FC) !important;
            }
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-ico svg,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg {
                width: 24px !important;
                height: 24px !important;
                stroke-width: 1.8 !important;
                color: inherit !important;
            }
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon .ipos-rib-ico-sm svg,
            html body[data-icon-theme="clean-hijau-terang"] #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg {
                width: 14px !important;
                height: 14px !important;
                stroke-width: 1.8 !important;
                color: inherit !important;
            }
            /* Mobile ribbon bar (.ipos5-ribbon-bar) */
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-ribbon-sep {
                border-left-color: rgba(6, 78, 59, 0.12) !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-lbl,
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-btn-sm {
                color: #1E293B !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-ribbon-grp-label {
                color: #64748B !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-btn.active,
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-btn-sm.active {
                background: #1B5E20 !important;
                border-color: #144718 !important;
                border-radius: 6px !important;
                box-shadow: none !important;
                color: #FFFFFF !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-btn.active .ipos5-rib-lbl {
                color: #FFFFFF !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-ico,
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-ico-sm {
                color: #4F46E5 !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-btn.active .ipos5-rib-ico,
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-btn-sm.active .ipos5-rib-ico-sm {
                color: #A5B4FC !important;
            }
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-ico svg,
            body[data-icon-theme="clean-hijau-terang"] .ipos5-ribbon-bar .ipos5-rib-ico-sm svg {
                stroke-width: 1.8 !important;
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
            btn.style.setProperty('--nav-ico-bright', pal.bright || '#FCD34D');
            btn.style.setProperty('--nav-ico-t6', pal.t6 || pal.color);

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
                const prevTheme = cfg.tema.iconTheme;
                cfg.tema.iconTheme = chosen;
                if (!opts.skipPersist && prevTheme !== chosen && typeof global.saveAppState === 'function') {
                    Promise.resolve(global.saveAppState()).catch(() => {});
                }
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
