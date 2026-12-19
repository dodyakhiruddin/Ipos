/**
 * SaldoAwalDanSetting - Saldo Awal Perkiraan (cek Aktiva vs Pasiva+Modal & jurnal 0001/SA/UTM),
 * Saldo Awal Hutang/Piutang, Setting Perkiraan Otomatis, dan Proses Tutup Tahun.
 */
(function (global) {
    'use strict';

    const state = {
        saDate: '',
        saDraft: null,
        confirmPullOpen: false,
        closeYear: String(new Date().getFullYear()),
        closeNote: ''
    };

    function getDraftMap(coa) {
        const S = global.AccountingStore;
        const resolveInitVal = (a) => {
            if (typeof S.getAccountOpeningBalance === 'function') {
                return Math.round(Number(S.getAccountOpeningBalance(a.code)) || 0);
            }
            return Math.round(Number(a.openingBalance) || 0);
        };
        if (!state.saDraft) {
            state.saDraft = {};
            coa.filter(a => !a.isHeader).forEach(a => {
                state.saDraft[a.code] = resolveInitVal(a);
            });
        } else {
            coa.filter(a => !a.isHeader).forEach(a => {
                if (!Object.prototype.hasOwnProperty.call(state.saDraft, a.code)) {
                    state.saDraft[a.code] = resolveInitVal(a);
                }
            });
        }
        return state.saDraft;
    }

    function calcBalanceCheck(coa, draft) {
        const cfg = global.AccountingStore.getAccountingSettings();
        let aktiva = 0;
        let pasivaModal = 0;
        coa.filter(a => !a.isHeader).forEach(a => {
            const val = Number(draft[a.code]) || 0;
            if (a.type === 'AKTIVA') aktiva += a.normalBalance === 'KREDIT' ? -val : val;
            else if (a.type === 'KEWAJIBAN' || a.type === 'MODAL') {
                if (a.code !== cfg.ekuitasSaldoAwal) {
                    pasivaModal += a.normalBalance === 'DEBIT' ? -val : val;
                }
            }
        });
        return { aktiva, pasivaModal, diff: aktiva - pasivaModal };
    }

    function render(mode = 'saldo_awal_perkiraan') {
        if (mode === 'setting_perkiraan') return renderSettingPerkiraan();
        if (mode === 'tutup_tahun') return renderTutupTahun();
        if (mode === 'saldo_awal_hutang' || mode === 'saldo_awal_piutang') {
            return renderSaldoAwalHpBanner(mode);
        }
        return renderSaldoAwalPerkiraan();
    }

    let saStyleInjected = false;

    function ensureSaStyles() {
        if (saStyleInjected || document.getElementById('ipos5-sa-styles')) {
            saStyleInjected = true;
            return;
        }
        const css = `
            .ipos5-sa-shell {
                flex: 1 1 0%;
                min-height: 0;
                height: 100%;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .ipos5-sa-grid {
                display: grid;
                grid-template-columns: 1fr;
                gap: 10px;
                align-items: stretch;
                margin: 0 8px;
                flex: 1 1 0%;
                min-height: 0;
            }
            @media (min-width: 1024px) {
                .ipos5-sa-grid {
                    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
                }
            }
            .ipos5-sa-col {
                display: flex;
                flex-direction: column;
                min-width: 0;
                min-height: 0;
            }
            @media (min-width: 1024px) {
                .ipos5-sa-col {
                    height: 100%;
                }
            }
            .ipos5-sa-col-title {
                flex-shrink: 0;
                font-size: 12px;
                font-weight: 700;
                color: #1B5E20;
                margin-bottom: 4px;
                padding-left: 1px;
            }
            .ipos5-sa-table-box {
                background: #ffffff;
                border: 1px solid #9ca3af;
                border-radius: 2px;
                overflow-y: auto;
                overflow-x: auto;
                height: 300px;
                min-height: 220px;
            }
            @media (min-width: 1024px) {
                .ipos5-sa-table-box {
                    flex: 1 1 0%;
                    min-height: 0;
                    height: auto;
                    max-height: none;
                }
            }
            .ipos5-sa-table {
                width: 100%;
                border-collapse: collapse;
                table-layout: fixed;
                font-size: 11px;
            }
            .ipos5-sa-table thead th {
                position: sticky;
                top: 0;
                z-index: 3;
                background: #1B5E20 !important;
                color: #ffffff !important;
                border-top: none;
                border-left: none;
                border-bottom: 1px solid #14532d !important;
                border-right: 1px solid #2e7d32 !important;
                padding: 5px 7px;
                font-weight: 700;
                white-space: nowrap;
            }
            .ipos5-sa-table thead th:last-child {
                border-right: none !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .ipos5-sa-table tbody tr:nth-child(odd),
            .ipos5-sa-table tbody tr {
                background-color: #ffffff !important;
                transition: background-color 0.1s ease;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .ipos5-sa-table tbody tr:nth-child(even),
            .ipos5-sa-table tbody tr:nth-child(even) {
                background-color: #E8F5E9 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .ipos5-sa-table tbody tr.ipos5-sa-row-group,
            #mdi-workspace-host #view-akuntansi#view-akuntansi .ipos5-sa-table tbody tr.ipos5-sa-row-group:hover,
            .ipos5-sa-table tbody tr.ipos5-sa-row-group {
                background-color: #dcedc8 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .ipos5-sa-table tbody tr:not(.ipos5-sa-row-group):hover,
            .ipos5-sa-table tbody tr:not(.ipos5-sa-row-group):hover {
                background-color: #dcfce7 !important;
            }
            #mdi-workspace-host #view-akuntansi#view-akuntansi .ipos5-sa-table tbody tr.ipos5-sa-row-active,
            #mdi-workspace-host #view-akuntansi#view-akuntansi .ipos5-sa-table tbody tr.ipos5-sa-row-active:hover,
            .ipos5-sa-table tbody tr.ipos5-sa-row-active {
                background-color: #c8e6c9 !important;
            }
            .ipos5-sa-table tbody td {
                border-top: none;
                border-left: none;
                border-bottom: 1px solid #d1dfd6;
                border-right: 1px solid #d1dfd6;
                padding: 2px 7px;
                height: 25px;
                vertical-align: middle;
                color: #111827;
            }
            .ipos5-sa-table tbody td:last-child {
                border-right: none;
            }
            .ipos5-sa-table tbody td.ipos5-sa-gutter {
                padding: 0;
                text-align: center;
                background: #f1f5f9;
                color: #1B5E20;
                width: 22px;
                font-size: 11px;
                font-weight: 700;
            }
            .ipos5-sa-table tbody tr.ipos5-sa-row-active td.ipos5-sa-gutter {
                background: #E8F5E9;
                color: #1B5E20;
            }
            .ipos5-sa-arrow {
                display: none;
                line-height: 1;
            }
            .ipos5-sa-table tbody tr.ipos5-sa-row-active .ipos5-sa-arrow {
                display: inline-block;
            }
            .ipos5-sa-cell-td {
                padding: 0 !important;
            }
            .ipos5-sa-cell-input {
                width: 100%;
                height: 24px;
                border: 0 !important;
                background: transparent !important;
                box-shadow: none !important;
                outline: none !important;
                border-radius: 0 !important;
                padding: 2px 8px;
                text-align: right;
                font-size: 11.5px;
                color: #111827;
                font-variant-numeric: tabular-nums;
                box-sizing: border-box;
            }
            .ipos5-sa-cell-input:focus {
                background: rgba(27, 94, 32, 0.10) !important;
                box-shadow: inset 0 -2px 0 #1B5E20 !important;
            }
            .ipos5-sa-total-row {
                flex-shrink: 0;
                display: flex;
                align-items: center;
                justify-content: flex-end;
                gap: 8px;
                margin-top: 6px;
            }
            .ipos5-sa-total-lbl {
                font-size: 11.5px;
                font-weight: 700;
                color: #1B5E20;
                white-space: nowrap;
            }
            .ipos5-sa-total-box {
                min-width: 170px;
                padding: 4px 9px;
                background: #E8F5E9;
                border: 1px solid #1B5E20;
                border-radius: 2px;
                text-align: right;
                font-size: 12px;
                font-weight: 700;
                color: #1B5E20;
                font-variant-numeric: tabular-nums;
            }
            .ipos5-sa-footer-dock {
                flex-shrink: 0;
                margin-top: auto;
                display: flex;
                flex-direction: column;
                background: #F4F9F6;
                border-top: 1px solid #D1E2D8;
            }
            .ipos5-sa-status-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                background: #E6F2EB;
                border-bottom: 1px solid #D1E2D8;
                padding: 5px 10px;
                font-size: 11px;
                color: #1E2923;
            }
            .ipos5-sa-diff-box {
                display: inline-flex;
                align-items: center;
                padding: 3px 9px;
                border-radius: 2px;
                font-size: 11px;
                white-space: nowrap;
            }
            .ipos5-sa-diff-box.is-balanced {
                background: #E8F5E9;
                border: 1px solid #1B5E20;
                color: #1B5E20;
            }
            .ipos5-sa-diff-box.is-unbalanced {
                background: #fef3c7;
                border: 1px solid #d97706;
                color: #92400e;
            }
            .ipos5-sa-footer {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                background: #F4F9F6;
                padding: 6px 10px;
            }
            .ipos5-sa-ftr-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                height: 28px;
                padding: 0 14px;
                font-size: 11.5px;
                font-weight: 700;
                border-radius: 2px;
                cursor: pointer;
                white-space: nowrap;
                transition: background-color 0.12s ease, border-color 0.12s ease;
            }
            .ipos5-sa-ftr-btn-primary {
                background: #1B5E20;
                border: 1px solid #14532d;
                color: #ffffff;
            }
            .ipos5-sa-ftr-btn-primary:hover {
                background: #14532d;
            }
            .ipos5-sa-ftr-btn-secondary {
                background: #ffffff;
                border: 1px solid #9ca3af;
                color: #1f2937;
            }
            .ipos5-sa-ftr-btn-secondary:hover {
                background: #E8F5E9;
                border-color: #1B5E20;
                color: #1B5E20;
            }
        `;
        const st = document.createElement('style');
        st.id = 'ipos5-sa-styles';
        st.textContent = css;
        document.head.appendChild(st);
        saStyleInjected = true;
    }

    function fmtIndoDateLabel(isoDate) {
        const s = String(isoDate || '').slice(0, 10);
        const parts = s.split('-');
        if (parts.length !== 3) return s || '-';
        return `${Number(parts[2])}-${Number(parts[1])}-${parts[0]}`;
    }

    function renderSaAccountRows(accounts, draft, side, esc, fmtRp) {
        if (!accounts || accounts.length === 0) {
            return `<tr><td colspan="4" class="text-center py-6 text-slate-500">Tidak ada data perkiraan.</td></tr>`;
        }
        return accounts.map(a => {
            const indent = Math.max(0, (Number(a.level) || 1) - 1) * 10;
            if (a.isHeader) {
                return `
                    <tr class="ipos5-sa-row-group">
                        <td class="ipos5-sa-gutter"></td>
                        <td class="font-bold text-[#1B5E20] truncate" title="${esc(a.code)} - ${esc(a.name)}">
                            <span style="padding-left:${indent}px">${esc(a.code)} - ${esc(a.name)}</span>
                        </td>
                        <td class="text-center text-[10px] text-[#1B5E20]/70 font-semibold">-</td>
                        <td class="text-right font-mono text-[#1B5E20]/60 pr-2">-</td>
                    </tr>
                `;
            }
            const val = Number(draft[a.code]) || 0;
            return `
                <tr>
                    <td class="ipos5-sa-gutter"><span class="ipos5-sa-arrow" aria-hidden="true">&#9656;</span></td>
                    <td class="truncate" title="${esc(a.code)} - ${esc(a.name)}">
                        <span style="padding-left:${indent}px">
                            <span class="font-mono font-semibold text-[#1B5E20]">${esc(a.code)}</span>
                            <span class="text-slate-400 mx-0.5">-</span>
                            <span class="text-slate-900">${esc(a.name)}</span>
                        </span>
                    </td>
                    <td class="text-center font-mono text-[10.5px] text-slate-700">IDR</td>
                    <td class="ipos5-sa-cell-td text-right">
                        <input type="text"
                            inputmode="numeric"
                            data-money
                            data-sa-input="1"
                            data-sa-side="${side}"
                            data-sa-code="${esc(a.code)}"
                            autocomplete="off"
                            value="${fmtRp(val)}"
                            onfocus="AkuntansiSaldoAwalSetting.onRowFocus(this)"
                            onblur="AkuntansiSaldoAwalSetting.onRowBlur(this)"
                            onkeydown="AkuntansiSaldoAwalSetting.handleGridKeyDown(event, this)"
                            oninput="AkuntansiSaldoAwalSetting.setDraftVal('${esc(a.code)}', this.value)"
                            class="ipos5-sa-cell-input font-mono font-semibold tabular-nums">
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderSaldoAwalPerkiraan() {
        ensureSaStyles();
        bindSaF11Shortcut();
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const coa = S.getCoaList();
        const draft = getDraftMap(coa);
        const todayIso = S.todayIso();
        const openingJournal = (global.appState?.accountingJournals || []).find(j => j && j.noTransaksi === '0001/SA/UTM');
        const rawSaDate = state.saDate || global.appState?.openingBalances?.date || (openingJournal?.date ? S.toIsoDay(openingJournal.date) : '') || todayIso;
        const saDate = String(rawSaDate).slice(0, 10) > todayIso ? todayIso : String(rawSaDate).slice(0, 10);
        const bal = calcBalanceCheck(coa, draft);

        const aktivaAccounts = coa.filter(a => a.type === 'AKTIVA' || String(a.code || '').startsWith('1-'));
        const pasivaModalAccounts = coa.filter(a => a.type === 'KEWAJIBAN' || a.type === 'MODAL' || String(a.code || '').startsWith('2-') || String(a.code || '').startsWith('3-'));

        return `
            <div class="ipos5-sa-shell">
                <div class="ipos5-toolbar mx-2 mt-2 shrink-0">
                    <div class="ipos5-toolbar-left flex-wrap">
                        <span class="ipos5-page-title" style="color:#1B5E20;">
                            <i class="fas fa-coins mr-1.5"></i>Saldo Awal Perkiraan
                        </span>
                        <label for="sa-perkiraan-date" class="font-bold text-[#1B5E20]">Tanggal Saldo Awal:</label>
                        <input type="date"
                            id="sa-perkiraan-date"
                            max="${esc(todayIso)}"
                            value="${esc(saDate)}"
                            oninput="AkuntansiSaldoAwalSetting.setSaDate(this.value, this)"
                            onchange="AkuntansiSaldoAwalSetting.setSaDate(this.value, this)"
                            class="ipos5-input font-mono w-32">
                    </div>
                    <div class="ipos5-toolbar-right flex-wrap">
                        <button type="button" onclick="AkuntansiSaldoAwalSetting.requestFillFromLiveWallets()" class="ipos5-btn whitespace-nowrap shrink-0">
                            <i class="fas fa-sync-alt mr-1 text-[#1B5E20]"></i>Ambil Saldo Dompet &amp; Stok Saat Ini
                        </button>
                        <button type="button" onclick="AkuntansiSaldoAwalSetting.saveSaldoAwal()" class="ipos5-btn-primary whitespace-nowrap shrink-0" style="background:#1B5E20;border-color:#14532d;">
                            <i class="fas fa-save mr-1 text-[#fbbf24]"></i>Simpan Saldo Awal
                        </button>
                    </div>
                </div>

                <div id="sa-perkiraan-grid" class="ipos5-sa-grid">
                    <!-- Kolom Kiri: Aktiva (1-xxxx) -->
                    <div class="ipos5-sa-col">
                        <div class="ipos5-sa-col-title">Aktiva :</div>
                        <div class="ipos5-sa-table-box">
                            <table class="ipos5-sa-table">
                                <thead>
                                    <tr>
                                        <th class="w-6 text-center" aria-label="Baris Aktif"></th>
                                        <th class="text-left">Perkiraan</th>
                                        <th class="w-16 text-center">Mata Uang</th>
                                        <th class="w-36 text-right">Nominal Saldo Awal</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${renderSaAccountRows(aktivaAccounts, draft, 'left', esc, fmtRp)}
                                </tbody>
                            </table>
                        </div>
                        <div class="ipos5-sa-total-row">
                            <span class="ipos5-sa-total-lbl">Total Aktiva (IDR) :</span>
                            <div id="sa-total-aktiva" class="ipos5-sa-total-box font-mono tabular-nums">${fmtRp(bal.aktiva)}</div>
                        </div>
                    </div>

                    <!-- Kolom Kanan: Kewajiban & Modal (2-xxxx & 3-xxxx) -->
                    <div class="ipos5-sa-col">
                        <div class="ipos5-sa-col-title">Kewajiban &amp; Modal :</div>
                        <div class="ipos5-sa-table-box">
                            <table class="ipos5-sa-table">
                                <thead>
                                    <tr>
                                        <th class="w-6 text-center" aria-label="Baris Aktif"></th>
                                        <th class="text-left">Perkiraan</th>
                                        <th class="w-16 text-center">Mata Uang</th>
                                        <th class="w-36 text-right">Nominal Saldo Awal</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${renderSaAccountRows(pasivaModalAccounts, draft, 'right', esc, fmtRp)}
                                </tbody>
                            </table>
                        </div>
                        <div class="ipos5-sa-total-row">
                            <span class="ipos5-sa-total-lbl">Total Kewajiban &amp; Modal (IDR) :</span>
                            <div id="sa-total-pasiva" class="ipos5-sa-total-box font-mono tabular-nums">${fmtRp(bal.pasivaModal)}</div>
                        </div>
                    </div>
                </div>

                <!-- Footer Dokumen (Info Selisih + Tombol Aksi) -->
                <div class="ipos5-sa-footer-dock">
                    <div class="ipos5-sa-status-bar">
                        <div>
                            Saldo Awal per Tanggal : <b id="sa-footer-date-text" class="text-[#1B5E20] font-mono">${esc(fmtIndoDateLabel(saDate))}</b>
                            <span class="mx-1 text-slate-400">|</span>
                            Mengubah saldo akun <b>Kas &amp; Bank</b> langsung memperbarui dompet aktif &amp; membentuk jurnal <b>0001/SA/UTM</b>.
                        </div>
                        <div id="sa-diff-indicator" class="ipos5-sa-diff-box ${bal.diff === 0 ? 'is-balanced' : 'is-unbalanced'}">
                            <span class="font-semibold">Selisih (Otomatis ke 3-9000 jika tidak 0):</span>
                            <span class="font-mono font-bold tabular-nums ml-1.5">
                                ${bal.diff === 0 ? '<i class="fas fa-check-circle mr-1"></i>SEIMBANG (Rp 0)' : `<i class="fas fa-exclamation-triangle mr-1"></i>Rp ${fmtRp(bal.diff)}`}
                            </span>
                        </div>
                    </div>

                    <div class="ipos5-sa-footer">
                        <div class="flex flex-wrap items-center gap-2">
                            <button type="button" id="sa-perkiraan-save-btn" onclick="AkuntansiSaldoAwalSetting.saveSaldoAwal()" class="ipos5-sa-ftr-btn ipos5-sa-ftr-btn-primary">
                                <i class="fas fa-save text-[#fbbf24]"></i>
                                <span>Simpan</span>
                                <span class="text-[10px] text-[#E8F5E9] font-normal">[F11]</span>
                            </button>
                            <button type="button" onclick="AkuntansiSaldoAwalSetting.cancelDraft()" class="ipos5-sa-ftr-btn ipos5-sa-ftr-btn-secondary">
                                <i class="fas fa-undo-alt text-[#b91c1c]"></i>
                                <span>Batal</span>
                            </button>
                        </div>
                        <button type="button" onclick="AkuntansiSaldoAwalSetting.closeTab()" class="ipos-btn px-4 py-1 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ml-auto">
                            <i class="ipos-close-icon" aria-hidden="true"></i>
                            <span>Tutup</span>
                        </button>
                    </div>
                </div>

                ${renderPullLiveConfirmModal()}
            </div>
        `;
    }

    function renderPullLiveConfirmModal() {
        if (!state.confirmPullOpen) return '';
        return `
            <div class="ipos5-modal-backdrop" onclick="if(event.target===this)AkuntansiSaldoAwalSetting.closeFillLiveConfirm()">
                <div class="ipos5-modal-card w-full max-w-md">
                    <div class="ipos5-modal-head" style="background:#1B5E20;">
                        <span><i class="fas fa-exclamation-triangle mr-1.5 text-amber-300"></i>Konfirmasi Ambil Saldo Saat Ini</span>
                        <button type="button" onclick="AkuntansiSaldoAwalSetting.closeFillLiveConfirm()" class="text-white hover:text-amber-300 font-bold px-1">&times;</button>
                    </div>
                    <div class="p-3.5 space-y-3 bg-white text-[11.5px] text-slate-800">
                        <div class="bg-amber-50 border border-amber-300 text-amber-950 rounded-[2px] px-3 py-2.5 leading-relaxed">
                            <div class="font-bold text-amber-900 mb-1">
                                <i class="fas fa-sync-alt mr-1"></i>Peringatan Penimpaan Angka Saldo Awal
                            </div>
                            <div>
                                Aksi ini akan menarik <b>saldo dompet &amp; nilai stok berjalan detik ini</b> dan <b>menimpa seluruh angka input Saldo Awal Perkiraan</b> yang sudah ada atau sedang Anda ketik.
                            </div>
                        </div>
                        <div class="text-[11px] text-slate-600 leading-relaxed">
                            Apakah Anda yakin ingin menimpa seluruh kolom Nominal Saldo Awal dengan data saldo berjalan saat ini?
                        </div>
                        <div class="flex items-center justify-end gap-2 pt-1 border-t border-slate-200">
                            <button type="button" onclick="AkuntansiSaldoAwalSetting.closeFillLiveConfirm()" class="ipos5-btn px-3">Batal</button>
                            <button type="button" onclick="AkuntansiSaldoAwalSetting.confirmFillFromLiveWallets()" class="ipos5-btn-primary px-4">
                                <i class="fas fa-check mr-1"></i>Ya, Tarik &amp; Timpa Saldo
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderSaldoAwalHpBanner(mode) {
        const isHutang = mode === 'saldo_awal_hutang';
        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left">
                        <span class="ipos5-page-title">
                            <i class="fas ${isHutang ? 'fa-file-invoice' : 'fa-hand-holding-usd'} mr-1.5"></i>
                            ${isHutang ? 'Saldo Awal Hutang Suplayer & Non-Dagang' : 'Saldo Awal Piutang Pelanggan & Non-Dagang'}
                        </span>
                    </div>
                    <div class="ipos5-toolbar-right">
                        <button type="button" onclick="AkuntansiModule.setTab('saldo_awal_hutang')" class="${isHutang ? 'ipos5-btn-primary' : 'ipos5-btn'}">Saldo Awal Hutang</button>
                        <button type="button" onclick="AkuntansiModule.setTab('saldo_awal_piutang')" class="${!isHutang ? 'ipos5-btn-primary' : 'ipos5-btn'}">Saldo Awal Piutang</button>
                    </div>
                </div>
            </div>
        `;
    }

    function renderSettingPerkiraan() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const cfg = S.getAccountingSettings();
        const detailCoa = S.getCoaList().filter(a => !a.isHeader);

        const fields = [
            { key: 'kasUtama', label: 'Kas Tunai Laci Toko (Utama)' },
            { key: 'rekBrilink', label: 'Rekening Agen BRILink' },
            { key: 'depositPpob', label: 'Deposit Server Pulsa & PPOB' },
            { key: 'piutangUsaha', label: 'Piutang Usaha / Pelanggan' },
            { key: 'piutangNonDagang', label: 'Piutang Lain-Lain (Non-Dagang)' },
            { key: 'persediaan', label: 'Persediaan Barang Dagang' },
            { key: 'depositSupplier', label: 'Deposit Supplier / Uang Muka Beli' },
            { key: 'hutangUsaha', label: 'Hutang Usaha / Supplier' },
            { key: 'hutangNonDagang', label: 'Hutang Lain-Lain (Non-Dagang)' },
            { key: 'depositPelanggan', label: 'Deposit Pelanggan / Uang Muka Jual' },
            { key: 'modalPemilik', label: 'Modal Pemilik Usaha' },
            { key: 'labaDitahan', label: 'Laba Ditahan (Tujuan Tutup Tahun)' },
            { key: 'ekuitasSaldoAwal', label: 'Ekuitas Penyeimbang Saldo Awal' },
            { key: 'penjualanPos', label: 'Pendapatan Penjualan Retail (POS)' },
            { key: 'returPenjualan', label: 'Retur & Potongan Penjualan' },
            { key: 'pendapatanPpob', label: 'Pendapatan Pulsa, Data & PPOB' },
            { key: 'pendapatanBrilink', label: 'Pendapatan Jasa & Admin BRILink' },
            { key: 'pendapatanService', label: 'Pendapatan Jasa Service HP' },
            { key: 'hppBarang', label: 'HPP Barang Dagang' },
            { key: 'modalPpob', label: 'Modal Deposit Pulsa & PPOB' },
            { key: 'modalBrilink', label: 'Modal Transaksi BRILink' },
            { key: 'hppService', label: 'Biaya Sparepart Service HP' },
            { key: 'biayaLain', label: 'Biaya Operasional Lain-Lain' }
        ];

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left">
                        <span class="ipos5-page-title"><i class="fas fa-sliders-h mr-1.5"></i>Setting Perkiraan Otomatis (iPos 5.0 Mapping)</span>
                    </div>
                    <div class="ipos5-toolbar-right">
                        <button type="button" onclick="AkuntansiSaldoAwalSetting.saveSettings()" class="ipos5-btn-primary">
                            <i class="fas fa-save mr-1"></i>Simpan Pengaturan
                        </button>
                    </div>
                </div>

                <div class="ipos5-card p-3">
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        ${fields.map(f => `
                            <div>
                                <label class="ipos5-lbl">${esc(f.label)}</label>
                                <select id="acc-set-${esc(f.key)}" class="ipos5-select w-full">
                                    ${(f.key === 'rekBrilink' || f.key === 'depositPpob') ? `<option value="" ${!cfg[f.key] ? 'selected' : ''}>-- Tidak Dipilih --</option>` : ''}
                                    ${detailCoa.map(a => `<option value="${esc(a.code)}" ${cfg[f.key] === a.code ? 'selected' : ''}>${esc(a.code)} - ${esc(a.name)}</option>`).join('')}
                                </select>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    }

    function renderTutupTahun() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const preview = S.previewTutupTahun(state.closeYear);
        const history = global.appState?.yearClosings || [];

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left flex-wrap">
                        <span class="ipos5-page-title"><i class="fas fa-calendar-check mr-1.5"></i>Proses Tutup Tahun Buku (Pemindahan Laba/Rugi ke Laba Ditahan)</span>
                        <label class="font-bold">Tahun Buku:</label>
                        <input type="number" min="2020" max="2099" value="${esc(state.closeYear)}" onchange="AkuntansiSaldoAwalSetting.setCloseYear(this.value)" class="ipos5-input w-24 font-mono">
                    </div>
                </div>

                <div class="ipos5-summary-strip">
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Total Pendapatan (${esc(preview.year)})</span>
                        <span class="ipos5-summary-val font-mono tabular-nums text-[#14532d]">Rp ${fmtRp(preview.pendapatan)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Total HPP &amp; Modal PPOB/BRILink</span>
                        <span class="ipos5-summary-val font-mono tabular-nums text-[#b45309]">Rp ${fmtRp(preview.hpp)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Total Biaya Operasional</span>
                        <span class="ipos5-summary-val font-mono tabular-nums text-[#b91c1c]">Rp ${fmtRp(preview.biaya)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Laba / Rugi Bersih ke Laba Ditahan</span>
                        <span class="ipos5-summary-val font-mono tabular-nums ${preview.labaBersih >= 0 ? 'text-[#166534]' : 'text-red-700'}">
                            Rp ${fmtRp(preview.labaBersih)}
                        </span>
                    </div>
                </div>

                <div class="ipos5-card p-3 space-y-2">
                    <div class="font-bold text-[#14532d]">Eksekusi Jurnal Penutup Akhir Tahun</div>
                    <div class="text-slate-600">
                        Proses ini akan membuat jurnal penutup <b>TT-${esc(preview.year)}/UTM</b> untuk menolkan akun Pendapatan, HPP, dan Biaya tahun ${esc(preview.year)} serta memindahkan selisihnya ke akun <b>Laba Ditahan</b> tanpa menghapus histori transaksi Anda.
                    </div>
                    ${preview.alreadyClosed ? `
                        <div class="bg-amber-50 border border-amber-300 text-amber-900 px-2.5 py-1.5 rounded-[2px] font-bold">
                            Tahun buku ${esc(preview.year)} sudah pernah ditutup sebelumnya.
                        </div>
                    ` : `
                        <div class="flex flex-wrap items-end gap-2">
                            <div class="flex-1 min-w-[220px]">
                                <label class="ipos5-lbl">Catatan Tutup Tahun</label>
                                <input type="text" id="tt-note" value="${esc(state.closeNote)}" placeholder="Contoh: Tutup buku akhir tahun periode berjalan..." class="ipos5-input w-full">
                            </div>
                            <button type="button" onclick="AkuntansiSaldoAwalSetting.executeCloseYear()" class="ipos5-btn-primary px-4">
                                <i class="fas fa-lock mr-1"></i>Proses Tutup Tahun ${esc(preview.year)}
                            </button>
                        </div>
                    `}
                </div>

                <div class="ipos5-table-box">
                    <div class="px-2.5 py-1.5 bg-[#e5e7eb] border-b border-[#d1d5db] font-bold text-[#14532d]">Riwayat Tutup Tahun Tercatat</div>
                    <table class="ipos5-table">
                        <thead>
                            <tr>
                                <th class="w-20 text-center">Tahun</th>
                                <th class="w-32 text-left">No. Jurnal</th>
                                <th class="w-36 text-left">Waktu Proses</th>
                                <th class="w-28 text-right">Pendapatan</th>
                                <th class="w-28 text-right">HPP</th>
                                <th class="w-28 text-right">Biaya</th>
                                <th class="w-32 text-right">Laba Bersih</th>
                                <th class="text-left">Catatan</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${history.map(h => `
                                <tr>
                                    <td class="text-center font-mono font-bold text-[#14532d]">${esc(h.year)}</td>
                                    <td class="font-mono font-bold">${esc(h.journalNo)}</td>
                                    <td class="font-mono">${esc(S.toIsoDay(h.closedAt))}</td>
                                    <td class="text-right font-mono tabular-nums">${fmtRp(h.pendapatan)}</td>
                                    <td class="text-right font-mono tabular-nums">${fmtRp(h.hpp)}</td>
                                    <td class="text-right font-mono tabular-nums">${fmtRp(h.biaya)}</td>
                                    <td class="text-right font-mono font-bold tabular-nums ${h.labaBersih >= 0 ? 'text-[#166534]' : 'text-red-700'}">${fmtRp(h.labaBersih)}</td>
                                    <td>${esc(h.note || '-')}</td>
                                </tr>
                            `).join('') || `<tr><td colspan="8" class="text-center py-4 text-slate-500">Belum ada riwayat proses tutup tahun.</td></tr>`}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function setSaDate(val, inputEl) {
        // Hanya mengubah tanggal jurnal pembuka (0001/SA/UTM) tanpa mereset/menimpa draft nominal saldo awal
        const S = global.AccountingStore;
        const todayIso = S.todayIso();
        let nextVal = String(val || '').trim();
        if (nextVal && /^\d{4}-\d{2}-\d{2}$/.test(nextVal) && nextVal > todayIso) {
            nextVal = todayIso;
            if (inputEl) inputEl.value = todayIso;
            if (typeof global.showToast === 'function') {
                global.showToast('Tanggal Saldo Awal tidak boleh melebihi tanggal hari ini.', 'error');
            }
        }
        state.saDate = nextVal;
        const dateLbl = document.getElementById('sa-footer-date-text');
        if (dateLbl && nextVal) {
            dateLbl.textContent = fmtIndoDateLabel(nextVal);
        }
    }

    function onRowFocus(inputEl) {
        inputEl?.select?.();
        const grid = document.getElementById('sa-perkiraan-grid');
        if (grid) {
            grid.querySelectorAll('tr.ipos5-sa-row-active').forEach(tr => tr.classList.remove('ipos5-sa-row-active'));
        }
        const row = inputEl?.closest('tr');
        if (row) row.classList.add('ipos5-sa-row-active');
    }

    function onRowBlur(inputEl) {
        setTimeout(() => {
            const active = document.activeElement;
            const grid = document.getElementById('sa-perkiraan-grid');
            if (!grid || !active || !grid.contains(active)) {
                inputEl?.closest('tr')?.classList.remove('ipos5-sa-row-active');
            }
        }, 0);
    }

    function handleGridKeyDown(e, inputEl) {
        if (!e || !inputEl) return;
        const isEnter = e.key === 'Enter';
        const isDown = e.key === 'ArrowDown';
        const isUp = e.key === 'ArrowUp';
        if (!isEnter && !isDown && !isUp) return;
        e.preventDefault();
        const inputs = Array.from(document.querySelectorAll('#sa-perkiraan-grid input[data-sa-input="1"]'));
        if (inputs.length === 0) return;
        const idx = inputs.indexOf(inputEl);
        if (idx < 0) return;
        const delta = (isUp || (isEnter && e.shiftKey)) ? -1 : 1;
        const nextIdx = (idx + delta + inputs.length) % inputs.length;
        const nextInput = inputs[nextIdx];
        if (nextInput) {
            nextInput.focus();
            nextInput.select?.();
            nextInput.closest('tr')?.scrollIntoView({ block: 'nearest' });
        }
    }

    function bindSaF11Shortcut() {
        if (global.__saPerkiraanF11Bound) return;
        global.__saPerkiraanF11Bound = true;
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'F11') return;
            const saveBtn = document.getElementById('sa-perkiraan-save-btn');
            if (!saveBtn || saveBtn.offsetParent === null) return;
            if (state.confirmPullOpen) return;
            if (document.querySelector('.fixed.inset-0:not(.hidden)')) return;
            e.preventDefault();
            e.stopPropagation();
            saveSaldoAwal();
        });
    }

    function setDraftVal(code, val) {
        const S = global.AccountingStore;
        const coa = S.getCoaList();
        const draft = getDraftMap(coa);
        const parsed = Number(String(val ?? '').replace(/\./g, '').replace(',', '.'));
        draft[code] = Math.round(isNaN(parsed) ? 0 : parsed);
        const bal = calcBalanceCheck(coa, draft);
        const totAktivaEl = document.getElementById('sa-total-aktiva');
        if (totAktivaEl) totAktivaEl.textContent = S.fmtRp(bal.aktiva);
        const totPasivaEl = document.getElementById('sa-total-pasiva');
        if (totPasivaEl) totPasivaEl.textContent = S.fmtRp(bal.pasivaModal);
        const diffEl = document.getElementById('sa-diff-indicator');
        if (diffEl) {
            diffEl.className = `ipos5-sa-diff-box ${bal.diff === 0 ? 'is-balanced' : 'is-unbalanced'}`;
            diffEl.innerHTML = `
                <span class="font-semibold">Selisih (Otomatis ke 3-9000 jika tidak 0):</span>
                <span class="font-mono font-bold tabular-nums ml-1.5">
                    ${bal.diff === 0 ? '<i class="fas fa-check-circle mr-1"></i>SEIMBANG (Rp 0)' : `<i class="fas fa-exclamation-triangle mr-1"></i>Rp ${S.fmtRp(bal.diff)}`}
                </span>
            `;
        }
    }

    function requestFillFromLiveWallets() {
        state.confirmPullOpen = true;
        global.AkuntansiModule.render();
    }

    function closeFillLiveConfirm() {
        state.confirmPullOpen = false;
        global.AkuntansiModule.render();
    }

    function confirmFillFromLiveWallets() {
        state.confirmPullOpen = false;
        fillFromLiveWallets();
    }

    function fillFromLiveWallets() {
        const S = global.AccountingStore;
        const coa = S.getCoaList();
        const cfg = S.getAccountingSettings();
        const draft = {};
        coa.filter(a => !a.isHeader).forEach(a => {
            const wid = S.isCashBankCoaAccount?.(a) ? S.getWalletIdForCoa?.(a) : '';
            if (wid && global.appState?.wallets?.[wid] !== undefined) {
                const netMov = typeof S.computeWalletNetMovements === 'function'
                    ? S.computeWalletNetMovements(global.appState, wid)
                    : S.getJournalMovementForAccount(a.code);
                draft[a.code] = Math.round(Number(global.appState.wallets[wid]) || 0) - Math.round(netMov);
            } else if (a.code === cfg.persediaan && typeof global.getTotalPhysicalStockAssetValue === 'function') {
                draft[a.code] = Math.round(Number(global.getTotalPhysicalStockAssetValue()) || 0) - Math.round(S.getJournalMovementForAccount(a.code));
            } else {
                draft[a.code] = Math.round(Number(a.openingBalance) || 0);
            }
        });
        state.saDraft = draft;
        if (typeof global.showToast === 'function') global.showToast('Nilai dompet & stok saat ini dimuat ke form Saldo Awal.', 'info');
        global.AkuntansiModule.render();
    }

    async function saveSaldoAwal() {
        const S = global.AccountingStore;
        const coa = S.getCoaList();
        const draft = getDraftMap(coa);
        const dateStr = document.getElementById('sa-perkiraan-date')?.value || state.saDate || S.todayIso();
        const res = await S.saveSaldoAwalPerkiraan(draft, dateStr);
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            return;
        }
        state.saDate = dateStr;
        state.saDraft = null;
        const msg = res.balanced
            ? 'Saldo Awal Perkiraan seimbang & jurnal 0001/SA/UTM tersimpan!'
            : 'Saldo Awal Perkiraan & jurnal 0001/SA/UTM tersimpan (selisih dicatat ke 3-9000 Ekuitas Saldo Awal).';
        if (typeof global.showToast === 'function') global.showToast(msg, 'success');
        global.AkuntansiModule.render();
    }

    async function saveSettings() {
        const S = global.AccountingStore;
        const current = S.getAccountingSettings();
        const next = {};
        Object.keys(current).forEach(k => {
            const el = document.getElementById(`acc-set-${k}`);
            next[k] = el ? el.value : current[k];
        });
        await S.saveAccountingSettings(next);
        if (typeof global.showToast === 'function') global.showToast('Setting Perkiraan otomatis berhasil disimpan.', 'success');
    }

    function setCloseYear(val) {
        state.closeYear = String(val || new Date().getFullYear());
        global.AkuntansiModule.render();
    }

    async function executeCloseYear() {
        const note = document.getElementById('tt-note')?.value || '';
        if (!confirm(`Proses Tutup Tahun Buku ${state.closeYear} sekarang?\n\nLaba/Rugi bersih akan dipindahkan ke akun Laba Ditahan melalui jurnal penutup.`)) return;
        const res = await global.AccountingStore.executeTutupTahun(state.closeYear, note);
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            return;
        }
        state.closeNote = '';
        if (typeof global.showToast === 'function') global.showToast(`Tutup Tahun ${state.closeYear} berhasil (${res.docNo}).`, 'success');
        global.AkuntansiModule.render();
    }

    function resetDraft() {
        state.saDraft = null;
    }

    function cancelDraft() {
        state.saDraft = null;
        state.saDate = '';
        if (typeof global.showToast === 'function') {
            global.showToast('Perubahan draft saldo awal dibatalkan.', 'info');
        }
        global.AkuntansiModule.render();
    }

    function closeTab() {
        if (typeof global.closeActiveTab === 'function') {
            global.closeActiveTab();
        }
    }

    global.AkuntansiSaldoAwalSetting = {
        render,
        setSaDate,
        onRowFocus,
        onRowBlur,
        handleGridKeyDown,
        setDraftVal,
        requestFillFromLiveWallets,
        closeFillLiveConfirm,
        confirmFillFromLiveWallets,
        fillFromLiveWallets,
        saveSaldoAwal,
        saveSettings,
        setCloseYear,
        executeCloseYear,
        resetDraft,
        cancelDraft,
        closeTab
    };
})(window);
