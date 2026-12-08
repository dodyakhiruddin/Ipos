/**
 * BukuBesar - Buku Besar per Kode Perkiraan dengan filter tanggal dan Saldo Berjalan (Running Balance)
 */
(function (global) {
    'use strict';

    const state = {
        accountCode: '1-1100',
        startDate: '',
        endDate: '',
        keyword: ''
    };

    function render() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const detailAccounts = S.getCoaList().filter(a => !a.isHeader);
        if (!detailAccounts.some(a => a.code === state.accountCode)) {
            state.accountCode = detailAccounts[0]?.code || '1-1100';
        }

        const ledger = S.getLedgerForAccount(state.accountCode, state.startDate, state.endDate);
        const q = state.keyword.trim().toLowerCase();
        const rows = q
            ? ledger.rows.filter(r => `${r.noTransaksi} ${r.category} ${r.description}`.toLowerCase().includes(q))
            : ledger.rows;

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left flex-wrap">
                        <span class="ipos5-page-title"><i class="fas fa-file-invoice-dollar mr-1.5"></i>Buku Besar Perkiraan</span>
                        <select onchange="AkuntansiBukuBesar.setAccount(this.value)" class="ipos5-select w-64 font-semibold">
                            ${detailAccounts.map(a => `
                                <option value="${esc(a.code)}" ${state.accountCode === a.code ? 'selected' : ''}>
                                    ${esc(a.code)} - ${esc(a.name)}
                                </option>
                            `).join('')}
                        </select>
                        <input type="date" value="${esc(state.startDate)}" onchange="AkuntansiBukuBesar.setStart(this.value)" class="ipos5-input font-mono w-32" title="Dari Tanggal">
                        <span>s/d</span>
                        <input type="date" value="${esc(state.endDate)}" onchange="AkuntansiBukuBesar.setEnd(this.value)" class="ipos5-input font-mono w-32" title="Sampai Tanggal">
                        <input type="text"
                            id="bb-search-input"
                            value="${esc(state.keyword)}"
                            oninput="AkuntansiBukuBesar.setKeyword(this.value)"
                            placeholder="Filter keterangan / ref..."
                            class="ipos5-input w-44">
                        <button type="button" onclick="AkuntansiBukuBesar.reset()" class="ipos5-btn">Reset</button>
                    </div>
                </div>

                <div class="ipos5-summary-strip">
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Perkiraan (${esc(ledger.account?.normalBalance || 'DEBIT')})</span>
                        <span class="ipos5-summary-val text-[#14532d]">${esc(ledger.account?.code)} · ${esc(ledger.account?.name)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Saldo Awal Periode</span>
                        <span class="ipos5-summary-val font-mono tabular-nums">Rp ${fmtRp(ledger.openingBalance)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Mutasi Debit / Kredit</span>
                        <span class="ipos5-summary-val font-mono tabular-nums">
                            <span class="text-[#14532d]">D ${fmtRp(ledger.totalDebit)}</span> / <span class="text-[#b91c1c]">K ${fmtRp(ledger.totalKredit)}</span>
                        </span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Saldo Akhir Berjalan</span>
                        <span class="ipos5-summary-val font-mono tabular-nums ${ledger.closingBalance < 0 ? 'text-red-700' : 'text-[#166534]'}">
                            Rp ${fmtRp(ledger.closingBalance)}
                        </span>
                    </div>
                </div>

                <div class="ipos5-table-box">
                    <table class="ipos5-table">
                        <thead>
                            <tr>
                                <th class="w-24 text-left">Tanggal</th>
                                <th class="w-36 text-left">No. Transaksi</th>
                                <th class="w-28 text-left">Modul / Sumber</th>
                                <th class="text-left">Keterangan Mutasi</th>
                                <th class="w-32 text-right">Debit</th>
                                <th class="w-32 text-right">Kredit</th>
                                <th class="w-36 text-right">Saldo Berjalan</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr class="ipos5-row-header">
                                <td class="font-mono">${esc(state.startDate || '-')}</td>
                                <td class="font-mono">SALDO-AWAL</td>
                                <td>OPENING</td>
                                <td class="font-bold">Saldo Awal Periode (${esc(ledger.account?.name)})</td>
                                <td class="text-right font-mono tabular-nums">0</td>
                                <td class="text-right font-mono tabular-nums">0</td>
                                <td class="text-right font-mono font-bold tabular-nums text-[#14532d]">${fmtRp(ledger.openingBalance)}</td>
                            </tr>
                            ${rows.map(r => `
                                <tr>
                                    <td class="font-mono">${esc(S.toIsoDay(r.date))}</td>
                                    <td class="font-mono font-bold text-[#14532d]">${esc(r.noTransaksi)}</td>
                                    <td>${esc(r.category)}</td>
                                    <td>${esc(r.description)}</td>
                                    <td class="text-right font-mono tabular-nums ${r.debit > 0 ? 'text-[#14532d] font-semibold' : 'text-slate-300'}">${r.debit > 0 ? fmtRp(r.debit) : '0'}</td>
                                    <td class="text-right font-mono tabular-nums ${r.kredit > 0 ? 'text-[#b91c1c] font-semibold' : 'text-slate-300'}">${r.kredit > 0 ? fmtRp(r.kredit) : '0'}</td>
                                    <td class="text-right font-mono font-bold tabular-nums ${r.balance < 0 ? 'text-red-700' : 'text-slate-900'}">${fmtRp(r.balance)}</td>
                                </tr>
                            `).join('') || `<tr><td colspan="7" class="text-center py-5 text-slate-500">Belum ada transaksi mutasi pada perkiraan &amp; rentang tanggal ini.</td></tr>`}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function setAccount(code) { state.accountCode = code; global.AkuntansiModule.render(); }
    function setStart(val) { state.startDate = val; global.AkuntansiModule.render(); }
    function setEnd(val) { state.endDate = val; global.AkuntansiModule.render(); }
    function setKeyword(val) {
        state.keyword = val;
        global.AkuntansiModule.render();
        const el = document.getElementById('bb-search-input');
        if (el) {
            el.focus();
            el.setSelectionRange(val.length, val.length);
        }
    }
    function reset() {
        state.startDate = '';
        state.endDate = '';
        state.keyword = '';
        global.AkuntansiModule.render();
    }

    global.AkuntansiBukuBesar = {
        render,
        setAccount,
        setStart,
        setEnd,
        setKeyword,
        reset
    };
})(window);
