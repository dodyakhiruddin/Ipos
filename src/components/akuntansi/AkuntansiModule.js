/**
 * AkuntansiModule - Pengendali Utama Halaman Akuntansi Toko iPos 5.0 Edisi Ultimate
 * Membungkus AccountingRibbon 6 grup, seluruh sub-halaman Akuntansi baru,
 * mempertahankan Laba Rugi, Neraca, dan Saldo Awal H/P, serta menjaga sinkronisasi dengan modul PPOB.
 */
(function (global) {
    'use strict';

    const SUB_META = {
        daftar_perkiraan: { id: 'akuntansi-daftar-perkiraan', title: 'Daftar Perkiraan' },
        kas_masuk: { id: 'akuntansi-kas-masuk', title: 'Kas Masuk' },
        kas_keluar: { id: 'akuntansi-kas-keluar', title: 'Kas Keluar' },
        kas_transfer: { id: 'akuntansi-kas-transfer', title: 'Kas Transfer' },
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
                background: #18492b;
                border: 1px solid #133b22;
                border-bottom: 1px solid #133b22;
                border-radius: 2px;
                margin-bottom: 8px;
                overflow: hidden;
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
                height: 105px;
                padding: 4px 6px 3px 6px;
                gap: 0;
                box-sizing: border-box;
            }
            .ipos5-ribbon-group {
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                padding: 0 8px;
                flex-shrink: 0;
            }
            .ipos5-ribbon-sep {
                width: 0;
                border-left: 1px solid rgba(255, 255, 255, 0.16);
                margin: 3px 2px;
                align-self: stretch;
                flex-shrink: 0;
            }
            .ipos5-ribbon-items {
                display: flex;
                align-items: flex-start;
                gap: 4px;
                flex: 1;
            }
            .ipos5-rib-btn {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: flex-start;
                min-width: 62px;
                padding: 3px 6px;
                height: 72px;
                min-height: 72px;
                border: 1px solid transparent;
                border-radius: 2px;
                background: transparent;
                color: #f8fafc;
                cursor: pointer;
                transition: background-color 0.12s ease, border-color 0.12s ease;
                text-align: center;
                box-sizing: border-box;
                overflow: visible;
            }
            .ipos5-rib-btn:hover,
            .ipos5-rib-btn-sm:hover {
                background: rgba(255, 255, 255, 0.10);
                border-color: rgba(255, 255, 255, 0.18);
                color: #ffffff;
            }
            .ipos5-rib-btn.active,
            .ipos5-rib-btn-sm.active {
                background: rgba(15, 46, 34, 0.72);
                border-color: rgba(251, 191, 36, 0.5);
                box-shadow: inset 0 -2px 0 #fbbf24;
                color: #ffffff;
                font-weight: 600;
            }
            .ipos5-rib-ico {
                width: 32px;
                height: 32px;
                color: #fbbf24;
                display: flex;
                align-items: center;
                justify-content: center;
                margin-bottom: 3px;
                flex-shrink: 0;
            }
            .ipos5-rib-lbl {
                display: block;
                font-size: 11px;
                line-height: 1.15;
                white-space: nowrap;
                color: #f8fafc;
                overflow: visible;
            }
            .ipos5-rib-stack {
                display: flex;
                flex-direction: column;
                justify-content: flex-start;
                gap: 2px;
                padding: 0 2px;
                flex-shrink: 0;
            }
            .ipos5-rib-btn-sm {
                display: flex;
                flex-direction: row;
                align-items: center;
                justify-content: flex-start;
                gap: 6px;
                height: 20px;
                padding: 1px 6px;
                border: 1px solid transparent;
                border-radius: 2px;
                background: transparent;
                color: #f8fafc;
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
                color: #fbbf24;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .ipos5-ribbon-grp-label {
                text-align: center;
                font-size: 10.5px;
                color: rgba(248, 250, 252, 0.78);
                margin-top: 2px;
                padding-top: 2px;
                letter-spacing: 0.01em;
                white-space: nowrap;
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
                            ${Object.entries(pl.byCat || {}).map(([c, v]) => row('Biaya ' + S.esc(c), `(${fmtRp(v)})`, 'text-red-700')).join('') || row('Biaya Operasional', '(0)', 'text-red-700')}
                            ${row('Selisih Stok Opname', fmtRp(pl.opn), pl.opn < 0 ? 'text-red-700' : 'text-[#166534]')}
                            ${(pl.cashOpnameIncome || 0) !== 0 ? row('Pendapatan Selisih Kas &amp; Bank (4-900)', fmtRp(pl.cashOpnameIncome), 'text-[#166534]') : ''}
                            ${(pl.cashOpnameExpense || 0) !== 0 ? row('Beban Selisih Kas &amp; Bank (5-900)', `(${fmtRp(pl.cashOpnameExpense)})`, 'text-red-700') : ''}
                            ${row(pl.bersih >= 0 ? 'LABA BERSIH USAHA' : 'RUGI BERSIH USAHA', fmtRp(pl.bersih), `bg-[#dcfce7] ${pl.bersih >= 0 ? 'text-[#14532d]' : 'text-red-700'}`, true)}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function renderNeraca() {
        const S = global.AccountingStore;
        const fmtRp = S.fmtRp;
        const coa = S.getCoaList().filter(a => !a.isHeader);
        const aktiva = coa.filter(a => a.type === 'AKTIVA');
        const pasiva = coa.filter(a => a.type === 'KEWAJIBAN' || a.type === 'MODAL');
        const totA = aktiva.reduce((s, a) => {
            const b = S.getAccountCurrentBalance(a.code);
            return s + (a.normalBalance === 'KREDIT' ? -b : b);
        }, 0);
        const totPM = pasiva.reduce((s, a) => {
            const b = S.getAccountCurrentBalance(a.code);
            return s + (a.normalBalance === 'DEBIT' ? -b : b);
        }, 0);
        const labaBerjalan = totA - totPM;

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left">
                        <span class="ipos5-page-title"><i class="fas fa-landmark mr-1.5"></i>Neraca Keuangan (Posisi Aktiva vs Kewajiban &amp; Modal)</span>
                    </div>
                </div>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    <div class="ipos5-table-box">
                        <table class="ipos5-table">
                            <thead><tr><th class="w-24 text-left">Kode</th><th class="text-left">AKTIVA / HARTA</th><th class="w-32 text-right">Saldo (Rp)</th></tr></thead>
                            <tbody>
                                ${aktiva.map(a => {
                                    const b = S.getAccountCurrentBalance(a.code);
                                    const val = a.normalBalance === 'KREDIT' ? -b : b;
                                    return `<tr><td class="font-mono">${S.esc(a.code)}</td><td>${S.esc(a.name)}</td><td class="text-right font-mono tabular-nums">${fmtRp(val)}</td></tr>`;
                                }).join('')}
                                <tr class="bg-[#dcfce7] font-bold text-[#14532d]"><td colspan="2">TOTAL AKTIVA</td><td class="text-right font-mono tabular-nums">Rp ${fmtRp(totA)}</td></tr>
                            </tbody>
                        </table>
                    </div>
                    <div class="ipos5-table-box">
                        <table class="ipos5-table">
                            <thead><tr><th class="w-24 text-left">Kode</th><th class="text-left">KEWAJIBAN &amp; MODAL</th><th class="w-32 text-right">Saldo (Rp)</th></tr></thead>
                            <tbody>
                                ${pasiva.map(a => {
                                    const b = S.getAccountCurrentBalance(a.code);
                                    const val = a.normalBalance === 'DEBIT' ? -b : b;
                                    return `<tr><td class="font-mono">${S.esc(a.code)}</td><td>${S.esc(a.name)}</td><td class="text-right font-mono tabular-nums">${fmtRp(val)}</td></tr>`;
                                }).join('')}
                                <tr><td class="font-mono">3-9999</td><td class="italic">Laba / Rugi Periode Berjalan</td><td class="text-right font-mono tabular-nums ${labaBerjalan < 0 ? 'text-red-700' : 'text-[#166534]'}">${fmtRp(labaBerjalan)}</td></tr>
                                <tr class="bg-[#dcfce7] font-bold text-[#14532d]"><td colspan="2">TOTAL KEWAJIBAN &amp; MODAL</td><td class="text-right font-mono tabular-nums">Rp ${fmtRp(totA)}</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }

    function setTab(subId) {
        const norm = normalizeSub(subId);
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

    function syncLegacySahpPane(norm, isTabChanged) {
        const sahpPane = document.getElementById('acc-saldoawal-hp-pane');
        if (!sahpPane) return;
        const isHp = norm === 'saldo_awal_hutang' || norm === 'saldo_awal_piutang';
        sahpPane.classList.toggle('hidden', !isHp);
        if (isHp) {
            if (typeof global.initSahpFormIfNeeded === 'function') global.initSahpFormIfNeeded();
            if (isTabChanged && typeof global.resetSahpForm === 'function') {
                const wantType = norm === 'saldo_awal_piutang' ? 'PIUTANG' : 'UTANG';
                const wantCat = norm === 'saldo_awal_piutang' ? 'CUSTOMER' : 'SUPPLIER';
                const curEdit = (document.getElementById('sahp-edit-id')?.value || '').trim();
                if (!curEdit) global.resetSahpForm(wantType, wantCat, 'SALDO_AWAL');
            }
            if (typeof global.populateSahpPartyOptions === 'function') global.populateSahpPartyOptions(true);
            if (typeof global.populateSahpNonDagangDatalist === 'function') global.populateSahpNonDagangDatalist();
            if (typeof global.syncSahpModeAndCategoryUi === 'function') global.syncSahpModeAndCategoryUi();
            if (typeof global.renderSahpTableAndSummary === 'function') global.renderSahpTableAndSummary();
        }
    }

    function render(subOpt = null) {
        injectStyles();
        global.AccountingStore.ensureAccountingState();
        if (subOpt) activeTab = normalizeSub(subOpt);
        const host = document.getElementById('acc-ipos5-host');
        if (!host) return;
        const isTabChanged = lastRenderedTab !== activeTab;
        lastRenderedTab = activeTab;

        let pageHtml = '';
        if (activeTab === 'daftar_perkiraan') pageHtml = global.AkuntansiDaftarPerkiraan.render();
        else if (activeTab === 'kas_masuk' || activeTab === 'kas_keluar' || activeTab === 'kas_transfer') {
            pageHtml = global.AkuntansiKasTransaksi.render(activeTab);
        } else if (activeTab === 'deposit_pelanggan' || activeTab === 'deposit_supplier' || activeTab === 'deposit_saldo') {
            pageHtml = global.AkuntansiDepositSaldo.render(activeTab);
        } else if (activeTab === 'daftar_jurnal') pageHtml = global.AkuntansiDaftarJurnal.render();
        else if (activeTab === 'buku_besar') pageHtml = global.AkuntansiBukuBesar.render();
        else if (activeTab === 'opname_dana') pageHtml = global.AkuntansiOpnameDana.render();
        else if (activeTab === 'labarugi') pageHtml = renderLabaRugi();
        else if (activeTab === 'neraca') pageHtml = renderNeraca();
        else if (activeTab === 'tutup_buku_bulanan') pageHtml = global.AkuntansiTutupBukuBulanan.render();
        else pageHtml = global.AkuntansiSaldoAwalSetting.render(activeTab);

        host.className = 'ipos5-acc-root p-2';
        host.innerHTML = global.AccountingRibbon.render(activeTab) + pageHtml;
        syncLegacySahpPane(activeTab, isTabChanged);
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
        injectStyles
    };
})(window);
