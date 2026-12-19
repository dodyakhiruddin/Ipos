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
        const hasOpeningJournal = (global.appState?.accountingJournals || []).some(j => j && j.noTransaksi === '0001/SA/UTM');
        const resolveInitVal = (a) => {
            if (hasOpeningJournal) {
                return Number(a.openingBalance) || 0;
            }
            const wid = S.isCashBankCoaAccount?.(a) ? S.getWalletIdForCoa?.(a) : '';
            return wid && global.appState?.wallets?.[wid] !== undefined
                ? (Number(global.appState.wallets[wid]) || 0)
                : (Number(a.openingBalance) || 0);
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

    function renderSaldoAwalPerkiraan() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const coa = S.getCoaList();
        const draft = getDraftMap(coa);
        const openingJournal = (global.appState?.accountingJournals || []).find(j => j && j.noTransaksi === '0001/SA/UTM');
        const saDate = state.saDate || global.appState?.openingBalances?.date || (openingJournal?.date ? S.toIsoDay(openingJournal.date) : '') || S.todayIso();
        const bal = calcBalanceCheck(coa, draft);
        const neracaAccounts = coa.filter(a => ['AKTIVA', 'KEWAJIBAN', 'MODAL'].includes(a.type));

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left flex-wrap">
                        <span class="ipos5-page-title"><i class="fas fa-coins mr-1.5"></i>Saldo Awal Perkiraan (Otomatis Jurnal 0001/SA/UTM)</span>
                        <label class="font-bold">Tanggal Saldo Awal:</label>
                        <input type="date" id="sa-perkiraan-date" value="${esc(String(saDate).slice(0, 10))}" oninput="AkuntansiSaldoAwalSetting.setSaDate(this.value)" onchange="AkuntansiSaldoAwalSetting.setSaDate(this.value)" class="ipos5-input font-mono w-32">
                    </div>
                    <div class="ipos5-toolbar-right">
                        <button type="button" onclick="AkuntansiSaldoAwalSetting.requestFillFromLiveWallets()" class="ipos5-btn">
                            <i class="fas fa-sync-alt mr-1"></i>Ambil Saldo Dompet &amp; Stok Saat Ini
                        </button>
                        <button type="button" onclick="AkuntansiSaldoAwalSetting.saveSaldoAwal()" class="ipos5-btn-primary">
                            <i class="fas fa-save mr-1"></i>Simpan Saldo Awal
                        </button>
                    </div>
                </div>

                <!-- Indikator Keseimbangan Aktiva vs Pasiva + Modal -->
                <div id="sa-balance-strip" class="ipos5-summary-strip">
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Total Aktiva</span>
                        <span class="ipos5-summary-val font-mono tabular-nums text-[#14532d]">Rp ${fmtRp(bal.aktiva)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Total Kewajiban + Modal</span>
                        <span class="ipos5-summary-val font-mono tabular-nums text-[#1d4ed8]">Rp ${fmtRp(bal.pasivaModal)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Selisih (Otomatis ke 3-9000 jika tidak 0)</span>
                        <span class="ipos5-summary-val font-mono tabular-nums ${bal.diff === 0 ? 'text-[#166534]' : 'text-[#b45309]'}">
                            ${bal.diff === 0 ? 'SEIMBANG (Rp 0)' : `Rp ${fmtRp(bal.diff)}`}
                        </span>
                    </div>
                </div>

                <div class="text-[10.5px] text-slate-700 bg-white border border-[#d1d5db] rounded-[2px] px-2.5 py-1">
                    Mengubah saldo awal akun <b>Kas &amp; Bank (Aktiva bertipe Detail)</b> langsung memperbarui saldo aktif di halaman <b>PPOB &amp; Transfer</b> serta <b>Pembelian/Penjualan</b> dan membentuk jurnal <b>0001/SA/UTM</b>.
                </div>

                <div class="ipos5-table-box">
                    <table class="ipos5-table">
                        <thead>
                            <tr>
                                <th class="w-28 text-left">Kode Akun</th>
                                <th class="text-left">Nama Perkiraan</th>
                                <th class="w-28 text-left">Kelompok</th>
                                <th class="w-24 text-center">Normal</th>
                                <th class="w-44 text-right">Nominal Saldo Awal (Rp)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${neracaAccounts.map(a => {
                                const indent = ((Number(a.level) || 1) - 1) * 14;
                                if (a.isHeader) {
                                    return `
                                        <tr class="ipos5-row-header">
                                            <td class="font-mono font-bold text-[#14532d]">${esc(a.code)}</td>
                                            <td colspan="4" style="padding-left:${indent + 8}px" class="font-bold text-[#14532d]">${esc(a.name)}</td>
                                        </tr>
                                    `;
                                }
                                const val = Number(draft[a.code]) || 0;
                                return `
                                    <tr>
                                        <td class="font-mono font-bold text-[#14532d]">${esc(a.code)}</td>
                                        <td><div style="padding-left:${indent}px">${esc(a.name)}</div></td>
                                        <td>${esc(a.type)}</td>
                                        <td class="text-center">${esc(a.normalBalance)}</td>
                                        <td class="text-right">
                                            <input type="text"
                                                inputmode="numeric"
                                                data-money
                                                autocomplete="off"
                                                value="${fmtRp(val)}"
                                                onfocus="this.select?.()"
                                                oninput="AkuntansiSaldoAwalSetting.setDraftVal('${esc(a.code)}', this.value)"
                                                class="ipos5-input w-40 text-right font-mono font-bold tabular-nums">
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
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

    function setSaDate(val) {
        // Hanya mengubah tanggal jurnal pembuka (0001/SA/UTM) tanpa mereset/menimpa draft nominal saldo awal
        state.saDate = String(val || '').trim();
    }

    function setDraftVal(code, val) {
        const S = global.AccountingStore;
        const coa = S.getCoaList();
        const draft = getDraftMap(coa);
        const parsed = Number(String(val ?? '').replace(/\./g, '').replace(',', '.'));
        draft[code] = Math.round(isNaN(parsed) ? 0 : parsed);
        const bal = calcBalanceCheck(coa, draft);
        const strip = document.getElementById('sa-balance-strip');
        if (strip) {
            strip.innerHTML = `
                <div class="ipos5-summary-item">
                    <span class="ipos5-summary-lbl">Total Aktiva</span>
                    <span class="ipos5-summary-val font-mono tabular-nums text-[#14532d]">Rp ${S.fmtRp(bal.aktiva)}</span>
                </div>
                <div class="ipos5-summary-item">
                    <span class="ipos5-summary-lbl">Total Kewajiban + Modal</span>
                    <span class="ipos5-summary-val font-mono tabular-nums text-[#1d4ed8]">Rp ${S.fmtRp(bal.pasivaModal)}</span>
                </div>
                <div class="ipos5-summary-item">
                    <span class="ipos5-summary-lbl">Selisih (Otomatis ke 3-9000 jika tidak 0)</span>
                    <span class="ipos5-summary-val font-mono tabular-nums ${bal.diff === 0 ? 'text-[#166534]' : 'text-[#b45309]'}">
                        ${bal.diff === 0 ? 'SEIMBANG (Rp 0)' : `Rp ${S.fmtRp(bal.diff)}`}
                    </span>
                </div>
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
                draft[a.code] = Math.round(Number(global.appState.wallets[wid]) || 0) - Math.round(S.getJournalMovementForAccount(a.code));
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

    global.AkuntansiSaldoAwalSetting = {
        render,
        setSaDate,
        setDraftVal,
        requestFillFromLiveWallets,
        closeFillLiveConfirm,
        confirmFillFromLiveWallets,
        fillFromLiveWallets,
        saveSaldoAwal,
        saveSettings,
        setCloseYear,
        executeCloseYear,
        resetDraft
    };
})(window);
