/**
 * DaftarPerkiraan - Tabel hierarki Bagan Akun (COA) lengkap Toko + PPOB & BRILink
 */
(function (global) {
    'use strict';

    const state = {
        search: '',
        filterType: 'SEMUA',
        modalOpen: false,
        isEdit: false,
        deleteConfirmOpen: false,
        form: {
            code: '',
            name: '',
            type: 'AKTIVA',
            level: 3,
            isHeader: false,
            normalBalance: 'DEBIT',
            linkedWalletId: ''
        }
    };

    function render() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const coa = S.getCoaList();
        const q = state.search.trim().toLowerCase();
        const wallets = (global.appState && Array.isArray(global.appState.walletList)) ? global.appState.walletList : [];

        const filtered = coa.filter(a => {
            if (state.filterType !== 'SEMUA' && a.type !== state.filterType) return false;
            if (q && !(`${a.code} ${a.name} ${a.type} ${a.linkedWalletId || ''}`).toLowerCase().includes(q)) return false;
            return true;
        });

        const totalAktiva = coa.filter(a => !a.isHeader && a.type === 'AKTIVA').reduce((s, a) => {
            const b = S.getAccountCurrentBalance(a.code);
            return s + (a.normalBalance === 'KREDIT' ? -b : b);
        }, 0);
        const totalKewajiban = coa.filter(a => !a.isHeader && a.type === 'KEWAJIBAN').reduce((s, a) => s + S.getAccountCurrentBalance(a.code), 0);
        const totalModal = coa.filter(a => !a.isHeader && a.type === 'MODAL').reduce((s, a) => {
            const b = S.getAccountCurrentBalance(a.code);
            return s + (a.normalBalance === 'DEBIT' ? -b : b);
        }, 0);

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left">
                        <span class="ipos5-page-title"><i class="fas fa-sitemap mr-1.5"></i>Daftar Perkiraan (Chart of Accounts)</span>
                        <input type="text"
                            id="coa-search-input"
                            value="${esc(state.search)}"
                            oninput="AkuntansiDaftarPerkiraan.setSearch(this.value)"
                            placeholder="Cari kode / nama perkiraan..."
                            class="ipos5-input w-48">
                        <select onchange="AkuntansiDaftarPerkiraan.setFilterType(this.value)" class="ipos5-select">
                            <option value="SEMUA" ${state.filterType === 'SEMUA' ? 'selected' : ''}>Semua Kelompok</option>
                            <option value="AKTIVA" ${state.filterType === 'AKTIVA' ? 'selected' : ''}>1 - Aktiva</option>
                            <option value="KEWAJIBAN" ${state.filterType === 'KEWAJIBAN' ? 'selected' : ''}>2 - Kewajiban</option>
                            <option value="MODAL" ${state.filterType === 'MODAL' ? 'selected' : ''}>3 - Modal / Ekuitas</option>
                            <option value="PENDAPATAN" ${state.filterType === 'PENDAPATAN' ? 'selected' : ''}>4 - Pendapatan</option>
                            <option value="HPP" ${state.filterType === 'HPP' ? 'selected' : ''}>5 - HPP &amp; Modal PPOB</option>
                            <option value="BIAYA" ${state.filterType === 'BIAYA' ? 'selected' : ''}>6 - Biaya Operasional</option>
                        </select>
                    </div>
                    <div class="ipos5-toolbar-right">
                        <button type="button" onclick="AkuntansiDaftarPerkiraan.openCreate()" class="ipos5-btn-primary">
                            <i class="fas fa-plus mr-1"></i>Tambah Akun
                        </button>
                        <button type="button" onclick="AkuntansiModule.setTab('saldo_awal_perkiraan')" class="ipos5-btn">
                            <i class="fas fa-coins mr-1"></i>Atur Saldo Awal
                        </button>
                    </div>
                </div>

                <div class="ipos5-summary-strip">
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Total Aktiva</span>
                        <span class="ipos5-summary-val text-[#14532d]">Rp ${fmtRp(totalAktiva)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Total Kewajiban</span>
                        <span class="ipos5-summary-val text-[#b91c1c]">Rp ${fmtRp(totalKewajiban)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Total Modal Tercatat</span>
                        <span class="ipos5-summary-val text-[#1d4ed8]">Rp ${fmtRp(totalModal)}</span>
                    </div>
                    <div class="ipos5-summary-item">
                        <span class="ipos5-summary-lbl">Jumlah Akun</span>
                        <span class="ipos5-summary-val">${filtered.length} Perkiraan</span>
                    </div>
                </div>

                <div class="ipos5-table-box">
                    <table class="ipos5-table">
                        <thead>
                            <tr>
                                <th class="w-28 text-left">Kode Perkiraan</th>
                                <th class="text-left">Nama Perkiraan</th>
                                <th class="w-28 text-left">Kelompok</th>
                                <th class="w-24 text-center">Tipe</th>
                                <th class="w-24 text-center">Saldo Normal</th>
                                <th class="w-40 text-left">Sinkron Dompet</th>
                                <th class="w-36 text-right">Saldo Saat Ini</th>
                                <th class="w-24 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filtered.map(a => {
                                const bal = a.isHeader ? S.getHeaderRollupBalance(a.code) : S.getAccountCurrentBalance(a.code);
                                const indentPx = ((Number(a.level) || 1) - 1) * 16;
                                const walletObj = a.linkedWalletId ? wallets.find(w => w.id === a.linkedWalletId) : null;
                                return `
                                    <tr class="${a.isHeader ? 'ipos5-row-header' : ''}">
                                        <td class="font-mono font-bold text-[#14532d]">${esc(a.code)}</td>
                                        <td>
                                            <div style="padding-left:${indentPx}px" class="${a.isHeader ? 'font-bold text-[#14532d]' : ''}">
                                                ${a.isHeader ? '<i class="fas fa-folder-open text-[#166534] mr-1"></i>' : '<i class="fas fa-file-alt text-slate-400 mr-1"></i>'}
                                                ${esc(a.name)}
                                            </div>
                                        </td>
                                        <td>${esc(a.type)}</td>
                                        <td class="text-center">${a.isHeader ? 'Header' : 'Detail'}</td>
                                        <td class="text-center">${esc(a.normalBalance)}</td>
                                        <td>${walletObj ? `<span class="text-[#166534] font-semibold">${esc(walletObj.name)}</span>` : (a.linkedWalletId ? esc(a.linkedWalletId) : '-')}</td>
                                        <td class="text-right font-mono tabular-nums ${bal < 0 ? 'text-red-700' : (a.isHeader ? 'font-bold text-[#14532d]' : 'font-semibold')}">
                                            ${fmtRp(bal)}
                                        </td>
                                        <td class="text-center whitespace-nowrap">
                                            <button type="button" onclick="AkuntansiDaftarPerkiraan.openEdit('${esc(a.code)}')" class="ipos5-btn-xs mr-1" title="Edit Perkiraan">
                                                <i class="fas fa-edit"></i> Edit
                                            </button>
                                            ${!a.isHeader ? `
                                                <button type="button" onclick="AkuntansiDaftarPerkiraan.openLedger('${esc(a.code)}')" class="ipos5-btn-xs" title="Lihat Buku Besar">
                                                    <i class="fas fa-book"></i>
                                                </button>
                                            ` : ''}
                                        </td>
                                    </tr>
                                `;
                            }).join('') || `<tr><td colspan="8" class="text-center py-4 text-slate-500">Tidak ada perkiraan yang cocok dengan filter.</td></tr>`}
                        </tbody>
                    </table>
                </div>

                ${state.modalOpen ? renderModal(wallets) : ''}
                ${state.deleteConfirmOpen ? renderDeleteConfirmModal() : ''}
            </div>
        `;
    }

    function renderModal(wallets) {
        const esc = global.AccountingStore.esc;
        const f = state.form;
        return `
            <div class="ipos5-modal-backdrop" onclick="if(event.target===this)AkuntansiDaftarPerkiraan.closeModal()">
                <div class="ipos5-modal-card w-full max-w-md">
                    <div class="ipos5-modal-head">
                        <span><i class="fas fa-sitemap mr-1.5"></i>${state.isEdit ? 'Edit Perkiraan' : 'Tambah Perkiraan Baru'}</span>
                        <button type="button" onclick="AkuntansiDaftarPerkiraan.closeModal()" class="text-white hover:text-amber-300 font-bold px-1">&times;</button>
                    </div>
                    <form onsubmit="AkuntansiDaftarPerkiraan.submitForm(event)" class="p-3 space-y-2">
                        <div class="grid grid-cols-2 gap-2">
                            <div>
                                <label class="ipos5-lbl">Kode Perkiraan *</label>
                                <input type="text" id="coa-f-code" value="${esc(f.code)}" ${state.isEdit ? 'readonly' : ''} required placeholder="mis. 1-1310" class="ipos5-input w-full font-mono uppercase ${state.isEdit ? 'bg-slate-100' : ''}">
                            </div>
                            <div>
                                <label class="ipos5-lbl">Kelompok Akun</label>
                                <select id="coa-f-type" class="ipos5-select w-full">
                                    ${['AKTIVA', 'KEWAJIBAN', 'MODAL', 'PENDAPATAN', 'HPP', 'BIAYA'].map(t =>
                                        `<option value="${t}" ${f.type === t ? 'selected' : ''}>${t}</option>`
                                    ).join('')}
                                </select>
                            </div>
                        </div>
                        <div>
                            <label class="ipos5-lbl">Nama Perkiraan *</label>
                            <input type="text" id="coa-f-name" value="${esc(f.name)}" required placeholder="mis. Deposit Server Mitra Reload" class="ipos5-input w-full">
                        </div>
                        <div class="grid grid-cols-3 gap-2">
                            <div>
                                <label class="ipos5-lbl">Tipe</label>
                                <select id="coa-f-header" class="ipos5-select w-full">
                                    <option value="0" ${!f.isHeader ? 'selected' : ''}>Detail (Posting)</option>
                                    <option value="1" ${f.isHeader ? 'selected' : ''}>Header (Grup)</option>
                                </select>
                            </div>
                            <div>
                                <label class="ipos5-lbl">Saldo Normal</label>
                                <select id="coa-f-normal" class="ipos5-select w-full">
                                    <option value="DEBIT" ${f.normalBalance === 'DEBIT' ? 'selected' : ''}>DEBIT</option>
                                    <option value="KREDIT" ${f.normalBalance === 'KREDIT' ? 'selected' : ''}>KREDIT</option>
                                </select>
                            </div>
                            <div>
                                <label class="ipos5-lbl">Level</label>
                                <input type="number" id="coa-f-level" min="1" max="5" value="${Number(f.level) || 3}" class="ipos5-input w-full">
                            </div>
                        </div>
                        <div>
                            <label class="ipos5-lbl">Tautkan ke Dompet Aktif (Opsional - PPOB / Kasir)</label>
                            <select id="coa-f-wallet" class="ipos5-select w-full">
                                <option value="">-- Tidak Ditautkan ke Dompet --</option>
                                ${wallets.map(w => `<option value="${esc(w.id)}" ${f.linkedWalletId === w.id ? 'selected' : ''}>${esc(w.name)} (${esc(w.id)})</option>`).join('')}
                            </select>
                        </div>
                        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <div>
                                ${state.isEdit ? `
                                    <button type="button" onclick="AkuntansiDaftarPerkiraan.requestDelete()"
                                        class="bg-red-600 hover:bg-red-700 text-white border border-red-700 rounded-[2px] px-2.5 h-[22px] leading-[20px] text-[11px] font-bold cursor-pointer whitespace-nowrap">
                                        <i class="fas fa-trash-alt mr-1"></i>Hapus Perkiraan
                                    </button>
                                ` : ''}
                            </div>
                            <div class="flex items-center gap-1.5">
                                <button type="button" onclick="AkuntansiDaftarPerkiraan.closeModal()" class="ipos5-btn">Batal</button>
                                <button type="submit" class="ipos5-btn-primary">Simpan Perkiraan</button>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
        `;
    }

    function renderDeleteConfirmModal() {
        const esc = global.AccountingStore.esc;
        const f = state.form;
        return `
            <div class="ipos5-modal-backdrop" style="z-index: 60;" onclick="if(event.target===this)AkuntansiDaftarPerkiraan.cancelDelete()">
                <div class="ipos5-modal-card w-full max-w-sm">
                    <div class="ipos5-modal-head">
                        <span><i class="fas fa-exclamation-triangle text-[#FACC15] mr-1.5"></i>Konfirmasi Hapus Perkiraan</span>
                        <button type="button" onclick="AkuntansiDaftarPerkiraan.cancelDelete()" class="text-white hover:text-amber-300 font-bold px-1">&times;</button>
                    </div>
                    <div class="p-3 space-y-3 text-slate-800">
                        <p class="text-[11.5px] leading-relaxed">
                            Apakah Anda yakin ingin menghapus perkiraan <b class="text-[#14532d] font-mono">[${esc(f.code)} - ${esc(f.name)}]</b>?
                        </p>
                        <div class="flex justify-end gap-1.5 pt-2 border-t border-slate-200">
                            <button type="button" onclick="AkuntansiDaftarPerkiraan.cancelDelete()" class="ipos5-btn">Batal</button>
                            <button type="button" onclick="AkuntansiDaftarPerkiraan.confirmDelete()"
                                class="bg-red-600 hover:bg-red-700 text-white border border-red-700 rounded-[2px] px-3 h-[22px] leading-[20px] text-[11px] font-bold cursor-pointer whitespace-nowrap">
                                <i class="fas fa-trash-alt mr-1"></i>Ya, Hapus
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function setSearch(val) {
        state.search = val;
        global.AkuntansiModule.render();
        const el = document.getElementById('coa-search-input');
        if (el) {
            el.focus();
            el.setSelectionRange(val.length, val.length);
        }
    }

    function setFilterType(val) {
        state.filterType = val;
        global.AkuntansiModule.render();
    }

    function openCreate() {
        state.isEdit = false;
        state.deleteConfirmOpen = false;
        state.form = { code: '', name: '', type: 'AKTIVA', level: 3, isHeader: false, normalBalance: 'DEBIT', linkedWalletId: '' };
        state.modalOpen = true;
        global.AkuntansiModule.render();
    }

    function openEdit(code) {
        const acc = global.AccountingStore.getAccountByCode(code);
        if (!acc) return;
        state.isEdit = true;
        state.deleteConfirmOpen = false;
        state.form = {
            code: acc.code,
            name: acc.name,
            type: acc.type,
            level: acc.level || 3,
            isHeader: Boolean(acc.isHeader),
            normalBalance: acc.normalBalance || 'DEBIT',
            linkedWalletId: acc.linkedWalletId || ''
        };
        state.modalOpen = true;
        global.AkuntansiModule.render();
    }

    function closeModal() {
        state.modalOpen = false;
        state.deleteConfirmOpen = false;
        global.AkuntansiModule.render();
    }

    function requestDelete() {
        if (!state.isEdit || !state.form.code) return;
        state.deleteConfirmOpen = true;
        global.AkuntansiModule.render();
    }

    function cancelDelete() {
        state.deleteConfirmOpen = false;
        global.AkuntansiModule.render();
    }

    async function confirmDelete() {
        const code = state.form.code;
        if (!code) return;
        const res = await global.AccountingStore.deleteCoaAccount(code);
        state.deleteConfirmOpen = false;
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            global.AkuntansiModule.render();
            return;
        }
        state.modalOpen = false;
        if (typeof global.showToast === 'function') global.showToast(`Perkiraan ${code} berhasil dihapus.`, 'success');
        global.AkuntansiModule.render();
    }

    async function submitForm(e) {
        e.preventDefault();
        const payload = {
            isEdit: state.isEdit,
            code: document.getElementById('coa-f-code')?.value || '',
            name: document.getElementById('coa-f-name')?.value || '',
            type: document.getElementById('coa-f-type')?.value || 'AKTIVA',
            isHeader: document.getElementById('coa-f-header')?.value === '1',
            normalBalance: document.getElementById('coa-f-normal')?.value || 'DEBIT',
            level: Number(document.getElementById('coa-f-level')?.value) || 3,
            linkedWalletId: document.getElementById('coa-f-wallet')?.value || ''
        };
        const res = await global.AccountingStore.saveCoaAccount(payload);
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            return;
        }
        state.modalOpen = false;
        if (typeof global.showToast === 'function') global.showToast('Daftar Perkiraan berhasil disimpan.', 'success');
        global.AkuntansiModule.render();
    }

    function openLedger(code) {
        if (global.AkuntansiBukuBesar && typeof global.AkuntansiBukuBesar.setAccount === 'function') {
            global.AkuntansiBukuBesar.setAccount(code);
        }
        global.AkuntansiModule.setTab('buku_besar');
    }

    global.AkuntansiDaftarPerkiraan = {
        render,
        setSearch,
        setFilterType,
        openCreate,
        openEdit,
        closeModal,
        requestDelete,
        cancelDelete,
        confirmDelete,
        submitForm,
        openLedger
    };
})(window);
