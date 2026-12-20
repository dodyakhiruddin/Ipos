/**
 * KasTransaksi - Kas Masuk, Kas Keluar (2 Tab ala iPOS 5 dengan tema Hijau Tua #1B5E20 / #E8F5E9), dan Mutasi Kas
 * Menggunakan seluruh akun Kas & Bank bertipe Detail di Daftar Perkiraan secara langsung.
 * Mendukung rincian multi-baris akun, validasi tanggal maksimal hari ini, dan sinkronisasi jurnal/saldo otomatis.
 */
(function (global) {
    'use strict';

    const createDefaultListFilter = () => ({
        search: '',
        sortBy: 'date',
        sortDir: 'desc',
        startDate: '',
        endDate: ''
    });

    const createBlankLine = () => ({
        accountCode: '',
        accountName: '',
        memo: '',
        amount: 0
    });

    const createDefaultFormState = () => ({
        editId: '',
        noTransaksi: 'Auto',
        date: '',
        kasAccountCode: '',
        note: '',
        timeStr: '',
        user: '',
        dept: '',
        activeLineIdx: 0,
        lines: [createBlankLine()]
    });

    const createDefaultTransferFilter = () => ({
        startDate: '',
        endDate: '',
        preset: 'all',
        accountFilter: '',
        search: ''
    });

    const createDefaultTransferState = () => ({
        editId: '',
        noTransaksi: 'Auto',
        editNoTransaksi: '',
        date: '',
        kasAccountCode: '',
        transferToCode: '',
        amount: 0,
        note: '',
        timeStr: '',
        user: '',
        dept: '',
        filter: createDefaultTransferFilter()
    });

    const state = {
        activeMode: 'kas_masuk',
        busy: false,
        pendingDeleteId: '',
        coaPicker: {
            open: false,
            lineIdx: -1,
            search: '',
            category: 'ALL'
        },
        // State terpisah untuk Kas Masuk, Kas Keluar, & Mutasi Kas (masing-masing 2 tab: daftar | tambah)
        subTabByMode: {
            kas_masuk: 'daftar',
            kas_keluar: 'daftar',
            kas_transfer: 'daftar'
        },
        selectedIdByMode: {
            kas_masuk: '',
            kas_keluar: '',
            kas_transfer: ''
        },
        listFilterByMode: {
            kas_masuk: createDefaultListFilter(),
            kas_keluar: createDefaultListFilter(),
            kas_transfer: createDefaultListFilter()
        },
        formByMode: {
            kas_masuk: createDefaultFormState(),
            kas_keluar: createDefaultFormState()
        },
        // State khusus Mutasi Kas (kas_transfer)
        transfer: createDefaultTransferState()
    };

    let keyListenerBound = false;
    let clockIntervalId = null;

    function getActiveUserLabel() {
        return (global.currentUser && (global.currentUser.username || global.currentUser.name)) || 'ADMIN';
    }

    function getActiveDeptLabel() {
        const raw = typeof global.getActiveLocationCode === 'function'
            ? global.getActiveLocationCode()
            : (global.currentUser?.location || 'UTM');
        return String(raw || 'UTM').trim().toUpperCase() || 'UTM';
    }

    function formatTimeNow(dateInput) {
        const d = dateInput ? new Date(dateInput) : new Date();
        const dt = Number.isNaN(d.getTime()) ? new Date() : d;
        const pad = n => String(n).padStart(2, '0');
        return `${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
    }

    function fmtDisplayDate(isoOrDate) {
        const S = global.AccountingStore;
        const iso = S.toIsoDay(isoOrDate);
        const parts = String(iso || '').split('-');
        if (parts.length !== 3) return iso || '-';
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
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

    function parseMoneyInput(val) {
        if (typeof val === 'number') return Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0;
        let str = String(val ?? '').trim();
        if (!str) return 0;
        str = str.replace(/[^0-9,.-]/g, '');
        if (!str || str === '-' || str === ',' || str === '.') return 0;

        const hasDot = str.includes('.');
        const hasComma = str.includes(',');
        let normalized = str;

        if (hasDot && hasComma) {
            const lastDot = str.lastIndexOf('.');
            const lastComma = str.lastIndexOf(',');
            if (lastComma > lastDot) {
                // Format Indonesia: 1.250.000,50
                normalized = str.replace(/\./g, '').replace(',', '.');
            } else {
                // Format US/JS: 1,250,000.50
                normalized = str.replace(/,/g, '');
            }
        } else if (hasComma) {
            const parts = str.split(',');
            if (parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2) {
                // Desimal Indonesia: 1250,50
                normalized = `${parts[0]}.${parts[1]}`;
            } else {
                // Ribuan koma: 100,000 atau 1,250,000
                normalized = str.replace(/,/g, '');
            }
        } else if (hasDot) {
            const parts = str.split('.');
            if (parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2) {
                // Desimal titik: 1250.50
                normalized = `${parts[0]}.${parts[1]}`;
            } else {
                // Ribuan titik Indonesia: 1.250.000
                normalized = str.replace(/\./g, '');
            }
        }

        const num = Number(normalized);
        return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
    }

    function isBlankLine(ln) {
        if (!ln) return true;
        const code = String(ln.accountCode || '').trim();
        const name = String(ln.accountName || '').trim();
        const memo = String(ln.memo || '').trim();
        const amt = Math.max(0, Math.round(Number(ln.amount) || 0));
        return !code && !name && !memo && amt <= 0;
    }

    function ensureTrailingBlankLine(form) {
        if (!form) return;
        if (!Array.isArray(form.lines)) form.lines = [];
        while (form.lines.length > 1 && isBlankLine(form.lines[form.lines.length - 1]) && isBlankLine(form.lines[form.lines.length - 2])) {
            form.lines.pop();
        }
        if (form.lines.length === 0 || !isBlankLine(form.lines[form.lines.length - 1])) {
            form.lines.push(createBlankLine());
        }
    }

    function isTrailingBlankRow(form, idx) {
        if (!form || !Array.isArray(form.lines)) return false;
        return idx === form.lines.length - 1 && isBlankLine(form.lines[idx]);
    }

    function stopLiveClock() {
        if (clockIntervalId) {
            clearInterval(clockIntervalId);
            clockIntervalId = null;
        }
    }

    function ensureLiveClock() {
        if (clockIntervalId) return;
        clockIntervalId = setInterval(() => {
            const viewEl = document.getElementById('view-akuntansi');
            if (!viewEl || viewEl.classList.contains('hidden')) {
                stopLiveClock();
                return;
            }
            const tab = global.AkuntansiModule?.getActiveTab?.();
            if (tab === 'tambah_kas_transfer') {
                const elTrf = document.getElementById('kas-trf-jam');
                if (elTrf && state.transfer && !state.transfer.editId) {
                    elTrf.value = formatTimeNow();
                }
                return;
            }
            if (tab !== 'tambah_kas_masuk' && tab !== 'tambah_kas_keluar') {
                stopLiveClock();
                return;
            }
            const el = document.getElementById('kas-hdr-jam');
            if (!el) return;
            const mode = tab === 'tambah_kas_keluar' ? 'kas_keluar' : 'kas_masuk';
            const form = state.formByMode[mode];
            if (form && !form.editId) {
                el.value = formatTimeNow();
            }
        }, 1000);
    }

    function resolveJournalKasMode(j) {
        if (!j) return '';
        if (j.isAuto) {
            if (String(j.sourceModule || '').toUpperCase() === 'MUTASI_DANA') return 'kas_transfer';
            return '';
        }
        if (typeof global.AccountingStore?.resolveKasJournalMode === 'function') {
            return global.AccountingStore.resolveKasJournalMode(j);
        }
        const sub = String(j.subType || '').trim();
        if (sub === 'kas_masuk' || sub === 'kas_keluar' || sub === 'kas_transfer') {
            return sub;
        }
        const no = String(j.noTransaksi || '').trim().toUpperCase();
        if (no.startsWith('KM-') || no.startsWith('KM')) return 'kas_masuk';
        if (no.startsWith('KK-') || no.startsWith('KK')) return 'kas_keluar';
        if (no.startsWith('MK-') || no.startsWith('MK') || no.startsWith('KT-') || no.startsWith('KT')) return 'kas_transfer';
        return '';
    }

    function getPrimaryCashAccountFromJournal(j, mode) {
        const S = global.AccountingStore;
        const cfg = typeof S.getAccountingSettings === 'function' ? S.getAccountingSettings() : {};
        const lines = Array.isArray(j?.lines) ? j.lines : [];
        const isMasuk = mode === 'kas_masuk';
        const targetLines = lines.filter(l => isMasuk ? (Number(l.debit) || 0) > 0 : (Number(l.kredit) || 0) > 0);
        const cashLine = targetLines.find(l => {
            const acc = S.getAccountByCode(l.accountCode);
            return acc && S.isCashBankCoaAccount?.(acc, cfg);
        }) || targetLines[0] || lines[0];

        if (!cashLine) return { code: '', name: '-' };
        const acc = S.getAccountByCode(cashLine.accountCode);
        return {
            code: cashLine.accountCode || '',
            name: acc?.name || cashLine.accountName || cashLine.accountCode || '-'
        };
    }

    function getTransferAccountPair(j) {
        const S = global.AccountingStore;
        const lines = Array.isArray(j?.lines) ? j.lines : [];
        const fromLine = lines.find(l => (Number(l.kredit) || 0) > 0) || lines[1] || lines[0];
        const toLine = lines.find(l => (Number(l.debit) || 0) > 0) || lines[0] || lines[1];
        const fmtPair = (ln) => {
            if (!ln) return { code: '', name: '-', display: '-' };
            const acc = S.getAccountByCode(ln.accountCode);
            const code = ln.accountCode || '';
            const name = acc?.name || ln.accountName || code || '-';
            return {
                code,
                name,
                display: code ? `${code} - ${name}` : name
            };
        };
        return {
            from: fmtPair(fromLine),
            to: fmtPair(toLine)
        };
    }

    function getFilteredListRows(mode) {
        const S = global.AccountingStore;
        const f = state.listFilterByMode[mode] || createDefaultListFilter();
        const allModuleRows = S.getAllJournals({ category: 'KAS' })
            .filter(j => resolveJournalKasMode(j) === mode);

        const q = String(f.search || '').trim().toLowerCase();
        const filtered = allModuleRows.filter(j => {
            const day = S.toIsoDay(j.date);
            if (f.startDate && (!day || day < f.startDate)) return false;
            if (f.endDate && (!day || day > f.endDate)) return false;
            if (q) {
                const linesText = (j.lines || []).map(l => `${l.accountCode} ${l.accountName} ${l.memo || ''}`).join(' ');
                let extraText = '';
                if (mode === 'kas_transfer') {
                    const pair = getTransferAccountPair(j);
                    extraText = `${pair.from.code} ${pair.from.name} ${pair.to.code} ${pair.to.name}`;
                } else {
                    const cashInfo = getPrimaryCashAccountFromJournal(j, mode);
                    extraText = `${cashInfo.code} ${cashInfo.name}`;
                }
                const hay = `${j.noTransaksi || j.id || ''} ${j.description || ''} ${extraText} ${j.user || ''} ${j.updatedBy || ''} ${linesText}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const dir = f.sortDir === 'asc' ? 1 : -1;
        filtered.sort((a, b) => {
            if (f.sortBy === 'noTransaksi') {
                const na = String(a.noTransaksi || a.id || '');
                const nb = String(b.noTransaksi || b.id || '');
                const cmp = na.localeCompare(nb);
                if (cmp !== 0) return cmp * dir;
            }
            const da = S.toIsoDay(a.date || '');
            const db = S.toIsoDay(b.date || '');
            if (da !== db) return da.localeCompare(db) * dir;
            const ta = Date.parse(a.date) || 0;
            const tb = Date.parse(b.date) || 0;
            if (ta !== tb) return (ta - tb) * dir;
            return String(a.noTransaksi || a.id || '').localeCompare(String(b.noTransaksi || b.id || '')) * dir;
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

    function getFormState(mode = state.activeMode) {
        const key = mode === 'kas_keluar' ? 'kas_keluar' : 'kas_masuk';
        if (!state.formByMode[key]) state.formByMode[key] = createDefaultFormState();
        const form = state.formByMode[key];
        const S = global.AccountingStore;
        const walletAccounts = typeof S.getCashBankAccounts === 'function' ? S.getCashBankAccounts() : [];

        if (!form.date) form.date = S.todayIso();
        const today = S.todayIso();
        if (form.date > today) form.date = today;

        if (!form.kasAccountCode || !walletAccounts.some(a => a.code === form.kasAccountCode)) {
            form.kasAccountCode = walletAccounts[0]?.code || S.getFirstCashAccountCode?.() || '';
        }
        if (!Array.isArray(form.lines) || form.lines.length === 0) {
            form.lines = [createBlankLine()];
        }
        ensureTrailingBlankLine(form);
        if (!form.timeStr) form.timeStr = formatTimeNow();
        if (!form.user) form.user = getActiveUserLabel();
        if (!form.dept) form.dept = getActiveDeptLabel();
        return form;
    }

    function getFormTotal(form) {
        return (form?.lines || []).reduce((s, l) => s + (Math.max(0, Math.round(Number(l.amount) || 0))), 0);
    }

    function refreshFormTotalsDom(mode = state.activeMode, opts = {}) {
        const S = global.AccountingStore;
        const form = getFormState(mode);
        const total = getFormTotal(form);
        const fmtTotal = S.fmtRp(total);
        const hdrTotal = document.getElementById('kas-hdr-total');
        const ftrTotal = document.getElementById('kas-ftr-total');
        if (hdrTotal) {
            if (!opts.skipHeaderValue && document.activeElement !== hdrTotal) {
                hdrTotal.value = fmtTotal;
            }
            const hdrAmt = opts.skipHeaderValue ? parseMoneyInput(hdrTotal.value) : total;
            hdrTotal.classList.toggle('is-zero', hdrAmt <= 0);
            hdrTotal.classList.toggle('is-positive', hdrAmt > 0);
        }
        if (ftrTotal) {
            ftrTotal.value = fmtTotal;
            ftrTotal.classList.toggle('is-zero', total <= 0);
            ftrTotal.classList.toggle('is-positive', total > 0);
        }
    }

    // =========================================================================
    // RENDER: TAB 1 - DAFTAR KAS MASUK / KAS KELUAR / KAS TRANSFER
    // =========================================================================
    function buildDaftarRowsHtml(rows, mode) {
        const S = global.AccountingStore;
        const esc = S.esc;
        const isTransfer = mode === 'kas_transfer';
        const colSpan = isTransfer ? 10 : 9;
        if (!rows.length) {
            const label = isTransfer ? 'Kas Transfer' : (mode === 'kas_keluar' ? 'Kas Keluar' : 'Kas Masuk');
            return `
                <tr>
                    <td colspan="${colSpan}" class="text-center py-8 text-slate-500 bg-white">
                        Tidak ada data ${label} yang ditemukan. Klik <b>+ Tambah (F9)</b> untuk membuat transaksi baru.
                    </td>
                </tr>
            `;
        }

        return rows.map(j => {
            const tot = (j.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0);
            const isSelected = state.selectedIdByMode[mode] === j.id;
            const rowMode = resolveJournalKasMode(j);
            const canModify = Boolean(!j.isAuto && rowMode);
            const detailTooltip = (j.lines || []).map(l => `${l.accountCode} ${l.accountName}: Rp ${fmtNominalId(l.debit || l.kredit)}`).join(' | ');

            let accountColsHtml = '';
            if (isTransfer) {
                const pair = getTransferAccountPair(j);
                accountColsHtml = `
                    <td class="whitespace-nowrap truncate max-w-[190px]" title="${esc(pair.from.display)}">${esc(pair.from.display)}</td>
                    <td class="whitespace-nowrap truncate max-w-[190px]" title="${esc(pair.to.display)}">${esc(pair.to.display)}</td>
                `;
            } else {
                const cashInfo = getPrimaryCashAccountFromJournal(j, mode);
                const kasDisplay = cashInfo.code ? `${cashInfo.code} - ${cashInfo.name}` : cashInfo.name;
                accountColsHtml = `
                    <td class="whitespace-nowrap truncate max-w-[200px]" title="${esc(kasDisplay)}">${esc(kasDisplay)}</td>
                `;
            }

            return `
                <tr data-kas-id="${esc(j.id)}"
                    onclick="AkuntansiKasTransaksi.selectListRow('${esc(j.id)}')"
                    ondblclick="AkuntansiKasTransaksi.openEditById('${esc(j.id)}')"
                    class="${isSelected ? 'kas-row-selected' : ''} ${canModify ? 'cursor-pointer' : ''}">
                    <td class="text-center font-mono text-[#1B5E20] font-bold">${isSelected ? '&#9654;' : ''}</td>
                    <td class="font-mono font-bold text-[#14532d] whitespace-nowrap" title="${esc(j.noTransaksi || j.id)}">${esc(j.noTransaksi || j.id)}</td>
                    <td class="font-mono whitespace-nowrap">${esc(fmtDisplayDate(j.date))}</td>
                    ${accountColsHtml}
                    <td class="truncate max-w-[260px]" title="${esc(j.description + (detailTooltip ? ' — ' + detailTooltip : ''))}">${esc(j.description || '-')}</td>
                    <td class="text-center font-mono whitespace-nowrap">${esc(j.currency || 'IDR')}</td>
                    <td class="text-right font-mono font-bold tabular-nums whitespace-nowrap text-[#133b22]">${fmtNominalId(tot)}</td>
                    <td class="whitespace-nowrap">${esc(j.user || '-')}</td>
                    <td class="whitespace-nowrap text-slate-600">${esc(j.updatedBy || '-')}</td>
                </tr>
            `;
        }).join('');
    }

    function updateDaftarDomOnly() {
        const mode = state.activeMode;
        if (mode !== 'kas_masuk' && mode !== 'kas_keluar' && mode !== 'kas_transfer') return;
        const tbody = document.getElementById('kas-daftar-tbody');
        if (!tbody) {
            global.AkuntansiModule?.render?.();
            return;
        }
        const { totalModuleCount, rows, totalNominal } = getFilteredListRows(mode);
        if (rows.length > 0 && !rows.some(r => r.id === state.selectedIdByMode[mode])) {
            state.selectedIdByMode[mode] = rows[0].id;
        } else if (rows.length === 0) {
            state.selectedIdByMode[mode] = '';
        }
        tbody.innerHTML = buildDaftarRowsHtml(rows, mode);

        const countEl = document.getElementById('kas-daftar-count');
        const totalEl = document.getElementById('kas-daftar-total');
        const emptyEl = document.getElementById('kas-daftar-empty-flag');
        if (countEl) {
            countEl.textContent = rows.length === totalModuleCount
                ? `${rows.length} Transaksi`
                : `${rows.length} / ${totalModuleCount} Transaksi`;
        }
        if (totalEl) totalEl.textContent = `Rp ${fmtNominalId(totalNominal)}`;
        if (emptyEl) emptyEl.classList.toggle('hidden', rows.length > 0);
        syncDaftarActionButtons(rows);
    }

    function syncDaftarActionButtons(rows) {
        const mode = state.activeMode;
        const sel = (rows || []).find(r => r.id === state.selectedIdByMode[mode]) || null;
        const canModify = Boolean(sel && !sel.isAuto && resolveJournalKasMode(sel));
        const editBtn = document.getElementById('kas-btn-daftar-edit');
        const delBtn = document.getElementById('kas-btn-daftar-delete');
        if (editBtn) {
            editBtn.disabled = !canModify;
            editBtn.classList.toggle('opacity-45', !canModify);
            editBtn.classList.toggle('cursor-not-allowed', !canModify);
        }
        if (delBtn) {
            delBtn.disabled = !canModify;
            delBtn.classList.toggle('opacity-45', !canModify);
            delBtn.classList.toggle('cursor-not-allowed', !canModify);
        }
    }

    function renderDaftarTab(mode) {
        const S = global.AccountingStore;
        const esc = S.esc;
        const isTransfer = mode === 'kas_transfer';
        const isMasuk = mode === 'kas_masuk';
        const moduleLabel = isTransfer ? 'Kas Transfer' : (isMasuk ? 'Kas Masuk' : 'Kas Keluar');
        const f = state.listFilterByMode[mode] || createDefaultListFilter();
        const { totalModuleCount, rows, totalNominal } = getFilteredListRows(mode);

        if (rows.length > 0 && !rows.some(r => r.id === state.selectedIdByMode[mode])) {
            state.selectedIdByMode[mode] = rows[0].id;
        } else if (rows.length === 0) {
            state.selectedIdByMode[mode] = '';
        }
        const selectedRow = rows.find(r => r.id === state.selectedIdByMode[mode]) || null;
        const canModify = Boolean(selectedRow && !selectedRow.isAuto && resolveJournalKasMode(selectedRow));

        return `
            <div class="kas-tab-panel">
                <!-- Filter Atas ala iPOS 5 -->
                <div class="kas-filter-card">
                    <div class="kas-filter-row">
                        <label for="kas-flt-search" class="kas-filter-lbl">Kata Kunci :</label>
                        <input type="text"
                            id="kas-flt-search"
                            value="${esc(f.search)}"
                            oninput="AkuntansiKasTransaksi.setListSearch(this.value)"
                            onkeydown="if(event.key==='Enter'){event.preventDefault();AkuntansiKasTransaksi.applyListSearch();}"
                            placeholder="Cari no transaksi, keterangan, atau akun..."
                            autocomplete="off"
                            class="ipos5-input flex-1 min-w-[200px]">
                        <button type="button"
                            onclick="AkuntansiKasTransaksi.applyListSearch()"
                            title="Cari Transaksi"
                            class="ipos5-btn px-3 inline-flex items-center gap-1.5 border-[#1B5E20]/50 text-[#1B5E20] hover:bg-[#E8F5E9]">
                            <i class="fas fa-search"></i>
                            <span>Cari</span>
                        </button>
                        <button type="button"
                            onclick="AkuntansiKasTransaksi.resetListFilter()"
                            title="Reset Filter"
                            class="ipos5-btn px-3 inline-flex items-center gap-1.5">
                            <i class="fas fa-sync-alt text-red-600"></i>
                            <span>Reset</span>
                        </button>
                    </div>
                    <div class="kas-filter-row justify-between">
                        <div class="flex flex-wrap items-center gap-2">
                            <label for="kas-flt-sortby" class="kas-filter-lbl">Urut berdasar :</label>
                            <select id="kas-flt-sortby"
                                onchange="AkuntansiKasTransaksi.setListSortBy(this.value)"
                                class="ipos5-select w-36">
                                <option value="date" ${f.sortBy === 'date' ? 'selected' : ''}>Tanggal</option>
                                <option value="noTransaksi" ${f.sortBy === 'noTransaksi' ? 'selected' : ''}>No Transaksi</option>
                            </select>
                            <div class="inline-flex items-center gap-0.5" role="group" aria-label="Arah Urutan">
                                <button type="button"
                                    onclick="AkuntansiKasTransaksi.setListSortDir('asc')"
                                    title="Urut Naik (Terlama / A-Z)"
                                    class="kas-sort-btn ${f.sortDir === 'asc' ? 'active' : ''}">
                                    <i class="fas fa-sort-amount-up-alt"></i>
                                </button>
                                <button type="button"
                                    onclick="AkuntansiKasTransaksi.setListSortDir('desc')"
                                    title="Urut Turun (Terbaru / Z-A)"
                                    class="kas-sort-btn ${f.sortDir === 'desc' ? 'active' : ''}">
                                    <i class="fas fa-sort-amount-down"></i>
                                </button>
                            </div>
                            <span class="mx-1 text-slate-300 hidden sm:inline">|</span>
                            <label for="kas-flt-from" class="kas-filter-lbl">Periode :</label>
                            <input type="date"
                                id="kas-flt-from"
                                value="${esc(f.startDate)}"
                                onchange="AkuntansiKasTransaksi.setListDateFrom(this.value)"
                                class="ipos5-input font-mono w-[124px]">
                            <span class="text-[11px] text-slate-600">s/d</span>
                            <input type="date"
                                id="kas-flt-to"
                                value="${esc(f.endDate)}"
                                onchange="AkuntansiKasTransaksi.setListDateTo(this.value)"
                                class="ipos5-input font-mono w-[124px]">
                        </div>
                        <div class="flex items-center gap-3 text-[11px]">
                            <span id="kas-daftar-empty-flag" class="${rows.length > 0 ? 'hidden' : ''} font-bold text-slate-700">
                                Tidak ada data yang ditemukan.
                            </span>
                            <span class="text-slate-600">Total: <b id="kas-daftar-total" class="font-mono tabular-nums text-[#1B5E20]">Rp ${fmtNominalId(totalNominal)}</b></span>
                            <span id="kas-daftar-count" class="font-semibold text-[#1B5E20] tabular-nums">
                                ${rows.length === totalModuleCount ? `${rows.length} Transaksi` : `${rows.length} / ${totalModuleCount} Transaksi`}
                            </span>
                        </div>
                    </div>
                </div>

                <!-- Tabel Riwayat (Header Hijau Tua #1B5E20) -->
                <div id="kas-daftar-grid-wrap" tabindex="0" class="ipos5-table-box kas-grid-box" aria-label="Tabel Daftar ${moduleLabel}">
                    <table class="ipos5-table kas-ipos5-table">
                        <thead>
                            <tr>
                                <th class="w-7 text-center"></th>
                                <th class="w-36 text-left">No Transaksi</th>
                                <th class="w-24 text-left">Tanggal</th>
                                ${isTransfer ? `
                                    <th class="w-44 text-left">Trf dari Akun</th>
                                    <th class="w-44 text-left">Trf ke Akun</th>
                                ` : `
                                    <th class="w-48 text-left">${isMasuk ? 'Masuk ke Akun' : 'Keluar dari Akun'}</th>
                                `}
                                <th class="text-left">Keterangan</th>
                                <th class="w-20 text-center">Mata Uang</th>
                                <th class="w-32 text-right">Jumlah</th>
                                <th class="w-24 text-left">User Buat</th>
                                <th class="w-24 text-left">User Ubah</th>
                            </tr>
                        </thead>
                        <tbody id="kas-daftar-tbody">
                            ${buildDaftarRowsHtml(rows, mode)}
                        </tbody>
                    </table>
                </div>

                <!-- Footer Dock Daftar -->
                <div class="kas-footer-dock">
                    <div class="kas-bottom-bar">
                        <div class="kas-bottom-actions">
                            <div class="inline-flex items-center gap-1 mr-1">
                                <button type="button"
                                    onclick="AkuntansiKasTransaksi.moveListSelection(-1)"
                                    title="Baris Sebelumnya"
                                    class="kas-nav-btn">
                                    <i class="fas fa-caret-left"></i>
                                </button>
                                <button type="button"
                                    onclick="AkuntansiKasTransaksi.moveListSelection(1)"
                                    title="Baris Berikutnya"
                                    class="kas-nav-btn">
                                    <i class="fas fa-caret-right"></i>
                                </button>
                            </div>
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.openNewForm()"
                                class="kas-action-btn kas-action-primary">
                                <i class="fas fa-plus-circle"></i>
                                <span>+ Tambah (F9)</span>
                            </button>
                            <button type="button"
                                id="kas-btn-daftar-edit"
                                onclick="AkuntansiKasTransaksi.editSelectedRow()"
                                ${canModify ? '' : 'disabled'}
                                class="kas-action-btn kas-action-secondary ${canModify ? '' : 'opacity-45 cursor-not-allowed'}">
                                <i class="fas fa-edit text-[#1B5E20]"></i>
                                <span>Edit (F11)</span>
                            </button>
                            <button type="button"
                                id="kas-btn-daftar-delete"
                                onclick="AkuntansiKasTransaksi.deleteSelectedRow()"
                                ${canModify ? '' : 'disabled'}
                                class="kas-action-btn kas-action-danger ${canModify ? '' : 'opacity-45 cursor-not-allowed'}">
                                <i class="fas fa-minus-circle text-red-600"></i>
                                <span>Hapus (F12)</span>
                            </button>
                        </div>
                        <div class="kas-bottom-right">
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.closePage()"
                                class="ipos-btn px-4 py-1 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                                <i class="ipos-close-icon" aria-hidden="true"></i>
                                <span>Tutup</span>
                            </button>
                        </div>
                    </div>
                    <div class="kas-shortcut-hint">
                        <span><b>[F9]</b> : Baru</span>
                        <span><b>[F11]</b> : Edit</span>
                        <span><b>[F12]</b> : Hapus</span>
                        <span><b>[F5]</b> : Kata Kunci</span>
                        <span><b>[F6]</b> : Grid</span>
                        <span><b>[&uarr;/&darr;]</b> : Pilih Baris</span>
                        <span><b>[CTRL+END]</b> : Keluar</span>
                    </div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // RENDER: TAB 2 - TAMBAH / EDIT KAS MASUK & KAS KELUAR (MULTI-BARIS)
    // =========================================================================
    function buildDetailRowHtml(form, idx) {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const ln = form.lines[idx] || createBlankLine();
        const isActive = form.activeLineIdx === idx;
        const isTrailingBlank = isTrailingBlankRow(form, idx);
        const indicator = isTrailingBlank ? '&#9998;' : (isActive ? '&#9654;' : '');
        const noLabel = isTrailingBlank ? '' : String(idx + 1);

        return `
            <tr data-line-idx="${idx}"
                onclick="AkuntansiKasTransaksi.setActiveLine(${idx})"
                class="${isActive ? 'kas-detail-row-active' : ''}">
                <td tabindex="0"
                    onfocus="AkuntansiKasTransaksi.setActiveLine(${idx}, true)"
                    onkeydown="AkuntansiKasTransaksi.onLineKeyDown(event, ${idx}, 'row')">
                    <div class="kas-ind-cell" title="${isTrailingBlank ? 'Baris baru otomatis' : 'Baris aktif'}">${indicator}</div>
                </td>
                <td tabindex="0"
                    onfocus="AkuntansiKasTransaksi.setActiveLine(${idx}, true)"
                    onkeydown="AkuntansiKasTransaksi.onLineKeyDown(event, ${idx}, 'row')">
                    <div class="kas-no-cell">${noLabel}</div>
                </td>
                <td>
                    <div class="kas-cell-code-wrap">
                        <input type="text"
                            id="kas-line-code-${idx}"
                            value="${esc(ln.accountCode)}"
                            onfocus="AkuntansiKasTransaksi.setActiveLine(${idx}, true)"
                            oninput="AkuntansiKasTransaksi.onLineCodeInput(${idx}, this.value)"
                            onblur="AkuntansiKasTransaksi.onLineCodeBlur(${idx}, this.value)"
                            onkeydown="AkuntansiKasTransaksi.onLineKeyDown(event, ${idx}, 'code')"
                            autocomplete="off"
                            class="kas-cell-input uppercase font-mono">
                        <button type="button"
                            tabindex="-1"
                            onclick="event.stopPropagation(); AkuntansiKasTransaksi.openCoaPicker(${idx})"
                            title="Pilih Kode Akun (F3)"
                            class="kas-cell-lookup-btn">&#9662;</button>
                    </div>
                </td>
                <td>
                    <input type="text"
                        id="kas-line-name-${idx}"
                        value="${esc(ln.accountName)}"
                        readonly
                        tabindex="-1"
                        onfocus="AkuntansiKasTransaksi.setActiveLine(${idx}, true)"
                        onkeydown="AkuntansiKasTransaksi.onLineKeyDown(event, ${idx}, 'row')"
                        class="kas-cell-input">
                </td>
                <td>
                    <input type="text"
                        id="kas-line-memo-${idx}"
                        value="${esc(ln.memo)}"
                        onfocus="AkuntansiKasTransaksi.setActiveLine(${idx}, true)"
                        oninput="AkuntansiKasTransaksi.onLineMemoInput(${idx}, this.value)"
                        onkeydown="AkuntansiKasTransaksi.onLineKeyDown(event, ${idx}, 'memo')"
                        class="kas-cell-input">
                </td>
                <td>
                    <input type="text"
                        id="kas-line-amount-${idx}"
                        inputmode="numeric"
                        data-money
                        autocomplete="off"
                        value="${ln.amount > 0 ? esc(fmtRp(ln.amount)) : ''}"
                        onfocus="AkuntansiKasTransaksi.setActiveLine(${idx}, true); this.select?.();"
                        oninput="AkuntansiKasTransaksi.onLineAmountInput(${idx}, this.value)"
                        onblur="AkuntansiKasTransaksi.onLineAmountBlur(${idx}, this)"
                        onkeydown="AkuntansiKasTransaksi.onLineKeyDown(event, ${idx}, 'amount')"
                        class="kas-cell-input text-right font-mono font-semibold tabular-nums">
                </td>
            </tr>
        `;
    }

    function renderTambahTab(mode) {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const isMasuk = mode === 'kas_masuk';
        const today = S.todayIso();
        const form = getFormState(mode);
        const coa = S.getCoaList().filter(a => !a.isHeader);
        const walletAccounts = typeof S.getCashBankAccounts === 'function'
            ? S.getCashBankAccounts()
            : coa.filter(a => S.isCashBankCoaAccount?.(a));
        const selectedWalletBalance = form.kasAccountCode ? S.getAccountCurrentBalance(form.kasAccountCode) : 0;
        const total = getFormTotal(form);
        const isEditing = Boolean(form.editId);

        return `
            <div class="kas-tab-panel">
                ${isEditing ? `
                    <div class="mx-2 mt-1.5 bg-amber-50 border border-amber-300 rounded-[2px] px-2.5 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950 shrink-0">
                        <span>
                            <i class="fas fa-edit mr-1 text-amber-700"></i>
                            <b>Mode Edit (${esc(form.noTransaksi)})</b> — Perubahan akan memperbarui jurnal &amp; saldo akun Kas/Bank secara otomatis.
                        </span>
                    </div>
                ` : ''}

                <!-- Header Form 3-Kolom Sejajar ala iPOS 5 -->
                <div class="kas-form-header-card">
                    <div class="kas-form-hdr-grid">
                        <!-- Kiri: No Transaksi & Tanggal -->
                        <div class="kas-hdr-col">
                            <div class="kas-hdr-field-row">
                                <label for="kas-frm-no" class="kas-hdr-lbl kas-hdr-lbl-left">No Transaksi :</label>
                                <input type="text"
                                    id="kas-frm-no"
                                    value="${esc(form.noTransaksi || 'Auto')}"
                                    readonly
                                    class="kas-hdr-input font-mono font-semibold flex-1 min-w-0">
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-frm-date" class="kas-hdr-lbl kas-hdr-lbl-left">Tanggal :</label>
                                <input type="date"
                                    id="kas-frm-date"
                                    value="${esc(form.date || today)}"
                                    max="${esc(today)}"
                                    onchange="AkuntansiKasTransaksi.setFormDate(this.value)"
                                    class="kas-hdr-input font-mono flex-1 min-w-0"
                                    title="Maksimal tanggal hari ini (${esc(fmtDisplayDate(today))})">
                            </div>
                        </div>

                        <!-- Tengah: Akun Kas + Kotak Saldo, Jumlah, Keterangan -->
                        <div class="kas-hdr-col kas-hdr-col-mid">
                            <div class="kas-hdr-field-row">
                                <label for="kas-frm-wallet" class="kas-hdr-lbl">${isMasuk ? 'Masuk ke Akun :' : 'Keluar dari Akun :'}</label>
                                <div class="flex flex-1 items-center gap-1.5 min-w-0">
                                    <select id="kas-frm-wallet"
                                        onchange="AkuntansiKasTransaksi.setFormKasAccount(this.value)"
                                        class="kas-hdr-select font-semibold flex-1 min-w-[140px]">
                                        ${walletAccounts.map(a => `
                                            <option value="${esc(a.code)}" ${form.kasAccountCode === a.code ? 'selected' : ''}>
                                                ${esc(a.code)} - ${esc(a.name)}
                                            </option>
                                        `).join('')}
                                    </select>
                                    <input type="text"
                                        id="kas-hdr-wallet-bal"
                                        value="${esc(fmtNominalId(selectedWalletBalance))}"
                                        readonly
                                        title="Saldo akun saat ini"
                                        class="kas-hdr-input kas-wallet-bal-box font-mono tabular-nums text-right w-28 shrink-0">
                                </div>
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-hdr-total" class="kas-hdr-lbl font-bold">Jumlah :</label>
                                <input type="text"
                                    id="kas-hdr-total"
                                    inputmode="numeric"
                                    data-money
                                    autocomplete="off"
                                    value="${total > 0 ? esc(fmtRp(total)) : '0'}"
                                    onfocus="this.select?.();"
                                    oninput="AkuntansiKasTransaksi.onHeaderAmountInput(this.value)"
                                    onblur="AkuntansiKasTransaksi.onHeaderAmountBlur(this)"
                                    onkeydown="AkuntansiKasTransaksi.onHeaderAmountKeyDown(event)"
                                    class="kas-hdr-input font-mono font-bold tabular-nums text-right w-40 kas-total-box ${total > 0 ? 'is-positive' : 'is-zero'}">
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-frm-note" class="kas-hdr-lbl">Keterangan :</label>
                                <input type="text"
                                    id="kas-frm-note"
                                    value="${esc(form.note)}"
                                    oninput="AkuntansiKasTransaksi.setFormNote(this.value)"
                                    placeholder="${isMasuk ? 'Keterangan umum kas masuk...' : 'Keterangan umum kas keluar...'}"
                                    class="kas-hdr-input flex-1 min-w-0">
                            </div>
                        </div>

                        <!-- Kanan: Jam, User, Dept -->
                        <div class="kas-hdr-col kas-hdr-col-right">
                            <div class="kas-hdr-field-row">
                                <label for="kas-hdr-jam" class="kas-hdr-lbl-sm">Jam :</label>
                                <input type="text"
                                    id="kas-hdr-jam"
                                    value="${esc(form.timeStr || formatTimeNow())}"
                                    readonly
                                    class="kas-hdr-input font-mono text-center flex-1 min-w-0">
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-hdr-user" class="kas-hdr-lbl-sm">User :</label>
                                <input type="text"
                                    id="kas-hdr-user"
                                    value="${esc(form.user || getActiveUserLabel())}"
                                    readonly
                                    class="kas-hdr-input font-mono flex-1 min-w-0">
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-hdr-dept" class="kas-hdr-lbl-sm">Dept. :</label>
                                <input type="text"
                                    id="kas-hdr-dept"
                                    value="${esc(form.dept || getActiveDeptLabel())}"
                                    readonly
                                    class="kas-hdr-input font-mono flex-1 min-w-0">
                            </div>
                        </div>
                    </div>

                    <div class="kas-detail-section-title">
                        ${isMasuk ? 'Dari Dana :' : 'Untuk Keperluan :'}
                    </div>
                </div>

                <!-- DataGrid Detail Multi-Baris Datar (Tanpa Kolom dalam Kolom) -->
                <div class="kas-detail-grid-wrap" id="kas-detail-grid-wrap">
                    <table class="kas-detail-table">
                        <colgroup>
                            <col style="width: 24px;">
                            <col style="width: 34px;">
                            <col style="width: 150px;">
                            <col style="width: 230px;">
                            <col>
                            <col style="width: 130px;">
                        </colgroup>
                        <thead>
                            <tr>
                                <th style="width: 24px;" class="text-center"></th>
                                <th style="width: 34px;" class="text-center">No</th>
                                <th style="width: 150px;" class="text-left">Kode Akun</th>
                                <th style="width: 230px;" class="text-left">Nama Akun</th>
                                <th class="text-left">Keterangan Rincian</th>
                                <th style="width: 130px;" class="text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody id="kas-detail-tbody">
                            ${form.lines.map((_, idx) => buildDetailRowHtml(form, idx)).join('')}
                        </tbody>
                    </table>
                </div>

                <!-- Footer Divider & Tombol Aksi Utama -->
                <div class="kas-footer-dock">
                    <div class="kas-detail-summary-bar">
                        <div class="flex items-center">
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.deleteActiveDetailLine()"
                                title="Hapus baris detail aktif (Del)"
                                class="kas-hapus-detail-btn">
                                <span class="text-red-600 font-bold">&#10005;</span>
                                <span>Hapus Detail</span>
                            </button>
                        </div>
                        <div class="flex items-center gap-2">
                            <label for="kas-ftr-total" class="font-bold text-[#14532d]">Total (IDR) :</label>
                            <input type="text"
                                id="kas-ftr-total"
                                value="${esc(fmtRp(total))}"
                                readonly
                                class="kas-hdr-input font-mono font-bold tabular-nums text-right w-36 kas-total-box ${total > 0 ? 'is-positive' : 'is-zero'}">
                        </div>
                    </div>

                    <div class="kas-bottom-bar">
                        <div class="kas-bottom-actions">
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.resetFormToNew()"
                                class="kas-action-btn kas-action-secondary">
                                <i class="fas fa-plus-circle text-[#1B5E20]"></i>
                                <span>+ Tambah</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.saveCurrentDoc()"
                                ${state.busy ? 'disabled' : ''}
                                class="kas-action-btn kas-action-primary">
                                <i class="fas fa-save text-[#fbbf24]"></i>
                                <span>${state.busy ? 'Menyimpan...' : 'Simpan (F11)'}</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.cancelCurrentForm()"
                                class="kas-action-btn kas-action-secondary">
                                <i class="fas fa-undo-alt text-red-600"></i>
                                <span>Batal</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.printCurrentDoc()"
                                class="kas-action-btn kas-action-secondary">
                                <i class="fas fa-print text-[#1B5E20]"></i>
                                <span>Cetak</span>
                            </button>
                        </div>
                        <div class="kas-bottom-right">
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.closePage()"
                                class="ipos-btn px-4 py-1 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                                <i class="ipos-close-icon" aria-hidden="true"></i>
                                <span>Tutup</span>
                            </button>
                        </div>
                    </div>

                    <div class="kas-shortcut-hint">
                        <span><b>[Enter]</b> : Kolom Berikutnya</span>
                        <span><b>[&uarr;/&darr;]</b> : Pindah Baris</span>
                        <span><b>[F3]</b> : Cari Kode Akun</span>
                        <span><b>[Del]</b> : Hapus Detail</span>
                        <span><b>[F11]</b> : Simpan</span>
                        <span><b>[CTRL+END]</b> : Tutup</span>
                    </div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // RENDER: COA PICKER MODAL & DELETE CONFIRMATION MODAL
    // =========================================================================
    function renderCoaPickerModal() {
        if (!state.coaPicker.open) return '';
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const mode = state.activeMode;
        const form = getFormState(mode);
        const excludeCode = String(form.kasAccountCode || '').trim().toUpperCase();
        const q = String(state.coaPicker.search || '').trim().toLowerCase();
        const cat = state.coaPicker.category || 'ALL';

        const list = S.getCoaList().filter(a => {
            if (!a || a.isHeader) return false;
            if (String(a.code || '').trim().toUpperCase() === excludeCode) return false;
            if (cat !== 'ALL' && String(a.type || '').toUpperCase() !== cat) return false;
            if (q && !`${a.code} ${a.name} ${a.type}`.toLowerCase().includes(q)) return false;
            return true;
        });

        const cats = ['ALL', 'AKTIVA', 'KEWAJIBAN', 'MODAL', 'PENDAPATAN', 'HPP', 'BIAYA'];

        return `
            <div class="ipos5-modal-backdrop" style="z-index: 62;" onclick="if(event.target===this)AkuntansiKasTransaksi.closeCoaPicker()">
                <div class="ipos5-modal-card w-full max-w-2xl flex flex-col max-h-[82vh]">
                    <div class="ipos5-modal-head" style="background:#1B5E20;">
                        <span><i class="fas fa-sitemap mr-1.5"></i>Pilih Akun Perkiraan (COA)</span>
                        <button type="button" onclick="AkuntansiKasTransaksi.closeCoaPicker()" class="text-white hover:text-amber-200 font-bold px-1 cursor-pointer">&times;</button>
                    </div>
                    <div class="p-2.5 bg-[#F4F9F6] border-b border-[#D1E2D8] space-y-2 shrink-0">
                        <div class="flex flex-wrap items-center gap-2">
                            <div class="relative flex-1 min-w-[200px]">
                                <i class="fas fa-search text-[#1B5E20]/70 text-[10px] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                                <input type="text"
                                    id="kas-coa-picker-search"
                                    value="${esc(state.coaPicker.search)}"
                                    oninput="AkuntansiKasTransaksi.setCoaPickerSearch(this.value)"
                                    onkeydown="if(event.key==='Enter'){event.preventDefault();AkuntansiKasTransaksi.pickFirstFilteredCoa();}"
                                    placeholder="Ketik kode atau nama akun..."
                                    autocomplete="off"
                                    class="ipos5-input w-full pl-6">
                            </div>
                        </div>
                        <div class="flex flex-wrap items-center gap-1">
                            ${cats.map(c => `
                                <button type="button"
                                    onclick="AkuntansiKasTransaksi.setCoaPickerCat('${c}')"
                                    class="px-2 py-0.5 text-[10.5px] font-semibold rounded-[2px] border cursor-pointer ${cat === c
                                        ? 'bg-[#1B5E20] text-white border-[#14532d]'
                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-[#E8F5E9] hover:text-[#1B5E20]'}">
                                    ${c === 'ALL' ? 'Semua' : c}
                                </button>
                            `).join('')}
                        </div>
                    </div>
                    <div class="overflow-auto flex-1 bg-white">
                        <table class="ipos5-table kas-ipos5-table">
                            <thead>
                                <tr>
                                    <th class="w-28 text-left">Kode Akun</th>
                                    <th class="text-left">Nama Perkiraan</th>
                                    <th class="w-28 text-left">Kelompok</th>
                                    <th class="w-32 text-right">Saldo Saat Ini</th>
                                    <th class="w-20 text-center">Pilih</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${list.length ? list.map(a => `
                                    <tr ondblclick="AkuntansiKasTransaksi.selectCoaForLine('${esc(a.code)}')"
                                        onclick="AkuntansiKasTransaksi.selectCoaForLine('${esc(a.code)}')"
                                        class="cursor-pointer">
                                        <td class="font-mono font-bold text-[#14532d]">${esc(a.code)}</td>
                                        <td class="font-semibold text-slate-800">${esc(a.name)}</td>
                                        <td class="text-slate-600">${esc(a.type)}</td>
                                        <td class="text-right font-mono tabular-nums">${fmtRp(S.getAccountCurrentBalance(a.code))}</td>
                                        <td class="text-center">
                                            <button type="button"
                                                onclick="event.stopPropagation(); AkuntansiKasTransaksi.selectCoaForLine('${esc(a.code)}')"
                                                class="ipos5-btn-xs bg-[#E8F5E9] border-[#1B5E20]/50 text-[#1B5E20] font-bold">
                                                Pilih
                                            </button>
                                        </td>
                                    </tr>
                                `).join('') : `
                                    <tr><td colspan="5" class="text-center py-6 text-slate-500">Tidak ada perkiraan yang cocok.</td></tr>
                                `}
                            </tbody>
                        </table>
                    </div>
                    <div class="p-2 bg-[#F4F9F6] border-t border-[#D1E2D8] flex justify-end shrink-0">
                        <button type="button" onclick="AkuntansiKasTransaksi.closeCoaPicker()" class="ipos5-btn px-3">Tutup</button>
                    </div>
                </div>
            </div>
        `;
    }

    function renderDeleteModal() {
        if (!state.pendingDeleteId) return '';
        const S = global.AccountingStore;
        const esc = S.esc;
        const rec = S.getAllJournals({ category: 'KAS' }).find(j => j.id === state.pendingDeleteId);
        if (!rec) return '';
        const tot = (rec.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0);

        return `
            <div class="ipos5-modal-backdrop" style="z-index: 64;" onclick="if(event.target===this)AkuntansiKasTransaksi.closeDeleteModal()">
                <div class="ipos5-modal-card w-full max-w-md">
                    <div class="ipos5-modal-head bg-red-800">
                        <span><i class="fas fa-trash-alt mr-1.5"></i>Hapus Transaksi Kas</span>
                        <button type="button" onclick="AkuntansiKasTransaksi.closeDeleteModal()" class="text-white hover:text-amber-200 font-bold px-1 cursor-pointer">&times;</button>
                    </div>
                    <div class="p-3 space-y-2.5 text-[11px]">
                        <div class="bg-red-50 border border-red-200 rounded-[2px] p-2 text-red-900">
                            Mutasi saldo sumber dana, entri di <b>Daftar Jurnal</b>, dan <b>Buku Besar</b> untuk transaksi ini akan di-reversal otomatis agar tetap sinkron tanpa selisih.
                        </div>
                        <div class="bg-white border border-slate-200 rounded-[2px] p-2 space-y-1">
                            <div class="flex justify-between gap-2"><span class="text-slate-500">No. Transaksi:</span><b class="font-mono text-[#14532d]">${esc(rec.noTransaksi || rec.id)}</b></div>
                            <div class="flex justify-between gap-2"><span class="text-slate-500">Tanggal:</span><span class="font-mono">${esc(fmtDisplayDate(rec.date))}</span></div>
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

    // =========================================================================
    // RENDER: TAB 2 - TAMBAH / EDIT KAS TRANSFER (MUTASI KAS ALA iPOS 5)
    // =========================================================================
    function getTransferFormState() {
        const S = global.AccountingStore;
        const walletAccounts = typeof S.getCashBankAccounts === 'function' ? S.getCashBankAccounts() : [];
        const t = state.transfer;
        const today = S.todayIso();

        if (!t.noTransaksi) t.noTransaksi = t.editNoTransaksi || 'Auto';
        if (!t.date) t.date = today;
        if (t.date > today) t.date = today;

        if (!t.kasAccountCode || !walletAccounts.some(a => a.code === t.kasAccountCode)) {
            t.kasAccountCode = walletAccounts[0]?.code || S.getFirstCashAccountCode?.() || '';
        }
        if (!t.transferToCode || !walletAccounts.some(a => a.code === t.transferToCode) || (!t.editId && t.transferToCode === t.kasAccountCode && walletAccounts.length > 1)) {
            t.transferToCode = (walletAccounts.find(a => a.code !== t.kasAccountCode) || walletAccounts[0])?.code || '';
        }
        if (!t.timeStr) t.timeStr = formatTimeNow();
        if (!t.user) t.user = getActiveUserLabel();
        if (!t.dept) t.dept = getActiveDeptLabel();
        return t;
    }

    function renderTransferTambahTab() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const fmtRp = S.fmtRp;
        const today = S.todayIso();
        const coa = S.getCoaList().filter(a => !a.isHeader);
        const walletAccounts = typeof S.getCashBankAccounts === 'function'
            ? S.getCashBankAccounts()
            : coa.filter(a => S.isCashBankCoaAccount?.(a));
        const tState = getTransferFormState();
        const fromBalance = tState.kasAccountCode ? S.getAccountCurrentBalance(tState.kasAccountCode) : 0;
        const toBalance = tState.transferToCode ? S.getAccountCurrentBalance(tState.transferToCode) : 0;
        const amt = parseMoneyInput(tState.amount);
        const isEditing = Boolean(tState.editId);

        return `
            <div class="kas-tab-panel">
                ${isEditing ? `
                    <div class="mx-2 mt-1.5 bg-amber-50 border border-amber-300 rounded-[2px] px-2.5 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950 shrink-0">
                        <span>
                            <i class="fas fa-edit mr-1 text-amber-700"></i>
                            <b>Mode Edit (${esc(tState.noTransaksi || tState.editNoTransaksi)})</b> — Perubahan akan memperbarui jurnal &amp; saldo akun Kas/Bank asal &amp; tujuan secara otomatis.
                        </span>
                    </div>
                ` : ''}

                <div class="kas-trf-form-body">
                    <div class="kas-trf-layout">
                        <!-- Kiri: No Transaksi, Tanggal, Dari Akun + Saldo, Transfer Ke + Saldo, Jumlah, Keterangan -->
                        <div class="kas-trf-left">
                            <div class="kas-hdr-field-row">
                                <label for="kas-trf-no" class="kas-trf-lbl">No Transaksi :</label>
                                <input type="text"
                                    id="kas-trf-no"
                                    value="${esc(tState.noTransaksi || 'Auto')}"
                                    readonly
                                    class="kas-hdr-input font-mono font-semibold w-44">
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-trf-date" class="kas-trf-lbl">Tanggal :</label>
                                <input type="date"
                                    id="kas-trf-date"
                                    value="${esc(tState.date || today)}"
                                    max="${esc(today)}"
                                    onchange="AkuntansiKasTransaksi.setTransferDate(this.value)"
                                    onkeydown="if(event.key==='Enter'){event.preventDefault();document.getElementById('kas-trf-from')?.focus?.();}"
                                    title="Maksimal tanggal hari ini (${esc(fmtDisplayDate(today))})"
                                    class="kas-hdr-input font-mono w-44">
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-trf-from" class="kas-trf-lbl">Dari Akun :</label>
                                <div class="flex flex-1 items-center gap-1.5 min-w-0">
                                    <select id="kas-trf-from"
                                        onchange="AkuntansiKasTransaksi.setTransferFrom(this.value)"
                                        onkeydown="if(event.key==='Enter'){event.preventDefault();document.getElementById('kas-trf-to')?.focus?.();}"
                                        class="kas-hdr-select font-semibold flex-1 min-w-[160px]">
                                        ${walletAccounts.map(a => `
                                            <option value="${esc(a.code)}" ${tState.kasAccountCode === a.code ? 'selected' : ''}>
                                                ${esc(a.code)} - ${esc(a.name)}
                                            </option>
                                        `).join('')}
                                    </select>
                                    <input type="text"
                                        id="kas-trf-from-bal"
                                        value="${esc(fmtNominalId(fromBalance))}"
                                        readonly
                                        title="Saldo akun asal saat ini"
                                        class="kas-hdr-input kas-wallet-bal-box font-mono tabular-nums text-right w-32 shrink-0">
                                </div>
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-trf-to" class="kas-trf-lbl">Transfer Ke :</label>
                                <div class="flex flex-1 items-center gap-1.5 min-w-0">
                                    <select id="kas-trf-to"
                                        onchange="AkuntansiKasTransaksi.setTransferTo(this.value)"
                                        onkeydown="if(event.key==='Enter'){event.preventDefault();var a=document.getElementById('kas-trf-amount');a?.focus?.();a?.select?.();}"
                                        class="kas-hdr-select font-semibold flex-1 min-w-[160px]">
                                        ${walletAccounts.map(a => `
                                            <option value="${esc(a.code)}" ${tState.transferToCode === a.code ? 'selected' : ''}>
                                                ${esc(a.code)} - ${esc(a.name)}
                                            </option>
                                        `).join('')}
                                    </select>
                                    <input type="text"
                                        id="kas-trf-to-bal"
                                        value="${esc(fmtNominalId(toBalance))}"
                                        readonly
                                        title="Saldo akun tujuan saat ini"
                                        class="kas-hdr-input kas-wallet-bal-box font-mono tabular-nums text-right w-32 shrink-0">
                                </div>
                            </div>
                            <div class="kas-hdr-field-row pt-1">
                                <label for="kas-trf-amount" class="kas-trf-lbl font-bold">Jumlah (Rp) :</label>
                                <input type="text"
                                    id="kas-trf-amount"
                                    inputmode="numeric"
                                    data-money
                                    data-min="1"
                                    autocomplete="off"
                                    value="${amt > 0 ? esc(fmtRp(amt)) : '0'}"
                                    onfocus="this.select?.();"
                                    oninput="AkuntansiKasTransaksi.setTransferAmount(this.value)"
                                    onblur="AkuntansiKasTransaksi.onTransferAmountBlur(this)"
                                    onkeydown="if(event.key==='Enter'){event.preventDefault();document.getElementById('kas-trf-note')?.focus?.();}"
                                    class="kas-hdr-input font-mono font-bold tabular-nums text-right w-44 kas-total-box ${amt > 0 ? 'is-positive' : 'is-zero'}">
                            </div>
                            <div class="flex items-start gap-1.5 pt-1 min-w-0">
                                <label for="kas-trf-note" class="kas-trf-lbl kas-trf-lbl-top">Keterangan :</label>
                                <textarea id="kas-trf-note"
                                    rows="3"
                                    oninput="AkuntansiKasTransaksi.setTransferNote(this.value)"
                                    placeholder="Contoh: Setoran kas laci toko ke rekening bank / top up saldo server..."
                                    class="kas-trf-textarea flex-1 min-w-0">${esc(tState.note)}</textarea>
                            </div>
                        </div>

                        <!-- Kanan: Jam, User, Dept/Gudang -->
                        <div class="kas-trf-right">
                            <div class="kas-hdr-field-row">
                                <label for="kas-trf-jam" class="kas-hdr-lbl-sm">Jam :</label>
                                <input type="text"
                                    id="kas-trf-jam"
                                    value="${esc(tState.timeStr || formatTimeNow())}"
                                    readonly
                                    class="kas-hdr-input font-mono text-center flex-1 min-w-0">
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-trf-user" class="kas-hdr-lbl-sm">User :</label>
                                <input type="text"
                                    id="kas-trf-user"
                                    value="${esc(tState.user || getActiveUserLabel())}"
                                    readonly
                                    class="kas-hdr-input font-mono flex-1 min-w-0">
                            </div>
                            <div class="kas-hdr-field-row">
                                <label for="kas-trf-dept" class="kas-hdr-lbl-sm">Dept. :</label>
                                <input type="text"
                                    id="kas-trf-dept"
                                    value="${esc(tState.dept || getActiveDeptLabel())}"
                                    readonly
                                    class="kas-hdr-input font-mono flex-1 min-w-0">
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Bar Tombol Bawah (Docked) -->
                <div class="kas-footer-dock">
                    <div class="kas-bottom-bar">
                        <div class="kas-bottom-actions">
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.resetTransferFormToNew()"
                                class="kas-action-btn kas-action-secondary">
                                <i class="fas fa-plus-circle text-[#1B5E20]"></i>
                                <span>+ Tambah</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.saveTransferDoc()"
                                ${state.busy ? 'disabled' : ''}
                                class="kas-action-btn kas-action-primary">
                                <i class="fas fa-save text-[#fbbf24]"></i>
                                <span>${state.busy ? 'Menyimpan...' : 'Simpan (F11)'}</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.cancelTransferForm()"
                                class="kas-action-btn kas-action-secondary">
                                <i class="fas fa-undo-alt text-red-600"></i>
                                <span>Batal</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.printTransferDoc()"
                                class="kas-action-btn kas-action-secondary">
                                <i class="fas fa-print text-[#1B5E20]"></i>
                                <span>Cetak</span>
                            </button>
                        </div>
                        <div class="kas-bottom-right">
                            <button type="button"
                                onclick="AkuntansiKasTransaksi.closePage()"
                                class="ipos-btn px-4 py-1 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                                <i class="ipos-close-icon" aria-hidden="true"></i>
                                <span>Tutup</span>
                            </button>
                        </div>
                    </div>
                    <div class="kas-shortcut-hint">
                        <span><b>[Enter]</b> : Kolom Berikutnya</span>
                        <span><b>[F11]</b> : Simpan</span>
                        <span><b>[CTRL+END]</b> : Tutup</span>
                    </div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // MAIN RENDER (NAVIGASI 2 TAB PER MODUL ALA iPOS 5)
    // =========================================================================
    function render(mode = 'kas_masuk') {
        ensureKeyListener();
        if (mode === 'tambah_kas_masuk' || mode === 'tambah_kas_keluar' || mode === 'tambah_kas_transfer') {
            ensureLiveClock();
        } else {
            stopLiveClock();
        }

        if (mode === 'kas_transfer' || mode === 'tambah_kas_transfer') {
            const isTambahTransfer = mode === 'tambah_kas_transfer';
            state.activeMode = 'kas_transfer';
            state.subTabByMode.kas_transfer = isTambahTransfer ? 'tambah' : 'daftar';
            return `
                <div class="kas-ipos5-shell">
                    ${isTambahTransfer ? renderTransferTambahTab() : renderDaftarTab('kas_transfer')}
                    ${renderDeleteModal()}
                </div>
            `;
        }

        const isTambahView = mode === 'tambah_kas_masuk' || mode === 'tambah_kas_keluar';
        const baseMode = (mode === 'kas_keluar' || mode === 'tambah_kas_keluar') ? 'kas_keluar' : 'kas_masuk';
        state.activeMode = baseMode;
        state.subTabByMode[baseMode] = isTambahView ? 'tambah' : 'daftar';

        return `
            <div class="kas-ipos5-shell">
                ${isTambahView ? renderTambahTab(baseMode) : renderDaftarTab(baseMode)}
                ${renderCoaPickerModal()}
                ${renderDeleteModal()}
            </div>
        `;
    }

    // =========================================================================
    // INTERACTIONS & HANDLERS
    // =========================================================================
    function setSubTab(subTab) {
        const mode = state.activeMode;
        if (mode !== 'kas_masuk' && mode !== 'kas_keluar' && mode !== 'kas_transfer') return;
        const targetTab = subTab === 'tambah'
            ? (mode === 'kas_transfer' ? 'tambah_kas_transfer' : (mode === 'kas_keluar' ? 'tambah_kas_keluar' : 'tambah_kas_masuk'))
            : mode;
        state.subTabByMode[mode] = subTab === 'tambah' ? 'tambah' : 'daftar';
        if (global.AkuntansiModule?.setTab) {
            global.AkuntansiModule.setTab(targetTab);
        } else {
            global.AkuntansiModule?.render?.();
        }
    }

    function openNewForm() {
        if (state.activeMode === 'kas_transfer') {
            openNewTransferForm();
            return;
        }
        const mode = state.activeMode === 'kas_keluar' ? 'kas_keluar' : 'kas_masuk';
        const prevKas = state.formByMode[mode]?.kasAccountCode || '';
        state.formByMode[mode] = createDefaultFormState();
        state.formByMode[mode].date = global.AccountingStore.todayIso();
        state.formByMode[mode].kasAccountCode = prevKas;
        state.formByMode[mode].timeStr = formatTimeNow();
        state.formByMode[mode].user = getActiveUserLabel();
        state.formByMode[mode].dept = getActiveDeptLabel();
        ensureTrailingBlankLine(state.formByMode[mode]);
        state.subTabByMode[mode] = 'tambah';
        const targetTab = mode === 'kas_keluar' ? 'tambah_kas_keluar' : 'tambah_kas_masuk';
        if (global.AkuntansiModule?.getActiveTab?.() !== targetTab && global.AkuntansiModule?.setTab) {
            global.AkuntansiModule.setTab(targetTab);
        } else {
            global.AkuntansiModule?.render?.();
        }
        requestAnimationFrame(() => {
            document.getElementById('kas-line-code-0')?.focus?.();
        });
    }

    function setListSearch(val) {
        const mode = state.activeMode;
        if (!state.listFilterByMode[mode]) state.listFilterByMode[mode] = createDefaultListFilter();
        state.listFilterByMode[mode].search = String(val ?? '');
        updateDaftarDomOnly();
    }

    function applyListSearch() {
        const el = document.getElementById('kas-flt-search');
        if (el) {
            const mode = state.activeMode;
            if (!state.listFilterByMode[mode]) state.listFilterByMode[mode] = createDefaultListFilter();
            state.listFilterByMode[mode].search = String(el.value ?? '');
        }
        updateDaftarDomOnly();
    }

    function resetListFilter() {
        const mode = state.activeMode;
        state.listFilterByMode[mode] = createDefaultListFilter();
        global.AkuntansiModule?.render?.();
    }

    function setListSortBy(val) {
        const mode = state.activeMode;
        if (!state.listFilterByMode[mode]) state.listFilterByMode[mode] = createDefaultListFilter();
        state.listFilterByMode[mode].sortBy = val === 'noTransaksi' ? 'noTransaksi' : 'date';
        updateDaftarDomOnly();
    }

    function setListSortDir(dir) {
        const mode = state.activeMode;
        if (!state.listFilterByMode[mode]) state.listFilterByMode[mode] = createDefaultListFilter();
        state.listFilterByMode[mode].sortDir = dir === 'asc' ? 'asc' : 'desc';
        global.AkuntansiModule?.render?.();
    }

    function setListDateFrom(val) {
        const mode = state.activeMode;
        if (!state.listFilterByMode[mode]) state.listFilterByMode[mode] = createDefaultListFilter();
        state.listFilterByMode[mode].startDate = String(val || '').trim();
        updateDaftarDomOnly();
    }

    function setListDateTo(val) {
        const mode = state.activeMode;
        if (!state.listFilterByMode[mode]) state.listFilterByMode[mode] = createDefaultListFilter();
        state.listFilterByMode[mode].endDate = String(val || '').trim();
        updateDaftarDomOnly();
    }

    function selectListRow(journalId, focusGrid = false) {
        const mode = state.activeMode;
        state.selectedIdByMode[mode] = journalId;
        updateDaftarDomOnly();
        if (focusGrid) {
            document.getElementById('kas-daftar-grid-wrap')?.focus?.({ preventScroll: true });
        }
        scrollSelectedListRowIntoView();
    }

    function scrollSelectedListRowIntoView() {
        const mode = state.activeMode;
        const selId = state.selectedIdByMode[mode];
        if (!selId) return;
        const tbody = document.getElementById('kas-daftar-tbody');
        if (!tbody) return;
        const safeId = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
            ? CSS.escape(selId)
            : String(selId).replace(/["\\]/g, '\\$&');
        const row = tbody.querySelector(`tr[data-kas-id="${safeId}"]`);
        row?.scrollIntoView?.({ block: 'nearest' });
    }

    function moveListSelection(delta) {
        const mode = state.activeMode;
        const { rows } = getFilteredListRows(mode);
        if (!rows.length) return;
        let idx = rows.findIndex(r => r.id === state.selectedIdByMode[mode]);
        if (idx < 0) idx = delta > 0 ? 0 : rows.length - 1;
        else idx = Math.max(0, Math.min(rows.length - 1, idx + delta));
        state.selectedIdByMode[mode] = rows[idx].id;
        updateDaftarDomOnly();
        scrollSelectedListRowIntoView();
    }

    function openEditById(journalId) {
        const S = global.AccountingStore;
        const j = S.getAllJournals({ category: 'KAS' }).find(x => x && x.id === journalId);
        if (!j || j.isAuto) {
            if (typeof global.showToast === 'function') global.showToast('Transaksi otomatis dari modul lain tidak dapat diedit di sini.', 'error');
            return;
        }
        const targetMode = resolveJournalKasMode(j);
        if (targetMode === 'kas_transfer') {
            startTransferEdit(journalId);
            return;
        }
        if (targetMode !== 'kas_masuk' && targetMode !== 'kas_keluar') {
            if (typeof global.showToast === 'function') global.showToast('Tipe transaksi kas tidak dikenali.', 'error');
            return;
        }

        const cfg = typeof S.getAccountingSettings === 'function' ? S.getAccountingSettings() : {};
        const lines = Array.isArray(j.lines) ? j.lines : [];
        const isMasuk = targetMode === 'kas_masuk';

        // Cari baris kas/bank utama
        const primaryCandidates = lines.filter(l => isMasuk ? (Number(l.debit) || 0) > 0 : (Number(l.kredit) || 0) > 0);
        const primaryLine = primaryCandidates.find(l => {
            const acc = S.getAccountByCode(l.accountCode);
            return acc && S.isCashBankCoaAccount?.(acc, cfg);
        }) || primaryCandidates[0];

        // Cari semua baris detail lawan
        const detailSources = lines.filter(l => isMasuk ? (Number(l.kredit) || 0) > 0 : (Number(l.debit) || 0) > 0);
        const detailLines = detailSources.map(l => ({
            accountCode: l.accountCode || '',
            accountName: S.getAccountName(l.accountCode) || l.accountName || '',
            memo: (l.memo && l.memo !== j.description) ? l.memo : (l.memo || ''),
            amount: Math.round(Number(isMasuk ? l.kredit : l.debit) || 0)
        }));

        state.selectedIdByMode[targetMode] = j.id;
        state.formByMode[targetMode] = {
            editId: j.id,
            noTransaksi: j.noTransaksi || j.id,
            date: S.toIsoDay(j.date),
            kasAccountCode: primaryLine?.accountCode || '',
            note: j.description || '',
            timeStr: formatTimeNow(j.date),
            user: j.user || getActiveUserLabel(),
            dept: j.location || getActiveDeptLabel(),
            activeLineIdx: 0,
            lines: detailLines.length ? detailLines : [createBlankLine()]
        };
        ensureTrailingBlankLine(state.formByMode[targetMode]);
        state.subTabByMode[targetMode] = 'tambah';
        const targetTab = targetMode === 'kas_keluar' ? 'tambah_kas_keluar' : 'tambah_kas_masuk';
        if (global.AkuntansiModule?.getActiveTab?.() !== targetTab) {
            global.AkuntansiModule.setTab(targetTab);
        } else {
            global.AkuntansiModule.render();
        }
    }

    function editSelectedRow() {
        const mode = state.activeMode;
        const selId = state.selectedIdByMode[mode];
        if (!selId) {
            if (typeof global.showToast === 'function') global.showToast('Pilih transaksi terlebih dahulu.', 'info');
            return;
        }
        openEditById(selId);
    }

    function deleteSelectedRow() {
        const mode = state.activeMode;
        const selId = state.selectedIdByMode[mode];
        if (!selId) {
            if (typeof global.showToast === 'function') global.showToast('Pilih transaksi terlebih dahulu.', 'info');
            return;
        }
        requestDelete(selId);
    }

    // =========================================================================
    // FORM HEADER & DETAIL LINE HANDLERS (TAB 2)
    // =========================================================================
    function setFormDate(val) {
        const S = global.AccountingStore;
        const today = S.todayIso();
        const form = getFormState();
        const clean = String(val || '').trim();
        if (clean && clean > today) {
            form.date = today;
            const el = document.getElementById('kas-frm-date');
            if (el) el.value = today;
            if (typeof global.showToast === 'function') {
                global.showToast('Tanggal transaksi maksimal adalah tanggal hari ini (tidak boleh masa depan).', 'error');
            }
            return;
        }
        form.date = clean || today;
    }

    function setFormKasAccount(code) {
        const S = global.AccountingStore;
        const form = getFormState();
        form.kasAccountCode = code;
        const balEl = document.getElementById('kas-hdr-wallet-bal');
        if (balEl) {
            const bal = code ? S.getAccountCurrentBalance(code) : 0;
            balEl.value = fmtNominalId(bal);
        }
    }

    function setFormNote(val) {
        const form = getFormState();
        form.note = val ?? '';
    }

    function getHeaderTargetLineIdx(form) {
        if (!form || !Array.isArray(form.lines) || !form.lines.length) return 0;
        const lastIdx = form.lines.length - 1;
        const nonTrailingCount = isTrailingBlankRow(form, lastIdx) ? lastIdx : form.lines.length;
        if (nonTrailingCount <= 1) return 0;
        return Math.max(0, Math.min(nonTrailingCount - 1, Number(form.activeLineIdx) || 0));
    }

    function onHeaderAmountInput(val) {
        const S = global.AccountingStore;
        const form = getFormState();
        if (!Array.isArray(form.lines) || form.lines.length === 0) {
            form.lines = [createBlankLine()];
        }
        const amt = parseMoneyInput(val);
        const targetIdx = getHeaderTargetLineIdx(form);
        const otherSum = form.lines.reduce((s, l, i) => (
            i === targetIdx ? s : s + Math.max(0, Math.round(Number(l?.amount) || 0))
        ), 0);

        if (amt >= otherSum) {
            const targetAmt = amt - otherSum;
            form.lines[targetIdx].amount = targetAmt;
            const lineAmtEl = document.getElementById(`kas-line-amount-${targetIdx}`);
            if (lineAmtEl) lineAmtEl.value = targetAmt > 0 ? S.fmtRp(targetAmt) : '';
            syncAutoAppendRowDom(targetIdx);
        }
        refreshFormTotalsDom(state.activeMode, { skipHeaderValue: true });
    }

    function onHeaderAmountBlur(inputEl) {
        const S = global.AccountingStore;
        const form = getFormState();
        if (!Array.isArray(form.lines) || form.lines.length === 0) {
            form.lines = [createBlankLine()];
        }
        const amt = parseMoneyInput(inputEl?.value);
        const targetIdx = getHeaderTargetLineIdx(form);
        const otherSum = form.lines.reduce((s, l, i) => (
            i === targetIdx ? s : s + Math.max(0, Math.round(Number(l?.amount) || 0))
        ), 0);

        if (amt < otherSum) {
            if (typeof global.showToast === 'function') {
                global.showToast(`Jumlah minimal harus sebesar total rincian baris lain (${S.fmtRp(otherSum)}).`, 'warning');
            }
        } else {
            const targetAmt = amt - otherSum;
            form.lines[targetIdx].amount = targetAmt;
            const lineAmtEl = document.getElementById(`kas-line-amount-${targetIdx}`);
            if (lineAmtEl) lineAmtEl.value = targetAmt > 0 ? S.fmtRp(targetAmt) : '';
            syncAutoAppendRowDom(targetIdx);
        }

        const total = getFormTotal(form);
        if (inputEl) {
            inputEl.value = S.fmtRp(total);
            inputEl.classList.toggle('is-zero', total <= 0);
            inputEl.classList.toggle('is-positive', total > 0);
        }
        refreshFormTotalsDom();
    }

    function onHeaderAmountKeyDown(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            onHeaderAmountBlur(e.target);
            document.getElementById('kas-frm-note')?.focus?.();
        }
    }

    function setActiveLine(idx, updateRowClasses = true) {
        const form = getFormState();
        const safeIdx = Math.max(0, Math.min(form.lines.length - 1, Number(idx) || 0));
        form.activeLineIdx = safeIdx;
        if (!updateRowClasses) return;
        const tbody = document.getElementById('kas-detail-tbody');
        if (!tbody) return;
        const rows = tbody.querySelectorAll('tr[data-line-idx]');
        rows.forEach((tr, rIdx) => {
            const active = rIdx === safeIdx;
            tr.classList.toggle('kas-detail-row-active', active);
            const isTrailingBlank = isTrailingBlankRow(form, rIdx);
            const indDiv = tr.querySelector('.kas-ind-cell');
            const noDiv = tr.querySelector('.kas-no-cell');
            if (indDiv) {
                indDiv.innerHTML = isTrailingBlank ? '&#9998;' : (active ? '&#9654;' : '');
            }
            if (noDiv) {
                noDiv.textContent = isTrailingBlank ? '' : String(rIdx + 1);
            }
        });
    }

    function syncAutoAppendRowDom(idx) {
        const form = getFormState();
        const tbody = document.getElementById('kas-detail-tbody');
        if (!tbody || !Array.isArray(form.lines)) return;

        const lastIdx = form.lines.length - 1;
        if (idx === lastIdx && !isBlankLine(form.lines[idx])) {
            form.lines.push(createBlankLine());
            const newIdx = form.lines.length - 1;
            const currRow = tbody.querySelector(`tr[data-line-idx="${idx}"]`);
            if (currRow) {
                const indDiv = currRow.querySelector('.kas-ind-cell');
                const noDiv = currRow.querySelector('.kas-no-cell');
                if (indDiv) indDiv.innerHTML = form.activeLineIdx === idx ? '&#9654;' : '';
                if (noDiv) noDiv.textContent = String(idx + 1);
            }
            tbody.insertAdjacentHTML('beforeend', buildDetailRowHtml(form, newIdx));
            return;
        }

        if (idx === lastIdx - 1 && isBlankLine(form.lines[idx]) && isBlankLine(form.lines[lastIdx])) {
            form.lines.pop();
            const extraRow = tbody.querySelector(`tr[data-line-idx="${lastIdx}"]`);
            extraRow?.remove?.();
            const currRow = tbody.querySelector(`tr[data-line-idx="${idx}"]`);
            if (currRow) {
                const indDiv = currRow.querySelector('.kas-ind-cell');
                const noDiv = currRow.querySelector('.kas-no-cell');
                if (indDiv) indDiv.innerHTML = '&#9998;';
                if (noDiv) noDiv.textContent = '';
            }
        }
    }

    function onLineCodeInput(idx, val) {
        const S = global.AccountingStore;
        const form = getFormState();
        const ln = form.lines[idx];
        if (!ln) return;
        const clean = String(val || '').trim().toUpperCase();
        ln.accountCode = clean;

        const acc = S.getAccountByCode(clean);
        if (acc && !acc.isHeader && acc.code !== form.kasAccountCode) {
            ln.accountName = acc.name;
        } else {
            ln.accountName = '';
        }
        const nameEl = document.getElementById(`kas-line-name-${idx}`);
        if (nameEl) nameEl.value = ln.accountName;
        syncAutoAppendRowDom(idx);
    }

    function onLineCodeBlur(idx, val) {
        const S = global.AccountingStore;
        const form = getFormState();
        const ln = form.lines[idx];
        if (!ln) return;
        const clean = String(val || '').trim().toUpperCase();
        if (!clean) {
            ln.accountCode = '';
            ln.accountName = '';
            const nameEl = document.getElementById(`kas-line-name-${idx}`);
            if (nameEl) nameEl.value = '';
            syncAutoAppendRowDom(idx);
            return;
        }
        const acc = S.getAccountByCode(clean);
        if (acc && !acc.isHeader && acc.code !== form.kasAccountCode) {
            ln.accountCode = acc.code;
            ln.accountName = acc.name;
            const codeEl = document.getElementById(`kas-line-code-${idx}`);
            const nameEl = document.getElementById(`kas-line-name-${idx}`);
            if (codeEl) codeEl.value = acc.code;
            if (nameEl) nameEl.value = acc.name;
        }
        syncAutoAppendRowDom(idx);
    }

    function onLineMemoInput(idx, val) {
        const form = getFormState();
        if (!form.lines[idx]) return;
        form.lines[idx].memo = val ?? '';
        syncAutoAppendRowDom(idx);
    }

    function onLineAmountInput(idx, val) {
        const form = getFormState();
        if (!form.lines[idx]) return;
        form.lines[idx].amount = parseMoneyInput(val);
        syncAutoAppendRowDom(idx);
        refreshFormTotalsDom();
    }

    function onLineAmountBlur(idx, inputEl) {
        const S = global.AccountingStore;
        const form = getFormState();
        if (!form.lines[idx]) return;
        const amt = parseMoneyInput(inputEl.value);
        form.lines[idx].amount = amt;
        inputEl.value = amt > 0 ? S.fmtRp(amt) : '';
        syncAutoAppendRowDom(idx);
        refreshFormTotalsDom();
    }

    function focusDetailColumn(rowIdx, field) {
        const colField = (field === 'memo' || field === 'amount') ? field : 'code';
        const target = document.getElementById(`kas-line-${colField}-${rowIdx}`);
        if (!target) return;
        setActiveLine(rowIdx, true);
        target.focus?.();
        if (colField === 'amount') {
            target.select?.();
        }
    }

    function onLineKeyDown(e, idx, field) {
        const form = getFormState();
        const ln = form.lines[idx];
        if (!ln) return;

        if (e.key === 'F3') {
            e.preventDefault();
            openCoaPicker(idx);
            return;
        }

        if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (idx > 0) focusDetailColumn(idx - 1, field);
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (idx < form.lines.length - 1) focusDetailColumn(idx + 1, field);
            return;
        }

        if (e.key === 'Delete') {
            const el = e.target;
            const isRowCell = field === 'row' || el?.readOnly;
            const val = String(el?.value ?? '');
            const selStart = typeof el?.selectionStart === 'number' ? el.selectionStart : 0;
            const selEnd = typeof el?.selectionEnd === 'number' ? el.selectionEnd : 0;
            const allSelected = val.length > 0 && selStart === 0 && selEnd === val.length;
            const atEnd = selStart === val.length && selEnd === val.length;
            if (isRowCell || e.ctrlKey || val === '' || allSelected || atEnd) {
                e.preventDefault();
                setActiveLine(idx, true);
                deleteActiveDetailLine();
                return;
            }
        }

        if (e.key !== 'Enter') return;
        e.preventDefault();

        const S = global.AccountingStore;

        if (field === 'code') {
            const codeVal = String(e.target.value || '').trim().toUpperCase();
            const exact = S.getAccountByCode(codeVal);
            if (exact && !exact.isHeader && exact.code !== form.kasAccountCode) {
                ln.accountCode = exact.code;
                ln.accountName = exact.name;
                const nameEl = document.getElementById(`kas-line-name-${idx}`);
                if (nameEl) nameEl.value = exact.name;
                syncAutoAppendRowDom(idx);
                document.getElementById(`kas-line-memo-${idx}`)?.focus?.();
                return;
            }
            const matches = S.getCoaList().filter(a =>
                !a.isHeader
                && a.code !== form.kasAccountCode
                && `${a.code} ${a.name}`.toLowerCase().includes(codeVal.toLowerCase())
            );
            if (codeVal && matches.length === 1) {
                ln.accountCode = matches[0].code;
                ln.accountName = matches[0].name;
                const codeEl = document.getElementById(`kas-line-code-${idx}`);
                const nameEl = document.getElementById(`kas-line-name-${idx}`);
                if (codeEl) codeEl.value = matches[0].code;
                if (nameEl) nameEl.value = matches[0].name;
                syncAutoAppendRowDom(idx);
                document.getElementById(`kas-line-memo-${idx}`)?.focus?.();
                return;
            }
            openCoaPicker(idx, codeVal);
            return;
        }

        if (field === 'memo') {
            const amtEl = document.getElementById(`kas-line-amount-${idx}`);
            amtEl?.focus?.();
            amtEl?.select?.();
            return;
        }

        if (field === 'amount') {
            const amt = parseMoneyInput(e.target.value);
            ln.amount = amt;
            e.target.value = amt > 0 ? S.fmtRp(amt) : '';
            syncAutoAppendRowDom(idx);
            refreshFormTotalsDom();

            if (idx === form.lines.length - 1) {
                form.lines.push(createBlankLine());
                const tbody = document.getElementById('kas-detail-tbody');
                if (tbody) {
                    tbody.insertAdjacentHTML('beforeend', buildDetailRowHtml(form, idx + 1));
                }
            }
            focusDetailColumn(idx + 1, 'code');
        }
    }

    function addDetailLine(focusNew = false) {
        const form = getFormState();
        ensureTrailingBlankLine(form);
        const nextIdx = form.lines.length - 1;
        form.activeLineIdx = nextIdx;
        global.AkuntansiModule?.render?.();
        if (focusNew) {
            requestAnimationFrame(() => {
                document.getElementById(`kas-line-code-${nextIdx}`)?.focus?.();
            });
        }
    }

    function deleteActiveDetailLine() {
        const form = getFormState();
        const idx = Math.max(0, Math.min(form.lines.length - 1, Number(form.activeLineIdx) || 0));
        if (isTrailingBlankRow(form, idx)) {
            if (typeof global.showToast === 'function') {
                global.showToast('Baris kosong paling bawah tidak dapat dihapus.', 'info');
            }
            return;
        }
        form.lines.splice(idx, 1);
        ensureTrailingBlankLine(form);
        form.activeLineIdx = Math.max(0, Math.min(form.lines.length - 1, idx));
        global.AkuntansiModule?.render?.();
        requestAnimationFrame(() => {
            document.getElementById(`kas-line-code-${form.activeLineIdx}`)?.focus?.();
        });
    }

    function resetFormToNew() {
        openNewForm();
    }

    function cancelCurrentForm() {
        const mode = state.activeMode === 'kas_keluar' ? 'kas_keluar' : 'kas_masuk';
        const form = getFormState(mode);
        if (form.editId) {
            state.formByMode[mode] = createDefaultFormState();
            state.subTabByMode[mode] = 'daftar';
            if (global.AkuntansiModule?.setTab) {
                global.AkuntansiModule.setTab(mode);
            } else {
                global.AkuntansiModule?.render?.();
            }
            return;
        }
        openNewForm();
    }

    async function saveCurrentDoc() {
        if (state.busy) return;
        const mode = state.activeMode;
        if (mode !== 'kas_masuk' && mode !== 'kas_keluar') return;
        const S = global.AccountingStore;
        const form = getFormState(mode);

        const dateVal = document.getElementById('kas-frm-date')?.value || form.date || S.todayIso();
        const today = S.todayIso();
        if (dateVal > today) {
            if (typeof global.showToast === 'function') {
                global.showToast('Tanggal transaksi maksimal adalah tanggal hari ini (tidak bisa input tanggal masa depan).', 'error');
            }
            return;
        }

        const kasAccountCode = document.getElementById('kas-frm-wallet')?.value || form.kasAccountCode;
        const note = document.getElementById('kas-frm-note')?.value ?? form.note;

        // Sinkronkan nilai terbaru dari DOM baris detail sebelum simpan
        form.lines.forEach((ln, idx) => {
            const cEl = document.getElementById(`kas-line-code-${idx}`);
            const mEl = document.getElementById(`kas-line-memo-${idx}`);
            const aEl = document.getElementById(`kas-line-amount-${idx}`);
            if (cEl) ln.accountCode = String(cEl.value || '').trim().toUpperCase();
            if (mEl) ln.memo = String(mEl.value || '');
            if (aEl) ln.amount = parseMoneyInput(aEl.value);
        });

        state.busy = true;
        global.AkuntansiModule?.render?.();
        try {
            const res = await S.saveKasTransaksi({
                editId: form.editId || '',
                noTransaksi: form.editId ? form.noTransaksi : 'Auto',
                mode,
                date: dateVal,
                kasAccountCode,
                detailLines: form.lines,
                note
            });
            state.busy = false;
            if (!res.ok) {
                ensureTrailingBlankLine(form);
                if (typeof global.showToast === 'function') global.showToast(res.error || 'Gagal menyimpan transaksi kas.', 'error');
                global.AkuntansiModule?.render?.();
                return;
            }

            // Muat dokumen yang tersimpan ke state form agar No Transaksi resmi tampil & siap Cetak / Tambah Baru
            form.editId = res.id || form.editId;
            form.noTransaksi = res.noTransaksi || form.noTransaksi;
            form.date = dateVal;
            form.kasAccountCode = kasAccountCode;
            form.note = note;
            ensureTrailingBlankLine(form);
            state.selectedIdByMode[mode] = form.editId;

            if (typeof global.showToast === 'function') {
                global.showToast(
                    res.isEdit
                        ? `Transaksi ${res.noTransaksi} diperbarui & saldo dompet disinkronkan!`
                        : `Transaksi ${res.noTransaksi} tersimpan & saldo dompet diperbarui!`,
                    'success'
                );
            }
            global.AkuntansiModule?.render?.();
        } catch (err) {
            state.busy = false;
            ensureTrailingBlankLine(form);
            if (typeof global.showToast === 'function') global.showToast(err?.message || 'Gagal menyimpan transaksi kas.', 'error');
            global.AkuntansiModule?.render?.();
        }
    }

    function printCurrentDoc() {
        const mode = state.activeMode;
        if (mode !== 'kas_masuk' && mode !== 'kas_keluar') return;
        const S = global.AccountingStore;
        const isMasuk = mode === 'kas_masuk';
        const form = getFormState(mode);
        const validLines = form.lines.filter(l => l.accountCode && (Number(l.amount) || 0) > 0);
        if (!validLines.length) {
            if (typeof global.showToast === 'function') {
                global.showToast('Isi minimal 1 baris rincian akun dan nominal sebelum mencetak.', 'warning');
            }
            return;
        }
        const total = validLines.reduce((s, l) => s + (Math.round(Number(l.amount) || 0)), 0);
        const kasAcc = S.getAccountByCode(form.kasAccountCode);
        const kasLabel = kasAcc ? `${kasAcc.code} - ${kasAcc.name}` : (form.kasAccountCode || '-');
        const docTitle = isMasuk ? 'BUKTI KAS MASUK' : 'BUKTI KAS KELUAR';
        const noDoc = form.noTransaksi && form.noTransaksi !== 'Auto' ? form.noTransaksi : '(DRAFT)';

        const reportData = {
            title: docTitle,
            periodText: `No: ${noDoc} | Tgl: ${fmtDisplayDate(form.date)} ${form.timeStr || ''} | User: ${form.user || '-'} | Dept: ${form.dept || 'UTM'}`,
            summary: [
                { l: 'No Transaksi', v: noDoc },
                { l: 'Tanggal', v: fmtDisplayDate(form.date) },
                { l: isMasuk ? 'Masuk ke Akun' : 'Keluar dari Akun', v: kasLabel },
                { l: 'Total (IDR)', v: total, money: true }
            ],
            sections: [{
                title: `${isMasuk ? 'Dari Dana' : 'Untuk Keperluan'} — ${form.note || docTitle}`,
                cols: [
                    { h: 'No', a: 'center' },
                    { h: 'Kode Akun' },
                    { h: 'Nama Akun' },
                    { h: 'Keterangan Rincian' },
                    { h: 'Total (Rp)', a: 'right' }
                ],
                rows: validLines.map((l, i) => [
                    String(i + 1),
                    l.accountCode,
                    l.accountName || S.getAccountName(l.accountCode),
                    l.memo || form.note || '-',
                    Math.round(Number(l.amount) || 0)
                ]),
                foot: ['', 'TOTAL', '', '', total]
            }]
        };

        const sheet = document.getElementById('doc-print-sheet');
        const titleEl = document.getElementById('doc-preview-title');
        if (titleEl) {
            titleEl.innerHTML = `<i class="fas fa-print text-emerald-700 mr-1.5"></i> Cetak ${S.esc(docTitle)}: ${S.esc(noDoc)}`;
        }
        if (sheet && typeof global.buildCompactReportPrintHtml === 'function') {
            sheet.innerHTML = global.buildCompactReportPrintHtml(reportData);
            document.getElementById('doc-preview-modal')?.classList.remove('hidden');
        } else {
            global.print?.();
        }
    }

    // =========================================================================
    // COA PICKER MODAL HANDLERS
    // =========================================================================
    function openCoaPicker(lineIdx, initialQuery = '') {
        state.coaPicker = {
            open: true,
            lineIdx,
            search: String(initialQuery || ''),
            category: 'ALL'
        };
        global.AkuntansiModule?.render?.();
        requestAnimationFrame(() => {
            const inp = document.getElementById('kas-coa-picker-search');
            if (inp) {
                inp.focus();
                inp.setSelectionRange(inp.value.length, inp.value.length);
            }
        });
    }

    function closeCoaPicker() {
        const idx = state.coaPicker.lineIdx;
        state.coaPicker.open = false;
        global.AkuntansiModule?.render?.();
        if (idx >= 0) {
            requestAnimationFrame(() => {
                document.getElementById(`kas-line-code-${idx}`)?.focus?.();
            });
        }
    }

    function setCoaPickerSearch(val) {
        state.coaPicker.search = String(val ?? '');
        global.AkuntansiModule?.render?.();
        requestAnimationFrame(() => {
            const inp = document.getElementById('kas-coa-picker-search');
            if (inp) {
                inp.focus();
                inp.setSelectionRange(inp.value.length, inp.value.length);
            }
        });
    }

    function setCoaPickerCat(cat) {
        state.coaPicker.category = cat || 'ALL';
        global.AkuntansiModule?.render?.();
    }

    function pickFirstFilteredCoa() {
        const S = global.AccountingStore;
        const form = getFormState();
        const excludeCode = String(form.kasAccountCode || '').trim().toUpperCase();
        const q = String(state.coaPicker.search || '').trim().toLowerCase();
        const cat = state.coaPicker.category || 'ALL';
        const first = S.getCoaList().find(a => {
            if (!a || a.isHeader) return false;
            if (String(a.code || '').trim().toUpperCase() === excludeCode) return false;
            if (cat !== 'ALL' && String(a.type || '').toUpperCase() !== cat) return false;
            if (q && !`${a.code} ${a.name} ${a.type}`.toLowerCase().includes(q)) return false;
            return true;
        });
        if (first) selectCoaForLine(first.code);
    }

    function selectCoaForLine(code) {
        const S = global.AccountingStore;
        const acc = S.getAccountByCode(code);
        const idx = state.coaPicker.lineIdx;
        state.coaPicker.open = false;
        const form = getFormState();
        if (acc && idx >= 0 && form.lines[idx]) {
            form.lines[idx].accountCode = acc.code;
            form.lines[idx].accountName = acc.name;
            form.activeLineIdx = idx;
            ensureTrailingBlankLine(form);
        }
        global.AkuntansiModule?.render?.();
        if (idx >= 0) {
            requestAnimationFrame(() => {
                document.getElementById(`kas-line-memo-${idx}`)?.focus?.();
            });
        }
    }

    // =========================================================================
    // DELETE MODAL HANDLERS
    // =========================================================================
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
            ['kas_masuk', 'kas_keluar', 'kas_transfer'].forEach(m => {
                if (state.selectedIdByMode[m] === targetId) state.selectedIdByMode[m] = '';
                if (m !== 'kas_transfer' && state.formByMode[m]?.editId === targetId) {
                    state.formByMode[m] = createDefaultFormState();
                }
            });
            if (state.transfer.editId === targetId) {
                cancelTransferEdit(false);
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

    // =========================================================================
    // MUTASI KAS (kas_transfer & tambah_kas_transfer) HANDLERS
    // =========================================================================
    function openNewTransferForm() {
        const S = global.AccountingStore;
        const walletAccounts = typeof S.getCashBankAccounts === 'function' ? S.getCashBankAccounts() : [];
        const prevFrom = state.transfer?.kasAccountCode || walletAccounts[0]?.code || S.getFirstCashAccountCode?.() || '';
        const prevTo = (state.transfer?.transferToCode && state.transfer.transferToCode !== prevFrom)
            ? state.transfer.transferToCode
            : ((walletAccounts.find(a => a.code !== prevFrom) || walletAccounts[0])?.code || '');

        state.transfer = createDefaultTransferState();
        state.transfer.noTransaksi = 'Auto';
        state.transfer.date = S.todayIso();
        state.transfer.kasAccountCode = prevFrom;
        state.transfer.transferToCode = prevTo;
        state.transfer.amount = 0;
        state.transfer.note = '';
        state.transfer.timeStr = formatTimeNow();
        state.transfer.user = getActiveUserLabel();
        state.transfer.dept = getActiveDeptLabel();
        state.subTabByMode.kas_transfer = 'tambah';

        if (global.AkuntansiModule?.getActiveTab?.() !== 'tambah_kas_transfer' && global.AkuntansiModule?.setTab) {
            global.AkuntansiModule.setTab('tambah_kas_transfer');
        } else {
            global.AkuntansiModule?.render?.();
        }
        requestAnimationFrame(() => {
            const amtEl = document.getElementById('kas-trf-amount');
            if (amtEl) {
                amtEl.focus?.();
                amtEl.select?.();
            }
        });
    }

    function resetTransferFormToNew() {
        openNewTransferForm();
    }

    function cancelTransferForm() {
        const t = getTransferFormState();
        if (t.editId) {
            state.transfer = createDefaultTransferState();
            state.subTabByMode.kas_transfer = 'daftar';
            if (global.AkuntansiModule?.setTab) {
                global.AkuntansiModule.setTab('kas_transfer');
            } else {
                global.AkuntansiModule?.render?.();
            }
            return;
        }
        openNewTransferForm();
    }

    function setTransferDate(val) {
        const S = global.AccountingStore;
        const today = S.todayIso();
        const t = getTransferFormState();
        const clean = String(val || '').trim();
        if (clean && clean > today) {
            t.date = today;
            const el = document.getElementById('kas-trf-date');
            if (el) el.value = today;
            if (typeof global.showToast === 'function') {
                global.showToast('Tanggal transaksi maksimal adalah tanggal hari ini (tidak bisa input tanggal masa depan).', 'error');
            }
            return;
        }
        t.date = clean || today;
    }

    function setTransferFrom(val) {
        const S = global.AccountingStore;
        const t = getTransferFormState();
        t.kasAccountCode = val;
        const balEl = document.getElementById('kas-trf-from-bal');
        if (balEl) {
            const bal = val ? S.getAccountCurrentBalance(val) : 0;
            balEl.value = fmtNominalId(bal);
        }
    }

    function setTransferTo(val) {
        const S = global.AccountingStore;
        const t = getTransferFormState();
        t.transferToCode = val;
        const balEl = document.getElementById('kas-trf-to-bal');
        if (balEl) {
            const bal = val ? S.getAccountCurrentBalance(val) : 0;
            balEl.value = fmtNominalId(bal);
        }
    }

    function setTransferAmount(val) {
        const t = getTransferFormState();
        const amt = parseMoneyInput(val);
        t.amount = amt;
        const amtEl = document.getElementById('kas-trf-amount');
        if (amtEl) {
            amtEl.classList.toggle('is-zero', amt <= 0);
            amtEl.classList.toggle('is-positive', amt > 0);
        }
    }

    function onTransferAmountBlur(inputEl) {
        const S = global.AccountingStore;
        const t = getTransferFormState();
        const amt = parseMoneyInput(inputEl?.value);
        t.amount = amt;
        if (inputEl) {
            inputEl.value = amt > 0 ? S.fmtRp(amt) : '0';
            inputEl.classList.toggle('is-zero', amt <= 0);
            inputEl.classList.toggle('is-positive', amt > 0);
        }
    }

    function setTransferNote(val) {
        const t = getTransferFormState();
        t.note = val ?? '';
    }

    function setTransferFilter(key, val) {
        if (!state.listFilterByMode.kas_transfer) state.listFilterByMode.kas_transfer = createDefaultListFilter();
        state.listFilterByMode.kas_transfer[key] = String(val ?? '');
        global.AkuntansiModule?.render?.();
    }

    function startTransferEdit(journalId) {
        const S = global.AccountingStore;
        const j = S.getAllJournals({ category: 'KAS' }).find(x => x && x.id === journalId);
        if (!j || j.isAuto) {
            if (typeof global.showToast === 'function') global.showToast('Transaksi otomatis dari modul lain tidak dapat diedit di sini.', 'error');
            return;
        }
        const lines = Array.isArray(j.lines) ? j.lines : [];
        const dLine = lines.find(l => (Number(l.debit) || 0) > 0);
        const kLine = lines.find(l => (Number(l.kredit) || 0) > 0);
        const amt = Math.round(Number(dLine?.debit || kLine?.kredit || 0));

        state.selectedIdByMode.kas_transfer = j.id;
        state.transfer = {
            ...createDefaultTransferState(),
            editId: j.id,
            noTransaksi: j.noTransaksi || j.id,
            editNoTransaksi: j.noTransaksi || j.id,
            date: S.toIsoDay(j.date),
            kasAccountCode: kLine?.accountCode || '',
            transferToCode: dLine?.accountCode || '',
            amount: amt,
            note: j.description || '',
            timeStr: formatTimeNow(j.date),
            user: j.user || getActiveUserLabel(),
            dept: j.location || getActiveDeptLabel()
        };
        state.subTabByMode.kas_transfer = 'tambah';
        if (global.AkuntansiModule?.getActiveTab?.() !== 'tambah_kas_transfer') {
            global.AkuntansiModule.setTab('tambah_kas_transfer');
        } else {
            global.AkuntansiModule.render();
        }
    }

    function cancelTransferEdit(rerender = true) {
        state.transfer = createDefaultTransferState();
        if (rerender) global.AkuntansiModule?.render?.();
    }

    async function saveTransferDoc() {
        if (state.busy) return;
        const S = global.AccountingStore;
        const t = getTransferFormState();

        const date = document.getElementById('kas-trf-date')?.value || t.date || S.todayIso();
        const today = S.todayIso();
        if (date > today) {
            if (typeof global.showToast === 'function') {
                global.showToast('Tanggal transaksi maksimal adalah tanggal hari ini (tidak bisa input tanggal masa depan).', 'error');
            }
            return;
        }

        const kasAccountCode = document.getElementById('kas-trf-from')?.value || t.kasAccountCode;
        const contraAccountCode = document.getElementById('kas-trf-to')?.value || t.transferToCode;
        const amount = parseMoneyInput(document.getElementById('kas-trf-amount')?.value ?? t.amount);
        const note = document.getElementById('kas-trf-note')?.value ?? t.note;
        const isEditing = Boolean(t.editId);

        t.date = date;
        t.kasAccountCode = kasAccountCode;
        t.transferToCode = contraAccountCode;
        t.amount = amount;
        t.note = note;

        state.busy = true;
        global.AkuntansiModule?.render?.();
        try {
            const res = await S.saveKasTransaksi({
                editId: isEditing ? t.editId : '',
                noTransaksi: isEditing ? (t.noTransaksi || t.editNoTransaksi) : 'Auto',
                mode: 'kas_transfer',
                date,
                kasAccountCode,
                contraAccountCode,
                amount,
                note
            });
            state.busy = false;
            if (!res.ok) {
                if (typeof global.showToast === 'function') global.showToast(res.error || 'Gagal menyimpan mutasi kas.', 'error');
                global.AkuntansiModule?.render?.();
                return;
            }

            t.editId = res.id || t.editId;
            t.noTransaksi = res.noTransaksi || t.noTransaksi;
            t.editNoTransaksi = res.noTransaksi || t.editNoTransaksi;
            state.selectedIdByMode.kas_transfer = t.editId;

            if (typeof global.showToast === 'function') {
                global.showToast(
                    res.isEdit
                        ? `Transaksi ${res.noTransaksi} diperbarui & saldo dompet disinkronkan!`
                        : `Transaksi ${res.noTransaksi} tersimpan & saldo dompet diperbarui!`,
                    'success'
                );
            }
            global.AkuntansiModule?.render?.();
        } catch (err) {
            state.busy = false;
            if (typeof global.showToast === 'function') global.showToast(err?.message || 'Gagal menyimpan mutasi kas.', 'error');
            global.AkuntansiModule?.render?.();
        }
    }

    async function submitTransfer(e) {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        await saveTransferDoc();
    }

    function printTransferDoc() {
        const S = global.AccountingStore;
        const t = getTransferFormState();
        const amt = parseMoneyInput(document.getElementById('kas-trf-amount')?.value ?? t.amount);
        if (amt <= 0) {
            if (typeof global.showToast === 'function') {
                global.showToast('Isi jumlah nominal transfer lebih dari 0 sebelum mencetak.', 'warning');
            }
            return;
        }
        const fromCode = document.getElementById('kas-trf-from')?.value || t.kasAccountCode;
        const toCode = document.getElementById('kas-trf-to')?.value || t.transferToCode;
        const fromAcc = S.getAccountByCode(fromCode);
        const toAcc = S.getAccountByCode(toCode);
        const fromLabel = fromAcc ? `${fromAcc.code} - ${fromAcc.name}` : (fromCode || '-');
        const toLabel = toAcc ? `${toAcc.code} - ${toAcc.name}` : (toCode || '-');
        const noDoc = t.noTransaksi && t.noTransaksi !== 'Auto' ? t.noTransaksi : '(DRAFT)';
        const noteText = document.getElementById('kas-trf-note')?.value ?? t.note;

        const reportData = {
            title: 'BUKTI KAS TRANSFER / MUTASI KAS',
            periodText: `No: ${noDoc} | Tgl: ${fmtDisplayDate(t.date)} ${t.timeStr || ''} | User: ${t.user || '-'} | Dept: ${t.dept || 'UTM'}`,
            summary: [
                { l: 'No Transaksi', v: noDoc },
                { l: 'Tanggal', v: fmtDisplayDate(t.date) },
                { l: 'Dari Akun', v: fromLabel },
                { l: 'Transfer Ke', v: toLabel },
                { l: 'Jumlah (IDR)', v: amt, money: true }
            ],
            sections: [{
                title: `Rincian Mutasi Kas — ${noteText || 'Transfer Dana Internal'}`,
                cols: [
                    { h: 'No', a: 'center' },
                    { h: 'Dari Akun (Kredit)' },
                    { h: 'Transfer Ke (Debit)' },
                    { h: 'Keterangan' },
                    { h: 'Jumlah (Rp)', a: 'right' }
                ],
                rows: [[
                    '1',
                    fromLabel,
                    toLabel,
                    noteText || '-',
                    amt
                ]],
                foot: ['', 'TOTAL', '', '', amt]
            }]
        };

        const sheet = document.getElementById('doc-print-sheet');
        const titleEl = document.getElementById('doc-preview-title');
        if (titleEl) {
            titleEl.innerHTML = `<i class="fas fa-print text-emerald-700 mr-1.5"></i> Cetak BUKTI KAS TRANSFER: ${S.esc(noDoc)}`;
        }
        if (sheet && typeof global.buildCompactReportPrintHtml === 'function') {
            sheet.innerHTML = global.buildCompactReportPrintHtml(reportData);
            document.getElementById('doc-preview-modal')?.classList.remove('hidden');
        } else {
            global.print?.();
        }
    }

    // =========================================================================
    // KEYBOARD SHORTCUTS (F5, F6, F9, F11, F12, F3, Delete, ArrowUp/Down, Ctrl+End)
    // =========================================================================
    function isViewActive() {
        const viewEl = document.getElementById('view-akuntansi');
        if (!viewEl || viewEl.classList.contains('hidden')) return false;
        const tab = global.AkuntansiModule?.getActiveTab?.();
        if (tab !== 'kas_masuk' && tab !== 'kas_keluar' && tab !== 'tambah_kas_masuk' && tab !== 'tambah_kas_keluar' && tab !== 'kas_transfer' && tab !== 'tambah_kas_transfer') return false;
        const hasOtherModal = Boolean(document.querySelector('#doc-preview-modal:not(.hidden), .fixed.inset-0:not(.hidden)'));
        if (hasOtherModal) return false;
        return true;
    }

    function ensureKeyListener() {
        if (keyListenerBound) return;
        keyListenerBound = true;
        document.addEventListener('keydown', (e) => {
            if (!isViewActive()) return;

            if (state.coaPicker.open) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeCoaPicker();
                }
                return;
            }
            if (state.pendingDeleteId) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeDeleteModal();
                }
                return;
            }

            const tab = global.AkuntansiModule?.getActiveTab?.();
            const isTambahView = tab === 'tambah_kas_masuk' || tab === 'tambah_kas_keluar' || tab === 'tambah_kas_transfer';
            const mode = (tab === 'kas_transfer' || tab === 'tambah_kas_transfer')
                ? 'kas_transfer'
                : ((tab === 'kas_keluar' || tab === 'tambah_kas_keluar') ? 'kas_keluar' : 'kas_masuk');

            if (e.ctrlKey && e.key === 'End') {
                e.preventDefault();
                closePage();
                return;
            }

            if (!isTambahView) {
                if (e.key === 'F5') {
                    e.preventDefault();
                    const inp = document.getElementById('kas-flt-search');
                    if (inp) {
                        inp.focus();
                        inp.select?.();
                    }
                    return;
                }
                if (e.key === 'F6') {
                    e.preventDefault();
                    document.getElementById('kas-daftar-grid-wrap')?.focus?.();
                    return;
                }
                if (e.key === 'F9') {
                    e.preventDefault();
                    openNewForm();
                    return;
                }
                if (e.key === 'F11') {
                    e.preventDefault();
                    editSelectedRow();
                    return;
                }
                if (e.key === 'F12') {
                    e.preventDefault();
                    deleteSelectedRow();
                    return;
                }
                const activeEl = document.activeElement;
                const tag = String(activeEl?.tagName || '').toUpperCase();
                const inEditable = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
                if (!inEditable) {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        moveListSelection(1);
                        return;
                    }
                    if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        moveListSelection(-1);
                        return;
                    }
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        editSelectedRow();
                    }
                }
            } else {
                if (e.key === 'F11') {
                    e.preventDefault();
                    if (mode === 'kas_transfer') saveTransferDoc();
                    else saveCurrentDoc();
                    return;
                }
                if (mode !== 'kas_transfer' && e.key === 'F3') {
                    e.preventDefault();
                    const form = getFormState(mode);
                    openCoaPicker(form.activeLineIdx || 0);
                    return;
                }
                if (mode !== 'kas_transfer' && e.key === 'Delete') {
                    const activeEl = document.activeElement;
                    const tag = String(activeEl?.tagName || '').toUpperCase();
                    const inGrid = Boolean(activeEl?.closest?.('#kas-detail-grid-wrap'));
                    if (inGrid && tag !== 'INPUT' && tag !== 'TEXTAREA') {
                        e.preventDefault();
                        deleteActiveDetailLine();
                    }
                }
            }
        });
    }

    function closePage() {
        stopLiveClock();
        if (typeof global.closeActiveTab === 'function') {
            global.closeActiveTab();
        }
    }

    // Alias kompatibilitas jika dipanggil dari luar
    function startEdit(journalId) {
        openEditById(journalId);
    }

    global.AkuntansiKasTransaksi = {
        render,
        stopLiveClock,
        setSubTab,
        openNewForm,
        setListSearch,
        applyListSearch,
        resetListFilter,
        setListSortBy,
        setListSortDir,
        setListDateFrom,
        setListDateTo,
        selectListRow,
        moveListSelection,
        openEditById,
        startEdit,
        editSelectedRow,
        deleteSelectedRow,
        setFormDate,
        setFormKasAccount,
        setFormNote,
        onHeaderAmountInput,
        onHeaderAmountBlur,
        onHeaderAmountKeyDown,
        setActiveLine,
        onLineCodeInput,
        onLineCodeBlur,
        onLineMemoInput,
        onLineAmountInput,
        onLineAmountBlur,
        onLineKeyDown,
        addDetailLine,
        deleteActiveDetailLine,
        resetFormToNew,
        cancelCurrentForm,
        saveCurrentDoc,
        printCurrentDoc,
        openCoaPicker,
        closeCoaPicker,
        setCoaPickerSearch,
        setCoaPickerCat,
        pickFirstFilteredCoa,
        selectCoaForLine,
        requestDelete,
        closeDeleteModal,
        executeConfirmedDelete,
        openNewTransferForm,
        resetTransferFormToNew,
        cancelTransferForm,
        setTransferDate,
        setTransferFrom,
        setTransferTo,
        setTransferAmount,
        onTransferAmountBlur,
        setTransferNote,
        setTransferFilter,
        startTransferEdit,
        cancelTransferEdit,
        saveTransferDoc,
        submitTransfer,
        printTransferDoc,
        closePage
    };
})(window);
