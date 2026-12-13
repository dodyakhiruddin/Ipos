/**
 * KasTransaksi - Kas Masuk, Kas Keluar, dan Mutasi Kas
 * Menggunakan seluruh akun Kas & Bank bertipe Detail di Daftar Perkiraan secara langsung.
 * Tabel riwayat dipisahkan sesuai modul aktif dengan filter tanggal, akun/sumber dana, dan pencarian cepat.
 */
(function (global) {
    'use strict';

    const createDefaultFilter = () => ({
        startDate: '',
        endDate: '',
        preset: 'all',
        accountFilter: '',
        search: ''
    });

    const state = {
        date: '',
        kasAccountCode: '',
        contraAccountCode: '3-1000',
        transferToCode: '',
        amount: '',
        note: '',
        editId: '',
        editNoTransaksi: '',
        editMode: '',
        pendingDeleteId: '',
        busy: false,
        activeMode: 'kas_masuk',
        filtersByMode: {
            kas_masuk: createDefaultFilter(),
            kas_keluar: createDefaultFilter(),
            kas_transfer: createDefaultFilter()
        }
    };

    function getFilter(mode = state.activeMode) {
        const key = (mode === 'kas_keluar' || mode === 'kas_transfer') ? mode : 'kas_masuk';
        if (!state.filtersByMode[key]) {
            state.filtersByMode[key] = createDefaultFilter();
        }
        return state.filtersByMode[key];
    }

    function fmtNominalId(n) {
        const num = Number(n) || 0;
        const clean = Math.abs(num) < 0.005 ? 0 : num;
        const hasFrac = Math.abs(clean - Math.round(clean)) >= 0.005;
        const absStr = Math.abs(clean).toLocaleString('id-ID', {
            minimumFractionDigits: hasFrac ? 2 : 0,
            maximumFractionDigits: 2
        });
        return clean < 0 ? `-${absStr}` : absStr;
    }

    function getHistoryTitle(mode) {
        if (mode === 'kas_keluar') return 'Riwayat Transaksi Kas Keluar';
        if (mode === 'kas_transfer') return 'Riwayat Transaksi Mutasi Kas';
        return 'Riwayat Transaksi Kas Masuk';
    }

    function resolveJournalKasMode(j) {
        if (!j) return '';
        if (j.isAuto) {
            if (String(j.sourceModule || '').toUpperCase() === 'MUTASI_DANA') return 'kas_transfer';
            return '';
        }
        const sub = String(j.subType || '').trim();
        if (sub === 'kas_masuk' || sub === 'kas_keluar' || sub === 'kas_transfer') {
            return sub;
        }
        const no = String(j.noTransaksi || '').trim().toUpperCase();
        if (no.startsWith('KM-') || no.startsWith('KM')) return 'kas_masuk';
        if (no.startsWith('KK-') || no.startsWith('KK')) return 'kas_keluar';
        if (no.startsWith('MK-') || no.startsWith('MK') || no.startsWith('KT-') || no.startsWith('KT')) return 'kas_transfer';
        if (typeof global.AccountingStore?.resolveKasJournalMode === 'function') {
            return global.AccountingStore.resolveKasJournalMode(j);
        }
        return '';
    }

    function matchesAccountFilter(j, accountFilter, cfg, coaByCode) {
        if (!accountFilter) return true;
        const S = global.AccountingStore;
        const lines = Array.isArray(j.lines) ? j.lines : [];
        if (accountFilter.startsWith('KIND:')) {
            const wantKind = accountFilter.slice(5);
            return lines.some(l => {
                const code = String(l.accountCode || '').trim();
                const acc = coaByCode.get(code) || S.getAccountByCode?.(code);
                if (!acc || !S.isCashBankCoaAccount?.(acc, cfg)) return false;
                return S.inferCashAccountKind?.(acc, cfg) === wantKind;
            });
        }
        return lines.some(l => String(l.accountCode || '').trim() === accountFilter);
    }

    function getFilteredHistory(mode) {
        const S = global.AccountingStore;
        const cfg = typeof S.getAccountingSettings === 'function' ? S.getAccountingSettings() : {};
        const coaByCode = new Map(S.getCoaList().map(a => [String(a.code || '').trim(), a]));
        const f = getFilter(mode);

        const allModuleRows = S.getAllJournals({ category: 'KAS' })
            .filter(j => resolveJournalKasMode(j) === mode);

        const q = String(f.search || '').trim().toLowerCase();
        const filtered = allModuleRows.filter(j => {
            const day = S.toIsoDay(j.date);
            if (f.startDate && (!day || day < f.startDate)) return false;
            if (f.endDate && (!day || day > f.endDate)) return false;
            if (!matchesAccountFilter(j, f.accountFilter, cfg, coaByCode)) return false;
            if (q) {
                const noStr = String(j.noTransaksi || j.id || '').toLowerCase();
                const descStr = String(j.description || '').toLowerCase();
                if (!noStr.includes(q) && !descStr.includes(q)) return false;
            }
            return true;
        });

        const totalNominal = filtered.reduce((sum, j) => {
            const rowTot = (j.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0);
            return sum + rowTot;
        }, 0);

        return {
            totalModuleCount: allModuleRows.length,
            rows: filtered,
            totalNominal
        };
    }

    function buildHistoryRowsHtml(rows, mode) {
        const S = global.AccountingStore;
        const esc = S.esc;
        if (!rows.length) {
            const emptyLbl = mode === 'kas_keluar'
                ? 'Kas Keluar'
                : (mode === 'kas_transfer' ? 'Mutasi Kas' : 'Kas Masuk');
            return `<tr><td colspan="7" class="text-center py-4 text-slate-500">Tidak ada transaksi ${emptyLbl} yang sesuai filter.</td></tr>`;
        }
        return rows.map(j => {
            const tot = (j.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0);
            const detailStr = (j.lines || []).map(l => `${l.debit > 0 ? 'D' : 'K'}: ${l.accountCode} ${l.accountName}`).join(' | ');
            const rowMode = typeof S.resolveKasJournalMode === 'function' ? S.resolveKasJournalMode(j) : resolveJournalKasMode(j);
            const canModify = Boolean(!j.isAuto && rowMode);
            const isCurrentEdit = Boolean(state.editId && state.editId === j.id);
            return `
                <tr class="whitespace-nowrap ${isCurrentEdit ? 'ipos5-kas-row-editing' : ''}">
                    <td class="font-mono font-bold text-[#14532d] whitespace-nowrap truncate" title="${esc(j.noTransaksi || j.id)}">${esc(j.noTransaksi || j.id)}</td>
                    <td class="font-mono whitespace-nowrap">${esc(S.toIsoDay(j.date))}</td>
                    <td class="whitespace-nowrap truncate" title="${esc(j.description)}">${esc(j.description)}</td>
                    <td class="text-slate-600 whitespace-nowrap truncate" title="${esc(detailStr)}">${esc(detailStr)}</td>
                    <td class="text-right font-mono font-bold tabular-nums whitespace-nowrap">${fmtNominalId(tot)}</td>
                    <td class="whitespace-nowrap truncate" title="${esc(j.user || '-')}">${esc(j.user || '-')}</td>
                    <td class="text-center whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.startEdit('${esc(j.id)}')"
                                ${canModify ? '' : 'disabled'}
                                class="ipos5-btn-xs border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 whitespace-nowrap ${canModify ? '' : 'opacity-40 cursor-not-allowed'}"
                                title="${canModify ? 'Edit transaksi kas ini' : 'Transaksi otomatis dari modul lain (edit dari modul asalnya)'}">
                                <i class="fas fa-edit mr-0.5"></i>Edit
                            </button>
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.requestDelete('${esc(j.id)}')"
                                ${canModify ? '' : 'disabled'}
                                class="ipos5-btn-xs border-red-300 bg-red-50 text-red-700 hover:bg-red-100 whitespace-nowrap ${canModify ? '' : 'opacity-40 cursor-not-allowed'}"
                                title="${canModify ? 'Hapus transaksi &amp; pulihkan saldo' : 'Transaksi otomatis dari modul lain (hapus dari modul asalnya)'}">
                                <i class="fas fa-trash-alt mr-0.5"></i>Hapus
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function buildHistoryFootHtml(rows, totalNominal) {
        return `
            <tr>
                <td colspan="4" class="text-right whitespace-nowrap">TOTAL NOMINAL (${rows.length} transaksi)</td>
                <td class="text-right font-mono font-bold tabular-nums whitespace-nowrap">${fmtNominalId(totalNominal)}</td>
                <td colspan="2"></td>
            </tr>
        `;
    }

    function formatCountBadgeText(filteredCount, totalModuleCount) {
        if (filteredCount === totalModuleCount) {
            return `${filteredCount} data`;
        }
        return `${filteredCount} / ${totalModuleCount} data`;
    }

    function syncPresetButtonStyles(preset) {
        const btnToday = document.getElementById('kas-btn-preset-today');
        const btnAll = document.getElementById('kas-btn-preset-all');
        const activeCls = ['!bg-[#1B5E20]', '!text-white', '!border-[#14532d]'];
        if (btnToday) {
            activeCls.forEach(c => btnToday.classList.toggle(c, preset === 'today'));
        }
        if (btnAll) {
            activeCls.forEach(c => btnAll.classList.toggle(c, preset === 'all'));
        }
    }

    function updateHistoryDomOnly() {
        const mode = state.activeMode;
        const tbody = document.getElementById('kas-hist-tbody');
        const tfoot = document.getElementById('kas-hist-tfoot');
        const countEl = document.getElementById('kas-hist-count');
        if (!tbody || !tfoot) {
            global.AkuntansiModule?.render?.();
            return;
        }
        const f = getFilter(mode);
        const { totalModuleCount, rows, totalNominal } = getFilteredHistory(mode);
        tbody.innerHTML = buildHistoryRowsHtml(rows, mode);
        tfoot.innerHTML = buildHistoryFootHtml(rows, totalNominal);
        if (countEl) countEl.textContent = formatCountBadgeText(rows.length, totalModuleCount);
        syncPresetButtonStyles(f.preset);
    }

    function getDefaultContra(mode) {
        if (mode === 'kas_masuk') return '3-1000';
        if (mode === 'kas_keluar') return '6-9000';
        const cashList = global.AccountingStore?.getCashBankAccounts ? global.AccountingStore.getCashBankAccounts() : [];
        return (cashList.find(a => a.code !== state.kasAccountCode) || cashList[0])?.code || '';
    }

    function resetEditState(resetValues = false) {
        state.editId = '';
        state.editNoTransaksi = '';
        state.editMode = '';
        if (resetValues) {
            state.date = '';
            state.amount = '';
            state.note = '';
        }
    }

    function syncFormDraftFromDom() {
        const dEl = document.getElementById('kas-f-date');
        const cEl = document.getElementById('kas-f-contra');
        const aEl = document.getElementById('kas-f-amount');
        const nEl = document.getElementById('kas-f-note');
        if (dEl) state.date = dEl.value || '';
        if (cEl && cEl.value) {
            if (global.AkuntansiModule?.getActiveTab?.() === 'kas_transfer') {
                state.transferToCode = cEl.value;
            } else {
                state.contraAccountCode = cEl.value;
            }
        }
        if (aEl) {
            const parsed = Math.round(Number(String(aEl.value || '').replace(/\./g, '').replace(',', '.')) || 0);
            state.amount = parsed > 0 ? parsed : '';
        }
        if (nEl) state.note = nEl.value || '';
    }

    function renderDeleteModal() {
        if (!state.pendingDeleteId) return '';
        const S = global.AccountingStore;
        const esc = S.esc;
        const rec = S.getAllJournals({ category: 'KAS' }).find(j => j.id === state.pendingDeleteId);
        if (!rec) return '';
        const tot = (rec.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0);

        return `
            <div class="ipos5-modal-backdrop" onclick="if(event.target===this)AkuntansiKasTransaksi.closeDeleteModal()">
                <div class="ipos5-modal-card w-full max-w-md">
                    <div class="ipos5-modal-head bg-red-800">
                        <span><i class="fas fa-trash-alt mr-1.5"></i>Hapus Transaksi Kas</span>
                        <button type="button" onclick="AkuntansiKasTransaksi.closeDeleteModal()" class="text-white hover:text-amber-200 font-bold px-1">&times;</button>
                    </div>
                    <div class="p-3 space-y-2.5 text-[11px]">
                        <div class="bg-red-50 border border-red-200 rounded-[2px] p-2 text-red-900">
                            Mutasi saldo sumber dana, entri di <b>Daftar Jurnal</b>, dan <b>Buku Besar</b> untuk transaksi ini akan di-reversal otomatis agar tetap sinkron tanpa selisih.
                        </div>
                        <div class="bg-white border border-slate-200 rounded-[2px] p-2 space-y-1">
                            <div class="flex justify-between gap-2"><span class="text-slate-500">No. Transaksi:</span><b class="font-mono text-[#14532d]">${esc(rec.noTransaksi || rec.id)}</b></div>
                            <div class="flex justify-between gap-2"><span class="text-slate-500">Tanggal:</span><span class="font-mono">${esc(S.toIsoDay(rec.date))}</span></div>
                            <div class="flex justify-between gap-2"><span class="text-slate-500">Keterangan:</span><span class="text-right truncate max-w-[230px]" title="${esc(rec.description)}">${esc(rec.description)}</span></div>
                            <div class="flex justify-between gap-2"><span class="text-slate-500">Nominal:</span><b class="font-mono text-red-700">Rp ${fmtNominalId(tot)}</b></div>
                        </div>
                        <div class="flex items-center justify-end gap-2 pt-1">
                            <button type="button" onclick="AkuntansiKasTransaksi.closeDeleteModal()" class="ipos5-btn px-3" ${state.busy ? 'disabled' : ''}>Batal</button>
                            <button type="button" onclick="AkuntansiKasTransaksi.executeConfirmedDelete()" class="ipos5-btn bg-red-700 hover:bg-red-800 text-white border-red-800 px-3 font-bold" ${state.busy ? 'disabled' : ''}>
                                <i class="fas fa-trash-alt mr-1"></i>${state.busy ? 'Menghapus...' : 'Ya, Hapus &amp; Pulihkan Saldo'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function render(mode = 'kas_masuk') {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        state.activeMode = mode;

        // Jika berpindah tab secara manual saat mode Edit aktif, batalkan mode Edit agar tidak salah sasaran
        if (state.editId && state.editMode && state.editMode !== mode) {
            resetEditState(true);
        }

        const coa = S.getCoaList().filter(a => !a.isHeader);
        const walletAccounts = typeof S.getCashBankAccounts === 'function'
            ? S.getCashBankAccounts()
            : coa.filter(a => S.isCashBankCoaAccount?.(a));
        const kasDate = state.date || S.todayIso();

        if (!state.kasAccountCode || !walletAccounts.some(a => a.code === state.kasAccountCode)) {
            state.kasAccountCode = walletAccounts[0]?.code || S.getFirstCashAccountCode?.() || '';
        }
        if (mode === 'kas_transfer') {
            if (!walletAccounts.some(a => a.code === state.transferToCode) || state.transferToCode === state.kasAccountCode) {
                state.transferToCode = (walletAccounts.find(a => a.code !== state.kasAccountCode) || walletAccounts[0])?.code || '';
            }
        } else if (!coa.some(a => a.code === state.contraAccountCode) || state.contraAccountCode === state.kasAccountCode) {
            const defContra = getDefaultContra(mode);
            state.contraAccountCode = (defContra && defContra !== state.kasAccountCode)
                ? defContra
                : (coa.find(a => a.code !== state.kasAccountCode)?.code || '');
        }

        const isTransfer = mode === 'kas_transfer';
        const isMasuk = mode === 'kas_masuk';
        const isEditing = Boolean(state.editId && state.editMode === mode);

        const f = getFilter(mode);
        const { totalModuleCount, rows: filteredRows, totalNominal } = getFilteredHistory(mode);
        const historyTitle = getHistoryTitle(mode);

        return `
            <div class="ipos5-page-wrap">
                ${isEditing ? `
                    <div class="bg-amber-50 border border-amber-300 rounded-[2px] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950">
                        <div>
                            <i class="fas fa-edit mr-1 text-amber-700"></i>
                            <b>Mode Edit Transaksi (${esc(state.editNoTransaksi)})</b> — Saat disimpan, mutasi saldo &amp; jurnal lama akan di-reversal lalu diperbarui tanpa baris ganda.
                        </div>
                        <button type="button" onclick="AkuntansiKasTransaksi.cancelEdit()" class="ipos5-btn border-amber-400 bg-white text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0">
                            <i class="fas fa-times mr-1"></i>Batal Edit
                        </button>
                    </div>
                ` : ''}

                <!-- Form Transaksi Kas -->
                <form id="kas-trx-form" onsubmit="AkuntansiKasTransaksi.submit(event, '${mode}')" class="ipos5-card p-2.5 space-y-2 ${isEditing ? 'border-amber-400 bg-amber-50/20' : ''}">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                        <div class="sm:col-span-2">
                            <label class="ipos5-lbl">Tanggal</label>
                            <input type="date" id="kas-f-date" value="${esc(kasDate)}" required class="ipos5-input w-full font-mono">
                        </div>
                        <div class="sm:col-span-3">
                            <label class="ipos5-lbl">${isTransfer ? 'Dari Dompet / Kas Asal' : (isMasuk ? 'Masuk Ke Kas / Dompet' : 'Keluar Dari Kas / Dompet')}</label>
                            <select id="kas-f-wallet" onchange="AkuntansiKasTransaksi.setKasAcc(this.value)" class="ipos5-select w-full font-semibold">
                                ${walletAccounts.map(a => `<option value="${esc(a.code)}" ${state.kasAccountCode === a.code ? 'selected' : ''}>${esc(a.code)} - ${esc(a.name)} (Rp ${fmtRp(S.getAccountCurrentBalance(a.code))})</option>`).join('')}
                            </select>
                        </div>
                        <div class="sm:col-span-4">
                            <label class="ipos5-lbl">${isTransfer ? 'Ke Dompet / Tujuan Dana' : (isMasuk ? 'Dari Perkiraan (Sumber / Kredit)' : 'Untuk Perkiraan (Biaya / Debit)')}</label>
                            ${isTransfer ? `
                                <select id="kas-f-contra" onchange="AkuntansiKasTransaksi.setTransferTo(this.value)" class="ipos5-select w-full font-semibold">
                                    ${walletAccounts.map(a => `<option value="${esc(a.code)}" ${state.transferToCode === a.code ? 'selected' : ''}>${esc(a.code)} - ${esc(a.name)} (Rp ${fmtRp(S.getAccountCurrentBalance(a.code))})</option>`).join('')}
                                </select>
                            ` : `
                                <select id="kas-f-contra" onchange="AkuntansiKasTransaksi.setContra(this.value)" class="ipos5-select w-full">
                                    ${coa.filter(a => a.code !== state.kasAccountCode).map(a => `<option value="${esc(a.code)}" ${state.contraAccountCode === a.code ? 'selected' : ''}>${esc(a.code)} - ${esc(a.name)}</option>`).join('')}
                                </select>
                            `}
                        </div>
                        <div class="sm:col-span-3">
                            <label class="ipos5-lbl">Nominal (Rp)</label>
                            <input type="text" inputmode="numeric" data-money data-min="1" autocomplete="off" id="kas-f-amount" required value="${state.amount ? fmtRp(state.amount) : ''}" placeholder="0" onfocus="this.select?.()" class="ipos5-input w-full text-right font-mono font-bold tabular-nums">
                        </div>
                    </div>
                    <div class="flex flex-wrap items-end gap-2">
                        <div class="flex-1 min-w-[220px]">
                            <label class="ipos5-lbl">Keterangan Transaksi</label>
                            <input type="text" id="kas-f-note" value="${esc(state.note)}" placeholder="${isTransfer ? 'Contoh: Top-Up Deposit Server Pulsa dari Kas Laci Toko' : 'Tulis keterangan transaksi kas...'}" class="ipos5-input w-full">
                        </div>
                        ${isEditing ? `
                            <button type="button" onclick="AkuntansiKasTransaksi.cancelEdit()" class="ipos5-btn px-3">Batal</button>
                        ` : ''}
                        <button type="submit" class="ipos5-btn-primary px-3">
                            <i class="fas fa-save mr-1"></i>${isEditing ? 'Simpan Perubahan' : `Simpan ${isTransfer ? 'Mutasi Kas' : (isMasuk ? 'Kas Masuk' : 'Kas Keluar')}`}
                        </button>
                    </div>
                </form>

                <!-- Riwayat Transaksi Kas (Terpisah Per Modul + Filter Header Ringkas) -->
                <div class="ipos5-table-box">
                    <div class="px-2.5 py-1.5 bg-[#e5e7eb] border-b border-[#D0D7D4] flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                        <div class="flex items-center gap-1.5 shrink-0">
                            <span class="font-bold text-[#14532d] text-[11px] whitespace-nowrap">${esc(historyTitle)}</span>
                            <span id="kas-hist-count" class="px-1.5 py-0.5 rounded-[2px] bg-[#E8F5E9] border border-[#1B5E20]/30 text-[#1B5E20] font-bold text-[10px] whitespace-nowrap tabular-nums">${esc(formatCountBadgeText(filteredRows.length, totalModuleCount))}</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-1 flex-1 justify-end min-w-0">
                            <div class="inline-flex items-center gap-1 shrink-0">
                                <span class="text-[10px] font-semibold text-slate-600">Tgl:</span>
                                <input type="date" id="kas-f-hist-from" value="${esc(f.startDate)}"
                                    onchange="AkuntansiKasTransaksi.setDateFrom(this.value)"
                                    class="ipos5-input font-mono w-[112px]" title="Dari Tanggal">
                                <span class="text-[10px] text-slate-500">-</span>
                                <input type="date" id="kas-f-hist-to" value="${esc(f.endDate)}"
                                    onchange="AkuntansiKasTransaksi.setDateTo(this.value)"
                                    class="ipos5-input font-mono w-[112px]" title="Sampai Tanggal">
                                <button type="button" id="kas-btn-preset-today"
                                    onclick="AkuntansiKasTransaksi.setDatePreset('today')"
                                    class="ipos5-btn-xs font-semibold whitespace-nowrap ${f.preset === 'today' ? '!bg-[#1B5E20] !text-white !border-[#14532d]' : ''}">Hari Ini</button>
                                <button type="button" id="kas-btn-preset-all"
                                    onclick="AkuntansiKasTransaksi.setDatePreset('all')"
                                    class="ipos5-btn-xs font-semibold whitespace-nowrap ${f.preset === 'all' ? '!bg-[#1B5E20] !text-white !border-[#14532d]' : ''}">Semua</button>
                            </div>
                            <select id="kas-f-hist-account"
                                onchange="AkuntansiKasTransaksi.setAccountFilter(this.value)"
                                class="ipos5-select w-[132px] max-w-[150px]" title="Filter Akun / Sumber Dana">
                                <option value="">Semua Akun</option>
                                <option value="KIND:TUNAI" ${f.accountFilter === 'KIND:TUNAI' ? 'selected' : ''}>Kas Tunai</option>
                                <option value="KIND:BANK" ${f.accountFilter === 'KIND:BANK' ? 'selected' : ''}>Rekening Bank</option>
                                <option value="KIND:SERVER" ${f.accountFilter === 'KIND:SERVER' ? 'selected' : ''}>E-Wallet</option>
                                ${walletAccounts.length ? `<optgroup label="Akun Spesifik">${walletAccounts.map(a => `<option value="${esc(a.code)}" ${f.accountFilter === a.code ? 'selected' : ''}>${esc(a.code)} - ${esc(a.name)}</option>`).join('')}</optgroup>` : ''}
                            </select>
                            <input type="text" id="kas-f-hist-search"
                                value="${esc(f.search)}"
                                oninput="AkuntansiKasTransaksi.setSearchFilter(this.value)"
                                placeholder="Cari keterangan / no..."
                                autocomplete="off"
                                class="ipos5-input w-[150px]" title="Cari berdasarkan Keterangan atau No. Transaksi">
                            <button type="button" onclick="AkuntansiModule.setTab('daftar_jurnal')" class="ipos5-btn-xs whitespace-nowrap shrink-0">Buka Daftar Jurnal</button>
                        </div>
                    </div>
                    <table class="ipos5-table ipos5-kas-table w-full table-fixed">
                        <thead>
                            <tr>
                                <th class="w-28 text-left whitespace-nowrap">No. Transaksi</th>
                                <th class="w-[84px] text-left whitespace-nowrap">Tanggal</th>
                                <th class="text-left whitespace-nowrap">Keterangan</th>
                                <th class="w-44 text-left whitespace-nowrap">Rincian Debit / Kredit</th>
                                <th class="w-24 text-right whitespace-nowrap">Nominal</th>
                                <th class="w-16 text-left whitespace-nowrap">User</th>
                                <th class="w-[104px] text-center whitespace-nowrap">Aksi</th>
                            </tr>
                        </thead>
                        <tbody id="kas-hist-tbody">
                            ${buildHistoryRowsHtml(filteredRows, mode)}
                        </tbody>
                        <tfoot id="kas-hist-tfoot">
                            ${buildHistoryFootHtml(filteredRows, totalNominal)}
                        </tfoot>
                    </table>
                </div>
                ${renderDeleteModal()}
            </div>
        `;
    }

    function setDateFrom(val) {
        const f = getFilter();
        f.startDate = String(val || '').trim();
        const today = global.AccountingStore.todayIso();
        f.preset = (f.startDate === today && f.endDate === today) ? 'today' : ((!f.startDate && !f.endDate) ? 'all' : 'custom');
        updateHistoryDomOnly();
    }

    function setDateTo(val) {
        const f = getFilter();
        f.endDate = String(val || '').trim();
        const today = global.AccountingStore.todayIso();
        f.preset = (f.startDate === today && f.endDate === today) ? 'today' : ((!f.startDate && !f.endDate) ? 'all' : 'custom');
        updateHistoryDomOnly();
    }

    function setDatePreset(preset) {
        const f = getFilter();
        if (preset === 'today') {
            const today = global.AccountingStore.todayIso();
            f.startDate = today;
            f.endDate = today;
            f.preset = 'today';
        } else {
            f.startDate = '';
            f.endDate = '';
            f.preset = 'all';
        }
        const fromEl = document.getElementById('kas-f-hist-from');
        const toEl = document.getElementById('kas-f-hist-to');
        if (fromEl) fromEl.value = f.startDate;
        if (toEl) toEl.value = f.endDate;
        updateHistoryDomOnly();
    }

    function setAccountFilter(val) {
        const f = getFilter();
        f.accountFilter = String(val || '').trim();
        updateHistoryDomOnly();
    }

    function setSearchFilter(val) {
        const f = getFilter();
        f.search = String(val ?? '');
        updateHistoryDomOnly();
    }

    function setKasAcc(val) {
        syncFormDraftFromDom();
        state.kasAccountCode = val;
        global.AkuntansiModule.render();
    }
    function setContra(val) { state.contraAccountCode = val; }
    function setTransferTo(val) { state.transferToCode = val; }

    function startEdit(journalId) {
        const S = global.AccountingStore;
        const j = S.getAllJournals({ category: 'KAS' }).find(x => x && x.id === journalId);
        if (!j || j.isAuto) {
            if (typeof global.showToast === 'function') global.showToast('Transaksi otomatis dari modul lain tidak dapat diedit di sini.', 'error');
            return;
        }
        const targetMode = resolveJournalKasMode(j);
        if (!targetMode) {
            if (typeof global.showToast === 'function') global.showToast('Tipe transaksi kas tidak dikenali.', 'error');
            return;
        }

        const lines = Array.isArray(j.lines) ? j.lines : [];
        const dLine = lines.find(l => (Number(l.debit) || 0) > 0);
        const kLine = lines.find(l => (Number(l.kredit) || 0) > 0);
        const amt = Math.round(Number(dLine?.debit || kLine?.kredit || 0));

        state.editId = j.id;
        state.editNoTransaksi = j.noTransaksi || j.id;
        state.editMode = targetMode;
        state.date = S.toIsoDay(j.date);
        state.amount = amt > 0 ? amt : '';
        state.note = j.description || '';

        if (targetMode === 'kas_masuk') {
            state.kasAccountCode = dLine?.accountCode || '';
            state.contraAccountCode = kLine?.accountCode || '';
        } else if (targetMode === 'kas_keluar') {
            state.kasAccountCode = kLine?.accountCode || '';
            state.contraAccountCode = dLine?.accountCode || '';
        } else {
            state.kasAccountCode = kLine?.accountCode || '';
            state.transferToCode = dLine?.accountCode || '';
        }

        global.AkuntansiModule.setTab(targetMode);
        requestAnimationFrame(() => {
            const formEl = document.getElementById('kas-trx-form');
            formEl?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
            const amtEl = document.getElementById('kas-f-amount');
            amtEl?.focus?.();
        });
    }

    function cancelEdit() {
        resetEditState(true);
        global.AkuntansiModule.render();
    }

    function requestDelete(journalId) {
        const S = global.AccountingStore;
        const j = S.getAllJournals({ category: 'KAS' }).find(x => x && x.id === journalId);
        if (!j || j.isAuto) {
            if (typeof global.showToast === 'function') global.showToast('Transaksi otomatis dari modul lain tidak dapat dihapus di sini.', 'error');
            return;
        }
        state.pendingDeleteId = journalId;
        global.AkuntansiModule.render();
    }

    function closeDeleteModal() {
        if (state.busy) return;
        state.pendingDeleteId = '';
        global.AkuntansiModule.render();
    }

    async function executeConfirmedDelete() {
        if (state.busy || !state.pendingDeleteId) return;
        const targetId = state.pendingDeleteId;
        state.busy = true;
        global.AkuntansiModule.render();
        try {
            const res = await global.AccountingStore.deleteKasTransaksi(targetId);
            state.busy = false;
            state.pendingDeleteId = '';
            if (!res.ok) {
                if (typeof global.showToast === 'function') global.showToast(res.error || 'Gagal menghapus transaksi.', 'error');
                global.AkuntansiModule.render();
                return;
            }
            if (state.editId === targetId) {
                resetEditState(true);
            }
            if (typeof global.showToast === 'function') {
                global.showToast(`Transaksi ${res.deletedNoTransaksi} dihapus & saldo sumber dana dipulihkan.`, 'info');
            }
            global.AkuntansiModule.render();
        } catch (err) {
            state.busy = false;
            state.pendingDeleteId = '';
            if (typeof global.showToast === 'function') global.showToast(err?.message || 'Gagal menghapus transaksi.', 'error');
            global.AkuntansiModule.render();
        }
    }

    async function submit(e, mode) {
        e.preventDefault();
        const S = global.AccountingStore;
        const date = document.getElementById('kas-f-date')?.value || S.todayIso();
        const kasAccountCode = document.getElementById('kas-f-wallet')?.value || state.kasAccountCode;
        const contraAccountCode = document.getElementById('kas-f-contra')?.value || '';
        const rawAmt = document.getElementById('kas-f-amount')?.value || '';
        const amount = Math.round(Number(String(rawAmt).replace(/\./g, '').replace(',', '.')) || 0);
        const note = document.getElementById('kas-f-note')?.value || '';
        const isEditing = Boolean(state.editId && state.editMode === mode);

        const res = await S.saveKasTransaksi({
            editId: isEditing ? state.editId : '',
            noTransaksi: isEditing ? state.editNoTransaksi : '',
            mode,
            date,
            kasAccountCode,
            contraAccountCode,
            amount,
            note
        });
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            return;
        }
        if (isEditing) {
            // Tetap berada di mode edit setelah disimpan
            state.date = date;
            state.kasAccountCode = kasAccountCode;
            if (mode === 'kas_transfer') state.transferToCode = contraAccountCode;
            else state.contraAccountCode = contraAccountCode;
            state.amount = amount;
            state.note = note;
            state.editNoTransaksi = res.noTransaksi || state.editNoTransaksi;
        } else {
            resetEditState(true);
        }
        if (typeof global.showToast === 'function') {
            global.showToast(
                res.isEdit
                    ? `Transaksi ${res.noTransaksi} diperbarui & saldo dompet disinkronkan!`
                    : `Transaksi ${res.noTransaksi} tersimpan & saldo dompet diperbarui!`,
                'success'
            );
        }
        global.AkuntansiModule.render();
    }

    global.AkuntansiKasTransaksi = {
        render,
        setKasAcc,
        setContra,
        setTransferTo,
        setDateFrom,
        setDateTo,
        setDatePreset,
        setAccountFilter,
        setSearchFilter,
        startEdit,
        cancelEdit,
        requestDelete,
        closeDeleteModal,
        executeConfirmedDelete,
        submit
    };
})(window);
