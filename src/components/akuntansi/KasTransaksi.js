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
        note: ''
    };

    function getDefaultContra(mode) {
        if (mode === 'kas_masuk') return '3-1000';
        if (mode === 'kas_keluar') return '6-9000';
        const cashList = global.AccountingStore?.getCashBankAccounts ? global.AccountingStore.getCashBankAccounts() : [];
        return (cashList.find(a => a.code !== state.kasAccountCode) || cashList[0])?.code || '';
    }

    function render(mode = 'kas_masuk') {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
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
        } else if (!coa.some(a => a.code === state.contraAccountCode)) {
            state.contraAccountCode = getDefaultContra(mode);
        }

        const isTransfer = mode === 'kas_transfer';
        const isMasuk = mode === 'kas_masuk';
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

                <!-- Form Transaksi Kas -->
                <form onsubmit="AkuntansiKasTransaksi.submit(event, '${mode}')" class="ipos5-card p-2.5 space-y-2">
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
                        <button type="submit" class="ipos5-btn-primary px-3">
                            <i class="fas fa-save mr-1"></i>Simpan ${isTransfer ? 'Kas Transfer' : (isMasuk ? 'Kas Masuk' : 'Kas Keluar')}
                        </button>
                    </div>
                </form>

                <!-- Riwayat Jurnal Kas -->
                <div class="ipos5-table-box">
                    <div class="px-2.5 py-1.5 bg-[#e5e7eb] border-b border-[#d1d5db] font-bold text-[#14532d] flex justify-between items-center">
                        <span>Riwayat Transaksi Kas &amp; Transfer Dompet (Otomatis Tercatat di Jurnal &amp; Buku Besar)</span>
                        <button type="button" onclick="AkuntansiModule.setTab('daftar_jurnal')" class="ipos5-btn-xs">Buka Daftar Jurnal</button>
                    </div>
                    <table class="ipos5-table">
                        <thead>
                            <tr>
                                <th class="w-32 text-left">No. Transaksi</th>
                                <th class="w-24 text-left">Tanggal</th>
                                <th class="text-left">Keterangan</th>
                                <th class="text-left">Rincian Debit / Kredit</th>
                                <th class="w-28 text-right">Nominal</th>
                                <th class="w-20 text-left">User</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${kasJournals.map(j => {
                                const tot = (j.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0);
                                const detailStr = (j.lines || []).map(l => `${l.debit > 0 ? 'D' : 'K'}: ${l.accountCode} ${l.accountName}`).join(' | ');
                                return `
                                    <tr>
                                        <td class="font-mono font-bold text-[#14532d]">${esc(j.noTransaksi || j.id)}</td>
                                        <td class="font-mono">${esc(S.toIsoDay(j.date))}</td>
                                        <td>${esc(j.description)}</td>
                                        <td class="text-slate-600">${esc(detailStr)}</td>
                                        <td class="text-right font-mono font-bold tabular-nums">${fmtRp(tot)}</td>
                                        <td>${esc(j.user || '-')}</td>
                                    </tr>
                                `;
                            }).join('') || `<tr><td colspan="6" class="text-center py-4 text-slate-500">Belum ada transaksi Kas tercatat.</td></tr>`}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function setKasAcc(val) { state.kasAccountCode = val; global.AkuntansiModule.render(); }
    function setContra(val) { state.contraAccountCode = val; }
    function setTransferTo(val) { state.transferToCode = val; }

    async function submit(e, mode) {
        e.preventDefault();
        const S = global.AccountingStore;
        const date = document.getElementById('kas-f-date')?.value || S.todayIso();
        const kasAccountCode = document.getElementById('kas-f-wallet')?.value || state.kasAccountCode;
        const contraAccountCode = document.getElementById('kas-f-contra')?.value || '';
        const rawAmt = document.getElementById('kas-f-amount')?.value || '';
        const amount = Math.round(Number(String(rawAmt).replace(/\./g, '').replace(',', '.')) || 0);
        const note = document.getElementById('kas-f-note')?.value || '';

        const res = await S.saveKasTransaksi({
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
        state.amount = '';
        state.note = '';
        if (typeof global.showToast === 'function') global.showToast(`Transaksi ${res.noTransaksi} tersimpan & saldo dompet diperbarui!`, 'success');
        global.AkuntansiModule.render();
    }

    global.AkuntansiKasTransaksi = {
        render,
        setKasAcc,
        setContra,
        setTransferTo,
        submit
    };
})(window);
