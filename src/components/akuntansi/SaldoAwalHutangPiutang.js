/**
 * SaldoAwalHutangPiutang - Modul Saldo Awal Piutang & Saldo Awal Utang
 * Tata letak DataGridView inline-editable, navigasi keyboard cepat, & alur kerja standar desktop iPos 5.
 * Terisolasi dari stok/FIFO, sinkron ke Jurnal Saldo Awal, Buku Besar Pembantu, serta Pelunasan Piutang/Utang.
 */
(function (global) {
    'use strict';

    const COL_ORDER = ['noTransaksi', 'tanggal', 'tanggalJt', 'kodeAkun', 'jumlah'];

    function createBlankRow(defaultAcc = '') {
        return {
            tempKey: `row_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            origId: '',
            noTransaksi: '',
            dateStr: '',
            dueDateStr: '',
            dueManual: false,
            accountCode: defaultAcc || '',
            amount: 0,
            paidAmount: 0,
            isNewTemplate: true
        };
    }

    const SAHP_ICONS = {
        search: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
        searchSm: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
        caretDown: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>',
        ellipsis: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>',
        hapusDetail: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
        trash: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#b91c1c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
        save: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
        cancel: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1B5E20" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
        excel: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="19"/><line x1="15" y1="13" x2="9" y2="19"/></svg>',
        close: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#334155" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
        plus: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1B5E20" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
        coa: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5"/><path d="M5 17v-5h14v5"/></svg>',
        download: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
        folderOpen: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
        fileImport: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/></svg>',
        warn: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        question: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
    };

    function createModeState() {
        return {
            selectedPartyName: '',
            selectedPartyCode: '',
            partySearchText: '',
            sourceType: 'penjualan', // 'penjualan' | 'konsinyasi_keluar'
            comboboxOpen: false,
            comboboxHiIdx: 0,
            rows: [createBlankRow('')],
            activeRowIdx: 0,
            activeCol: 'noTransaksi',
            deletedIds: [],
            dirty: false,
            editingMoneyKey: ''
        };
    }

    const state = {
        activeMode: 'piutang', // 'piutang' | 'hutang'
        busy: false,
        byMode: {
            piutang: createModeState(),
            hutang: createModeState()
        },
        partyModal: {
            open: false,
            search: '',
            activeIdx: 0
        },
        coaModal: {
            open: false,
            rowIdx: -1,
            search: '',
            category: 'ALL',
            activeIdx: 0
        },
        importModal: {
            open: false,
            fileName: '',
            sheetNames: [],
            selectedSheet: '',
            workbook: null,
            previewRows: [],
            errorMsg: '',
            importing: false
        },
        confirmModal: {
            open: false,
            title: '',
            message: '',
            confirmLabel: 'Ya, Lanjutkan',
            tone: 'danger', // 'danger' | 'amber'
            action: '',
            payload: null
        }
    };

    let keyListenerBound = false;
    let outsideClickBound = false;
    let pendingFocusTarget = null; // { rowIdx, col, selectAll }

    function getModeFromTab(subTab) {
        return subTab === 'saldo_awal_hutang' ? 'hutang' : 'piutang';
    }

    function getDebtType(mode) {
        return mode === 'hutang' ? 'UTANG' : 'PIUTANG';
    }

    function getModeState(mode = state.activeMode) {
        const m = mode === 'hutang' ? 'hutang' : 'piutang';
        if (!state.byMode[m]) state.byMode[m] = createModeState();
        return state.byMode[m];
    }

    function notify(msg, type = 'info') {
        if (typeof global.showToast === 'function') {
            global.showToast(msg, type);
        }
    }

    function canModifyOpeningBalance() {
        if (typeof global.requirePermission === 'function') {
            return global.requirePermission('acc.saldo_awal', 'Mengelola Saldo Awal Piutang / Utang');
        }
        return true;
    }

    // =========================================================================
    // TANGGAL, NOMINAL & MASTER DATA HELPERS
    // =========================================================================
    function getCutOffIso() {
        const S = global.AccountingStore;
        return typeof S?.getOpeningCutOffDateIso === 'function'
            ? S.getOpeningCutOffDateIso()
            : (S?.todayIso?.() || new Date().toISOString().slice(0, 10));
    }

    function isoToDmySlash(iso) {
        const clean = String(iso || '').trim().slice(0, 10);
        const parts = clean.split('-');
        if (parts.length !== 3) return '';
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    function isoToDmyDash(iso) {
        const clean = String(iso || '').trim().slice(0, 10);
        const parts = clean.split('-');
        if (parts.length !== 3) return clean || '-';
        return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }

    function isValidCalendarYmd(y, m, d) {
        if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
        if (y < 1900 || y > 2199 || m < 1 || m > 12 || d < 1 || d > 31) return false;
        const dt = new Date(y, m - 1, d);
        return dt.getFullYear() === y && dt.getMonth() === (m - 1) && dt.getDate() === d;
    }

    function parseDmyToIso(input) {
        const raw = String(input ?? '').trim();
        if (!raw) return '';
        if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
            const p = raw.slice(0, 10).split('-').map(Number);
            if (isValidCalendarYmd(p[0], p[1], p[2])) {
                return `${String(p[0]).padStart(4, '0')}-${String(p[1]).padStart(2, '0')}-${String(p[2]).padStart(2, '0')}`;
            }
            return '';
        }
        const mSlash = raw.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
        if (mSlash) {
            const d = parseInt(mSlash[1], 10);
            const m = parseInt(mSlash[2], 10);
            let y = parseInt(mSlash[3], 10);
            if (y < 100) y += y >= 70 ? 1900 : 2000;
            if (isValidCalendarYmd(y, m, d)) {
                return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            }
            return '';
        }
        if (/^\d{8}$/.test(raw)) {
            const d = parseInt(raw.slice(0, 2), 10);
            const m = parseInt(raw.slice(2, 4), 10);
            const y = parseInt(raw.slice(4, 8), 10);
            if (isValidCalendarYmd(y, m, d)) {
                return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            }
        }
        return '';
    }

    function parseExcelDateCell(val) {
        if (val instanceof Date && !Number.isNaN(val.getTime())) {
            const y = val.getFullYear();
            const m = String(val.getMonth() + 1).padStart(2, '0');
            const d = String(val.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        }
        if (typeof val === 'number' && Number.isFinite(val) && val > 20000 && val < 90000) {
            const utc = Math.round((val - 25569) * 86400 * 1000);
            const dt = new Date(utc);
            if (!Number.isNaN(dt.getTime())) {
                return dt.toISOString().slice(0, 10);
            }
        }
        return parseDmyToIso(String(val ?? ''));
    }

    function addDaysIso(iso, days) {
        const clean = parseDmyToIso(iso);
        if (!clean) return '';
        const [y, m, d] = clean.split('-').map(Number);
        const dt = new Date(y, m - 1, d + (Number(days) || 0));
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }

    function fmtDecimalId(num) {
        const val = Number(num) || 0;
        const clean = Math.abs(val) < 0.005 ? 0 : val;
        return clean.toLocaleString('id-ID', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function fmtMoneyEditValue(num) {
        const val = Number(num) || 0;
        if (val <= 0) return '';
        const hasFrac = Math.abs(val - Math.round(val)) >= 0.005;
        return hasFrac ? String(val).replace('.', ',') : String(Math.round(val));
    }

    function parseMoneyInput(val) {
        if (typeof val === 'number') {
            return Number.isFinite(val) ? Math.max(0, Math.round(val * 100) / 100) : 0;
        }
        let s = String(val ?? '').trim();
        if (!s) return 0;
        s = s.replace(/Rp/gi, '').replace(/\s+/g, '');
        if (s.includes(',') && s.includes('.')) {
            if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
                s = s.replace(/\./g, '').replace(',', '.');
            } else {
                s = s.replace(/,/g, '');
            }
        } else if (s.includes(',')) {
            const parts = s.split(',');
            if (parts.length === 2 && parts[1].length <= 2) {
                s = `${parts[0].replace(/\./g, '')}.${parts[1]}`;
            } else {
                s = s.replace(/,/g, '');
            }
        } else if (s.includes('.')) {
            const parts = s.split('.');
            if (parts.length === 2 && parts[1].length <= 2) {
                // Decimal style like 1500000.00 from Excel/CSV
                s = `${parts[0]}.${parts[1]}`;
            } else {
                s = s.replace(/\./g, '');
            }
        }
        s = s.replace(/[^0-9.-]/g, '');
        const n = Number(s);
        return Number.isFinite(n) ? Math.max(0, Math.round(n * 100) / 100) : 0;
    }

    function getDefaultAccountCode(mode) {
        const S = global.AccountingStore;
        const type = getDebtType(mode);
        if (typeof S?.resolveDefaultOpeningAccountCode === 'function') {
            return S.resolveDefaultOpeningAccountCode(type);
        }
        return type === 'UTANG' ? '2-1100' : '1-1220';
    }

    function getPartyTerminDays(partyObj) {
        if (!partyObj || typeof partyObj !== 'object') return 0;
        const raw = partyObj.termin ?? partyObj.creditDays ?? partyObj.tempoDays ?? partyObj.tempo ?? partyObj.creditTerm ?? 0;
        const n = parseInt(raw, 10);
        return Number.isFinite(n) && n > 0 ? n : 0;
    }

    function getMasterParties(mode) {
        const app = global.appState || {};
        const list = mode === 'hutang' ? (app.suppliers || []) : (app.customers || []);
        const type = getDebtType(mode);
        const debts = (app.debtsReceivables || []).filter(d => d && d.isOpeningBalance && !d.isNonTrade && d.type === type);

        return list
            .filter(p => p && (p.name || p.code))
            .map(p => {
                const name = String(p.name || '').trim();
                const code = String(p.code || '').trim();
                const nKey = name.toLowerCase();
                const cKey = code.toLowerCase();
                const matchedDebts = debts.filter(d => {
                    const dp = String(d.party || '').trim().toLowerCase();
                    const dc = String(d.partyCode || '').trim().toLowerCase();
                    return (nKey && dp === nKey) || (cKey && (dc === cKey || dp === cKey));
                });
                const totalOpening = matchedDebts.reduce((s, d) => s + (Number(d.totalAmount) || 0), 0);
                return {
                    code,
                    name,
                    phone: String(p.phone || '').trim(),
                    address: String(p.address || '').trim(),
                    group: String(p.group || '').trim(),
                    terminDays: getPartyTerminDays(p),
                    openingCount: matchedDebts.length,
                    openingTotal: totalOpening
                };
            });
    }

    function findMasterParty(mode, partyName, partyCode = '') {
        const parties = getMasterParties(mode);
        const nKey = String(partyName || '').trim().toLowerCase();
        const cKey = String(partyCode || '').trim().toLowerCase();
        return parties.find(p => (nKey && p.name.toLowerCase() === nKey) || (cKey && p.code.toLowerCase() === cKey)) || null;
    }

    function isRowEmpty(row) {
        if (!row) return true;
        const noTrx = String(row.noTransaksi || '').trim();
        const dt = String(row.dateStr || '').trim();
        const jt = String(row.dueDateStr || '').trim();
        const amt = Number(row.amount) || 0;
        return !noTrx && !dt && !jt && amt <= 0;
    }

    function ensureTrailingStarRow(ms, mode) {
        const defAcc = getDefaultAccountCode(mode);
        if (!Array.isArray(ms.rows)) ms.rows = [];
        while (ms.rows.length > 1 && isRowEmpty(ms.rows[ms.rows.length - 1]) && isRowEmpty(ms.rows[ms.rows.length - 2])) {
            ms.rows.pop();
        }
        const last = ms.rows[ms.rows.length - 1];
        if (!last || !isRowEmpty(last)) {
            ms.rows.push(createBlankRow(defAcc));
        } else {
            last.isNewTemplate = true;
            if (!last.accountCode) last.accountCode = defAcc;
        }
        for (let i = 0; i < ms.rows.length - 1; i++) {
            ms.rows[i].isNewTemplate = false;
        }
        if (ms.activeRowIdx >= ms.rows.length) ms.activeRowIdx = Math.max(0, ms.rows.length - 1);
        if (ms.activeRowIdx < 0) ms.activeRowIdx = 0;
    }

    function loadPartyRows(mode, partyName, partyCode = '', focusDocId = '') {
        const ms = getModeState(mode);
        const type = getDebtType(mode);
        const app = global.appState || {};
        const defAcc = getDefaultAccountCode(mode);
        const master = findMasterParty(mode, partyName, partyCode);
        const finalName = master ? master.name : String(partyName || '').trim();
        const finalCode = master ? master.code : String(partyCode || '').trim();

        ms.selectedPartyName = finalName;
        ms.selectedPartyCode = finalCode;
        ms.partySearchText = finalName ? (finalCode ? `${finalCode} - ${finalName}` : finalName) : '';
        ms.comboboxOpen = false;
        ms.deletedIds = [];
        ms.dirty = false;
        ms.editingMoneyKey = '';

        const pKey = finalName.toLowerCase();
        const cKey = finalCode.toLowerCase();
        const curSrcType = mode === 'piutang'
            ? (ms.sourceType === 'konsinyasi_keluar' ? 'konsinyasi_keluar' : 'penjualan')
            : '';
        const saved = (app.debtsReceivables || [])
            .filter(d => {
                if (!d || !d.isOpeningBalance || d.isNonTrade || d.type !== type) return false;
                if (mode === 'piutang') {
                    const recSrc = String(d.openingSourceType || 'penjualan').toLowerCase();
                    if (recSrc !== curSrcType) return false;
                }
                const dp = String(d.party || '').trim().toLowerCase();
                const dc = String(d.partyCode || '').trim().toLowerCase();
                return (pKey && dp === pKey) || (cKey && (dc === cKey || dp === cKey));
            })
            .slice()
            .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.sourceDocNo || a.id).localeCompare(String(b.sourceDocNo || b.id)));

        ms.rows = saved.map(d => {
            const iso = String(d.date || '').slice(0, 10);
            const dueIso = String(d.dueDate || iso).slice(0, 10);
            return {
                tempKey: `saved_${d.id}_${Math.random().toString(36).slice(2, 6)}`,
                origId: d.id,
                noTransaksi: String(d.sourceDocNo || d.id || ''),
                dateStr: isoToDmySlash(iso),
                dueDateStr: isoToDmySlash(dueIso),
                dueManual: true,
                accountCode: String(d.accountCode || defAcc).trim().toUpperCase(),
                amount: Number(d.totalAmount) || 0,
                paidAmount: Number(d.paidAmount) || 0,
                isNewTemplate: false
            };
        });

        ensureTrailingStarRow(ms, mode);

        if (focusDocId) {
            const idx = ms.rows.findIndex(r => r.origId === focusDocId || r.noTransaksi === focusDocId);
            ms.activeRowIdx = idx >= 0 ? idx : ms.rows.length - 1;
        } else {
            ms.activeRowIdx = ms.rows.length - 1;
        }
        ms.activeCol = 'noTransaksi';
    }

    function syncPartyInputIfNeeded(ms) {
        if (!ms.selectedPartyName) return;
        const p = findMasterParty(state.activeMode, ms.selectedPartyName, ms.selectedPartyCode);
        if (p) {
            ms.selectedPartyName = p.name;
            ms.selectedPartyCode = p.code;
        }
    }

    function setSourceType(nextType) {
        const mode = state.activeMode;
        if (mode !== 'piutang') return;
        const clean = nextType === 'konsinyasi_keluar' ? 'konsinyasi_keluar' : 'penjualan';
        const ms = getModeState(mode);
        if (ms.sourceType === clean) return;
        if (ms.dirty) {
            state.confirmModal = {
                open: true,
                title: 'Perubahan Belum Disimpan',
                message: 'Masih ada perubahan yang belum disimpan. Pindah jenis piutang dan buang perubahan?',
                confirmLabel: 'Ya, Pindah & Buang Perubahan',
                tone: 'amber',
                action: 'switchSourceType',
                payload: { mode, sourceType: clean }
            };
            renderRoot();
            return;
        }
        ms.sourceType = clean;
        if (ms.selectedPartyName) {
            loadPartyRows(mode, ms.selectedPartyName, ms.selectedPartyCode);
        }
        renderRoot();
    }

    // =========================================================================
    // PARTY SELECTION & DROPDOWN / MODAL
    // =========================================================================
    function getFilteredComboboxParties(mode) {
        const ms = getModeState(mode);
        const all = getMasterParties(mode);
        const raw = String(ms.partySearchText || '').trim();
        const selectedLabel = ms.selectedPartyName
            ? (ms.selectedPartyCode ? `${ms.selectedPartyCode} - ${ms.selectedPartyName}` : ms.selectedPartyName)
            : '';
        const q = (raw && raw === selectedLabel) ? '' : raw.toLowerCase();
        if (!q) return all;
        return all.filter(p => `${p.code} ${p.name} ${p.phone} ${p.address}`.toLowerCase().includes(q));
    }

    function onPartyComboFocus() {
        const ms = getModeState();
        ms.comboboxOpen = true;
        ms.comboboxHiIdx = 0;
        renderDropdownDomOnly();
        setTimeout(() => {
            document.getElementById('sahp-party-combo')?.select?.();
        }, 0);
    }

    function onPartyComboInput(val) {
        const ms = getModeState();
        ms.partySearchText = val;
        ms.comboboxOpen = true;
        ms.comboboxHiIdx = 0;
        renderDropdownDomOnly();
    }

    function togglePartyDropdown() {
        const ms = getModeState();
        ms.comboboxOpen = !ms.comboboxOpen;
        ms.comboboxHiIdx = 0;
        renderDropdownDomOnly();
        if (ms.comboboxOpen) {
            document.getElementById('sahp-party-combo')?.focus?.();
        }
    }

    function onPartyComboKeydown(e) {
        const ms = getModeState();
        const list = getFilteredComboboxParties(state.activeMode);
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!ms.comboboxOpen) {
                ms.comboboxOpen = true;
                ms.comboboxHiIdx = 0;
            } else if (list.length > 0) {
                ms.comboboxHiIdx = (ms.comboboxHiIdx + 1) % list.length;
            }
            renderDropdownDomOnly();
            return;
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!ms.comboboxOpen) {
                ms.comboboxOpen = true;
                ms.comboboxHiIdx = Math.max(0, list.length - 1);
            } else if (list.length > 0) {
                ms.comboboxHiIdx = (ms.comboboxHiIdx - 1 + list.length) % list.length;
            }
            renderDropdownDomOnly();
            return;
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            if (ms.comboboxOpen && list.length > 0) {
                const picked = list[ms.comboboxHiIdx] || list[0];
                if (picked) {
                    requestSelectParty(picked.name, picked.code);
                    return;
                }
            }
            if (ms.selectedPartyName) {
                focusCell(ms.rows.length - 1, 'noTransaksi', true);
            } else if (list.length > 0) {
                requestSelectParty(list[0].name, list[0].code);
            }
            return;
        }
        if (e.key === 'Escape') {
            if (ms.comboboxOpen) {
                e.preventDefault();
                e.stopPropagation();
                ms.comboboxOpen = false;
                if (ms.selectedPartyName) {
                    ms.partySearchText = ms.selectedPartyCode ? `${ms.selectedPartyCode} - ${ms.selectedPartyName}` : ms.selectedPartyName;
                }
                renderRoot();
            }
        }
    }

    function requestSelectParty(partyName, partyCode = '') {
        const mode = state.activeMode;
        const ms = getModeState(mode);
        const sameParty = ms.selectedPartyName && ms.selectedPartyName.toLowerCase() === String(partyName || '').trim().toLowerCase();
        if (sameParty) {
            ms.comboboxOpen = false;
            ms.partySearchText = ms.selectedPartyCode ? `${ms.selectedPartyCode} - ${ms.selectedPartyName}` : ms.selectedPartyName;
            state.partyModal.open = false;
            renderRoot();
            focusCell(ms.activeRowIdx, 'noTransaksi', true);
            return;
        }
        if (ms.dirty) {
            state.partyModal.open = false;
            ms.comboboxOpen = false;
            state.confirmModal = {
                open: true,
                title: 'Perubahan Belum Disimpan',
                message: `Data untuk ${ms.selectedPartyName} masih memiliki perubahan yang belum disimpan. Pindah pihak dan buang perubahan?`,
                confirmLabel: 'Ya, Pindah & Buang Perubahan',
                tone: 'amber',
                action: 'switchParty',
                payload: { mode, partyName, partyCode }
            };
            renderRoot();
            return;
        }
        state.partyModal.open = false;
        loadPartyRows(mode, partyName, partyCode);
        pendingFocusTarget = { rowIdx: getModeState(mode).rows.length - 1, col: 'noTransaksi', selectAll: true };
        renderRoot();
    }

    function openPartyModal() {
        state.partyModal.open = true;
        state.partyModal.search = '';
        state.partyModal.activeIdx = 0;
        getModeState().comboboxOpen = false;
        renderRoot();
        setTimeout(() => {
            document.getElementById('sahp-party-modal-search')?.focus?.();
        }, 10);
    }

    function closePartyModal() {
        state.partyModal.open = false;
        renderRoot();
    }

    function setPartyModalSearch(val) {
        state.partyModal.search = val;
        state.partyModal.activeIdx = 0;
        renderModalOnly('party');
    }

    function getPartyModalFilteredList() {
        const q = String(state.partyModal.search || '').trim().toLowerCase();
        const all = getMasterParties(state.activeMode);
        if (!q) return all;
        return all.filter(p => `${p.code} ${p.name} ${p.phone} ${p.address}`.toLowerCase().includes(q));
    }

    function onPartyModalKeydown(e) {
        const list = getPartyModalFilteredList();
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (list.length) state.partyModal.activeIdx = (state.partyModal.activeIdx + 1) % list.length;
            renderModalOnly('party');
            return;
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (list.length) state.partyModal.activeIdx = (state.partyModal.activeIdx - 1 + list.length) % list.length;
            renderModalOnly('party');
            return;
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            const picked = list[state.partyModal.activeIdx] || list[0];
            if (picked) requestSelectParty(picked.name, picked.code);
            return;
        }
        if (e.key === 'Escape') {
            e.preventDefault();
            closePartyModal();
        }
    }

    function openMasterCreator() {
        const mode = state.activeMode;
        if (mode === 'hutang' && typeof global.openSupplierModal === 'function') {
            global.openSupplierModal(-1);
        } else if (mode === 'piutang' && typeof global.openCustomerModal === 'function') {
            global.openCustomerModal(-1);
        }
    }

    // =========================================================================
    // COA PICKER MODAL
    // =========================================================================
    function getFilteredCoaList() {
        const S = global.AccountingStore;
        const q = String(state.coaModal.search || '').trim().toLowerCase();
        const cat = state.coaModal.category || 'ALL';
        return S.getCoaList().filter(a => {
            if (!a || a.isHeader) return false;
            if (cat !== 'ALL' && String(a.type || '').toUpperCase() !== cat) return false;
            if (q && !`${a.code} ${a.name} ${a.type}`.toLowerCase().includes(q)) return false;
            return true;
        });
    }

    function openCoaModal(rowIdx) {
        const ms = getModeState();
        const idx = Number.isInteger(rowIdx) && rowIdx >= 0 ? rowIdx : ms.activeRowIdx;
        ms.activeRowIdx = Math.max(0, Math.min(idx, ms.rows.length - 1));
        state.coaModal = {
            open: true,
            rowIdx: ms.activeRowIdx,
            search: '',
            category: state.activeMode === 'hutang' ? 'KEWAJIBAN' : 'AKTIVA',
            activeIdx: 0
        };
        renderRoot();
        setTimeout(() => {
            document.getElementById('sahp-coa-search')?.focus?.();
        }, 10);
    }

    function closeCoaModal() {
        const rIdx = state.coaModal.rowIdx >= 0 ? state.coaModal.rowIdx : getModeState().activeRowIdx;
        state.coaModal.open = false;
        pendingFocusTarget = { rowIdx: rIdx, col: 'kodeAkun', selectAll: false };
        renderRoot();
    }

    function setCoaSearch(val) {
        state.coaModal.search = val;
        state.coaModal.activeIdx = 0;
        renderModalOnly('coa');
    }

    function setCoaCategory(cat) {
        state.coaModal.category = cat;
        state.coaModal.activeIdx = 0;
        renderModalOnly('coa');
    }

    function onCoaModalKeydown(e) {
        const list = getFilteredCoaList();
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (list.length) state.coaModal.activeIdx = (state.coaModal.activeIdx + 1) % list.length;
            renderModalOnly('coa');
            return;
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (list.length) state.coaModal.activeIdx = (state.coaModal.activeIdx - 1 + list.length) % list.length;
            renderModalOnly('coa');
            return;
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            const picked = list[state.coaModal.activeIdx] || list[0];
            if (picked) pickCoaCode(picked.code);
            return;
        }
        if (e.key === 'Escape') {
            e.preventDefault();
            closeCoaModal();
        }
    }

    function pickCoaCode(code) {
        const ms = getModeState();
        const rIdx = state.coaModal.rowIdx >= 0 ? state.coaModal.rowIdx : ms.activeRowIdx;
        const row = ms.rows[rIdx];
        if (row) {
            row.accountCode = String(code || '').trim().toUpperCase();
            if (row.noTransaksi || row.amount > 0) ms.dirty = true;
        }
        state.coaModal.open = false;
        pendingFocusTarget = { rowIdx: rIdx, col: 'jumlah', selectAll: true };
        renderRoot();
    }

    // =========================================================================
    // GRID EDITING & KEYBOARD NAVIGATION (iPOS 5 DATA GRID)
    // =========================================================================
    function guardPartySelected(focusPartyIfMissing = true) {
        const ms = getModeState();
        if (ms.selectedPartyName) return true;
        const label = state.activeMode === 'hutang' ? 'Supplier' : 'Pelanggan';
        notify(`Pilih ${label} terlebih dahulu sebelum mengisi rincian saldo awal.`, 'warning');
        if (focusPartyIfMissing) {
            setTimeout(() => document.getElementById('sahp-party-combo')?.focus?.(), 10);
        }
        return false;
    }

    function autoPopulateRowDefaults(row) {
        const mode = state.activeMode;
        const master = findMasterParty(mode, getModeState(mode).selectedPartyName, getModeState(mode).selectedPartyCode);
        const terminDays = master ? master.terminDays : 0;
        const cutOffIso = getCutOffIso();

        if (!String(row.dateStr || '').trim()) {
            row.dateStr = isoToDmySlash(cutOffIso);
        }
        const dateIso = parseDmyToIso(row.dateStr) || cutOffIso;
        if (!String(row.dueDateStr || '').trim() || !row.dueManual) {
            row.dueDateStr = isoToDmySlash(addDaysIso(dateIso, terminDays));
        }
        if (!String(row.accountCode || '').trim()) {
            row.accountCode = getDefaultAccountCode(mode);
        }
    }

    function onCellFocus(rowIdx, col, el) {
        const ms = getModeState();
        ms.activeRowIdx = rowIdx;
        ms.activeCol = col;
        updateRowActiveClassesDom(ms);

        const row = ms.rows[rowIdx];
        if (!row) return;

        if (col === 'jumlah') {
            ms.editingMoneyKey = row.tempKey;
            if (el) {
                el.value = fmtMoneyEditValue(row.amount);
                setTimeout(() => el.select?.(), 0);
            }
        } else if (col === 'tanggal' || col === 'tanggalJt' || col === 'kodeAkun') {
            if (el && (col === 'tanggal' || col === 'tanggalJt')) {
                setTimeout(() => el.select?.(), 0);
            }
        }
    }

    function onCellInput(rowIdx, col, value) {
        const ms = getModeState();
        const row = ms.rows[rowIdx];
        if (!row) return;
        if (!ms.selectedPartyName && String(value || '').trim()) {
            guardPartySelected(true);
            return;
        }
        if (col === 'noTransaksi') {
            row.noTransaksi = String(value || '');
            if (row.noTransaksi.trim() && !row.dateStr && !row.dueDateStr) {
                autoPopulateRowDefaults(row);
                syncRowInputsDom(rowIdx, row);
            }
        } else if (col === 'tanggal') {
            row.dateStr = String(value || '');
            const iso = parseDmyToIso(row.dateStr);
            if (iso && !row.dueManual) {
                const master = findMasterParty(state.activeMode, ms.selectedPartyName, ms.selectedPartyCode);
                const terminDays = master ? master.terminDays : 0;
                row.dueDateStr = isoToDmySlash(addDaysIso(iso, terminDays));
                const jtEl = document.querySelector(`[data-sahp-row="${rowIdx}"][data-sahp-col="tanggalJt"]`);
                if (jtEl) jtEl.value = row.dueDateStr;
            }
        } else if (col === 'tanggalJt') {
            row.dueDateStr = String(value || '');
            row.dueManual = true;
        } else if (col === 'kodeAkun') {
            row.accountCode = String(value || '').toUpperCase();
            updateCoaHintDom(rowIdx, row.accountCode);
        } else if (col === 'jumlah') {
            row.amount = parseMoneyInput(value);
            updateTotalSummaryDom();
        }
        if (!isRowEmpty(row) || row.origId) {
            row.isNewTemplate = false;
            ms.dirty = true;
            updateDirtyBadgeDom();
        }
    }

    function onCellBlur(rowIdx, col, el) {
        const ms = getModeState();
        const row = ms.rows[rowIdx];
        if (!row) return;

        if (col === 'tanggal') {
            const raw = String(row.dateStr || '').trim();
            if (raw) {
                const iso = parseDmyToIso(raw);
                if (iso) {
                    row.dateStr = isoToDmySlash(iso);
                    if (el) el.value = row.dateStr;
                    if (!row.dueManual) {
                        const master = findMasterParty(state.activeMode, ms.selectedPartyName, ms.selectedPartyCode);
                        const terminDays = master ? master.terminDays : 0;
                        row.dueDateStr = isoToDmySlash(addDaysIso(iso, terminDays));
                        const jtEl = document.querySelector(`[data-sahp-row="${rowIdx}"][data-sahp-col="tanggalJt"]`);
                        if (jtEl) jtEl.value = row.dueDateStr;
                    }
                }
            }
        } else if (col === 'tanggalJt') {
            const raw = String(row.dueDateStr || '').trim();
            if (raw) {
                const iso = parseDmyToIso(raw);
                if (iso) {
                    row.dueDateStr = isoToDmySlash(iso);
                    if (el) el.value = row.dueDateStr;
                }
            }
        } else if (col === 'kodeAkun') {
            const code = String(row.accountCode || '').trim().toUpperCase();
            row.accountCode = code || getDefaultAccountCode(state.activeMode);
            if (el) el.value = row.accountCode;
            updateCoaHintDom(rowIdx, row.accountCode);
        } else if (col === 'jumlah') {
            ms.editingMoneyKey = '';
            row.amount = parseMoneyInput(el ? el.value : row.amount);
            if (el) el.value = (row.amount > 0 || !row.isNewTemplate) ? fmtDecimalId(row.amount) : '';
            updateTotalSummaryDom();
        }
    }

    function syncRowInputsDom(rowIdx, row) {
        const tEl = document.querySelector(`[data-sahp-row="${rowIdx}"][data-sahp-col="tanggal"]`);
        const jtEl = document.querySelector(`[data-sahp-row="${rowIdx}"][data-sahp-col="tanggalJt"]`);
        const aEl = document.querySelector(`[data-sahp-row="${rowIdx}"][data-sahp-col="kodeAkun"]`);
        if (tEl && !tEl.value) tEl.value = row.dateStr || '';
        if (jtEl && !jtEl.value) jtEl.value = row.dueDateStr || '';
        if (aEl && !aEl.value) {
            aEl.value = row.accountCode || '';
            updateCoaHintDom(rowIdx, row.accountCode);
        }
    }

    function updateCoaHintDom(rowIdx, code) {
        const hintEl = document.getElementById(`sahp-coa-hint-${rowIdx}`);
        if (!hintEl) return;
        const acc = global.AccountingStore?.getAccountByCode?.(code);
        hintEl.textContent = (acc && !acc.isHeader) ? acc.name : (code ? 'Akun tidak valid' : '');
        hintEl.className = (acc && !acc.isHeader)
            ? 'sahp-coa-name-hint text-[10px] text-slate-500 truncate px-1 select-none pointer-events-none'
            : 'sahp-coa-name-hint text-[10px] text-red-600 font-semibold truncate px-1 select-none pointer-events-none';
    }

    function updateRowActiveClassesDom(ms) {
        const tbody = document.getElementById('sahp-grid-tbody');
        if (!tbody) return;
        const trs = tbody.querySelectorAll('tr[data-sahp-row-idx]');
        trs.forEach(tr => {
            const idx = parseInt(tr.getAttribute('data-sahp-row-idx'), 10);
            const isActive = idx === ms.activeRowIdx;
            const isStar = idx === ms.rows.length - 1;
            tr.classList.toggle('kas-detail-row-active', isActive);
            const ind = tr.querySelector('.kas-ind-cell');
            if (ind) {
                if (isActive && isStar) ind.textContent = '▶*';
                else if (isActive) ind.textContent = '▶';
                else if (isStar) ind.textContent = '*';
                else ind.textContent = '';
            }
        });
    }

    function updateTotalSummaryDom() {
        const ms = getModeState();
        const tot = calcModeTotal(ms);
        const inp = document.getElementById('sahp-total-summary');
        if (inp) {
            inp.value = fmtDecimalId(tot);
            inp.classList.toggle('is-positive', tot > 0);
            inp.classList.toggle('is-zero', tot <= 0);
        }
        const cntEl = document.getElementById('sahp-row-count');
        if (cntEl) {
            const filledCount = ms.rows.filter(r => !isRowEmpty(r)).length;
            cntEl.textContent = `${filledCount} faktur`;
        }
    }

    function updateDirtyBadgeDom() {
        const el = document.getElementById('sahp-dirty-badge');
        if (!el) return;
        el.classList.toggle('hidden', !getModeState().dirty);
    }

    function focusCell(rowIdx, col, selectAll = true) {
        const ms = getModeState();
        const clampedRow = Math.max(0, Math.min(rowIdx, ms.rows.length - 1));
        ms.activeRowIdx = clampedRow;
        ms.activeCol = col;
        updateRowActiveClassesDom(ms);
        const el = document.querySelector(`[data-sahp-row="${clampedRow}"][data-sahp-col="${col}"]`);
        if (el) {
            el.focus();
            if (selectAll && typeof el.select === 'function') {
                setTimeout(() => el.select(), 0);
            }
        }
    }

    function validateStarRowBeforeCommit(row) {
        const S = global.AccountingStore;
        const noTrx = String(row.noTransaksi || '').trim();
        if (!noTrx) {
            return { ok: false, col: 'noTransaksi', msg: 'Isi No Transaksi terlebih dahulu (contoh: 25/J/12/2015).' };
        }
        const dateIso = parseDmyToIso(row.dateStr);
        if (!dateIso) {
            return { ok: false, col: 'tanggal', msg: 'Format Tanggal tidak valid. Gunakan format DD/MM/YYYY.' };
        }
        const dueIso = parseDmyToIso(row.dueDateStr || row.dateStr);
        if (!dueIso) {
            return { ok: false, col: 'tanggalJt', msg: 'Format Tanggal JT tidak valid. Gunakan format DD/MM/YYYY.' };
        }
        const accCode = String(row.accountCode || '').trim().toUpperCase() || getDefaultAccountCode(state.activeMode);
        const acc = S.getAccountByCode(accCode);
        if (!acc || acc.isHeader) {
            return { ok: false, col: 'kodeAkun', msg: `Kode Akun ${accCode} tidak valid atau merupakan akun Header.` };
        }
        const amt = parseMoneyInput(row.amount);
        if (amt <= 0) {
            return { ok: false, col: 'jumlah', msg: 'Isi nominal Jumlah lebih dari 0.' };
        }
        row.dateStr = isoToDmySlash(dateIso);
        row.dueDateStr = isoToDmySlash(dueIso);
        row.accountCode = acc.code;
        row.amount = amt;
        row.isNewTemplate = false;
        return { ok: true };
    }

    function onCellKeydown(e, rowIdx, col) {
        const ms = getModeState();
        const mode = state.activeMode;
        const isLastStarRow = rowIdx === ms.rows.length - 1;
        const colIdx = COL_ORDER.indexOf(col);

        if (e.key === 'F3') {
            e.preventDefault();
            if (!guardPartySelected(true)) return;
            openCoaModal(rowIdx);
            return;
        }

        if ((e.ctrlKey && e.key === 'Delete') || (e.key === 'Delete' && e.target && !String(e.target.value || '').length)) {
            e.preventDefault();
            deleteRowAt(rowIdx);
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (rowIdx < ms.rows.length - 1) {
                focusCell(rowIdx + 1, col, true);
            }
            return;
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (rowIdx > 0) {
                focusCell(rowIdx - 1, col, true);
            }
            return;
        }

        if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            if (!guardPartySelected(true)) return;
            const row = ms.rows[rowIdx];
            if (!row) return;

            if (e.shiftKey && e.key === 'Tab') {
                if (colIdx > 0) {
                    focusCell(rowIdx, COL_ORDER[colIdx - 1], true);
                } else if (rowIdx > 0) {
                    focusCell(rowIdx - 1, COL_ORDER[COL_ORDER.length - 1], true);
                }
                return;
            }

            // Commit formatting on current cell before moving
            onCellBlur(rowIdx, col, e.target);

            if (col === 'noTransaksi') {
                if (!String(row.noTransaksi || '').trim() && isLastStarRow && isRowEmpty(row)) {
                    notify('Ketik No Transaksi pada baris (*) untuk menambah entri baru, atau tekan F8 untuk menyimpan.', 'info');
                    return;
                }
                autoPopulateRowDefaults(row);
                syncRowInputsDom(rowIdx, row);
            } else if (col === 'kodeAkun') {
                const acc = global.AccountingStore.getAccountByCode(row.accountCode);
                if (!acc || acc.isHeader) {
                    notify(`Kode Akun "${row.accountCode}" tidak ditemukan. Pilih dari daftar akun (F3).`, 'error');
                    openCoaModal(rowIdx);
                    return;
                }
            }

            if (colIdx < COL_ORDER.length - 1) {
                focusCell(rowIdx, COL_ORDER[colIdx + 1], true);
                return;
            }

            // Berada di kolom terakhir ('jumlah')
            if (isLastStarRow) {
                if (isRowEmpty(row)) {
                    focusCell(rowIdx, 'noTransaksi', true);
                    return;
                }
                const check = validateStarRowBeforeCommit(row);
                if (!check.ok) {
                    notify(check.msg, 'error');
                    focusCell(rowIdx, check.col, true);
                    return;
                }
                ms.dirty = true;
                ensureTrailingStarRow(ms, mode);
                const nextStarIdx = ms.rows.length - 1;
                pendingFocusTarget = { rowIdx: nextStarIdx, col: 'noTransaksi', selectAll: true };
                renderRoot();
            } else {
                focusCell(rowIdx + 1, 'noTransaksi', true);
            }
        }
    }

    function selectRowFromGutter(rowIdx) {
        const ms = getModeState();
        ms.activeRowIdx = Math.max(0, Math.min(rowIdx, ms.rows.length - 1));
        updateRowActiveClassesDom(ms);
        const gutter = document.getElementById(`sahp-gutter-${ms.activeRowIdx}`);
        gutter?.focus?.();
    }

    function onGutterKeydown(e, rowIdx) {
        const ms = getModeState();
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (rowIdx < ms.rows.length - 1) selectRowFromGutter(rowIdx + 1);
            return;
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (rowIdx > 0) selectRowFromGutter(rowIdx - 1);
            return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            deleteRowAt(rowIdx);
            return;
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            focusCell(rowIdx, 'noTransaksi', true);
        }
    }

    // =========================================================================
    // DELETE DETAIL / DELETE PER PARTY / CANCEL / SAVE
    // =========================================================================
    function deleteRowAt(rowIdx) {
        if (!canModifyOpeningBalance()) return;
        const ms = getModeState();
        const mode = state.activeMode;
        const idx = Number.isInteger(rowIdx) ? rowIdx : ms.activeRowIdx;
        const row = ms.rows[idx];
        if (!row) return;

        if (idx === ms.rows.length - 1 && isRowEmpty(row)) {
            notify('Baris baru (*) belum memiliki transaksi untuk dihapus.', 'info');
            return;
        }

        if (row.origId && !ms.deletedIds.includes(row.origId)) {
            ms.deletedIds.push(row.origId);
        }
        ms.rows.splice(idx, 1);
        ms.dirty = true;
        ensureTrailingStarRow(ms, mode);
        const nextIdx = Math.min(idx, ms.rows.length - 1);
        pendingFocusTarget = { rowIdx: nextIdx, col: 'noTransaksi', selectAll: false };
        renderRoot();
    }

    function deleteActiveRow() {
        deleteRowAt(getModeState().activeRowIdx);
    }

    function requestDeleteByParty() {
        if (!canModifyOpeningBalance()) return;
        const mode = state.activeMode;
        const ms = getModeState(mode);
        const entityLabel = mode === 'hutang' ? 'Supplier' : 'Pelanggan';
        if (!ms.selectedPartyName) {
            notify(`Pilih ${entityLabel} terlebih dahulu.`, 'warning');
            document.getElementById('sahp-party-combo')?.focus?.();
            return;
        }
        const type = getDebtType(mode);
        const app = global.appState || {};
        const pKey = ms.selectedPartyName.toLowerCase();
        const cKey = String(ms.selectedPartyCode || '').toLowerCase();
        const savedRows = (app.debtsReceivables || []).filter(d => {
            if (!d || !d.isOpeningBalance || d.isNonTrade || d.type !== type) return false;
            const dp = String(d.party || '').trim().toLowerCase();
            const dc = String(d.partyCode || '').trim().toLowerCase();
            return (pKey && dp === pKey) || (cKey && (dc === cKey || dp === cKey));
        });

        if (!savedRows.length && !ms.dirty) {
            notify(`Tidak ada rincian saldo awal tersimpan untuk ${ms.selectedPartyName}.`, 'info');
            return;
        }

        const paidDocs = savedRows.filter(d => (Number(d.paidAmount) || 0) > 0 || (Array.isArray(d.payments) && d.payments.length > 0));
        const paidNote = paidDocs.length > 0
            ? `<div class="mt-2 p-2 bg-amber-50 border border-amber-300 text-amber-900 rounded-[2px]"><b>Perhatian:</b> ${paidDocs.length} faktur sudah memiliki cicilan/pelunasan. Menghapus semua data akan ikut membatalkan alokasi pelunasan terkait dan memulihkan saldo kas/bank.</div>`
            : '';

        state.confirmModal = {
            open: true,
            title: `Hapus Saldo Awal per ${entityLabel}`,
            message: `Seluruh rincian saldo awal ${mode === 'hutang' ? 'utang' : 'piutang'} milik <b>${global.AccountingStore.esc(ms.selectedPartyName)}</b> (${savedRows.length} faktur tersimpan) akan dihapus dari Buku Besar Pembantu dan Jurnal Saldo Awal.${paidNote}`,
            confirmLabel: `Ya, Hapus Semua Data ${entityLabel}`,
            tone: 'danger',
            action: 'deleteParty',
            payload: { mode, partyName: ms.selectedPartyName, partyCode: ms.selectedPartyCode, forceReversePayments: paidDocs.length > 0 }
        };
        renderRoot();
    }

    function requestCancel() {
        const ms = getModeState();
        if (!ms.selectedPartyName) {
            ms.partySearchText = '';
            ms.comboboxOpen = false;
            ms.rows = [createBlankRow(getDefaultAccountCode(state.activeMode))];
            ms.dirty = false;
            renderRoot();
            return;
        }
        if (!ms.dirty) {
            loadPartyRows(state.activeMode, ms.selectedPartyName, ms.selectedPartyCode);
            notify('Tampilan dimuat ulang sesuai data tersimpan.', 'info');
            renderRoot();
            return;
        }
        state.confirmModal = {
            open: true,
            title: 'Batalkan Perubahan (F9)',
            message: `Batalkan seluruh perubahan yang belum disimpan untuk <b>${global.AccountingStore.esc(ms.selectedPartyName)}</b>?`,
            confirmLabel: 'Ya, Batalkan Perubahan',
            tone: 'amber',
            action: 'cancelDraft',
            payload: { mode: state.activeMode }
        };
        renderRoot();
    }

    async function saveCurrentParty(forceReversePayments = false) {
        if (state.busy) return;
        if (!canModifyOpeningBalance()) return;
        const mode = state.activeMode;
        const ms = getModeState(mode);
        const entityLabel = mode === 'hutang' ? 'Supplier' : 'Pelanggan';
        if (!ms.selectedPartyName) {
            notify(`Pilih ${entityLabel} terlebih dahulu.`, 'error');
            document.getElementById('sahp-party-combo')?.focus?.();
            return;
        }

        const payloadRows = [];
        for (let i = 0; i < ms.rows.length; i++) {
            const r = ms.rows[i];
            if (isRowEmpty(r)) continue;
            const dateIso = parseDmyToIso(r.dateStr);
            if (!dateIso) {
                notify(`Baris #${i + 1}: Format Tanggal tidak valid (gunakan DD/MM/YYYY).`, 'error');
                focusCell(i, 'tanggal', true);
                return;
            }
            const dueIso = parseDmyToIso(r.dueDateStr || r.dateStr);
            if (!dueIso) {
                notify(`Baris #${i + 1}: Format Tanggal JT tidak valid (gunakan DD/MM/YYYY).`, 'error');
                focusCell(i, 'tanggalJt', true);
                return;
            }
            const accCode = String(r.accountCode || '').trim().toUpperCase() || getDefaultAccountCode(mode);
            const acc = global.AccountingStore.getAccountByCode(accCode);
            if (!acc || acc.isHeader) {
                notify(`Baris #${i + 1}: Kode Akun ${accCode} tidak valid.`, 'error');
                focusCell(i, 'kodeAkun', true);
                return;
            }
            const noTrx = String(r.noTransaksi || '').trim();
            if (!noTrx) {
                notify(`Baris #${i + 1}: No Transaksi wajib diisi.`, 'error');
                focusCell(i, 'noTransaksi', true);
                return;
            }
            const amt = parseMoneyInput(r.amount);
            if (amt <= 0) {
                notify(`Baris #${i + 1} (${noTrx}): Jumlah harus lebih dari 0.`, 'error');
                focusCell(i, 'jumlah', true);
                return;
            }
            payloadRows.push({
                origId: r.origId || '',
                noTransaksi: noTrx,
                dateIso,
                dueDateIso: dueIso,
                accountCode: acc.code,
                amount: amt
            });
        }

        if (payloadRows.length === 0 && ms.deletedIds.length === 0) {
            notify('Belum ada rincian transaksi atau penghapusan untuk disimpan.', 'warning');
            focusCell(0, 'noTransaksi', true);
            return;
        }

        state.busy = true;
        renderRoot();
        try {
            const res = await global.AccountingStore.saveOpeningDebtBatch({
                type: getDebtType(mode),
                party: ms.selectedPartyName,
                partyCode: ms.selectedPartyCode,
                sourceType: mode === 'piutang' ? (ms.sourceType || 'penjualan') : '',
                rows: payloadRows,
                deletedIds: ms.deletedIds,
                forceReversePayments
            });

            if (res && res.needsPaymentConfirm && !forceReversePayments) {
                const paidList = (res.paidDocs || []).map(x => `${x.id} (terbayar Rp ${fmtDecimalId(x.paidAmount)})`).join(', ');
                state.confirmModal = {
                    open: true,
                    title: 'Konfirmasi Hapus Faktur Sudah Dibayar',
                    message: `Faktur berikut sudah memiliki riwayat pelunasan: <b>${global.AccountingStore.esc(paidList)}</b>. Melanjutkan penyimpanan akan menghapus faktur tersebut dan membalik (reversal) mutasi pembayaran di kas/bank.`,
                    confirmLabel: 'Ya, Simpan & Reversal Pembayaran',
                    tone: 'danger',
                    action: 'forceSave',
                    payload: { mode }
                };
                return;
            }

            if (!res || !res.ok) {
                notify(res?.error || 'Gagal menyimpan saldo awal.', 'error');
                return;
            }

            loadPartyRows(mode, ms.selectedPartyName, ms.selectedPartyCode);
            if (typeof global.renderUtangPiutangTable === 'function') global.renderUtangPiutangTable();
            if (typeof global.renderMasterData === 'function') global.renderMasterData();
            notify(`Saldo Awal ${mode === 'hutang' ? 'Utang' : 'Piutang'} (${ms.selectedPartyName}) berhasil disimpan & dijurnal.`, 'success');
        } finally {
            state.busy = false;
            renderRoot();
        }
    }

    async function executeConfirmModal() {
        const cm = state.confirmModal;
        if (!cm.open) return;
        const { action, payload } = cm;
        state.confirmModal.open = false;

        if (action === 'switchParty' && payload) {
            loadPartyRows(payload.mode, payload.partyName, payload.partyCode);
            pendingFocusTarget = { rowIdx: getModeState(payload.mode).rows.length - 1, col: 'noTransaksi', selectAll: true };
            renderRoot();
            return;
        }
        if (action === 'switchSourceType' && payload) {
            const ms = getModeState(payload.mode);
            ms.sourceType = payload.sourceType;
            if (ms.selectedPartyName) {
                loadPartyRows(payload.mode, ms.selectedPartyName, ms.selectedPartyCode);
            } else {
                ms.dirty = false;
            }
            renderRoot();
            return;
        }
        if (action === 'cancelDraft' && payload) {
            const ms = getModeState(payload.mode);
            loadPartyRows(payload.mode, ms.selectedPartyName, ms.selectedPartyCode);
            notify('Perubahan dibatalkan.', 'info');
            renderRoot();
            return;
        }
        if (action === 'forceSave') {
            await saveCurrentParty(true);
            return;
        }
        if (action === 'deleteParty' && payload) {
            state.busy = true;
            renderRoot();
            try {
                const res = await global.AccountingStore.deleteOpeningDebtsByParty({
                    type: getDebtType(payload.mode),
                    party: payload.partyName,
                    partyCode: payload.partyCode,
                    forceReversePayments: Boolean(payload.forceReversePayments)
                });
                if (!res || !res.ok) {
                    notify(res?.error || 'Gagal menghapus data saldo awal.', 'error');
                    return;
                }
                loadPartyRows(payload.mode, payload.partyName, payload.partyCode);
                if (typeof global.renderUtangPiutangTable === 'function') global.renderUtangPiutangTable();
                if (typeof global.renderMasterData === 'function') global.renderMasterData();
                notify(`Berhasil menghapus ${res.deletedCount} rincian saldo awal milik ${payload.partyName}.`, 'success');
            } finally {
                state.busy = false;
                renderRoot();
            }
        }
    }

    function closeConfirmModal() {
        state.confirmModal.open = false;
        renderRoot();
    }

    // =========================================================================
    // IMPORT EXCEL (.xlsx / .xls / .csv) & TEMPLATE DOWNLOAD
    // =========================================================================
    function openImportModal() {
        if (!canModifyOpeningBalance()) return;
        state.importModal = {
            open: true,
            fileName: '',
            sheetNames: [],
            selectedSheet: '',
            workbook: null,
            previewRows: [],
            errorMsg: '',
            importing: false
        };
        renderRoot();
    }

    function closeImportModal() {
        state.importModal.open = false;
        renderRoot();
    }

    function downloadExcelTemplate() {
        const mode = state.activeMode;
        const isHutang = mode === 'hutang';
        const partyLabel = isHutang ? 'Supplier' : 'Pelanggan';
        const defAcc = getDefaultAccountCode(mode);
        const master = getMasterParties(mode);
        const ex1 = master[0] || { code: isHutang ? 'SUP-001' : 'PLG-001', name: isHutang ? 'PT Sumber Makmur' : 'Toko Berkah Jaya' };
        const ex2 = master[1] || ex1;
        const cutOff = getCutOffIso();
        const prevIso = addDaysIso(cutOff, -15);
        const dueIso = addDaysIso(prevIso, 30);

        const headers = [
            `Kode ${partyLabel}`,
            `Nama ${partyLabel}`,
            'No Transaksi',
            'Tanggal (DD/MM/YYYY)',
            'Tanggal JT (DD/MM/YYYY)',
            'Kode Akun',
            'Jumlah'
        ];
        const sample1 = [ex1.code, ex1.name, isHutang ? '25/B/12/2025' : '25/J/12/2025', isoToDmySlash(prevIso), isoToDmySlash(dueIso), defAcc, 1500000];
        const sample2 = [ex2.code, ex2.name, isHutang ? '28/B/12/2025' : '28/J/12/2025', isoToDmySlash(prevIso), isoToDmySlash(dueIso), defAcc, 2750000];
        const fname = isHutang ? 'Template_Saldo_Awal_Utang_iPos5.xlsx' : 'Template_Saldo_Awal_Piutang_iPos5.xlsx';

        if (typeof global.XLSX !== 'undefined') {
            const ws = global.XLSX.utils.aoa_to_sheet([headers, sample1, sample2]);
            ws['!cols'] = [{ wch: 16 }, { wch: 26 }, { wch: 18 }, { wch: 20 }, { wch: 22 }, { wch: 14 }, { wch: 16 }];
            const wb = global.XLSX.utils.book_new();
            global.XLSX.utils.book_append_sheet(wb, ws, isHutang ? 'SaldoAwalUtang' : 'SaldoAwalPiutang');
            global.XLSX.writeFile(wb, fname);
            notify(`Template Excel "${fname}" berhasil diunduh.`, 'success');
        } else {
            const csv = [headers, sample1, sample2].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fname.replace('.xlsx', '.csv');
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        }
    }

    function onImportFileChange(inputEl) {
        const file = inputEl?.files?.[0];
        if (!file) return;
        if (typeof global.XLSX === 'undefined') {
            state.importModal.errorMsg = 'Library Excel (SheetJS) belum termuat di browser.';
            renderModalOnly('import');
            return;
        }
        state.importModal.fileName = file.name;
        state.importModal.errorMsg = '';
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = new Uint8Array(evt.target.result);
                const wb = global.XLSX.read(data, { type: 'array', cellDates: true });
                state.importModal.workbook = wb;
                state.importModal.sheetNames = wb.SheetNames || [];
                state.importModal.selectedSheet = wb.SheetNames[0] || '';
                parseImportSheet(state.importModal.selectedSheet);
            } catch (err) {
                state.importModal.errorMsg = `Gagal membaca file: ${err?.message || 'Format tidak didukung'}`;
                state.importModal.previewRows = [];
            }
            renderModalOnly('import');
        };
        reader.readAsArrayBuffer(file);
    }

    function setImportSheet(sheetName) {
        state.importModal.selectedSheet = sheetName;
        parseImportSheet(sheetName);
        renderModalOnly('import');
    }

    function normalizeColHeader(h) {
        return String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    function parseImportSheet(sheetName) {
        const im = state.importModal;
        im.previewRows = [];
        im.errorMsg = '';
        if (!im.workbook || !sheetName || !im.workbook.Sheets[sheetName]) return;

        const ws = im.workbook.Sheets[sheetName];
        const aoa = global.XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
        if (!aoa || aoa.length < 2) {
            im.errorMsg = 'Worksheet kosong atau hanya berisi header.';
            return;
        }

        const hdr = aoa[0].map(normalizeColHeader);
        const findCol = (patterns, fallbackIdx) => {
            const idx = hdr.findIndex(h => patterns.some(p => h.includes(p)));
            return idx >= 0 ? idx : fallbackIdx;
        };

        const idxCode = findCol(['kodepelanggan', 'kodesupplier', 'kodesuplayer', 'partycode', 'kodepihak'], 0);
        const idxName = findCol(['namapelanggan', 'namasupplier', 'namasuplayer', 'pelanggan', 'supplier', 'suplayer', 'party', 'nama'], 1);
        const idxNo = findCol(['notransaksi', 'nofaktur', 'nota', 'invoice', 'faktur', 'nomor'], 2);
        const idxDate = findCol(['tanggaljt', 'jatuhtempo', 'duedate'], -1) === findCol(['tanggal', 'tgl', 'date'], 3)
            ? 3
            : hdr.findIndex(h => (h.includes('tanggal') || h.includes('tgl') || h.includes('date')) && !h.includes('jt') && !h.includes('jatuh') && !h.includes('tempo'));
        const finalIdxDate = idxDate >= 0 ? idxDate : 3;
        const idxDue = findCol(['tanggaljt', 'tgljt', 'jatuhtempo', 'duedate', 'jt'], 4);
        const idxAcc = findCol(['kodeakun', 'akun', 'coa', 'account'], 5);
        const idxAmt = findCol(['jumlah', 'nominal', 'saldo', 'total', 'nilai', 'amount'], 6);

        const mode = state.activeMode;
        const parties = getMasterParties(mode);
        const defAcc = getDefaultAccountCode(mode);
        const S = global.AccountingStore;
        const rows = [];

        for (let r = 1; r < aoa.length; r++) {
            const line = aoa[r];
            if (!line || line.every(c => String(c ?? '').trim() === '')) continue;

            const rawCode = String(line[idxCode] ?? '').trim();
            const rawName = String(line[idxName] ?? '').trim();
            const noTrx = String(line[idxNo] ?? '').trim();
            const dateIso = parseExcelDateCell(line[finalIdxDate]);
            const rawDueIso = parseExcelDateCell(line[idxDue]);
            const rawAcc = String(line[idxAcc] ?? '').trim().toUpperCase() || defAcc;
            const amt = parseMoneyInput(line[idxAmt]);

            const master = parties.find(p =>
                (rawCode && p.code.toLowerCase() === rawCode.toLowerCase()) ||
                (rawName && p.name.toLowerCase() === rawName.toLowerCase())
            );
            const accObj = S.getAccountByCode(rawAcc);
            const finalDueIso = rawDueIso || (dateIso ? addDaysIso(dateIso, master ? master.terminDays : 0) : '');

            const errs = [];
            if (!master) errs.push(`${mode === 'hutang' ? 'Supplier' : 'Pelanggan'} tidak ditemukan di Master`);
            if (!noTrx) errs.push('No Transaksi kosong');
            if (!dateIso) errs.push('Tanggal tidak valid');
            if (!accObj || accObj.isHeader) errs.push(`Akun ${rawAcc} tidak valid`);
            if (amt <= 0) errs.push('Jumlah <= 0');

            rows.push({
                rowNum: r + 1,
                partyCode: master ? master.code : rawCode,
                party: master ? master.name : rawName,
                noTransaksi: noTrx,
                dateIso,
                dueDateIso: finalDueIso,
                accountCode: (accObj && !accObj.isHeader) ? accObj.code : rawAcc,
                amount: amt,
                valid: errs.length === 0,
                statusMsg: errs.length === 0 ? 'Siap Impor' : errs.join('; ')
            });
        }
        im.previewRows = rows;
    }

    async function executeImportExcel() {
        const im = state.importModal;
        if (im.importing) return;
        const validRows = (im.previewRows || []).filter(r => r.valid);
        if (!validRows.length) {
            notify('Tidak ada baris valid untuk diimpor.', 'error');
            return;
        }
        im.importing = true;
        renderModalOnly('import');
        try {
            const mode = state.activeMode;
            const res = await global.AccountingStore.importOpeningDebtsBulk({
                type: getDebtType(mode),
                entries: validRows
            });
            if (!res || !res.ok) {
                im.errorMsg = res?.error || 'Gagal mengimpor data.';
                renderModalOnly('import');
                return;
            }
            const firstParty = validRows[0];
            im.open = false;
            const ms = getModeState(mode);
            if (ms.selectedPartyName) {
                loadPartyRows(mode, ms.selectedPartyName, ms.selectedPartyCode);
            } else if (firstParty) {
                loadPartyRows(mode, firstParty.party, firstParty.partyCode);
            }
            if (typeof global.renderUtangPiutangTable === 'function') global.renderUtangPiutangTable();
            if (typeof global.renderMasterData === 'function') global.renderMasterData();
            notify(`Impor selesai: ${res.added} ditambah, ${res.updated} diperbarui${res.skipped ? `, ${res.skipped} dilewati` : ''}.`, 'success');
            renderRoot();
        } finally {
            im.importing = false;
        }
    }

    // =========================================================================
    // COMPUTATIONS & RENDERING
    // =========================================================================
    function calcModeTotal(ms) {
        return (ms.rows || []).reduce((s, r) => s + (parseMoneyInput(r.amount) || 0), 0);
    }

    function renderComboboxDropdownHtml(mode) {
        const ms = getModeState(mode);
        if (!ms.comboboxOpen) return '';
        const list = getFilteredComboboxParties(mode);
        const S = global.AccountingStore;
        const esc = S.esc;
        if (!list.length) {
            return `
                <div class="sahp-combo-menu">
                    <div class="px-3 py-2 text-[11px] text-slate-500">
                        Tidak ditemukan di Master ${mode === 'hutang' ? 'Supplier' : 'Pelanggan'}.
                    </div>
                </div>
            `;
        }
        return `
            <div class="sahp-combo-menu">
                ${list.slice(0, 60).map((p, idx) => `
                    <button type="button"
                        onmousedown="event.preventDefault(); AkuntansiSaldoAwalHP.requestSelectParty('${esc(p.name).replace(/'/g, "\\'")}', '${esc(p.code).replace(/'/g, "\\'")}')"
                        class="sahp-combo-item ${idx === ms.comboboxHiIdx ? 'is-hi' : ''}">
                        <div class="flex items-center justify-between gap-2 w-full">
                            <span class="truncate">
                                ${p.code ? `<span class="font-mono font-bold text-[#14532d] mr-1">${esc(p.code)}</span> - ` : ''}
                                <span class="font-semibold text-slate-900">${esc(p.name)}</span>
                            </span>
                            <span class="text-[10px] font-mono shrink-0 ${p.openingTotal > 0 ? 'text-[#1B5E20] font-bold' : 'text-slate-400'}">
                                ${p.openingTotal > 0 ? `Rp ${fmtDecimalId(p.openingTotal)}` : (p.terminDays > 0 ? `Termin ${p.terminDays}h` : '')}
                            </span>
                        </div>
                    </button>
                `).join('')}
            </div>
        `;
    }

    function renderDropdownDomOnly() {
        const host = document.getElementById('sahp-party-dropdown-host');
        if (host) {
            host.innerHTML = renderComboboxDropdownHtml(state.activeMode);
        }
    }

    function renderPartyModalHtml() {
        if (!state.partyModal.open) return '';
        const mode = state.activeMode;
        const isHutang = mode === 'hutang';
        const entityLabel = isHutang ? 'Supplier' : 'Pelanggan';
        const S = global.AccountingStore;
        const esc = S.esc;
        const list = getPartyModalFilteredList();

        return `
            <div class="ipos5-modal-backdrop" style="z-index: 64;" onclick="if(event.target===this)AkuntansiSaldoAwalHP.closePartyModal()">
                <div class="ipos5-modal-card w-full max-w-3xl flex flex-col max-h-[82vh]">
                    <div class="ipos5-modal-head" style="background:#1B5E20;">
                        <span class="inline-flex items-center gap-1.5">${SAHP_ICONS.search}<span>Cari Master Data ${entityLabel}</span></span>
                        <button type="button" onclick="AkuntansiSaldoAwalHP.closePartyModal()" class="text-white hover:text-amber-200 font-bold px-1 cursor-pointer">&times;</button>
                    </div>
                    <div class="p-2.5 bg-[#F4F9F6] border-b border-[#D1E2D8] flex flex-wrap items-center gap-2 shrink-0">
                        <div class="relative flex-1 min-w-[220px]">
                            <span class="text-[#1B5E20]/70 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none inline-flex">${SAHP_ICONS.searchSm}</span>
                            <input type="text"
                                id="sahp-party-modal-search"
                                value="${esc(state.partyModal.search)}"
                                oninput="AkuntansiSaldoAwalHP.setPartyModalSearch(this.value)"
                                onkeydown="AkuntansiSaldoAwalHP.onPartyModalKeydown(event)"
                                placeholder="Cari kode, nama ${entityLabel.toLowerCase()}, telepon, atau alamat..."
                                autocomplete="off"
                                class="ipos5-input w-full pl-6">
                        </div>
                        <button type="button" onclick="AkuntansiSaldoAwalHP.openMasterCreator()" class="ipos5-btn px-2.5 inline-flex items-center gap-1">
                            ${SAHP_ICONS.plus}<span>Tambah ${entityLabel} Baru</span>
                        </button>
                    </div>
                    <div class="overflow-auto flex-1 bg-white">
                        <table class="ipos5-table kas-ipos5-table">
                            <thead>
                                <tr>
                                    <th class="w-28 text-left">Kode</th>
                                    <th class="text-left">Nama ${entityLabel}</th>
                                    <th class="w-28 text-left">Telp</th>
                                    <th class="w-20 text-center">Termin</th>
                                    <th class="w-36 text-right">Saldo Awal</th>
                                    <th class="w-20 text-center">Pilih</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${list.length ? list.map((p, idx) => `
                                    <tr ondblclick="AkuntansiSaldoAwalHP.requestSelectParty('${esc(p.name).replace(/'/g, "\\'")}', '${esc(p.code).replace(/'/g, "\\'")}')"
                                        onclick="AkuntansiSaldoAwalHP.requestSelectParty('${esc(p.name).replace(/'/g, "\\'")}', '${esc(p.code).replace(/'/g, "\\'")}')"
                                        class="cursor-pointer ${idx === state.partyModal.activeIdx ? 'kas-row-selected' : ''}">
                                        <td class="font-mono font-bold text-[#14532d]">${esc(p.code || '-')}</td>
                                        <td>
                                            <div class="font-semibold text-slate-900">${esc(p.name)}</div>
                                            ${p.address ? `<div class="text-[10px] text-slate-500 truncate max-w-[260px]">${esc(p.address)}</div>` : ''}
                                        </td>
                                        <td class="font-mono text-slate-600">${esc(p.phone || '-')}</td>
                                        <td class="text-center font-mono">${p.terminDays > 0 ? `${p.terminDays} hr` : '-'}</td>
                                        <td class="text-right font-mono tabular-nums ${p.openingTotal > 0 ? 'font-bold text-[#1B5E20]' : 'text-slate-400'}">
                                            ${p.openingTotal > 0 ? fmtDecimalId(p.openingTotal) : '0,00'}
                                        </td>
                                        <td class="text-center">
                                            <button type="button"
                                                onclick="event.stopPropagation(); AkuntansiSaldoAwalHP.requestSelectParty('${esc(p.name).replace(/'/g, "\\'")}', '${esc(p.code).replace(/'/g, "\\'")}')"
                                                class="ipos5-btn-xs bg-[#E8F5E9] border-[#1B5E20]/50 text-[#1B5E20] font-bold">
                                                Pilih
                                            </button>
                                        </td>
                                    </tr>
                                `).join('') : `
                                    <tr><td colspan="6" class="text-center py-8 text-slate-500">Data ${entityLabel} tidak ditemukan.</td></tr>
                                `}
                            </tbody>
                        </table>
                    </div>
                    <div class="p-2 bg-[#F4F9F6] border-t border-[#D1E2D8] flex items-center justify-between shrink-0 text-[10.5px] text-slate-600">
                        <span>Menampilkan ${list.length} ${entityLabel.toLowerCase()} &bull; Tekan <b>[Enter]</b> untuk memilih</span>
                        <button type="button" onclick="AkuntansiSaldoAwalHP.closePartyModal()" class="ipos5-btn px-3">Tutup</button>
                    </div>
                </div>
            </div>
        `;
    }

    function renderCoaModalHtml() {
        if (!state.coaModal.open) return '';
        const S = global.AccountingStore;
        const esc = S.esc;
        const list = getFilteredCoaList();
        const cat = state.coaModal.category || 'ALL';
        const cats = ['ALL', 'AKTIVA', 'KEWAJIBAN', 'MODAL', 'PENDAPATAN', 'HPP', 'BIAYA'];

        return `
            <div class="ipos5-modal-backdrop" style="z-index: 65;" onclick="if(event.target===this)AkuntansiSaldoAwalHP.closeCoaModal()">
                <div class="ipos5-modal-card w-full max-w-2xl flex flex-col max-h-[82vh]">
                    <div class="ipos5-modal-head" style="background:#1B5E20;">
                        <span class="inline-flex items-center gap-1.5">${SAHP_ICONS.coa}<span>Daftar Akun Perkiraan (COA)</span></span>
                        <button type="button" onclick="AkuntansiSaldoAwalHP.closeCoaModal()" class="text-white hover:text-amber-200 font-bold px-1 cursor-pointer">&times;</button>
                    </div>
                    <div class="p-2.5 bg-[#F4F9F6] border-b border-[#D1E2D8] space-y-2 shrink-0">
                        <div class="relative">
                            <span class="text-[#1B5E20]/70 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none inline-flex">${SAHP_ICONS.searchSm}</span>
                            <input type="text"
                                id="sahp-coa-search"
                                value="${esc(state.coaModal.search)}"
                                oninput="AkuntansiSaldoAwalHP.setCoaSearch(this.value)"
                                onkeydown="AkuntansiSaldoAwalHP.onCoaModalKeydown(event)"
                                placeholder="Ketik kode atau nama akun..."
                                autocomplete="off"
                                class="ipos5-input w-full pl-6">
                        </div>
                        <div class="flex flex-wrap items-center gap-1">
                            ${cats.map(c => `
                                <button type="button"
                                    onclick="AkuntansiSaldoAwalHP.setCoaCategory('${c}')"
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
                                ${list.length ? list.map((a, idx) => `
                                    <tr ondblclick="AkuntansiSaldoAwalHP.pickCoaCode('${esc(a.code)}')"
                                        onclick="AkuntansiSaldoAwalHP.pickCoaCode('${esc(a.code)}')"
                                        class="cursor-pointer ${idx === state.coaModal.activeIdx ? 'kas-row-selected' : ''}">
                                        <td class="font-mono font-bold text-[#14532d]">${esc(a.code)}</td>
                                        <td class="font-semibold text-slate-800">${esc(a.name)}</td>
                                        <td class="text-slate-600">${esc(a.type)}</td>
                                        <td class="text-right font-mono tabular-nums">${fmtDecimalId(S.getAccountCurrentBalance(a.code))}</td>
                                        <td class="text-center">
                                            <button type="button"
                                                onclick="event.stopPropagation(); AkuntansiSaldoAwalHP.pickCoaCode('${esc(a.code)}')"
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
                        <button type="button" onclick="AkuntansiSaldoAwalHP.closeCoaModal()" class="ipos5-btn px-3">Tutup</button>
                    </div>
                </div>
            </div>
        `;
    }

    function renderImportModalHtml() {
        const im = state.importModal;
        if (!im.open) return '';
        const mode = state.activeMode;
        const isHutang = mode === 'hutang';
        const entityLabel = isHutang ? 'Supplier' : 'Pelanggan';
        const S = global.AccountingStore;
        const esc = S.esc;
        const validCount = (im.previewRows || []).filter(r => r.valid).length;
        const invalidCount = (im.previewRows || []).length - validCount;
        const validTotal = (im.previewRows || []).filter(r => r.valid).reduce((s, r) => s + r.amount, 0);

        return `
            <div class="ipos5-modal-backdrop" style="z-index: 66;" onclick="if(event.target===this)AkuntansiSaldoAwalHP.closeImportModal()">
                <div class="ipos5-modal-card w-full max-w-4xl flex flex-col max-h-[86vh]">
                    <div class="ipos5-modal-head" style="background:#1B5E20;">
                        <span class="inline-flex items-center gap-1.5">${SAHP_ICONS.excel}<span>Import Excel Saldo Awal ${isHutang ? 'Utang' : 'Piutang'} (.xlsx / .csv)</span></span>
                        <button type="button" onclick="AkuntansiSaldoAwalHP.closeImportModal()" class="text-white hover:text-amber-200 font-bold px-1 cursor-pointer">&times;</button>
                    </div>
                    <div class="p-3 bg-[#F4F9F6] border-b border-[#D1E2D8] space-y-2.5 shrink-0 text-[11px]">
                        <div class="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-300 rounded-[2px] p-2">
                            <div class="text-slate-700">
                                Kolom Excel: <b>Kode ${entityLabel}</b>, <b>Nama ${entityLabel}</b>, <b>No Transaksi</b>, <b>Tanggal (DD/MM/YYYY)</b>, <b>Tanggal JT</b>, <b>Kode Akun</b>, <b>Jumlah</b>.
                            </div>
                            <button type="button" onclick="AkuntansiSaldoAwalHP.downloadExcelTemplate()" class="ipos5-btn shrink-0 inline-flex items-center gap-1">
                                ${SAHP_ICONS.download}<span>Unduh Template (.xlsx)</span>
                            </button>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <label class="ipos5-btn-primary inline-flex items-center gap-1.5 cursor-pointer">
                                ${SAHP_ICONS.folderOpen}
                                <span>Pilih File Excel / CSV</span>
                                <input type="file" accept=".xlsx,.xls,.csv" onchange="AkuntansiSaldoAwalHP.onImportFileChange(this)" class="hidden">
                            </label>
                            <span class="font-mono text-slate-700 truncate max-w-[260px]">${esc(im.fileName || 'Belum ada file dipilih')}</span>
                            ${im.sheetNames.length > 1 ? `
                                <div class="flex items-center gap-1.5 ml-auto">
                                    <span class="font-semibold text-slate-700">Sheet:</span>
                                    <select onchange="AkuntansiSaldoAwalHP.setImportSheet(this.value)" class="ipos5-select">
                                        ${im.sheetNames.map(s => `<option value="${esc(s)}" ${s === im.selectedSheet ? 'selected' : ''}>${esc(s)}</option>`).join('')}
                                    </select>
                                </div>
                            ` : ''}
                        </div>
                        ${im.errorMsg ? `<div class="bg-red-50 border border-red-300 text-red-800 px-2.5 py-1.5 rounded-[2px]">${esc(im.errorMsg)}</div>` : ''}
                    </div>
                    <div class="overflow-auto flex-1 bg-white">
                        <table class="ipos5-table kas-ipos5-table">
                            <thead>
                                <tr>
                                    <th class="w-10 text-center">Brs</th>
                                    <th class="text-left">${entityLabel}</th>
                                    <th class="w-32 text-left">No Transaksi</th>
                                    <th class="w-24 text-center">Tanggal</th>
                                    <th class="w-24 text-center">Tanggal JT</th>
                                    <th class="w-20 text-center">Akun</th>
                                    <th class="w-32 text-right">Jumlah</th>
                                    <th class="w-44 text-left">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${im.previewRows.length ? im.previewRows.map(r => `
                                    <tr class="${r.valid ? '' : 'bg-red-50/70'}">
                                        <td class="text-center font-mono text-slate-500">${r.rowNum}</td>
                                        <td class="font-semibold">${esc(r.party || r.partyCode || '-')}</td>
                                        <td class="font-mono font-bold text-[#14532d]">${esc(r.noTransaksi || '-')}</td>
                                        <td class="text-center font-mono">${esc(isoToDmySlash(r.dateIso) || '-')}</td>
                                        <td class="text-center font-mono">${esc(isoToDmySlash(r.dueDateIso) || '-')}</td>
                                        <td class="text-center font-mono">${esc(r.accountCode || '-')}</td>
                                        <td class="text-right font-mono tabular-nums font-semibold">${fmtDecimalId(r.amount)}</td>
                                        <td class="text-[10.5px] ${r.valid ? 'text-[#15803d] font-semibold' : 'text-red-700 font-semibold'}">${esc(r.statusMsg)}</td>
                                    </tr>
                                `).join('') : `
                                    <tr><td colspan="8" class="text-center py-10 text-slate-400">Pilih file Excel (.xlsx/.xls) atau .csv untuk melihat pratinjau data impor.</td></tr>
                                `}
                            </tbody>
                        </table>
                    </div>
                    <div class="p-2.5 bg-[#F4F9F6] border-t border-[#D1E2D8] flex flex-wrap items-center justify-between gap-2 shrink-0 text-[11px]">
                        <div class="flex items-center gap-3 text-slate-700">
                            <span>Siap Impor: <b class="text-[#15803d] font-mono">${validCount}</b> baris (Rp <b class="font-mono tabular-nums">${fmtDecimalId(validTotal)}</b>)</span>
                            ${invalidCount > 0 ? `<span class="text-red-700">Dilewati: <b class="font-mono">${invalidCount}</b> baris</span>` : ''}
                        </div>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="AkuntansiSaldoAwalHP.closeImportModal()" class="ipos5-btn px-3" ${im.importing ? 'disabled' : ''}>Tutup</button>
                            <button type="button" onclick="AkuntansiSaldoAwalHP.executeImportExcel()" class="ipos5-btn-primary px-3 inline-flex items-center gap-1" ${validCount === 0 || im.importing ? 'disabled' : ''}>
                                ${SAHP_ICONS.fileImport}<span>${im.importing ? 'Mengimpor...' : `Proses Impor (${validCount})`}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderConfirmModalHtml() {
        const cm = state.confirmModal;
        if (!cm.open) return '';
        const S = global.AccountingStore;
        const isDanger = cm.tone === 'danger';
        return `
            <div class="ipos5-modal-backdrop" style="z-index: 68;" onclick="if(event.target===this)AkuntansiSaldoAwalHP.closeConfirmModal()">
                <div class="ipos5-modal-card w-full max-w-md">
                    <div class="ipos5-modal-head ${isDanger ? 'bg-red-800' : 'bg-amber-700'}">
                        <span class="inline-flex items-center gap-1.5">${isDanger ? SAHP_ICONS.warn : SAHP_ICONS.question}<span>${S.esc(cm.title)}</span></span>
                        <button type="button" onclick="AkuntansiSaldoAwalHP.closeConfirmModal()" class="text-white hover:text-amber-200 font-bold px-1 cursor-pointer">&times;</button>
                    </div>
                    <div class="p-3 space-y-3 text-[11px]">
                        <div class="text-slate-800 leading-relaxed">${cm.message}</div>
                        <div class="flex items-center justify-end gap-2 pt-1">
                            <button type="button" onclick="AkuntansiSaldoAwalHP.closeConfirmModal()" class="ipos5-btn px-3" ${state.busy ? 'disabled' : ''}>Batal</button>
                            <button type="button" onclick="AkuntansiSaldoAwalHP.executeConfirmModal()" class="ipos5-btn px-3 font-bold text-white ${isDanger ? 'bg-red-700 hover:bg-red-800 border-red-800' : 'bg-amber-600 hover:bg-amber-700 border-amber-700'}" ${state.busy ? 'disabled' : ''}>
                                ${S.esc(cm.confirmLabel)}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderModalOnly(kind) {
        const hostId = kind === 'party'
            ? 'sahp-party-modal-host'
            : (kind === 'coa' ? 'sahp-coa-modal-host' : (kind === 'import' ? 'sahp-import-modal-host' : 'sahp-confirm-modal-host'));
        const host = document.getElementById(hostId);
        if (!host) {
            renderRoot();
            return;
        }
        const activeId = document.activeElement?.id || '';
        const selStart = document.activeElement?.selectionStart;
        const selEnd = document.activeElement?.selectionEnd;

        if (kind === 'party') host.innerHTML = renderPartyModalHtml();
        else if (kind === 'coa') host.innerHTML = renderCoaModalHtml();
        else if (kind === 'import') host.innerHTML = renderImportModalHtml();
        else host.innerHTML = renderConfirmModalHtml();

        if (activeId) {
            const el = document.getElementById(activeId);
            if (el) {
                el.focus();
                if (typeof selStart === 'number' && typeof el.setSelectionRange === 'function') {
                    try { el.setSelectionRange(selStart, selEnd ?? selStart); } catch (_) { }
                }
            }
        }
    }

    function render(subTab = null) {
        ensureKeyListener();
        ensureOutsideClickListener();
        const mode = subTab ? getModeFromTab(subTab) : state.activeMode;
        state.activeMode = mode;

        const isHutang = mode === 'hutang';
        const entityLabel = isHutang ? 'Supplier' : 'Pelanggan';
        const totalLabel = isHutang ? 'Total Utang :' : 'Total Piutang :';
        const ms = getModeState(mode);
        syncPartyInputIfNeeded(ms);
        ensureTrailingStarRow(ms, mode);

        const S = global.AccountingStore;
        const esc = S.esc;
        const cutOffIso = getCutOffIso();
        const cutOffDmyDash = isoToDmyDash(cutOffIso);
        const master = ms.selectedPartyName ? findMasterParty(mode, ms.selectedPartyName, ms.selectedPartyCode) : null;
        const totalAmt = calcModeTotal(ms);
        const filledCount = ms.rows.filter(r => !isRowEmpty(r)).length;

        const bodyRowsHtml = ms.rows.map((r, idx) => {
            const isActive = idx === ms.activeRowIdx;
            const isStar = idx === ms.rows.length - 1;
            const indText = (isActive && isStar) ? '▶*' : (isActive ? '▶' : (isStar ? '*' : ''));
            const accObj = S.getAccountByCode(r.accountCode);
            const accName = (accObj && !accObj.isHeader) ? accObj.name : (r.accountCode ? 'Akun tidak valid' : '');
            const accValid = Boolean(accObj && !accObj.isHeader);
            const isEditingAmt = ms.editingMoneyKey === r.tempKey;
            const amtDisplay = isEditingAmt
                ? fmtMoneyEditValue(r.amount)
                : ((r.amount > 0 || !isStar) ? fmtDecimalId(r.amount) : '');
            const hasPay = Number(r.paidAmount) > 0;

            return `
                <tr data-sahp-row-idx="${idx}" class="${isActive ? 'kas-detail-row-active' : ''}">
                    <td class="w-8 bg-[#F4F6F4]">
                        <div id="sahp-gutter-${idx}"
                            tabindex="0"
                            onclick="AkuntansiSaldoAwalHP.selectRowFromGutter(${idx})"
                            onkeydown="AkuntansiSaldoAwalHP.onGutterKeydown(event, ${idx})"
                            title="${isStar ? 'Baris entri baru (*)' : (hasPay ? `Sudah ada pelunasan Rp ${fmtDecimalId(r.paidAmount)}` : 'Klik untuk memilih baris')}"
                            class="kas-ind-cell">${indText}</div>
                    </td>
                    <td>
                        <div class="flex items-center w-full h-full">
                            <input type="text"
                                data-sahp-row="${idx}"
                                data-sahp-col="noTransaksi"
                                value="${esc(r.noTransaksi)}"
                                placeholder="${isStar ? '25/J/12/2015' : ''}"
                                autocomplete="off"
                                onfocus="AkuntansiSaldoAwalHP.onCellFocus(${idx}, 'noTransaksi', this)"
                                oninput="AkuntansiSaldoAwalHP.onCellInput(${idx}, 'noTransaksi', this.value)"
                                onblur="AkuntansiSaldoAwalHP.onCellBlur(${idx}, 'noTransaksi', this)"
                                onkeydown="AkuntansiSaldoAwalHP.onCellKeydown(event, ${idx}, 'noTransaksi')"
                                class="kas-cell-input font-mono font-semibold flex-1 min-w-0">
                            ${hasPay ? `<span title="Sudah dibayar Rp ${fmtDecimalId(r.paidAmount)}" class="px-1 text-[9.5px] font-bold text-amber-700 bg-amber-50 border-l border-amber-200 h-[20px] inline-flex items-center shrink-0">Cicil</span>` : ''}
                        </div>
                    </td>
                    <td>
                        <input type="text"
                            data-sahp-row="${idx}"
                            data-sahp-col="tanggal"
                            maxlength="10"
                            value="${esc(r.dateStr)}"
                            placeholder="DD/MM/YYYY"
                            autocomplete="off"
                            onfocus="AkuntansiSaldoAwalHP.onCellFocus(${idx}, 'tanggal', this)"
                            oninput="AkuntansiSaldoAwalHP.onCellInput(${idx}, 'tanggal', this.value)"
                            onblur="AkuntansiSaldoAwalHP.onCellBlur(${idx}, 'tanggal', this)"
                            onkeydown="AkuntansiSaldoAwalHP.onCellKeydown(event, ${idx}, 'tanggal')"
                            class="kas-cell-input font-mono text-center">
                    </td>
                    <td>
                        <input type="text"
                            data-sahp-row="${idx}"
                            data-sahp-col="tanggalJt"
                            maxlength="10"
                            value="${esc(r.dueDateStr)}"
                            placeholder="DD/MM/YYYY"
                            autocomplete="off"
                            onfocus="AkuntansiSaldoAwalHP.onCellFocus(${idx}, 'tanggalJt', this)"
                            oninput="AkuntansiSaldoAwalHP.onCellInput(${idx}, 'tanggalJt', this.value)"
                            onblur="AkuntansiSaldoAwalHP.onCellBlur(${idx}, 'tanggalJt', this)"
                            onkeydown="AkuntansiSaldoAwalHP.onCellKeydown(event, ${idx}, 'tanggalJt')"
                            class="kas-cell-input font-mono text-center">
                    </td>
                    <td>
                        <div class="kas-cell-code-wrap">
                            <input type="text"
                                data-sahp-row="${idx}"
                                data-sahp-col="kodeAkun"
                                value="${esc(r.accountCode)}"
                                placeholder="${esc(getDefaultAccountCode(mode))}"
                                autocomplete="off"
                                title="${esc(accName)}"
                                onfocus="AkuntansiSaldoAwalHP.onCellFocus(${idx}, 'kodeAkun', this)"
                                oninput="AkuntansiSaldoAwalHP.onCellInput(${idx}, 'kodeAkun', this.value)"
                                onblur="AkuntansiSaldoAwalHP.onCellBlur(${idx}, 'kodeAkun', this)"
                                onkeydown="AkuntansiSaldoAwalHP.onCellKeydown(event, ${idx}, 'kodeAkun')"
                                class="kas-cell-input font-mono font-bold text-[#14532d] !w-[74px] shrink-0">
                            <span id="sahp-coa-hint-${idx}" class="sahp-coa-name-hint text-[10px] ${accValid ? 'text-slate-500' : 'text-red-600 font-semibold'} truncate px-1 flex-1 min-w-0 select-none pointer-events-none">${esc(accName)}</span>
                            <button type="button"
                                tabindex="-1"
                                onclick="AkuntansiSaldoAwalHP.openCoaModal(${idx})"
                                title="Pilih Akun Perkiraan (F3)"
                                class="kas-cell-lookup-btn">
                                ${SAHP_ICONS.ellipsis}
                            </button>
                        </div>
                    </td>
                    <td>
                        <input type="text"
                            data-sahp-row="${idx}"
                            data-sahp-col="jumlah"
                            inputmode="decimal"
                            value="${esc(amtDisplay)}"
                            placeholder="${isStar ? '0,00' : ''}"
                            autocomplete="off"
                            onfocus="AkuntansiSaldoAwalHP.onCellFocus(${idx}, 'jumlah', this)"
                            oninput="AkuntansiSaldoAwalHP.onCellInput(${idx}, 'jumlah', this.value)"
                            onblur="AkuntansiSaldoAwalHP.onCellBlur(${idx}, 'jumlah', this)"
                            onkeydown="AkuntansiSaldoAwalHP.onCellKeydown(event, ${idx}, 'jumlah')"
                            class="kas-cell-input font-mono font-semibold tabular-nums text-right">
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div class="kas-ipos5-shell" id="sahp-ipos5-root">
                <!-- Baris Header Form -->
                <div class="kas-form-header-card" style="background:#F4F9F6; padding:7px 10px; border-bottom:1px solid #CBD5E1;">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
                            <label for="sahp-party-combo" class="font-bold text-[#14532d] whitespace-nowrap min-w-[66px]">
                                ${entityLabel} :
                            </label>
                            <div class="relative flex items-center w-full max-w-[360px]" id="sahp-combo-wrap">
                                <input type="text"
                                    id="sahp-party-combo"
                                    value="${esc(ms.partySearchText)}"
                                    placeholder="Ketik kode atau nama ${entityLabel.toLowerCase()}..."
                                    autocomplete="off"
                                    onfocus="AkuntansiSaldoAwalHP.onPartyComboFocus()"
                                    oninput="AkuntansiSaldoAwalHP.onPartyComboInput(this.value)"
                                    onkeydown="AkuntansiSaldoAwalHP.onPartyComboKeydown(event)"
                                    class="kas-hdr-input flex-1 min-w-0 !pr-6 font-semibold">
                                <button type="button"
                                    tabindex="-1"
                                    onclick="AkuntansiSaldoAwalHP.togglePartyDropdown()"
                                    title="Buka daftar ${entityLabel}"
                                    class="absolute right-[28px] top-[1px] h-[19px] w-[18px] inline-flex items-center justify-center text-slate-500 hover:text-[#1B5E20] bg-transparent border-0 cursor-pointer">
                                    ${SAHP_ICONS.caretDown}
                                </button>
                                <button type="button"
                                    id="sahp-party-search-btn"
                                    onclick="AkuntansiSaldoAwalHP.openPartyModal()"
                                    title="Cari Master Data ${entityLabel}"
                                    class="ml-1 h-[21px] w-[24px] inline-flex items-center justify-center border border-[#9ca3af] rounded-[2px] bg-white hover:bg-[#E8F5E9] hover:border-[#1B5E20] text-[#1B5E20] cursor-pointer shrink-0">
                                    ${SAHP_ICONS.search}
                                </button>
                                <div id="sahp-party-dropdown-host">${renderComboboxDropdownHtml(mode)}</div>
                            </div>
                            ${master && master.terminDays > 0 ? `
                                <span class="text-[10.5px] font-mono text-slate-600 bg-white border border-slate-300 rounded-[2px] px-1.5 h-[21px] inline-flex items-center">
                                    Termin: ${master.terminDays} hr
                                </span>
                            ` : ''}
                            <span id="sahp-dirty-badge" class="${ms.dirty ? '' : 'hidden'} text-[10.5px] font-bold text-amber-800 bg-amber-100 border border-amber-300 rounded-[2px] px-1.5 h-[21px] inline-flex items-center">
                                Belum Disimpan
                            </span>
                        </div>

                        <div class="flex items-center gap-1.5 shrink-0">
                            <span class="text-[#334155] font-semibold">Saldo Awal per Tanggal :</span>
                            <span class="font-mono font-bold text-[#14532d] bg-[#E8F5E9] border border-[#81c784] rounded-[2px] px-2 h-[21px] inline-flex items-center tabular-nums">
                                ${esc(cutOffDmyDash)}
                            </span>
                        </div>
                    </div>
                    ${!isHutang ? `
                    <div class="flex flex-wrap items-center gap-3 pl-[74px] pt-1.5 text-[11px] font-semibold text-[#1f2937]">
                        <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
                            <input type="radio"
                                name="sahp-piutang-source"
                                value="penjualan"
                                ${ms.sourceType !== 'konsinyasi_keluar' ? 'checked' : ''}
                                onchange="AkuntansiSaldoAwalHP.setSourceType(this.value)"
                                class="accent-[#1B5E20] w-3.5 h-3.5 cursor-pointer">
                            <span>Penjualan</span>
                        </label>
                        <span class="text-slate-300 select-none">|</span>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
                            <input type="radio"
                                name="sahp-piutang-source"
                                value="konsinyasi_keluar"
                                ${ms.sourceType === 'konsinyasi_keluar' ? 'checked' : ''}
                                onchange="AkuntansiSaldoAwalHP.setSourceType(this.value)"
                                class="accent-[#1B5E20] w-3.5 h-3.5 cursor-pointer">
                            <span>Tagihan Konsinyasi Keluar</span>
                        </label>
                    </div>
                    ` : ''}
                </div>

                <!-- Grid Tabel Utama (Full Bordered Box Filling Middle Area) -->
                <div class="flex-1 min-h-0 flex flex-col px-2.5 pt-2 pb-1.5 bg-white">
                    <div id="sahp-grid-wrap"
                        class="flex-1 min-h-[220px] border border-[#1B5E20] bg-white overflow-auto outline-none">
                        <table class="kas-detail-table sahp-grid-table">
                            <thead>
                                <tr>
                                    <th class="w-8 text-center"></th>
                                    <th class="w-[23%] min-w-[155px] text-left">No Transaksi</th>
                                    <th class="w-[14%] min-w-[105px] text-center">Tanggal</th>
                                    <th class="w-[14%] min-w-[105px] text-center">Tanggal JT</th>
                                    <th class="w-[28%] min-w-[185px] text-left">Kode Akun</th>
                                    <th class="w-[21%] min-w-[145px] text-right">Jumlah</th>
                                </tr>
                            </thead>
                            <tbody id="sahp-grid-tbody">
                                ${bodyRowsHtml}
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Baris Aksi Tabel + Footer Menempel (Sticky Bottom Dock) -->
                <div class="kas-footer-dock">
                    <div class="kas-detail-summary-bar">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button"
                                onclick="AkuntansiSaldoAwalHP.deleteActiveRow()"
                                class="kas-hapus-detail-btn"
                                title="Hapus satu baris transaksi yang sedang dipilih (Del / Ctrl+Del)">
                                ${SAHP_ICONS.hapusDetail}
                                <span>Hapus Detail</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiSaldoAwalHP.requestDeleteByParty()"
                                class="kas-hapus-detail-btn"
                                title="Hapus seluruh rincian saldo awal milik ${entityLabel} aktif">
                                ${SAHP_ICONS.trash}
                                <span>Hapus per ${entityLabel}</span>
                            </button>
                        </div>

                        <div class="flex items-center gap-2">
                            <span id="sahp-row-count" class="text-[10.5px] text-slate-600 font-mono">${filledCount} faktur</span>
                            <label for="sahp-total-summary" class="font-bold text-[#14532d]">${totalLabel}</label>
                            <input type="text"
                                id="sahp-total-summary"
                                value="${esc(fmtDecimalId(totalAmt))}"
                                readonly
                                class="kas-hdr-input font-mono font-bold tabular-nums text-right w-40 kas-total-box ${totalAmt > 0 ? 'is-positive' : 'is-zero'}">
                        </div>
                    </div>

                    <div class="kas-bottom-bar">
                        <div class="kas-bottom-actions">
                            <button type="button"
                                onclick="AkuntansiSaldoAwalHP.saveCurrentParty()"
                                ${state.busy ? 'disabled' : ''}
                                class="kas-action-btn kas-action-primary">
                                ${SAHP_ICONS.save}
                                <span>${state.busy ? 'Menyimpan...' : 'Simpan (F8)'}</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiSaldoAwalHP.requestCancel()"
                                ${state.busy ? 'disabled' : ''}
                                class="kas-action-btn kas-action-secondary">
                                ${SAHP_ICONS.cancel}
                                <span>Batal (F9)</span>
                            </button>
                            <button type="button"
                                onclick="AkuntansiSaldoAwalHP.openImportModal()"
                                ${state.busy ? 'disabled' : ''}
                                class="kas-action-btn kas-action-secondary">
                                ${SAHP_ICONS.excel}
                                <span>Import Excel</span>
                            </button>
                        </div>
                        <div class="kas-bottom-right">
                            <button type="button"
                                onclick="AkuntansiSaldoAwalHP.closePage()"
                                class="kas-action-btn kas-action-secondary">
                                ${SAHP_ICONS.close}
                                <span>Tutup (ESC)</span>
                            </button>
                        </div>
                    </div>

                    <div class="kas-shortcut-hint">
                        <span><b>[Enter / Tab]</b> : Kolom Berikutnya</span>
                        <span><b>[&uarr; / &darr;]</b> : Pindah Baris</span>
                        <span><b>[F3]</b> : Pilih Akun</span>
                        <span><b>[Del / Ctrl+Del]</b> : Hapus Detail</span>
                        <span><b>[F8]</b> : Simpan</span>
                        <span><b>[F9]</b> : Batal</span>
                        <span><b>[ESC]</b> : Tutup</span>
                    </div>
                </div>

                <div id="sahp-party-modal-host">${renderPartyModalHtml()}</div>
                <div id="sahp-coa-modal-host">${renderCoaModalHtml()}</div>
                <div id="sahp-import-modal-host">${renderImportModalHtml()}</div>
                <div id="sahp-confirm-modal-host">${renderConfirmModalHtml()}</div>
            </div>
        `;
    }

    function renderRoot() {
        const curTab = global.AkuntansiModule?.getActiveTab?.();
        if (curTab !== 'saldo_awal_piutang' && curTab !== 'saldo_awal_hutang') return;
        const root = document.getElementById('sahp-ipos5-root');
        if (root && root.parentElement) {
            const html = render(curTab);
            root.outerHTML = html;
        } else {
            global.AkuntansiModule?.render?.(curTab);
        }
        if (pendingFocusTarget) {
            const target = pendingFocusTarget;
            pendingFocusTarget = null;
            setTimeout(() => {
                focusCell(target.rowIdx, target.col, target.selectAll);
            }, 0);
        }
    }

    function openForParty(mode = 'piutang', partyName = '', focusDocId = '') {
        const cleanMode = mode === 'hutang' ? 'hutang' : 'piutang';
        state.activeMode = cleanMode;
        if (partyName) {
            loadPartyRows(cleanMode, partyName, '', focusDocId);
        }
        const targetTab = cleanMode === 'hutang' ? 'saldo_awal_hutang' : 'saldo_awal_piutang';
        if (global.AkuntansiModule?.getActiveTab?.() !== targetTab) {
            global.AkuntansiModule?.setTab?.(targetTab);
        } else {
            renderRoot();
        }
    }

    function closePage() {
        if (typeof global.closeActiveTab === 'function') {
            global.closeActiveTab();
        } else if (global.AkuntansiModule?.setTab) {
            global.AkuntansiModule.setTab('daftar_perkiraan');
        }
    }

    // =========================================================================
    // GLOBAL KEYBOARD & OUTSIDE-CLICK LISTENERS
    // =========================================================================
    function isViewActive() {
        const viewEl = document.getElementById('view-akuntansi');
        if (!viewEl || viewEl.classList.contains('hidden')) return false;
        const tab = global.AkuntansiModule?.getActiveTab?.();
        if (tab !== 'saldo_awal_piutang' && tab !== 'saldo_awal_hutang') return false;
        const externalModal = Boolean(document.querySelector('#doc-preview-modal:not(.hidden), #customer-modal:not(.hidden), #supplier-modal:not(.hidden)'));
        if (externalModal) return false;
        return true;
    }

    function ensureOutsideClickListener() {
        if (outsideClickBound) return;
        outsideClickBound = true;
        document.addEventListener('mousedown', (e) => {
            if (!isViewActive()) return;
            const ms = getModeState();
            if (ms.comboboxOpen && !e.target?.closest?.('#sahp-combo-wrap')) {
                ms.comboboxOpen = false;
                if (ms.selectedPartyName) {
                    ms.partySearchText = ms.selectedPartyCode ? `${ms.selectedPartyCode} - ${ms.selectedPartyName}` : ms.selectedPartyName;
                }
                renderDropdownDomOnly();
            }
        });
    }

    function ensureKeyListener() {
        if (keyListenerBound) return;
        keyListenerBound = true;
        document.addEventListener('keydown', (e) => {
            if (!isViewActive()) return;

            if (state.confirmModal.open) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeConfirmModal();
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    executeConfirmModal();
                }
                return;
            }
            if (state.importModal.open) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeImportModal();
                }
                return;
            }
            if (state.coaModal.open) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeCoaModal();
                }
                return;
            }
            if (state.partyModal.open) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closePartyModal();
                }
                return;
            }

            if (e.key === 'F8') {
                e.preventDefault();
                saveCurrentParty();
                return;
            }
            if (e.key === 'F9') {
                e.preventDefault();
                requestCancel();
                return;
            }
            if (e.ctrlKey && (e.key === 'End' || e.code === 'End')) {
                e.preventDefault();
                closePage();
                return;
            }
            if (e.key === 'Escape') {
                const ms = getModeState();
                if (ms.comboboxOpen) {
                    e.preventDefault();
                    ms.comboboxOpen = false;
                    renderDropdownDomOnly();
                    return;
                }
                e.preventDefault();
                closePage();
            }
        });
    }

    global.AkuntansiSaldoAwalHP = {
        render,
        openForParty,
        closePage,
        onPartyComboFocus,
        onPartyComboInput,
        onPartyComboKeydown,
        togglePartyDropdown,
        setSourceType,
        requestSelectParty,
        openPartyModal,
        closePartyModal,
        setPartyModalSearch,
        onPartyModalKeydown,
        openMasterCreator,
        openCoaModal,
        closeCoaModal,
        setCoaSearch,
        setCoaCategory,
        onCoaModalKeydown,
        pickCoaCode,
        onCellFocus,
        onCellInput,
        onCellBlur,
        onCellKeydown,
        selectRowFromGutter,
        onGutterKeydown,
        deleteActiveRow,
        requestDeleteByParty,
        saveCurrentParty,
        requestCancel,
        executeConfirmModal,
        closeConfirmModal,
        openImportModal,
        closeImportModal,
        downloadExcelTemplate,
        onImportFileChange,
        setImportSheet,
        executeImportExcel
    };
})(window);
