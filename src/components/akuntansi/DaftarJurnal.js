/**
 * DaftarJurnal - Tabel Master-Detail dengan grouping per No Transaksi
 * ("Baris: N" + tombol collapse +/-), filter Periode & Kata Kunci,
 * sub-tab kategori iPos 5.0, dan editor Input Manual (validasi Debit = Kredit).
 */
(function (global) {
    'use strict';

    const SUB_TABS = [
        { id: 'PEMBELIAN', label: 'Pembelian' },
        { id: 'PENJUALAN', label: 'Penjualan' },
        { id: 'PPOB_BRILINK', label: 'PPOB & BRILink' },
        { id: 'PERAKITAN', label: 'Perakitan' },
        { id: 'PERSEDIAAN', label: 'Persediaan' },
        { id: 'KAS', label: 'Kas' },
        { id: 'DEPOSIT', label: 'Deposit' },
        { id: 'PENYESUAIAN', label: 'Penyesuaian' },
        { id: 'SALDO_AWAL', label: 'Saldo Awal' },
        { id: 'MANUAL', label: 'Input Manual' },
        { id: 'SEMUA', label: 'Semua Jurnal' }
    ];

    const state = {
        activeCat: 'SEMUA',
        startDate: '',
        endDate: '',
        keyword: '',
        expandedIds: {},
        selectedManualId: '',
        modalOpen: false,
        editId: '',
        activeLineIdx: 0,
        form: {
            noTransaksi: '',
            date: '',
            description: '',
            lines: [
                { accountCode: '1-1100', debit: 0, kredit: 0, memo: '' },
                { accountCode: '3-1000', debit: 0, kredit: 0, memo: '' }
            ]
        }
    };

    function isExpanded(id) {
        if (Object.prototype.hasOwnProperty.call(state.expandedIds, id)) {
            return Boolean(state.expandedIds[id]);
        }
        return true; // Default terbuka agar master-detail langsung terlihat jelas
    }

    function render() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const list = S.getAllJournals({
            category: state.activeCat,
            startDate: state.startDate,
            endDate: state.endDate,
            keyword: state.keyword
        });

        const isManualTab = state.activeCat === 'MANUAL';
        const grandDebit = list.reduce((s, j) => s + (j.lines || []).reduce((a, l) => a + (Number(l.debit) || 0), 0), 0);
        const grandKredit = list.reduce((s, j) => s + (j.lines || []).reduce((a, l) => a + (Number(l.kredit) || 0), 0), 0);
        const selectedJournal = isManualTab ? list.find(j => j.id === state.selectedManualId) : null;

        return `
            <div class="ipos5-page-wrap">
                <!-- Sub-Tab Kategori -->
                <div class="ipos5-subtabs">
                    ${SUB_TABS.map(t => `
                        <button type="button"
                            onclick="AkuntansiDaftarJurnal.setCategory('${t.id}')"
                            class="ipos5-subtab ${state.activeCat === t.id ? 'active' : ''}">
                            ${esc(t.label)}
                        </button>
                    `).join('')}
                </div>

                <!-- Toolbar Filter & Aksi Input Manual -->
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left flex-wrap">
                        <span class="font-bold text-[#14532d]">Periode:</span>
                        <input type="date" value="${esc(state.startDate)}" onchange="AkuntansiDaftarJurnal.setStartDate(this.value)" class="ipos5-input font-mono w-32">
                        <span>s/d</span>
                        <input type="date" value="${esc(state.endDate)}" onchange="AkuntansiDaftarJurnal.setEndDate(this.value)" class="ipos5-input font-mono w-32">
                        <input type="text"
                            id="jrn-search-input"
                            value="${esc(state.keyword)}"
                            oninput="AkuntansiDaftarJurnal.setKeyword(this.value)"
                            placeholder="Cari No. Transaksi / Akun / Ket..."
                            class="ipos5-input w-52">
                        <button type="button" onclick="AkuntansiDaftarJurnal.resetFilters()" class="ipos5-btn" title="Reset Filter">Reset</button>
                        <button type="button" onclick="AkuntansiDaftarJurnal.toggleAll(true)" class="ipos5-btn" title="Buka Semua Detail">+ Buka Semua</button>
                        <button type="button" onclick="AkuntansiDaftarJurnal.toggleAll(false)" class="ipos5-btn" title="Tutup Semua Detail">- Tutup Semua</button>
                    </div>
                    <div class="ipos5-toolbar-right">
                        <button type="button"
                            onclick="AkuntansiDaftarJurnal.openCreate()"
                            ${isManualTab ? '' : 'disabled title="Hanya aktif pada tab Input Manual"'}
                            class="${isManualTab ? 'ipos5-btn-primary' : 'ipos5-btn opacity-45 cursor-not-allowed'}">
                            <i class="fas fa-plus mr-1"></i>Tambah
                        </button>
                        <button type="button"
                            onclick="AkuntansiDaftarJurnal.openEditSelected()"
                            ${isManualTab && selectedJournal ? '' : 'disabled title="Pilih baris jurnal pada tab Input Manual untuk Edit"'}
                            class="${isManualTab && selectedJournal ? 'ipos5-btn' : 'ipos5-btn opacity-45 cursor-not-allowed'}">
                            <i class="fas fa-edit mr-1"></i>Edit
                        </button>
                        <button type="button"
                            onclick="AkuntansiDaftarJurnal.deleteSelected()"
                            ${isManualTab && selectedJournal ? '' : 'disabled title="Pilih baris jurnal pada tab Input Manual untuk Hapus"'}
                            class="${isManualTab && selectedJournal ? 'ipos5-btn text-red-700' : 'ipos5-btn opacity-45 cursor-not-allowed'}">
                            <i class="fas fa-trash mr-1"></i>Hapus
                        </button>
                    </div>
                </div>

                ${!isManualTab ? `
                    <div class="text-[10.5px] text-slate-600 bg-white border border-[#d1d5db] rounded-[2px] px-2.5 py-1">
                        Jurnal pada tab ini terbentuk otomatis dari transaksi modul terkait. Untuk menambah, mengubah, atau menghapus jurnal umum manual, pilih sub-tab <b>Input Manual</b>.
                    </div>
                ` : `
                    <div class="text-[10.5px] text-[#14532d] bg-[#ecfdf5] border border-[#bbf7d0] rounded-[2px] px-2.5 py-1">
                        Mode <b>Input Manual</b> aktif. Klik baris induk transaksi untuk memilih lalu gunakan tombol <b>Edit</b> / <b>Hapus</b>, atau klik <b>Tambah</b> untuk membuat jurnal baru (wajib seimbang Debit = Kredit).
                    </div>
                `}

                <!-- Tabel Master-Detail Daftar Jurnal -->
                <div class="ipos5-table-box">
                    <table class="ipos5-table">
                        <thead>
                            <tr>
                                <th class="w-10 text-center">+/-</th>
                                <th class="w-36 text-left">No. Transaksi</th>
                                <th class="w-24 text-left">Tanggal</th>
                                <th class="w-28 text-left">Kategori</th>
                                <th class="text-left">Kode / Nama Perkiraan &amp; Keterangan</th>
                                <th class="w-24 text-left">User</th>
                                <th class="w-32 text-right">Debit</th>
                                <th class="w-32 text-right">Kredit</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${list.slice(0, 200).map(j => {
                                const lines = j.lines || [];
                                const expanded = isExpanded(j.id);
                                const totD = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
                                const totK = lines.reduce((s, l) => s + (Number(l.kredit) || 0), 0);
                                const isUnbalanced = Math.abs(totD - totK) > 0;
                                const isSelected = isManualTab && state.selectedManualId === j.id;
                                const masterRow = `
                                    <tr onclick="${isManualTab ? `AkuntansiDaftarJurnal.selectManual('${esc(j.id)}')` : ''}"
                                        class="ipos5-journal-master ${isSelected ? 'ipos5-journal-selected' : ''} ${isUnbalanced ? 'bg-red-50' : ''} ${isManualTab ? 'cursor-pointer' : ''}">
                                        <td class="text-center">
                                            <button type="button"
                                                onclick="event.stopPropagation();AkuntansiDaftarJurnal.toggleRow('${esc(j.id)}')"
                                                class="ipos5-collapse-btn">
                                                ${expanded ? '−' : '+'}
                                            </button>
                                        </td>
                                        <td class="font-mono font-bold text-[#14532d]">${esc(j.noTransaksi || j.id)}</td>
                                        <td class="font-mono">${esc(S.toIsoDay(j.date))}</td>
                                        <td class="font-semibold">${esc(j.category)}</td>
                                        <td>
                                            <span class="font-bold text-slate-900">${esc(j.description)}</span>
                                            <span class="ml-2 text-[10px] font-bold text-[#166534]">Baris: ${lines.length}</span>
                                            ${isUnbalanced ? `<span class="ml-2 text-[10px] font-bold text-red-700" title="Selisih Debit vs Kredit: Rp ${fmtRp(Math.abs(totD - totK))}">&#9888; TIDAK SEIMBANG (Selisih ${fmtRp(Math.abs(totD - totK))})</span>` : ''}
                                        </td>
                                        <td>${esc(j.user || '-')}</td>
                                        <td class="text-right font-mono font-bold tabular-nums ${isUnbalanced ? 'text-red-700' : ''}">${fmtRp(totD)}</td>
                                        <td class="text-right font-mono font-bold tabular-nums ${isUnbalanced ? 'text-red-700' : ''}">${fmtRp(totK)}</td>
                                    </tr>
                                `;
                                const detailRows = expanded ? lines.map((l, idx) => `
                                    <tr class="ipos5-journal-detail">
                                        <td class="text-center text-slate-400">${idx + 1}</td>
                                        <td class="font-mono pl-4 text-slate-700">${esc(l.accountCode)}</td>
                                        <td></td>
                                        <td class="text-slate-500">${l.debit > 0 ? 'Debit' : 'Kredit'}</td>
                                        <td class="${l.kredit > 0 ? 'pl-6' : ''}">
                                            <span class="font-semibold text-slate-800">${esc(l.accountName || S.getAccountName(l.accountCode))}</span>
                                            ${l.memo ? `<span class="text-slate-500"> · ${esc(l.memo)}</span>` : ''}
                                        </td>
                                        <td></td>
                                        <td class="text-right font-mono tabular-nums ${l.debit > 0 ? 'text-[#14532d]' : 'text-slate-300'}">${l.debit > 0 ? fmtRp(l.debit) : '0'}</td>
                                        <td class="text-right font-mono tabular-nums ${l.kredit > 0 ? 'text-[#b91c1c]' : 'text-slate-300'}">${l.kredit > 0 ? fmtRp(l.kredit) : '0'}</td>
                                    </tr>
                                `).join('') : '';
                                return masterRow + detailRows;
                            }).join('') || `
                                <tr><td colspan="8" class="text-center py-6 text-slate-500">Belum ada jurnal pada kategori &amp; periode ini.</td></tr>
                            `}
                        </tbody>
                        <tfoot>
                            <tr class="bg-[#e5e7eb] font-bold text-[#14532d]">
                                <td colspan="6" class="text-right">TOTAL (${list.length} Transaksi):</td>
                                <td class="text-right font-mono tabular-nums">Rp ${fmtRp(grandDebit)}</td>
                                <td class="text-right font-mono tabular-nums">Rp ${fmtRp(grandKredit)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                ${state.modalOpen ? renderManualModal() : ''}
            </div>
        `;
    }

    function renderManualModal() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const coa = S.getCoaList().filter(a => !a.isHeader);
        const f = state.form;
        const totD = f.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
        const totK = f.lines.reduce((s, l) => s + (Number(l.kredit) || 0), 0);
        const diff = totD - totK;
        const balanced = diff === 0 && totD > 0;

        return `
            <div class="ipos5-modal-backdrop" onclick="if(event.target===this)AkuntansiDaftarJurnal.closeModal()">
                <div class="ipos5-modal-card w-full max-w-3xl">
                    <div class="ipos5-modal-head">
                        <span><i class="fas fa-pen-square mr-1.5"></i>${state.editId ? 'Edit Jurnal Manual' : 'Input Jurnal Manual (Double-Entry)'}</span>
                        <button type="button" onclick="AkuntansiDaftarJurnal.closeModal()" class="text-white hover:text-amber-300 font-bold px-1">&times;</button>
                    </div>
                    <form onsubmit="AkuntansiDaftarJurnal.submitManual(event)" class="p-3 space-y-2">
                        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <div class="sm:col-span-3">
                                <label class="ipos5-lbl">No. Transaksi</label>
                                <input type="text" value="${esc(f.noTransaksi)}" oninput="AkuntansiDaftarJurnal.updateFormField('noTransaksi', this.value)" placeholder="Otomatis jika kosong" class="ipos5-input w-full font-mono">
                            </div>
                            <div class="sm:col-span-3">
                                <label class="ipos5-lbl">Tanggal *</label>
                                <input type="date" value="${esc(f.date)}" required onchange="AkuntansiDaftarJurnal.updateFormField('date', this.value)" class="ipos5-input w-full font-mono">
                            </div>
                            <div class="sm:col-span-6">
                                <label class="ipos5-lbl">Keterangan Jurnal *</label>
                                <input type="text" value="${esc(f.description)}" required oninput="AkuntansiDaftarJurnal.updateFormField('description', this.value)" placeholder="Contoh: Jurnal penyesuaian penyusutan alat..." class="ipos5-input w-full">
                            </div>
                        </div>

                        <div class="ipos5-table-box max-h-64">
                            <table class="ipos5-table">
                                <thead>
                                    <tr>
                                        <th class="w-8 text-center">#</th>
                                        <th class="w-60 text-left">Kode &amp; Nama Perkiraan</th>
                                        <th class="text-left">Memo Baris</th>
                                        <th class="w-28 text-right">Debit (Rp)</th>
                                        <th class="w-28 text-right">Kredit (Rp)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${f.lines.map((l, idx) => `
                                        <tr onclick="AkuntansiDaftarJurnal.selectLine(${idx})" class="${state.activeLineIdx === idx ? 'bg-[#E8F5E9]' : ''}">
                                            <td class="text-center">${idx + 1}</td>
                                            <td>
                                                <select onfocus="AkuntansiDaftarJurnal.selectLine(${idx})" onchange="AkuntansiDaftarJurnal.updateLine(${idx}, 'accountCode', this.value)" class="ipos5-select w-full">
                                                    ${coa.map(a => `<option value="${esc(a.code)}" ${l.accountCode === a.code ? 'selected' : ''}>${esc(a.code)} - ${esc(a.name)}</option>`).join('')}
                                                </select>
                                            </td>
                                            <td>
                                                <input type="text" onfocus="AkuntansiDaftarJurnal.selectLine(${idx})" value="${esc(l.memo)}" oninput="AkuntansiDaftarJurnal.updateLine(${idx}, 'memo', this.value)" placeholder="Catatan baris..." class="ipos5-input w-full">
                                            </td>
                                            <td>
                                                <input type="text" inputmode="numeric" data-money autocomplete="off" value="${fmtRp(Number(l.debit) || 0)}" onfocus="AkuntansiDaftarJurnal.selectLine(${idx}); this.select?.()" oninput="AkuntansiDaftarJurnal.updateLine(${idx}, 'debit', this.value)" class="ipos5-input w-full text-right font-mono tabular-nums">
                                            </td>
                                            <td>
                                                <input type="text" inputmode="numeric" data-money autocomplete="off" value="${fmtRp(Number(l.kredit) || 0)}" onfocus="AkuntansiDaftarJurnal.selectLine(${idx}); this.select?.()" oninput="AkuntansiDaftarJurnal.updateLine(${idx}, 'kredit', this.value)" class="ipos5-input w-full text-right font-mono tabular-nums">
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div class="flex items-center gap-1.5">
                                <button type="button" onclick="AkuntansiDaftarJurnal.addLine()" class="ipos5-btn">
                                    <i class="fas fa-plus mr-1"></i>Tambah Baris
                                </button>
                                <button type="button" onclick="AkuntansiDaftarJurnal.removeLine()" ${f.lines.length <= 2 ? 'disabled' : ''} class="ipos5-btn text-red-700" title="Hapus baris terpilih">
                                    <i class="fas fa-trash-alt mr-1"></i>Hapus Baris
                                </button>
                            </div>
                            <div id="jrn-manual-balance-bar" class="flex items-center gap-3 font-mono font-bold">
                                <span>Debit: <b class="text-[#14532d]">${fmtRp(totD)}</b></span>
                                <span>Kredit: <b class="text-[#b91c1c]">${fmtRp(totK)}</b></span>
                                <span class="${balanced ? 'text-[#166534]' : 'text-red-700'}">
                                    ${balanced ? 'SEIMBANG' : `SELISIH: ${fmtRp(Math.abs(diff))}`}
                                </span>
                            </div>
                        </div>

                        <div class="flex justify-end gap-1.5 pt-2 border-t border-slate-200">
                            <button type="button" onclick="AkuntansiDaftarJurnal.closeModal()" class="ipos5-btn">Batal</button>
                            <button type="submit" id="jrn-manual-submit-btn" class="ipos5-btn-primary">Simpan Jurnal</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
    }

    function setCategory(cat) {
        state.activeCat = cat;
        state.selectedManualId = '';
        global.AkuntansiModule.render();
    }

    function setStartDate(val) {
        state.startDate = val;
        global.AkuntansiModule.render();
    }

    function setEndDate(val) {
        state.endDate = val;
        global.AkuntansiModule.render();
    }

    function setKeyword(val) {
        state.keyword = val;
        global.AkuntansiModule.render();
        const el = document.getElementById('jrn-search-input');
        if (el) {
            el.focus();
            el.setSelectionRange(val.length, val.length);
        }
    }

    function resetFilters() {
        state.startDate = '';
        state.endDate = '';
        state.keyword = '';
        global.AkuntansiModule.render();
    }

    function toggleRow(id) {
        state.expandedIds[id] = !isExpanded(id);
        global.AkuntansiModule.render();
    }

    function toggleAll(expand) {
        const list = global.AccountingStore.getAllJournals({
            category: state.activeCat,
            startDate: state.startDate,
            endDate: state.endDate,
            keyword: state.keyword
        });
        list.forEach(j => { state.expandedIds[j.id] = expand; });
        global.AkuntansiModule.render();
    }

    function selectManual(id) {
        state.selectedManualId = state.selectedManualId === id ? '' : id;
        global.AkuntansiModule.render();
    }

    function openCreate() {
        if (state.activeCat !== 'MANUAL') return;
        const S = global.AccountingStore;
        state.editId = '';
        state.form = {
            noTransaksi: '',
            date: S.todayIso(),
            description: '',
            lines: [
                { accountCode: '1-1100', debit: 0, kredit: 0, memo: '' },
                { accountCode: '3-1000', debit: 0, kredit: 0, memo: '' }
            ]
        };
        state.modalOpen = true;
        global.AkuntansiModule.render();
    }

    function openEditSelected() {
        if (state.activeCat !== 'MANUAL' || !state.selectedManualId) return;
        const j = global.AccountingStore.getAllJournals({ category: 'MANUAL' }).find(x => x.id === state.selectedManualId);
        if (!j) return;
        state.editId = j.id;
        state.form = {
            noTransaksi: j.noTransaksi || '',
            date: global.AccountingStore.toIsoDay(j.date),
            description: j.description || '',
            lines: (j.lines || []).map(l => ({
                accountCode: l.accountCode,
                debit: Number(l.debit) || 0,
                kredit: Number(l.kredit) || 0,
                memo: l.memo || ''
            }))
        };
        state.modalOpen = true;
        global.AkuntansiModule.render();
    }

    async function deleteSelected() {
        if (state.activeCat !== 'MANUAL' || !state.selectedManualId) return;
        if (typeof global.showIposConfirmDialog !== 'function') {
            if (typeof global.showToast === 'function') global.showToast('Dialog konfirmasi tidak tersedia.', 'warning');
            return;
        }
        const choice = await global.showIposConfirmDialog({
            type: 'confirm',
            buttons: 'yesno',
            message: 'Hapus jurnal Input Manual yang dipilih?'
        });
        if (choice !== 'yes') return;
        const res = await global.AccountingStore.deleteManualJournal(state.selectedManualId);
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            return;
        }
        state.selectedManualId = '';
        if (typeof global.showToast === 'function') global.showToast('Jurnal manual dihapus.', 'info');
        global.AkuntansiModule.render();
    }

    function closeModal() {
        state.modalOpen = false;
        global.AkuntansiModule.render();
    }

    function updateFormField(field, val) {
        state.form[field] = val;
    }

    function updateLine(idx, field, val) {
        const line = state.form.lines[idx];
        if (!line) return;
        if (field === 'debit' || field === 'kredit') {
            const parsed = Number(String(val ?? '').replace(/\./g, '').replace(',', '.'));
            line[field] = Math.max(0, Math.round(isNaN(parsed) ? 0 : parsed));
            if (field === 'debit' && line[field] > 0) line.kredit = 0;
            if (field === 'kredit' && line[field] > 0) line.debit = 0;
            refreshModalBalanceOnly();
        } else {
            line[field] = val;
        }
    }

    function refreshModalBalanceOnly() {
        const S = global.AccountingStore;
        const totD = state.form.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
        const totK = state.form.lines.reduce((s, l) => s + (Number(l.kredit) || 0), 0);
        const diff = totD - totK;
        const balanced = diff === 0 && totD > 0;
        const bar = document.getElementById('jrn-manual-balance-bar');
        if (bar) {
            bar.innerHTML = `
                <span>Debit: <b class="text-[#14532d]">${S.fmtRp(totD)}</b></span>
                <span>Kredit: <b class="text-[#b91c1c]">${S.fmtRp(totK)}</b></span>
                <span class="${balanced ? 'text-[#166534]' : 'text-red-700'}">
                    ${balanced ? 'SEIMBANG' : `SELISIH: ${S.fmtRp(Math.abs(diff))}`}
                </span>
            `;
        }
    }

    function selectLine(idx) {
        if (!Number.isInteger(idx) || idx < 0 || idx >= state.form.lines.length) return;
        state.activeLineIdx = idx;
    }

    function addLine() {
        state.form.lines.push({ accountCode: '1-1100', debit: 0, kredit: 0, memo: '' });
        state.activeLineIdx = state.form.lines.length - 1;
        global.AkuntansiModule.render();
    }

    function removeLine(idx) {
        if (state.form.lines.length <= 2) return;
        const targetIdx = Number.isInteger(idx) ? idx : state.activeLineIdx;
        if (targetIdx < 0 || targetIdx >= state.form.lines.length) return;
        state.form.lines.splice(targetIdx, 1);
        state.activeLineIdx = Math.max(0, Math.min(targetIdx, state.form.lines.length - 1));
        global.AkuntansiModule.render();
    }

    async function submitManual(e) {
        e.preventDefault();
        const res = await global.AccountingStore.saveManualJournal({
            editId: state.editId,
            noTransaksi: state.form.noTransaksi,
            date: state.form.date,
            description: state.form.description,
            lines: state.form.lines
        });
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            return;
        }
        state.modalOpen = false;
        if (typeof global.showToast === 'function') global.showToast(`Jurnal ${res.noTransaksi} berhasil disimpan.`, 'success');
        global.AkuntansiModule.render();
    }

    global.AkuntansiDaftarJurnal = {
        render,
        setCategory,
        setStartDate,
        setEndDate,
        setKeyword,
        resetFilters,
        toggleRow,
        toggleAll,
        selectManual,
        openCreate,
        openEditSelected,
        deleteSelected,
        closeModal,
        updateFormField,
        updateLine,
        addLine,
        selectLine,
        removeLine,
        submitManual
    };
})(window);
