/**
 * PengaturanRibbon - Ribbon Microsoft Office UI (Hijau Tua #144524 & Kuning Emas #FACC15)
 * KHUSUS untuk tab utama "Pengaturan". Tidak mengubah tab menu utama lainnya.
 * Tidak mengandung menu atau field yang berkaitan dengan Sales.
 */
(function (global) {
    'use strict';

    const ICONS = {
        data_user: `
            <svg viewBox="0 0 36 36" width="28" height="28" class="w-7 h-7" aria-hidden="true">
                <circle cx="15" cy="11.5" r="5" fill="rgba(250,204,21,0.18)" stroke="#FACC15" stroke-width="1.6"/>
                <path d="M6 28c0-4.6 4-7.8 9-7.8s9 3.2 9 7.8" fill="rgba(250,204,21,0.14)" stroke="#FACC15" stroke-width="1.6" stroke-linecap="round"/>
                <circle cx="26" cy="13.5" r="3.4" fill="none" stroke="#FDE047" stroke-width="1.4"/>
                <path d="M23.5 27.5h7c0-3.2-2-5.4-4.8-5.8" fill="none" stroke="#FDE047" stroke-width="1.4" stroke-linecap="round"/>
            </svg>`,
        data_perusahaan: `
            <svg viewBox="0 0 36 36" width="28" height="28" class="w-7 h-7" aria-hidden="true">
                <path d="M5 13L7.5 6h21L31 13" fill="rgba(250,204,21,0.18)" stroke="#FACC15" stroke-width="1.6" stroke-linejoin="round"/>
                <path d="M5 13c0 2 1.6 3.5 3.6 3.5s3.6-1.5 3.6-3.5c0 2 1.6 3.5 3.6 3.5s3.6-1.5 3.6-3.5c0 2 1.6 3.5 3.6 3.5s3.6-1.5 3.6-3.5c0 2 1.6 3.5 3.6 3.5s3.6-1.5 3.6-3.5" fill="none" stroke="#FACC15" stroke-width="1.5"/>
                <path d="M7 16.5V30h22V16.5" fill="rgba(250,204,21,0.1)" stroke="#FACC15" stroke-width="1.6" stroke-linejoin="round"/>
                <rect x="14.5" y="21" width="7" height="9" fill="#FACC15" opacity="0.85"/>
            </svg>`,
        pengaturan_umum: `
            <svg viewBox="0 0 36 36" width="28" height="28" class="w-7 h-7" aria-hidden="true">
                <path fill="rgba(250,204,21,0.2)" stroke="#FACC15" stroke-width="1.6" d="M15.4 4.5h5.2l.7 3.6c.8.3 1.6.6 2.3 1l3.1-2 3.6 3.6-2 3.1c.4.7.7 1.5 1 2.3l3.6.7v5.2l-3.6.7c-.3.8-.6 1.6-1 2.3l2 3.1-3.6 3.6-3.1-2c-.7.4-1.5.7-2.3 1l-.7 3.6h-5.2l-.7-3.6c-.8-.3-1.6-.6-2.3-1l-3.1 2-3.6-3.6 2-3.1c-.4-.7-.7-1.5-1-2.3l-3.6-.7v-5.2l3.6-.7c.3-.8.6-1.6 1-2.3l-2-3.1 3.6-3.6 3.1 2c.7-.4 1.5-.7 2.3-1l.7-3.6z"/>
                <circle cx="18" cy="18" r="5" fill="#144524" stroke="#FDE047" stroke-width="1.6"/>
            </svg>`,
        import_excel: `
            <svg viewBox="0 0 36 36" width="28" height="28" class="w-7 h-7" aria-hidden="true">
                <path d="M10 4h12l7 7v21H10a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="rgba(250,204,21,0.14)" stroke="#FACC15" stroke-width="1.6" stroke-linejoin="round"/>
                <path d="M22 4v7h7" fill="none" stroke="#FACC15" stroke-width="1.5" stroke-linejoin="round"/>
                <path d="M15 16l6 8M21 16l-6 8" stroke="#FDE047" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M3 20h7.5v-3l4.5 4.5-4.5 4.5v-3H3z" fill="#FACC15"/>
            </svg>`,
        versi_lama: `
            <svg viewBox="0 0 36 36" width="28" height="28" class="w-7 h-7" aria-hidden="true">
                <path d="M7 18a11 11 0 1 0 3.2-7.8L7 13.5" fill="none" stroke="#FACC15" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M7 7v6.5h6.5" fill="none" stroke="#FACC15" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M18 12v6.5l4.2 2.5" fill="none" stroke="#FDE047" stroke-width="1.8" stroke-linecap="round"/>
            </svg>`,
        export_excel: `
            <svg viewBox="0 0 36 36" width="28" height="28" class="w-7 h-7" aria-hidden="true">
                <path d="M8 4h12l7 7v21H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="rgba(250,204,21,0.14)" stroke="#FACC15" stroke-width="1.6" stroke-linejoin="round"/>
                <path d="M20 4v7h7" fill="none" stroke="#FACC15" stroke-width="1.5" stroke-linejoin="round"/>
                <path d="M11 16l6 8M17 16l-6 8" stroke="#FDE047" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M22.5 21.5H30v-3l4.5 4.5-4.5 4.5v-3h-7.5z" fill="#FACC15"/>
            </svg>`,
        periode: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <rect x="2.5" y="3.5" width="15" height="14" rx="2" fill="rgba(250,204,21,0.18)" stroke="#FACC15" stroke-width="1.5"/>
                <path d="M6 2v3M14 2v3M2.5 7.5h15" stroke="#FACC15" stroke-width="1.5" stroke-linecap="round"/>
                <rect x="6" y="10" width="3" height="3" fill="#FDE047"/>
            </svg>`,
        setting_nomor: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <path d="M4 7h12M4 13h12M7.5 3.5l-2 13M14.5 3.5l-2 13" stroke="#FACC15" stroke-width="1.7" stroke-linecap="round"/>
            </svg>`,
        printer: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <path d="M5 7V3h10v4M5 14H3.5A1.5 1.5 0 0 1 2 12.5v-4A1.5 1.5 0 0 1 3.5 7h13A1.5 1.5 0 0 1 18 8.5v4a1.5 1.5 0 0 1-1.5 1.5H15" fill="none" stroke="#FACC15" stroke-width="1.5" stroke-linejoin="round"/>
                <rect x="5" y="11.5" width="10" height="5.5" fill="rgba(250,204,21,0.22)" stroke="#FACC15" stroke-width="1.4"/>
            </svg>`,
        customer_display: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <rect x="2" y="3" width="16" height="10.5" rx="1.5" fill="rgba(250,204,21,0.18)" stroke="#FACC15" stroke-width="1.5"/>
                <path d="M7 17h6M10 13.5V17" stroke="#FACC15" stroke-width="1.5" stroke-linecap="round"/>
                <path d="M5 8h10" stroke="#FDE047" stroke-width="1.4" stroke-linecap="round"/>
            </svg>`,
        tema: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <path d="M10 2.5a7.5 7.5 0 1 0 0 15c1.2 0 2-.8 2-1.8 0-.6-.2-1-.6-1.4-.4-.4-.6-.8-.6-1.3 0-1 .8-1.8 1.8-1.8h2c2.2 0 3.9-1.5 3.9-3.6 0-3-3.7-5.1-8.5-5.1z" fill="rgba(250,204,21,0.18)" stroke="#FACC15" stroke-width="1.5"/>
                <circle cx="6.5" cy="8.5" r="1" fill="#FACC15"/>
                <circle cx="9.5" cy="6.2" r="1" fill="#FDE047"/>
                <circle cx="13" cy="7.5" r="1" fill="#FACC15"/>
            </svg>`,
        informasi: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <circle cx="10" cy="10" r="7.5" fill="rgba(250,204,21,0.18)" stroke="#FACC15" stroke-width="1.5"/>
                <circle cx="10" cy="6.5" r="1" fill="#FDE047"/>
                <path d="M10 9.2v5" stroke="#FACC15" stroke-width="1.7" stroke-linecap="round"/>
            </svg>`,
        log_aktivitas: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <rect x="3" y="2.5" width="14" height="15" rx="1.8" fill="rgba(250,204,21,0.15)" stroke="#FACC15" stroke-width="1.5"/>
                <path d="M6.5 7h7M6.5 10.5h7M6.5 14h4.5" stroke="#FDE047" stroke-width="1.4" stroke-linecap="round"/>
            </svg>`,
        analisa_sistem: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <path d="M10 2.8L2.5 16.5h15L10 2.8z" fill="rgba(250,204,21,0.2)" stroke="#FACC15" stroke-width="1.5" stroke-linejoin="round"/>
                <path d="M10 7.8v4.2" stroke="#FDE047" stroke-width="1.7" stroke-linecap="round"/>
                <circle cx="10" cy="14.2" r="0.9" fill="#FACC15"/>
            </svg>`,
        modul_terbuka: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <rect x="2.5" y="4" width="10.5" height="9" rx="1.2" fill="rgba(250,204,21,0.18)" stroke="#FACC15" stroke-width="1.4"/>
                <rect x="7" y="7" width="10.5" height="9" rx="1.2" fill="#144524" stroke="#FDE047" stroke-width="1.4"/>
            </svg>`,
        panduan: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <circle cx="10" cy="10" r="7.5" fill="rgba(250,204,21,0.2)" stroke="#FACC15" stroke-width="1.5"/>
                <path d="M7.8 7.8a2.3 2.3 0 0 1 4.4.8c0 1.4-2.2 1.8-2.2 3.1" fill="none" stroke="#FDE047" stroke-width="1.6" stroke-linecap="round"/>
                <circle cx="10" cy="14.3" r="0.9" fill="#FACC15"/>
            </svg>`,
        backup_restore: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <rect x="2.5" y="4" width="15" height="12" rx="2" fill="rgba(250,204,21,0.16)" stroke="#FACC15" stroke-width="1.5"/>
                <path d="M2.5 11.5h15" stroke="#FACC15" stroke-width="1.3"/>
                <circle cx="6" cy="13.8" r="0.9" fill="#FDE047"/>
                <circle cx="9" cy="13.8" r="0.9" fill="#FACC15"/>
            </svg>`,
        kosongkan_data: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <path d="M4 5.5h12M7.5 5.5V3.5h5v2M5.5 5.5l.8 11h7.4l.8-11" fill="rgba(250,204,21,0.15)" stroke="#FACC15" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,
        pengaturan_db: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <ellipse cx="10" cy="5" rx="6.5" ry="2.5" fill="rgba(250,204,21,0.2)" stroke="#FACC15" stroke-width="1.4"/>
                <path d="M3.5 5v10c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V5" fill="none" stroke="#FACC15" stroke-width="1.4"/>
                <path d="M3.5 10c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5" fill="none" stroke="#FDE047" stroke-width="1.3"/>
            </svg>`,
        cloud_sync: `
            <svg viewBox="0 0 20 20" width="14" height="14" class="w-3.5 h-3.5" aria-hidden="true">
                <path d="M6 15.5h8.5a3.5 3.5 0 0 0 .4-6.98A4.8 4.8 0 0 0 5.5 7.5a3.8 3.8 0 0 0 .5 8z" fill="rgba(250,204,21,0.18)" stroke="#FACC15" stroke-width="1.5" stroke-linejoin="round"/>
            </svg>`
    };

    const PGT_ITEM_COLORS = {
        data_user: '#4F46E5',
        data_perusahaan: '#2563EB',
        pengaturan_umum: '#16A34A',
        periode: '#0D9488',
        setting_nomor: '#D97706',
        printer: '#0284C7',
        customer_display: '#0891B2',
        tema: '#7C3AED',
        tema_ikon: '#E11D48',
        informasi: '#2563EB',
        log_aktivitas: '#475569',
        analisa_sistem: '#E11D48',
        modul_terbuka: '#4F46E5',
        panduan: '#0D9488',
        import_excel: '#16A34A',
        versi_lama: '#D97706',
        export_excel: '#0284C7',
        backup_restore: '#0D9488',
        kosongkan_data: '#E11D48',
        pengaturan_db: '#0891B2',
        cloud_sync: '#16A34A'
    };

    function getIconSvg(key, small = false) {
        if (global.PengaturanIcons && typeof global.PengaturanIcons.getIconSvg === 'function') {
            const flatSvg = global.PengaturanIcons.getIconSvg(key);
            if (flatSvg) return flatSvg;
        }
        if (global.IconThemeManager && typeof global.IconThemeManager.renderPrefixedIcon === 'function') {
            return global.IconThemeManager.renderPrefixedIcon('pgt', key, small);
        }
        return ICONS[key] || ICONS.pengaturan_umum;
    }

    function openModule(subKey, opts) {
        if (typeof global.PengaturanModule !== 'undefined' && typeof global.PengaturanModule.open === 'function') {
            global.PengaturanModule.open(subKey, opts);
        }
    }

    function getGroups() {
        const sub = (global.activeSubState && global.activeSubState.pengaturan) || '';
        const hasPerm = typeof global.hasPermission === 'function' ? global.hasPermission : () => true;
        const g = (ic, label, fn, active = false, dropdownItems = null, small = false, allow = true, caretBelow = false) => ({
            color: PGT_ITEM_COLORS[ic] || '#475569',
            ic: 'pgt:' + ic,
            label,
            fn,
            active,
            dropdownItems,
            small,
            allow,
            caretBelow
        });
        const grp = (title, items) => {
            const visible = (items || []).filter(it => it && it.allow !== false && (!Array.isArray(it.dropdownItems) || it.dropdownItems.length > 0));
            return visible.length ? { title, items: visible } : null;
        };

        const canGeneral = hasPerm('settings.general');
        const canBackup = hasPerm('settings.backup');
        const canDb = hasPerm('settings.database');
        const canSync = hasPerm('settings.sync');

        return [
            grp('Sistem', [
                // Kolom Ikon Besar
                g('data_user', 'Data User', null, sub === 'users' || sub === 'access', [
                    { id: 'users', label: 'Daftar User & Kasir', ic: 'fa-users-cog', active: sub === 'users', fn: () => global.openSettingsModal?.('users') },
                    { id: 'access', label: 'Kelompok User Akses', ic: 'fa-user-shield', active: sub === 'access', fn: () => global.openSettingsModal?.('access') },
                    { id: 'ganti_user', label: 'Ganti User / Login', ic: 'fa-sign-in-alt', active: false, fn: () => global.openLoginModal?.() }
                ], false, true, true),
                g('data_perusahaan', 'Data\nPerusahaan', () => global.openSettingsModal?.('general'), sub === 'general', null, false, canGeneral),
                g('pengaturan_umum', 'Pengaturan\nUmum', () => openModule('pengaturan_umum'), sub === 'pengaturan_umum', null, false, canGeneral),

                // Kolom 1 Ikon Kecil (3 baris vertikal)
                g('periode', 'Periode Transaksi', () => openModule('periode_transaksi'), sub === 'periode_transaksi', null, true, canGeneral),
                g('setting_nomor', 'Setting Nomor', null, sub === 'nomor_transaksi' || sub === 'nomor_master', [
                    { id: 'nomor_transaksi', label: 'Pengaturan Nomor Transaksi', ic: 'fa-hashtag', active: sub === 'nomor_transaksi', fn: () => openModule('nomor_transaksi') },
                    { id: 'nomor_master', label: 'Pengaturan Nomor Master', ic: 'fa-id-badge', active: sub === 'nomor_master', fn: () => openModule('nomor_master') }
                ], true, canGeneral),
                g('printer', 'Mini Printer', () => global.openSettingsModal?.('printer'), sub === 'printer', null, true, canGeneral),

                // Kolom 2 Ikon Kecil (3 baris vertikal)
                g('customer_display', 'Customer Display', () => openModule('customer_display'), sub === 'customer_display', null, true, canGeneral),
                g('tema', 'Tema', null, sub === 'tema' || sub === 'tema_ikon', [
                    { id: 'tema_custom', label: 'Kustomisasi Tema & Ukuran Font', ic: 'fa-palette', active: sub === 'tema', fn: () => openModule('tema') },
                    { id: 'tema_ikon', label: 'Tema Ikon Menu & Ribbon', ic: 'pgt:tema_ikon', active: sub === 'tema_ikon', fn: () => openModule('tema_ikon') },
                    { id: 'tema_green', label: 'Preset: Hijau Tua & Emas (Default)', ic: 'fa-check-circle', active: false, fn: () => global.PengaturanModule?.applyThemePreset('emerald-gold') },
                    { id: 'tema_dark', label: 'Preset: Mode Gelap (Dark Mode)', ic: 'fa-moon', active: false, fn: () => global.PengaturanModule?.applyThemePreset('dark-mode') },
                    { id: 'tema_sage', label: 'Preset: Hijau Sage Terang', ic: 'fa-leaf', active: false, fn: () => global.PengaturanModule?.applyThemePreset('light-sage') },
                    { id: 'tema_classic', label: 'Preset: Klasik Desktop', ic: 'fa-desktop', active: false, fn: () => global.PengaturanModule?.applyThemePreset('classic') }
                ], true, true),
                g('informasi', 'Informasi', () => openModule('informasi'), sub === 'informasi', null, true, true),

                // Kolom 3 Ikon Kecil (3 baris vertikal)
                g('log_aktivitas', 'Log Aktivitas', () => openModule('log_aktivitas'), sub === 'log_aktivitas', null, true, true),
                g('analisa_sistem', 'Analisa Kesalahan Sistem', () => openModule('analisa_sistem'), sub === 'analisa_sistem', null, true, true),
                g('modul_terbuka', 'Daftar Modul Terbuka', () => openModule('modul_terbuka'), sub === 'modul_terbuka', null, true, true),

                // Kolom 4 Ikon Kecil (2 baris vertikal)
                g('panduan', 'Panduan', () => openModule('panduan'), sub === 'panduan', null, true, true),
                g('tema_ikon', 'Tema Ikon', () => openModule('tema_ikon'), sub === 'tema_ikon', null, true, true)
            ]),
            grp('Import & Export', [
                g('import_excel', 'Import\nDari Excel', null, sub === 'import_excel', [
                    { id: 'imp_barang', label: 'Import Data Barang (.xlsx)', ic: 'fa-boxes', active: false, fn: () => openModule('import_excel', { entity: 'barang' }) },
                    { id: 'imp_pelanggan', label: 'Import Data Pelanggan (.xlsx)', ic: 'fa-users', active: false, fn: () => openModule('import_excel', { entity: 'pelanggan' }) },
                    { id: 'imp_suplier', label: 'Import Data Suplier (.xlsx)', ic: 'fa-truck', active: false, fn: () => openModule('import_excel', { entity: 'suplier' }) }
                ], false, true),
                g('versi_lama', 'Versi\nLama', null, sub === 'versi_lama', [
                    { id: 'legacy_modal', label: 'Buka Pengaturan Versi Lama', ic: 'fa-history', active: sub === 'versi_lama', fn: () => openModule('versi_lama') },
                    { id: 'legacy_on', label: 'Aktifkan Preview Tampilan Klasik', ic: 'fa-toggle-on', active: false, fn: () => global.PengaturanModule?.toggleLegacyMode(true) },
                    { id: 'legacy_off', label: 'Kembalikan Tampilan Modern', ic: 'fa-undo', active: false, fn: () => global.PengaturanModule?.toggleLegacyMode(false) }
                ], false, true),
                g('export_excel', 'Export\nKe Excel', null, sub === 'export_excel', [
                    { id: 'exp_barang', label: 'Export Data Barang (.xlsx)', ic: 'fa-boxes', active: false, fn: () => openModule('export_excel', { entity: 'barang' }) },
                    { id: 'exp_pelanggan', label: 'Export Data Pelanggan (.xlsx)', ic: 'fa-users', active: false, fn: () => openModule('export_excel', { entity: 'pelanggan' }) },
                    { id: 'exp_suplier', label: 'Export Data Suplier (.xlsx)', ic: 'fa-truck', active: false, fn: () => openModule('export_excel', { entity: 'suplier' }) },
                    { id: 'exp_transaksi', label: 'Export Transaksi (.xlsx)', ic: 'fa-file-invoice-dollar', active: false, fn: () => openModule('export_excel', { entity: 'transaksi' }) }
                ], false, true)
            ]),
            grp('Database', [
                g('backup_restore', 'Backup & Restore', null, sub === 'backup_db' || sub === 'restore_db' || sub === 'auto_backup' || sub === 'backup', [
                    { id: 'backup_db', label: 'Backup Database', ic: 'fa-download', active: sub === 'backup_db', fn: () => openModule('backup_db') },
                    { id: 'restore_db', label: 'Restore Database', ic: 'fa-upload', active: sub === 'restore_db', fn: () => openModule('restore_db') },
                    { id: 'auto_backup', label: 'Pengaturan Auto Backup', ic: 'fa-clock', active: sub === 'auto_backup', fn: () => openModule('auto_backup') }
                ], true, canBackup),
                g('kosongkan_data', 'Kosongkan Data', null, sub === 'kosongkan_tanpa_saldo' || sub === 'kosongkan_pindah_saldo', [
                    { id: 'kosongkan_tanpa', label: 'Kosongkan Data tanpa Pindah Saldo', ic: 'fa-eraser', active: sub === 'kosongkan_tanpa_saldo', fn: () => openModule('kosongkan_tanpa_saldo') },
                    { id: 'kosongkan_pindah', label: 'Kosongkan Data dan Pindah Saldo', ic: 'fa-book', active: sub === 'kosongkan_pindah_saldo', fn: () => openModule('kosongkan_pindah_saldo') }
                ], true, canBackup),
                g('pengaturan_db', 'Pengaturan Database', () => openModule('pengaturan_database'), sub === 'pengaturan_database', null, true, canDb),
                g('cloud_sync', 'Cloud & Sync', () => global.openSettingsModal?.('supabase'), sub === 'supabase', null, true, canSync)
            ])
        ].filter(Boolean);
    }

    global.PengaturanRibbon = {
        ICONS,
        getIconSvg,
        getGroups
    };
})(window);
