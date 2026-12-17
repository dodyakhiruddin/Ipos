/**
 * PengaturanModule - Pengendali utama Tab Halaman MDI untuk seluruh sub-modul Pengaturan.
 * Menghubungkan PengaturanRibbon, PengaturanStore, PengaturanCoreModules, dan PengaturanDataModules.
 */
(function (global) {
    'use strict';

    const SUB_META = {
        pengaturan_umum: { id: 'pengaturan-pengaturan_umum', title: 'Pengaturan Umum' },
        periode_transaksi: { id: 'pengaturan-periode_transaksi', title: 'Periode Transaksi' },
        nomor_transaksi: { id: 'pengaturan-nomor_transaksi', title: 'Setting Nomor Transaksi' },
        nomor_master: { id: 'pengaturan-nomor_master', title: 'Setting Nomor Master' },
        customer_display: { id: 'pengaturan-customer_display', title: 'Customer Display' },
        tema: { id: 'pengaturan-tema', title: 'Tema & Ukuran Font' },
        tema_ikon: { id: 'pengaturan-tema_ikon', title: 'Tema Ikon' },
        informasi: { id: 'pengaturan-informasi', title: 'Informasi Sistem' },
        log_aktivitas: { id: 'pengaturan-log_aktivitas', title: 'Log Aktivitas' },
        analisa_sistem: { id: 'pengaturan-analisa_sistem', title: 'Analisa Kesalahan Sistem' },
        modul_terbuka: { id: 'pengaturan-modul_terbuka', title: 'Daftar Modul Terbuka' },
        panduan: { id: 'pengaturan-panduan', title: 'Panduan Pengguna' },
        import_excel: { id: 'pengaturan-import_excel', title: 'Import Dari Excel' },
        export_excel: { id: 'pengaturan-export_excel', title: 'Export Ke Excel' },
        versi_lama: { id: 'pengaturan-versi_lama', title: 'Versi Lama' },
        backup_db: { id: 'pengaturan-backup_db', title: 'Backup Database' },
        restore_db: { id: 'pengaturan-restore_db', title: 'Restore Database' },
        auto_backup: { id: 'pengaturan-auto_backup', title: 'Pengaturan Auto Backup' },
        kosongkan_tanpa_saldo: { id: 'pengaturan-kosongkan_tanpa_saldo', title: 'Kosongkan Tanpa Saldo' },
        kosongkan_pindah_saldo: { id: 'pengaturan-kosongkan_pindah_saldo', title: 'Kosongkan & Pindah Saldo' },
        pengaturan_database: { id: 'pengaturan-pengaturan_database', title: 'Pengaturan Database' }
    };

    let _lastOpts = {};
    let _stylesInjected = false;

    function injectStyles() {
        if (_stylesInjected || document.getElementById('pengaturan-ribbon-theme-styles')) {
            _stylesInjected = true;
            return;
        }
        const css = `
            /* Ribbon KHUSUS Tab Pengaturan: Hijau Tua (#144524) + Kuning Emas (#FACC15) + Pemisah (#26633a) */
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan {
                background: #144524 !important;
                border-bottom: 1px solid #0e331a !important;
                height: 92px !important;
                min-height: 92px !important;
                max-height: 92px !important;
                padding: 4px 6px !important;
                gap: 0 !important;
                align-items: stretch !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-group {
                padding: 0 6px !important;
                justify-content: space-between !important;
                height: 100% !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-group-items {
                align-items: flex-start !important;
                gap: 2px !important;
                height: auto !important;
                flex: 1 1 auto !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-group-label {
                display: block !important;
                font-family: 'Segoe UI', Tahoma, Arial, sans-serif !important;
                font-size: 10px !important;
                line-height: 1.15 !important;
                color: rgba(255, 255, 255, 0.85) !important;
                text-align: center !important;
                padding-top: 2px !important;
                white-space: nowrap !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-sep {
                display: block !important;
                width: 0 !important;
                border-left: 1px solid #26633a !important;
                margin: 4px 1px !important;
                align-self: stretch !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn {
                width: auto !important;
                min-width: 0 !important;
                max-width: none !important;
                height: 64px !important;
                min-height: 64px !important;
                padding: 4px 6px !important;
                gap: 4px !important;
                border: 1px solid transparent !important;
                border-right: none !important;
                border-radius: 3px !important;
                background: transparent !important;
                color: #FFFFFF !important;
                justify-content: flex-start !important;
                overflow: visible !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico,
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico svg {
                width: 28px !important;
                height: 28px !important;
                color: #FACC15 !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-lbl {
                display: block !important;
                white-space: nowrap !important;
                overflow: visible !important;
                color: #FFFFFF !important;
                font-family: 'Segoe UI', Tahoma, Arial, sans-serif !important;
                font-size: 10px !important;
                font-weight: 500 !important;
                line-height: 1.25 !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-dd-caret {
                color: #FACC15 !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-stack {
                display: flex !important;
                flex-direction: column !important;
                justify-content: flex-start !important;
                gap: 2px !important;
                padding: 0 2px !important;
                border-right: none !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm {
                display: flex !important;
                align-items: center !important;
                width: 100% !important;
                height: 20px !important;
                min-height: 20px !important;
                padding: 2px 6px !important;
                gap: 4px !important;
                border: 1px solid transparent !important;
                border-radius: 3px !important;
                color: #FFFFFF !important;
                font-family: 'Segoe UI', Tahoma, Arial, sans-serif !important;
                font-size: 10px !important;
                font-weight: 400 !important;
                line-height: 1.25 !important;
                white-space: nowrap !important;
                justify-content: flex-start !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm,
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-ico-sm svg {
                width: 14px !important;
                height: 14px !important;
                color: #FACC15 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                flex-shrink: 0 !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn:hover,
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm:hover {
                background: #0d3018 !important;
                border-color: rgba(250, 204, 21, 0.25) !important;
                color: #FFFFFF !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.active,
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.open,
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.active,
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.open {
                background: #0d3018 !important;
                border-color: rgba(250, 204, 21, 0.5) !important;
                color: #FFFFFF !important;
                box-shadow: inset 0 -2px 0 #FACC15 !important;
            }
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn.active .ipos-rib-lbl,
            #desktop-ipos-ribbon.ipos-ribbon-pengaturan .ipos-rib-btn-sm.active {
                color: #FACC15 !important;
                font-weight: 600 !important;
            }

            /* Preset Tema Global (dari Theme Customizer) */
            body.pgt-font-small { font-size: 11px; }
            body.pgt-font-normal { font-size: 12.5px; }
            body.pgt-font-large { font-size: 14px; }

            body.pgt-theme-dark-mode {
                --ws-bg: #0f172a;
                background-color: #0f172a !important;
                color: #e2e8f0 !important;
            }
            body.pgt-theme-dark-mode .ipos-workspace,
            body.pgt-theme-dark-mode #mdi-views-shell,
            body.pgt-theme-dark-mode .ipos5-pgt-root {
                background: #0f172a !important;
                color: #e2e8f0 !important;
            }
            body.pgt-theme-dark-mode .ipos5-pgt-root .bg-white,
            body.pgt-theme-dark-mode .ipos-panel {
                background: #1e293b !important;
                color: #f1f5f9 !important;
                border-color: #334155 !important;
            }
            body.pgt-theme-dark-mode .ipos5-pgt-root .bg-slate-50,
            body.pgt-theme-dark-mode .ipos5-pgt-root .bg-\\[\\#EBF3EE\\] {
                background: #162032 !important;
                color: #e2e8f0 !important;
            }
            body.pgt-theme-dark-mode .ipos5-pgt-root input,
            body.pgt-theme-dark-mode .ipos5-pgt-root select,
            body.pgt-theme-dark-mode .ipos5-pgt-root textarea {
                background: #0f172a !important;
                color: #f8fafc !important;
                border-color: #475569 !important;
            }
            body.pgt-theme-dark-mode .ipos5-pgt-root .text-slate-700,
            body.pgt-theme-dark-mode .ipos5-pgt-root .text-slate-800,
            body.pgt-theme-dark-mode .ipos5-pgt-root .text-slate-600 {
                color: #cbd5e1 !important;
            }

            body.pgt-theme-light-sage {
                --ws-bg: #ecfdf5;
                background-color: #ecfdf5 !important;
            }
            body.pgt-theme-classic .ipos-sidebar {
                background: linear-gradient(180deg, #1e3a8a 0%, #172554 100%) !important;
            }
            body.pgt-legacy-mode .ipos-panel,
            body.pgt-legacy-mode button,
            body.pgt-legacy-mode input,
            body.pgt-legacy-mode select {
                border-radius: 0px !important;
            }
        `;
        const st = document.createElement('style');
        st.id = 'pengaturan-ribbon-theme-styles';
        st.textContent = css;
        document.head.appendChild(st);
        _stylesInjected = true;
    }

    function getSubMeta(sub) {
        const key = String(sub || 'pengaturan_umum').trim();
        const m = SUB_META[key] || SUB_META.pengaturan_umum;
        return { ...m, norm: SUB_META[key] ? key : 'pengaturan_umum' };
    }

    function open(subKey, opts = {}) {
        injectStyles();
        const meta = getSubMeta(subKey);
        _lastOpts[meta.norm] = opts || {};
        if (global.activeSubState) global.activeSubState.pengaturan = meta.norm;
        if (typeof global.openGlobalViewTab === 'function') {
            global.openGlobalViewTab('pengaturan', meta.norm);
        }
    }

    function close(subKey) {
        const meta = getSubMeta(subKey);
        if (typeof global.closeGlobalTab === 'function') {
            global.closeGlobalTab(meta.id);
        }
    }

    function renderPane(subKey, _tabObj) {
        injectStyles();
        const meta = getSubMeta(subKey);
        const host = document.getElementById('pengaturan-ipos5-host');
        if (!host) return;
        if (global.activeSubState) global.activeSubState.pengaturan = meta.norm;
        const opts = _lastOpts[meta.norm] || {};
        const C = global.PengaturanCoreModules;
        const D = global.PengaturanDataModules;

        let html = '';
        switch (meta.norm) {
            case 'nomor_transaksi': html = C.renderNomorTransaksi(); break;
            case 'nomor_master': html = C.renderNomorMaster(); break;
            case 'periode_transaksi': html = C.renderPeriodeTransaksi(); break;
            case 'analisa_sistem': html = C.renderAnalisaSistem(); break;
            case 'modul_terbuka': html = C.renderModulTerbuka(); break;
            case 'pengaturan_umum': html = C.renderPengaturanUmum(); break;
            case 'customer_display': html = C.renderCustomerDisplay(); break;
            case 'tema': html = C.renderTema(); break;
            case 'tema_ikon': html = C.renderTemaIkon(); break;
            case 'informasi': html = C.renderInformasi(); break;
            case 'log_aktivitas': html = C.renderLogAktivitas(); break;
            case 'panduan': html = C.renderPanduan(); break;
            case 'backup_db': html = D.renderBackupDb(); break;
            case 'restore_db': html = D.renderRestoreDb(); break;
            case 'auto_backup': html = D.renderAutoBackup(); break;
            case 'kosongkan_tanpa_saldo': html = D.renderKosongkanTanpaSaldo(); break;
            case 'kosongkan_pindah_saldo': html = D.renderKosongkanPindahSaldo(); break;
            case 'pengaturan_database': html = D.renderPengaturanDatabase(); break;
            case 'import_excel': html = D.renderImportExcel(opts); break;
            case 'export_excel': html = D.renderExportExcel(opts); break;
            case 'versi_lama': html = D.renderVersiLama(); break;
            default: html = C.renderPengaturanUmum(); break;
        }
        host.innerHTML = html;
    }

    async function applyThemePreset(preset) {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig();
        cfg.tema.preset = preset;
        S.applyThemeToDom(preset, cfg.tema.fontSize);
        S.addActivityLog('Tema', 'Edit', `Mengubah tema antarmuka ke ${preset}.`);
        await S.persist();
        if (global.activeSubState?.pengaturan === 'tema') renderPane('tema');
        global.showToast?.(`Tema "${preset}" diterapkan.`, 'success');
    }

    async function toggleLegacyMode(enabled) {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig();
        cfg.tema.legacyMode = Boolean(enabled);
        S.applyLegacyModeToDom(cfg.tema.legacyMode);
        S.addActivityLog('Versi Lama', 'Edit', `Preview Versi Lama ${enabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
        await S.persist();
        if (global.activeSubState?.pengaturan === 'versi_lama') renderPane('versi_lama');
        global.showToast?.(enabled ? 'Preview tampilan Versi Lama aktif.' : 'Kembali ke tampilan Modern.', 'info');
    }

    function initOnBoot() {
        injectStyles();
        try {
            const p = localStorage.getItem('erapos_theme_preset') || global.appState?.settings?.pengaturanConfig?.tema?.preset || 'emerald-gold';
            const f = localStorage.getItem('erapos_font_size') || global.appState?.settings?.pengaturanConfig?.tema?.fontSize || 'normal';
            const leg = localStorage.getItem('erapos_legacy_mode') === '1' || Boolean(global.appState?.settings?.pengaturanConfig?.tema?.legacyMode);
            global.PengaturanStore?.applyThemeToDom(p, f);
            global.PengaturanStore?.applyLegacyModeToDom(leg);
            if (global.IconThemeManager) {
                const savedIconTheme = localStorage.getItem(global.IconThemeManager.STORAGE_KEY) || global.appState?.settings?.pengaturanConfig?.tema?.iconTheme || global.IconThemeManager.DEFAULT_THEME;
                global.IconThemeManager.applyThemeToDom(savedIconTheme);
            }
        } catch (_) {}
    }

    document.addEventListener('DOMContentLoaded', initOnBoot);

    global.PengaturanModule = {
        SUB_META,
        getSubMeta,
        open,
        close,
        renderPane,
        applyThemePreset,
        toggleLegacyMode
    };
})(window);
