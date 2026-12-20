/**
 * OpnameDana - Modul Rekonsiliasi / Opname Sumber Dana (Kas Tunai, Bank / M-Banking, Server Pulsa & PPOB)
 * - Mendukung grid spreadsheet dengan lebar kolom dapat diubah (resizable)
 * - Navigasi keyboard cepat (Enter, Panah Atas/Bawah, Tab)
 * - Keterangan bersifat opsional (otomatis terisi default bila dikosongkan)
 * - Posting Jurnal Penyesuaian Otomatis (4-9000 / 6-9000) dan pembaruan saldo perkiraan terkait
 * - Riwayat Opname Dana mendukung Detail, Edit, Hapus (pemulihan saldo & jurnal otomatis), Cetak & Unduh PDF
 * - 100% terisolasi dari modul FIFO, Layer Stok, HPP, Kartu Stok, Stock Opname Barang, dan Transaksi Kasir
 */
(function (global) {
    'use strict';

    const CATEGORIES = [
        { id: 'SEMUA', label: 'Semua Sumber Dana' },
        { id: 'TUNAI', label: 'Kas Tunai' },
        { id: 'BANK', label: 'Bank / M-Banking' },
        { id: 'SERVER', label: 'Server Pulsa & PPOB' }
    ];

    const CATEGORY_LABELS = {
        TUNAI: 'Kas Tunai',
        BANK: 'Bank / M-Banking',
        SERVER: 'Server Pulsa & PPOB'
    };

    const state = {
        subTab: 'lembar', // 'lembar' | 'riwayat'
        dateTime: '',
        dateTimeManuallyEdited: false,
        refNo: '',
        refManuallyEdited: false,
        editingRecordId: '',
        categoryFilter: 'SEMUA',
        search: '',
        drafts: {}, // { [accountCode]: { actualRaw: string, note: string } }
        colWidths: {
            code: 108,
            name: 250,
            system: 150,
            actual: 175,
            diff: 175,
            note: 260
        },
        confirmOpen: false,
        confirmPayload: null,
        detailRecordId: '',
        deleteRecordId: '',
        deleteChronologyImpact: null,
        deleteWarningAck: false,
        editWarningRecordId: '',
        editWarningImpact: null,
        lockedSystemBalances: null,
        historySearch: '',
        busy: false
    };

    let printStyleInjected = false;

    function getLocalDateTimeValue(dateObj = new Date()) {
        const d = dateObj instanceof Date && !Number.isNaN(dateObj.getTime()) ? dateObj : new Date();
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function ensureSessionHeader(forceReset = false) {
        const S = global.AccountingStore;
        if (forceReset || !state.dateTime) {
            state.dateTime = getLocalDateTimeValue();
            state.dateTimeManuallyEdited = false;
        }
        if (forceReset || !state.refNo) {
            state.refNo = S.generateNextFundOpnameRef(state.dateTime);
            state.refManuallyEdited = false;
        }
    }

    function parseFormattedInteger(raw) {
        const s = String(raw ?? '').trim();
        if (!s || s === '-') return null;
        const isNeg = s.startsWith('-');
        const digits = s.replace(/[^0-9]/g, '');
        if (!digits) return null;
        const n = parseInt(digits, 10);
        if (!Number.isFinite(n)) return null;
        return isNeg ? -n : n;
    }

    function formatLiveInteger(raw) {
        const s = String(raw ?? '');
        const isNeg = s.trim().startsWith('-');
        const digits = s.replace(/[^0-9]/g, '');
        if (!digits) return isNeg ? '-' : '';
        const cleaned = digits.replace(/^0+(?=\d)/, '');
        const grouped = cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return (isNeg ? '-' : '') + grouped;
    }

    function fmtRp(n) {
        return global.AccountingStore.fmtRp(n);
    }

    function esc(v) {
        return global.AccountingStore.esc(v);
    }

    function formatDateTimeDisplay(isoOrLocal) {
        if (!isoOrLocal) return '-';
        const d = new Date(isoOrLocal);
        if (Number.isNaN(d.getTime())) return String(isoOrLocal);
        const pad = n => String(n).padStart(2, '0');
        return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function notify(msg, type = 'info') {
        if (typeof global.showToast === 'function') {
            global.showToast(msg, type);
        }
    }

    function canExecuteAdjustment() {
        if (typeof global.hasPermission !== 'function') return true;
        return global.hasPermission('wallet.manage') || (global.currentUser && String(global.currentUser.role || '').toUpperCase() === 'ADMIN');
    }

    function getFilteredAccounts() {
        const S = global.AccountingStore;
        const all = S.getFundOpnameAccounts();
        const q = state.search.trim().toLowerCase();
        return all.filter(acc => {
            if (state.categoryFilter !== 'SEMUA' && acc.category !== state.categoryFilter) return false;
            if (q) {
                const hay = `${acc.code} ${acc.name} ${CATEGORY_LABELS[acc.category] || acc.category}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function getEditingRecord() {
        if (!state.editingRecordId) return null;
        const key = String(state.editingRecordId).trim().toUpperCase();
        return global.AccountingStore.getFundOpnameHistory().find(r =>
            String(r.id || '').trim().toUpperCase() === key ||
            String(r.refNo || '').trim().toUpperCase() === key
        ) || null;
    }

    function getOldDiffForAccount(accountCode) {
        const rec = getEditingRecord();
        if (!rec) return 0;
        const ck = String(accountCode || '').trim().toUpperCase();
        return (rec.lines || []).reduce((sum, l) => {
            if (String(l?.accountCode || '').trim().toUpperCase() !== ck) return sum;
            return sum + Math.round(Number(l.difference) || 0);
        }, 0);
    }

    function getEffectiveSystemBalance(acc) {
        if (!acc) return 0;
        const editingRec = getEditingRecord();
        if (editingRec) {
            const ck = String(acc.code || '').trim().toUpperCase();
            if (state.lockedSystemBalances && Object.prototype.hasOwnProperty.call(state.lockedSystemBalances, ck)) {
                return Math.round(Number(state.lockedSystemBalances[ck]) || 0);
            }
            if (typeof global.AccountingStore?.getLockedOpnameSystemBalance === 'function') {
                return global.AccountingStore.getLockedOpnameSystemBalance(editingRec, acc);
            }
        }
        if (typeof global.AccountingStore?.getWalletHistoryBalanceBefore === 'function') {
            return global.AccountingStore.getWalletHistoryBalanceBefore(acc, state.dateTime, null);
        }
        return Math.round(Number(acc?.balance) || 0);
    }

    function formatDefaultOpnameNote(accountName) {
        return `Penyesuaian Opname Harian - ${String(accountName || 'Sumber Dana').trim()}`;
    }

    function getDraft(code) {
        const key = String(code || '').toUpperCase();
        if (!state.drafts[key]) {
            state.drafts[key] = { actualRaw: '', note: '' };
        }
        return state.drafts[key];
    }

    function computeRowStatus(acc) {
        const d = getDraft(acc.code);
        const parsed = parseFormattedInteger(d.actualRaw);
        const hasInput = parsed !== null;
        const sysBal = getEffectiveSystemBalance(acc);
        const diff = hasInput ? (parsed - sysBal) : 0;
        return {
            hasInput,
            systemBalance: sysBal,
            actualValue: hasInput ? parsed : null,
            diff,
            note: d.note || ''
        };
    }

    function computeSummaryTotals(accountsList) {
        let totalSystemAll = 0;
        let totalSystemChecked = 0;
        let totalActualChecked = 0;
        let checkedCount = 0;
        let adjustedCount = 0;

        accountsList.forEach(acc => {
            const st = computeRowStatus(acc);
            totalSystemAll += st.systemBalance;
            if (st.hasInput) {
                checkedCount++;
                totalSystemChecked += st.systemBalance;
                totalActualChecked += st.actualValue;
                if (st.diff !== 0) {
                    adjustedCount++;
                }
            }
        });

        return {
            totalSystemAll,
            totalSystemChecked,
            totalActualChecked,
            netDifference: totalActualChecked - totalSystemChecked,
            checkedCount,
            adjustedCount
        };
    }

    function buildDiffDisplayHtml(st) {
        if (!st.hasInput) {
            return `<span class="text-slate-400 font-normal">Belum diisi</span>`;
        }
        if (st.diff < 0) {
            return `<span class="text-red-700 font-bold">-${fmtRp(Math.abs(st.diff))}</span> <span class="text-[10px] text-red-700 font-semibold">(Tekor)</span>`;
        }
        if (st.diff > 0) {
            return `<span class="text-emerald-700 font-bold">+${fmtRp(st.diff)}</span> <span class="text-[10px] text-emerald-700 font-semibold">(Lebih)</span>`;
        }
        return `<span class="text-slate-700 font-bold">0</span> <span class="text-[10px] text-slate-500">(Sesuai)</span>`;
    }

    function updateSummaryBarDom() {
        const S = global.AccountingStore;
        const allAccounts = S.getFundOpnameAccounts();
        const visibleAccounts = getFilteredAccounts();
        const allTotals = computeSummaryTotals(allAccounts);
        const visTotals = computeSummaryTotals(visibleAccounts);

        const elSys = document.getElementById('opd-sum-system');
        const elAct = document.getElementById('opd-sum-actual');
        const elDiff = document.getElementById('opd-sum-diff');
        const elMeta = document.getElementById('opd-sum-meta');
        if (elSys) elSys.textContent = `Rp ${fmtRp(visTotals.totalSystemAll)}`;
        if (elAct) elAct.textContent = allTotals.checkedCount > 0 ? `Rp ${fmtRp(visTotals.totalActualChecked)}` : 'Rp 0';
        if (elDiff) {
            const nd = allTotals.netDifference;
            if (allTotals.checkedCount === 0) {
                elDiff.className = 'font-mono font-bold tabular-nums text-sm text-slate-500';
                elDiff.textContent = 'Rp 0';
            } else if (nd < 0) {
                elDiff.className = 'font-mono font-bold tabular-nums text-sm text-red-700';
                elDiff.textContent = `-Rp ${fmtRp(Math.abs(nd))} (Tekor)`;
            } else if (nd > 0) {
                elDiff.className = 'font-mono font-bold tabular-nums text-sm text-emerald-700';
                elDiff.textContent = `+Rp ${fmtRp(nd)} (Lebih)`;
            } else {
                elDiff.className = 'font-mono font-bold tabular-nums text-sm text-slate-800';
                elDiff.textContent = 'Rp 0 (Sesuai)';
            }
        }
        if (elMeta) {
            elMeta.textContent = `${allTotals.checkedCount} akun diisi · ${allTotals.adjustedCount} akun berselisih`;
        }
    }

    function updateRowDom(accountCode) {
        const S = global.AccountingStore;
        const acc = S.getFundOpnameAccounts().find(a => String(a.code).toUpperCase() === String(accountCode).toUpperCase());
        if (!acc) return;
        const st = computeRowStatus(acc);

        const diffCell = document.querySelector(`[data-opd-diff="${CSS.escape(acc.code)}"]`);
        if (diffCell) diffCell.innerHTML = buildDiffDisplayHtml(st);

        const noteInp = document.querySelector(`input[data-opd-note="${CSS.escape(acc.code)}"]`);
        if (noteInp) {
            noteInp.placeholder = 'Catatan (opsional)';
            noteInp.classList.remove('border-red-500', 'bg-red-50/60');
        }

        const rowEl = document.querySelector(`tr[data-opd-row="${CSS.escape(acc.code)}"]`);
        if (rowEl) {
            rowEl.classList.toggle('bg-red-50/40', st.hasInput && st.diff < 0);
            rowEl.classList.toggle('bg-emerald-50/40', st.hasInput && st.diff > 0);
        }

        updateSummaryBarDom();
    }

    function onActualInput(inp) {
        const code = inp.dataset.opdActual;
        if (!code) return;
        const caretFromRight = inp.value.length - (inp.selectionStart ?? inp.value.length);
        const formatted = formatLiveInteger(inp.value);
        inp.value = formatted;
        const nextPos = Math.max(0, formatted.length - caretFromRight);
        try { inp.setSelectionRange(nextPos, nextPos); } catch (_) {}

        const d = getDraft(code);
        d.actualRaw = formatted;
        updateRowDom(code);
    }

    function onNoteInput(inp) {
        const code = inp.dataset.opdNote;
        if (!code) return;
        const d = getDraft(code);
        d.note = inp.value;
        updateRowDom(code);
    }

    function handleGridKeydown(ev, colKind, rowIndex) {
        const key = ev.key;
        if (key !== 'Enter' && key !== 'ArrowDown' && key !== 'ArrowUp') return;
        ev.preventDefault();

        const selector = colKind === 'actual' ? 'input[data-opd-actual]' : 'input[data-opd-note]';
        const inputs = Array.from(document.querySelectorAll(`#opd-grid-tbody ${selector}`));
        if (!inputs.length) return;

        let targetIdx = rowIndex;
        if (key === 'Enter' || key === 'ArrowDown') {
            targetIdx = Math.min(inputs.length - 1, rowIndex + 1);
        } else if (key === 'ArrowUp') {
            targetIdx = Math.max(0, rowIndex - 1);
        }

        const target = inputs[targetIdx];
        if (target) {
            target.focus();
            if (typeof target.select === 'function') target.select();
        }
    }

    function startResizeColumn(ev, colKey) {
        ev.preventDefault();
        ev.stopPropagation();
        const startX = ev.clientX;
        const startWidth = Number(state.colWidths[colKey]) || 140;
        const colEl = document.getElementById(`opd-col-${colKey}`);

        const onMove = (moveEv) => {
            const delta = moveEv.clientX - startX;
            const nextW = Math.max(76, Math.min(540, Math.round(startWidth + delta)));
            state.colWidths[colKey] = nextW;
            if (colEl) colEl.style.width = `${nextW}px`;
        };
        const onUp = () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            document.body.style.cursor = '';
        };
        document.body.style.cursor = 'col-resize';
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
    }

    function setSubTab(tab) {
        state.subTab = tab === 'riwayat' ? 'riwayat' : 'lembar';
        rerender();
    }

    function syncDateTimeDraft(val) {
        const clean = String(val || '').trim();
        if (!clean) return;
        state.dateTime = clean;
        state.dateTimeManuallyEdited = true;
        if (!state.refManuallyEdited && !state.editingRecordId && /^\d{4}-\d{2}-\d{2}/.test(clean)) {
            state.refNo = global.AccountingStore.generateNextFundOpnameRef(state.dateTime);
        }
    }

    function onTabOpened() {
        if (state.editingRecordId) return;
        const S = global.AccountingStore;
        if (!S) return;
        state.dateTime = getLocalDateTimeValue();
        state.dateTimeManuallyEdited = false;
        if (!state.refManuallyEdited) {
            state.refNo = S.generateNextFundOpnameRef(state.dateTime);
        }
    }

    function onTabClosed() {
        if (state.editingRecordId) return;
        state.dateTime = '';
        state.dateTimeManuallyEdited = false;
        if (!state.refManuallyEdited) {
            state.refNo = '';
        }
    }

    function setDateTime(val) {
        state.dateTime = val || getLocalDateTimeValue();
        state.dateTimeManuallyEdited = Boolean(val);
        if (!state.refManuallyEdited && !state.editingRecordId) {
            state.refNo = global.AccountingStore.generateNextFundOpnameRef(state.dateTime);
        }
        rerender();
    }

    function setRefNo(val) {
        if (state.editingRecordId) return;
        state.refNo = val;
        state.refManuallyEdited = Boolean(String(val || '').trim());
    }

    function setCategoryFilter(catId) {
        state.categoryFilter = catId || 'SEMUA';
        rerender();
    }

    function setSearch(val) {
        state.search = val;
        const tbody = document.getElementById('opd-grid-tbody');
        if (tbody) {
            tbody.innerHTML = renderGridRowsHtml();
            updateSummaryBarDom();
        } else {
            rerender();
        }
    }

    function clearDrafts() {
        state.drafts = {};
        if (!state.editingRecordId) {
            ensureSessionHeader(true);
        }
        rerender();
        notify('Seluruh input opname pada lembar kerja telah dikosongkan.', 'info');
    }

    function cancelEditMode() {
        state.editingRecordId = '';
        state.lockedSystemBalances = null;
        state.editWarningRecordId = '';
        state.editWarningImpact = null;
        state.drafts = {};
        state.confirmOpen = false;
        state.confirmPayload = null;
        ensureSessionHeader(true);
        rerender();
        notify('Mode Edit dibatalkan. Lembar kerja kembali ke sesi opname baru.', 'info');
    }

    function enterEditMode(rec) {
        if (!rec) return;
        state.editingRecordId = rec.id || rec.refNo;
        state.lockedSystemBalances = typeof global.AccountingStore?.getLockedOpnameSystemMap === 'function'
            ? global.AccountingStore.getLockedOpnameSystemMap(rec)
            : null;
        state.dateTime = getLocalDateTimeValue(new Date(rec.dateTime || rec.date));
        state.dateTimeManuallyEdited = true;
        state.refNo = rec.refNo || rec.id;
        state.refManuallyEdited = true;
        state.categoryFilter = 'SEMUA';
        state.search = '';
        state.detailRecordId = '';
        state.deleteRecordId = '';
        state.deleteChronologyImpact = null;
        state.deleteWarningAck = false;
        state.editWarningRecordId = '';
        state.editWarningImpact = null;
        state.confirmOpen = false;
        state.confirmPayload = null;
        state.drafts = {};

        const sourceRows = Array.isArray(rec.checkedLines) && rec.checkedLines.length
            ? rec.checkedLines
            : (Array.isArray(rec.lines) ? rec.lines : []);
        sourceRows.forEach(r => {
            const key = String(r?.accountCode || '').trim().toUpperCase();
            if (!key) return;
            const rawNum = Math.round(Number(r.actualBalance) || 0);
            state.drafts[key] = {
                actualRaw: formatLiveInteger(String(rawNum)),
                note: String(r.note || '')
            };
        });

        state.subTab = 'lembar';
        rerender();
        notify(`Mode Edit aktif untuk ${rec.refNo || rec.id}. Saldo Sistem terkunci pada nilai historis dokumen.`, 'info');
    }

    function startEditHistory(recordId) {
        if (!canExecuteAdjustment()) {
            notify('Akses ditolak: Anda tidak memiliki izin Kelola Dompet untuk mengedit riwayat opname.', 'error');
            return;
        }
        const rec = global.AccountingStore.getFundOpnameHistory().find(r => r.id === recordId || r.refNo === recordId);
        if (!rec) {
            notify('Data riwayat opname tidak ditemukan.', 'error');
            return;
        }
        const impact = typeof global.AccountingStore?.getOpnameChronologyImpact === 'function'
            ? global.AccountingStore.getOpnameChronologyImpact(rec)
            : { hasNewerActivity: false };
        if (impact && impact.hasNewerActivity) {
            state.editWarningRecordId = rec.id || rec.refNo;
            state.editWarningImpact = impact;
            rerender();
            return;
        }
        enterEditMode(rec);
    }

    function closeEditWarning() {
        if (state.busy) return;
        state.editWarningRecordId = '';
        state.editWarningImpact = null;
        rerender();
    }

    function confirmEditWarning() {
        if (!state.editWarningRecordId) return;
        const rec = global.AccountingStore.getFundOpnameHistory().find(
            r => r.id === state.editWarningRecordId || r.refNo === state.editWarningRecordId
        );
        state.editWarningRecordId = '';
        state.editWarningImpact = null;
        if (!rec) {
            notify('Data riwayat opname tidak ditemukan.', 'error');
            rerender();
            return;
        }
        enterEditMode(rec);
    }

    function refreshBalances() {
        if (state.editingRecordId) {
            notify('Mode Edit aktif: Saldo Sistem tetap dikunci pada snapshot historis dokumen ini.', 'info');
            return;
        }
        global.AccountingStore.ensureAccountingState();
        if (!state.dateTimeManuallyEdited) {
            state.dateTime = getLocalDateTimeValue();
            if (!state.refManuallyEdited) {
                state.refNo = global.AccountingStore.generateNextFundOpnameRef(state.dateTime);
            }
        }
        rerender();
        notify('Saldo sistem terbaru berhasil dimuat ulang.', 'info');
    }

    function requestSaveConfirmation() {
        if (!canExecuteAdjustment()) {
            notify('Akses ditolak: Anda tidak memiliki izin Kelola Dompet untuk menyesuaikan saldo.', 'error');
            return;
        }
        ensureSessionHeader(false);
        const S = global.AccountingStore;
        const editingRec = getEditingRecord();
        const allAccounts = S.getFundOpnameAccounts();
        const entries = [];
        const adjusted = [];
        const journalAdjusted = [];

        allAccounts.forEach(acc => {
            const d = getDraft(acc.code);
            const parsed = parseFormattedInteger(d.actualRaw);
            if (parsed === null) return;
            const sysBal = getEffectiveSystemBalance(acc);
            const diff = parsed - sysBal;
            const histBefore = typeof S.getWalletHistoryBalanceBefore === 'function'
                ? S.getWalletHistoryBalanceBefore(acc, state.dateTime, editingRec)
                : sysBal;
            const journalAdj = parsed - histBefore;
            const rawNote = String(d.note || '').trim();
            const effectiveNote = rawNote || ((diff !== 0 || journalAdj !== 0) ? formatDefaultOpnameNote(acc.name) : '');
            const rowObj = {
                accountCode: acc.code,
                accountName: acc.name,
                category: acc.category,
                actualRaw: d.actualRaw,
                actualBalance: parsed,
                systemBalance: sysBal,
                difference: diff,
                historyBalanceBefore: histBefore,
                journalAdjustment: journalAdj,
                note: rawNote
            };
            entries.push(rowObj);
            if (diff !== 0 || journalAdj !== 0) {
                adjusted.push({
                    ...rowObj,
                    note: effectiveNote
                });
            }
            if (journalAdj !== 0) {
                journalAdjusted.push({
                    ...rowObj,
                    note: effectiveNote
                });
            }
        });

        if (!editingRec && adjusted.length === 0 && journalAdjusted.length === 0) {
            notify('Belum ada akun dengan selisih (Selisih != 0). Isi Saldo Aktual pada akun yang berselisih terlebih dahulu.', 'error');
            return;
        }
        if (editingRec && entries.length === 0) {
            notify('Isi minimal satu akun Saldo Aktual untuk menyimpan perubahan opname.', 'error');
            return;
        }

        state.confirmPayload = {
            editingRecordId: editingRec ? (editingRec.id || editingRec.refNo) : '',
            isEdit: Boolean(editingRec),
            dateTime: state.dateTime,
            refNo: editingRec ? (editingRec.refNo || editingRec.id) : (String(state.refNo || '').trim() || S.generateNextFundOpnameRef(state.dateTime)),
            categoryFilterSnapshot: state.categoryFilter,
            entries,
            adjusted,
            journalAdjusted
        };
        state.confirmOpen = true;
        rerender();
    }

    function closeConfirmation() {
        state.confirmOpen = false;
        state.confirmPayload = null;
        rerender();
    }

    async function executeConfirmedSave() {
        if (!state.confirmPayload || state.busy) return;
        state.busy = true;
        const payload = state.confirmPayload;
        try {
            const res = await global.AccountingStore.saveFundOpname({
                dateTime: payload.dateTime,
                refNo: payload.refNo,
                categoryFilterSnapshot: payload.categoryFilterSnapshot,
                entries: payload.entries,
                editingRecordId: payload.editingRecordId || ''
            });
            if (!res.ok) {
                notify(res.error || 'Gagal menyimpan opname sumber dana.', 'error');
                state.busy = false;
                state.confirmOpen = false;
                rerender();
                return;
            }
            state.confirmOpen = false;
            state.confirmPayload = null;
            state.editingRecordId = '';
            state.lockedSystemBalances = null;
            state.drafts = {};
            state.busy = false;
            ensureSessionHeader(true);
            state.detailRecordId = res.record.id;
            state.subTab = 'riwayat';
            notify(
                res.isEdit
                    ? (res.journalNo
                        ? `Perubahan Opname ${res.record.refNo} berhasil disimpan! Jurnal penyesuaian ${res.journalNo} telah diperbarui.`
                        : `Perubahan Opname ${res.record.refNo} berhasil disimpan tanpa selisih (jurnal penyesuaian lama dibatalkan).`)
                    : `Opname ${res.record.refNo} berhasil disimpan! Jurnal penyesuaian ${res.journalNo} telah dibuat.`,
                'success'
            );
            rerender();
        } catch (err) {
            state.busy = false;
            notify(err?.message || 'Terjadi kesalahan saat menyimpan opname sumber dana.', 'error');
            rerender();
        }
    }

    function openHistoryDetail(id) {
        state.detailRecordId = id || '';
        rerender();
    }

    function closeHistoryDetail() {
        state.detailRecordId = '';
        rerender();
    }

    function requestDeleteHistory(recordId) {
        if (!canExecuteAdjustment()) {
            notify('Akses ditolak: Anda tidak memiliki izin Kelola Dompet untuk menghapus riwayat opname.', 'error');
            return;
        }
        const rec = global.AccountingStore.getFundOpnameHistory().find(r => r.id === recordId || r.refNo === recordId);
        if (!rec) {
            notify('Data riwayat opname tidak ditemukan.', 'error');
            return;
        }
        state.deleteRecordId = rec.id || rec.refNo;
        state.deleteChronologyImpact = typeof global.AccountingStore?.getOpnameChronologyImpact === 'function'
            ? global.AccountingStore.getOpnameChronologyImpact(rec)
            : null;
        state.deleteWarningAck = false;
        rerender();
    }

    function setDeleteWarningAck(checked) {
        state.deleteWarningAck = Boolean(checked);
        const btn = document.getElementById('opd-del-confirm-btn');
        if (btn) btn.disabled = !state.deleteWarningAck || state.busy;
    }

    function closeDeleteConfirm() {
        if (state.busy) return;
        state.deleteRecordId = '';
        state.deleteChronologyImpact = null;
        state.deleteWarningAck = false;
        rerender();
    }

    async function executeConfirmedDelete() {
        if (!state.deleteRecordId || state.busy) return;
        if (state.deleteChronologyImpact?.hasNewerActivity && !state.deleteWarningAck) {
            notify('Centang konfirmasi peringatan kronologis terlebih dahulu sebelum menghapus opname lama.', 'error');
            return;
        }
        state.busy = true;
        const targetId = state.deleteRecordId;
        try {
            const res = await global.AccountingStore.deleteFundOpname(targetId);
            state.busy = false;
            state.deleteRecordId = '';
            state.deleteChronologyImpact = null;
            state.deleteWarningAck = false;
            if (!res.ok) {
                notify(res.error || 'Gagal menghapus riwayat opname sumber dana.', 'error');
                rerender();
                return;
            }
            const delRef = res.deletedRecord?.refNo || res.deletedRecord?.id || targetId;
            const delJrn = res.deletedRecord?.journalRef || `JRN-${delRef}`;
            if (state.detailRecordId === targetId || state.detailRecordId === res.deletedRecord?.id) {
                state.detailRecordId = '';
            }
            if (state.editingRecordId && (state.editingRecordId === targetId || state.editingRecordId === res.deletedRecord?.id)) {
                state.editingRecordId = '';
                state.lockedSystemBalances = null;
                state.drafts = {};
                ensureSessionHeader(true);
            }
            notify(`Riwayat opname ${delRef} & jurnal ${delJrn} berhasil dihapus, saldo sumber dana dipulihkan.`, 'success');
            rerender();
        } catch (err) {
            state.busy = false;
            notify(err?.message || 'Terjadi kesalahan saat menghapus riwayat opname.', 'error');
            rerender();
        }
    }

    function setHistorySearch(val) {
        state.historySearch = val;
        rerender();
    }

    function getStoreMeta() {
        const s = (global.appState && global.appState.settings) || {};
        return {
            storeName: s.storeName || 'DONET CELL / EraPOS',
            storeAddress: s.storeAddress || '',
            storePhone: s.storePhone || ''
        };
    }

    function buildPrintableReportHtml(record) {
        const store = getStoreMeta();
        const rows = Array.isArray(record.lines) ? record.lines : [];
        const sum = record.summary || {};
        const net = Number(sum.netDifference) || 0;
        return `
            <div class="opd-pdf-sheet" style="width:760px;background:#ffffff;color:#0f172a;padding:24px 28px;font-family:Tahoma,'Segoe UI',Arial,sans-serif;font-size:11.5px;line-height:1.45;box-sizing:border-box;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #14532d;padding-bottom:10px;margin-bottom:14px;">
                    <div>
                        <div style="font-size:16px;font-weight:800;color:#14532d;text-transform:uppercase;">${esc(store.storeName)}</div>
                        ${store.storeAddress ? `<div style="font-size:10.5px;color:#475569;">${esc(store.storeAddress)}</div>` : ''}
                        ${store.storePhone ? `<div style="font-size:10.5px;color:#475569;">Telp: ${esc(store.storePhone)}</div>` : ''}
                    </div>
                    <div style="text-align:right;">
                        <div style="font-size:14px;font-weight:800;color:#14532d;">BERITA ACARA OPNAME SUMBER DANA</div>
                        <div style="font-family:'JetBrains Mono',Consolas,monospace;font-size:11.5px;font-weight:700;">No. Ref: ${esc(record.refNo || record.id)}</div>
                        <div style="font-size:10.5px;color:#475569;">No. Jurnal: ${esc(record.journalRef || '-')}</div>
                    </div>
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;background:#f8fafc;border:1px solid #cbd5e1;padding:8px 10px;">
                    <div><strong>Tanggal &amp; Jam Opname:</strong> ${esc(formatDateTimeDisplay(record.dateTime || record.date))}</div>
                    <div><strong>Petugas Pelaksana:</strong> ${esc(record.user || '-')}</div>
                    <div><strong>Akun Diperiksa:</strong> ${Number(sum.checkedCount) || rows.length} akun</div>
                    <div><strong>Akun Disesuaikan:</strong> ${Number(sum.adjustedCount) || rows.length} akun (Read-Only / Terkunci)</div>
                </div>

                <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:12px;">
                    <thead>
                        <tr style="background:#14532d;color:#ffffff;">
                            <th style="border:1px solid #0f3f22;padding:5px 6px;text-align:left;width:78px;">Kode</th>
                            <th style="border:1px solid #0f3f22;padding:5px 6px;text-align:left;">Nama Sumber Dana</th>
                            <th style="border:1px solid #0f3f22;padding:5px 6px;text-align:right;width:110px;">Saldo Sistem</th>
                            <th style="border:1px solid #0f3f22;padding:5px 6px;text-align:right;width:110px;">Saldo Aktual</th>
                            <th style="border:1px solid #0f3f22;padding:5px 6px;text-align:right;width:110px;">Selisih</th>
                            <th style="border:1px solid #0f3f22;padding:5px 6px;text-align:left;">Keterangan</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows.map(r => {
                            const d = Number(r.difference) || 0;
                            const dColor = d < 0 ? '#b91c1c' : (d > 0 ? '#15803d' : '#334155');
                            const dTxt = d < 0 ? `-${fmtRp(Math.abs(d))}` : (d > 0 ? `+${fmtRp(d)}` : '0');
                            return `
                                <tr>
                                    <td style="border:1px solid #cbd5e1;padding:4px 6px;font-family:'JetBrains Mono',Consolas,monospace;">${esc(r.accountCode)}</td>
                                    <td style="border:1px solid #cbd5e1;padding:4px 6px;">${esc(r.accountName)}</td>
                                    <td style="border:1px solid #cbd5e1;padding:4px 6px;text-align:right;font-family:'JetBrains Mono',Consolas,monospace;">${fmtRp(r.systemBalance)}</td>
                                    <td style="border:1px solid #cbd5e1;padding:4px 6px;text-align:right;font-family:'JetBrains Mono',Consolas,monospace;">${fmtRp(r.actualBalance)}</td>
                                    <td style="border:1px solid #cbd5e1;padding:4px 6px;text-align:right;font-family:'JetBrains Mono',Consolas,monospace;font-weight:700;color:${dColor};">${dTxt}</td>
                                    <td style="border:1px solid #cbd5e1;padding:4px 6px;">${esc(r.note || '-')}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                    <tfoot>
                        <tr style="background:#ecfdf5;font-weight:700;color:#14532d;">
                            <td colspan="2" style="border:1px solid #cbd5e1;padding:5px 6px;">TOTAL RINGKASAN</td>
                            <td style="border:1px solid #cbd5e1;padding:5px 6px;text-align:right;font-family:'JetBrains Mono',Consolas,monospace;">Rp ${fmtRp(sum.totalSystemBalance || 0)}</td>
                            <td style="border:1px solid #cbd5e1;padding:5px 6px;text-align:right;font-family:'JetBrains Mono',Consolas,monospace;">Rp ${fmtRp(sum.totalActualBalance || 0)}</td>
                            <td style="border:1px solid #cbd5e1;padding:5px 6px;text-align:right;font-family:'JetBrains Mono',Consolas,monospace;color:${net < 0 ? '#b91c1c' : (net > 0 ? '#15803d' : '#14532d')};">${net < 0 ? '-' : (net > 0 ? '+' : '')}Rp ${fmtRp(Math.abs(net))}</td>
                            <td style="border:1px solid #cbd5e1;padding:5px 6px;">${net < 0 ? 'Debet 6-9000 (Beban Selisih)' : (net > 0 ? 'Kredit 4-9000 (Pendapatan Selisih)' : 'Seimbang')}</td>
                        </tr>
                    </tfoot>
                </table>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-top:24px;text-align:center;font-size:11px;">
                    <div>
                        <div style="margin-bottom:48px;">Petugas Opname,</div>
                        <div style="font-weight:700;border-top:1px solid #64748b;display:inline-block;padding-top:3px;min-width:150px;">${esc(record.user || 'ADMIN')}</div>
                    </div>
                    <div>
                        <div style="margin-bottom:48px;">Disetujui Oleh,</div>
                        <div style="font-weight:700;border-top:1px solid #64748b;display:inline-block;padding-top:3px;min-width:150px;">Pemilik / Supervisor</div>
                    </div>
                </div>
            </div>
        `;
    }

    function ensurePrintCss() {
        if (printStyleInjected || document.getElementById('opd-print-styles')) {
            printStyleInjected = true;
            return;
        }
        const css = `
            #opd-print-stage { display: none; }
            @media print {
                body.opd-printing > *:not(#opd-print-stage) { display: none !important; }
                body.opd-printing { overflow: visible !important; background: #ffffff !important; }
                body.opd-printing #opd-print-stage {
                    display: block !important;
                    position: static !important;
                    width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                }
            }
        `;
        const st = document.createElement('style');
        st.id = 'opd-print-styles';
        st.textContent = css;
        document.head.appendChild(st);
        printStyleInjected = true;
    }

    function printRecordPdf(recordId) {
        const record = global.AccountingStore.getFundOpnameHistory().find(r => r.id === recordId);
        if (!record) return;
        ensurePrintCss();
        let stage = document.getElementById('opd-print-stage');
        if (!stage) {
            stage = document.createElement('div');
            stage.id = 'opd-print-stage';
            document.body.appendChild(stage);
        }
        stage.innerHTML = buildPrintableReportHtml(record);
        document.body.classList.add('opd-printing');

        let cleaned = false;
        const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            document.body.classList.remove('opd-printing');
            global.removeEventListener('afterprint', cleanup);
        };
        global.addEventListener('afterprint', cleanup);
        setTimeout(() => {
            global.print();
            setTimeout(cleanup, 1500);
        }, 60);
    }

    function buildSingleImagePdfBlob(jpegDataUrl, imgWidthPx, imgHeightPx) {
        const base64 = jpegDataUrl.split(',')[1] || '';
        const binStr = atob(base64);
        const imgBytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) imgBytes[i] = binStr.charCodeAt(i);

        // A4 portrait 595 x 842 pt with 24pt margin
        const pageW = 595.28;
        const pageH = 841.89;
        const margin = 24;
        const maxW = pageW - margin * 2;
        const maxH = pageH - margin * 2;
        const scale = Math.min(maxW / imgWidthPx, maxH / imgHeightPx);
        const drawW = (imgWidthPx * scale).toFixed(2);
        const drawH = (imgHeightPx * scale).toFixed(2);
        const posX = margin.toFixed(2);
        const posY = (pageH - margin - parseFloat(drawH)).toFixed(2);

        const contentStream = `q\n${drawW} 0 0 ${drawH} ${posX} ${posY} cm\n/Im0 Do\nQ\n`;
        const enc = new TextEncoder();
        const chunks = [];
        const offsets = [0];
        let byteLen = 0;

        const pushStr = (s) => {
            const b = enc.encode(s);
            chunks.push(b);
            byteLen += b.length;
        };
        const pushBytes = (b) => {
            chunks.push(b);
            byteLen += b.length;
        };

        pushStr('%PDF-1.4\n');
        offsets.push(byteLen);
        pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
        offsets.push(byteLen);
        pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
        offsets.push(byteLen);
        pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
        offsets.push(byteLen);
        pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidthPx} /Height ${imgHeightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`);
        pushBytes(imgBytes);
        pushStr('\nendstream\nendobj\n');
        offsets.push(byteLen);
        pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

        const xrefStart = byteLen;
        pushStr(`xref\n0 6\n0000000000 65535 f \n`);
        for (let i = 1; i <= 5; i++) {
            pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
        }
        pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);
        return new Blob(chunks, { type: 'application/pdf' });
    }

    async function downloadRecordPdf(recordId) {
        const record = global.AccountingStore.getFundOpnameHistory().find(r => r.id === recordId);
        if (!record) return;
        if (typeof global.html2canvas !== 'function') {
            printRecordPdf(recordId);
            return;
        }

        const holder = document.createElement('div');
        holder.style.position = 'fixed';
        holder.style.left = '-9999px';
        holder.style.top = '0';
        holder.style.zIndex = '-1';
        holder.innerHTML = buildPrintableReportHtml(record);
        document.body.appendChild(holder);

        try {
            const sheetEl = holder.firstElementChild;
            const canvas = await global.html2canvas(sheetEl, {
                scale: 2,
                backgroundColor: '#ffffff',
                logging: false
            });
            const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
            const pdfBlob = buildSingleImagePdfBlob(dataUrl, canvas.width, canvas.height);
            const url = URL.createObjectURL(pdfBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Opname_Dana_${record.refNo || record.id}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            notify(`Laporan PDF ${record.refNo || record.id} berhasil diunduh.`, 'success');
        } catch (err) {
            console.error('Gagal membuat PDF:', err);
            notify('Mengalihkan ke dialog cetak PDF browser.', 'info');
            printRecordPdf(recordId);
        } finally {
            holder.remove();
        }
    }

    function renderGridRowsHtml() {
        const accounts = getFilteredAccounts();
        if (!accounts.length) {
            return `
                <tr>
                    <td colspan="6" class="text-center py-8 text-slate-500">
                        Tidak ada akun sumber dana yang cocok dengan filter atau pencarian saat ini.
                    </td>
                </tr>
            `;
        }

        return accounts.map((acc, idx) => {
            const d = getDraft(acc.code);
            const st = computeRowStatus(acc);
            const rowBg = st.hasInput && st.diff < 0
                ? 'bg-red-50/40'
                : (st.hasInput && st.diff > 0 ? 'bg-emerald-50/40' : '');
            const catLabel = CATEGORY_LABELS[acc.category] || acc.category;

            return `
                <tr data-opd-row="${esc(acc.code)}" class="${rowBg} hover:bg-[#ecfdf5]/60">
                    <td class="font-mono font-bold text-[#14532d] whitespace-nowrap">${esc(acc.code)}</td>
                    <td>
                        <div class="font-semibold text-slate-900 leading-tight">${esc(acc.name)}</div>
                        <div class="text-[10px] text-slate-500">${esc(catLabel)}</div>
                    </td>
                    <td class="text-right font-mono tabular-nums font-semibold text-slate-800 bg-slate-50/80 whitespace-nowrap">
                        ${fmtRp(st.systemBalance)}
                    </td>
                    <td class="p-1">
                        <input type="text"
                            inputmode="numeric"
                            data-opd-actual="${esc(acc.code)}"
                            value="${esc(d.actualRaw)}"
                            placeholder="Kosongkan jika belum cek"
                            oninput="AkuntansiOpnameDana.onActualInput(this)"
                            onfocus="this.select && this.select()"
                            onkeydown="AkuntansiOpnameDana.handleGridKeydown(event, 'actual', ${idx})"
                            class="ipos5-input w-full text-right font-mono tabular-nums font-bold text-[#14532d]">
                    </td>
                    <td data-opd-diff="${esc(acc.code)}" class="text-right font-mono tabular-nums whitespace-nowrap">
                        ${buildDiffDisplayHtml(st)}
                    </td>
                    <td class="p-1">
                        <input type="text"
                            data-opd-note="${esc(acc.code)}"
                            value="${esc(d.note)}"
                            placeholder="Catatan (opsional)"
                            oninput="AkuntansiOpnameDana.onNoteInput(this)"
                            onkeydown="AkuntansiOpnameDana.handleGridKeydown(event, 'note', ${idx})"
                            class="ipos5-input w-full">
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderConfirmationModal() {
        const p = state.confirmPayload;
        if (!state.confirmOpen || !p) return '';
        const displayRows = p.adjusted.length ? p.adjusted : p.entries;
        const jrnRows = Array.isArray(p.journalAdjusted) ? p.journalAdjusted : p.adjusted;
        const totSys = displayRows.reduce((s, r) => s + r.systemBalance, 0);
        const totAct = displayRows.reduce((s, r) => s + r.actualBalance, 0);
        const net = totAct - totSys;

        return `
            <div class="ipos5-modal-backdrop" onclick="if(event.target===this)AkuntansiOpnameDana.closeConfirmation()">
                <div class="ipos5-modal-card w-full max-w-3xl">
                    <div class="ipos5-modal-head">
                        <span><i class="fas fa-clipboard-check mr-1.5"></i>${p.isEdit ? 'Konfirmasi Simpan Perubahan Opname' : 'Konfirmasi Simpan &amp; Sesuaikan Saldo'}</span>
                        <button type="button" onclick="AkuntansiOpnameDana.closeConfirmation()" class="text-white hover:text-amber-300 font-bold px-1">&times;</button>
                    </div>
                    <div class="p-3 space-y-2.5 bg-white">
                        <div class="text-[11px] ${p.isEdit ? 'text-amber-900 bg-amber-50 border-amber-200' : 'text-slate-700 bg-[#ecfdf5] border-[#bbf7d0]'} border rounded-[2px] px-2.5 py-2">
                            ${p.isEdit
                                ? (jrnRows.length > 0
                                    ? `Mode Edit <b>${esc(p.refNo)}</b>: Kolom <b>Saldo Sistem</b> tetap dikunci pada nilai historis dokumen. Jurnal <b>JRN-${esc(p.refNo)}</b> diselaraskan terhadap saldo riwayat tepat sebelum opname agar <b>Saldo Akhir Riwayat Sumber Dana = Saldo Aktual</b> pada <b>${jrnRows.length} akun</b>.`
                                    : `Mode Edit <b>${esc(p.refNo)}</b>: Saldo riwayat tepat sebelum opname sudah sama dengan <b>Saldo Aktual</b>. Jurnal penyesuaian <b>JRN-${esc(p.refNo)}</b> akan dibatalkan sehingga Saldo Akhir Riwayat Sumber Dana tetap sama persis dengan Saldo Aktual.`)
                                : `Sistem akan membuat Jurnal Penyesuaian Umum otomatis (<b>JRN-${esc(p.refNo)}</b>) pada <b>${jrnRows.length} akun sumber dana</b> sehingga Saldo Akhir di Riwayat Sumber Dana tepat pada waktu opname sama persis dengan Saldo Aktual.`}
                        </div>

                        <div class="ipos5-table-box max-h-60">
                            <table class="ipos5-table">
                                <thead>
                                    <tr>
                                        <th class="text-left">Kode</th>
                                        <th class="text-left">Nama Sumber Dana</th>
                                        <th class="text-right">Saldo Sistem</th>
                                        <th class="text-right">Saldo Aktual</th>
                                        <th class="text-right">Selisih</th>
                                        <th class="text-left">Jurnal Lawan</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${displayRows.map(r => {
                                        const jrnAdj = r.journalAdjustment !== undefined ? Math.round(Number(r.journalAdjustment) || 0) : Math.round(Number(r.difference) || 0);
                                        const jrnDiffers = jrnAdj !== r.difference;
                                        return `
                                        <tr>
                                            <td class="font-mono font-bold text-[#14532d]">${esc(r.accountCode)}</td>
                                            <td>
                                                <div class="font-semibold">${esc(r.accountName)}</div>
                                                <div class="text-[10px] text-slate-500">Ket: ${esc(r.note || '-')}</div>
                                                ${jrnDiffers ? `<div class="text-[10px] text-[#14532d] font-mono">Sblm Opname (Riwayat): Rp ${fmtRp(r.historyBalanceBefore ?? r.systemBalance)} · Jurnal: ${jrnAdj < 0 ? `-${fmtRp(Math.abs(jrnAdj))}` : `+${fmtRp(jrnAdj)}`}</div>` : ''}
                                            </td>
                                            <td class="text-right font-mono tabular-nums">${fmtRp(r.systemBalance)}</td>
                                            <td class="text-right font-mono tabular-nums font-bold">${fmtRp(r.actualBalance)}</td>
                                            <td class="text-right font-mono tabular-nums font-bold ${r.difference < 0 ? 'text-red-700' : (r.difference > 0 ? 'text-emerald-700' : 'text-slate-600')}">
                                                ${r.difference < 0 ? `-${fmtRp(Math.abs(r.difference))}` : (r.difference > 0 ? `+${fmtRp(r.difference)}` : '0')}
                                            </td>
                                            <td class="text-[10.5px]">
                                                ${jrnAdj < 0
                                                    ? '<span class="text-red-700 font-semibold">Debet 6-9000 Beban Selisih</span>'
                                                    : (jrnAdj > 0
                                                        ? '<span class="text-emerald-700 font-semibold">Kredit 4-9000 Pendapatan Selisih</span>'
                                                        : '<span class="text-slate-500">Tanpa Jurnal (Sesuai)</span>')}
                                            </td>
                                        </tr>
                                    `;
                                    }).join('')}
                                </tbody>
                                <tfoot>
                                    <tr class="bg-[#f3f4f6] font-bold text-[#14532d]">
                                        <td colspan="2">TOTAL PENYESUAIAN</td>
                                        <td class="text-right font-mono tabular-nums">${fmtRp(totSys)}</td>
                                        <td class="text-right font-mono tabular-nums">${fmtRp(totAct)}</td>
                                        <td class="text-right font-mono tabular-nums ${net < 0 ? 'text-red-700' : (net > 0 ? 'text-emerald-700' : '')}">
                                            ${net < 0 ? `-${fmtRp(Math.abs(net))}` : (net > 0 ? `+${fmtRp(net)}` : '0')}
                                        </td>
                                        <td></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        <div class="flex items-center justify-end gap-2 pt-1">
                            <button type="button" onclick="AkuntansiOpnameDana.closeConfirmation()" class="ipos5-btn px-3" ${state.busy ? 'disabled' : ''}>Batal</button>
                            <button type="button" onclick="AkuntansiOpnameDana.executeConfirmedSave()" class="ipos5-btn-primary px-4" ${state.busy ? 'disabled' : ''}>
                                <i class="fas fa-check-circle mr-1"></i>${state.busy ? 'Memproses...' : 'Ya, Proses & Simpan Saldo'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderHistoryDetailModal() {
        if (!state.detailRecordId) return '';
        const rec = global.AccountingStore.getFundOpnameHistory().find(r => r.id === state.detailRecordId);
        if (!rec) return '';
        const lines = Array.isArray(rec.lines) ? rec.lines : [];
        const sum = rec.summary || {};
        const net = Number(sum.netDifference) || 0;

        const canManage = canExecuteAdjustment();
        return `
            <div class="ipos5-modal-backdrop" onclick="if(event.target===this)AkuntansiOpnameDana.closeHistoryDetail()">
                <div class="ipos5-modal-card w-full max-w-4xl">
                    <div class="ipos5-modal-head">
                        <span><i class="fas fa-clipboard-list mr-1.5"></i>Detail Riwayat Opname Dana · ${esc(rec.refNo || rec.id)}</span>
                        <button type="button" onclick="AkuntansiOpnameDana.closeHistoryDetail()" class="text-white hover:text-amber-300 font-bold px-1">&times;</button>
                    </div>
                    <div class="p-3 space-y-2.5 bg-white">
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] bg-slate-50 border border-slate-200 p-2 rounded-[2px]">
                            <div><span class="text-slate-500">No. Referensi:</span> <b class="font-mono text-[#14532d]">${esc(rec.refNo || rec.id)}</b></div>
                            <div><span class="text-slate-500">Tanggal:</span> <b>${esc(formatDateTimeDisplay(rec.dateTime || rec.date))}</b></div>
                            <div><span class="text-slate-500">Petugas:</span> <b>${esc(rec.user || '-')}</b></div>
                            <div><span class="text-slate-500">Jurnal:</span> <b class="font-mono">${esc(rec.journalRef || '-')}</b></div>
                        </div>

                        <div class="ipos5-table-box max-h-72">
                            <table class="ipos5-table">
                                <thead>
                                    <tr>
                                        <th class="text-left w-24">Kode</th>
                                        <th class="text-left">Nama Sumber Dana</th>
                                        <th class="text-right w-32">Saldo Sistem</th>
                                        <th class="text-right w-32">Saldo Aktual</th>
                                        <th class="text-right w-36">Selisih</th>
                                        <th class="text-left">Keterangan</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${lines.map(r => {
                                        const d = Number(r.difference) || 0;
                                        return `
                                            <tr>
                                                <td class="font-mono font-bold text-[#14532d]">${esc(r.accountCode)}</td>
                                                <td>${esc(r.accountName)}</td>
                                                <td class="text-right font-mono tabular-nums">${fmtRp(r.systemBalance)}</td>
                                                <td class="text-right font-mono tabular-nums font-semibold">${fmtRp(r.actualBalance)}</td>
                                                <td class="text-right font-mono tabular-nums font-bold ${d < 0 ? 'text-red-700' : (d > 0 ? 'text-emerald-700' : '')}">
                                                    ${d < 0 ? `-${fmtRp(Math.abs(d))}` : (d > 0 ? `+${fmtRp(d)}` : '0')}
                                                </td>
                                                <td>${esc(r.note || '-')}</td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                                <tfoot>
                                    <tr class="bg-[#ecfdf5] font-bold text-[#14532d]">
                                        <td colspan="2">TOTAL (${Number(sum.checkedCount) || lines.length} Akun Diperiksa)</td>
                                        <td class="text-right font-mono tabular-nums">Rp ${fmtRp(sum.totalSystemBalance || 0)}</td>
                                        <td class="text-right font-mono tabular-nums">Rp ${fmtRp(sum.totalActualBalance || 0)}</td>
                                        <td class="text-right font-mono tabular-nums ${net < 0 ? 'text-red-700' : (net > 0 ? 'text-emerald-700' : '')}">
                                            ${net < 0 ? `-${fmtRp(Math.abs(net))}` : (net > 0 ? `+${fmtRp(net)}` : '0')}
                                        </td>
                                        <td class="text-[10px] text-slate-600">${rec.updatedAt ? `Diperbarui: ${esc(formatDateTimeDisplay(rec.updatedAt))}` : 'Tersinkron dengan Jurnal & Sumber Dana'}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div class="flex items-center gap-1.5">
                                ${canManage ? `
                                    <button type="button" onclick="AkuntansiOpnameDana.startEditHistory('${esc(rec.id)}')" class="ipos5-btn border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 whitespace-nowrap shrink-0">
                                        <i class="fas fa-edit mr-1"></i>Edit Opname
                                    </button>
                                    <button type="button" onclick="AkuntansiOpnameDana.requestDeleteHistory('${esc(rec.id)}')" class="ipos5-btn border-red-300 bg-red-50 text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0">
                                        <i class="fas fa-trash-alt mr-1"></i>Hapus
                                    </button>
                                ` : ''}
                            </div>
                            <div class="flex items-center gap-2">
                                <button type="button" onclick="AkuntansiOpnameDana.printRecordPdf('${esc(rec.id)}')" class="ipos5-btn whitespace-nowrap shrink-0">
                                    <i class="fas fa-print mr-1"></i>Cetak PDF
                                </button>
                                <button type="button" onclick="AkuntansiOpnameDana.downloadRecordPdf('${esc(rec.id)}')" class="ipos5-btn-primary whitespace-nowrap shrink-0">
                                    <i class="fas fa-file-pdf mr-1"></i>Unduh PDF
                                </button>
                                <button type="button" onclick="AkuntansiOpnameDana.closeHistoryDetail()" class="ipos5-btn whitespace-nowrap shrink-0">Tutup</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderEditChronologyWarningModal() {
        if (!state.editWarningRecordId || !state.editWarningImpact) return '';
        const rec = global.AccountingStore.getFundOpnameHistory().find(
            r => r.id === state.editWarningRecordId || r.refNo === state.editWarningRecordId
        );
        if (!rec) return '';
        const imp = state.editWarningImpact;
        const parts = [];
        if (imp.newerOpnameCount > 0) {
            const refs = (imp.newerOpnameRefs || []).length ? ` (${imp.newerOpnameRefs.join(', ')})` : '';
            parts.push(`<b>${imp.newerOpnameCount} dokumen Opname Dana lebih baru</b>${esc(refs)}`);
        }
        if (imp.newerTxCount > 0) {
            parts.push(`<b>${imp.newerTxCount} transaksi sumber dana lain</b> setelah waktu dokumen ini`);
        }

        return `
            <div class="ipos5-modal-backdrop" onclick="if(event.target===this)AkuntansiOpnameDana.closeEditWarning()">
                <div class="ipos5-modal-card w-full max-w-lg">
                    <div class="ipos5-modal-head" style="background:#1B5E20;">
                        <span><i class="fas fa-exclamation-triangle mr-1.5 text-amber-300"></i>Peringatan Edit Opname Dana Lama</span>
                        <button type="button" onclick="AkuntansiOpnameDana.closeEditWarning()" class="text-white hover:text-amber-300 font-bold px-1">&times;</button>
                    </div>
                    <div class="p-3.5 space-y-3 bg-white text-[11.5px] text-slate-800">
                        <div class="bg-amber-50 border border-amber-300 text-amber-950 rounded-[2px] px-3 py-2.5 leading-relaxed">
                            <div class="font-bold text-amber-900 mb-1">
                                <i class="fas fa-history mr-1"></i>Dokumen <span class="font-mono">${esc(rec.refNo || rec.id)}</span> (${esc(formatDateTimeDisplay(rec.dateTime || rec.date))}) bukan transaksi terakhir.
                            </div>
                            <div>
                                Sudah tercatat ${parts.join(' dan ')} setelah tanggal opname ini.
                            </div>
                        </div>
                        <div class="text-[11px] text-slate-700 leading-relaxed space-y-1">
                            <div>• Kolom <b>Saldo Sistem</b> saat Edit akan tetap dikunci pada <b>snapshot historis dokumen ini</b> (tidak menarik saldo berjalan hari ini).</div>
                            <div>• Jika Anda mengubah Saldo Aktual, perubahan hanya menggeser <b>selisih jurnal (${esc(rec.journalRef || `JRN-${rec.refNo || rec.id}`)})</b> sehingga saldo berjalan setelahnya di <b>Riwayat Sumber Dana</b> ikut bergeser secara kronologis.</div>
                        </div>
                        <div class="flex items-center justify-end gap-2 pt-1 border-t border-slate-200">
                            <button type="button" onclick="AkuntansiOpnameDana.closeEditWarning()" class="ipos5-btn px-3">Batal</button>
                            <button type="button" onclick="AkuntansiOpnameDana.confirmEditWarning()" class="ipos5-btn-primary px-4">
                                <i class="fas fa-edit mr-1"></i>Ya, Lanjut Edit Dokumen Lama
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderDeleteConfirmModal() {
        if (!state.deleteRecordId) return '';
        const rec = global.AccountingStore.getFundOpnameHistory().find(r => r.id === state.deleteRecordId || r.refNo === state.deleteRecordId);
        if (!rec) return '';
        const lines = Array.isArray(rec.lines) ? rec.lines : [];
        const jrnRef = rec.journalRef || `JRN-${rec.refNo || rec.id}`;
        const imp = state.deleteChronologyImpact;
        const hasNewer = Boolean(imp && imp.hasNewerActivity);
        const newerParts = [];
        if (imp?.newerOpnameCount > 0) {
            const refs = (imp.newerOpnameRefs || []).length ? ` (${imp.newerOpnameRefs.join(', ')})` : '';
            newerParts.push(`<b>${imp.newerOpnameCount} dokumen Opname Dana lebih baru</b>${esc(refs)}`);
        }
        if (imp?.newerTxCount > 0) {
            newerParts.push(`<b>${imp.newerTxCount} transaksi sumber dana</b> setelah tanggal opname ini`);
        }

        return `
            <div class="ipos5-modal-backdrop" onclick="if(event.target===this)AkuntansiOpnameDana.closeDeleteConfirm()">
                <div class="ipos5-modal-card w-full max-w-2xl">
                    <div class="ipos5-modal-head bg-red-800">
                        <span><i class="fas fa-exclamation-triangle mr-1.5"></i>Konfirmasi Hapus Riwayat Opname Dana</span>
                        <button type="button" onclick="AkuntansiOpnameDana.closeDeleteConfirm()" class="text-white hover:text-amber-300 font-bold px-1">&times;</button>
                    </div>
                    <div class="p-3 space-y-2.5 bg-white">
                        ${hasNewer ? `
                            <div class="text-[11px] text-amber-950 bg-amber-50 border-2 border-amber-400 rounded-[2px] px-2.5 py-2 space-y-1.5">
                                <div class="font-bold text-red-800">
                                    <i class="fas fa-exclamation-circle mr-1"></i>PERINGATAN KRONOLOGIS: Dokumen opname ini lebih lama daripada aktivitas setelahnya!
                                </div>
                                <div>
                                    Tercatat ${newerParts.join(' dan ')} setelah <b>${esc(formatDateTimeDisplay(rec.dateTime || rec.date))}</b>. Menghapus dokumen ini akan membatalkan penyesuaian historis dan menggeser seluruh saldo berjalan setelahnya di <b>Riwayat Sumber Dana</b>.
                                </div>
                                <label class="flex items-start gap-2 pt-1 cursor-pointer select-none font-semibold text-slate-900">
                                    <input type="checkbox" id="opd-del-ack" ${state.deleteWarningAck ? 'checked' : ''} onchange="AkuntansiOpnameDana.setDeleteWarningAck(this.checked)" class="mt-0.5 accent-[#1B5E20]">
                                    <span>Saya yakin dan memahami dampak perubahan saldo berjalan kronologis akibat penghapusan dokumen opname lama ini.</span>
                                </label>
                            </div>
                        ` : ''}

                        <div class="text-[11px] text-red-900 bg-red-50 border border-red-200 rounded-[2px] px-2.5 py-2">
                            Menghapus sesi <b>${esc(rec.refNo || rec.id)}</b> akan membatalkan serta menghapus jurnal penyesuaian <b>${esc(jrnRef)}</b> (4-9000 / 6-9000), menghapus entri mutasinya di <b>Riwayat Sumber Dana</b>, dan memulihkan saldo sumber dana di bawah ini:
                        </div>

                        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] bg-slate-50 border border-slate-200 p-2 rounded-[2px]">
                            <div><span class="text-slate-500">No. Referensi:</span> <b class="font-mono text-[#14532d]">${esc(rec.refNo || rec.id)}</b></div>
                            <div><span class="text-slate-500">Tanggal:</span> <b>${esc(formatDateTimeDisplay(rec.dateTime || rec.date))}</b></div>
                            <div><span class="text-slate-500">No. Jurnal:</span> <b class="font-mono">${esc(jrnRef)}</b></div>
                        </div>

                        <div class="ipos5-table-box max-h-56">
                            <table class="ipos5-table">
                                <thead>
                                    <tr>
                                        <th class="text-left">Kode</th>
                                        <th class="text-left">Nama Sumber Dana</th>
                                        <th class="text-right">Selisih Lama</th>
                                        <th class="text-right">Pemulihan Saldo</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${lines.map(r => {
                                        const d = Math.round(Number(r.difference) || 0);
                                        const jrnAmt = r.journalAdjustment !== undefined ? Math.round(Number(r.journalAdjustment) || 0) : d;
                                        const restore = -jrnAmt;
                                        return `
                                            <tr>
                                                <td class="font-mono font-bold text-[#14532d]">${esc(r.accountCode)}</td>
                                                <td>${esc(r.accountName)}</td>
                                                <td class="text-right font-mono tabular-nums ${jrnAmt < 0 ? 'text-red-700' : (jrnAmt > 0 ? 'text-emerald-700' : 'text-slate-600')}">
                                                    ${jrnAmt < 0 ? `-${fmtRp(Math.abs(jrnAmt))}` : (jrnAmt > 0 ? `+${fmtRp(jrnAmt)}` : '0')}
                                                </td>
                                                <td class="text-right font-mono tabular-nums font-bold ${restore >= 0 ? 'text-emerald-700' : 'text-red-700'}">
                                                    ${restore >= 0 ? `+Rp ${fmtRp(restore)}` : `-Rp ${fmtRp(Math.abs(restore))}`}
                                                </td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>

                        <div class="flex items-center justify-end gap-2 pt-1">
                            <button type="button" onclick="AkuntansiOpnameDana.closeDeleteConfirm()" class="ipos5-btn px-3" ${state.busy ? 'disabled' : ''}>Batal</button>
                            <button type="button" id="opd-del-confirm-btn" onclick="AkuntansiOpnameDana.executeConfirmedDelete()" class="ipos5-btn bg-red-700 hover:bg-red-800 text-white border-red-800 px-4 font-bold disabled:opacity-40 disabled:cursor-not-allowed" ${(state.busy || (hasNewer && !state.deleteWarningAck)) ? 'disabled' : ''}>
                                <i class="fas fa-trash-alt mr-1"></i>${state.busy ? 'Menghapus...' : 'Ya, Hapus &amp; Pulihkan Saldo'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderWorksheetTab() {
        ensureSessionHeader(false);
        const S = global.AccountingStore;
        const editingRec = getEditingRecord();
        const isEditMode = Boolean(editingRec);
        const visibleAccounts = getFilteredAccounts();
        const allAccounts = S.getFundOpnameAccounts();
        const visTotals = computeSummaryTotals(visibleAccounts);
        const allTotals = computeSummaryTotals(allAccounts);
        const canSave = canExecuteAdjustment();

        const cw = state.colWidths;
        const resizeHandle = (colKey) => `
            <span onmousedown="AkuntansiOpnameDana.startResizeColumn(event, '${colKey}')"
                title="Geser untuk mengubah lebar kolom"
                style="position:absolute;right:0;top:0;bottom:0;width:6px;cursor:col-resize;user-select:none;"></span>`;

        const net = allTotals.netDifference;
        const netClass = allTotals.checkedCount === 0
            ? 'text-slate-500'
            : (net < 0 ? 'text-red-700' : (net > 0 ? 'text-emerald-700' : 'text-slate-800'));
        const netLabel = allTotals.checkedCount === 0
            ? 'Rp 0'
            : (net < 0 ? `-Rp ${fmtRp(Math.abs(net))} (Tekor)` : (net > 0 ? `+Rp ${fmtRp(net)} (Lebih)` : 'Rp 0 (Sesuai)'));

        return `
            ${isEditMode ? `
                <div class="bg-amber-50 border border-amber-300 rounded-[2px] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950">
                    <div>
                        <i class="fas fa-lock mr-1 text-amber-700"></i>
                        <b>Mode Edit Riwayat Opname (${esc(editingRec.refNo || editingRec.id)})</b> — <b>Saldo Sistem</b> dikunci pada snapshot historis dokumen ini (tidak menarik saldo berjalan hari ini). Perubahan hanya memperbarui selisih jurnal (<b>${esc(editingRec.journalRef || `JRN-${editingRec.refNo}`)}</b>) secara kronologis.
                    </div>
                    <button type="button" onclick="AkuntansiOpnameDana.cancelEditMode()" class="ipos5-btn border-amber-400 bg-white text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0">
                        <i class="fas fa-times mr-1"></i>Batal Edit
                    </button>
                </div>
            ` : ''}

            <div class="ipos5-card p-2 space-y-2">
                <!-- Header Sesi: Tanggal/Jam & No Referensi -->
                <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
                    <div class="md:col-span-3">
                        <label class="ipos5-lbl">Tanggal &amp; Jam Opname</label>
                        <input type="datetime-local"
                            value="${esc(state.dateTime)}"
                            oninput="AkuntansiOpnameDana.syncDateTimeDraft(this.value)"
                            onchange="AkuntansiOpnameDana.setDateTime(this.value)"
                            class="ipos5-input w-full font-mono">
                    </div>
                    <div class="md:col-span-3">
                        <label class="ipos5-lbl">Nomor Referensi Opname ${isEditMode ? '<span class="text-[10px] text-amber-700 font-normal">(Terkunci saat Edit)</span>' : ''}</label>
                        <input type="text"
                            value="${esc(state.refNo)}"
                            ${isEditMode ? 'readonly' : 'oninput="AkuntansiOpnameDana.setRefNo(this.value)"'}
                            placeholder="OPD-YYYYMMDD-XXX"
                            class="ipos5-input w-full font-mono font-bold ${isEditMode ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : 'text-[#14532d]'}">
                    </div>
                    <div class="md:col-span-6">
                        <label class="ipos5-lbl">Cari Akun Sumber Dana</label>
                        <div class="flex items-center gap-1.5">
                            <input type="text"
                                id="opd-search-input"
                                value="${esc(state.search)}"
                                oninput="AkuntansiOpnameDana.setSearch(this.value)"
                                placeholder="Ketik kode atau nama akun (Kas, BCA, BRI, SeaBank, Order Kuota, Dflash...)"
                                class="ipos5-input flex-1">
                            <button type="button" onclick="AkuntansiOpnameDana.refreshBalances()" class="ipos5-btn whitespace-nowrap shrink-0" title="Muat ulang saldo sistem terbaru">
                                <i class="fas fa-sync-alt mr-1"></i>Refresh
                            </button>
                            <button type="button" onclick="AkuntansiOpnameDana.clearDrafts()" class="ipos5-btn whitespace-nowrap shrink-0" title="Kosongkan semua isian saldo aktual">
                                <i class="fas fa-eraser mr-1"></i>Reset Input
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Filter Kategori Cepat -->
                <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200">
                    <div class="flex flex-wrap items-center gap-1">
                        <span class="text-[10.5px] font-bold text-slate-600 mr-1">Kategori:</span>
                        ${CATEGORIES.map(cat => {
                            const active = state.categoryFilter === cat.id;
                            return `
                                <button type="button"
                                    onclick="AkuntansiOpnameDana.setCategoryFilter('${cat.id}')"
                                    class="${active ? 'ipos5-btn-primary' : 'ipos5-btn'} whitespace-nowrap shrink-0">
                                    ${esc(cat.label)}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    <div class="text-[10.5px] text-slate-500">
                        Navigasi Cepat: <b class="text-[#14532d]">Enter / Panah ↑↓</b> pindah baris · <b class="text-[#14532d]">Tab</b> pindah kolom
                    </div>
                </div>
            </div>

            <!-- Tabel Kerja Spreadsheet -->
            <div class="ipos5-table-box" style="max-height:54vh;">
                <table class="ipos5-table" style="table-layout:fixed;min-width:960px;">
                    <colgroup>
                        <col id="opd-col-code" style="width:${cw.code}px;">
                        <col id="opd-col-name" style="width:${cw.name}px;">
                        <col id="opd-col-system" style="width:${cw.system}px;">
                        <col id="opd-col-actual" style="width:${cw.actual}px;">
                        <col id="opd-col-diff" style="width:${cw.diff}px;">
                        <col id="opd-col-note" style="width:${cw.note}px;">
                    </colgroup>
                    <thead>
                        <tr>
                            <th class="text-left relative">Kode Akun${resizeHandle('code')}</th>
                            <th class="text-left relative">Nama Sumber Dana${resizeHandle('name')}</th>
                            <th class="text-right relative">Saldo Sistem${resizeHandle('system')}</th>
                            <th class="text-right relative">Saldo Aktual (Input)${resizeHandle('actual')}</th>
                            <th class="text-right relative">Selisih${resizeHandle('diff')}</th>
                            <th class="text-left relative">Keterangan (Opsional)${resizeHandle('note')}</th>
                        </tr>
                    </thead>
                    <tbody id="opd-grid-tbody">
                        ${renderGridRowsHtml()}
                    </tbody>
                </table>
            </div>

            <!-- Ringkasan & Eksekusi Simpan -->
            <div class="ipos5-card p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-[#f8fafc]">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                    <div>
                        <div class="text-[10px] font-bold text-slate-500">Total Saldo Sistem</div>
                        <div id="opd-sum-system" class="font-mono font-bold tabular-nums text-sm text-[#14532d]">Rp ${fmtRp(visTotals.totalSystemAll)}</div>
                    </div>
                    <div>
                        <div class="text-[10px] font-bold text-slate-500">Total Saldo Aktual</div>
                        <div id="opd-sum-actual" class="font-mono font-bold tabular-nums text-sm text-slate-900">
                            ${allTotals.checkedCount > 0 ? `Rp ${fmtRp(visTotals.totalActualChecked)}` : 'Rp 0'}
                        </div>
                    </div>
                    <div>
                        <div class="text-[10px] font-bold text-slate-500">Total Selisih Bersih</div>
                        <div id="opd-sum-diff" class="font-mono font-bold tabular-nums text-sm ${netClass}">${netLabel}</div>
                    </div>
                </div>
                <div class="flex flex-wrap items-center justify-end gap-2">
                    <span id="opd-sum-meta" class="text-[10.5px] text-slate-600">
                        ${allTotals.checkedCount} akun diisi · ${allTotals.adjustedCount} akun berselisih
                    </span>
                    <button type="button"
                        onclick="AkuntansiOpnameDana.requestSaveConfirmation()"
                        ${canSave ? '' : 'disabled title="Butuh izin Kelola Dompet untuk menyesuaikan saldo"'}
                        class="${canSave ? 'ipos5-btn-primary px-4 h-7 whitespace-nowrap shrink-0' : 'ipos5-btn opacity-50 cursor-not-allowed px-4 h-7 whitespace-nowrap shrink-0'}">
                        <i class="fas fa-save mr-1.5"></i>${isEditMode ? 'Simpan Perubahan Opname' : 'Simpan &amp; Sesuaikan Saldo'}
                    </button>
                </div>
            </div>
        `;
    }

    function renderHistoryTab() {
        const S = global.AccountingStore;
        const all = S.getFundOpnameHistory();
        const canManage = canExecuteAdjustment();
        const q = state.historySearch.trim().toLowerCase();
        const list = all.filter(rec => {
            if (!q) return true;
            const head = `${rec.refNo || rec.id} ${rec.journalRef || ''} ${rec.user || ''} ${rec.date || ''}`.toLowerCase();
            if (head.includes(q)) return true;
            return (rec.lines || []).some(l => `${l.accountCode} ${l.accountName} ${l.note || ''}`.toLowerCase().includes(q));
        });

        return `
            <div class="ipos5-toolbar">
                <div class="ipos5-toolbar-left">
                    <span class="font-bold text-[#14532d]"><i class="fas fa-history mr-1"></i>Riwayat Opname Sumber Dana</span>
                    <input type="text"
                        value="${esc(state.historySearch)}"
                        oninput="AkuntansiOpnameDana.setHistorySearch(this.value)"
                        placeholder="Cari No. OPD / Akun / Petugas..."
                        class="ipos5-input w-56">
                </div>
                <div class="ipos5-toolbar-right text-[10.5px] text-slate-600">
                    <span><i class="fas fa-sync-alt text-[#14532d] mr-1"></i>Edit/Hapus otomatis menyelaraskan Jurnal &amp; Riwayat Sumber Dana</span>
                </div>
            </div>

            <div class="ipos5-table-box" style="max-height:60vh;">
                <table class="ipos5-table">
                    <thead>
                        <tr>
                            <th class="text-left w-36">No. Referensi</th>
                            <th class="text-left w-36">Tanggal &amp; Jam</th>
                            <th class="text-left w-24">Petugas</th>
                            <th class="text-center w-24">Akun Diubah</th>
                            <th class="text-right w-36">Total Sistem</th>
                            <th class="text-right w-36">Total Aktual</th>
                            <th class="text-right w-36">Selisih Bersih</th>
                            <th class="text-left w-36">No. Jurnal</th>
                            <th class="text-center w-64">Aksi &amp; PDF</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${list.map(rec => {
                            const sum = rec.summary || {};
                            const net = Number(sum.netDifference) || 0;
                            const netCls = net < 0 ? 'text-red-700' : (net > 0 ? 'text-emerald-700' : 'text-slate-700');
                            const netStr = net < 0 ? `-${fmtRp(Math.abs(net))}` : (net > 0 ? `+${fmtRp(net)}` : '0');
                            return `
                                <tr class="hover:bg-[#ecfdf5]/60">
                                    <td class="font-mono font-bold text-[#14532d]">${esc(rec.refNo || rec.id)}</td>
                                    <td class="font-mono">${esc(formatDateTimeDisplay(rec.dateTime || rec.date))}</td>
                                    <td>${esc(rec.user || '-')}</td>
                                    <td class="text-center font-mono">${Number(sum.adjustedCount) || (rec.lines || []).length}</td>
                                    <td class="text-right font-mono tabular-nums">${fmtRp(sum.totalSystemBalance || 0)}</td>
                                    <td class="text-right font-mono tabular-nums font-semibold">${fmtRp(sum.totalActualBalance || 0)}</td>
                                    <td class="text-right font-mono tabular-nums font-bold ${netCls}">${netStr}</td>
                                    <td class="font-mono text-slate-700">${esc(rec.journalRef || '-')}</td>
                                    <td class="text-center whitespace-nowrap">
                                        <button type="button" onclick="AkuntansiOpnameDana.openHistoryDetail('${esc(rec.id)}')" class="ipos5-btn-xs mr-1 whitespace-nowrap" title="Lihat rincian opname">
                                            <i class="fas fa-eye mr-0.5"></i>Detail
                                        </button>
                                        <button type="button" onclick="AkuntansiOpnameDana.startEditHistory('${esc(rec.id)}')" ${canManage ? '' : 'disabled'} class="ipos5-btn-xs mr-1 border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 whitespace-nowrap ${canManage ? '' : 'opacity-40 cursor-not-allowed'}" title="Edit sesi opname ini">
                                            <i class="fas fa-edit mr-0.5"></i>Edit
                                        </button>
                                        <button type="button" onclick="AkuntansiOpnameDana.requestDeleteHistory('${esc(rec.id)}')" ${canManage ? '' : 'disabled'} class="ipos5-btn-xs mr-1 border-red-300 bg-red-50 text-red-700 hover:bg-red-100 whitespace-nowrap ${canManage ? '' : 'opacity-40 cursor-not-allowed'}" title="Hapus sesi opname &amp; pulihkan saldo">
                                            <i class="fas fa-trash-alt mr-0.5"></i>Hapus
                                        </button>
                                        <button type="button" onclick="AkuntansiOpnameDana.printRecordPdf('${esc(rec.id)}')" class="ipos5-btn-xs mr-1" title="Cetak laporan">
                                            <i class="fas fa-print"></i>
                                        </button>
                                        <button type="button" onclick="AkuntansiOpnameDana.downloadRecordPdf('${esc(rec.id)}')" class="ipos5-btn-xs text-[#14532d] font-bold" title="Unduh Laporan PDF">
                                            <i class="fas fa-file-pdf mr-0.5"></i>PDF
                                        </button>
                                    </td>
                                </tr>
                            `;
                        }).join('') || `
                            <tr>
                                <td colspan="9" class="text-center py-8 text-slate-500">
                                    Belum ada riwayat Opname Sumber Dana yang disimpan.
                                </td>
                            </tr>
                        `}
                    </tbody>
                </table>
            </div>
        `;
    }

    function render() {
        const histCount = global.AccountingStore.getFundOpnameHistory().length;
        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left">
                        <span class="ipos5-page-title"><i class="fas fa-clipboard-check mr-1.5"></i>Opname Sumber Dana (Rekonsiliasi Kas, Bank &amp; Server PPOB)</span>
                    </div>
                    <div class="ipos5-toolbar-right text-[10.5px] text-slate-600">
                        <span>Jurnal Penyesuaian Otomatis: <b class="font-mono text-[#14532d]">4-9000</b> / <b class="font-mono text-red-700">6-9000</b></span>
                    </div>
                </div>

                <div class="ipos5-subtabs">
                    <button type="button"
                        onclick="AkuntansiOpnameDana.setSubTab('lembar')"
                        class="ipos5-subtab ${state.subTab === 'lembar' ? 'active' : ''}">
                        <i class="fas fa-table mr-1"></i>Lembar Kerja Opname${state.editingRecordId ? ' (Edit)' : ''}
                    </button>
                    <button type="button"
                        onclick="AkuntansiOpnameDana.setSubTab('riwayat')"
                        class="ipos5-subtab ${state.subTab === 'riwayat' ? 'active' : ''}">
                        <i class="fas fa-history mr-1"></i>Riwayat Opname Dana (${histCount})
                    </button>
                </div>

                ${state.subTab === 'riwayat' ? renderHistoryTab() : renderWorksheetTab()}
                ${renderConfirmationModal()}
                ${renderEditChronologyWarningModal()}
                ${renderHistoryDetailModal()}
                ${renderDeleteConfirmModal()}
            </div>
        `;
    }

    function rerender() {
        const laporanSec = document.getElementById('view-laporan');
        const laporanOpnameHost = document.getElementById('rpt-opname-dana-host');
        if (laporanSec && !laporanSec.classList.contains('hidden') && laporanOpnameHost && !laporanOpnameHost.classList.contains('hidden')) {
            if (typeof global.renderLaporanOpnameDana === 'function') {
                global.renderLaporanOpnameDana();
            } else {
                laporanOpnameHost.innerHTML = render();
            }
        }
        const accSec = document.getElementById('view-akuntansi');
        if (accSec && !accSec.classList.contains('hidden') && global.AkuntansiModule && typeof global.AkuntansiModule.render === 'function') {
            global.AkuntansiModule.render();
        }
        const ppobSec = document.getElementById('view-ppob');
        if (ppobSec && !ppobSec.classList.contains('hidden') && global.PpobTransferModule && typeof global.PpobTransferModule.refresh === 'function') {
            global.PpobTransferModule.refresh();
        }
    }

    global.AkuntansiOpnameDana = {
        render,
        setSubTab,
        syncDateTimeDraft,
        onTabOpened,
        onTabClosed,
        setDateTime,
        setRefNo,
        setCategoryFilter,
        setSearch,
        setHistorySearch,
        clearDrafts,
        cancelEditMode,
        startEditHistory,
        confirmEditWarning,
        closeEditWarning,
        refreshBalances,
        onActualInput,
        onNoteInput,
        handleGridKeydown,
        startResizeColumn,
        requestSaveConfirmation,
        closeConfirmation,
        executeConfirmedSave,
        openHistoryDetail,
        closeHistoryDetail,
        requestDeleteHistory,
        setDeleteWarningAck,
        closeDeleteConfirm,
        executeConfirmedDelete,
        printRecordPdf,
        downloadRecordPdf
    };
})(window);
