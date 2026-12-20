/**
 * AkuntansiModule - Pengendali Utama Halaman Akuntansi Toko iPos 5.0 Edisi Ultimate
 * Membungkus AccountingRibbon 6 grup, seluruh sub-halaman Akuntansi baru,
 * mempertahankan Laba Rugi, Neraca, dan Saldo Awal H/P, serta menjaga sinkronisasi dengan modul PPOB.
 */
(function (global) {
    'use strict';

    const SUB_META = {
        daftar_perkiraan: { id: 'akuntansi-daftar-perkiraan', title: 'Daftar Perkiraan' },
        kas_masuk: { id: 'akuntansi-kas-masuk', title: 'Daftar Kas Masuk' },
        tambah_kas_masuk: { id: 'akuntansi-tambah-kas-masuk', title: 'Tambah Kas Masuk' },
        kas_keluar: { id: 'akuntansi-kas-keluar', title: 'Daftar Kas Keluar' },
        tambah_kas_keluar: { id: 'akuntansi-tambah-kas-keluar', title: 'Tambah Kas Keluar' },
        kas_transfer: { id: 'akuntansi-kas-transfer', title: 'Daftar Kas Transfer' },
        tambah_kas_transfer: { id: 'akuntansi-tambah-kas-transfer', title: 'Tambah Kas Transfer' },
        deposit_pelanggan: { id: 'akuntansi-deposit-pelanggan', title: 'Deposit Pelanggan' },
        deposit_supplier: { id: 'akuntansi-deposit-supplier', title: 'Deposit Supplier' },
        deposit_saldo: { id: 'akuntansi-deposit-saldo', title: 'Deposit Saldo PPOB' },
        daftar_jurnal: { id: 'akuntansi-daftar-jurnal', title: 'Daftar Jurnal' },
        buku_besar: { id: 'akuntansi-buku-besar', title: 'Buku Besar' },
        opname_dana: { id: 'akuntansi-opname-dana', title: 'Opname Sumber Dana' },
        labarugi: { id: 'akuntansi-labarugi', title: 'Laba Rugi' },
        neraca: { id: 'akuntansi-neraca', title: 'Neraca' },
        saldo_awal_perkiraan: { id: 'akuntansi-sa-perkiraan', title: 'Saldo Awal Perkiraan' },
        saldo_awal_hutang: { id: 'akuntansi-sa-hutang', title: 'Saldo Awal Hutang' },
        saldo_awal_piutang: { id: 'akuntansi-sa-piutang', title: 'Saldo Awal Piutang' },
        setting_perkiraan: { id: 'akuntansi-setting-perkiraan', title: 'Setting Perkiraan' },
        tutup_buku_bulanan: { id: 'akuntansi-tutup-buku-bulanan', title: 'Tutup Buku Bulanan' },
        tutup_tahun: { id: 'akuntansi-tutup-tahun', title: 'Proses Tutup Tahun' }
    };

    const LEGACY_MAP = {
        ringkasan: 'daftar_perkiraan',
        kas: 'kas_transfer',
        biaya: 'kas_keluar',
        opname: 'opname_dana',
        opname_saldo: 'opname_dana',
        saldoawal: 'saldo_awal_perkiraan',
        saldoawal_hp: 'saldo_awal_hutang',
        tutup_buku: 'tutup_buku_bulanan'
    };

    let activeTab = 'daftar_perkiraan';
    let lastRenderedTab = '';
    let styleInjected = false;
    const neracaState = {
        cutOffDate: '',
        compareH1: true
    };

    function normalizeSub(sub) {
        const s = String(sub || '').trim();
        if (LEGACY_MAP[s]) return LEGACY_MAP[s];
        return SUB_META[s] ? s : 'daftar_perkiraan';
    }

    function injectStyles() {
        if (styleInjected || document.getElementById('ipos5-akuntansi-styles')) {
            styleInjected = true;
            return;
        }
        const css = `
            .ipos5-acc-root {
                font-family: Tahoma, 'Segoe UI', Arial, sans-serif;
                font-size: 11px;
                line-height: 1.35;
                background-color: #f3f4f6;
                color: #111827;
            }
            .ipos5-acc-root * {
                font-family: Tahoma, 'Segoe UI', Arial, sans-serif;
            }
            .ipos5-acc-root .font-mono {
                font-family: 'JetBrains Mono', Consolas, monospace;
            }
            .ipos5-ribbon-bar {
                background: #E6F2E6;
                border: 1px solid #C2D6C2;
                border-bottom: 1px solid #C2D6C2;
                border-radius: 2px;
                margin-bottom: 8px;
                overflow: hidden;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }
            @media (min-width: 640px) {
                .ipos5-ribbon-bar {
                    display: none;
                }
            }
            .ipos5-ribbon-scroll {
                display: flex;
                align-items: stretch;
                overflow-x: auto;
                height: 94px;
                padding: 0 4px;
                gap: 0;
                box-sizing: border-box;
                background: linear-gradient(
                    to bottom,
                    #E6F2E6 0%,
                    #E6F2E6 calc(100% - 19px),
                    #C2D6C2 calc(100% - 19px),
                    #C2D6C2 calc(100% - 18px),
                    #E6F2E6 calc(100% - 18px),
                    #E6F2E6 100%
                );
            }
            .ipos5-ribbon-group {
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                padding: 0;
                flex-shrink: 0;
            }
            .ipos5-ribbon-sep {
                width: 0;
                border-right: 1px solid #C2D6C2;
                margin: 4px 0;
                align-self: stretch;
                flex-shrink: 0;
            }
            .ipos5-ribbon-items {
                display: flex;
                align-items: stretch;
                gap: 2px;
                padding: 2px 6px 1px 6px;
                flex: 1;
                min-height: 0;
            }
            .ipos5-rib-btn {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: flex-start;
                min-width: 58px;
                padding: 4px 6px;
                gap: 2px;
                height: 100%;
                border: 1px solid transparent;
                border-radius: 3px;
                background: transparent;
                color: #1F2937;
                cursor: pointer;
                transition: background-color 0.12s ease, border-color 0.12s ease;
                text-align: center;
                box-sizing: border-box;
                overflow: visible;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }
            .ipos5-rib-btn:hover,
            .ipos5-rib-btn-sm:hover {
                background: rgba(27, 94, 32, 0.10);
                border: 1px solid #A7C7A7;
                border-radius: 3px;
                color: #0B4828;
            }
            .ipos5-rib-btn.active,
            .ipos5-rib-btn-sm.active {
                background: rgba(27, 94, 32, 0.14);
                border: 1px solid #86B386;
                box-shadow: inset 0 -2px 0 #1B5E20;
                color: #0B4828;
                font-weight: 600;
            }
            .ipos5-rib-ico {
                width: 36px;
                height: 36px;
                color: #1B5E20;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .ipos5-rib-ico svg.ipos5-flat-svg {
                width: 36px !important;
                height: 36px !important;
            }
            .ipos5-rib-lbl {
                display: block;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                font-size: 11px;
                line-height: 1.15;
                white-space: nowrap;
                color: #1F2937;
                overflow: visible;
                text-align: center;
            }
            .ipos5-rib-stack {
                display: flex;
                flex-direction: column;
                justify-content: flex-start;
                gap: 2px;
                padding: 2px 4px;
                flex-shrink: 0;
            }
            .ipos5-rib-btn-sm {
                display: flex;
                flex-direction: row;
                align-items: center;
                justify-content: flex-start;
                gap: 6px;
                height: 21px;
                padding: 0 5px;
                border: 1px solid transparent;
                border-radius: 3px;
                background: transparent;
                color: #1F2937;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                font-size: 11px;
                line-height: 1.15;
                white-space: nowrap;
                cursor: pointer;
                box-sizing: border-box;
                transition: background-color 0.12s ease, border-color 0.12s ease;
            }
            .ipos5-rib-ico-sm {
                width: 16px;
                height: 16px;
                color: #1B5E20;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .ipos5-rib-ico-sm svg.ipos5-flat-svg {
                width: 16px !important;
                height: 16px !important;
            }
            .ipos5-ribbon-grp-label {
                display: flex;
                align-items: center;
                justify-content: center;
                height: 18px;
                background: #E6F2E6;
                border-top: 1px solid #C2D6C2;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                font-size: 10px;
                font-weight: 500;
                line-height: 1.1;
                color: #4B5563;
                text-align: center;
                padding: 0 8px;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .ipos5-page-wrap {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .ipos5-toolbar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                background: #ffffff;
                border: 1px solid #d1d5db;
                border-radius: 2px;
                padding: 5px 8px;
            }
            .ipos5-toolbar-left, .ipos5-toolbar-right {
                display: flex;
                align-items: center;
                gap: 5px;
            }
            .ipos5-page-title {
                font-size: 12px;
                font-weight: 700;
                color: #14532d;
                margin-right: 4px;
                white-space: nowrap;
            }
            .ipos5-input, .ipos5-select {
                height: 22px !important;
                min-height: 22px !important;
                line-height: 20px !important;
                padding: 0 6px !important;
                font-size: 11px !important;
                border: 1px solid #9ca3af !important;
                border-radius: 2px !important;
                background: #ffffff;
                color: #111827;
                box-sizing: border-box;
            }
            .ipos5-input:focus, .ipos5-select:focus {
                outline: none;
                border-color: #14532d !important;
                box-shadow: 0 0 0 1px #166534;
            }
            .ipos5-lbl {
                display: block;
                font-size: 10.5px;
                font-weight: 700;
                color: #374151;
                margin-bottom: 2px;
            }
            .ipos5-btn {
                height: 22px;
                line-height: 20px;
                padding: 0 8px;
                font-size: 11px;
                font-weight: 600;
                background: linear-gradient(180deg, #ffffff 0%, #e5e7eb 100%);
                border: 1px solid #9ca3af;
                border-radius: 2px;
                color: #111827;
                cursor: pointer;
                white-space: nowrap;
            }
            .ipos5-btn:hover:not(:disabled) {
                background: linear-gradient(180deg, #f9fafb 0%, #d1d5db 100%);
                border-color: #14532d;
            }
            .ipos5-btn-primary {
                height: 22px;
                line-height: 20px;
                padding: 0 10px;
                font-size: 11px;
                font-weight: 700;
                background: linear-gradient(180deg, #166534 0%, #14532d 100%);
                border: 1px solid #0f3f22;
                border-radius: 2px;
                color: #ffffff;
                cursor: pointer;
                white-space: nowrap;
            }
            .ipos5-btn-primary:hover {
                background: #14532d;
            }
            .ipos5-btn-xs {
                height: 18px;
                line-height: 16px;
                padding: 0 5px;
                font-size: 10px;
                background: #f3f4f6;
                border: 1px solid #9ca3af;
                border-radius: 2px;
                color: #1f2937;
                cursor: pointer;
            }
            .ipos5-btn-xs:hover {
                background: #dcfce7;
                border-color: #166534;
            }
            .ipos5-card {
                background: #ffffff;
                border: 1px solid #d1d5db;
                border-radius: 2px;
            }
            .ipos5-summary-strip {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
                gap: 6px;
            }
            .ipos5-summary-item {
                background: #ffffff;
                border: 1px solid #d1d5db;
                border-radius: 2px;
                padding: 5px 8px;
                display: flex;
                flex-direction: column;
            }
            .ipos5-summary-lbl {
                font-size: 10px;
                color: #4b5563;
            }
            .ipos5-summary-val {
                font-size: 12px;
                font-weight: 700;
            }
            .ipos5-subtabs {
                display: flex;
                flex-wrap: wrap;
                gap: 2px;
                border-bottom: 2px solid #14532d;
                padding: 0 2px;
            }
            .ipos5-subtab {
                height: 23px;
                line-height: 21px;
                padding: 0 10px;
                font-size: 11px;
                font-weight: 600;
                background: #e5e7eb;
                border: 1px solid #cbd5e1;
                border-bottom: none;
                border-radius: 2px 2px 0 0;
                color: #374151;
                cursor: pointer;
                white-space: nowrap;
            }
            .ipos5-subtab:hover {
                background: #dcfce7;
                color: #14532d;
            }
            .ipos5-subtab.active {
                background: #14532d;
                border-color: #14532d;
                color: #ffffff;
            }
            .ipos5-table-box {
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 2px;
                overflow: auto;
                max-height: 60vh;
            }
            .ipos5-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 11px;
            }
            .ipos5-table th {
                position: sticky;
                top: 0;
                z-index: 2;
                background: linear-gradient(180deg, #166534 0%, #14532d 100%);
                color: #ffffff;
                border: 1px solid #0f3f22;
                padding: 4px 6px;
                font-weight: 700;
                white-space: nowrap;
            }
            .ipos5-table td {
                border: 1px solid #d1d5db;
                padding: 3px 6px;
                vertical-align: middle;
            }
            .ipos5-table.ipos5-kas-table th {
                background: #1B5E20;
                border: 1px solid #14532d;
                color: #ffffff;
            }
            .ipos5-table.ipos5-kas-table td {
                border: 1px solid #D0D7D4;
            }
            .ipos5-table.ipos5-kas-table tbody tr:nth-child(odd) {
                background-color: #ffffff;
            }
            .ipos5-table.ipos5-kas-table tbody tr:nth-child(even) {
                background-color: #E8F5E9;
            }
            .ipos5-table.ipos5-kas-table tbody tr:hover {
                background-color: #dcfce7;
            }
            .ipos5-table.ipos5-kas-table tbody tr.ipos5-kas-row-editing {
                background-color: #fffbeb;
            }
            .ipos5-table.ipos5-kas-table tfoot td {
                background-color: #E8F5E9;
                border: 1px solid #D0D7D4;
                color: #14532d;
                font-weight: 700;
            }
            .ipos5-row-header {
                background: #f3f4f6 !important;
            }
            .ipos5-journal-master {
                background: #fefce8;
            }
            .ipos5-journal-master:hover {
                background: #fef9c3;
            }
            .ipos5-journal-selected {
                background: #dcfce7 !important;
                outline: 1px solid #166534;
            }
            .ipos5-journal-detail {
                background: #ffffff;
            }
            .ipos5-journal-detail:hover {
                background: #f9fafb;
            }
            .ipos5-collapse-btn {
                width: 18px;
                height: 18px;
                line-height: 16px;
                text-align: center;
                font-weight: 700;
                background: #ffffff;
                border: 1px solid #166534;
                border-radius: 2px;
                color: #14532d;
                cursor: pointer;
            }
            .ipos5-modal-backdrop {
                position: fixed;
                inset: 0;
                z-index: 60;
                background: rgba(15, 23, 42, 0.55);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 12px;
            }
            .ipos5-modal-card {
                background: #f3f4f6;
                border: 1px solid #14532d;
                border-radius: 2px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);
                overflow: hidden;
            }
            .ipos5-modal-head {
                background: #14532d;
                color: #ffffff;
                padding: 5px 10px;
                font-weight: 700;
                font-size: 11.5px;
                display: flex;
                align-items: center;
                justify-content: space-between;
            }
            /* Daftar Perkiraan (Chart of Accounts) iPOS 5 Layout - Tema Hijau Tua (#1B5E20 / #E8F5E9) */
            .coa-ipos5-shell {
                flex: 1 1 0%;
                min-height: 0;
                height: 100%;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .coa-top-area {
                flex-shrink: 0;
                padding: 8px 8px 0 8px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .coa-filter-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: flex-end;
                justify-content: space-between;
                gap: 8px;
                border-bottom: 2px solid #1B5E20;
                padding-top: 2px;
            }
            .coa-category-tabs {
                display: flex;
                flex-wrap: wrap;
                align-items: flex-end;
                gap: 2px;
            }
            .coa-cat-tab {
                height: 26px;
                line-height: 24px;
                padding: 0 11px;
                font-size: 11px;
                font-weight: 600;
                background: #f1f5f9;
                border: 1px solid #cbd5e1;
                border-bottom: none;
                border-radius: 3px 3px 0 0;
                color: #334155;
                cursor: pointer;
                white-space: nowrap;
                flex-shrink: 0;
                transition: background-color 0.12s ease, color 0.12s ease, border-color 0.12s ease;
            }
            .coa-cat-tab:hover:not(.active) {
                background: #E8F5E9;
                color: #1B5E20;
                border-color: #81c784;
            }
            .coa-cat-tab.active {
                background: #1B5E20;
                border-color: #1B5E20;
                color: #ffffff;
                font-weight: 700;
            }
            .coa-filter-actions {
                display: flex;
                align-items: center;
                gap: 6px;
                padding-bottom: 4px;
                flex-shrink: 0;
            }
            .coa-search-field {
                width: 215px;
                padding-left: 22px !important;
                padding-right: 18px !important;
            }
            .coa-saldo-awal-btn {
                border-color: #1B5E20 !important;
                color: #1B5E20 !important;
                background: #E8F5E9 !important;
            }
            .coa-saldo-awal-btn:hover {
                background: #c8e6c9 !important;
            }
            .coa-tree-grid-box {
                flex: 1 1 0%;
                margin: 0 8px;
                border: 1px solid #1B5E20;
                border-radius: 2px;
                min-height: 220px;
                max-height: none;
                overflow: auto;
                outline: none;
                background: #ffffff;
            }
            @media (min-width: 640px) {
                .coa-tree-grid-box {
                    min-height: 0;
                }
            }
            .coa-tree-grid-box:focus {
                box-shadow: 0 0 0 2px rgba(27, 94, 32, 0.25);
            }
            .coa-tree-table th {
                background: #1B5E20 !important;
                border: 1px solid #14532d !important;
                color: #ffffff !important;
                padding: 5px 8px;
                font-size: 11px;
                font-weight: 700;
            }
            .coa-tree-table td {
                border: 1px solid #d1d5db;
                padding: 4px 8px;
                cursor: pointer;
                user-select: none;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .coa-tree-table tbody tr.coa-row-header,
            .coa-tree-table tbody tr.coa-row-header {
                background-color: #E8F5E9 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .coa-tree-table tbody tr.coa-row-detail,
            .coa-tree-table tbody tr.coa-row-detail {
                background-color: #ffffff !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .coa-tree-table tbody tr.coa-row-header:hover:not(.coa-row-selected),
            .coa-tree-table tbody tr.coa-row-header:hover:not(.coa-row-selected) {
                background-color: #d7eed9 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .coa-tree-table tbody tr.coa-row-detail:hover:not(.coa-row-selected),
            .coa-tree-table tbody tr.coa-row-detail:hover:not(.coa-row-selected) {
                background-color: #f3faf3 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .coa-tree-table tbody tr.coa-row-selected,
            #mdi-workspace-host #view-akuntansi#view-akuntansi .coa-tree-table tbody tr.coa-row-selected:hover,
            .coa-tree-table tbody tr.coa-row-selected {
                background-color: #CBE6D6 !important;
                color: #0f3d16 !important;
                outline: 1.5px solid #1B5E20;
                outline-offset: -1px;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .coa-tree-table tbody tr.coa-row-selected td,
            .coa-tree-table tbody tr.coa-row-selected td {
                border-color: #9dc5ad !important;
            }
            .coa-tree-toggle {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 16px;
                height: 16px;
                margin-right: 6px;
                border-radius: 9999px;
                border: 1px solid #1B5E20;
                background: #ffffff;
                color: #1B5E20;
                font-size: 8.5px;
                cursor: pointer;
                flex-shrink: 0;
            }
            .coa-tree-toggle:hover {
                background: #1B5E20;
                color: #ffffff;
            }
            .coa-tree-toggle-sel {
                border-color: #14532d;
                background: #1B5E20;
                color: #ffffff;
            }
            .coa-tree-leaf-spacer {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 16px;
                height: 16px;
                margin-right: 6px;
                flex-shrink: 0;
            }
            .coa-ledger-quick {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 20px;
                height: 18px;
                border-radius: 2px;
                border: 1px solid transparent;
                color: #1B5E20;
                opacity: 0.45;
                font-size: 10px;
                cursor: pointer;
                flex-shrink: 0;
                background: transparent;
            }
            .coa-tree-table tbody tr:hover .coa-ledger-quick,
            .coa-ledger-quick:focus-visible {
                opacity: 1;
                background: #E8F5E9;
                border-color: #81c784;
            }
            .coa-ledger-quick-sel {
                opacity: 0.9 !important;
                color: #14532d !important;
            }
            .coa-ledger-quick-sel:hover {
                background: #E8F5E9 !important;
                border-color: #1B5E20 !important;
            }
            .coa-footer-dock {
                flex-shrink: 0;
                margin-top: auto;
                display: flex;
                flex-direction: column;
                background: #F4F9F6;
                border-top: 1px solid #D1E2D8;
            }
            .coa-bottom-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                background: #F4F9F6;
                padding: 6px 10px;
            }
            .coa-bottom-actions {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
            }
            .coa-bottom-right {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .coa-action-btn {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                height: 26px;
                padding: 0 11px;
                font-size: 11px;
                font-weight: 700;
                border-radius: 2px;
                cursor: pointer;
                white-space: nowrap;
                flex-shrink: 0;
                transition: background-color 0.12s ease, border-color 0.12s ease;
            }
            .coa-action-primary {
                background: #1B5E20;
                border: 1px solid #14532d;
                color: #ffffff;
            }
            .coa-action-primary:hover:not(:disabled) {
                background: #14532d;
            }
            .coa-action-secondary,
            .coa-action-danger {
                background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%);
                border: 1px solid #94a3b8;
                color: #1e293b;
            }
            .coa-action-secondary:hover:not(:disabled) {
                background: #E8F5E9;
                border-color: #1B5E20;
                color: #1B5E20;
            }
            .coa-action-danger:hover:not(:disabled) {
                background: #fef2f2;
                border-color: #dc2626;
                color: #b91c1c;
            }
            .coa-shortcut-hint {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 10px;
                font-size: 10.5px;
                color: #1E2923;
                background: #E6F2EB;
                border-top: 1px solid #D1E2D8;
                padding: 4px 10px;
            }
            /* Kas Masuk & Kas Keluar Desktop iPOS 5 Layout (Single-Tab MDI, 11px Tahoma, Flat DataGrid) */
            .kas-ipos5-shell,
            .kas-ipos5-shell * {
                font-family: Tahoma, 'Segoe UI', Arial, sans-serif;
                font-size: 11px;
            }
            .kas-ipos5-shell {
                flex: 1 1 0%;
                min-height: 0;
                height: 100%;
                display: flex;
                flex-direction: column;
                gap: 0;
                padding-top: 0;
                background: #ffffff;
                color: #111827;
            }
            .kas-ipos5-shell .tabular-nums {
                font-variant-numeric: tabular-nums;
            }
            .kas-tab-panel {
                flex: 1 1 0%;
                min-height: 0;
                display: flex;
                flex-direction: column;
                gap: 0;
                background: #ffffff;
            }
            .kas-filter-card {
                flex-shrink: 0;
                margin: 6px 8px 6px 8px;
                padding: 7px 10px;
                background: #ffffff;
                border: 1px solid #D1E2D8;
                border-radius: 2px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .kas-filter-row {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
            }
            .kas-filter-lbl {
                font-size: 11px;
                font-weight: 700;
                color: #1E2923;
                min-width: 82px;
                white-space: nowrap;
            }
            .kas-sort-btn {
                width: 24px;
                height: 22px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid #cbd5e1;
                border-radius: 2px;
                background: #ffffff;
                color: #475569;
                cursor: pointer;
                font-size: 11px;
            }
            .kas-sort-btn:hover:not(.active) {
                background: #E8F5E9;
                color: #1B5E20;
                border-color: #81c784;
            }
            .kas-sort-btn.active {
                background: #1B5E20;
                border-color: #14532d;
                color: #ffffff;
            }
            .kas-grid-box {
                flex: 1 1 0%;
                margin: 0 8px 6px 8px;
                border: 1px solid #1B5E20;
                border-radius: 2px;
                min-height: 220px;
                max-height: none;
                overflow: auto;
                outline: none;
                background: #ffffff;
            }
            @media (min-width: 640px) {
                .kas-grid-box {
                    min-height: 0;
                }
            }
            .kas-grid-box:focus {
                box-shadow: 0 0 0 2px rgba(27, 94, 32, 0.22);
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-ipos5-table th,
            .kas-ipos5-table th {
                background: #1B5E20 !important;
                border: 1px solid #14532d !important;
                color: #ffffff !important;
                padding: 4px 7px;
                font-size: 11px;
                font-weight: 700;
            }
            .kas-ipos5-table td {
                border: 1px solid #D0D7D4;
                padding: 3px 7px;
                font-size: 11px;
                vertical-align: middle;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-ipos5-table:not(.kas-detail-table) tbody tr:nth-child(odd),
            .kas-ipos5-table:not(.kas-detail-table) tbody tr:nth-child(odd) {
                background-color: #ffffff !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-ipos5-table:not(.kas-detail-table) tbody tr:nth-child(even),
            .kas-ipos5-table:not(.kas-detail-table) tbody tr:nth-child(even) {
                background-color: #E8F5E9 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-ipos5-table:not(.kas-detail-table) tbody tr:hover:not(.kas-row-selected),
            .kas-ipos5-table:not(.kas-detail-table) tbody tr:hover:not(.kas-row-selected) {
                background-color: #d7eed9 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-ipos5-table tbody tr.kas-row-selected,
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-ipos5-table tbody tr.kas-row-selected:hover,
            .kas-ipos5-table tbody tr.kas-row-selected {
                background-color: #CBE6D6 !important;
                color: #0f3d16 !important;
                outline: 1.5px solid #1B5E20;
                outline-offset: -1px;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-ipos5-table tbody tr.kas-row-selected td,
            .kas-ipos5-table tbody tr.kas-row-selected td {
                border-color: #9dc5ad !important;
            }

            /* Header Form 3 Kolom Sejajar Desktop (Input 21px, Label rata kanan & vertically centered) */
            .kas-form-header-card {
                flex-shrink: 0;
                margin: 0;
                padding: 8px 10px 5px 10px;
                background: #f8fafc;
                border-bottom: 1px solid #d1d5db;
            }
            .kas-form-hdr-grid {
                display: grid;
                grid-template-columns: 1fr;
                gap: 8px;
                align-items: start;
            }
            @media (min-width: 768px) {
                .kas-form-hdr-grid {
                    grid-template-columns: 235px minmax(340px, 1fr) 152px;
                    gap: 14px;
                }
            }
            .kas-hdr-col {
                display: flex;
                flex-direction: column;
                gap: 4px;
                min-width: 0;
            }
            .kas-hdr-field-row {
                display: flex;
                align-items: center;
                gap: 6px;
                min-height: 21px;
                min-width: 0;
            }
            .kas-hdr-lbl {
                width: 96px;
                height: 21px;
                flex-shrink: 0;
                display: flex;
                align-items: center;
                justify-content: flex-end;
                text-align: right;
                font-size: 11px;
                font-weight: 600;
                color: #1f2937;
                white-space: nowrap;
            }
            .kas-hdr-lbl-left {
                width: 82px;
            }
            .kas-hdr-lbl-sm {
                width: 40px;
                height: 21px;
                flex-shrink: 0;
                display: flex;
                align-items: center;
                justify-content: flex-end;
                text-align: right;
                font-size: 11px;
                font-weight: 600;
                color: #1f2937;
                white-space: nowrap;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-hdr-input,
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-hdr-select,
            .kas-hdr-input,
            .kas-hdr-select {
                height: 21px !important;
                min-height: 21px !important;
                max-height: 21px !important;
                line-height: 19px !important;
                padding: 0 5px !important;
                font-size: 11px !important;
                font-family: Tahoma, 'Segoe UI', Arial, sans-serif !important;
                border: 1px solid #9ca3af !important;
                border-radius: 2px !important;
                background: #ffffff !important;
                color: #111827 !important;
                box-sizing: border-box !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-hdr-input[readonly],
            .kas-hdr-input[readonly] {
                background: #f1f5f9 !important;
                color: #334155 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-hdr-input:focus,
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-hdr-select:focus,
            .kas-hdr-input:focus,
            .kas-hdr-select:focus {
                border-color: #1B5E20 !important;
                box-shadow: 0 0 0 1px rgba(27, 94, 32, 0.25) !important;
                outline: none !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-wallet-bal-box,
            .kas-wallet-bal-box {
                background: #E8F5E9 !important;
                color: #1B5E20 !important;
                border-color: #81c784 !important;
                font-weight: 700;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-total-box.is-zero,
            .kas-total-box.is-zero {
                background: #fef2f2 !important;
                color: #991b1b !important;
                border-color: #fca5a5 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-total-box.is-positive,
            .kas-total-box.is-positive {
                background: #E8F5E9 !important;
                color: #1B5E20 !important;
                border-color: #1B5E20 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-hdr-input.kas-total-box:not([readonly]):focus,
            .kas-hdr-input.kas-total-box:not([readonly]):focus {
                border-color: #1B5E20 !important;
                box-shadow: 0 0 0 1px rgba(27, 94, 32, 0.35) !important;
            }
            .kas-detail-section-title {
                margin-top: 6px;
                padding-top: 2px;
                font-size: 11px;
                font-weight: 700;
                color: #1B5E20;
            }

            /* DataGrid Detail Tanpa Bingkai Luar & Tanpa "Kolom dalam Kolom" */
            .kas-detail-grid-wrap {
                flex: 1 1 0%;
                min-height: 180px;
                margin: 0 !important;
                border: none !important;
                border-radius: 0 !important;
                overflow: auto;
                outline: none;
                background: #ffffff;
            }
            @media (min-width: 640px) {
                .kas-detail-grid-wrap {
                    min-height: 0;
                }
            }
            .kas-detail-table {
                width: 100%;
                border-collapse: collapse;
                table-layout: fixed;
                font-family: Tahoma, 'Segoe UI', Arial, sans-serif;
                font-size: 11px;
                background: #ffffff;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table thead th,
            .kas-detail-table thead th {
                position: sticky;
                top: 0;
                z-index: 2;
                height: 22px;
                padding: 0 5px !important;
                font-size: 11px !important;
                font-weight: 700 !important;
                background: #1B5E20 !important;
                color: #ffffff !important;
                border: none !important;
                border-right: 1px solid #14532d !important;
                border-bottom: 1px solid #14532d !important;
                vertical-align: middle !important;
                white-space: nowrap;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table thead th:last-child,
            .kas-detail-table thead th:last-child {
                border-right: none !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table tbody tr,
            .kas-detail-table tbody tr {
                height: 20px !important;
                background-color: #ffffff !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table tbody tr:nth-child(even),
            .kas-detail-table tbody tr:nth-child(even) {
                background-color: #f8fafc !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table tbody tr:hover:not(.kas-detail-row-active),
            .kas-detail-table tbody tr:hover:not(.kas-detail-row-active) {
                background-color: #f3faf3 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table tbody tr.kas-detail-row-active,
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table tbody tr.kas-detail-row-active:hover,
            .kas-detail-table tbody tr.kas-detail-row-active {
                background-color: #E8F5E9 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table tbody td,
            .kas-detail-table tbody td {
                padding: 0 !important;
                height: 20px !important;
                line-height: 20px !important;
                border: none !important;
                border-right: 1px solid #d1d5db !important;
                vertical-align: middle !important;
                overflow: hidden;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table tbody td:last-child,
            .kas-detail-table tbody td:last-child {
                border-right: none !important;
            }
            .kas-ind-cell,
            .kas-no-cell {
                width: 100%;
                height: 20px;
                line-height: 20px;
                text-align: center;
                font-size: 11px;
                user-select: none;
                outline: none;
                cursor: pointer;
            }
            .kas-ind-cell {
                color: #1B5E20;
                font-weight: 700;
            }
            .kas-no-cell {
                color: #475569;
                font-variant-numeric: tabular-nums;
            }
            .kas-cell-code-wrap {
                display: flex;
                align-items: center;
                width: 100%;
                height: 20px;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table .kas-cell-input,
            .kas-detail-table .kas-cell-input {
                display: block;
                width: 100% !important;
                height: 20px !important;
                min-height: 20px !important;
                max-height: 20px !important;
                line-height: 20px !important;
                padding: 0 5px !important;
                margin: 0 !important;
                border: none !important;
                border-radius: 0 !important;
                outline: none !important;
                box-shadow: none !important;
                background: transparent !important;
                font-family: Tahoma, 'Segoe UI', Arial, sans-serif !important;
                font-size: 11px !important;
                color: #111827 !important;
                box-sizing: border-box !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table .kas-cell-input:focus,
            .kas-detail-table .kas-cell-input:focus {
                background: #fefce8 !important;
                box-shadow: inset 0 0 0 1px #1B5E20 !important;
                border: none !important;
                border-radius: 0 !important;
                outline: none !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-detail-table .kas-cell-input[readonly],
            .kas-detail-table .kas-cell-input[readonly] {
                background: transparent !important;
                color: #334155 !important;
                cursor: default;
            }
            .kas-cell-lookup-btn {
                width: 18px;
                height: 20px;
                padding: 0;
                margin: 0;
                border: none;
                border-left: 1px solid #d1d5db;
                border-radius: 0;
                background: #F4F6F4;
                color: #334155;
                font-size: 10px;
                line-height: 20px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex-shrink: 0;
            }
            .kas-cell-lookup-btn:hover {
                background: #E8F5E9;
                color: #1B5E20;
            }

            /* Form Tambah Kas Transfer (2 Kolom Bersih ala iPOS 5) */
            .kas-trf-form-body {
                flex: 1 1 0%;
                min-height: 0;
                overflow: auto;
                padding: 12px 14px;
                background: #ffffff;
            }
            .kas-trf-layout {
                display: flex;
                flex-direction: column;
                gap: 12px;
                justify-content: space-between;
            }
            @media (min-width: 768px) {
                .kas-trf-layout {
                    flex-direction: row;
                    align-items: flex-start;
                    gap: 24px;
                }
            }
            .kas-trf-left {
                flex: 1 1 auto;
                max-width: 600px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .kas-trf-right {
                width: 100%;
                display: flex;
                flex-direction: column;
                gap: 5px;
                flex-shrink: 0;
            }
            @media (min-width: 768px) {
                .kas-trf-right {
                    width: 168px;
                }
            }
            .kas-trf-lbl {
                width: 96px;
                height: 21px;
                flex-shrink: 0;
                display: flex;
                align-items: center;
                justify-content: flex-end;
                text-align: right;
                font-size: 11px;
                font-weight: 600;
                color: #1f2937;
                white-space: nowrap;
            }
            .kas-trf-lbl-top {
                align-items: flex-start;
                padding-top: 3px;
                height: auto;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-trf-textarea,
            .kas-trf-textarea {
                width: 100%;
                min-height: 58px;
                padding: 4px 6px !important;
                font-size: 11px !important;
                line-height: 1.4 !important;
                font-family: Tahoma, 'Segoe UI', Arial, sans-serif !important;
                border: 1px solid #9ca3af !important;
                border-radius: 2px !important;
                background: #ffffff !important;
                color: #111827 !important;
                resize: vertical;
                box-sizing: border-box !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .kas-trf-textarea:focus,
            .kas-trf-textarea:focus {
                border-color: #1B5E20 !important;
                box-shadow: 0 0 0 1px rgba(27, 94, 32, 0.25) !important;
                outline: none !important;
            }

            /* Docked Footer Menempel Rata (Tanpa Mengambang) */
            .kas-footer-dock {
                flex-shrink: 0;
                width: 100%;
                margin: 0;
                margin-top: auto;
                display: flex;
                flex-direction: column;
                background: #F4F6F4;
                border-top: 1px solid #CBD5E1;
                border-radius: 0;
                box-shadow: none;
            }
            .kas-detail-summary-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                width: 100%;
                margin: 0;
                padding: 5px 12px;
                background: #F8FAF8;
                border-bottom: 1px solid #CBD5E1;
            }
            .kas-hapus-detail-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                height: 21px;
                padding: 0 8px;
                font-size: 11px;
                font-weight: 600;
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 2px;
                color: #334155;
                cursor: pointer;
                white-space: nowrap;
            }
            .kas-hapus-detail-btn:hover {
                background: #fef2f2;
                border-color: #fca5a5;
                color: #b91c1c;
            }
            .kas-bottom-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                width: 100%;
                margin: 0;
                background: #F4F6F4;
                padding: 6px 12px;
                border-radius: 0;
                box-shadow: none;
            }
            .kas-bottom-actions {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
            }
            .kas-bottom-right {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .kas-nav-btn {
                width: 24px;
                height: 24px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%);
                border: 1px solid #94a3b8;
                border-radius: 2px;
                color: #1e293b;
                cursor: pointer;
                font-size: 11px;
            }
            .kas-nav-btn:hover {
                background: #E8F5E9;
                border-color: #1B5E20;
                color: #1B5E20;
            }
            .kas-action-btn {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                height: 24px;
                padding: 0 10px;
                font-size: 11px;
                font-weight: 700;
                border-radius: 2px;
                cursor: pointer;
                white-space: nowrap;
                flex-shrink: 0;
                transition: background-color 0.12s ease, border-color 0.12s ease;
            }
            .kas-action-primary {
                background: #1B5E20;
                border: 1px solid #14532d;
                color: #ffffff;
            }
            .kas-action-primary:hover:not(:disabled) {
                background: #14532d;
            }
            .kas-action-secondary,
            .kas-action-danger {
                background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%);
                border: 1px solid #94a3b8;
                color: #1e293b;
            }
            .kas-action-secondary:hover:not(:disabled) {
                background: #E8F5E9;
                border-color: #1B5E20;
                color: #1B5E20;
            }
            .kas-action-danger:hover:not(:disabled) {
                background: #fef2f2;
                border-color: #dc2626;
                color: #b91c1c;
            }
            .kas-shortcut-hint {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 10px;
                width: 100%;
                margin: 0;
                font-size: 10.5px;
                color: #1E2923;
                background: #E8F5E9;
                border-top: 1px solid #CBD5E1;
                padding: 4px 12px;
            }
            /* Saldo Awal Piutang & Utang Combobox + DataGridView */
            .sahp-combo-menu {
                position: absolute;
                left: 0;
                right: 28px;
                top: 22px;
                z-index: 45;
                max-height: 230px;
                overflow-y: auto;
                background: #ffffff;
                border: 1px solid #1B5E20;
                border-radius: 2px;
                box-shadow: 0 6px 16px rgba(15, 23, 42, 0.16);
            }
            .sahp-combo-item {
                width: 100%;
                display: flex;
                align-items: center;
                padding: 4px 7px;
                text-align: left;
                font-size: 11px;
                background: #ffffff;
                border: none;
                border-bottom: 1px solid #e5e7eb;
                cursor: pointer;
            }
            .sahp-combo-item:last-child {
                border-bottom: none;
            }
            .sahp-combo-item:hover,
            .sahp-combo-item.is-hi {
                background: #E8F5E9;
                color: #14532d;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .sahp-grid-table tbody td,
            .sahp-grid-table tbody td {
                border-bottom: 1px solid #e2e8f0 !important;
            }
        `;
        const st = document.createElement('style');
        st.id = 'ipos5-akuntansi-styles';
        st.textContent = css;
        document.head.appendChild(st);
        styleInjected = true;
    }

    function renderLabaRugi() {
        const S = global.AccountingStore;
        const fmtRp = S.fmtRp;
        const pl = typeof global.accProfit === 'function' ? global.accProfit() : { pos: 0, ppob: 0, bri: 0, svc: 0, pendapatan: 0, cogs: 0, kotor: 0, byCat: {}, biaya: 0, opn: 0, bersih: 0 };
        const row = (lbl, val, cls = '', bold = false) =>
            `<tr><td class="${bold ? 'font-bold text-[#14532d]' : ''} ${cls}">${lbl}</td><td class="text-right font-mono tabular-nums ${bold ? 'font-bold' : ''} ${cls}">${val}</td></tr>`;
        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left">
                        <span class="ipos5-page-title"><i class="fas fa-balance-scale mr-1.5"></i>Laporan Laba Rugi Usaha</span>
                    </div>
                    <div class="ipos5-toolbar-right">
                        <label class="font-bold">Periode:</label>
                        <select onchange="document.getElementById('acc-period').value=this.value;AkuntansiModule.render();" class="ipos5-select">
                            <option value="HARI_INI" ${document.getElementById('acc-period')?.value === 'HARI_INI' ? 'selected' : ''}>Hari Ini</option>
                            <option value="BULAN_INI" ${(!document.getElementById('acc-period') || document.getElementById('acc-period')?.value === 'BULAN_INI') ? 'selected' : ''}>Bulan Ini</option>
                            <option value="SEMUA" ${document.getElementById('acc-period')?.value === 'SEMUA' ? 'selected' : ''}>Semua Waktu</option>
                        </select>
                    </div>
                </div>
                <div class="ipos5-table-box">
                    <table class="ipos5-table">
                        <thead><tr><th class="text-left">Pos Pendapatan / Beban</th><th class="w-44 text-right">Nilai (Rp)</th></tr></thead>
                        <tbody>
                            ${row('Penjualan Kasir &amp; Faktur (POS, bersih retur)', fmtRp(pl.pos))}
                            ${row('Pendapatan Pulsa, Kuota &amp; PPOB', fmtRp(pl.ppob))}
                            ${row('Pendapatan Jasa &amp; Admin BRILink', fmtRp(pl.bri))}
                            ${row('Pendapatan Jasa Service HP', fmtRp(pl.svc))}
                            ${row('TOTAL PENDAPATAN USAHA', fmtRp(pl.pendapatan), 'bg-[#f3f4f6]', true)}
                            ${row('HPP Barang &amp; Modal Deposit PPOB/BRILink', `(${fmtRp(pl.cogs)})`, 'text-red-700')}
                            ${row('LABA KOTOR', fmtRp(pl.kotor), 'bg-[#ecfdf5] text-[#14532d]', true)}
                            ${(pl.expAccounts && pl.expAccounts.length)
                                ? pl.expAccounts.map(a => row(`${S.esc(a.code)} ${S.esc(a.name)}`, `(${fmtRp(a.amount)})`, 'text-red-700')).join('') +
                                  row('TOTAL BIAYA OPERASIONAL', `(${fmtRp(pl.biaya)})`, 'bg-[#fef2f2] text-red-700', true)
                                : (Object.entries(pl.byCat || {}).map(([c, v]) => row('Biaya ' + S.esc(c), `(${fmtRp(v)})`, 'text-red-700')).join('') || row('Biaya Operasional', '(0)', 'text-red-700'))}
                            ${row('Selisih Stok Opname', fmtRp(pl.opn), pl.opn < 0 ? 'text-red-700' : 'text-[#166534]')}
                            ${(pl.cashOpnameIncome || 0) !== 0 ? row('Pendapatan Selisih Kas &amp; Bank (4-9000)', fmtRp(pl.cashOpnameIncome), 'text-[#166534]') : ''}
                            ${(pl.cashOpnameExpense || 0) !== 0 ? row('Beban Selisih Kas &amp; Bank (6-9000, termasuk di Biaya Operasional)', `(${fmtRp(pl.cashOpnameExpense)})`, 'text-slate-500 italic') : ''}
                            ${row(pl.bersih >= 0 ? 'LABA BERSIH USAHA' : 'RUGI BERSIH USAHA', fmtRp(pl.bersih), `bg-[#dcfce7] ${pl.bersih >= 0 ? 'text-[#14532d]' : 'text-red-700'}`, true)}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function fmtNeracaRp(n) {
        const num = Number(n) || 0;
        const clean = Math.abs(num) < 0.005 ? 0 : num;
        const hasFrac = Math.abs(clean - Math.round(clean)) >= 0.005;
        const absStr = Math.abs(clean).toLocaleString('id-ID', {
            minimumFractionDigits: hasFrac ? 2 : 0,
            maximumFractionDigits: 2
        });
        return clean < 0 ? `-${absStr}` : absStr;
    }

    function fmtIndoDay(isoDay) {
        const parts = String(isoDay || '').split('-');
        if (parts.length !== 3) return isoDay || '-';
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    function renderDiffCell(currVal, prevVal, isTotalRow = false) {
        const diff = (Number(currVal) || 0) - (Number(prevVal) || 0);
        const cleanDiff = Math.abs(diff) < 0.005 ? 0 : diff;
        if (cleanDiff === 0) {
            return `<td class="text-right font-mono tabular-nums text-slate-400">-</td>`;
        }
        const isPos = cleanDiff > 0;
        const cls = isTotalRow
            ? (isPos ? 'text-[#15803d] bg-[#bbf7d0]/60' : 'text-[#b91c1c] bg-[#fecaca]/60')
            : (isPos ? 'text-[#15803d] bg-[#f0fdf4]' : 'text-[#b91c1c] bg-[#fef2f2]');
        return `<td class="text-right font-mono tabular-nums font-semibold ${cls}">${isPos ? '+' : ''}${fmtNeracaRp(cleanDiff)}</td>`;
    }

    function renderNeraca() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const cutOffDate = neracaState.cutOffDate || S.todayIso();
        neracaState.cutOffDate = cutOffDate;
        const compareH1 = neracaState.compareH1 !== false;
        const prevDate = typeof S.getPrevIsoDay === 'function' ? S.getPrevIsoDay(cutOffDate) : cutOffDate;

        const currSnap = S.getNeracaSnapshot(cutOffDate);
        const prevSnap = compareH1 ? S.getNeracaSnapshot(prevDate) : null;
        const prevAktivaMap = new Map((prevSnap?.aktivaRows || []).map(r => [r.code, r.val]));
        const prevPasivaMap = new Map((prevSnap?.pasivaRows || []).map(r => [r.code, r.val]));

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left flex-wrap">
                        <span class="ipos5-page-title"><i class="fas fa-landmark mr-1.5"></i>Neraca Keuangan (Posisi Aktiva vs Kewajiban &amp; Modal)</span>
                    </div>
                    <div class="ipos5-toolbar-right flex-wrap">
                        <label for="neraca-cutoff-date" class="font-bold text-[#14532d]">Per Tanggal (Cut-Off):</label>
                        <input type="date"
                            id="neraca-cutoff-date"
                            value="${esc(cutOffDate)}"
                            onchange="AkuntansiModule.setNeracaCutOff(this.value)"
                            class="ipos5-input font-mono w-32"
                            title="Pilih tanggal cut-off posisi Neraca s/d pukul 23:59:59">
                        <label class="inline-flex items-center gap-1.5 cursor-pointer select-none px-2 py-0.5 rounded-[2px] border border-[#cbd5e1] bg-[#f8fafc] hover:bg-[#ecfdf5] text-[#14532d] font-semibold">
                            <input type="checkbox"
                                id="neraca-compare-h1"
                                ${compareH1 ? 'checked' : ''}
                                onchange="AkuntansiModule.setNeracaCompareH1(this.checked)"
                                class="accent-[#14532d] cursor-pointer">
                            <span>Bandingkan dengan Hari Sebelumnya (H-1)</span>
                        </label>
                        <button type="button"
                            onclick="AkuntansiModule.refreshNeraca()"
                            class="ipos5-btn-primary">
                            <i class="fas fa-sync-alt mr-1"></i>Tampilkan / Refresh
                        </button>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    <div class="ipos5-table-box">
                        <table class="ipos5-table">
                            <thead>
                                <tr>
                                    <th class="${compareH1 ? 'w-20' : 'w-24'} text-left">Kode</th>
                                    <th class="text-left">AKTIVA / HARTA</th>
                                    ${compareH1 ? `
                                        <th class="w-28 text-right">Saldo Kemarin<br><span class="text-[9.5px] font-normal text-emerald-100">(${esc(fmtIndoDay(prevDate))})</span></th>
                                        <th class="w-28 text-right">Saldo Per Tanggal<br><span class="text-[9.5px] font-normal text-emerald-100">(${esc(fmtIndoDay(cutOffDate))})</span></th>
                                        <th class="w-24 text-right">Perubahan<br><span class="text-[9.5px] font-normal text-emerald-100">(+/-)</span></th>
                                    ` : `
                                        <th class="w-36 text-right">Saldo Per Tanggal (${esc(fmtIndoDay(cutOffDate))})</th>
                                    `}
                                </tr>
                            </thead>
                            <tbody>
                                ${currSnap.aktivaRows.map(r => {
                                    const prevVal = prevAktivaMap.get(r.code) || 0;
                                    if (compareH1) {
                                        return `
                                            <tr>
                                                <td class="font-mono">${esc(r.code)}</td>
                                                <td>${esc(r.name)}</td>
                                                <td class="text-right font-mono tabular-nums text-slate-600">${fmtNeracaRp(prevVal)}</td>
                                                <td class="text-right font-mono tabular-nums font-semibold ${r.val < 0 ? 'text-red-700' : ''}">${fmtNeracaRp(r.val)}</td>
                                                ${renderDiffCell(r.val, prevVal)}
                                            </tr>
                                        `;
                                    }
                                    return `
                                        <tr>
                                            <td class="font-mono">${esc(r.code)}</td>
                                            <td>${esc(r.name)}</td>
                                            <td class="text-right font-mono tabular-nums ${r.val < 0 ? 'text-red-700' : ''}">${fmtNeracaRp(r.val)}</td>
                                        </tr>
                                    `;
                                }).join('')}
                                ${compareH1 ? `
                                    <tr class="bg-[#dcfce7] font-bold text-[#14532d]">
                                        <td colspan="2">TOTAL AKTIVA</td>
                                        <td class="text-right font-mono tabular-nums">Rp ${fmtNeracaRp(prevSnap.totAktiva)}</td>
                                        <td class="text-right font-mono tabular-nums">Rp ${fmtNeracaRp(currSnap.totAktiva)}</td>
                                        ${renderDiffCell(currSnap.totAktiva, prevSnap.totAktiva, true)}
                                    </tr>
                                ` : `
                                    <tr class="bg-[#dcfce7] font-bold text-[#14532d]">
                                        <td colspan="2">TOTAL AKTIVA</td>
                                        <td class="text-right font-mono tabular-nums">Rp ${fmtNeracaRp(currSnap.totAktiva)}</td>
                                    </tr>
                                `}
                            </tbody>
                        </table>
                    </div>

                    <div class="ipos5-table-box">
                        <table class="ipos5-table">
                            <thead>
                                <tr>
                                    <th class="${compareH1 ? 'w-20' : 'w-24'} text-left">Kode</th>
                                    <th class="text-left">KEWAJIBAN &amp; MODAL</th>
                                    ${compareH1 ? `
                                        <th class="w-28 text-right">Saldo Kemarin<br><span class="text-[9.5px] font-normal text-emerald-100">(${esc(fmtIndoDay(prevDate))})</span></th>
                                        <th class="w-28 text-right">Saldo Per Tanggal<br><span class="text-[9.5px] font-normal text-emerald-100">(${esc(fmtIndoDay(cutOffDate))})</span></th>
                                        <th class="w-24 text-right">Perubahan<br><span class="text-[9.5px] font-normal text-emerald-100">(+/-)</span></th>
                                    ` : `
                                        <th class="w-36 text-right">Saldo Per Tanggal (${esc(fmtIndoDay(cutOffDate))})</th>
                                    `}
                                </tr>
                            </thead>
                            <tbody>
                                ${currSnap.pasivaRows.map(r => {
                                    const prevVal = prevPasivaMap.get(r.code) || 0;
                                    if (compareH1) {
                                        return `
                                            <tr>
                                                <td class="font-mono">${esc(r.code)}</td>
                                                <td>${esc(r.name)}</td>
                                                <td class="text-right font-mono tabular-nums text-slate-600">${fmtNeracaRp(prevVal)}</td>
                                                <td class="text-right font-mono tabular-nums font-semibold ${r.val < 0 ? 'text-red-700' : ''}">${fmtNeracaRp(r.val)}</td>
                                                ${renderDiffCell(r.val, prevVal)}
                                            </tr>
                                        `;
                                    }
                                    return `
                                        <tr>
                                            <td class="font-mono">${esc(r.code)}</td>
                                            <td>${esc(r.name)}</td>
                                            <td class="text-right font-mono tabular-nums ${r.val < 0 ? 'text-red-700' : ''}">${fmtNeracaRp(r.val)}</td>
                                        </tr>
                                    `;
                                }).join('')}
                                ${compareH1 ? `
                                    <tr>
                                        <td class="font-mono">3-9999</td>
                                        <td class="italic">Laba / Rugi Periode Berjalan</td>
                                        <td class="text-right font-mono tabular-nums ${prevSnap.labaBerjalan < 0 ? 'text-red-700' : 'text-slate-600'}">${fmtNeracaRp(prevSnap.labaBerjalan)}</td>
                                        <td class="text-right font-mono tabular-nums font-semibold ${currSnap.labaBerjalan < 0 ? 'text-red-700' : 'text-[#166534]'}">${fmtNeracaRp(currSnap.labaBerjalan)}</td>
                                        ${renderDiffCell(currSnap.labaBerjalan, prevSnap.labaBerjalan)}
                                    </tr>
                                    <tr class="bg-[#dcfce7] font-bold text-[#14532d]">
                                        <td colspan="2">TOTAL KEWAJIBAN &amp; MODAL</td>
                                        <td class="text-right font-mono tabular-nums">Rp ${fmtNeracaRp(prevSnap.totKewajibanDanModal)}</td>
                                        <td class="text-right font-mono tabular-nums">Rp ${fmtNeracaRp(currSnap.totKewajibanDanModal)}</td>
                                        ${renderDiffCell(currSnap.totKewajibanDanModal, prevSnap.totKewajibanDanModal, true)}
                                    </tr>
                                ` : `
                                    <tr>
                                        <td class="font-mono">3-9999</td>
                                        <td class="italic">Laba / Rugi Periode Berjalan</td>
                                        <td class="text-right font-mono tabular-nums ${currSnap.labaBerjalan < 0 ? 'text-red-700' : 'text-[#166534]'}">${fmtNeracaRp(currSnap.labaBerjalan)}</td>
                                    </tr>
                                    <tr class="bg-[#dcfce7] font-bold text-[#14532d]">
                                        <td colspan="2">TOTAL KEWAJIBAN &amp; MODAL</td>
                                        <td class="text-right font-mono tabular-nums">Rp ${fmtNeracaRp(currSnap.totKewajibanDanModal)}</td>
                                    </tr>
                                `}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left flex-wrap gap-2">
                        <span class="text-[#374151]">
                            <i class="far fa-clock mr-1 text-[#166534]"></i>Posisi s/d Tanggal: <b>${esc(fmtIndoDay(cutOffDate))} 23:59:59</b>
                            ${compareH1 ? `<span class="text-slate-500 ml-2">(Pembanding H-1: ${esc(fmtIndoDay(prevDate))} 23:59:59)</span>` : ''}
                        </span>
                    </div>
                    <div class="ipos5-toolbar-right flex-wrap gap-2">
                        <span class="font-mono text-[#14532d]">Total Aktiva: <b>Rp ${fmtNeracaRp(currSnap.totAktiva)}</b></span>
                        <span class="text-slate-400">|</span>
                        <span class="font-mono text-[#14532d]">Total Kewajiban &amp; Modal: <b>Rp ${fmtNeracaRp(currSnap.totKewajibanDanModal)}</b></span>
                        <span class="px-2 py-0.5 rounded-[2px] border font-bold ${currSnap.isBalanced
                            ? 'bg-[#dcfce7] border-[#166534] text-[#14532d]'
                            : 'bg-[#fef2f2] border-[#b91c1c] text-[#b91c1c]'}">
                            ${currSnap.isBalanced
                                ? '<i class="fas fa-check-circle mr-1"></i>BALANCE'
                                : `<i class="fas fa-exclamation-triangle mr-1"></i>TIDAK SEIMBANG (Selisih: Rp ${fmtNeracaRp(currSnap.selisih)})`}
                        </span>
                    </div>
                </div>
            </div>
        `;
    }

    function setNeracaCutOff(dateStr) {
        neracaState.cutOffDate = String(dateStr || '').trim() || global.AccountingStore.todayIso();
        render();
    }

    function setNeracaCompareH1(enabled) {
        neracaState.compareH1 = Boolean(enabled);
        render();
    }

    function refreshNeraca() {
        const dateEl = document.getElementById('neraca-cutoff-date');
        const cmpEl = document.getElementById('neraca-compare-h1');
        if (dateEl && dateEl.value) neracaState.cutOffDate = dateEl.value;
        if (cmpEl) neracaState.compareH1 = Boolean(cmpEl.checked);
        render();
    }

    function setTab(subId) {
        const norm = normalizeSub(subId);
        if (norm !== 'tambah_kas_masuk' && norm !== 'tambah_kas_keluar' && norm !== 'tambah_kas_transfer') {
            global.AkuntansiKasTransaksi?.stopLiveClock?.();
        }
        activeTab = norm;
        if (global.activeSubState) global.activeSubState.akuntansi = norm;
        if (typeof global.openGlobalViewTab === 'function') {
            const cur = typeof global.getActiveGlobalTab === 'function' ? global.getActiveGlobalTab() : null;
            if (!cur || cur.viewId !== 'akuntansi' || cur.subOpt !== norm) {
                global.openGlobalViewTab('akuntansi', norm);
                return;
            }
        }
        render();
    }

    function syncLegacySahpPane() {
        const sahpPane = document.getElementById('acc-saldoawal-hp-pane');
        if (sahpPane) {
            sahpPane.classList.add('hidden');
        }
    }

    function render(subOpt = null) {
        injectStyles();
        global.AccountingStore.ensureAccountingState();
        if (subOpt) activeTab = normalizeSub(subOpt);
        const host = document.getElementById('acc-ipos5-host');
        if (!host) return;
        lastRenderedTab = activeTab;

        if (activeTab !== 'tambah_kas_masuk' && activeTab !== 'tambah_kas_keluar' && activeTab !== 'tambah_kas_transfer') {
            global.AkuntansiKasTransaksi?.stopLiveClock?.();
        }
        let pageHtml = '';
        if (activeTab === 'daftar_perkiraan') pageHtml = global.AkuntansiDaftarPerkiraan.render();
        else if (activeTab === 'kas_masuk' || activeTab === 'tambah_kas_masuk' || activeTab === 'kas_keluar' || activeTab === 'tambah_kas_keluar' || activeTab === 'kas_transfer' || activeTab === 'tambah_kas_transfer') {
            pageHtml = global.AkuntansiKasTransaksi.render(activeTab);
        } else if (activeTab === 'deposit_pelanggan' || activeTab === 'deposit_supplier' || activeTab === 'deposit_saldo') {
            pageHtml = global.AkuntansiDepositSaldo.render(activeTab);
        } else if (activeTab === 'saldo_awal_hutang' || activeTab === 'saldo_awal_piutang') {
            pageHtml = global.AkuntansiSaldoAwalHP.render(activeTab);
        } else if (activeTab === 'daftar_jurnal') pageHtml = global.AkuntansiDaftarJurnal.render();
        else if (activeTab === 'buku_besar') pageHtml = global.AkuntansiBukuBesar.render();
        else if (activeTab === 'opname_dana') pageHtml = global.AkuntansiOpnameDana.render();
        else if (activeTab === 'labarugi') pageHtml = renderLabaRugi();
        else if (activeTab === 'neraca') pageHtml = renderNeraca();
        else if (activeTab === 'tutup_buku_bulanan') pageHtml = global.AkuntansiTutupBukuBulanan.render();
        else pageHtml = global.AkuntansiSaldoAwalSetting.render(activeTab);

        const isFullHeightTab = ['daftar_perkiraan', 'saldo_awal_perkiraan', 'saldo_awal_hutang', 'saldo_awal_piutang', 'kas_masuk', 'tambah_kas_masuk', 'kas_keluar', 'tambah_kas_keluar', 'kas_transfer', 'tambah_kas_transfer'].includes(activeTab);
        const viewSec = document.getElementById('view-akuntansi');
        const viewsShell = document.getElementById('mdi-views-shell');
        if (viewSec) {
            const wasHidden = viewSec.classList.contains('hidden');
            if (isFullHeightTab) {
                viewSec.className = (wasHidden ? 'hidden ' : '')
                    + 'w-full flex-1 h-full min-h-0 flex flex-col '
                    + (activeTab === 'saldo_awal_perkiraan' ? 'overflow-y-auto lg:overflow-hidden' : 'overflow-y-auto sm:overflow-hidden')
                    + ' bg-[#F4F9F6]';
            } else {
                viewSec.className = (wasHidden ? 'hidden ' : '') + 'w-full bg-[#f3f4f6] min-h-full space-y-2 pb-4';
            }
        }
        if (viewsShell && viewSec && !viewSec.classList.contains('hidden')) {
            if (isFullHeightTab) {
                viewsShell.className = activeTab === 'saldo_awal_perkiraan'
                    ? 'flex flex-col flex-1 h-full min-h-0 overflow-y-auto lg:overflow-hidden bg-[#F4F9F6]'
                    : 'flex flex-col flex-1 h-full min-h-0 overflow-y-auto sm:overflow-hidden bg-[#F4F9F6]';
            } else {
                viewsShell.className = 'flex flex-col flex-1 h-full overflow-y-auto bg-[#F4F9F6]';
            }
        }

        host.className = isFullHeightTab
            ? 'ipos5-acc-root flex-1 min-h-0 flex flex-col h-full p-0'
            : 'ipos5-acc-root p-2';
        host.innerHTML = global.AccountingRibbon.render(activeTab) + pageHtml;
        syncLegacySahpPane();
        if (typeof global.syncCloseBar === 'function') global.syncCloseBar();
    }

    function getSubMeta(subOpt) {
        const norm = normalizeSub(subOpt);
        return { norm, ...(SUB_META[norm] || SUB_META.daftar_perkiraan) };
    }

    function getActiveTab() {
        return activeTab;
    }

    global.AkuntansiModule = {
        SUB_META,
        normalizeSub,
        getSubMeta,
        getActiveTab,
        setTab,
        render,
        injectStyles,
        setNeracaCutOff,
        setNeracaCompareH1,
        refreshNeraca
    };
})(window);
