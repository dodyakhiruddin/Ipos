/**
 * DepositSaldo - Dashboard & mutasi Deposit Pelanggan, Deposit Supplier,
 * serta Deposit Saldo (Server Pulsa/PPOB & Rekening Agen BRILink) lengkap dengan tombol Top-Up Saldo.
 */
(function (global) {
    'use strict';

    const state = {
        topUpOpen: false,
        topUpTarget: '',
        topUpSource: '',
        topUpAmount: '',
        topUpNote: ''
    };

    function render(mode = 'deposit_saldo') {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const app = global.appState || {};
        const summary = S.getDepositSummary();
        const coa = S.getCoaList().filter(a => !a.isHeader);
        const walletAccounts = typeof S.getCashBankAccounts === 'function'
            ? S.getCashBankAccounts()
            : coa.filter(a => S.isCashBankCoaAccount?.(a));

        if (!state.topUpSource || (!walletAccounts.some(w => w.code === state.topUpSource) && state.topUpSource !== '3-1000')) {
            state.topUpSource = walletAccounts[0]?.code || '3-1000';
        }
        if (!state.topUpTarget || !walletAccounts.some(w => w.code === state.topUpTarget)) {
            state.topUpTarget = (walletAccounts.find(w => w.code !== state.topUpSource) || walletAccounts[0])?.code || '';
        }

        const customers = (app.customers || []).filter(c => c && c.name);
        const suppliers = (app.suppliers || []).filter(s => s && s.name);

        const isPel = mode === 'deposit_pelanggan';
        const isSup = mode === 'deposit_supplier';
        const isSaldo = !isPel && !isSup;

        const ledgerRows = isPel
            ? (app.customerDeposits || [])
            : isSup
                ? (app.supplierDeposits || [])
                : S.getAllJournals({ category: 'DEPOSIT' });

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left">
                        <span class="ipos5-page-title"><i class="fas fa-wallet mr-1.5"></i>Manajemen Deposit &amp; Saldo Operasional</span>
                    </div>
                    <div class="ipos5-toolbar-right">
                        <button type="button" onclick="AkuntansiModule.setTab('deposit_pelanggan')" class="${isPel ? 'ipos5-btn-primary' : 'ipos5-btn'}">Deposit Pelanggan</button>
                        <button type="button" onclick="AkuntansiModule.setTab('deposit_supplier')" class="${isSup ? 'ipos5-btn-primary' : 'ipos5-btn'}">Deposit Supplier</button>
                        <button type="button" onclick="AkuntansiModule.setTab('deposit_saldo')" class="${isSaldo ? 'ipos5-btn-primary' : 'ipos5-btn'}">Top-Up Saldo Kas &amp; Bank</button>
                    </div>
                </div>

                <!-- Dashboard Ringkasan Akun Kas/Bank & Deposit -->
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    ${walletAccounts.slice(0, 2).map(w => `
                        <div class="ipos5-card p-2.5">
                            <div class="text-[10px] text-slate-500 truncate">${esc(w.name)} (${esc(w.code)})</div>
                            <div class="text-[14px] font-bold font-mono tabular-nums text-[#14532d] mt-0.5">Rp ${fmtRp(S.getAccountCurrentBalance(w.code))}</div>
                            <div class="text-[10px] text-slate-500 mt-0.5">Terhubung langsung ke Daftar Perkiraan</div>
                        </div>
                    `).join('')}
                    <div class="ipos5-card p-2.5">
                        <div class="text-[10px] text-slate-500">Deposit Pelanggan (2-1200)</div>
                        <div class="text-[14px] font-bold font-mono tabular-nums text-[#0f766e] mt-0.5">Rp ${fmtRp(summary.pelTotal)}</div>
                        <div class="text-[10px] text-slate-500 mt-0.5">${(app.customerDeposits || []).length} mutasi tercatat</div>
                    </div>
                    <div class="ipos5-card p-2.5">
                        <div class="text-[10px] text-slate-500">Deposit Supplier / Agen (1-1600)</div>
                        <div class="text-[14px] font-bold font-mono tabular-nums text-[#b45309] mt-0.5">Rp ${fmtRp(summary.supTotal)}</div>
                        <div class="text-[10px] text-slate-500 mt-0.5">${(app.supplierDeposits || []).length} mutasi tercatat</div>
                    </div>
                </div>

                ${isSaldo ? renderDepositSaldoPanel(S, walletAccounts) : renderPartyDepositPanel(S, isPel ? 'PELANGGAN' : 'SUPPLIER', isPel ? customers : suppliers, walletAccounts)}

                <!-- Tabel Riwayat Mutasi Deposit -->
                <div class="ipos5-table-box">
                    <div class="px-2.5 py-1.5 bg-[#e5e7eb] border-b border-[#d1d5db] font-bold text-[#14532d]">
                        ${isPel ? 'Riwayat Mutasi Deposit Pelanggan' : (isSup ? 'Riwayat Mutasi Deposit Supplier' : 'Riwayat Jurnal Deposit & Top-Up Saldo')}
                    </div>
                    ${isSaldo ? `
                        <table class="ipos5-table">
                            <thead>
                                <tr>
                                    <th class="w-32 text-left">No. Transaksi</th>
                                    <th class="w-24 text-left">Tanggal</th>
                                    <th class="text-left">Keterangan</th>
                                    <th class="text-left">Akun Debit / Kredit</th>
                                    <th class="w-28 text-right">Nominal</th>
                                    <th class="w-20 text-left">User</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${ledgerRows.map(j => {
                                    const tot = (j.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0);
                                    const det = (j.lines || []).map(l => `${l.debit > 0 ? 'D' : 'K'}: ${l.accountCode} ${l.accountName}`).join(' | ');
                                    return `
                                        <tr>
                                            <td class="font-mono font-bold text-[#14532d]">${esc(j.noTransaksi || j.id)}</td>
                                            <td class="font-mono">${esc(S.toIsoDay(j.date))}</td>
                                            <td>${esc(j.description)}</td>
                                            <td class="text-slate-600">${esc(det)}</td>
                                            <td class="text-right font-mono font-bold tabular-nums">${fmtRp(tot)}</td>
                                            <td>${esc(j.user || '-')}</td>
                                        </tr>
                                    `;
                                }).join('') || `<tr><td colspan="6" class="text-center py-4 text-slate-500">Belum ada mutasi Top-Up / Deposit Saldo.</td></tr>`}
                            </tbody>
                        </table>
                    ` : `
                        <table class="ipos5-table">
                            <thead>
                                <tr>
                                    <th class="w-32 text-left">No. Bukti</th>
                                    <th class="w-24 text-left">Tanggal</th>
                                    <th class="text-left">${isPel ? 'Pelanggan' : 'Supplier'}</th>
                                    <th class="w-24 text-center">Jenis</th>
                                    <th class="w-40 text-left">Dompet Kas/Bank</th>
                                    <th class="text-left">Keterangan</th>
                                    <th class="w-28 text-right">Nominal</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${ledgerRows.map(r => `
                                    <tr>
                                        <td class="font-mono font-bold text-[#14532d]">${esc(r.id)}</td>
                                        <td class="font-mono">${esc(S.toIsoDay(r.date))}</td>
                                        <td class="font-semibold">${esc(r.party)}</td>
                                        <td class="text-center font-bold ${r.type === 'MASUK' ? 'text-[#166534]' : 'text-red-700'}">${esc(r.type)}</td>
                                        <td>${esc(r.walletName || r.walletAccountCode)}</td>
                                        <td>${esc(r.note)}</td>
                                        <td class="text-right font-mono font-bold tabular-nums">${fmtRp(r.amount)}</td>
                                    </tr>
                                `).join('') || `<tr><td colspan="7" class="text-center py-4 text-slate-500">Belum ada mutasi deposit ${isPel ? 'pelanggan' : 'supplier'}.</td></tr>`}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>
        `;
    }

    function renderDepositSaldoPanel(S, walletAccounts) {
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        return `
            <div class="ipos5-card p-2.5 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <div>
                        <div class="font-bold text-[#14532d]">Top-Up Saldo Akun Kas &amp; Bank (Daftar Perkiraan)</div>
                        <div class="text-slate-600">Pemindahan dana atau top-up di sini langsung memperbarui saldo perkiraan terkait, halaman PPOB &amp; Transfer, serta mencatat jurnal otomatis.</div>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        ${walletAccounts.slice(1, 4).map(w => `
                            <button type="button" onclick="AkuntansiDepositSaldo.quickPreset('${esc(w.code)}', '${esc(walletAccounts[0]?.code || '3-1000')}')" class="ipos5-btn">
                                <i class="fas fa-bolt mr-1"></i>Top-Up ${esc(w.name)}
                            </button>
                        `).join('')}
                    </div>
                </div>

                <form onsubmit="AkuntansiDepositSaldo.submitTopUp(event)" class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div class="sm:col-span-2">
                        <label class="ipos5-lbl">Tanggal</label>
                        <input type="date" id="dep-topup-date" value="${esc(S.todayIso())}" required class="ipos5-input w-full font-mono">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="ipos5-lbl">Sumber Dana (Berkurang)</label>
                        <select id="dep-topup-src" class="ipos5-select w-full">
                            ${walletAccounts.map(w => `<option value="${esc(w.code)}" ${state.topUpSource === w.code ? 'selected' : ''}>${esc(w.code)} - ${esc(w.name)} (${fmtRp(S.getAccountCurrentBalance(w.code))})</option>`).join('')}
                            <option value="3-1000">3-1000 - Modal Pemilik Usaha (Setoran Baru)</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="ipos5-lbl">Dompet Tujuan (Bertambah)</label>
                        <select id="dep-topup-dst" class="ipos5-select w-full font-semibold">
                            ${walletAccounts.map(w => `<option value="${esc(w.code)}" ${state.topUpTarget === w.code ? 'selected' : ''}>${esc(w.code)} - ${esc(w.name)} (${fmtRp(S.getAccountCurrentBalance(w.code))})</option>`).join('')}
                        </select>
                    </div>
                    <div class="sm:col-span-2">
                        <label class="ipos5-lbl">Nominal Top-Up (Rp)</label>
                        <input type="text" inputmode="numeric" data-money data-min="1" autocomplete="off" id="dep-topup-amt" required value="${state.topUpAmount ? fmtRp(state.topUpAmount) : ''}" placeholder="0" onfocus="this.select?.()" class="ipos5-input w-full text-right font-mono font-bold tabular-nums">
                    </div>
                    <div class="sm:col-span-2 flex gap-1">
                        <button type="submit" class="ipos5-btn-primary w-full"><i class="fas fa-plus-circle mr-1"></i>Top-Up Saldo</button>
                    </div>
                    <div class="sm:col-span-12">
                        <label class="ipos5-lbl">Catatan / No. Referensi Top-Up</label>
                        <input type="text" id="dep-topup-note" value="${esc(state.topUpNote)}" placeholder="Contoh: Tiket deposit server pulsa / setor tunai ke BRI Agen..." class="ipos5-input w-full">
                    </div>
                </form>
            </div>
        `;
    }

    function renderPartyDepositPanel(S, kind, parties, walletAccounts) {
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const isPel = kind === 'PELANGGAN';
        return `
            <form onsubmit="AkuntansiDepositSaldo.submitParty(event, '${kind}')" class="ipos5-card p-2.5 space-y-2">
                <div class="font-bold text-[#14532d] border-b border-slate-200 pb-1">
                    ${isPel ? 'Input Deposit / Uang Muka Pelanggan' : 'Input Deposit / Uang Muka ke Supplier'}
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div class="sm:col-span-2">
                        <label class="ipos5-lbl">Tanggal</label>
                        <input type="date" id="depp-date" value="${esc(S.todayIso())}" required class="ipos5-input w-full font-mono">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="ipos5-lbl">Nama ${isPel ? 'Pelanggan' : 'Supplier'}</label>
                        <select id="depp-party" required class="ipos5-select w-full">
                            <option value="">-- Pilih ${isPel ? 'Pelanggan' : 'Supplier'} --</option>
                            ${parties.map(p => `<option value="${esc(p.name)}">${esc(p.code ? p.code + ' - ' : '')}${esc(p.name)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="sm:col-span-2">
                        <label class="ipos5-lbl">Jenis Mutasi</label>
                        <select id="depp-action" class="ipos5-select w-full">
                            <option value="ADD">${isPel ? 'Terima Deposit (+)' : 'Setor Deposit (+)'}</option>
                            <option value="REFUND">${isPel ? 'Kembalikan Deposit (-)' : 'Tarik / Refund (-)'}</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="ipos5-lbl">Akun Kas / Dompet</label>
                        <select id="depp-wallet" class="ipos5-select w-full">
                            ${walletAccounts.map(w => `<option value="${esc(w.code)}">${esc(w.code)} - ${esc(w.name)} (${fmtRp(S.getAccountCurrentBalance(w.code))})</option>`).join('')}
                        </select>
                    </div>
                    <div class="sm:col-span-2">
                        <label class="ipos5-lbl">Nominal (Rp)</label>
                        <input type="text" inputmode="numeric" data-money data-min="1" autocomplete="off" id="depp-amount" required placeholder="0" onfocus="this.select?.()" class="ipos5-input w-full text-right font-mono font-bold tabular-nums">
                    </div>
                </div>
                <div class="flex flex-wrap items-end gap-2">
                    <div class="flex-1 min-w-[220px]">
                        <label class="ipos5-lbl">Keterangan</label>
                        <input type="text" id="depp-note" placeholder="Catatan transaksi deposit..." class="ipos5-input w-full">
                    </div>
                    <button type="submit" class="ipos5-btn-primary px-3"><i class="fas fa-save mr-1"></i>Simpan Deposit</button>
                </div>
            </form>
        `;
    }

    function quickPreset(targetCode, sourceCode) {
        state.topUpTarget = targetCode;
        state.topUpSource = sourceCode;
        global.AkuntansiModule.render();
        document.getElementById('dep-topup-amt')?.focus();
    }

    async function submitTopUp(e) {
        e.preventDefault();
        const S = global.AccountingStore;
        const cashList = S.getCashBankAccounts ? S.getCashBankAccounts() : [];
        const date = document.getElementById('dep-topup-date')?.value || S.todayIso();
        const sourceAccountCode = document.getElementById('dep-topup-src')?.value || cashList[0]?.code || '';
        const walletAccountCode = document.getElementById('dep-topup-dst')?.value || cashList[1]?.code || cashList[0]?.code || '';
        const rawTopUp = document.getElementById('dep-topup-amt')?.value || '';
        const amount = Math.round(Number(String(rawTopUp).replace(/\./g, '').replace(',', '.')) || 0);
        const note = document.getElementById('dep-topup-note')?.value || '';

        const res = await S.saveDepositMutasi({
            kind: 'SALDO_PPOB_BRILINK',
            date,
            sourceAccountCode,
            walletAccountCode,
            amount,
            note
        });
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            return;
        }
        state.topUpAmount = '';
        state.topUpNote = '';
        if (typeof global.showToast === 'function') global.showToast(`Top-Up Saldo (${res.noTransaksi}) berhasil & tersinkron ke PPOB!`, 'success');
        global.AkuntansiModule.render();
    }

    async function submitParty(e, kind) {
        e.preventDefault();
        const S = global.AccountingStore;
        const res = await S.saveDepositMutasi({
            kind,
            date: document.getElementById('depp-date')?.value || S.todayIso(),
            partyName: document.getElementById('depp-party')?.value || '',
            action: document.getElementById('depp-action')?.value || 'ADD',
            walletAccountCode: document.getElementById('depp-wallet')?.value || '1-1100',
            amount: Math.round(Number(String(document.getElementById('depp-amount')?.value || '').replace(/\./g, '').replace(',', '.')) || 0),
            note: document.getElementById('depp-note')?.value || ''
        });
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            return;
        }
        if (typeof global.showToast === 'function') global.showToast(`Mutasi Deposit (${res.noTransaksi}) berhasil disimpan.`, 'success');
        global.AkuntansiModule.render();
    }

    global.AkuntansiDepositSaldo = {
        render,
        quickPreset,
        submitTopUp,
        submitParty
    };
})(window);
