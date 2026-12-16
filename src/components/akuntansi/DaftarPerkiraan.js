/**
 * DaftarPerkiraan - Tabel hierarki Bagan Akun (COA) ala iPOS 5
 * dengan palet hijau tua (#1B5E20) dan hijau lembut (#E8F5E9).
 */
(function (global) {
    'use strict';

    const CATEGORY_TABS = [
        { key: 'AKTIVA', label: 'Aktiva' },
        { key: 'KEWAJIBAN', label: 'Kewajiban' },
        { key: 'MODAL', label: 'Modal' },
        { key: 'PENDAPATAN', label: 'Pendapatan' },
        { key: 'HPP', label: 'HPP' },
        { key: 'BIAYA', label: 'Biaya' },
        { key: 'PENDAPATAN_LAIN', label: 'Pendapatan Lain' },
        { key: 'BIAYA_LAIN', label: 'Biaya Lain' },
        { key: 'SEMUA', label: 'Semua Akun' }
    ];

    const state = {
        search: '',
        filterType: 'AKTIVA',
        selectedCode: '',
        collapsedHeaders: {},
        modalOpen: false,
        isEdit: false,
        deleteConfirmOpen: false,
        form: {
            code: '',
            name: '',
            type: 'AKTIVA',
            level: 3,
            isHeader: false,
            normalBalance: 'DEBIT'
        }
    };

    let keyListenerBound = false;

    function matchesCategoryTab(acc, tabKey) {
        if (!acc) return false;
        const type = String(acc.type || '').toUpperCase();
        const code = String(acc.code || '').toUpperCase();
        const name = String(acc.name || '');

        if (tabKey === 'SEMUA') return true;
        if (tabKey === 'AKTIVA') return type === 'AKTIVA';
        if (tabKey === 'KEWAJIBAN') return type === 'KEWAJIBAN';
        if (tabKey === 'MODAL') return type === 'MODAL';
        if (tabKey === 'PENDAPATAN') return type === 'PENDAPATAN';
        if (tabKey === 'HPP') return type === 'HPP';
        if (tabKey === 'BIAYA') return type === 'BIAYA';
        if (tabKey === 'PENDAPATAN_LAIN') {
            return type === 'PENDAPATAN_LAIN'
                || type === 'PENDAPATAN LAIN'
                || code.startsWith('7-')
                || (type === 'PENDAPATAN' && (/^4-9/i.test(code) || /pendapatan\s+lain/i.test(name)));
        }
        if (tabKey === 'BIAYA_LAIN') {
            return type === 'BIAYA_LAIN'
                || type === 'BIAYA LAIN'
                || code.startsWith('8-')
                || code.startsWith('9-')
                || (type === 'BIAYA' && (/^6-9/i.test(code) || /biaya.*lain|beban.*lain/i.test(name)));
        }
        return type === tabKey;
    }

    function computeHierarchyInfo(list) {
        const parentMap = {};
        const hasChildrenMap = {};
        const stack = [];

        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            const lvl = Number(item.level) || 1;
            const itemType = String(item.type || '').toUpperCase();

            while (stack.length > 0) {
                const top = stack[stack.length - 1];
                const topLvl = Number(top.level) || 1;
                const topType = String(top.type || '').toUpperCase();
                if (topType === itemType && topLvl < lvl) {
                    break;
                }
                stack.pop();
            }

            if (stack.length > 0) {
                const parent = stack[stack.length - 1];
                parentMap[item.code] = parent.code;
                hasChildrenMap[parent.code] = true;
            }

            if (item.isHeader) {
                stack.push(item);
            }
        }

        return { parentMap, hasChildrenMap };
    }

    function isHiddenByCollapse(code, parentMap) {
        let cur = parentMap[code];
        const visited = new Set();
        while (cur && !visited.has(cur)) {
            visited.add(cur);
            if (state.collapsedHeaders[cur]) return true;
            cur = parentMap[cur];
        }
        return false;
    }

    function getFilteredAccounts() {
        const S = global.AccountingStore;
        const coa = S.getCoaList();
        const q = state.search.trim().toLowerCase();

        const categoryFiltered = coa.filter(a => {
            if (!matchesCategoryTab(a, state.filterType)) return false;
            if (q && !(`${a.code} ${a.name} ${a.type}`).toLowerCase().includes(q)) return false;
            return true;
        });

        const { parentMap, hasChildrenMap } = computeHierarchyInfo(categoryFiltered);
        const visibleRows = q
            ? categoryFiltered
            : categoryFiltered.filter(a => !isHiddenByCollapse(a.code, parentMap));

        return { coa, categoryFiltered, visibleRows, parentMap, hasChildrenMap };
    }

    function getDeleteEligibility(acc) {
        if (!acc) return { allowed: false, reason: 'Pilih akun terlebih dahulu.' };
        if (acc.isHeader) {
            return { allowed: false, reason: 'Akun bertipe Header (H) tidak dapat dihapus langsung.' };
        }

        const S = global.AccountingStore;
        const cleanCode = String(acc.code || '').trim().toUpperCase();

        const currentBal = Math.round(Number(S.getAccountCurrentBalance(acc.code)) || 0);
        const openingBal = Math.round(Number(S.getAccountOpeningBalance(acc.code)) || 0);
        if (currentBal !== 0 || openingBal !== 0) {
            return { allowed: false, reason: `Akun ${cleanCode} masih memiliki saldo (Rp ${S.fmtRp(currentBal)}).` };
        }

        const usedInJournals = (S.getAllJournals() || []).some(j =>
            (j.lines || []).some(l => String(l.accountCode || '').trim().toUpperCase() === cleanCode)
        );
        if (usedInJournals) {
            return { allowed: false, reason: `Akun ${cleanCode} sudah memiliki transaksi jurnal.` };
        }

        const app = global.appState;
        const usedInInventory = app && [...(app.stockIns || []), ...(app.stockOuts || [])].some(r =>
            String(r?.accountCode || '').trim().toUpperCase() === cleanCode
        );
        if (usedInInventory) {
            return { allowed: false, reason: `Akun ${cleanCode} digunakan pada transaksi persediaan.` };
        }

        const cfg = typeof S.getAccountingSettings === 'function' ? S.getAccountingSettings() : {};
        const isCashTarget = typeof S.isCashBankCoaAccount === 'function' ? S.isCashBankCoaAccount(acc, cfg) : false;
        const optionalCashSettings = new Set(['kasUtama', 'rekBrilink', 'depositPpob']);
        const usedSetting = Object.entries(cfg || {}).find(([key, val]) =>
            String(val || '').trim().toUpperCase() === cleanCode && (!isCashTarget || !optionalCashSettings.has(key))
        );
        if (usedSetting) {
            return { allowed: false, reason: `Akun ${cleanCode} terkunci oleh Setting Perkiraan Otomatis.` };
        }

        if (isCashTarget && app && Array.isArray(app.accountingCoa)) {
            const remainingCash = app.accountingCoa.filter(a =>
                String(a.code || '').trim().toUpperCase() !== cleanCode && S.isCashBankCoaAccount(a, cfg)
            );
            if (remainingCash.length === 0) {
                return { allowed: false, reason: 'Minimal harus ada 1 akun Kas/Bank aktif.' };
            }
        }

        return { allowed: true, reason: `Hapus Akun ${cleanCode} (F12)` };
    }

    function ensureKeyListener() {
        if (keyListenerBound) return;
        keyListenerBound = true;
        document.addEventListener('keydown', handleKeyDown);
    }

    function isViewActive() {
        const viewEl = document.getElementById('view-akuntansi');
        if (!viewEl || viewEl.classList.contains('hidden')) return false;
        if (!global.AkuntansiModule || global.AkuntansiModule.getActiveTab() !== 'daftar_perkiraan') return false;
        const hasBlockingOverlay = Boolean(document.querySelector('.fixed.inset-0:not(.hidden)'));
        if (hasBlockingOverlay) return false;
        return true;
    }

    function isEditableElement(el) {
        if (!el) return false;
        const tag = String(el.tagName || '').toUpperCase();
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
    }

    function handleKeyDown(e) {
        if (!isViewActive()) return;

        if (state.deleteConfirmOpen) {
            if (e.key === 'Escape') {
                e.preventDefault();
                cancelDelete();
            }
            return;
        }

        if (state.modalOpen) {
            if (e.key === 'Escape') {
                e.preventDefault();
                closeModal();
            }
            return;
        }

        if (e.key === 'F5') {
            e.preventDefault();
            cycleCategoryTab(e.shiftKey ? -1 : 1);
            return;
        }

        if (e.key === 'F6') {
            e.preventDefault();
            focusGrid();
            return;
        }

        if (e.key === 'F9') {
            e.preventDefault();
            openCreate();
            return;
        }

        if (e.key === 'F11') {
            e.preventDefault();
            editSelected();
            return;
        }

        if (e.key === 'F12') {
            e.preventDefault();
            deleteSelected();
            return;
        }

        if (e.ctrlKey && e.key === 'End') {
            e.preventDefault();
            closePage();
            return;
        }

        const gridWrap = document.getElementById('coa-grid-wrap');
        const activeEl = document.activeElement;
        const inGrid = gridWrap && (activeEl === gridWrap || gridWrap.contains(activeEl));
        const inSearch = activeEl && activeEl.id === 'coa-search-input';

        if (!isEditableElement(activeEl) || inGrid || (inSearch && (e.key === 'ArrowDown' || e.key === 'ArrowUp'))) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                moveSelection(1);
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                moveSelection(-1);
                return;
            }
        }

        if (inGrid && !isEditableElement(activeEl)) {
            if (e.key === 'Enter') {
                e.preventDefault();
                editSelected();
                return;
            }
            if (e.key === ' ') {
                const { visibleRows, hasChildrenMap } = getFilteredAccounts();
                const sel = visibleRows.find(a => a.code === state.selectedCode);
                if (sel && sel.isHeader && hasChildrenMap[sel.code]) {
                    e.preventDefault();
                    toggleHeaderCollapse(sel.code);
                }
                return;
            }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                const { visibleRows, parentMap, hasChildrenMap } = getFilteredAccounts();
                const sel = visibleRows.find(a => a.code === state.selectedCode);
                if (!sel) return;
                if (e.key === 'ArrowLeft') {
                    if (sel.isHeader && hasChildrenMap[sel.code] && !state.collapsedHeaders[sel.code]) {
                        e.preventDefault();
                        state.collapsedHeaders[sel.code] = true;
                        renderAndKeepGridFocus();
                    } else if (parentMap[sel.code]) {
                        e.preventDefault();
                        selectRow(parentMap[sel.code], { focusGridEl: true });
                    }
                } else if (e.key === 'ArrowRight') {
                    if (sel.isHeader && hasChildrenMap[sel.code] && state.collapsedHeaders[sel.code]) {
                        e.preventDefault();
                        delete state.collapsedHeaders[sel.code];
                        renderAndKeepGridFocus();
                    }
                }
            }
        }
    }

    function render() {
        ensureKeyListener();
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const { coa, categoryFiltered, visibleRows, hasChildrenMap } = getFilteredAccounts();

        // Pastikan baris terpilih selalu valid di tab/filter aktif
        if (visibleRows.length > 0 && !visibleRows.some(a => a.code === state.selectedCode)) {
            state.selectedCode = visibleRows[0].code;
        } else if (visibleRows.length === 0) {
            state.selectedCode = '';
        }

        const selectedAccount = visibleRows.find(a => a.code === state.selectedCode) || null;
        const deleteStatus = getDeleteEligibility(selectedAccount);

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
            <div class="coa-ipos5-shell">
                <div class="coa-top-area">
                    <div class="ipos5-summary-strip">
                        <div class="ipos5-summary-item">
                            <span class="ipos5-summary-lbl">Total Aktiva</span>
                            <span class="ipos5-summary-val text-[#1B5E20] font-mono tabular-nums">Rp ${fmtRp(totalAktiva)}</span>
                        </div>
                        <div class="ipos5-summary-item">
                            <span class="ipos5-summary-lbl">Total Kewajiban</span>
                            <span class="ipos5-summary-val text-[#b91c1c] font-mono tabular-nums">Rp ${fmtRp(totalKewajiban)}</span>
                        </div>
                        <div class="ipos5-summary-item">
                            <span class="ipos5-summary-lbl">Total Modal Tercatat</span>
                            <span class="ipos5-summary-val text-[#1d4ed8] font-mono tabular-nums">Rp ${fmtRp(totalModal)}</span>
                        </div>
                        <div class="ipos5-summary-item">
                            <span class="ipos5-summary-lbl">Jumlah Akun</span>
                            <span class="ipos5-summary-val text-[#1B5E20] tabular-nums">${categoryFiltered.length} Perkiraan</span>
                        </div>
                    </div>

                    <div class="coa-filter-bar">
                        <div class="coa-category-tabs" role="tablist" aria-label="Kelompok Akun Perkiraan">
                            ${CATEGORY_TABS.map(tab => {
                                const isActive = state.filterType === tab.key;
                                return `
                                    <button type="button"
                                        role="tab"
                                        aria-selected="${isActive ? 'true' : 'false'}"
                                        onclick="AkuntansiDaftarPerkiraan.setFilterType('${tab.key}')"
                                        class="coa-cat-tab ${isActive ? 'active' : ''}">
                                        ${esc(tab.label)}
                                    </button>
                                `;
                            }).join('')}
                        </div>

                        <div class="coa-filter-actions">
                            <div class="relative flex items-center">
                                <i class="fas fa-search text-[#1B5E20]/70 text-[10px] absolute left-2 pointer-events-none"></i>
                                <input type="text"
                                    id="coa-search-input"
                                    value="${esc(state.search)}"
                                    oninput="AkuntansiDaftarPerkiraan.setSearch(this.value)"
                                    placeholder="Cari kode / nama perkiraan..."
                                    class="ipos5-input coa-search-field">
                                ${state.search ? `
                                    <button type="button"
                                        onclick="AkuntansiDaftarPerkiraan.setSearch('')"
                                        title="Bersihkan pencarian"
                                        class="absolute right-1 text-slate-400 hover:text-[#1B5E20] px-1 text-xs leading-none cursor-pointer">&times;</button>
                                ` : ''}
                            </div>
                            <button type="button" onclick="AkuntansiModule.setTab('saldo_awal_perkiraan')" class="ipos5-btn coa-saldo-awal-btn">
                                <i class="fas fa-coins mr-1 text-[#1B5E20]"></i>Atur Saldo Awal
                            </button>
                        </div>
                    </div>
                </div>

                <div id="coa-grid-wrap" tabindex="0" class="ipos5-table-box coa-tree-grid-box" aria-label="Tabel Daftar Perkiraan">
                    <table class="ipos5-table coa-tree-table">
                        <thead>
                            <tr>
                                <th class="w-32 text-left">Kode Perkiraan</th>
                                <th class="text-left">Nama Perkiraan</th>
                                <th class="w-28 text-left">Kelompok</th>
                                <th class="w-16 text-center">Tipe</th>
                                <th class="w-24 text-center">Saldo Normal</th>
                                <th class="w-36 text-right">Saldo Saat Ini</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${visibleRows.map(a => {
                                const bal = a.isHeader ? S.getHeaderRollupBalance(a.code) : S.getAccountCurrentBalance(a.code);
                                const indentPx = ((Number(a.level) || 1) - 1) * 18;
                                const isSelected = state.selectedCode === a.code;
                                const hasChildren = Boolean(a.isHeader && hasChildrenMap[a.code]);
                                const isCollapsed = Boolean(state.collapsedHeaders[a.code]);
                                const tipeChar = a.isHeader ? 'H' : 'D';
                                const rowClass = [
                                    a.isHeader ? 'coa-row-header' : 'coa-row-detail',
                                    isSelected ? 'coa-row-selected' : ''
                                ].filter(Boolean).join(' ');
                                const headerDarkGreen = 'text-[#0f3d16]';
                                const detailTextCls = isSelected ? 'text-[#133b22] font-semibold' : 'text-slate-800';

                                return `
                                    <tr data-coa-code="${esc(a.code)}"
                                        onclick="AkuntansiDaftarPerkiraan.selectRow('${esc(a.code)}', { focusGridEl: true })"
                                        ondblclick="AkuntansiDaftarPerkiraan.openEdit('${esc(a.code)}')"
                                        class="${rowClass}">
                                        <td class="font-mono font-bold whitespace-nowrap ${a.isHeader ? headerDarkGreen : 'text-[#14532d]'}">
                                            ${esc(a.code)}
                                        </td>
                                        <td>
                                            <div class="flex items-center justify-between gap-2" style="padding-left:${indentPx}px">
                                                <div class="flex items-center min-w-0">
                                                    ${hasChildren ? `
                                                        <button type="button"
                                                            onclick="event.stopPropagation(); AkuntansiDaftarPerkiraan.toggleHeaderCollapse('${esc(a.code)}')"
                                                            title="${isCollapsed ? 'Bentangkan sub-akun' : 'Ciutkan sub-akun'}"
                                                            aria-label="${isCollapsed ? 'Bentangkan' : 'Ciutkan'} ${esc(a.name)}"
                                                            class="coa-tree-toggle ${isSelected ? 'coa-tree-toggle-sel' : ''}">
                                                            <i class="fas ${isCollapsed ? 'fa-chevron-right' : 'fa-chevron-down'}"></i>
                                                        </button>
                                                    ` : (a.isHeader ? `
                                                        <span class="coa-tree-leaf-spacer"><i class="fas fa-folder text-[10px] text-[#0f3d16]/80"></i></span>
                                                    ` : `
                                                        <span class="coa-tree-leaf-spacer"></span>
                                                    `)}
                                                    <span class="truncate ${a.isHeader ? `font-bold ${headerDarkGreen}` : `font-normal ${detailTextCls}`}">
                                                        ${esc(a.name)}
                                                    </span>
                                                </div>
                                                ${!a.isHeader ? `
                                                    <button type="button"
                                                        onclick="event.stopPropagation(); AkuntansiDaftarPerkiraan.openLedger('${esc(a.code)}')"
                                                        title="Lihat Buku Besar ${esc(a.code)}"
                                                        class="coa-ledger-quick ${isSelected ? 'coa-ledger-quick-sel' : ''}">
                                                        <i class="fas fa-book"></i>
                                                    </button>
                                                ` : ''}
                                            </div>
                                        </td>
                                        <td class="whitespace-nowrap ${a.isHeader ? `font-bold ${headerDarkGreen}` : (isSelected ? 'text-[#133b22] font-semibold' : 'text-slate-700')}">
                                            ${esc(a.type)}
                                        </td>
                                        <td class="text-center font-mono font-bold ${a.isHeader ? headerDarkGreen : (isSelected ? 'text-[#133b22]' : 'text-slate-700')}">
                                            ${tipeChar}
                                        </td>
                                        <td class="text-center whitespace-nowrap ${a.isHeader ? `font-bold ${headerDarkGreen}` : (isSelected ? 'text-[#133b22] font-semibold' : 'text-slate-700')}">
                                            ${esc(a.normalBalance)}
                                        </td>
                                        <td class="text-right font-mono tabular-nums whitespace-nowrap ${bal < 0
                                            ? 'text-red-700 font-bold'
                                            : (a.isHeader ? `font-bold ${headerDarkGreen}` : (isSelected ? 'font-bold text-[#133b22]' : 'font-semibold text-slate-900'))}">
                                            ${fmtRp(bal)}
                                        </td>
                                    </tr>
                                `;
                            }).join('') || `
                                <tr>
                                    <td colspan="6" class="text-center py-6 text-slate-500 bg-white">
                                        Tidak ada perkiraan pada kelompok ini${state.search ? ` yang cocok dengan "${esc(state.search)}"` : ''}.
                                    </td>
                                </tr>
                            `}
                        </tbody>
                    </table>
                </div>

                <div class="coa-footer-dock">
                    <div class="coa-bottom-bar">
                        <div class="coa-bottom-actions">
                            <button type="button"
                                onclick="AkuntansiDaftarPerkiraan.openCreate()"
                                aria-label="+ Kode Baru (F9)"
                                class="coa-action-btn coa-action-primary">
                                <i class="fas fa-plus-circle"></i>
                                <span>Kode Baru (F9)</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiDaftarPerkiraan.editSelected()"
                                ${selectedAccount ? '' : 'disabled'}
                                title="${selectedAccount ? `Edit akun ${esc(selectedAccount.code)} (F11)` : 'Pilih akun di tabel terlebih dahulu'}"
                                class="coa-action-btn coa-action-secondary ${selectedAccount ? '' : 'opacity-45 cursor-not-allowed'}">
                                <i class="fas fa-edit text-[#1B5E20]"></i>
                                <span>Edit Akun (F11)</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiDaftarPerkiraan.deleteSelected()"
                                ${deleteStatus.allowed ? '' : 'disabled'}
                                title="${esc(deleteStatus.reason)}"
                                class="coa-action-btn coa-action-danger ${deleteStatus.allowed ? '' : 'opacity-45 cursor-not-allowed'}">
                                <i class="fas fa-minus-circle ${deleteStatus.allowed ? 'text-red-600' : 'text-slate-400'}"></i>
                                <span>Hapus Akun (F12)</span>
                            </button>
                        </div>
                        <div class="coa-bottom-right">
                            <button type="button"
                                onclick="AkuntansiDaftarPerkiraan.closePage()"
                                class="ipos-btn px-4 py-1 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                                <i class="ipos-close-icon" aria-hidden="true"></i>
                                <span>Tutup</span>
                            </button>
                        </div>
                    </div>

                    <div class="coa-shortcut-hint">
                        <span><b>[F9]</b> : Baru</span>
                        <span><b>[F11]</b> : Edit</span>
                        <span><b>[F12]</b> : Hapus</span>
                        <span><b>[F5]</b> : Tab Kelompok Akun</span>
                        <span><b>[F6]</b> : Grid</span>
                        <span><b>[CTRL+END]</b> : Keluar</span>
                    </div>
                </div>

                ${state.modalOpen ? renderModal() : ''}
                ${state.deleteConfirmOpen ? renderDeleteConfirmModal() : ''}
            </div>
        `;
    }

    function renderModal() {
        const esc = global.AccountingStore.esc;
        const f = state.form;
        const deleteStatus = state.isEdit ? getDeleteEligibility(global.AccountingStore.getAccountByCode(f.code)) : { allowed: false, reason: '' };
        return `
            <div class="ipos5-modal-backdrop" onclick="if(event.target===this)AkuntansiDaftarPerkiraan.closeModal()">
                <div class="ipos5-modal-card w-full max-w-md">
                    <div class="ipos5-modal-head" style="background:#1B5E20;">
                        <span><i class="fas fa-sitemap mr-1.5"></i>${state.isEdit ? 'Edit Perkiraan' : 'Tambah Perkiraan Baru'}</span>
                        <button type="button" onclick="AkuntansiDaftarPerkiraan.closeModal()" class="text-white hover:text-amber-300 font-bold px-1 cursor-pointer">&times;</button>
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
                                    <option value="0" ${!f.isHeader ? 'selected' : ''}>Detail (D)</option>
                                    <option value="1" ${f.isHeader ? 'selected' : ''}>Header (H)</option>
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
                        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <div class="flex items-center gap-1.5">
                                ${state.isEdit ? `
                                    <button type="button"
                                        onclick="AkuntansiDaftarPerkiraan.requestDelete()"
                                        ${deleteStatus.allowed ? '' : 'disabled'}
                                        title="${esc(deleteStatus.reason)}"
                                        class="bg-red-600 hover:bg-red-700 disabled:opacity-45 disabled:cursor-not-allowed text-white border border-red-700 rounded-[2px] px-2.5 h-[22px] leading-[20px] text-[11px] font-bold cursor-pointer whitespace-nowrap">
                                        <i class="fas fa-trash-alt mr-1"></i>Hapus
                                    </button>
                                ` : ''}
                                ${state.isEdit && !f.isHeader ? `
                                    <button type="button"
                                        onclick="AkuntansiDaftarPerkiraan.closeModal(); AkuntansiDaftarPerkiraan.openLedger('${esc(f.code)}')"
                                        class="ipos5-btn">
                                        <i class="fas fa-book mr-1 text-[#1B5E20]"></i>Buku Besar
                                    </button>
                                ` : ''}
                            </div>
                            <div class="flex items-center gap-1.5">
                                <button type="button" onclick="AkuntansiDaftarPerkiraan.closeModal()" class="ipos5-btn">Batal</button>
                                <button type="submit" class="ipos5-btn-primary" style="background:#1B5E20;border-color:#14532d;">Simpan Perkiraan</button>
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
                    <div class="ipos5-modal-head" style="background:#1B5E20;">
                        <span><i class="fas fa-exclamation-triangle text-[#FACC15] mr-1.5"></i>Konfirmasi Hapus Perkiraan</span>
                        <button type="button" onclick="AkuntansiDaftarPerkiraan.cancelDelete()" class="text-white hover:text-amber-300 font-bold px-1 cursor-pointer">&times;</button>
                    </div>
                    <div class="p-3 space-y-3 text-slate-800">
                        <p class="text-[11.5px] leading-relaxed">
                            Apakah Anda yakin ingin menghapus perkiraan <b class="text-[#1B5E20] font-mono">[${esc(f.code)} - ${esc(f.name)}]</b>?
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

    function renderAndKeepGridFocus() {
        global.AkuntansiModule.render();
        const grid = document.getElementById('coa-grid-wrap');
        if (grid) grid.focus({ preventScroll: true });
        scrollSelectedRowIntoView();
    }

    function scrollSelectedRowIntoView() {
        if (!state.selectedCode) return;
        const grid = document.getElementById('coa-grid-wrap');
        if (!grid) return;
        const rows = grid.querySelectorAll('tbody tr[data-coa-code]');
        for (let i = 0; i < rows.length; i++) {
            if (rows[i].getAttribute('data-coa-code') === state.selectedCode) {
                rows[i].scrollIntoView({ block: 'nearest' });
                break;
            }
        }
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
        state.selectedCode = '';
        global.AkuntansiModule.render();
    }

    function cycleCategoryTab(step = 1) {
        const idx = CATEGORY_TABS.findIndex(t => t.key === state.filterType);
        const curIdx = idx >= 0 ? idx : 0;
        const nextIdx = (curIdx + step + CATEGORY_TABS.length) % CATEGORY_TABS.length;
        setFilterType(CATEGORY_TABS[nextIdx].key);
    }

    function focusGrid() {
        const { visibleRows } = getFilteredAccounts();
        if (visibleRows.length > 0 && !visibleRows.some(a => a.code === state.selectedCode)) {
            state.selectedCode = visibleRows[0].code;
            global.AkuntansiModule.render();
        }
        const grid = document.getElementById('coa-grid-wrap');
        if (grid) grid.focus();
        scrollSelectedRowIntoView();
    }

    function selectRow(code, opts = {}) {
        state.selectedCode = code;
        global.AkuntansiModule.render();
        if (opts.focusGridEl) {
            const grid = document.getElementById('coa-grid-wrap');
            if (grid) grid.focus({ preventScroll: true });
        }
        scrollSelectedRowIntoView();
    }

    function moveSelection(delta) {
        const { visibleRows } = getFilteredAccounts();
        if (visibleRows.length === 0) return;
        let idx = visibleRows.findIndex(a => a.code === state.selectedCode);
        if (idx < 0) {
            idx = delta > 0 ? 0 : visibleRows.length - 1;
        } else {
            idx = Math.max(0, Math.min(visibleRows.length - 1, idx + delta));
        }
        state.selectedCode = visibleRows[idx].code;
        renderAndKeepGridFocus();
    }

    function toggleHeaderCollapse(code) {
        if (!code) return;
        if (state.collapsedHeaders[code]) {
            delete state.collapsedHeaders[code];
        } else {
            state.collapsedHeaders[code] = true;
        }
        state.selectedCode = code;
        renderAndKeepGridFocus();
    }

    function defaultFormForActiveTab() {
        let type = 'AKTIVA';
        if (['AKTIVA', 'KEWAJIBAN', 'MODAL', 'PENDAPATAN', 'HPP', 'BIAYA'].includes(state.filterType)) {
            type = state.filterType;
        } else if (state.filterType === 'PENDAPATAN_LAIN') {
            type = 'PENDAPATAN';
        } else if (state.filterType === 'BIAYA_LAIN') {
            type = 'BIAYA';
        }
        const normalBalance = ['KEWAJIBAN', 'MODAL', 'PENDAPATAN'].includes(type) ? 'KREDIT' : 'DEBIT';
        return { code: '', name: '', type, level: 3, isHeader: false, normalBalance };
    }

    function openCreate() {
        state.isEdit = false;
        state.deleteConfirmOpen = false;
        state.form = defaultFormForActiveTab();
        state.modalOpen = true;
        global.AkuntansiModule.render();
        const codeEl = document.getElementById('coa-f-code');
        if (codeEl) codeEl.focus();
    }

    function openEdit(code) {
        const acc = global.AccountingStore.getAccountByCode(code);
        if (!acc) return;
        state.selectedCode = acc.code;
        state.isEdit = true;
        state.deleteConfirmOpen = false;
        state.form = {
            code: acc.code,
            name: acc.name,
            type: acc.type,
            level: acc.level || 3,
            isHeader: Boolean(acc.isHeader),
            normalBalance: acc.normalBalance || 'DEBIT'
        };
        state.modalOpen = true;
        global.AkuntansiModule.render();
        const nameEl = document.getElementById('coa-f-name');
        if (nameEl) nameEl.focus();
    }

    function editSelected() {
        if (!state.selectedCode) {
            if (typeof global.showToast === 'function') global.showToast('Pilih akun pada tabel terlebih dahulu.', 'info');
            return;
        }
        openEdit(state.selectedCode);
    }

    function deleteSelected() {
        if (!state.selectedCode) {
            if (typeof global.showToast === 'function') global.showToast('Pilih akun pada tabel terlebih dahulu.', 'info');
            return;
        }
        const acc = global.AccountingStore.getAccountByCode(state.selectedCode);
        const eligibility = getDeleteEligibility(acc);
        if (!eligibility.allowed) {
            if (typeof global.showToast === 'function') global.showToast(eligibility.reason, 'error');
            return;
        }
        state.isEdit = true;
        state.form = {
            code: acc.code,
            name: acc.name,
            type: acc.type,
            level: acc.level || 3,
            isHeader: Boolean(acc.isHeader),
            normalBalance: acc.normalBalance || 'DEBIT'
        };
        state.deleteConfirmOpen = true;
        global.AkuntansiModule.render();
    }

    function closeModal() {
        state.modalOpen = false;
        state.deleteConfirmOpen = false;
        global.AkuntansiModule.render();
    }

    function requestDelete() {
        if (!state.isEdit || !state.form.code) return;
        const acc = global.AccountingStore.getAccountByCode(state.form.code);
        const eligibility = getDeleteEligibility(acc);
        if (!eligibility.allowed) {
            if (typeof global.showToast === 'function') global.showToast(eligibility.reason, 'error');
            return;
        }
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
        if (state.selectedCode === code) state.selectedCode = '';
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
            level: Number(document.getElementById('coa-f-level')?.value) || 3
        };
        const res = await global.AccountingStore.saveCoaAccount(payload);
        if (!res.ok) {
            if (typeof global.showToast === 'function') global.showToast(res.error, 'error');
            return;
        }
        state.modalOpen = false;
        state.selectedCode = String(payload.code || '').trim().toUpperCase();
        if (typeof global.showToast === 'function') global.showToast('Daftar Perkiraan berhasil disimpan.', 'success');
        global.AkuntansiModule.render();
    }

    function openLedger(code) {
        if (global.AkuntansiBukuBesar && typeof global.AkuntansiBukuBesar.setAccount === 'function') {
            global.AkuntansiBukuBesar.setAccount(code);
        }
        global.AkuntansiModule.setTab('buku_besar');
    }

    function closePage() {
        if (typeof global.closeActiveTab === 'function') {
            global.closeActiveTab();
        }
    }

    global.AkuntansiDaftarPerkiraan = {
        render,
        setSearch,
        setFilterType,
        cycleCategoryTab,
        focusGrid,
        selectRow,
        moveSelection,
        toggleHeaderCollapse,
        openCreate,
        openEdit,
        editSelected,
        deleteSelected,
        closeModal,
        requestDelete,
        cancelDelete,
        confirmDelete,
        submitForm,
        openLedger,
        closePage
    };
})(window);
