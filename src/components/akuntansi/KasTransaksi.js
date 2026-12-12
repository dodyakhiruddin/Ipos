/**
 * KasTransaksi - Kas Masuk, Kas Keluar, dan Kas Transfer
 * Menggunakan seluruh akun Kas & Bank bertipe Detail di Daftar Perkiraan secara langsung.
 */
(function (global) {
    'use strict';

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
        busy: false
    };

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
        const fmtRp = S.fmtRp;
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
                            <div class="flex justify-between gap-2"><span class="text-slate-500">Nominal:</span><b class="font-mono text-red-700">Rp ${fmtRp(tot)}</b></div>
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
        const titleMap = {
            kas_masuk: 'Kas Masuk (Penerimaan Kas / Setoran Modal / Pendapatan Lain)',
            kas_keluar: 'Kas Keluar (Pengeluaran Biaya Operasional / Prive / Pengambilan)',
            kas_transfer: 'Kas Transfer / Pemindahan Saldo Antar Akun Kas & Bank'
        };

        const kasJournals = S.getAllJournals({ category: 'KAS' }).slice(0, 60);

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left">
                        <span class="ipos5-page-title"><i class="fas fa-money-bill-wave mr-1.5"></i>${titleMap[mode] || titleMap.kas_masuk}</span>
                    </div>
                    <div class="ipos5-toolbar-right">
                        <button type="button" onclick="AkuntansiModule.setTab('kas_masuk')" class="${mode === 'kas_masuk' ? 'ipos5-btn-primary' : 'ipos5-btn'}">Kas Masuk</button>
                        <button type="button" onclick="AkuntansiModule.setTab('kas_keluar')" class="${mode === 'kas_keluar' ? 'ipos5-btn-primary' : 'ipos5-btn'}">Kas Keluar</button>
                        <button type="button" onclick="AkuntansiModule.setTab('kas_transfer')" class="${mode === 'kas_transfer' ? 'ipos5-btn-primary' : 'ipos5-btn'}">Kas Transfer</button>
                    </div>
                </div>

                <!-- Strip Saldo Dompet Aktif (Sinkron PPOB & BRILink) -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    ${walletAccounts.map(w => {
                        const bal = S.getAccountCurrentBalance(w.code);
                        return `
                            <div class="ipos5-card flex items-center justify-between px-2.5 py-2">
                                <div class="min-w-0">
                                    <div class="text-[10px] text-slate-500 font-mono">${esc(w.code)}</div>
                                    <div class="font-bold text-[#14532d] truncate">${esc(w.name)}</div>
                                </div>
                                <div class="text-right font-mono font-bold tabular-nums text-[12px] ${bal < 0 ? 'text-red-700' : 'text-[#166534]'}">
                                    Rp ${fmtRp(bal)}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>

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
                <form onsubmit="AkuntansiKasTransaksi.submit(event, '${mode}')" class="ipos5-card p-2.5 space-y-2 ${isEditing ? 'border-amber-400 bg-amber-50/20' : ''}">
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
                            <i class="fas fa-save mr-1"></i>${isEditing ? 'Simpan Perubahan' : `Simpan ${isTransfer ? 'Kas Transfer' : (isMasuk ? 'Kas Masuk' : 'Kas Keluar')}`}
                        </button>
                    </div>
                </form>

                <!-- Riwayat Jurnal Kas -->
                <div class="ipos5-table-box">
                    <div class="px-2.5 py-1.5 bg-[#e5e7eb] border-b border-[#d1d5db] font-bold text-[#14532d] flex justify-between items-center">
                        <span>Riwayat Transaksi Kas &amp; Transfer Dompet (Otomatis Tercatat di Jurnal &amp; Buku Besar)</span>
                        <button type="button" onclick="AkuntansiModule.setTab('daftar_jurnal')" class="ipos5-btn-xs">Buka Daftar Jurnal</button>
                    </div>
                    <table class="ipos5-table w-full table-fixed min-w-[880px]">
                        <thead>
                            <tr>
                                <th class="w-32 text-left whitespace-nowrap">No. Transaksi</th>
                                <th class="w-24 text-left whitespace-nowrap">Tanggal</th>
                                <th class="text-left whitespace-nowrap">Keterangan</th>
                                <th class="w-52 text-left whitespace-nowrap">Rincian Debit / Kredit</th>
                                <th class="w-28 text-right whitespace-nowrap">Nominal</th>
                                <th class="w-20 text-left whitespace-nowrap">User</th>
                                <th class="w-28 text-center whitespace-nowrap">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${kasJournals.map(j => {
                                const tot = (j.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0);
                                const detailStr = (j.lines || []).map(l => `${l.debit > 0 ? 'D' : 'K'}: ${l.accountCode} ${l.accountName}`).join(' | ');
                                const rowMode = typeof S.resolveKasJournalMode === 'function' ? S.resolveKasJournalMode(j) : '';
                                const canModify = Boolean(!j.isAuto && rowMode);
                                const isCurrentEdit = Boolean(state.editId && state.editId === j.id);
                                return `
                                    <tr class="whitespace-nowrap ${isCurrentEdit ? 'bg-amber-50' : 'hover:bg-[#ecfdf5]/60'}">
                                        <td class="font-mono font-bold text-[#14532d] whitespace-nowrap truncate" title="${esc(j.noTransaksi || j.id)}">${esc(j.noTransaksi || j.id)}</td>
                                        <td class="font-mono whitespace-nowrap">${esc(S.toIsoDay(j.date))}</td>
                                        <td class="whitespace-nowrap truncate" title="${esc(j.description)}">${esc(j.description)}</td>
                                        <td class="text-slate-600 whitespace-nowrap truncate" title="${esc(detailStr)}">${esc(detailStr)}</td>
                                        <td class="text-right font-mono font-bold tabular-nums whitespace-nowrap">${fmtRp(tot)}</td>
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
                            }).join('') || `<tr><td colspan="7" class="text-center py-4 text-slate-500">Belum ada transaksi Kas tercatat.</td></tr>`}
                        </tbody>
                    </table>
                </div>
                ${renderDeleteModal()}
            </div>
        `;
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
        const targetMode = typeof S.resolveKasJournalMode === 'function' ? S.resolveKasJournalMode(j) : '';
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
        resetEditState(true);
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
        startEdit,
        cancelEdit,
        requestDelete,
        closeDeleteModal,
        executeConfirmedDelete,
        submit
    };
})(window);
