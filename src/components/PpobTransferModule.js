/**
 * PpobTransferModule - Modul PPOB Ringkas (2 Sub-Menu)
 * 1. Jasa Transfer & PPOB
 *    - Desktop (>= 640px): Tabel 5 kolom gaya Excel + Aksi, navigasi Enter, sinkron Akuntansi & Laba Rugi
 *    - Mobile (< 640px): Mobile-First header #113f22, KPI cards, Card View transaksi, Floating CTA + Bottom Sheet Modal
 * 2. Stock Opname Saldo
 *    - Desktop (>= 640px): Membungkus fitur AkuntansiOpnameDana yang sudah ada
 *    - Mobile (< 640px): Tampilan kartu responsif dengan pemisah koma ribuan otomatis & sinkron ke AccountingStore
 */
(function (global) {
    'use strict';

    const SERVICE_OPTIONS = [
        'Transfer Bank',
        'Tarik Tunai',
        'Topup E-Wallet',
        'Pulsa & Paket Data',
        'PLN (Token / Tagihan)',
        'BPJS / PDAM / Angsuran',
        'Jasa Lainnya'
    ];

    const MOBILE_SERVICE_CHIPS = [
        'Transfer Bank',
        'Tarik Tunai',
        'Topup E-Wallet'
    ];

    const DESKTOP_TRANSAKSI_OPTIONS = [
        'Transfer',
        'Tarik Tunai',
        'Topup E-Wallet'
    ];

    const QUICK_NOMINALS = [
        { label: '+50rb', amount: 50000 },
        { label: '+100rb', amount: 100000 },
        { label: '+500rb', amount: 500000 },
        { label: '+1jt', amount: 1000000 }
    ];

    const QUICK_JASA = [
        { label: 'Rp 3,000', amount: 3000 },
        { label: 'Rp 5,000', amount: 5000 },
        { label: 'Rp 7,000', amount: 7000 },
        { label: 'Rp 10,000', amount: 10000 }
    ];

    const OPNAME_CATEGORIES = [
        { id: 'SEMUA', label: 'Semua' },
        { id: 'TUNAI', label: 'Kas Tunai' },
        { id: 'BANK', label: 'Bank' },
        { id: 'SERVER', label: 'Server PPOB' }
    ];

    const OPNAME_CATEGORY_LABELS = {
        TUNAI: 'Kas Tunai',
        BANK: 'Bank / M-Banking',
        SERVER: 'Server Pulsa & PPOB'
    };

    function toLocalIsoDay(val) {
        if (!val) {
            const d = new Date();
            const pad = n => String(n).padStart(2, '0');
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        }
        if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return val.trim();
        const d = new Date(val);
        if (isNaN(d.getTime())) return toLocalIsoDay('');
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }

    const state = {
        activeTab: 'jasa', // 'jasa' | 'opname_saldo' | 'riwayat'
        filterDate: toLocalIsoDay(''),
        draftRows: [], // [{ key, bankWalletId, transaksiType, keterangan, serviceLabel, nominal, jasa, ref }]
        editCache: {}, // { [trxId]: { bankWalletId, transaksiType, keterangan, serviceLabel, nominal, jasa } }
        unlockedRows: {}, // { [rowKey]: true }
        riwayatPreset: 'all_prev', // 'all_prev' | 'yesterday' | '7days' | 'date'
        riwayatDate: '',
        riwayatSearch: '',
        pendingFocus: null, // { rowKey, col: 'bank'|'transaksi'|'keterangan'|'nominal'|'jasa', selectAll?: boolean }
        deleteConfirmId: '',
        initialized: false,
        modal: {
            open: false,
            mode: 'add', // 'add' | 'edit'
            editingId: '',
            bankWalletId: '',
            category: 'Transfer Bank',
            targetNote: '',
            nominal: 0,
            jasa: 0,
            saving: false
        },
        mobileOpname: {
            subTab: 'lembar', // 'lembar' | 'riwayat'
            dateTime: '',
            refNo: '',
            refManuallyEdited: false,
            editingRecordId: '',
            categoryFilter: 'SEMUA',
            search: '',
            historySearch: '',
            drafts: {}, // { [accountCode]: { actualRaw, note } }
            confirmOpen: false,
            confirmPayload: null,
            detailRecordId: '',
            deleteRecordId: '',
            deleteChronologyImpact: null,
            deleteWarningAck: false,
            editWarningRecordId: '',
            editWarningImpact: null,
            lockedSystemBalances: null,
            busy: false
        }
    };

    let draftSeq = 1;
    let isCommitting = false;

    function escHtml(v) {
        if (typeof global.esc === 'function') return global.esc(v);
        return String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function cssEscape(v) {
        const s = String(v ?? '');
        if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
            return CSS.escape(s);
        }
        return s.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
    }

    function fmtRp(n) {
        const num = Math.round(Number(n) || 0);
        const absStr = Math.abs(num).toLocaleString('id-ID');
        return num < 0 ? `-${absStr}` : absStr;
    }

    function fmtComma(n) {
        const num = Math.round(Number(n) || 0);
        const absStr = String(Math.abs(num)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return num < 0 ? `-${absStr}` : absStr;
    }

    function parseNum(val) {
        if (typeof val === 'number') return isFinite(val) ? Math.max(0, Math.round(val)) : 0;
        const digits = String(val ?? '').replace(/[^0-9]/g, '');
        if (!digits) return 0;
        const n = Number(digits);
        return isFinite(n) ? Math.max(0, Math.round(n)) : 0;
    }

    function parseSignedInt(raw) {
        const s = String(raw ?? '').trim();
        if (!s || s === '-') return null;
        const isNeg = s.startsWith('-');
        const digits = s.replace(/[^0-9]/g, '');
        if (!digits) return null;
        const n = parseInt(digits, 10);
        if (!Number.isFinite(n)) return null;
        return isNeg ? -n : n;
    }

    function fmtLiveDigits(val) {
        const digits = String(val ?? '').replace(/[^0-9]/g, '');
        if (!digits) return '';
        const cleaned = digits.replace(/^0+(?=\d)/, '');
        return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }

    function fmtLiveComma(val, allowNegative = false) {
        const s = String(val ?? '');
        const isNeg = allowNegative && s.trim().startsWith('-');
        const digits = s.replace(/[^0-9]/g, '');
        if (!digits) return isNeg ? '-' : '';
        const cleaned = digits.replace(/^0+(?=\d)/, '');
        const grouped = cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return (isNeg ? '-' : '') + grouped;
    }

    function normalizeTabId(mode) {
        const s = String(mode || '').trim();
        if (s === 'opname_saldo' || s === 'opname_dana') return 'opname_saldo';
        if (s === 'riwayat') return 'riwayat';
        return 'jasa';
    }

    function isPhysicalAssetWallet(w) {
        if (!w || !w.id) return true;
        const t = String(w.type || '').trim().toUpperCase();
        const id = String(w.id || '').trim().toUpperCase();
        const name = String(w.name || '').trim().toUpperCase();
        return t === 'ASET FISIK' || t === 'ASET_FISIK' || t === 'ASSET_FISIK'
            || id === 'ASET_BARANG_FISIK' || id === 'ASET_VOUCHER'
            || name.includes('NILAI STOK BARANG FISIK');
    }

    function getAllCashBankWallets() {
        if (global.AccountingStore && typeof global.AccountingStore.getCashBankWalletList === 'function') {
            return global.AccountingStore.getCashBankWalletList().filter(w => !isPhysicalAssetWallet(w));
        }
        if (typeof global.getSumberDanaWallets === 'function') {
            return global.getSumberDanaWallets().filter(w => !isPhysicalAssetWallet(w));
        }
        const app = global.appState || {};
        return (Array.isArray(app.walletList) ? app.walletList : []).filter(w => !isPhysicalAssetWallet(w));
    }

    function getBankEwalletOptions() {
        const all = getAllCashBankWallets();
        const bankAndServer = all.filter(w => w.type === 'BANK' || w.type === 'SERVER');
        return bankAndServer.length ? bankAndServer : all;
    }

    function getDefaultBrilinkWallet() {
        const all = getAllCashBankWallets();
        const byCode = all.find(w => String(w.code || '').trim() === '1-1200');
        if (byCode) return byCode;
        const byId = all.find(w => String(w.id || '').trim().toUpperCase() === 'SALDO_BRILINK');
        if (byId) return byId;
        const byName = all.find(w => /rekening\s*agen\s*brilink|brilink/i.test(String(w.name || '')));
        if (byName) return byName;
        const opts = getBankEwalletOptions();
        return opts[0] || { id: 'SALDO_BRILINK', code: '1-1200', name: 'Rekening Agen BRILink' };
    }

    function getDefaultBankWalletId() {
        const brilink = getDefaultBrilinkWallet();
        if (brilink && brilink.id) return brilink.id;
        const opts = getBankEwalletOptions();
        return opts[0]?.id || 'SALDO_BRILINK';
    }

    function normalizeDesktopTransaksi(raw) {
        const s = String(raw || '').trim();
        if (DESKTOP_TRANSAKSI_OPTIONS.includes(s)) return s;
        const lower = s.toLowerCase();
        if (lower.includes('tarik')) return 'Tarik Tunai';
        if (lower.includes('wallet') || lower.includes('dana') || lower.includes('ovo') || lower.includes('gopay') || lower.includes('shopee') || lower.includes('linkaja')) {
            return 'Topup E-Wallet';
        }
        return 'Transfer';
    }

    function parseDesktopTransaksiAndKet(p, serviceLabel, trxDesc) {
        const ppob = p || {};
        if (ppob.transaksiType && DESKTOP_TRANSAKSI_OPTIONS.includes(ppob.transaksiType)) {
            return {
                transaksiType: ppob.transaksiType,
                keterangan: String(ppob.keterangan ?? ppob.ref ?? '')
            };
        }
        const raw = String(serviceLabel || ppob.serviceLabel || ppob.provider || trxDesc || '').trim();
        const prefixes = [
            { prefix: 'Transfer Bank - ', type: 'Transfer' },
            { prefix: 'Transfer - ', type: 'Transfer' },
            { prefix: 'Tarik Tunai - ', type: 'Tarik Tunai' },
            { prefix: 'Topup E-Wallet - ', type: 'Topup E-Wallet' }
        ];
        for (const item of prefixes) {
            if (raw.startsWith(item.prefix)) {
                return {
                    transaksiType: item.type,
                    keterangan: raw.slice(item.prefix.length).trim()
                };
            }
        }
        if (raw === 'Transfer Bank' || raw === 'Transfer') {
            return { transaksiType: 'Transfer', keterangan: String(ppob.keterangan ?? ppob.ref ?? '') };
        }
        if (raw === 'Tarik Tunai') {
            return { transaksiType: 'Tarik Tunai', keterangan: String(ppob.keterangan ?? ppob.ref ?? '') };
        }
        if (raw === 'Topup E-Wallet') {
            return { transaksiType: 'Topup E-Wallet', keterangan: String(ppob.keterangan ?? ppob.ref ?? '') };
        }
        const fallbackType = normalizeDesktopTransaksi(raw);
        const refStr = String(ppob.ref || '').trim();
        const ket = [raw, refStr].filter((v, i, arr) => v && arr.indexOf(v) === i).join(' - ');
        return { transaksiType: fallbackType, keterangan: ket };
    }

    function buildServiceLabel(transaksiType, keterangan) {
        const type = DESKTOP_TRANSAKSI_OPTIONS.includes(transaksiType) ? transaksiType : DESKTOP_TRANSAKSI_OPTIONS[0];
        const ket = String(keterangan || '').trim();
        return ket ? `${type} - ${ket}` : type;
    }

    function getWalletLabel(walletId) {
        if (!walletId) return '-';
        const all = getAllCashBankWallets();
        const w = all.find(x => x.id === walletId || x.code === walletId);
        return w ? w.name : walletId;
    }

    function getWalletDisplayWithCode(walletId, fallbackName = '') {
        if (!walletId) return fallbackName || '1-1200 - Rekening Agen BRILink';
        const all = getAllCashBankWallets();
        const w = all.find(x => x.id === walletId || x.code === walletId);
        if (w) {
            return w.code ? `${w.code} - ${w.name}` : w.name;
        }
        if (String(walletId).toUpperCase() === 'SALDO_BRILINK') {
            return `1-1200 - ${fallbackName || 'Rekening Agen BRILink'}`;
        }
        return fallbackName || walletId;
    }

    function isMobileModeActive() {
        if (typeof global.isMobilePpobMode === 'function') {
            return Boolean(global.isMobilePpobMode());
        }
        try {
            const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
            if (q && q.get('mode') === 'mobile-ppob') return true;
        } catch (_) {}
        if (typeof document !== 'undefined' && document.body && document.body.classList.contains('mobile-ppob-only')) return true;
        const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
        if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua)) return true;
        return typeof window !== 'undefined' && window.innerWidth <= 768;
    }

    function notifyMobileBackGuard() {
        if (typeof global.pushMobileBackGuard === 'function') {
            global.pushMobileBackGuard();
        }
    }

    function hasOpenModal() {
        return Boolean(
            state.modal.open ||
            state.deleteConfirmId ||
            state.mobileOpname.deleteRecordId ||
            state.mobileOpname.editWarningRecordId ||
            state.mobileOpname.confirmOpen ||
            state.mobileOpname.detailRecordId
        );
    }

    function closeTopModal() {
        if (state.deleteConfirmId) {
            cancelDeleteRow();
            return true;
        }
        if (state.mobileOpname.deleteRecordId) {
            closeMobileOpnameDelete();
            return true;
        }
        if (state.mobileOpname.editWarningRecordId) {
            closeMobileOpnameEditWarning();
            return true;
        }
        if (state.mobileOpname.detailRecordId) {
            closeMobileOpnameDetail();
            return true;
        }
        if (state.mobileOpname.confirmOpen) {
            closeMobileOpnameConfirm();
            return true;
        }
        if (state.modal.open) {
            closeModal();
            return true;
        }
        return false;
    }

    function getStoreBadgeName() {
        const cfgStore = String(global.appState?.settings?.storeName || '').trim();
        if (cfgStore && cfgStore.toUpperCase() !== 'NAMA TOKO ANDA') {
            return cfgStore;
        }
        const domBadge = typeof document !== 'undefined'
            ? String(document.getElementById('topbar-db-badge-text')?.textContent || '').trim()
            : '';
        return domBadge || String(global.activeDatabaseName || '').trim() || 'ERAPOS';
    }

    function getDefaultKasContext() {
        const S = global.AccountingStore;
        const app = global.appState || {};
        if (S && typeof S.ensureAccountingState === 'function') S.ensureAccountingState();
        const cfg = S ? S.getAccountingSettings() : (app.accountingSettings || {});
        const kasCode = cfg.kasUtama || (S ? S.getFirstCashAccountCode(cfg) : '1-1100');
        const kasAcc = S ? S.getAccountByCode(kasCode) : null;
        let kasWalletId = '';
        if (kasAcc && S && typeof S.getWalletIdForCoa === 'function') {
            kasWalletId = S.getWalletIdForCoa(kasAcc);
        } else if (kasAcc?.linkedWalletId) {
            kasWalletId = kasAcc.linkedWalletId;
        } else {
            const tunai = getAllCashBankWallets().find(w => w.type === 'TUNAI');
            kasWalletId = tunai?.id || 'KAS_TOKO';
        }
        const revCode = cfg.pendapatanPpob || '4-2000';
        const revName = S ? S.getAccountName(revCode) : 'Pendapatan / Laba Jasa PPOB';
        const kasName = kasAcc ? kasAcc.name : 'Kas Tunai Laci Toko';
        return { kasCode, kasName, kasWalletId, revCode, revName };
    }

    function createBlankDraft(seed) {
        const transaksiType = (seed && DESKTOP_TRANSAKSI_OPTIONS.includes(seed.transaksiType))
            ? seed.transaksiType
            : DESKTOP_TRANSAKSI_OPTIONS[0];
        const keterangan = String(seed?.keterangan || '');
        return {
            key: `draft-${draftSeq++}`,
            bankWalletId: (seed && seed.bankWalletId) || getDefaultBankWalletId(),
            transaksiType,
            keterangan,
            serviceLabel: (seed && seed.serviceLabel) || buildServiceLabel(transaksiType, keterangan),
            nominal: Number(seed?.nominal) || 0,
            jasa: Number(seed?.jasa) || 0,
            ref: String(seed?.ref || '')
        };
    }

    function ensureAtLeastOneDraft() {
        if (!Array.isArray(state.draftRows)) state.draftRows = [];
        if (state.draftRows.length === 0) {
            state.draftRows.push(createBlankDraft());
        }
    }

    function buildIsoForFilterDate(dateStr) {
        const day = toLocalIsoDay(dateStr);
        const now = new Date();
        const pad = n => String(n).padStart(2, '0');
        if (day === toLocalIsoDay(now)) return now.toISOString();
        const d = new Date(`${day}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`);
        return isNaN(d.getTime()) ? now.toISOString() : d.toISOString();
    }

    function formatDisplayDateId(isoDay) {
        const d = new Date(`${toLocalIsoDay(isoDay)}T12:00:00`);
        if (isNaN(d.getTime())) return isoDay;
        return d.toLocaleDateString('id-ID', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
    }

    function formatShortDateId(isoOrDay) {
        const d = new Date(`${toLocalIsoDay(isoOrDay)}T12:00:00`);
        if (isNaN(d.getTime())) return String(isoOrDay || '-');
        return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    function formatTimeHHMM(isoDate) {
        if (!isoDate) return '--:--';
        const d = new Date(isoDate);
        if (isNaN(d.getTime())) return '--:--';
        const pad = n => String(n).padStart(2, '0');
        return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function formatDateTimeDisplay(isoOrLocal) {
        if (!isoOrLocal) return '-';
        const d = new Date(isoOrLocal);
        if (Number.isNaN(d.getTime())) return String(isoOrLocal);
        const pad = n => String(n).padStart(2, '0');
        return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function getSavedRowsForDate(day) {
        const app = global.appState || {};
        const list = Array.isArray(app.transactions) ? app.transactions : [];
        const matched = list.filter(t => {
            if (!t || !t.id) return false;
            if (t.module !== 'PPOB' && t.module !== 'BRILINK') return false;
            if (toLocalIsoDay(t.date) !== day) return false;
            return true;
        });
        // Urutkan kronologis naik per tanggal agar nomor urut 1, 2, 3... stabil dari atas ke bawah
        return matched.slice().sort((a, b) => {
            const ta = Date.parse(a.date) || 0;
            const tb = Date.parse(b.date) || 0;
            if (ta !== tb) return ta - tb;
            return String(a.id).localeCompare(String(b.id));
        });
    }

    function shiftIsoDay(isoDay, deltaDays) {
        const d = new Date(`${toLocalIsoDay(isoDay)}T12:00:00`);
        if (isNaN(d.getTime())) return toLocalIsoDay('');
        d.setDate(d.getDate() + deltaDays);
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }

    function getFilteredRiwayatTransactions() {
        const app = global.appState || {};
        const list = Array.isArray(app.transactions) ? app.transactions : [];
        const todayIso = toLocalIsoDay('');
        const yesterdayIso = shiftIsoDay(todayIso, -1);
        const sevenDaysAgoIso = shiftIsoDay(todayIso, -7);
        const q = String(state.riwayatSearch || '').trim().toLowerCase();

        const matched = list.filter(t => {
            if (!t || !t.id) return false;
            if (t.module !== 'PPOB' && t.module !== 'BRILINK') return false;
            const day = toLocalIsoDay(t.date);
            if (state.riwayatPreset === 'date' && state.riwayatDate) {
                if (day !== state.riwayatDate) return false;
            } else if (state.riwayatPreset === 'yesterday') {
                if (day !== yesterdayIso) return false;
            } else if (state.riwayatPreset === '7days') {
                if (day < sevenDaysAgoIso || day >= todayIso) return false;
            } else {
                // 'all_prev' -> seluruh hari sebelumnya (< hari ini)
                if (day >= todayIso) return false;
            }

            if (q) {
                const p = t.ppob || {};
                const parsed = parseDesktopTransaksiAndKet(p, p.serviceLabel, t.description);
                const bankLabel = getWalletDisplayWithCode(p.bankWalletId || t.sourceWallet, p.bankName);
                const hay = `${t.id} ${bankLabel} ${parsed.transaksiType} ${parsed.keterangan} ${t.description || ''} ${p.ref || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        // Terbaru di atas agar mudah mencari riwayat hari-hari sebelumnya
        return matched.slice().sort((a, b) => {
            const ta = Date.parse(a.date) || 0;
            const tb = Date.parse(b.date) || 0;
            if (tb !== ta) return tb - ta;
            return String(b.id).localeCompare(String(a.id));
        });
    }

    function buildRowModel(trx) {
        const isGrid = Boolean(trx.ppob && trx.ppob.isGridPpob);
        const cached = state.editCache[trx.id];
        if (isGrid) {
            const p = trx.ppob || {};
            const parsed = parseDesktopTransaksiAndKet(p, p.serviceLabel || p.provider, trx.description);
            const base = {
                rowKey: trx.id,
                isSaved: true,
                isLegacy: false,
                trx,
                bankWalletId: p.bankWalletId || trx.sourceWallet || getDefaultBankWalletId(),
                transaksiType: parsed.transaksiType,
                keterangan: parsed.keterangan,
                serviceLabel: p.serviceLabel || p.provider || buildServiceLabel(parsed.transaksiType, parsed.keterangan),
                nominal: Math.max(0, Math.round(Number(p.nominal) || 0)),
                jasa: Math.max(0, Math.round(Number(p.jasa ?? trx.total) || 0)),
                ref: p.ref || ''
            };
            if (!cached) return base;
            const merged = { ...base, ...cached };
            merged.serviceLabel = buildServiceLabel(merged.transaksiType, merged.keterangan);
            return merged;
        }
        const legNom = Math.max(0, Math.round(Number(trx.ppob?.nominal ?? trx.modal) || 0));
        const legJasa = Math.max(0, Math.round(Number(trx.profit ?? ((Number(trx.total) || 0) - (Number(trx.modal) || 0))) || 0));
        const legRaw = trx.ppob?.tabLabel || trx.ppob?.provider || trx.description || trx.module;
        const parsedLeg = parseDesktopTransaksiAndKet(trx.ppob, legRaw, trx.description);
        return {
            rowKey: trx.id,
            isSaved: true,
            isLegacy: true,
            trx,
            bankWalletId: trx.sourceWallet || trx.paymentMethod || '',
            transaksiType: parsedLeg.transaksiType,
            keterangan: parsedLeg.keterangan,
            serviceLabel: legRaw,
            nominal: legNom,
            jasa: legJasa,
            ref: trx.ppob?.ref || ''
        };
    }

    function getAllDisplayRows() {
        ensureAtLeastOneDraft();
        const savedTrxs = getSavedRowsForDate(state.filterDate);
        const savedModels = savedTrxs.map(buildRowModel);
        const draftModels = state.draftRows.map(d => {
            const transaksiType = DESKTOP_TRANSAKSI_OPTIONS.includes(d.transaksiType)
                ? d.transaksiType
                : normalizeDesktopTransaksi(d.serviceLabel);
            const keterangan = d.keterangan !== undefined
                ? String(d.keterangan)
                : parseDesktopTransaksiAndKet({ ref: d.ref }, d.serviceLabel, '').keterangan;
            return {
                rowKey: d.key,
                isSaved: false,
                isLegacy: false,
                draft: d,
                bankWalletId: d.bankWalletId || getDefaultBankWalletId(),
                transaksiType,
                keterangan,
                serviceLabel: buildServiceLabel(transaksiType, keterangan),
                nominal: Math.max(0, Math.round(Number(d.nominal) || 0)),
                jasa: Math.max(0, Math.round(Number(d.jasa) || 0)),
                ref: d.ref || ''
            };
        });
        return [...savedModels, ...draftModels];
    }

    function getSavedDisplayRows() {
        return getSavedRowsForDate(state.filterDate).map(buildRowModel);
    }

    function computeTotals(rows) {
        return rows.reduce((acc, r) => {
            acc.nominal += Math.max(0, Math.round(Number(r.nominal) || 0));
            acc.jasa += Math.max(0, Math.round(Number(r.jasa) || 0));
            return acc;
        }, { nominal: 0, jasa: 0 });
    }

    function updateFooterTotalsDom() {
        if (state.activeTab === 'riwayat') {
            const rows = getFilteredRiwayatTransactions().map(buildRowModel);
            const totals = computeTotals(rows);
            const nomEl = document.getElementById('ppob-riwayat-foot-nominal');
            const jasaEl = document.getElementById('ppob-riwayat-foot-jasa');
            if (nomEl) nomEl.textContent = `Rp ${fmtRp(totals.nominal)}`;
            if (jasaEl) jasaEl.textContent = `Rp ${fmtRp(totals.jasa)}`;
            return;
        }
        const rows = getAllDisplayRows();
        const totals = computeTotals(rows);
        const nomEl = document.getElementById('ppob-foot-nominal');
        const jasaEl = document.getElementById('ppob-foot-jasa');
        if (nomEl) nomEl.textContent = `Rp ${fmtRp(totals.nominal)}`;
        if (jasaEl) jasaEl.textContent = `Rp ${fmtRp(totals.jasa)}`;
    }

    function setTab(mode, opts = {}) {
        const norm = normalizeTabId(mode);
        const prev = state.activeTab;
        state.activeTab = norm;
        state.initialized = true;
        if (!opts.skipGlobalSync && typeof global.openGlobalViewTab === 'function' && global.activeSubState?.ppob !== norm) {
            global.openGlobalViewTab('ppob', norm);
            return;
        }
        if (typeof global.activeSubState === 'object' && global.activeSubState) {
            global.activeSubState.ppob = norm;
        }
        if (prev !== norm && typeof global.renderDesktopRibbon === 'function') {
            global.renderDesktopRibbon();
        }
        render();
    }

    function setFilterDate(dateVal) {
        state.filterDate = toLocalIsoDay(dateVal);
        state.editCache = {};
        state.unlockedRows = {};
        state.draftRows = [createBlankDraft()];
        render();
    }

    function shiftFilterDate(dayDelta) {
        const base = new Date(`${toLocalIsoDay(state.filterDate)}T12:00:00`);
        if (isNaN(base.getTime())) return;
        base.setDate(base.getDate() + (Number(dayDelta) || 0));
        setFilterDate(toLocalIsoDay(base));
    }

    function getRowModelByKey(rowKey) {
        const inActive = getAllDisplayRows().find(r => r.rowKey === rowKey);
        if (inActive) return inActive;
        const trx = (global.appState?.transactions || []).find(t => t && t.id === rowKey);
        return trx ? buildRowModel(trx) : null;
    }

    function updateRowFieldLocal(rowKey, field, rawVal) {
        const draft = state.draftRows.find(d => d.key === rowKey);
        if (draft) {
            if (field === 'bank') draft.bankWalletId = String(rawVal || '');
            else if (field === 'transaksi' || field === 'ket') {
                draft.transaksiType = normalizeDesktopTransaksi(rawVal);
                draft.serviceLabel = buildServiceLabel(draft.transaksiType, draft.keterangan);
            } else if (field === 'keterangan') {
                draft.keterangan = String(rawVal ?? '');
                draft.serviceLabel = buildServiceLabel(draft.transaksiType, draft.keterangan);
            } else if (field === 'nominal') draft.nominal = parseNum(rawVal);
            else if (field === 'jasa') draft.jasa = parseNum(rawVal);
            updateFooterTotalsDom();
            return;
        }
        const saved = (global.appState?.transactions || []).find(t => t && t.id === rowKey);
        if (!saved || !saved.ppob?.isGridPpob) return;
        const p = saved.ppob || {};
        const parsed = parseDesktopTransaksiAndKet(p, p.serviceLabel || p.provider, saved.description);
        if (!state.editCache[rowKey]) {
            state.editCache[rowKey] = {
                bankWalletId: p.bankWalletId || saved.sourceWallet || getDefaultBankWalletId(),
                transaksiType: parsed.transaksiType,
                keterangan: parsed.keterangan,
                serviceLabel: buildServiceLabel(parsed.transaksiType, parsed.keterangan),
                nominal: Math.round(Number(p.nominal) || 0),
                jasa: Math.round(Number(p.jasa ?? saved.total) || 0)
            };
        }
        const c = state.editCache[rowKey];
        if (field === 'bank') c.bankWalletId = String(rawVal || '');
        else if (field === 'transaksi' || field === 'ket') {
            c.transaksiType = normalizeDesktopTransaksi(rawVal);
            c.serviceLabel = buildServiceLabel(c.transaksiType, c.keterangan);
        } else if (field === 'keterangan') {
            c.keterangan = String(rawVal ?? '');
            c.serviceLabel = buildServiceLabel(c.transaksiType, c.keterangan);
        } else if (field === 'nominal') c.nominal = parseNum(rawVal);
        else if (field === 'jasa') c.jasa = parseNum(rawVal);
        updateFooterTotalsDom();
    }

    function onMoneyInput(el, rowKey, field) {
        const formatted = fmtLiveDigits(el.value);
        if (el.value !== formatted) {
            el.value = formatted;
        }
        updateRowFieldLocal(rowKey, field, formatted);
    }

    function onTextInput(el, rowKey, field) {
        updateRowFieldLocal(rowKey, field, el.value);
    }

    function onSelectChange(rowKey, field, value) {
        updateRowFieldLocal(rowKey, field, value);
    }

    function assertPeriodOpenForDate(isoDate) {
        if (global.FifoEngine && typeof global.FifoEngine.assertPeriodOpen === 'function') {
            global.FifoEngine.assertPeriodOpen(isoDate, 'Transaksi Jasa PPOB');
        }
    }

    async function commitRow(rowKey, opts = {}) {
        if (isCommitting) return null;
        const model = getRowModelByKey(rowKey);
        if (!model || model.isLegacy) return null;

        const bankWalletId = model.bankWalletId || getDefaultBankWalletId();
        const bankName = getWalletLabel(bankWalletId);
        const transaksiType = DESKTOP_TRANSAKSI_OPTIONS.includes(model.transaksiType)
            ? model.transaksiType
            : normalizeDesktopTransaksi(model.serviceLabel);
        const keterangan = String(model.keterangan || '').trim();
        const serviceLabel = buildServiceLabel(transaksiType, keterangan);
        const nominal = Math.max(0, Math.round(Number(model.nominal) || 0));
        const jasa = Math.max(0, Math.round(Number(model.jasa) || 0));
        const app = global.appState;
        if (!app) return null;

        // Untuk baris draft baru
        if (!model.isSaved) {
            if (nominal === 0 && jasa === 0) {
                if (opts.appendRowAfter) {
                    const nextDraft = createBlankDraft();
                    state.draftRows.push(nextDraft);
                    state.pendingFocus = { rowKey: nextDraft.key, col: 'transaksi' };
                    render();
                }
                return null;
            }
            if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.transact', 'Mencatat Transaksi Jasa Transfer & PPOB')) {
                return null;
            }
            if (!bankWalletId) {
                if (typeof global.showToast === 'function') global.showToast('Tambahkan akun Bank / E-Wallet terlebih dahulu di Daftar Perkiraan.', 'error');
                return null;
            }
            const dateIso = buildIsoForFilterDate(state.filterDate);
            try {
                assertPeriodOpenForDate(dateIso);
            } catch (err) {
                if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
                return null;
            }

            isCommitting = true;
            try {
                const { kasWalletId } = getDefaultKasContext();
                if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};
                if (app.wallets[kasWalletId] === undefined) app.wallets[kasWalletId] = 0;

                const trxId = typeof global.generateInvoiceId === 'function' ? global.generateInvoiceId('PPB') : `PPB-${Date.now()}`;
                const activeUser = global.currentUser?.username || global.currentUser?.name || 'ADMIN';
                const trx = {
                    id: trxId,
                    date: dateIso,
                    module: 'PPOB',
                    description: `${serviceLabel} - ${bankName}`,
                    customer: bankName,
                    modal: 0, // Nominal TIDAK memotong persediaan (1-1500), FIFO, maupun saldo fisik Bank/E-Wallet
                    total: jasa, // Nilai akuntansi & Laba Rugi berdasarkan Jasa (Rp)
                    profit: jasa,
                    paymentMethod: kasWalletId, // Debit Kas Tunai Laci Toko (1-1100)
                    sourceWallet: bankWalletId, // Catatan Bank/E-Wallet sumber layanan saja
                    cashier: activeUser,
                    ppob: {
                        isNewPpob: true,
                        isGridPpob: true,
                        mode: 'jasa',
                        tabLabel: 'JASA TRANSFER & PPOB',
                        bankWalletId,
                        bankName,
                        transaksiType,
                        keterangan,
                        serviceLabel,
                        provider: serviceLabel,
                        target: keterangan || bankName,
                        ref: model.ref || '',
                        nominal,
                        jasa,
                        totalAkhir: nominal + jasa
                    },
                    items: [{ name: `${serviceLabel} (${bankName})`, qty: 1, price: jasa }]
                };

                app.wallets[kasWalletId] = (Number(app.wallets[kasWalletId]) || 0) + jasa;
                if (!Array.isArray(app.transactions)) app.transactions = [];
                app.transactions.unshift(trx);

                // Hapus draft yang baru tersimpan; sisakan/tambahkan baris kosong baru jika diminta
                const dIdx = state.draftRows.findIndex(d => d.key === rowKey);
                if (dIdx >= 0) state.draftRows.splice(dIdx, 1);
                delete state.unlockedRows[rowKey];

                if (opts.appendRowAfter) {
                    const newDraft = createBlankDraft();
                    state.draftRows.push(newDraft);
                    state.pendingFocus = { rowKey: newDraft.key, col: 'transaksi' };
                } else if (state.draftRows.length === 0) {
                    const newDraft = createBlankDraft();
                    state.draftRows.push(newDraft);
                }

                if (typeof global.saveAppState === 'function') {
                    await global.saveAppState();
                } else {
                    render();
                }
                return trx;
            } finally {
                isCommitting = false;
            }
        }

        // Untuk baris yang sudah tersimpan (edit inline)
        const trx = model.trx;
        const p = trx.ppob || {};
        const oldBankId = p.bankWalletId || trx.sourceWallet || '';
        const oldParsed = parseDesktopTransaksiAndKet(p, p.serviceLabel || p.provider, trx.description);
        const oldNominal = Math.round(Number(p.nominal) || 0);
        const oldJasa = Math.round(Number(p.jasa ?? trx.total) || 0);
        const changed = (bankWalletId !== oldBankId)
            || (transaksiType !== oldParsed.transaksiType)
            || (keterangan !== oldParsed.keterangan)
            || (nominal !== oldNominal)
            || (jasa !== oldJasa);

        if (!changed) {
            delete state.editCache[rowKey];
            delete state.unlockedRows[rowKey];
            if (opts.appendRowAfter) {
                const newDraft = createBlankDraft();
                state.draftRows.push(newDraft);
                state.pendingFocus = { rowKey: newDraft.key, col: 'transaksi' };
            } else if (opts.nextRowKey) {
                state.pendingFocus = { rowKey: opts.nextRowKey, col: 'transaksi' };
            }
            render();
            return trx;
        }

        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Mengubah transaksi Jasa Transfer & PPOB')) {
            delete state.editCache[rowKey];
            delete state.unlockedRows[rowKey];
            render();
            return null;
        }

        try {
            assertPeriodOpenForDate(trx.date);
        } catch (err) {
            if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
            delete state.editCache[rowKey];
            delete state.unlockedRows[rowKey];
            render();
            return null;
        }

        isCommitting = true;
        try {
            const { kasWalletId } = getDefaultKasContext();
            const oldKasId = trx.paymentMethod || kasWalletId;
            if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};
            if (app.wallets[oldKasId] === undefined) app.wallets[oldKasId] = 0;
            if (app.wallets[kasWalletId] === undefined) app.wallets[kasWalletId] = 0;

            // Rollback jasa lama -> terapkan jasa baru ke Kas Tunai Laci Toko
            app.wallets[oldKasId] = (Number(app.wallets[oldKasId]) || 0) - oldJasa;
            app.wallets[kasWalletId] = (Number(app.wallets[kasWalletId]) || 0) + jasa;

            trx.description = `${serviceLabel} - ${bankName}`;
            trx.customer = bankName;
            trx.modal = 0;
            trx.total = jasa;
            trx.profit = jasa;
            trx.paymentMethod = kasWalletId;
            trx.sourceWallet = bankWalletId;
            trx.ppob = {
                ...(trx.ppob || {}),
                isNewPpob: true,
                isGridPpob: true,
                mode: 'jasa',
                tabLabel: 'JASA TRANSFER & PPOB',
                bankWalletId,
                bankName,
                transaksiType,
                keterangan,
                serviceLabel,
                provider: serviceLabel,
                target: keterangan || bankName,
                nominal,
                jasa,
                totalAkhir: nominal + jasa
            };
            trx.items = [{ name: `${serviceLabel} (${bankName})`, qty: 1, price: jasa }];

            delete state.editCache[rowKey];
            delete state.unlockedRows[rowKey];
            if (opts.appendRowAfter) {
                const newDraft = createBlankDraft();
                state.draftRows.push(newDraft);
                state.pendingFocus = { rowKey: newDraft.key, col: 'transaksi' };
            } else if (opts.nextRowKey) {
                state.pendingFocus = { rowKey: opts.nextRowKey, col: 'transaksi' };
            }

            if (typeof global.saveAppState === 'function') {
                await global.saveAppState();
            } else {
                render();
            }
            if (typeof global.showToast === 'function') {
                global.showToast(`Baris ${trx.id} diperbarui & jurnal akuntansi disinkronkan.`, 'success');
            }
            return trx;
        } finally {
            isCommitting = false;
        }
    }

    async function saveAllPendingDesktop() {
        if (isCommitting) return;
        const app = global.appState;
        if (!app) return;

        const draftsToSave = [];
        let emptyKetDraftCount = 0;
        for (const d of (state.draftRows || [])) {
            const nom = Math.max(0, Math.round(Number(d.nominal) || 0));
            const jasa = Math.max(0, Math.round(Number(d.jasa) || 0));
            if (nom > 0 || jasa > 0) {
                draftsToSave.push(d);
            } else if (String(d.keterangan || '').trim()) {
                emptyKetDraftCount++;
            }
        }

        const unlockedSavedKeys = Object.keys(state.unlockedRows || {}).filter(k => {
            if (!state.unlockedRows[k]) return false;
            return !(state.draftRows || []).some(d => d.key === k);
        });

        if (draftsToSave.length === 0 && unlockedSavedKeys.length === 0) {
            if (emptyKetDraftCount > 0) {
                if (typeof global.showToast === 'function') {
                    global.showToast('Isi Nominal atau Jasa pada baris transaksi terlebih dahulu.', 'warning');
                }
            } else {
                // Re-lock any unlocked draft bank selects if no nominal/jasa pending
                state.unlockedRows = {};
                render();
                if (typeof global.showToast === 'function') {
                    global.showToast('Isi Nominal atau Jasa pada baris baru sebelum menyimpan.', 'info');
                }
            }
            return;
        }

        if (draftsToSave.length > 0 && typeof global.requirePermission === 'function' && !global.requirePermission('ppob.transact', 'Mencatat Transaksi Jasa Transfer & PPOB')) {
            return;
        }

        const editedSavedUpdates = [];
        for (const rowKey of unlockedSavedKeys) {
            const trx = (app.transactions || []).find(t => t && t.id === rowKey);
            if (!trx || !trx.ppob?.isGridPpob) continue;
            const model = getRowModelByKey(rowKey);
            if (!model) continue;

            const bankWalletId = model.bankWalletId || getDefaultBankWalletId();
            const bankName = getWalletLabel(bankWalletId);
            const transaksiType = DESKTOP_TRANSAKSI_OPTIONS.includes(model.transaksiType)
                ? model.transaksiType
                : normalizeDesktopTransaksi(model.serviceLabel);
            const keterangan = String(model.keterangan || '').trim();
            const serviceLabel = buildServiceLabel(transaksiType, keterangan);
            const nominal = Math.max(0, Math.round(Number(model.nominal) || 0));
            const jasa = Math.max(0, Math.round(Number(model.jasa) || 0));

            const p = trx.ppob || {};
            const oldBankId = p.bankWalletId || trx.sourceWallet || '';
            const oldParsed = parseDesktopTransaksiAndKet(p, p.serviceLabel || p.provider, trx.description);
            const oldNominal = Math.round(Number(p.nominal) || 0);
            const oldJasa = Math.round(Number(p.jasa ?? trx.total) || 0);
            const changed = (bankWalletId !== oldBankId)
                || (transaksiType !== oldParsed.transaksiType)
                || (keterangan !== oldParsed.keterangan)
                || (nominal !== oldNominal)
                || (jasa !== oldJasa);
            if (changed) {
                editedSavedUpdates.push({
                    trx, rowKey, bankWalletId, bankName, transaksiType, keterangan, serviceLabel, nominal, jasa, oldJasa
                });
            }
        }

        if (editedSavedUpdates.length > 0 && typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Mengubah transaksi Jasa Transfer & PPOB')) {
            return;
        }

        const dateIso = buildIsoForFilterDate(state.filterDate);
        try {
            if (draftsToSave.length > 0) assertPeriodOpenForDate(dateIso);
            for (const u of editedSavedUpdates) {
                assertPeriodOpenForDate(u.trx.date);
            }
        } catch (err) {
            if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
            return;
        }

        isCommitting = true;
        try {
            const { kasWalletId } = getDefaultKasContext();
            if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};
            if (app.wallets[kasWalletId] === undefined) app.wallets[kasWalletId] = 0;
            if (!Array.isArray(app.transactions)) app.transactions = [];

            const activeUser = global.currentUser?.username || global.currentUser?.name || 'ADMIN';
            const baseNow = Date.now();
            let savedNewCount = 0;

            draftsToSave.forEach((d, idx) => {
                const bankWalletId = d.bankWalletId || getDefaultBankWalletId();
                const bankName = getWalletLabel(bankWalletId);
                const transaksiType = DESKTOP_TRANSAKSI_OPTIONS.includes(d.transaksiType)
                    ? d.transaksiType
                    : normalizeDesktopTransaksi(d.serviceLabel);
                const keterangan = String(d.keterangan || '').trim();
                const serviceLabel = buildServiceLabel(transaksiType, keterangan);
                const nominal = Math.max(0, Math.round(Number(d.nominal) || 0));
                const jasa = Math.max(0, Math.round(Number(d.jasa) || 0));
                const trxId = typeof global.generateInvoiceId === 'function'
                    ? global.generateInvoiceId('PPB')
                    : `PPB-${baseNow}-${idx + 1}`;

                const rowDate = new Date(dateIso);
                if (!isNaN(rowDate.getTime())) rowDate.setMilliseconds(rowDate.getMilliseconds() + idx);
                const rowIso = isNaN(rowDate.getTime()) ? dateIso : rowDate.toISOString();

                const trx = {
                    id: trxId,
                    date: rowIso,
                    module: 'PPOB',
                    description: `${serviceLabel} - ${bankName}`,
                    customer: bankName,
                    modal: 0,
                    total: jasa,
                    profit: jasa,
                    paymentMethod: kasWalletId,
                    sourceWallet: bankWalletId,
                    cashier: activeUser,
                    ppob: {
                        isNewPpob: true,
                        isGridPpob: true,
                        mode: 'jasa',
                        tabLabel: 'JASA TRANSFER & PPOB',
                        bankWalletId,
                        bankName,
                        transaksiType,
                        keterangan,
                        serviceLabel,
                        provider: serviceLabel,
                        target: keterangan || bankName,
                        ref: d.ref || '',
                        nominal,
                        jasa,
                        totalAkhir: nominal + jasa
                    },
                    items: [{ name: `${serviceLabel} (${bankName})`, qty: 1, price: jasa }]
                };

                app.wallets[kasWalletId] = (Number(app.wallets[kasWalletId]) || 0) + jasa;
                app.transactions.unshift(trx);
                savedNewCount++;
            });

            editedSavedUpdates.forEach(u => {
                const trx = u.trx;
                const oldKasId = trx.paymentMethod || kasWalletId;
                if (app.wallets[oldKasId] === undefined) app.wallets[oldKasId] = 0;
                app.wallets[oldKasId] = (Number(app.wallets[oldKasId]) || 0) - u.oldJasa;
                app.wallets[kasWalletId] = (Number(app.wallets[kasWalletId]) || 0) + u.jasa;

                trx.description = `${u.serviceLabel} - ${u.bankName}`;
                trx.customer = u.bankName;
                trx.modal = 0;
                trx.total = u.jasa;
                trx.profit = u.jasa;
                trx.paymentMethod = kasWalletId;
                trx.sourceWallet = u.bankWalletId;
                trx.ppob = {
                    ...(trx.ppob || {}),
                    isNewPpob: true,
                    isGridPpob: true,
                    mode: 'jasa',
                    tabLabel: 'JASA TRANSFER & PPOB',
                    bankWalletId: u.bankWalletId,
                    bankName: u.bankName,
                    transaksiType: u.transaksiType,
                    keterangan: u.keterangan,
                    serviceLabel: u.serviceLabel,
                    provider: u.serviceLabel,
                    target: u.keterangan || u.bankName,
                    nominal: u.nominal,
                    jasa: u.jasa,
                    totalAkhir: u.nominal + u.jasa
                };
                trx.items = [{ name: `${u.serviceLabel} (${u.bankName})`, qty: 1, price: u.jasa }];
            });

            const savedDraftKeys = new Set(draftsToSave.map(d => d.key));
            state.draftRows = (state.draftRows || []).filter(d => !savedDraftKeys.has(d.key));
            if (state.activeTab === 'jasa') {
                ensureAtLeastOneDraft();
                if (state.draftRows.length) {
                    state.pendingFocus = { rowKey: state.draftRows[0].key, col: 'transaksi' };
                }
            }
            state.editCache = {};
            state.unlockedRows = {};

            if (typeof global.saveAppState === 'function') {
                await global.saveAppState();
            } else {
                render();
            }

            if (typeof global.showToast === 'function') {
                const parts = [];
                if (savedNewCount > 0) parts.push(`${savedNewCount} transaksi baru disimpan & dikunci`);
                if (editedSavedUpdates.length > 0) parts.push(`${editedSavedUpdates.length} perubahan diperbarui & dikunci`);
                if (!parts.length) parts.push('Baris transaksi dikunci');
                global.showToast(`${parts.join(', ')}. Jurnal Kas otomatis disinkronkan.`, 'success');
            }
        } finally {
            isCommitting = false;
        }
    }

    async function toggleEditRow(rowKey) {
        const model = getRowModelByKey(rowKey);
        if (!model) return;
        if (model.isLegacy) {
            if (typeof global.showToast === 'function') {
                global.showToast('Riwayat lama tidak dapat diedit.', 'info');
            }
            return;
        }

        // Pada baris draft: tombol Edit membuka/mengunci pilihan Sumber Dana (Default)
        if (!model.isSaved) {
            const willUnlock = !state.unlockedRows[rowKey];
            if (willUnlock) {
                state.unlockedRows[rowKey] = true;
                state.pendingFocus = { rowKey, col: 'bank' };
            } else {
                delete state.unlockedRows[rowKey];
                state.pendingFocus = { rowKey, col: 'transaksi' };
            }
            render();
            return;
        }

        // Pada baris tersimpan: tombol Edit membuka kunci baris, dan jika diklik lagi saat terbuka akan menyimpan & mengunci kembali
        if (!state.unlockedRows[rowKey]) {
            if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Mengubah transaksi Jasa Transfer & PPOB')) {
                return;
            }
            try {
                assertPeriodOpenForDate(model.trx.date);
            } catch (err) {
                if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
                return;
            }
            state.unlockedRows[rowKey] = true;
            state.pendingFocus = { rowKey, col: 'transaksi' };
            render();
            return;
        }

        await commitRow(rowKey);
    }

    function onRowFocusOut(ev, rowKey) {
        // Tidak melakukan auto-commit on blur agar tombol Edit (buka kunci) & ✓ Simpan Transaksi berfungsi eksplisit.
        return;
    }

    function focusCell(rowKey, col, selectAll = false) {
        const selector = `[data-ppob-row="${cssEscape(rowKey)}"] [data-ppob-col="${col}"]`;
        const el = document.querySelector(selector);
        if (!el || el.disabled) return false;
        try {
            el.focus();
            if (selectAll && typeof el.select === 'function') el.select();
        } catch (_) {}
        return true;
    }

    function handleCellKeyDown(ev, rowKey, col) {
        if (ev.key !== 'Enter') return;
        ev.preventDefault();
        ev.stopPropagation();

        if (col === 'bank') {
            focusCell(rowKey, 'transaksi');
            return;
        }
        if (col === 'transaksi' || col === 'ket') {
            focusCell(rowKey, 'keterangan', true);
            return;
        }
        if (col === 'keterangan') {
            focusCell(rowKey, 'nominal', true);
            return;
        }
        if (col === 'nominal') {
            focusCell(rowKey, 'jasa', true);
            return;
        }
        if (col === 'jasa') {
            const model = getRowModelByKey(rowKey);
            if (!model || model.isLegacy) return;
            if (!model.isSaved) {
                const draftIdx = (state.draftRows || []).findIndex(d => d.key === rowKey);
                if (draftIdx >= 0 && draftIdx < state.draftRows.length - 1) {
                    focusCell(state.draftRows[draftIdx + 1].key, 'transaksi');
                    return;
                }
                const newDraft = createBlankDraft();
                state.draftRows.push(newDraft);
                state.pendingFocus = { rowKey: newDraft.key, col: 'transaksi' };
                render();
                return;
            }
            commitRow(rowKey);
        }
    }

    async function addRow() {
        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.transact', 'Menambah baris Jasa Transfer & PPOB')) {
            return;
        }
        const newDraft = createBlankDraft();
        state.draftRows.push(newDraft);
        state.pendingFocus = { rowKey: newDraft.key, col: 'transaksi' };
        render();
    }

    async function printRowReceipt(rowKey) {
        const model = getRowModelByKey(rowKey);
        if (!model) return;
        let trx = model.trx || null;
        if (!model.isSaved) {
            if (model.nominal === 0 && model.jasa === 0) {
                if (typeof global.showToast === 'function') {
                    global.showToast('Isi Nominal atau Jasa terlebih dahulu sebelum mencetak struk.', 'warning');
                }
                focusCell(rowKey, 'nominal', true);
                return;
            }
            trx = await commitRow(rowKey);
        } else if (state.editCache[rowKey]) {
            trx = await commitRow(rowKey);
        }
        if (trx && typeof global.showReceiptModal === 'function') {
            global.showReceiptModal(trx);
        }
    }

    function requestDeleteRow(rowKey) {
        const draftIdx = state.draftRows.findIndex(d => d.key === rowKey);
        if (draftIdx >= 0) {
            if (state.draftRows.length > 1) {
                state.draftRows.splice(draftIdx, 1);
            } else {
                state.draftRows[0] = createBlankDraft({ bankWalletId: state.draftRows[0].bankWalletId });
            }
            render();
            return;
        }
        const trx = (global.appState?.transactions || []).find(t => t && t.id === rowKey);
        if (!trx) return;
        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Menghapus transaksi Jasa Transfer & PPOB')) {
            return;
        }
        state.deleteConfirmId = rowKey;
        notifyMobileBackGuard();
        render();
    }

    function cancelDeleteRow() {
        state.deleteConfirmId = '';
        render();
    }

    async function confirmDeleteRow() {
        const id = state.deleteConfirmId;
        state.deleteConfirmId = '';
        if (!id) { render(); return; }

        const app = global.appState;
        if (!app || !Array.isArray(app.transactions)) { render(); return; }
        const idx = app.transactions.findIndex(t => t && t.id === id);
        if (idx < 0) { render(); return; }
        const trx = app.transactions[idx];

        try {
            assertPeriodOpenForDate(trx.date);
        } catch (err) {
            if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
            render();
            return;
        }

        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Menghapus transaksi Jasa Transfer & PPOB')) {
            render();
            return;
        }

        app.transactions.splice(idx, 1);
        delete state.editCache[id];

        if (typeof global.reverseTransactionEffects === 'function') {
            global.reverseTransactionEffects(trx);
        } else {
            const kasId = trx.paymentMethod || getDefaultKasContext().kasWalletId;
            if (app.wallets && kasId) {
                app.wallets[kasId] = (Number(app.wallets[kasId]) || 0) - (Number(trx.total) || 0);
            }
            if ((Number(trx.modal) || 0) !== 0 && trx.sourceWallet && app.wallets) {
                app.wallets[trx.sourceWallet] = (Number(app.wallets[trx.sourceWallet]) || 0) + (Number(trx.modal) || 0);
            }
        }

        if (typeof global.saveAppState === 'function') {
            await global.saveAppState();
        } else {
            render();
        }
        if (typeof global.showToast === 'function') {
            global.showToast(`Transaksi ${id} dihapus; jurnal & saldo kas otomatis disesuaikan.`, 'info');
        }
    }

    // ==================== MOBILE BOTTOM SHEET MODAL (ADD & EDIT) ====================

    function splitServiceLabelForModal(rawLabel) {
        const full = String(rawLabel || '').trim();
        if (!full) {
            return { category: MOBILE_SERVICE_CHIPS[0], targetNote: '' };
        }
        for (const chip of MOBILE_SERVICE_CHIPS) {
            if (full === chip) {
                return { category: chip, targetNote: '' };
            }
            const prefix = `${chip} - `;
            if (full.startsWith(prefix)) {
                return { category: chip, targetNote: full.slice(prefix.length).trim() };
            }
        }
        const lower = full.toLowerCase();
        if (lower.includes('tarik')) return { category: 'Tarik Tunai', targetNote: full };
        if (lower.includes('wallet') || lower.includes('dana') || lower.includes('ovo') || lower.includes('gopay') || lower.includes('shopee')) {
            return { category: 'Topup E-Wallet', targetNote: full };
        }
        return { category: 'Transfer Bank', targetNote: full };
    }

    function openAddModal(initialCategory) {
        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.transact', 'Mencatat Transaksi Jasa Transfer & PPOB')) {
            return;
        }
        const brilink = getDefaultBrilinkWallet();
        const cat = (initialCategory && MOBILE_SERVICE_CHIPS.includes(initialCategory))
            ? initialCategory
            : MOBILE_SERVICE_CHIPS[0];
        state.modal = {
            open: true,
            mode: 'add',
            editingId: '',
            bankWalletId: brilink.id || 'SALDO_BRILINK',
            category: cat,
            targetNote: '',
            nominal: 0,
            jasa: 0,
            saving: false
        };
        notifyMobileBackGuard();
        render();
    }

    function openAddModalWithCategory(cat) {
        openAddModal(cat);
    }

    function openEditModal(trxId) {
        const trx = (global.appState?.transactions || []).find(t => t && t.id === trxId);
        if (!trx) return;
        if (!trx.ppob?.isGridPpob) {
            if (typeof global.showToast === 'function') {
                global.showToast('Riwayat lama hanya dapat dicetak atau dihapus.', 'info');
            }
            return;
        }
        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Mengubah transaksi Jasa Transfer & PPOB')) {
            return;
        }
        const p = trx.ppob || {};
        const brilink = getDefaultBrilinkWallet();
        const parsed = splitServiceLabelForModal(p.serviceLabel || p.provider || '');
        state.modal = {
            open: true,
            mode: 'edit',
            editingId: trx.id,
            bankWalletId: p.bankWalletId || trx.sourceWallet || brilink.id || 'SALDO_BRILINK',
            category: parsed.category,
            targetNote: parsed.targetNote,
            nominal: Math.max(0, Math.round(Number(p.nominal) || 0)),
            jasa: Math.max(0, Math.round(Number(p.jasa ?? trx.total) || 0)),
            saving: false
        };
        notifyMobileBackGuard();
        render();
    }

    function closeModal() {
        if (state.modal.saving) return;
        state.modal.open = false;
        render();
    }

    function setModalCategory(cat) {
        if (!MOBILE_SERVICE_CHIPS.includes(cat)) return;
        state.modal.category = cat;
        render();
    }

    function onModalTargetInput(val) {
        state.modal.targetNote = String(val ?? '');
        const prev = document.getElementById('ppob-mob-combined-preview');
        if (prev) {
            const t = state.modal.targetNote.trim();
            prev.textContent = t ? `${state.modal.category} - ${t}` : state.modal.category;
        }
    }

    function updateModalSummaryDom() {
        const totalEl = document.getElementById('ppob-mob-total-bayar');
        if (totalEl) {
            totalEl.textContent = `Rp ${fmtComma((Number(state.modal.nominal) || 0) + (Number(state.modal.jasa) || 0))}`;
        }
        document.querySelectorAll('[data-ppob-jasa-chip]').forEach(btn => {
            const val = Number(btn.getAttribute('data-ppob-jasa-chip')) || 0;
            const active = val === state.modal.jasa;
            btn.className = active
                ? 'min-h-[40px] rounded-xl text-xs font-bold px-2 border bg-[#113f22] text-amber-300 border-[#113f22] shadow-sm transition tabular-nums'
                : 'min-h-[40px] rounded-xl text-xs font-semibold px-2 border bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100 transition tabular-nums';
        });
    }

    function onModalMoneyInput(el, field) {
        const caretFromRight = el.value.length - (el.selectionStart ?? el.value.length);
        const formatted = fmtLiveComma(el.value);
        if (el.value !== formatted) {
            el.value = formatted;
            const nextPos = Math.max(0, formatted.length - caretFromRight);
            try { el.setSelectionRange(nextPos, nextPos); } catch (_) {}
        }
        const num = parseNum(formatted);
        if (field === 'nominal') state.modal.nominal = num;
        else if (field === 'jasa') state.modal.jasa = num;
        updateModalSummaryDom();
    }

    function addModalNominal(delta) {
        state.modal.nominal = Math.max(0, (Number(state.modal.nominal) || 0) + Math.round(Number(delta) || 0));
        const inp = document.getElementById('ppob-mob-nominal');
        if (inp) inp.value = state.modal.nominal > 0 ? fmtComma(state.modal.nominal) : '';
        updateModalSummaryDom();
    }

    function clearModalField(field) {
        if (field === 'nominal') {
            state.modal.nominal = 0;
            const inp = document.getElementById('ppob-mob-nominal');
            if (inp) { inp.value = ''; inp.focus(); }
        } else if (field === 'jasa') {
            state.modal.jasa = 0;
            const inp = document.getElementById('ppob-mob-jasa');
            if (inp) { inp.value = ''; inp.focus(); }
        }
        updateModalSummaryDom();
    }

    function setModalJasa(amount) {
        state.modal.jasa = Math.max(0, Math.round(Number(amount) || 0));
        const inp = document.getElementById('ppob-mob-jasa');
        if (inp) inp.value = state.modal.jasa > 0 ? fmtComma(state.modal.jasa) : '';
        updateModalSummaryDom();
    }

    async function submitModalTransaction() {
        if (state.modal.saving) return;
        const m = state.modal;
        const app = global.appState;
        if (!app) return;

        const nominal = Math.max(0, Math.round(Number(m.nominal) || 0));
        const jasa = Math.max(0, Math.round(Number(m.jasa) || 0));
        if (nominal === 0 && jasa === 0) {
            if (typeof global.showToast === 'function') {
                global.showToast('Isi Nominal Transaksi atau Biaya Jasa terlebih dahulu.', 'warning');
            }
            return;
        }

        const brilink = getDefaultBrilinkWallet();
        const bankWalletId = m.bankWalletId || brilink.id || 'SALDO_BRILINK';
        const bankName = getWalletLabel(bankWalletId) || brilink.name || 'Rekening Agen BRILink';
        const category = MOBILE_SERVICE_CHIPS.includes(m.category) ? m.category : MOBILE_SERVICE_CHIPS[0];
        const targetClean = String(m.targetNote || '').trim();
        const serviceLabel = targetClean ? `${category} - ${targetClean}` : category;

        if (m.mode === 'edit' && m.editingId) {
            if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Mengubah transaksi Jasa Transfer & PPOB')) {
                return;
            }
            const trx = (app.transactions || []).find(t => t && t.id === m.editingId);
            if (!trx) {
                state.modal.open = false;
                render();
                return;
            }
            try {
                assertPeriodOpenForDate(trx.date);
            } catch (err) {
                if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
                return;
            }

            state.modal.saving = true;
            try {
                const { kasWalletId } = getDefaultKasContext();
                const oldKasId = trx.paymentMethod || kasWalletId;
                const oldJasa = Math.round(Number(trx.ppob?.jasa ?? trx.total) || 0);
                if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};
                if (app.wallets[oldKasId] === undefined) app.wallets[oldKasId] = 0;
                if (app.wallets[kasWalletId] === undefined) app.wallets[kasWalletId] = 0;

                app.wallets[oldKasId] = (Number(app.wallets[oldKasId]) || 0) - oldJasa;
                app.wallets[kasWalletId] = (Number(app.wallets[kasWalletId]) || 0) + jasa;

                trx.description = `${serviceLabel} - ${bankName}`;
                trx.customer = bankName;
                trx.modal = 0;
                trx.total = jasa;
                trx.profit = jasa;
                trx.paymentMethod = kasWalletId;
                trx.sourceWallet = bankWalletId;
                trx.ppob = {
                    ...(trx.ppob || {}),
                    isNewPpob: true,
                    isGridPpob: true,
                    mode: 'jasa',
                    tabLabel: 'JASA TRANSFER & PPOB',
                    bankWalletId,
                    bankName,
                    transaksiType: normalizeDesktopTransaksi(category),
                    keterangan: targetClean,
                    serviceLabel,
                    provider: serviceLabel,
                    target: targetClean || bankName,
                    ref: trx.ppob?.ref || '',
                    nominal,
                    jasa,
                    totalAkhir: nominal + jasa
                };
                trx.items = [{ name: `${serviceLabel} (${bankName})`, qty: 1, price: jasa }];

                delete state.editCache[trx.id];
                state.modal.open = false;
                state.modal.saving = false;

                if (typeof global.saveAppState === 'function') {
                    await global.saveAppState();
                } else {
                    render();
                }
                if (typeof global.showToast === 'function') {
                    global.showToast(`Transaksi ${trx.id} diperbarui & jurnal akuntansi disinkronkan.`, 'success');
                }
            } finally {
                state.modal.saving = false;
            }
            return;
        }

        // Mode Tambah Baru
        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.transact', 'Mencatat Transaksi Jasa Transfer & PPOB')) {
            return;
        }
        const dateIso = buildIsoForFilterDate(state.filterDate);
        try {
            assertPeriodOpenForDate(dateIso);
        } catch (err) {
            if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
            return;
        }

        state.modal.saving = true;
        try {
            const { kasWalletId } = getDefaultKasContext();
            if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};
            if (app.wallets[kasWalletId] === undefined) app.wallets[kasWalletId] = 0;

            const trxId = typeof global.generateInvoiceId === 'function' ? global.generateInvoiceId('PPB') : `PPB-${Date.now()}`;
            const activeUser = global.currentUser?.username || global.currentUser?.name || 'ADMIN';
            const trx = {
                id: trxId,
                date: dateIso,
                module: 'PPOB',
                description: `${serviceLabel} - ${bankName}`,
                customer: bankName,
                modal: 0,
                total: jasa,
                profit: jasa,
                paymentMethod: kasWalletId,
                sourceWallet: bankWalletId,
                cashier: activeUser,
                ppob: {
                    isNewPpob: true,
                    isGridPpob: true,
                    mode: 'jasa',
                    tabLabel: 'JASA TRANSFER & PPOB',
                    bankWalletId,
                    bankName,
                    transaksiType: normalizeDesktopTransaksi(category),
                    keterangan: targetClean,
                    serviceLabel,
                    provider: serviceLabel,
                    target: targetClean || bankName,
                    ref: '',
                    nominal,
                    jasa,
                    totalAkhir: nominal + jasa
                },
                items: [{ name: `${serviceLabel} (${bankName})`, qty: 1, price: jasa }]
            };

            app.wallets[kasWalletId] = (Number(app.wallets[kasWalletId]) || 0) + jasa;
            if (!Array.isArray(app.transactions)) app.transactions = [];
            app.transactions.unshift(trx);

            state.modal.open = false;
            state.modal.saving = false;

            if (typeof global.saveAppState === 'function') {
                await global.saveAppState();
            } else {
                render();
            }
            if (typeof global.showToast === 'function') {
                global.showToast(`Transaksi ${trxId} disimpan & masuk jurnal Kas.`, 'success');
            }
        } finally {
            state.modal.saving = false;
        }
    }

    function renderMobileBottomSheetModal() {
        if (!state.modal.open) return '';
        const m = state.modal;
        const isEdit = m.mode === 'edit';
        const brilinkLabel = getWalletDisplayWithCode(m.bankWalletId, 'Rekening Agen BRILink');
        const targetClean = String(m.targetNote || '').trim();
        const combinedPreview = targetClean ? `${m.category} - ${targetClean}` : m.category;
        const nomVal = m.nominal > 0 ? fmtComma(m.nominal) : '';
        const jasaVal = m.jasa > 0 ? fmtComma(m.jasa) : '';
        const totalBayar = (Number(m.nominal) || 0) + (Number(m.jasa) || 0);

        return `
            <div id="ppob-mob-modal" class="fixed inset-0 z-[9990] bg-black/55 backdrop-blur-[1px] flex items-end justify-center"
                onclick="if(event.target===this) PpobTransferModule.closeModal()">
                <div class="w-full bg-white rounded-t-3xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border-t border-slate-200">
                    <!-- Grab Handle -->
                    <div class="pt-2.5 pb-1 flex justify-center shrink-0">
                        <div class="w-10 h-1.5 rounded-full bg-slate-300"></div>
                    </div>

                    <!-- Sheet Header -->
                    <div class="px-4 pb-3 pt-1 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                        <div class="min-w-0">
                            <h3 class="text-[15px] font-bold text-[#113f22] leading-tight">
                                ${isEdit ? 'Edit Transaksi PPOB' : 'Tambah Transaksi PPOB'}
                            </h3>
                            <p class="text-[11px] text-slate-500 mt-0.5 truncate">
                                ${isEdit ? `Kode Transaksi: ${escHtml(m.editingId)}` : `Tanggal: ${escHtml(formatDisplayDateId(state.filterDate))}`}
                            </p>
                        </div>
                        <button type="button" onclick="PpobTransferModule.closeModal()" aria-label="Tutup"
                            class="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center text-lg font-bold shrink-0">
                            &times;
                        </button>
                    </div>

                    <!-- Scrollable Form Body -->
                    <div class="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
                        <!-- Sumber Dana Default (Terkunci) -->
                        <div class="bg-[#f2f8f4] border border-emerald-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                            <div class="min-w-0">
                                <div class="text-[11px] font-semibold text-emerald-800/80">Sumber Dana Default</div>
                                <div class="text-[13px] font-bold text-[#113f22] truncate">${escHtml(brilinkLabel)}</div>
                            </div>
                            <span class="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#113f22] text-amber-300 text-[10.5px] font-bold">
                                <i class="fas fa-lock text-[10px]"></i>
                                <span>Terkunci</span>
                            </span>
                        </div>

                        <!-- 3 Pilihan Kategori Layanan (Chips) -->
                        <div>
                            <label class="block text-xs font-bold text-slate-700 mb-2">Kategori Layanan</label>
                            <div class="grid grid-cols-3 gap-2">
                                ${MOBILE_SERVICE_CHIPS.map(chip => {
                                    const active = m.category === chip;
                                    return `
                                        <button type="button" onclick="PpobTransferModule.setModalCategory('${escHtml(chip)}')"
                                            class="min-h-[44px] px-2 py-2 rounded-xl text-[11.5px] font-bold border text-center leading-tight transition ${active
                                                ? 'bg-[#113f22] text-white border-[#113f22] shadow-sm'
                                                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'}">
                                            ${escHtml(chip)}
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                        </div>

                        <!-- Keterangan / Tujuan -->
                        <div>
                            <label for="ppob-mob-target" class="block text-xs font-bold text-slate-700 mb-1.5">Keterangan / Tujuan</label>
                            <input type="text" id="ppob-mob-target" autocomplete="off"
                                value="${escHtml(m.targetNote)}"
                                placeholder="Tulis tujuan: BRI, BCA, OVO, DANA..."
                                oninput="PpobTransferModule.onModalTargetInput(this.value)"
                                class="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:border-[#113f22] outline-none">
                            <div class="mt-1 text-[11px] text-slate-500">
                                Format tersimpan: <b id="ppob-mob-combined-preview" class="text-[#113f22]">${escHtml(combinedPreview)}</b>
                            </div>
                        </div>

                        <!-- Nominal Transaksi -->
                        <div>
                            <label for="ppob-mob-nominal" class="block text-xs font-bold text-slate-700 mb-1.5">Nominal Transaksi</label>
                            <div class="relative flex items-center">
                                <span class="absolute left-3.5 text-sm font-bold text-slate-400 pointer-events-none">Rp</span>
                                <input type="text" inputmode="numeric" id="ppob-mob-nominal" autocomplete="off"
                                    value="${escHtml(nomVal)}"
                                    placeholder="0"
                                    oninput="PpobTransferModule.onModalMoneyInput(this, 'nominal')"
                                    class="w-full min-h-[48px] pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 bg-white text-right font-mono tabular-nums text-base font-bold text-slate-900 focus:border-[#113f22] outline-none">
                                <button type="button" onclick="PpobTransferModule.clearModalField('nominal')" aria-label="Kosongkan nominal"
                                    class="absolute right-1.5 min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center">
                                    <i class="fas fa-times-circle"></i>
                                </button>
                            </div>
                            <div class="grid grid-cols-4 gap-1.5 mt-2">
                                ${QUICK_NOMINALS.map(q => `
                                    <button type="button" onclick="PpobTransferModule.addModalNominal(${q.amount})"
                                        class="min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-emerald-50 hover:border-[#113f22] active:scale-[0.98] text-[12px] font-bold text-slate-800 transition">
                                        ${escHtml(q.label)}
                                    </button>
                                `).join('')}
                            </div>
                        </div>

                        <!-- Biaya Jasa / Profit -->
                        <div>
                            <label for="ppob-mob-jasa" class="block text-xs font-bold text-slate-700 mb-1.5">Biaya Jasa (Profit)</label>
                            <div class="relative flex items-center">
                                <span class="absolute left-3.5 text-sm font-bold text-emerald-700 pointer-events-none">Rp</span>
                                <input type="text" inputmode="numeric" id="ppob-mob-jasa" autocomplete="off"
                                    value="${escHtml(jasaVal)}"
                                    placeholder="0"
                                    oninput="PpobTransferModule.onModalMoneyInput(this, 'jasa')"
                                    class="w-full min-h-[48px] pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 bg-white text-right font-mono tabular-nums text-base font-bold text-[#113f22] focus:border-[#113f22] outline-none">
                                <button type="button" onclick="PpobTransferModule.clearModalField('jasa')" aria-label="Kosongkan biaya jasa"
                                    class="absolute right-1.5 min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center">
                                    <i class="fas fa-times-circle"></i>
                                </button>
                            </div>
                            <div class="grid grid-cols-4 gap-1.5 mt-2">
                                ${QUICK_JASA.map(q => {
                                    const active = m.jasa === q.amount;
                                    return `
                                        <button type="button" data-ppob-jasa-chip="${q.amount}" onclick="PpobTransferModule.setModalJasa(${q.amount})"
                                            class="${active
                                                ? 'min-h-[40px] rounded-xl text-[11.5px] font-bold px-1 border bg-[#113f22] text-amber-300 border-[#113f22] shadow-sm transition tabular-nums'
                                                : 'min-h-[40px] rounded-xl text-[11.5px] font-semibold px-1 border bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100 transition tabular-nums'}">
                                            ${escHtml(q.label)}
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    </div>

                    <!-- Sticky Modal Footer -->
                    <div class="px-4 py-3 border-t border-slate-200 bg-slate-50 shrink-0 space-y-2.5">
                        <div class="flex items-center justify-between text-xs">
                            <span class="font-semibold text-slate-600">Total Bayar Pelanggan</span>
                            <span id="ppob-mob-total-bayar" class="font-mono tabular-nums text-sm font-extrabold text-[#113f22]">
                                Rp ${fmtComma(totalBayar)}
                            </span>
                        </div>
                        <div class="grid grid-cols-3 gap-2">
                            <button type="button" onclick="PpobTransferModule.closeModal()"
                                class="min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-xs">
                                Batal
                            </button>
                            <button type="button" onclick="PpobTransferModule.submitModalTransaction()"
                                class="col-span-2 min-h-[46px] rounded-xl bg-[#113f22] hover:bg-[#0d311a] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2">
                                <i class="fas ${isEdit ? 'fa-check-circle text-amber-300' : 'fa-save text-amber-300'}"></i>
                                <span>${isEdit ? 'Update Perubahan' : 'Simpan Transaksi'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderDeleteModal() {
        if (!state.deleteConfirmId) return '';
        const trx = (global.appState?.transactions || []).find(t => t && t.id === state.deleteConfirmId);
        if (!trx) return '';
        const p = trx.ppob || {};
        const bankName = p.bankName || getWalletLabel(trx.sourceWallet);
        const ket = p.serviceLabel || trx.description || '-';
        const nom = p.nominal !== undefined ? Number(p.nominal) : (Number(trx.modal) || 0);
        const jasa = p.jasa !== undefined ? Number(p.jasa) : (Number(trx.total) || 0);

        return `
            <div class="fixed inset-0 z-[9995] bg-black/50 flex items-center justify-center p-4" onclick="if(event.target===this) PpobTransferModule.cancelDeleteRow()">
                <div class="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-md overflow-hidden text-xs">
                    <div class="bg-[#113f22] text-white px-4 py-3 flex items-center justify-between">
                        <span class="font-bold flex items-center gap-2 text-sm"><i class="fas fa-trash-alt text-amber-300"></i>Hapus Transaksi PPOB</span>
                        <button type="button" onclick="PpobTransferModule.cancelDeleteRow()" class="text-white/80 hover:text-white font-bold text-lg leading-none min-w-[32px] min-h-[32px] flex items-center justify-center">&times;</button>
                    </div>
                    <div class="p-4 space-y-3 text-slate-700">
                        <p class="text-[12.5px] leading-relaxed">Hapus transaksi <b>${escHtml(trx.id)}</b>? Jurnal akuntansi dan saldo Kas pada Laporan Laba Rugi &amp; Neraca akan otomatis dihapus/disesuaikan.</p>
                        <div class="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5 text-[12px]">
                            <div class="flex justify-between gap-2"><span class="text-slate-500">Sumber Dana:</span><b class="text-right">${escHtml(bankName)}</b></div>
                            <div class="flex justify-between gap-2"><span class="text-slate-500">Layanan:</span><b class="text-right">${escHtml(ket)}</b></div>
                            <div class="flex justify-between gap-2"><span class="text-slate-500">Nominal:</span><span class="font-mono tabular-nums">Rp ${fmtComma(nom)}</span></div>
                            <div class="flex justify-between gap-2"><span class="text-slate-500">Jasa:</span><b class="font-mono tabular-nums text-[#113f22]">Rp ${fmtComma(jasa)}</b></div>
                        </div>
                        <div class="flex justify-end gap-2 pt-1">
                            <button type="button" onclick="PpobTransferModule.cancelDeleteRow()" class="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700">Batal</button>
                            <button type="button" onclick="PpobTransferModule.confirmDeleteRow()" class="min-h-[42px] px-4 py-2 rounded-lg font-bold bg-red-600 hover:bg-red-700 text-white">Ya, Hapus</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ==================== MOBILE HEADER + TABS ====================

    function getMobileServiceMeta(serviceLabel) {
        const s = String(serviceLabel || '').toLowerCase();
        if (s.includes('tarik')) {
            return { icon: 'fa-money-bill-wave', bg: 'bg-amber-50', color: 'text-amber-700' };
        }
        if (s.includes('wallet') || s.includes('dana') || s.includes('ovo') || s.includes('gopay') || s.includes('shopee') || s.includes('topup') || s.includes('linkaja')) {
            return { icon: 'fa-wallet', bg: 'bg-sky-50', color: 'text-sky-700' };
        }
        return { icon: 'fa-exchange-alt', bg: 'bg-emerald-50', color: 'text-[#113f22]' };
    }

    function renderMobileHeaderAndTabs() {
        const isJasa = state.activeTab === 'jasa';
        const storeName = getStoreBadgeName();
        const activeDb = String(global.activeDatabaseName || '').trim() || 'SERVER';
        const isStandalone = typeof global.isStandaloneMode === 'function' ? global.isStandaloneMode() : false;
        const canInstallPrompt = typeof global.hasPwaInstallPrompt === 'function' ? global.hasPwaInstallPrompt() : false;
        const loggedIn = typeof global.isLoggedIn !== 'undefined' ? Boolean(global.isLoggedIn) : false;

        return `
            <header class="sticky top-0 z-30 bg-[#113f22] text-white px-4 py-2.5 flex items-center justify-between gap-2.5 shadow-sm">
                <div class="min-w-0 flex items-center gap-2.5">
                    <button type="button" onclick="window.location.href = window.location.pathname || '/'" title="Tampilkan Semua Menu" aria-label="Tampilkan Semua Menu"
                        class="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 border border-white/15 flex items-center justify-center shrink-0 transition">
                        <i class="fas fa-th-large text-amber-300 text-sm"></i>
                    </button>
                    <div class="min-w-0">
                        <h1 class="text-[15px] font-extrabold tracking-tight text-white leading-tight truncate">
                            ${escHtml(storeName)}
                        </h1>
                        <p class="text-[11px] font-medium text-emerald-100/80 leading-tight truncate">
                            PPOB &amp; BRILink
                        </p>
                    </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="window.openDbModal && window.openDbModal()" title="Pilih / Ganti Database Server"
                        class="min-h-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.97] border border-white/20 text-white text-[11px] font-bold tracking-wide inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition">
                        <i class="fas fa-database text-amber-300 text-[10px]"></i>
                        <span>${escHtml(activeDb)}</span>
                    </button>
                    ${!isStandalone ? `
                        <button type="button" id="ppob-mob-install-btn" onclick="window.triggerPwaInstall && window.triggerPwaInstall()" title="Install Aplikasi ke Layar Utama HP" aria-label="Install Aplikasi"
                            class="min-w-[38px] min-h-[38px] rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.97] border border-white/20 text-amber-300 text-xs inline-flex items-center justify-center shrink-0 transition">
                            <i class="fas ${canInstallPrompt ? 'fa-download' : 'fa-mobile-alt'}"></i>
                        </button>
                    ` : ''}
                    ${loggedIn ? `
                        <button type="button" onclick="window.logoutUser && window.logoutUser()" title="Keluar Akun" aria-label="Logout"
                            class="min-w-[38px] min-h-[38px] rounded-xl bg-white/10 hover:bg-rose-500/85 active:scale-[0.97] border border-white/20 text-white text-xs inline-flex items-center justify-center shrink-0 transition">
                            <i class="fas fa-sign-out-alt"></i>
                        </button>
                    ` : `
                        <button type="button" onclick="window.openLoginModal && window.openLoginModal()" title="Masuk Akun" aria-label="Login"
                            class="min-h-[38px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.97] text-[#113f22] text-[11px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition">
                            <i class="fas fa-sign-in-alt"></i>
                            <span>Login</span>
                        </button>
                    `}
                </div>
            </header>

            <!-- Segmented Switch 1 Baris Rapi -->
            <div class="bg-white border-b border-slate-200/80 px-4 py-2">
                <div class="grid grid-cols-2 gap-1 bg-[#eef2ef] p-1 rounded-xl">
                    <button type="button" onclick="PpobTransferModule.setTab('jasa')"
                        class="min-h-[40px] px-2.5 rounded-lg text-[12.5px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition ${isJasa
                            ? 'bg-white text-[#113f22] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'}">
                        <i class="fas fa-exchange-alt text-[11px]"></i>
                        <span>Input Transaksi</span>
                    </button>
                    <button type="button" onclick="PpobTransferModule.setTab('opname_saldo')"
                        class="min-h-[40px] px-2.5 rounded-lg text-[12.5px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition ${!isJasa
                            ? 'bg-white text-[#113f22] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'}">
                        <i class="fas fa-clipboard-check text-[11px]"></i>
                        <span>Opname Saldo</span>
                    </button>
                </div>
            </div>
        `;
    }

    // ==================== MOBILE JASA PAGE (< 640px) ====================

    function renderMobileJasaView() {
        const savedRows = getSavedDisplayRows();
        const totals = computeTotals(savedRows);
        const kasCtx = getDefaultKasContext();
        const todayIso = toLocalIsoDay('');
        const isToday = state.filterDate === todayIso;

        const cardsHtml = savedRows.length ? savedRows.map((r, idx) => {
            const no = idx + 1;
            const safeKey = escHtml(r.rowKey);
            const timeStr = formatTimeHHMM(r.trx?.date);
            const walletText = getWalletDisplayWithCode(r.bankWalletId, r.trx?.ppob?.bankName);
            const meta = getMobileServiceMeta(r.serviceLabel);

            return `
                <article class="bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
                    <div class="flex items-start gap-3">
                        <div class="w-10 h-10 rounded-xl ${meta.bg} ${meta.color} flex items-center justify-center shrink-0 text-sm">
                            <i class="fas ${meta.icon}"></i>
                        </div>
                        <div class="min-w-0 flex-1">
                            <h3 class="text-[13.5px] font-bold text-slate-900 leading-snug break-words">
                                ${escHtml(r.serviceLabel)}
                            </h3>
                            <p class="text-[11.5px] text-slate-500 mt-0.5 truncate">
                                #${no} &middot; <span class="tabular-nums">${escHtml(timeStr)}</span> &middot; ${escHtml(walletText)}
                            </p>
                            ${r.isLegacy ? '<p class="text-[11px] font-semibold text-amber-700 mt-0.5">Riwayat lama</p>' : ''}
                        </div>
                        <div class="text-right shrink-0">
                            <div class="tabular-nums text-[14px] font-extrabold text-[#113f22] leading-tight">
                                +Rp ${fmtComma(r.jasa)}
                            </div>
                            <div class="tabular-nums text-[11px] font-medium text-slate-500 mt-1">
                                Rp ${fmtComma(r.nominal)}
                            </div>
                        </div>
                    </div>

                    <div class="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-100">
                        <button type="button"
                            ${r.isLegacy ? 'disabled title="Riwayat lama tidak dapat diedit"' : `onclick="PpobTransferModule.openEditModal('${safeKey}')"`}
                            class="min-h-[40px] px-2 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1.5 transition ${r.isLegacy
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 active:scale-[0.98]'}">
                            <i class="fas fa-pen text-[10.5px]"></i>
                            <span>Edit</span>
                        </button>
                        <button type="button" onclick="PpobTransferModule.printRowReceipt('${safeKey}')"
                            class="min-h-[40px] px-2 rounded-xl bg-[#ebf3ee] hover:bg-[#dcebe2] text-[#113f22] text-[12px] font-semibold flex items-center justify-center gap-1.5 transition active:scale-[0.98]">
                            <i class="fas fa-print text-[10.5px]"></i>
                            <span>Struk</span>
                        </button>
                        <button type="button" onclick="PpobTransferModule.requestDeleteRow('${safeKey}')"
                            class="min-h-[40px] px-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[12px] font-semibold flex items-center justify-center gap-1.5 transition active:scale-[0.98]">
                            <i class="fas fa-trash-alt text-[10.5px]"></i>
                            <span>Hapus</span>
                        </button>
                    </div>
                </article>
            `;
        }).join('') : `
            <div class="bg-white/90 border border-dashed border-slate-300/90 rounded-2xl px-5 py-7 text-center space-y-2.5">
                <div class="w-12 h-12 rounded-2xl bg-[#ebf3ee] text-[#113f22] flex items-center justify-center mx-auto text-lg">
                    <i class="fas fa-receipt"></i>
                </div>
                <div class="text-[14px] font-bold text-slate-900">Belum ada transaksi</div>
                <p class="text-[12px] text-slate-500 max-w-[260px] mx-auto leading-relaxed">
                    Pilih layanan cepat di atas atau tekan tombol tambah di bawah untuk mencatat transaksi.
                </p>
            </div>
        `;

        const showFab = !state.modal.open && !state.deleteConfirmId;

        return `
            <div class="px-4 pt-3.5 space-y-3.5 pb-28">
                <!-- Bar Pemilih Tanggal Kompak -->
                <div class="space-y-1.5">
                    <div class="bg-white border border-slate-200/80 rounded-2xl p-1 flex items-center justify-between gap-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                        <button type="button" onclick="PpobTransferModule.shiftFilterDate(-1)" aria-label="Hari sebelumnya"
                            class="min-w-[42px] min-h-[42px] rounded-xl text-slate-600 hover:bg-slate-100 active:scale-95 flex items-center justify-center shrink-0 transition">
                            <i class="fas fa-chevron-left text-xs"></i>
                        </button>
                        <div class="relative flex-1 min-h-[42px] flex items-center justify-center gap-2 rounded-xl hover:bg-slate-50 px-2 transition">
                            <i class="far fa-calendar-alt text-[#113f22] text-sm"></i>
                            <span class="text-[13.5px] font-bold text-slate-900 whitespace-nowrap">${escHtml(formatDisplayDateId(state.filterDate))}</span>
                            <input type="date" id="ppob-mob-filter-date" value="${escHtml(state.filterDate)}"
                                aria-label="Pilih tanggal transaksi"
                                onclick="if(this.showPicker) try{this.showPicker();}catch(_){}"
                                onchange="PpobTransferModule.setFilterDate(this.value)"
                                class="absolute inset-0 w-full h-full opacity-0 cursor-pointer">
                        </div>
                        <button type="button" onclick="PpobTransferModule.shiftFilterDate(1)" aria-label="Hari berikutnya"
                            class="min-w-[42px] min-h-[42px] rounded-xl text-slate-600 hover:bg-slate-100 active:scale-95 flex items-center justify-center shrink-0 transition">
                            <i class="fas fa-chevron-right text-xs"></i>
                        </button>
                    </div>
                    ${!isToday ? `
                        <div class="flex justify-center">
                            <button type="button" onclick="PpobTransferModule.setFilterDate('${todayIso}')"
                                class="text-[11.5px] font-bold text-[#113f22] hover:underline px-2 py-0.5">
                                Kembali ke Hari Ini
                            </button>
                        </div>
                    ` : ''}
                </div>

                <!-- 1 Kartu Ringkasan Utama (Focal Anchor) -->
                <section class="rounded-2xl p-4 text-white shadow-[0_12px_28px_-14px_rgba(17,63,34,0.65)]"
                    style="background: linear-gradient(135deg, #113f22 0%, #1b5932 100%);">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-[12px] font-medium text-emerald-100/85">Total Jasa / Profit</span>
                        <span class="text-[11px] font-medium text-amber-200/90 tabular-nums whitespace-nowrap">
                            Kas ${escHtml(kasCtx.kasCode)}
                        </span>
                    </div>
                    <div class="mt-2 tabular-nums text-[30px] font-extrabold tracking-tight leading-none flex items-baseline gap-1.5">
                        <span class="text-[17px] font-bold text-amber-300">Rp</span>
                        <span class="text-white break-all">${fmtComma(totals.jasa)}</span>
                    </div>
                    <div class="grid grid-cols-2 divide-x divide-white/15 mt-4 pt-3 border-t border-white/15">
                        <div class="pr-3">
                            <div class="text-[11px] text-emerald-100/75">Total Nominal</div>
                            <div class="tabular-nums text-[15px] font-bold text-white mt-0.5 truncate">
                                Rp ${fmtComma(totals.nominal)}
                            </div>
                        </div>
                        <div class="pl-3.5">
                            <div class="text-[11px] text-emerald-100/75">Jumlah Transaksi</div>
                            <div class="tabular-nums text-[15px] font-bold text-white mt-0.5 truncate">
                                ${savedRows.length} transaksi
                            </div>
                        </div>
                    </div>
                </section>

                <!-- Akses Cepat 1-Ketuk Jenis Transaksi -->
                <div class="grid grid-cols-3 gap-2.5">
                    <button type="button" onclick="PpobTransferModule.openAddModalWithCategory('Transfer Bank')"
                        class="bg-white border border-slate-200/80 hover:border-emerald-700/30 active:scale-[0.97] rounded-2xl py-3 px-2 flex flex-col items-center justify-center gap-1.5 min-h-[74px] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition">
                        <span class="w-9 h-9 rounded-full bg-[#ebf3ee] text-[#113f22] flex items-center justify-center text-sm">
                            <i class="fas fa-exchange-alt"></i>
                        </span>
                        <span class="text-[12px] font-bold text-slate-800 whitespace-nowrap">Transfer</span>
                    </button>
                    <button type="button" onclick="PpobTransferModule.openAddModalWithCategory('Tarik Tunai')"
                        class="bg-white border border-slate-200/80 hover:border-emerald-700/30 active:scale-[0.97] rounded-2xl py-3 px-2 flex flex-col items-center justify-center gap-1.5 min-h-[74px] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition">
                        <span class="w-9 h-9 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center text-sm">
                            <i class="fas fa-money-bill-wave"></i>
                        </span>
                        <span class="text-[12px] font-bold text-slate-800 whitespace-nowrap">Tarik Tunai</span>
                    </button>
                    <button type="button" onclick="PpobTransferModule.openAddModalWithCategory('Topup E-Wallet')"
                        class="bg-white border border-slate-200/80 hover:border-emerald-700/30 active:scale-[0.97] rounded-2xl py-3 px-2 flex flex-col items-center justify-center gap-1.5 min-h-[74px] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition">
                        <span class="w-9 h-9 rounded-full bg-sky-50 text-sky-700 flex items-center justify-center text-sm">
                            <i class="fas fa-wallet"></i>
                        </span>
                        <span class="text-[12px] font-bold text-slate-800 whitespace-nowrap">E-Wallet</span>
                    </button>
                </div>

                <!-- Header Daftar Transaksi -->
                <div class="flex items-center justify-between px-0.5 pt-1">
                    <h2 class="text-[13.5px] font-extrabold text-slate-900">Daftar Transaksi</h2>
                    <span class="text-[12px] font-medium text-slate-500 tabular-nums">${savedRows.length} transaksi</span>
                </div>

                <!-- Card View Transaksi -->
                <div class="space-y-2.5">
                    ${cardsHtml}
                </div>
            </div>

            ${showFab ? `
                <div class="fixed bottom-0 left-0 right-0 z-40 pointer-events-none px-4 pt-5 pb-3.5"
                    style="background: linear-gradient(to top, #f3f6f4 65%, rgba(243,246,244,0)); padding-bottom: max(14px, env(safe-area-inset-bottom));">
                    <button type="button" onclick="PpobTransferModule.openAddModal()"
                        class="pointer-events-auto w-full min-h-[50px] px-4 rounded-2xl bg-[#113f22] hover:bg-[#0d311a] active:scale-[0.985] text-white font-bold text-[14px] shadow-[0_10px_24px_-8px_rgba(17,63,34,0.55)] flex items-center justify-center gap-2 transition">
                        <i class="fas fa-plus text-amber-300 text-xs"></i>
                        <span>Tambah Transaksi PPOB</span>
                    </button>
                </div>
            ` : ''}
        `;
    }

    // ==================== MOBILE STOCK OPNAME SALDO (< 640px) ====================

    function getLocalDateTimeValue(dateObj = new Date()) {
        const d = dateObj instanceof Date && !Number.isNaN(dateObj.getTime()) ? dateObj : new Date();
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function ensureMobileOpnameSession(forceReset = false) {
        const S = global.AccountingStore;
        const m = state.mobileOpname;
        if (forceReset || !m.dateTime) {
            m.dateTime = getLocalDateTimeValue();
            m.dateTimeManuallyEdited = false;
        }
        if ((forceReset || !m.refNo) && S && typeof S.generateNextFundOpnameRef === 'function') {
            m.refNo = S.generateNextFundOpnameRef(m.dateTime);
            m.refManuallyEdited = false;
        }
    }

    function getMobileEditingRecord() {
        const eid = state.mobileOpname.editingRecordId;
        if (!eid || !global.AccountingStore?.getFundOpnameHistory) return null;
        const key = String(eid).trim().toUpperCase();
        return global.AccountingStore.getFundOpnameHistory().find(r =>
            String(r.id || '').trim().toUpperCase() === key ||
            String(r.refNo || '').trim().toUpperCase() === key
        ) || null;
    }

    function getMobileOldDiffForAccount(accountCode) {
        const rec = getMobileEditingRecord();
        if (!rec) return 0;
        const ck = String(accountCode || '').trim().toUpperCase();
        return (rec.lines || []).reduce((sum, l) => {
            if (String(l?.accountCode || '').trim().toUpperCase() !== ck) return sum;
            return sum + Math.round(Number(l.difference) || 0);
        }, 0);
    }

    function getMobileEffectiveSystemBalance(acc) {
        if (!acc) return 0;
        const editingRec = getMobileEditingRecord();
        if (editingRec) {
            const ck = String(acc.code || '').trim().toUpperCase();
            const locked = state.mobileOpname.lockedSystemBalances;
            if (locked && Object.prototype.hasOwnProperty.call(locked, ck)) {
                return Math.round(Number(locked[ck]) || 0);
            }
            if (typeof global.AccountingStore?.getLockedOpnameSystemBalance === 'function') {
                return global.AccountingStore.getLockedOpnameSystemBalance(editingRec, acc);
            }
        }
        if (typeof global.AccountingStore?.getWalletHistoryBalanceBefore === 'function') {
            return global.AccountingStore.getWalletHistoryBalanceBefore(acc, state.mobileOpname.dateTime, null);
        }
        return Math.round(Number(acc?.balance) || 0);
    }

    function formatDefaultOpnameNote(accountName) {
        return `Penyesuaian Opname Harian - ${String(accountName || 'Sumber Dana').trim()}`;
    }

    function getMobileOpnameDraft(code) {
        const key = String(code || '').toUpperCase();
        if (!state.mobileOpname.drafts[key]) {
            state.mobileOpname.drafts[key] = { actualRaw: '', note: '' };
        }
        return state.mobileOpname.drafts[key];
    }

    function getMobileOpnameAccounts() {
        const S = global.AccountingStore;
        if (!S || typeof S.getFundOpnameAccounts !== 'function') return [];
        const all = S.getFundOpnameAccounts();
        const q = String(state.mobileOpname.search || '').trim().toLowerCase();
        return all.filter(acc => {
            if (state.mobileOpname.categoryFilter !== 'SEMUA' && acc.category !== state.mobileOpname.categoryFilter) return false;
            if (q) {
                const hay = `${acc.code} ${acc.name} ${OPNAME_CATEGORY_LABELS[acc.category] || acc.category}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function computeMobileOpnameStatus(acc) {
        const d = getMobileOpnameDraft(acc.code);
        const parsed = parseSignedInt(d.actualRaw);
        const hasInput = parsed !== null;
        const sysBal = getMobileEffectiveSystemBalance(acc);
        const diff = hasInput ? (parsed - sysBal) : 0;
        return { hasInput, systemBalance: sysBal, actualValue: hasInput ? parsed : null, diff, note: d.note || '' };
    }

    function computeMobileOpnameTotals(accountsList) {
        let totalSystemAll = 0;
        let totalSystemChecked = 0;
        let totalActualChecked = 0;
        let checkedCount = 0;
        let adjustedCount = 0;

        accountsList.forEach(acc => {
            const st = computeMobileOpnameStatus(acc);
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

    function buildMobileOpnameDiffHtml(st) {
        if (!st.hasInput) {
            return `<span class="text-slate-400 font-normal">Belum diisi</span>`;
        }
        if (st.diff < 0) {
            return `<span class="text-red-700 font-bold">-Rp ${fmtComma(Math.abs(st.diff))}</span> <span class="text-[11px] text-red-700 font-semibold">(Tekor)</span>`;
        }
        if (st.diff > 0) {
            return `<span class="text-emerald-700 font-bold">+Rp ${fmtComma(st.diff)}</span> <span class="text-[11px] text-emerald-700 font-semibold">(Lebih)</span>`;
        }
        return `<span class="text-[#113f22] font-bold">Rp 0</span> <span class="text-[11px] text-slate-500">(Sesuai)</span>`;
    }

    function updateMobileOpnameSummaryDom() {
        const S = global.AccountingStore;
        if (!S || typeof S.getFundOpnameAccounts !== 'function') return;
        const allAccounts = S.getFundOpnameAccounts();
        const visibleAccounts = getMobileOpnameAccounts();
        const allTotals = computeMobileOpnameTotals(allAccounts);
        const visTotals = computeMobileOpnameTotals(visibleAccounts);

        const elSys = document.getElementById('ppob-mob-opd-sys');
        const elAct = document.getElementById('ppob-mob-opd-act');
        const elDiff = document.getElementById('ppob-mob-opd-diff');
        const elMeta = document.getElementById('ppob-mob-opd-meta');

        if (elSys) elSys.textContent = `Rp ${fmtComma(visTotals.totalSystemAll)}`;
        if (elAct) elAct.textContent = allTotals.checkedCount > 0 ? `Rp ${fmtComma(visTotals.totalActualChecked)}` : 'Rp 0';
        if (elDiff) {
            const nd = allTotals.netDifference;
            if (allTotals.checkedCount === 0) {
                elDiff.className = 'font-mono tabular-nums font-bold text-sm text-slate-500';
                elDiff.textContent = 'Rp 0';
            } else if (nd < 0) {
                elDiff.className = 'font-mono tabular-nums font-bold text-sm text-red-700';
                elDiff.textContent = `-Rp ${fmtComma(Math.abs(nd))} (Tekor)`;
            } else if (nd > 0) {
                elDiff.className = 'font-mono tabular-nums font-bold text-sm text-emerald-700';
                elDiff.textContent = `+Rp ${fmtComma(nd)} (Lebih)`;
            } else {
                elDiff.className = 'font-mono tabular-nums font-bold text-sm text-[#113f22]';
                elDiff.textContent = 'Rp 0 (Sesuai)';
            }
        }
        if (elMeta) {
            elMeta.textContent = `${allTotals.checkedCount} akun diisi · ${allTotals.adjustedCount} akun berselisih`;
        }
    }

    function updateMobileOpnameRowDom(accountCode) {
        const S = global.AccountingStore;
        if (!S || typeof S.getFundOpnameAccounts !== 'function') return;
        const acc = S.getFundOpnameAccounts().find(a => String(a.code).toUpperCase() === String(accountCode).toUpperCase());
        if (!acc) return;
        const st = computeMobileOpnameStatus(acc);

        const diffEl = document.querySelector(`[data-ppob-opd-diff="${cssEscape(acc.code)}"]`);
        if (diffEl) diffEl.innerHTML = buildMobileOpnameDiffHtml(st);

        const noteInp = document.querySelector(`input[data-ppob-opd-note="${cssEscape(acc.code)}"]`);
        if (noteInp) {
            noteInp.placeholder = 'Catatan (opsional)';
            noteInp.classList.remove('border-red-500', 'bg-red-50/60');
            noteInp.classList.add('border-slate-300', 'bg-white');
        }

        const cardEl = document.querySelector(`[data-ppob-opd-card="${cssEscape(acc.code)}"]`);
        if (cardEl) {
            cardEl.classList.toggle('border-red-300', st.hasInput && st.diff < 0);
            cardEl.classList.toggle('border-emerald-300', st.hasInput && st.diff > 0);
        }

        updateMobileOpnameSummaryDom();
    }

    function onMobileOpnameActualInput(inp) {
        const code = inp.dataset.ppobOpdActual;
        if (!code) return;
        const caretFromRight = inp.value.length - (inp.selectionStart ?? inp.value.length);
        const formatted = fmtLiveComma(inp.value, true);
        if (inp.value !== formatted) {
            inp.value = formatted;
            const nextPos = Math.max(0, formatted.length - caretFromRight);
            try { inp.setSelectionRange(nextPos, nextPos); } catch (_) {}
        }
        const d = getMobileOpnameDraft(code);
        d.actualRaw = formatted;
        updateMobileOpnameRowDom(code);
    }

    function onMobileOpnameNoteInput(inp) {
        const code = inp.dataset.ppobOpdNote;
        if (!code) return;
        const d = getMobileOpnameDraft(code);
        d.note = inp.value;
        updateMobileOpnameRowDom(code);
    }

    function matchMobileOpnameSystem(code) {
        const S = global.AccountingStore;
        if (!S || typeof S.getFundOpnameAccounts !== 'function') return;
        const acc = S.getFundOpnameAccounts().find(a => String(a.code).toUpperCase() === String(code).toUpperCase());
        if (!acc) return;
        const formatted = fmtComma(getMobileEffectiveSystemBalance(acc));
        const d = getMobileOpnameDraft(code);
        d.actualRaw = formatted;
        const inp = document.querySelector(`input[data-ppob-opd-actual="${cssEscape(acc.code)}"]`);
        if (inp) inp.value = formatted;
        updateMobileOpnameRowDom(acc.code);
    }

    function setMobileOpnameSubTab(subTab) {
        state.mobileOpname.subTab = subTab === 'riwayat' ? 'riwayat' : 'lembar';
        render();
    }

    function setMobileOpnameCategory(catId) {
        state.mobileOpname.categoryFilter = catId || 'SEMUA';
        render();
    }

    function setMobileOpnameSearch(val) {
        state.mobileOpname.search = String(val ?? '');
        const listEl = document.getElementById('ppob-mob-opd-cards');
        if (listEl) {
            listEl.innerHTML = renderMobileOpnameCardsHtml();
            updateMobileOpnameSummaryDom();
        } else {
            render();
        }
    }

    function setMobileOpnameHistorySearch(val) {
        state.mobileOpname.historySearch = String(val ?? '');
        render();
    }

    function syncMobileOpnameDateTimeDraft(val) {
        const clean = String(val || '').trim();
        if (!clean) return;
        state.mobileOpname.dateTime = clean;
        state.mobileOpname.dateTimeManuallyEdited = true;
        if (!state.mobileOpname.refManuallyEdited && !state.mobileOpname.editingRecordId && /^\d{4}-\d{2}-\d{2}/.test(clean) && global.AccountingStore?.generateNextFundOpnameRef) {
            state.mobileOpname.refNo = global.AccountingStore.generateNextFundOpnameRef(state.mobileOpname.dateTime);
        }
    }

    function onOpnameTabOpened() {
        if (state.mobileOpname.editingRecordId) return;
        state.mobileOpname.dateTime = getLocalDateTimeValue();
        state.mobileOpname.dateTimeManuallyEdited = false;
        if (!state.mobileOpname.refManuallyEdited && global.AccountingStore?.generateNextFundOpnameRef) {
            state.mobileOpname.refNo = global.AccountingStore.generateNextFundOpnameRef(state.mobileOpname.dateTime);
        }
    }

    function onOpnameTabClosed() {
        if (state.mobileOpname.editingRecordId) return;
        state.mobileOpname.dateTime = '';
        state.mobileOpname.dateTimeManuallyEdited = false;
        if (!state.mobileOpname.refManuallyEdited) {
            state.mobileOpname.refNo = '';
        }
    }

    function setMobileOpnameDateTime(val) {
        state.mobileOpname.dateTime = val || getLocalDateTimeValue();
        state.mobileOpname.dateTimeManuallyEdited = Boolean(val);
        if (!state.mobileOpname.refManuallyEdited && !state.mobileOpname.editingRecordId && global.AccountingStore?.generateNextFundOpnameRef) {
            state.mobileOpname.refNo = global.AccountingStore.generateNextFundOpnameRef(state.mobileOpname.dateTime);
        }
        render();
    }

    function setMobileOpnameRef(val) {
        if (state.mobileOpname.editingRecordId) return;
        state.mobileOpname.refNo = String(val ?? '');
        state.mobileOpname.refManuallyEdited = Boolean(state.mobileOpname.refNo.trim());
    }

    function refreshMobileOpnameBalances() {
        if (state.mobileOpname.editingRecordId) {
            if (typeof global.showToast === 'function') {
                global.showToast('Mode Edit aktif: Saldo Sistem tetap dikunci pada snapshot historis dokumen.', 'info');
            }
            return;
        }
        if (global.AccountingStore?.ensureAccountingState) {
            global.AccountingStore.ensureAccountingState();
        }
        if (!state.mobileOpname.dateTimeManuallyEdited) {
            state.mobileOpname.dateTime = getLocalDateTimeValue();
            if (!state.mobileOpname.refManuallyEdited && global.AccountingStore?.generateNextFundOpnameRef) {
                state.mobileOpname.refNo = global.AccountingStore.generateNextFundOpnameRef(state.mobileOpname.dateTime);
            }
        }
        render();
        if (typeof global.showToast === 'function') {
            global.showToast('Saldo sistem terbaru berhasil dimuat ulang.', 'info');
        }
    }

    function clearMobileOpnameDrafts() {
        state.mobileOpname.drafts = {};
        if (!state.mobileOpname.editingRecordId) {
            ensureMobileOpnameSession(true);
        }
        render();
        if (typeof global.showToast === 'function') {
            global.showToast('Seluruh input opname dikosongkan.', 'info');
        }
    }

    function cancelMobileOpnameEdit() {
        const m = state.mobileOpname;
        m.editingRecordId = '';
        m.lockedSystemBalances = null;
        m.editWarningRecordId = '';
        m.editWarningImpact = null;
        m.drafts = {};
        m.confirmOpen = false;
        m.confirmPayload = null;
        ensureMobileOpnameSession(true);
        render();
        if (typeof global.showToast === 'function') {
            global.showToast('Mode Edit dibatalkan. Lembar kerja kembali ke sesi opname baru.', 'info');
        }
    }

    function enterMobileOpnameEditMode(rec) {
        if (!rec) return;
        const m = state.mobileOpname;
        m.editingRecordId = rec.id || rec.refNo;
        m.lockedSystemBalances = typeof global.AccountingStore?.getLockedOpnameSystemMap === 'function'
            ? global.AccountingStore.getLockedOpnameSystemMap(rec)
            : null;
        m.dateTime = getLocalDateTimeValue(new Date(rec.dateTime || rec.date));
        m.dateTimeManuallyEdited = true;
        m.refNo = rec.refNo || rec.id;
        m.refManuallyEdited = true;
        m.categoryFilter = 'SEMUA';
        m.search = '';
        m.detailRecordId = '';
        m.deleteRecordId = '';
        m.deleteChronologyImpact = null;
        m.deleteWarningAck = false;
        m.editWarningRecordId = '';
        m.editWarningImpact = null;
        m.confirmOpen = false;
        m.confirmPayload = null;
        m.drafts = {};

        const sourceRows = Array.isArray(rec.checkedLines) && rec.checkedLines.length
            ? rec.checkedLines
            : (Array.isArray(rec.lines) ? rec.lines : []);
        sourceRows.forEach(r => {
            const key = String(r?.accountCode || '').trim().toUpperCase();
            if (!key) return;
            const rawNum = Math.round(Number(r.actualBalance) || 0);
            m.drafts[key] = {
                actualRaw: fmtComma(rawNum),
                note: String(r.note || '')
            };
        });

        m.subTab = 'lembar';
        render();
        if (typeof global.showToast === 'function') {
            global.showToast(`Mode Edit aktif untuk ${rec.refNo || rec.id}. Saldo Sistem dikunci pada nilai historis.`, 'info');
        }
    }

    function startMobileOpnameEdit(recordId) {
        if (!canExecuteOpnameAdjustment()) {
            if (typeof global.showToast === 'function') {
                global.showToast('Akses ditolak: butuh izin Kelola Dompet untuk mengedit riwayat opname.', 'error');
            }
            return;
        }
        const rec = global.AccountingStore?.getFundOpnameHistory?.().find(r => r.id === recordId || r.refNo === recordId);
        if (!rec) {
            if (typeof global.showToast === 'function') global.showToast('Data riwayat opname tidak ditemukan.', 'error');
            return;
        }
        const impact = typeof global.AccountingStore?.getOpnameChronologyImpact === 'function'
            ? global.AccountingStore.getOpnameChronologyImpact(rec)
            : { hasNewerActivity: false };
        if (impact && impact.hasNewerActivity) {
            state.mobileOpname.editWarningRecordId = rec.id || rec.refNo;
            state.mobileOpname.editWarningImpact = impact;
            notifyMobileBackGuard();
            render();
            return;
        }
        enterMobileOpnameEditMode(rec);
    }

    function closeMobileOpnameEditWarning() {
        if (state.mobileOpname.busy) return;
        state.mobileOpname.editWarningRecordId = '';
        state.mobileOpname.editWarningImpact = null;
        render();
    }

    function confirmMobileOpnameEditWarning() {
        const eid = state.mobileOpname.editWarningRecordId;
        if (!eid) return;
        const rec = global.AccountingStore?.getFundOpnameHistory?.().find(r => r.id === eid || r.refNo === eid);
        state.mobileOpname.editWarningRecordId = '';
        state.mobileOpname.editWarningImpact = null;
        if (!rec) {
            if (typeof global.showToast === 'function') global.showToast('Data riwayat opname tidak ditemukan.', 'error');
            render();
            return;
        }
        enterMobileOpnameEditMode(rec);
    }

    function canExecuteOpnameAdjustment() {
        if (typeof global.hasPermission !== 'function') return true;
        return global.hasPermission('wallet.manage') || (global.currentUser && String(global.currentUser.role || '').toUpperCase() === 'ADMIN');
    }

    function requestMobileOpnameSave() {
        if (!canExecuteOpnameAdjustment()) {
            if (typeof global.showToast === 'function') {
                global.showToast('Akses ditolak: butuh izin Kelola Dompet untuk menyesuaikan saldo.', 'error');
            }
            return;
        }
        ensureMobileOpnameSession(false);
        const S = global.AccountingStore;
        if (!S || typeof S.getFundOpnameAccounts !== 'function') return;
        const editingRec = getMobileEditingRecord();
        const allAccounts = S.getFundOpnameAccounts();
        const entries = [];
        const adjusted = [];
        const journalAdjusted = [];

        allAccounts.forEach(acc => {
            const d = getMobileOpnameDraft(acc.code);
            const parsed = parseSignedInt(d.actualRaw);
            if (parsed === null) return;
            const sysBal = getMobileEffectiveSystemBalance(acc);
            const diff = parsed - sysBal;
            const histBefore = typeof S.getWalletHistoryBalanceBefore === 'function'
                ? S.getWalletHistoryBalanceBefore(acc, state.mobileOpname.dateTime, editingRec)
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
            if (typeof global.showToast === 'function') {
                global.showToast('Belum ada akun dengan selisih. Isi Saldo Aktual pada akun yang berselisih.', 'error');
            }
            return;
        }
        if (editingRec && entries.length === 0) {
            if (typeof global.showToast === 'function') {
                global.showToast('Isi minimal satu akun Saldo Aktual untuk menyimpan perubahan.', 'error');
            }
            return;
        }

        state.mobileOpname.confirmPayload = {
            editingRecordId: editingRec ? (editingRec.id || editingRec.refNo) : '',
            isEdit: Boolean(editingRec),
            dateTime: state.mobileOpname.dateTime,
            refNo: editingRec ? (editingRec.refNo || editingRec.id) : (String(state.mobileOpname.refNo || '').trim() || S.generateNextFundOpnameRef(state.mobileOpname.dateTime)),
            categoryFilterSnapshot: state.mobileOpname.categoryFilter,
            entries,
            adjusted,
            journalAdjusted
        };
        state.mobileOpname.confirmOpen = true;
        notifyMobileBackGuard();
        render();
    }

    function closeMobileOpnameConfirm() {
        if (state.mobileOpname.busy) return;
        state.mobileOpname.confirmOpen = false;
        state.mobileOpname.confirmPayload = null;
        render();
    }

    async function executeMobileOpnameSave() {
        const m = state.mobileOpname;
        if (!m.confirmPayload || m.busy) return;
        m.busy = true;
        const payload = m.confirmPayload;
        try {
            const res = await global.AccountingStore.saveFundOpname({
                dateTime: payload.dateTime,
                refNo: payload.refNo,
                categoryFilterSnapshot: payload.categoryFilterSnapshot,
                entries: payload.entries,
                editingRecordId: payload.editingRecordId || ''
            });
            if (!res.ok) {
                if (typeof global.showToast === 'function') global.showToast(res.error || 'Gagal menyimpan opname saldo.', 'error');
                m.busy = false;
                m.confirmOpen = false;
                render();
                return;
            }
            m.confirmOpen = false;
            m.confirmPayload = null;
            m.editingRecordId = '';
            m.lockedSystemBalances = null;
            m.drafts = {};
            m.busy = false;
            ensureMobileOpnameSession(true);
            m.detailRecordId = res.record.id;
            m.subTab = 'riwayat';
            notifyMobileBackGuard();
            if (typeof global.showToast === 'function') {
                global.showToast(
                    res.isEdit
                        ? (res.journalNo
                            ? `Opname ${res.record.refNo} diperbarui! Jurnal ${res.journalNo} diselaraskan.`
                            : `Opname ${res.record.refNo} diperbarui tanpa selisih (jurnal lama dibatalkan).`)
                        : `Opname ${res.record.refNo} berhasil disimpan! Jurnal ${res.journalNo} dibuat.`,
                    'success'
                );
            }
            render();
        } catch (err) {
            m.busy = false;
            if (typeof global.showToast === 'function') {
                global.showToast(err?.message || 'Terjadi kesalahan saat menyimpan opname saldo.', 'error');
            }
            render();
        }
    }

    function openMobileOpnameDetail(id) {
        state.mobileOpname.detailRecordId = id || '';
        if (state.mobileOpname.detailRecordId) notifyMobileBackGuard();
        render();
    }

    function closeMobileOpnameDetail() {
        state.mobileOpname.detailRecordId = '';
        render();
    }

    function requestMobileOpnameDelete(id) {
        if (!canExecuteOpnameAdjustment()) {
            if (typeof global.showToast === 'function') {
                global.showToast('Akses ditolak: butuh izin Kelola Dompet untuk menghapus riwayat opname.', 'error');
            }
            return;
        }
        const rec = global.AccountingStore?.getFundOpnameHistory?.().find(r => r.id === id || r.refNo === id);
        if (!rec) {
            if (typeof global.showToast === 'function') global.showToast('Data riwayat opname tidak ditemukan.', 'error');
            return;
        }
        state.mobileOpname.deleteRecordId = rec.id || rec.refNo;
        state.mobileOpname.deleteChronologyImpact = typeof global.AccountingStore?.getOpnameChronologyImpact === 'function'
            ? global.AccountingStore.getOpnameChronologyImpact(rec)
            : null;
        state.mobileOpname.deleteWarningAck = false;
        notifyMobileBackGuard();
        render();
    }

    function setMobileOpnameDeleteAck(checked) {
        state.mobileOpname.deleteWarningAck = Boolean(checked);
        const btn = document.getElementById('ppob-mob-opd-del-btn');
        if (btn) btn.disabled = !state.mobileOpname.deleteWarningAck || state.mobileOpname.busy;
    }

    function closeMobileOpnameDelete() {
        if (state.mobileOpname.busy) return;
        state.mobileOpname.deleteRecordId = '';
        state.mobileOpname.deleteChronologyImpact = null;
        state.mobileOpname.deleteWarningAck = false;
        render();
    }

    async function executeMobileOpnameDelete() {
        const m = state.mobileOpname;
        if (!m.deleteRecordId || m.busy) return;
        if (m.deleteChronologyImpact?.hasNewerActivity && !m.deleteWarningAck) {
            if (typeof global.showToast === 'function') {
                global.showToast('Centang konfirmasi peringatan kronologis terlebih dahulu.', 'error');
            }
            return;
        }
        m.busy = true;
        const targetId = m.deleteRecordId;
        try {
            const res = await global.AccountingStore.deleteFundOpname(targetId);
            m.busy = false;
            m.deleteRecordId = '';
            m.deleteChronologyImpact = null;
            m.deleteWarningAck = false;
            if (!res.ok) {
                if (typeof global.showToast === 'function') global.showToast(res.error || 'Gagal menghapus riwayat opname.', 'error');
                render();
                return;
            }
            const delRef = res.deletedRecord?.refNo || res.deletedRecord?.id || targetId;
            if (m.detailRecordId === targetId || m.detailRecordId === res.deletedRecord?.id) {
                m.detailRecordId = '';
            }
            if (m.editingRecordId && (m.editingRecordId === targetId || m.editingRecordId === res.deletedRecord?.id)) {
                m.editingRecordId = '';
                m.lockedSystemBalances = null;
                m.drafts = {};
                ensureMobileOpnameSession(true);
            }
            if (typeof global.showToast === 'function') {
                global.showToast(`Opname ${delRef} & jurnalnya dihapus, saldo sumber dana dipulihkan.`, 'success');
            }
            render();
        } catch (err) {
            m.busy = false;
            if (typeof global.showToast === 'function') {
                global.showToast(err?.message || 'Terjadi kesalahan saat menghapus riwayat opname.', 'error');
            }
            render();
        }
    }

    function renderMobileOpnameCardsHtml() {
        const accounts = getMobileOpnameAccounts();
        if (!accounts.length) {
            return `
                <div class="bg-white border border-slate-200 rounded-2xl p-5 text-center text-xs text-slate-500">
                    Tidak ada akun sumber dana yang cocok dengan filter atau pencarian.
                </div>
            `;
        }
        return accounts.map(acc => {
            const d = getMobileOpnameDraft(acc.code);
            const st = computeMobileOpnameStatus(acc);
            const catLabel = OPNAME_CATEGORY_LABELS[acc.category] || acc.category;
            const borderCls = st.hasInput && st.diff < 0
                ? 'border-red-300'
                : (st.hasInput && st.diff > 0 ? 'border-emerald-300' : 'border-slate-200');

            return `
                <div data-ppob-opd-card="${escHtml(acc.code)}" class="bg-white border ${borderCls} rounded-2xl p-3.5 shadow-sm space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <div class="text-[11px] text-slate-500 font-medium">
                                <span class="font-mono font-bold text-[#113f22]">${escHtml(acc.code)}</span>
                                <span aria-hidden="true">&middot;</span>
                                <span>${escHtml(catLabel)}</span>
                            </div>
                            <h3 class="text-[13.5px] font-bold text-slate-900 leading-snug mt-0.5">${escHtml(acc.name)}</h3>
                        </div>
                        <button type="button" onclick="PpobTransferModule.matchMobileOpnameSystem('${escHtml(acc.code)}')"
                            class="shrink-0 min-h-[34px] px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#113f22] text-[11px] font-bold">
                            = Sistem
                        </button>
                    </div>

                    <div class="flex items-center justify-between text-xs bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                        <span class="text-slate-500">Saldo Sistem</span>
                        <span class="font-mono tabular-nums font-bold text-slate-800">Rp ${fmtComma(st.systemBalance)}</span>
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-700 mb-1">Saldo Aktual (Rp)</label>
                        <div class="relative flex items-center">
                            <span class="absolute left-3 text-xs font-bold text-slate-400 pointer-events-none">Rp</span>
                            <input type="text" inputmode="numeric" autocomplete="off"
                                data-ppob-opd-actual="${escHtml(acc.code)}"
                                value="${escHtml(d.actualRaw)}"
                                placeholder="Kosongkan jika belum cek"
                                oninput="PpobTransferModule.onMobileOpnameActualInput(this)"
                                class="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-right font-mono tabular-nums text-sm font-bold text-[#113f22] focus:border-[#113f22] outline-none">
                        </div>
                    </div>

                    <div class="flex items-center justify-between text-xs pt-0.5">
                        <span class="text-slate-500">Selisih</span>
                        <span data-ppob-opd-diff="${escHtml(acc.code)}" class="font-mono tabular-nums">
                            ${buildMobileOpnameDiffHtml(st)}
                        </span>
                    </div>

                    <div>
                        <input type="text"
                            data-ppob-opd-note="${escHtml(acc.code)}"
                            value="${escHtml(d.note)}"
                            placeholder="Catatan (opsional)"
                            oninput="PpobTransferModule.onMobileOpnameNoteInput(this)"
                            class="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white focus:border-[#113f22] text-xs outline-none">
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderMobileOpnameConfirmModal() {
        const p = state.mobileOpname.confirmPayload;
        if (!state.mobileOpname.confirmOpen || !p) return '';
        const displayRows = p.adjusted.length ? p.adjusted : p.entries;
        const jrnRows = Array.isArray(p.journalAdjusted) ? p.journalAdjusted : p.adjusted;
        const totSys = displayRows.reduce((s, r) => s + r.systemBalance, 0);
        const totAct = displayRows.reduce((s, r) => s + r.actualBalance, 0);
        const net = totAct - totSys;

        return `
            <div class="fixed inset-0 z-[9992] bg-black/55 flex items-end justify-center"
                onclick="if(event.target===this) PpobTransferModule.closeMobileOpnameConfirm()">
                <div class="w-full bg-white rounded-t-3xl max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl">
                    <div class="pt-2.5 pb-1 flex justify-center shrink-0">
                        <div class="w-10 h-1.5 rounded-full bg-slate-300"></div>
                    </div>
                    <div class="px-4 pb-3 pt-1 border-b border-slate-200 flex items-center justify-between">
                        <h3 class="text-sm font-bold text-[#113f22]">${p.isEdit ? 'Konfirmasi Simpan Perubahan' : 'Konfirmasi Sesuaikan Saldo'}</h3>
                        <button type="button" onclick="PpobTransferModule.closeMobileOpnameConfirm()"
                            class="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 text-slate-600 font-bold text-lg">&times;</button>
                    </div>
                    <div class="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
                        <div class="${p.isEdit ? 'bg-amber-50 border-amber-200 text-amber-950' : 'bg-emerald-50 border-emerald-200 text-slate-700'} border rounded-xl p-3 leading-relaxed">
                            ${p.isEdit
                                ? (jrnRows.length > 0
                                    ? `Mode Edit <b>${escHtml(p.refNo)}</b>: <b>Saldo Sistem</b> tetap dikunci pada nilai historis dokumen. Jurnal (<b>JRN-${escHtml(p.refNo)}</b>) diselaraskan terhadap saldo riwayat tepat sebelum opname agar <b>Saldo Akhir Riwayat = Saldo Aktual</b> pada <b>${jrnRows.length} akun</b>.`
                                    : `Mode Edit <b>${escHtml(p.refNo)}</b>: Saldo riwayat tepat sebelum opname sudah sama dengan <b>Saldo Aktual</b>. Jurnal penyesuaian lama (<b>JRN-${escHtml(p.refNo)}</b>) akan dibatalkan.`)
                                : `Sistem akan membuat Jurnal Penyesuaian otomatis (<b>JRN-${escHtml(p.refNo)}</b>) pada <b>${jrnRows.length} akun</b> sehingga Saldo Akhir Riwayat Sumber Dana sama persis dengan Saldo Aktual.`}
                        </div>
                        <div class="space-y-2">
                            ${displayRows.map(r => {
                                const jrnAdj = r.journalAdjustment !== undefined ? Math.round(Number(r.journalAdjustment) || 0) : Math.round(Number(r.difference) || 0);
                                const jrnDiffers = jrnAdj !== r.difference;
                                return `
                                <div class="border border-slate-200 rounded-xl p-2.5 bg-slate-50 space-y-1">
                                    <div class="font-bold text-slate-900">${escHtml(r.accountCode)} - ${escHtml(r.accountName)}</div>
                                    <div class="flex justify-between text-[11px]">
                                        <span>Sistem: <b class="font-mono tabular-nums">Rp ${fmtComma(r.systemBalance)}</b></span>
                                        <span>Aktual: <b class="font-mono tabular-nums">Rp ${fmtComma(r.actualBalance)}</b></span>
                                    </div>
                                    ${jrnDiffers ? `<div class="text-[10.5px] font-mono text-[#113f22]">Sblm Opname (Riwayat): Rp ${fmtComma(r.historyBalanceBefore ?? r.systemBalance)} · Jurnal: ${jrnAdj < 0 ? `-Rp ${fmtComma(Math.abs(jrnAdj))}` : `+Rp ${fmtComma(jrnAdj)}`}</div>` : ''}
                                    <div class="flex justify-between text-[11px] gap-2">
                                        <span class="text-slate-500 truncate">Ket: ${escHtml(r.note || '-')}</span>
                                        <b class="font-mono tabular-nums shrink-0 ${r.difference < 0 ? 'text-red-700' : (r.difference > 0 ? 'text-emerald-700' : 'text-slate-600')}">
                                            ${r.difference < 0 ? `-Rp ${fmtComma(Math.abs(r.difference))}` : (r.difference > 0 ? `+Rp ${fmtComma(r.difference)}` : 'Rp 0')}
                                        </b>
                                    </div>
                                </div>
                            `;
                            }).join('')}
                        </div>
                    </div>
                    <div class="px-4 py-3 border-t border-slate-200 bg-slate-50 space-y-2.5">
                        <div class="flex items-center justify-between text-xs font-bold">
                            <span>Total Selisih Bersih</span>
                            <span class="font-mono tabular-nums ${net < 0 ? 'text-red-700' : (net > 0 ? 'text-emerald-700' : 'text-[#113f22]')}">
                                ${net < 0 ? `-Rp ${fmtComma(Math.abs(net))}` : (net > 0 ? `+Rp ${fmtComma(net)}` : 'Rp 0')}
                            </span>
                        </div>
                        <div class="grid grid-cols-3 gap-2">
                            <button type="button" onclick="PpobTransferModule.closeMobileOpnameConfirm()" ${state.mobileOpname.busy ? 'disabled' : ''}
                                class="min-h-[44px] rounded-xl border border-slate-300 bg-white font-bold text-slate-700 text-xs">Batal</button>
                            <button type="button" onclick="PpobTransferModule.executeMobileOpnameSave()" ${state.mobileOpname.busy ? 'disabled' : ''}
                                class="col-span-2 min-h-[44px] rounded-xl bg-[#113f22] text-white font-bold text-xs">
                                ${state.mobileOpname.busy ? 'Memproses...' : (p.isEdit ? 'Ya, Simpan Perubahan' : 'Ya, Proses & Simpan Saldo')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderMobileOpnameDetailModal() {
        const id = state.mobileOpname.detailRecordId;
        if (!id || !global.AccountingStore?.getFundOpnameHistory) return '';
        const rec = global.AccountingStore.getFundOpnameHistory().find(r => r.id === id);
        if (!rec) return '';
        const lines = Array.isArray(rec.lines) ? rec.lines : [];
        const sum = rec.summary || {};
        const net = Number(sum.netDifference) || 0;
        const canManage = canExecuteOpnameAdjustment();

        return `
            <div class="fixed inset-0 z-[9993] bg-black/55 flex items-end justify-center"
                onclick="if(event.target===this) PpobTransferModule.closeMobileOpnameDetail()">
                <div class="w-full bg-white rounded-t-3xl max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl">
                    <div class="pt-2.5 pb-1 flex justify-center shrink-0">
                        <div class="w-10 h-1.5 rounded-full bg-slate-300"></div>
                    </div>
                    <div class="px-4 pb-3 pt-1 border-b border-slate-200 flex items-center justify-between">
                        <div>
                            <h3 class="text-sm font-bold text-[#113f22]">Detail Opname Dana</h3>
                            <p class="text-[11px] font-mono text-slate-500">${escHtml(rec.refNo || rec.id)}</p>
                        </div>
                        <button type="button" onclick="PpobTransferModule.closeMobileOpnameDetail()"
                            class="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 text-slate-600 font-bold text-lg">&times;</button>
                    </div>
                    <div class="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 text-xs">
                        <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                            <div class="flex justify-between"><span class="text-slate-500">Tanggal:</span><b>${escHtml(formatDateTimeDisplay(rec.dateTime || rec.date))}</b></div>
                            <div class="flex justify-between"><span class="text-slate-500">Petugas:</span><b>${escHtml(rec.user || '-')}</b></div>
                            <div class="flex justify-between"><span class="text-slate-500">No. Jurnal:</span><b class="font-mono">${escHtml(rec.journalRef || '-')}</b></div>
                        </div>
                        ${lines.map(r => {
                            const d = Number(r.difference) || 0;
                            return `
                                <div class="border border-slate-200 rounded-xl p-2.5 space-y-1">
                                    <div class="font-bold text-slate-900">${escHtml(r.accountCode)} - ${escHtml(r.accountName)}</div>
                                    <div class="flex justify-between text-[11px]">
                                        <span>Sistem: <b class="font-mono tabular-nums">Rp ${fmtComma(r.systemBalance)}</b></span>
                                        <span>Aktual: <b class="font-mono tabular-nums">Rp ${fmtComma(r.actualBalance)}</b></span>
                                    </div>
                                    <div class="flex justify-between text-[11px] gap-2">
                                        <span class="text-slate-500">${escHtml(r.note || '-')}</span>
                                        <b class="font-mono tabular-nums shrink-0 ${d < 0 ? 'text-red-700' : (d > 0 ? 'text-emerald-700' : '')}">
                                            ${d < 0 ? `-Rp ${fmtComma(Math.abs(d))}` : (d > 0 ? `+Rp ${fmtComma(d)}` : 'Rp 0')}
                                        </b>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                        <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex justify-between font-bold text-[#113f22]">
                            <span>Total Selisih</span>
                            <span class="font-mono tabular-nums">${net < 0 ? `-Rp ${fmtComma(Math.abs(net))}` : (net > 0 ? `+Rp ${fmtComma(net)}` : 'Rp 0')}</span>
                        </div>
                    </div>
                    <div class="px-4 py-3 border-t border-slate-200 bg-slate-50 space-y-2">
                        ${canManage ? `
                            <div class="grid grid-cols-2 gap-2">
                                <button type="button" onclick="PpobTransferModule.startMobileOpnameEdit('${escHtml(rec.id)}')"
                                    class="min-h-[42px] rounded-xl border border-amber-300 bg-amber-50 font-bold text-xs text-amber-900">
                                    <i class="fas fa-edit mr-1"></i>Edit
                                </button>
                                <button type="button" onclick="PpobTransferModule.requestMobileOpnameDelete('${escHtml(rec.id)}')"
                                    class="min-h-[42px] rounded-xl border border-red-300 bg-red-50 font-bold text-xs text-red-700">
                                    <i class="fas fa-trash-alt mr-1"></i>Hapus
                                </button>
                            </div>
                        ` : ''}
                        <div class="grid grid-cols-3 gap-2">
                            <button type="button" onclick="AkuntansiOpnameDana && AkuntansiOpnameDana.printRecordPdf('${escHtml(rec.id)}')"
                                class="min-h-[42px] rounded-xl border border-slate-300 bg-white font-bold text-xs text-slate-700">
                                <i class="fas fa-print mr-1"></i>Cetak
                            </button>
                            <button type="button" onclick="AkuntansiOpnameDana && AkuntansiOpnameDana.downloadRecordPdf('${escHtml(rec.id)}')"
                                class="min-h-[42px] rounded-xl bg-[#113f22] font-bold text-xs text-white">
                                <i class="fas fa-file-pdf mr-1"></i>PDF
                            </button>
                            <button type="button" onclick="PpobTransferModule.closeMobileOpnameDetail()"
                                class="min-h-[42px] rounded-xl border border-slate-300 bg-white font-bold text-xs text-slate-700">
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderMobileOpnameEditWarningModal() {
        const eid = state.mobileOpname.editWarningRecordId;
        const imp = state.mobileOpname.editWarningImpact;
        if (!eid || !imp || !global.AccountingStore?.getFundOpnameHistory) return '';
        const rec = global.AccountingStore.getFundOpnameHistory().find(r => r.id === eid || r.refNo === eid);
        if (!rec) return '';
        const parts = [];
        if (imp.newerOpnameCount > 0) {
            const refs = (imp.newerOpnameRefs || []).length ? ` (${imp.newerOpnameRefs.join(', ')})` : '';
            parts.push(`<b>${imp.newerOpnameCount} dokumen Opname Dana lebih baru</b>${escHtml(refs)}`);
        }
        if (imp.newerTxCount > 0) {
            parts.push(`<b>${imp.newerTxCount} transaksi sumber dana lain</b> setelah waktu dokumen ini`);
        }

        return `
            <div class="fixed inset-0 z-[9995] bg-black/60 flex items-end justify-center"
                onclick="if(event.target===this) PpobTransferModule.closeMobileOpnameEditWarning()">
                <div class="w-full bg-white rounded-t-3xl max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl">
                    <div class="pt-2.5 pb-1 flex justify-center shrink-0">
                        <div class="w-10 h-1.5 rounded-full bg-slate-300"></div>
                    </div>
                    <div class="px-4 pb-3 pt-1 border-b border-slate-200 flex items-center justify-between bg-[#1B5E20] text-white">
                        <h3 class="text-sm font-bold"><i class="fas fa-exclamation-triangle mr-1.5 text-amber-300"></i>Peringatan Edit Opname Lama</h3>
                        <button type="button" onclick="PpobTransferModule.closeMobileOpnameEditWarning()"
                            class="min-w-[36px] min-h-[36px] rounded-xl bg-white/10 text-white font-bold text-lg">&times;</button>
                    </div>
                    <div class="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 text-xs">
                        <div class="bg-amber-50 border border-amber-300 rounded-xl p-3 text-amber-950 leading-relaxed">
                            <div class="font-bold text-amber-900 mb-1">Dokumen ${escHtml(rec.refNo || rec.id)} (${escHtml(formatDateTimeDisplay(rec.dateTime || rec.date))}) bukan transaksi terakhir.</div>
                            <div>Sudah tercatat ${parts.join(' dan ')} setelah opname ini.</div>
                        </div>
                        <div class="text-[11px] text-slate-700 leading-relaxed space-y-1">
                            <div>• <b>Saldo Sistem</b> saat Edit tetap dikunci pada snapshot historis dokumen ini (tidak menarik saldo hari ini).</div>
                            <div>• Perubahan hanya menggeser selisih jurnal (<b>${escHtml(rec.journalRef || `JRN-${rec.refNo || rec.id}`)}</b>) secara kronologis.</div>
                        </div>
                    </div>
                    <div class="px-4 py-3 border-t border-slate-200 bg-slate-50 grid grid-cols-3 gap-2">
                        <button type="button" onclick="PpobTransferModule.closeMobileOpnameEditWarning()"
                            class="min-h-[44px] rounded-xl border border-slate-300 bg-white font-bold text-slate-700 text-xs">Batal</button>
                        <button type="button" onclick="PpobTransferModule.confirmMobileOpnameEditWarning()"
                            class="col-span-2 min-h-[44px] rounded-xl bg-[#1B5E20] text-white font-bold text-xs">Ya, Lanjut Edit</button>
                    </div>
                </div>
            </div>
        `;
    }

    function renderMobileOpnameDeleteModal() {
        const id = state.mobileOpname.deleteRecordId;
        if (!id || !global.AccountingStore?.getFundOpnameHistory) return '';
        const rec = global.AccountingStore.getFundOpnameHistory().find(r => r.id === id || r.refNo === id);
        if (!rec) return '';
        const lines = Array.isArray(rec.lines) ? rec.lines : [];
        const jrnRef = rec.journalRef || `JRN-${rec.refNo || rec.id}`;
        const imp = state.mobileOpname.deleteChronologyImpact;
        const hasNewer = Boolean(imp && imp.hasNewerActivity);
        const newerParts = [];
        if (imp?.newerOpnameCount > 0) {
            const refs = (imp.newerOpnameRefs || []).length ? ` (${imp.newerOpnameRefs.join(', ')})` : '';
            newerParts.push(`<b>${imp.newerOpnameCount} dokumen Opname Dana lebih baru</b>${escHtml(refs)}`);
        }
        if (imp?.newerTxCount > 0) {
            newerParts.push(`<b>${imp.newerTxCount} transaksi sumber dana</b> setelah waktu opname ini`);
        }

        return `
            <div class="fixed inset-0 z-[9994] bg-black/60 flex items-end justify-center"
                onclick="if(event.target===this) PpobTransferModule.closeMobileOpnameDelete()">
                <div class="w-full bg-white rounded-t-3xl max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl">
                    <div class="pt-2.5 pb-1 flex justify-center shrink-0">
                        <div class="w-10 h-1.5 rounded-full bg-slate-300"></div>
                    </div>
                    <div class="px-4 pb-3 pt-1 border-b border-slate-200 flex items-center justify-between">
                        <h3 class="text-sm font-bold text-red-700"><i class="fas fa-exclamation-triangle mr-1.5"></i>Hapus Riwayat Opname</h3>
                        <button type="button" onclick="PpobTransferModule.closeMobileOpnameDelete()"
                            class="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 text-slate-600 font-bold text-lg">&times;</button>
                    </div>
                    <div class="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 text-xs">
                        ${hasNewer ? `
                            <div class="bg-amber-50 border-2 border-amber-400 rounded-xl p-3 text-amber-950 space-y-2 leading-relaxed">
                                <div class="font-bold text-red-800"><i class="fas fa-exclamation-circle mr-1"></i>PERINGATAN KRONOLOGIS</div>
                                <div>Tercatat ${newerParts.join(' dan ')} setelah dokumen ini. Menghapusnya akan menggeser saldo berjalan transaksi setelahnya.</div>
                                <label class="flex items-start gap-2 font-semibold text-slate-900">
                                    <input type="checkbox" ${state.mobileOpname.deleteWarningAck ? 'checked' : ''} onchange="PpobTransferModule.setMobileOpnameDeleteAck(this.checked)" class="mt-0.5 accent-[#1B5E20]">
                                    <span>Saya yakin ingin menghapus opname lama ini.</span>
                                </label>
                            </div>
                        ` : ''}
                        <div class="bg-red-50 border border-red-200 rounded-xl p-3 text-red-900 leading-relaxed">
                            Sesi <b>${escHtml(rec.refNo || rec.id)}</b> &amp; jurnal <b>${escHtml(jrnRef)}</b> (4-9000 / 6-9000) beserta mutasi Riwayat Sumber Dana akan dihapus, dan saldo sumber dana dipulihkan:
                        </div>
                        <div class="space-y-2">
                            ${lines.map(r => {
                                const d = Math.round(Number(r.difference) || 0);
                                const jrnAmt = r.journalAdjustment !== undefined ? Math.round(Number(r.journalAdjustment) || 0) : d;
                                const restore = -jrnAmt;
                                return `
                                    <div class="border border-slate-200 rounded-xl p-2.5 bg-slate-50 flex items-center justify-between gap-2">
                                        <div class="min-w-0">
                                            <div class="font-bold text-slate-900 truncate">${escHtml(r.accountCode)} - ${escHtml(r.accountName)}</div>
                                            <div class="text-[11px] text-slate-500">Jurnal lama: ${jrnAmt < 0 ? `-Rp ${fmtComma(Math.abs(jrnAmt))}` : `+Rp ${fmtComma(jrnAmt)}`}</div>
                                        </div>
                                        <div class="text-right font-mono tabular-nums font-bold shrink-0 ${restore >= 0 ? 'text-emerald-700' : 'text-red-700'}">
                                            ${restore >= 0 ? `+Rp ${fmtComma(restore)}` : `-Rp ${fmtComma(Math.abs(restore))}`}
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                    <div class="px-4 py-3 border-t border-slate-200 bg-slate-50 grid grid-cols-3 gap-2">
                        <button type="button" onclick="PpobTransferModule.closeMobileOpnameDelete()" ${state.mobileOpname.busy ? 'disabled' : ''}
                            class="min-h-[44px] rounded-xl border border-slate-300 bg-white font-bold text-slate-700 text-xs">Batal</button>
                        <button type="button" id="ppob-mob-opd-del-btn" onclick="PpobTransferModule.executeMobileOpnameDelete()" ${(state.mobileOpname.busy || (hasNewer && !state.mobileOpname.deleteWarningAck)) ? 'disabled' : ''}
                            class="col-span-2 min-h-[44px] rounded-xl bg-red-700 text-white font-bold text-xs disabled:opacity-40">
                            ${state.mobileOpname.busy ? 'Menghapus...' : 'Ya, Hapus & Pulihkan'}
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    function renderMobileOpnameView() {
        const S = global.AccountingStore;
        if (!S || typeof S.getFundOpnameAccounts !== 'function') {
            return `<div class="mx-2.5 bg-white border border-slate-200 rounded-2xl p-4 text-xs text-red-700">Modul Stock Opname Saldo belum termuat.</div>`;
        }
        ensureMobileOpnameSession(false);
        const m = state.mobileOpname;
        const histList = S.getFundOpnameHistory ? S.getFundOpnameHistory() : [];
        const canSave = canExecuteOpnameAdjustment();
        const editingRec = getMobileEditingRecord();
        const isEditMode = Boolean(editingRec);

        if (m.subTab === 'riwayat') {
            const q = String(m.historySearch || '').trim().toLowerCase();
            const filtered = histList.filter(rec => {
                if (!q) return true;
                const head = `${rec.refNo || rec.id} ${rec.journalRef || ''} ${rec.user || ''} ${rec.date || ''}`.toLowerCase();
                if (head.includes(q)) return true;
                return (rec.lines || []).some(l => `${l.accountCode} ${l.accountName} ${l.note || ''}`.toLowerCase().includes(q));
            });

            return `
                <div class="px-4 pt-3.5 space-y-3 pb-6">
                    <div class="grid grid-cols-2 gap-2 bg-white border border-slate-200 p-1 rounded-xl shadow-sm">
                        <button type="button" onclick="PpobTransferModule.setMobileOpnameSubTab('lembar')"
                            class="min-h-[40px] rounded-lg text-xs font-bold text-slate-600">
                            Lembar Kerja${isEditMode ? ' (Edit)' : ''}
                        </button>
                        <button type="button" onclick="PpobTransferModule.setMobileOpnameSubTab('riwayat')"
                            class="min-h-[40px] rounded-lg text-xs font-bold bg-[#113f22] text-white">
                            Riwayat (${histList.length})
                        </button>
                    </div>

                    <input type="text" value="${escHtml(m.historySearch)}"
                        oninput="PpobTransferModule.setMobileOpnameHistorySearch(this.value)"
                        placeholder="Cari No. OPD / Akun / Petugas..."
                        class="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs outline-none focus:border-[#113f22]">

                    <div class="space-y-2.5">
                        ${filtered.length ? filtered.map(rec => {
                            const sum = rec.summary || {};
                            const net = Number(sum.netDifference) || 0;
                            const netCls = net < 0 ? 'text-red-700' : (net > 0 ? 'text-emerald-700' : 'text-[#113f22]');
                            const netStr = net < 0 ? `-Rp ${fmtComma(Math.abs(net))}` : (net > 0 ? `+Rp ${fmtComma(net)}` : 'Rp 0');
                            return `
                                <div class="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2">
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="font-mono font-bold text-xs text-[#113f22]">${escHtml(rec.refNo || rec.id)}</span>
                                        <span class="text-[11px] text-slate-500 font-mono">${escHtml(formatDateTimeDisplay(rec.dateTime || rec.date))}</span>
                                    </div>
                                    <div class="flex justify-between text-xs text-slate-600">
                                        <span>Petugas: <b>${escHtml(rec.user || '-')}</b></span>
                                        <span>Akun: <b>${Number(sum.adjustedCount) || (rec.lines || []).length}</b></span>
                                    </div>
                                    <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                                        <div>
                                            <div class="text-[11px] text-slate-500">Total Aktual</div>
                                            <div class="font-mono tabular-nums font-bold text-slate-800">Rp ${fmtComma(sum.totalActualBalance || 0)}</div>
                                        </div>
                                        <div class="text-right">
                                            <div class="text-[11px] text-slate-500">Selisih Bersih</div>
                                            <div class="font-mono tabular-nums font-bold ${netCls}">${netStr}</div>
                                        </div>
                                    </div>
                                    <div class="grid ${canSave ? 'grid-cols-5' : 'grid-cols-3'} gap-1.5 pt-1">
                                        <button type="button" onclick="PpobTransferModule.openMobileOpnameDetail('${escHtml(rec.id)}')"
                                            class="min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 text-[11px] font-bold text-slate-800">Detail</button>
                                        ${canSave ? `
                                            <button type="button" onclick="PpobTransferModule.startMobileOpnameEdit('${escHtml(rec.id)}')"
                                                class="min-h-[40px] rounded-xl border border-amber-300 bg-amber-50 text-[11px] font-bold text-amber-900">Edit</button>
                                            <button type="button" onclick="PpobTransferModule.requestMobileOpnameDelete('${escHtml(rec.id)}')"
                                                class="min-h-[40px] rounded-xl border border-red-300 bg-red-50 text-[11px] font-bold text-red-700">Hapus</button>
                                        ` : ''}
                                        <button type="button" onclick="AkuntansiOpnameDana && AkuntansiOpnameDana.printRecordPdf('${escHtml(rec.id)}')"
                                            class="min-h-[40px] rounded-xl border border-emerald-200 bg-emerald-50 text-[11px] font-bold text-[#113f22]">Cetak</button>
                                        <button type="button" onclick="AkuntansiOpnameDana && AkuntansiOpnameDana.downloadRecordPdf('${escHtml(rec.id)}')"
                                            class="min-h-[40px] rounded-xl border border-emerald-200 bg-emerald-50 text-[11px] font-bold text-[#113f22]">PDF</button>
                                    </div>
                                </div>
                            `;
                        }).join('') : `
                            <div class="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
                                Belum ada riwayat Opname Sumber Dana.
                            </div>
                        `}
                    </div>
                </div>
                ${renderMobileOpnameEditWarningModal()}
                ${renderMobileOpnameDetailModal()}
                ${renderMobileOpnameDeleteModal()}
            `;
        }

        const visibleAccounts = getMobileOpnameAccounts();
        const allAccounts = S.getFundOpnameAccounts();
        const visTotals = computeMobileOpnameTotals(visibleAccounts);
        const allTotals = computeMobileOpnameTotals(allAccounts);
        const net = allTotals.netDifference;
        const netClass = allTotals.checkedCount === 0
            ? 'text-slate-500'
            : (net < 0 ? 'text-red-700' : (net > 0 ? 'text-emerald-700' : 'text-[#113f22]'));
        const netLabel = allTotals.checkedCount === 0
            ? 'Rp 0'
            : (net < 0 ? `-Rp ${fmtComma(Math.abs(net))} (Tekor)` : (net > 0 ? `+Rp ${fmtComma(net)} (Lebih)` : 'Rp 0 (Sesuai)'));

        return `
            <div class="px-4 pt-3.5 space-y-3 pb-6">
                <!-- Sub-tab Lembar Kerja / Riwayat -->
                <div class="grid grid-cols-2 gap-2 bg-white border border-slate-200 p-1 rounded-xl shadow-sm">
                    <button type="button" onclick="PpobTransferModule.setMobileOpnameSubTab('lembar')"
                        class="min-h-[40px] rounded-lg text-xs font-bold bg-[#113f22] text-white">
                        Lembar Kerja${isEditMode ? ' (Edit)' : ''}
                    </button>
                    <button type="button" onclick="PpobTransferModule.setMobileOpnameSubTab('riwayat')"
                        class="min-h-[40px] rounded-lg text-xs font-bold text-slate-600">
                        Riwayat (${histList.length})
                    </button>
                </div>

                ${isEditMode ? `
                    <div class="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-xs text-amber-950 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="font-bold"><i class="fas fa-lock mr-1 text-amber-700"></i>Mode Edit: ${escHtml(editingRec.refNo || editingRec.id)}</div>
                            <div class="text-[11px] text-amber-900">Saldo Sistem terkunci pada snapshot historis dokumen ini. Jurnal &amp; saldo bergeser secara kronologis.</div>
                        </div>
                        <button type="button" onclick="PpobTransferModule.cancelMobileOpnameEdit()"
                            class="shrink-0 min-h-[36px] px-3 rounded-xl border border-amber-400 bg-white text-amber-900 font-bold text-[11px]">
                            Batal
                        </button>
                    </div>
                ` : ''}

                <!-- Sesi & Pencarian -->
                <div class="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2.5">
                    <div class="grid grid-cols-2 gap-2">
                        <div>
                            <label class="block text-[11px] font-semibold text-slate-500 mb-1">Tanggal &amp; Jam</label>
                            <input type="datetime-local" value="${escHtml(m.dateTime)}"
                                oninput="PpobTransferModule.syncMobileOpnameDateTimeDraft(this.value)"
                                onchange="PpobTransferModule.setMobileOpnameDateTime(this.value)"
                                class="w-full min-h-[40px] px-2 rounded-xl border border-slate-300 bg-slate-50 text-[11px] font-mono outline-none">
                        </div>
                        <div>
                            <label class="block text-[11px] font-semibold text-slate-500 mb-1">No. Referensi ${isEditMode ? '(Terkunci)' : ''}</label>
                            <input type="text" value="${escHtml(m.refNo)}"
                                ${isEditMode ? 'readonly' : 'oninput="PpobTransferModule.setMobileOpnameRef(this.value)"'}
                                class="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-300 ${isEditMode ? 'bg-slate-100 text-slate-600' : 'bg-slate-50 text-[#113f22]'} text-xs font-mono font-bold outline-none">
                        </div>
                    </div>

                    <div class="flex items-center gap-1.5">
                        <input type="text" value="${escHtml(m.search)}"
                            oninput="PpobTransferModule.setMobileOpnameSearch(this.value)"
                            placeholder="Cari akun (Kas, BRI, BCA, Server...)"
                            class="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs outline-none focus:border-[#113f22]">
                        <button type="button" onclick="PpobTransferModule.refreshMobileOpnameBalances()" title="Muat ulang saldo sistem"
                            class="min-w-[42px] min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 text-slate-700 flex items-center justify-center">
                            <i class="fas fa-sync-alt"></i>
                        </button>
                        <button type="button" onclick="PpobTransferModule.clearMobileOpnameDrafts()" title="Reset input"
                            class="min-w-[42px] min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 text-slate-700 flex items-center justify-center">
                            <i class="fas fa-eraser"></i>
                        </button>
                    </div>

                    <!-- Filter Kategori -->
                    <div class="grid grid-cols-4 gap-1.5 pt-1">
                        ${OPNAME_CATEGORIES.map(cat => {
                            const active = m.categoryFilter === cat.id;
                            return `
                                <button type="button" onclick="PpobTransferModule.setMobileOpnameCategory('${cat.id}')"
                                    class="min-h-[38px] px-1.5 rounded-xl text-[11px] font-bold border transition ${active
                                        ? 'bg-[#113f22] text-white border-[#113f22]'
                                        : 'bg-slate-50 text-slate-700 border-slate-200'}">
                                    ${escHtml(cat.label)}
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>

                <!-- Ringkasan Opname -->
                <div class="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2">
                    <div class="grid grid-cols-2 gap-2 text-xs">
                        <div>
                            <div class="text-[11px] text-slate-500">Total Saldo Sistem</div>
                            <div id="ppob-mob-opd-sys" class="font-mono tabular-nums font-bold text-sm text-[#113f22] mt-0.5">
                                Rp ${fmtComma(visTotals.totalSystemAll)}
                            </div>
                        </div>
                        <div class="text-right">
                            <div class="text-[11px] text-slate-500">Total Saldo Aktual</div>
                            <div id="ppob-mob-opd-act" class="font-mono tabular-nums font-bold text-sm text-slate-900 mt-0.5">
                                ${allTotals.checkedCount > 0 ? `Rp ${fmtComma(visTotals.totalActualChecked)}` : 'Rp 0'}
                            </div>
                        </div>
                    </div>
                    <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                        <span class="text-slate-600 font-semibold">Selisih Bersih</span>
                        <span id="ppob-mob-opd-diff" class="font-mono tabular-nums font-bold text-sm ${netClass}">${netLabel}</span>
                    </div>
                    <div id="ppob-mob-opd-meta" class="text-[11px] text-slate-500">
                        ${allTotals.checkedCount} akun diisi &middot; ${allTotals.adjustedCount} akun berselisih
                    </div>
                </div>

                <!-- Daftar Kartu Akun Opname -->
                <div id="ppob-mob-opd-cards" class="space-y-2.5">
                    ${renderMobileOpnameCardsHtml()}
                </div>

                <!-- Tombol Simpan & Sesuaikan Saldo -->
                <button type="button" onclick="PpobTransferModule.requestMobileOpnameSave()"
                    ${canSave ? '' : 'disabled'}
                    class="w-full min-h-[48px] rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm ${canSave
                        ? 'bg-[#113f22] text-white'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'}">
                    <i class="fas fa-save text-amber-300"></i>
                    <span>${isEditMode ? 'Simpan Perubahan Opname' : 'Simpan &amp; Sesuaikan Saldo'}</span>
                </button>
            </div>
            ${renderMobileOpnameConfirmModal()}
            ${renderMobileOpnameEditWarningModal()}
            ${renderMobileOpnameDetailModal()}
            ${renderMobileOpnameDeleteModal()}
        `;
    }

    // ==================== DESKTOP EXCEL TABLE (>= 768px / md+) ====================

    function renderDesktopRowHtml(r, no, opts = {}) {
        const showDateCol = Boolean(opts.showDateCol);
        const safeKey = escHtml(r.rowKey);
        const wallets = opts.wallets || getBankEwalletOptions();
        const allWallets = opts.allWallets || getAllCashBankWallets();
        const isUnlocked = Boolean(state.unlockedRows[r.rowKey]);

        const dateCellHtml = showDateCol ? `
            <td class="px-2 py-1 text-[11px] text-slate-700 border-r border-slate-200 whitespace-nowrap">
                <div class="font-semibold text-slate-800">${escHtml(formatShortDateId(r.trx?.date))}</div>
                <div class="font-mono text-[10px] text-slate-500">${escHtml(formatTimeHHMM(r.trx?.date))}</div>
            </td>
        ` : '';

        if (r.isLegacy) {
            return `
                <tr data-ppob-row="${safeKey}" class="bg-amber-50/50 hover:bg-amber-50 text-[11.5px] border-b border-slate-200">
                    <td class="px-1.5 py-1.5 text-center font-mono text-slate-500 border-r border-slate-200">${no}</td>
                    ${dateCellHtml}
                    <td class="px-2 py-1.5 text-slate-700 border-r border-slate-200 truncate" title="${escHtml(getWalletLabel(r.bankWalletId))}">${escHtml(getWalletLabel(r.bankWalletId))} <span class="text-[10px] text-amber-700 font-semibold">(Lama)</span></td>
                    <td class="px-2 py-1.5 text-slate-700 border-r border-slate-200 truncate">${escHtml(r.transaksiType || r.serviceLabel)}</td>
                    <td class="px-2 py-1.5 text-slate-600 border-r border-slate-200 truncate" title="${escHtml(r.keterangan || r.serviceLabel)}">${escHtml(r.keterangan || r.serviceLabel || '-')}</td>
                    <td class="px-2 py-1.5 text-right font-mono tabular-nums text-slate-700 border-r border-slate-200">${fmtRp(r.nominal)}</td>
                    <td class="px-2 py-1.5 text-right font-mono tabular-nums font-bold text-emerald-700 border-r border-slate-200">${fmtRp(r.jasa)}</td>
                    <td class="px-1 py-1 text-center whitespace-nowrap">
                        <div class="inline-flex items-center justify-center gap-1">
                            <button type="button" data-ppob-action="print" onclick="PpobTransferModule.printRowReceipt('${safeKey}')" title="Cetak Struk"
                                class="w-7 h-7 inline-flex items-center justify-center rounded border border-slate-300 bg-white hover:bg-emerald-50 text-[#18492b] text-[11px]"><i class="fas fa-print"></i></button>
                            <button type="button" data-ppob-action="edit" disabled title="Riwayat lama tidak dapat diedit"
                                class="w-7 h-7 inline-flex items-center justify-center rounded border border-slate-200 bg-slate-100 text-slate-300 text-[11px] cursor-not-allowed"><i class="fas fa-pen"></i></button>
                            <button type="button" data-ppob-action="delete" onclick="PpobTransferModule.requestDeleteRow('${safeKey}')" title="Hapus Baris"
                                class="w-7 h-7 inline-flex items-center justify-center rounded border border-red-200 bg-white hover:bg-red-50 text-red-600 text-[11px]"><i class="fas fa-trash-alt"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        }

        const rowWallets = wallets.slice();
        if (r.bankWalletId && !rowWallets.some(w => w.id === r.bankWalletId)) {
            const extra = allWallets.find(w => w.id === r.bankWalletId);
            if (extra) rowWallets.push(extra);
            else rowWallets.push({ id: r.bankWalletId, code: '', name: r.trx?.ppob?.bankName || r.bankWalletId });
        }

        const bankOptionsHtml = rowWallets.length
            ? rowWallets.map(w => {
                const label = w.code ? `${w.code} - ${w.name}` : w.name;
                return `<option value="${escHtml(w.id)}" ${w.id === r.bankWalletId ? 'selected' : ''}>${escHtml(label)}</option>`;
            }).join('')
            : `<option value="">-- Belum ada akun Bank --</option>`;

        const currentTransaksi = DESKTOP_TRANSAKSI_OPTIONS.includes(r.transaksiType)
            ? r.transaksiType
            : DESKTOP_TRANSAKSI_OPTIONS[0];
        const transaksiOptionsHtml = DESKTOP_TRANSAKSI_OPTIONS.map(opt =>
            `<option value="${escHtml(opt)}" ${opt === currentTransaksi ? 'selected' : ''}>${escHtml(opt)}</option>`
        ).join('');

        const nomText = r.nominal > 0 ? fmtLiveDigits(String(r.nominal)) : '';
        const jasaText = r.jasa > 0 ? fmtLiveDigits(String(r.jasa)) : '';
        const ketText = String(r.keterangan || '');
        const bankLocked = !isUnlocked;
        const fieldsLocked = r.isSaved && !isUnlocked;

        const rowBg = !r.isSaved
            ? 'bg-sky-50/40 hover:bg-sky-50/70'
            : (isUnlocked ? 'bg-amber-50/50' : 'bg-white hover:bg-emerald-50/35');

        const bankTitle = getWalletDisplayWithCode(r.bankWalletId, r.trx?.ppob?.bankName);
        const bankSelectClass = bankLocked
            ? 'w-full h-7 px-1.5 text-[11px] bg-slate-100/80 border border-slate-200/80 rounded text-slate-700 cursor-not-allowed truncate'
            : 'w-full h-7 px-1.5 text-[11px] bg-white border border-amber-400 focus:border-[#18492b] rounded outline-none text-slate-900 truncate';

        const fieldSelectClass = fieldsLocked
            ? 'w-full h-7 px-1.5 text-[11.5px] bg-transparent border border-transparent rounded text-slate-800 cursor-default truncate appearance-none'
            : 'w-full h-7 px-1.5 text-[11.5px] bg-white border border-slate-300/80 focus:border-[#18492b] rounded outline-none text-slate-900 truncate';

        const ketInputClass = fieldsLocked
            ? 'w-full h-7 px-2 text-[11.5px] bg-transparent border border-transparent rounded text-slate-700 cursor-default truncate'
            : 'w-full h-7 px-2 text-[11.5px] bg-white border border-slate-300/80 focus:border-[#18492b] rounded outline-none text-slate-900 placeholder:text-slate-400';

        const moneyInputClass = fieldsLocked
            ? 'w-full h-7 px-2 text-right font-mono tabular-nums text-[11.5px] bg-transparent border border-transparent rounded text-slate-800 cursor-default'
            : 'w-full h-7 px-2 text-right font-mono tabular-nums text-[11.5px] bg-white border border-slate-300/80 focus:border-[#18492b] rounded outline-none text-slate-900';

        const jasaInputClass = fieldsLocked
            ? 'w-full h-7 px-2 text-right font-mono tabular-nums text-[11.5px] font-bold bg-transparent border border-transparent rounded text-[#14532d] cursor-default'
            : 'w-full h-7 px-2 text-right font-mono tabular-nums text-[11.5px] font-bold bg-white border border-slate-300/80 focus:border-[#18492b] rounded outline-none text-[#14532d]';

        const editBtnClass = isUnlocked
            ? 'w-7 h-7 inline-flex items-center justify-center rounded border border-amber-500 bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px]'
            : 'w-7 h-7 inline-flex items-center justify-center rounded border border-slate-300 bg-white hover:bg-amber-50 text-amber-700 text-[11px]';
        const editBtnTitle = r.isSaved
            ? (isUnlocked ? 'Simpan & Kunci Baris' : 'Edit / Buka Kunci Baris')
            : (isUnlocked ? 'Kunci Sumber Dana Default' : 'Edit / Buka Kunci Sumber Dana');

        return `
            <tr data-ppob-row="${safeKey}" class="${rowBg} border-b border-slate-200 transition-colors">
                <td class="px-1.5 py-1 text-center font-mono text-[11px] font-semibold text-slate-600 border-r border-slate-200 select-none">
                    ${no}
                </td>
                ${dateCellHtml}
                <td class="p-1 border-r border-slate-200">
                    <div class="relative flex items-center" title="${escHtml(bankTitle)}">
                        <select data-ppob-col="bank" ${bankLocked ? 'disabled' : ''}
                            onchange="PpobTransferModule.onSelectChange('${safeKey}', 'bank', this.value)"
                            onkeydown="PpobTransferModule.handleCellKeyDown(event, '${safeKey}', 'bank')"
                            class="${bankSelectClass}">
                            ${bankOptionsHtml}
                        </select>
                    </div>
                </td>
                <td class="p-1 border-r border-slate-200">
                    <select data-ppob-col="transaksi" ${fieldsLocked ? 'disabled' : ''}
                        onchange="PpobTransferModule.onSelectChange('${safeKey}', 'transaksi', this.value)"
                        onkeydown="PpobTransferModule.handleCellKeyDown(event, '${safeKey}', 'transaksi')"
                        class="${fieldSelectClass}">
                        ${transaksiOptionsHtml}
                    </select>
                </td>
                <td class="p-1 border-r border-slate-200">
                    <input type="text" data-ppob-col="keterangan" ${fieldsLocked ? 'disabled' : ''}
                        value="${escHtml(ketText)}" placeholder="${fieldsLocked ? '' : 'Catatan (opsional)...'}"
                        oninput="PpobTransferModule.onTextInput(this, '${safeKey}', 'keterangan')"
                        onkeydown="PpobTransferModule.handleCellKeyDown(event, '${safeKey}', 'keterangan')"
                        class="${ketInputClass}">
                </td>
                <td class="p-1 border-r border-slate-200">
                    <input type="text" inputmode="numeric" data-ppob-col="nominal" ${fieldsLocked ? 'disabled' : ''}
                        value="${escHtml(nomText)}" placeholder="0"
                        oninput="PpobTransferModule.onMoneyInput(this, '${safeKey}', 'nominal')"
                        onkeydown="PpobTransferModule.handleCellKeyDown(event, '${safeKey}', 'nominal')"
                        onfocus="this.select()"
                        class="${moneyInputClass}">
                </td>
                <td class="p-1 border-r border-slate-200">
                    <input type="text" inputmode="numeric" data-ppob-col="jasa" ${fieldsLocked ? 'disabled' : ''}
                        value="${escHtml(jasaText)}" placeholder="0"
                        oninput="PpobTransferModule.onMoneyInput(this, '${safeKey}', 'jasa')"
                        onkeydown="PpobTransferModule.handleCellKeyDown(event, '${safeKey}', 'jasa')"
                        onfocus="this.select()"
                        class="${jasaInputClass}">
                </td>
                <td class="px-1 py-1 text-center whitespace-nowrap">
                    <div class="inline-flex items-center justify-center gap-1">
                        <button type="button" data-ppob-action="print"
                            onclick="PpobTransferModule.printRowReceipt('${safeKey}')"
                            title="Cetak Struk 58mm"
                            class="w-7 h-7 inline-flex items-center justify-center rounded border border-slate-300 bg-white hover:bg-emerald-50 text-[#18492b] text-[11px]">
                            <i class="fas fa-print"></i>
                        </button>
                        <button type="button" data-ppob-action="edit"
                            onclick="PpobTransferModule.toggleEditRow('${safeKey}')"
                            title="${escHtml(editBtnTitle)}"
                            class="${editBtnClass}">
                            <i class="fas fa-pen"></i>
                        </button>
                        <button type="button" data-ppob-action="delete"
                            onclick="PpobTransferModule.requestDeleteRow('${safeKey}')"
                            title="Hapus Baris"
                            class="w-7 h-7 inline-flex items-center justify-center rounded border border-red-200 bg-white hover:bg-red-50 text-red-600 text-[11px]">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }

    function renderJasaPage() {
        const wallets = getBankEwalletOptions();
        const allWallets = getAllCashBankWallets();
        const rows = getAllDisplayRows();
        const totals = computeTotals(rows);
        const kasCtx = getDefaultKasContext();
        const todayIso = toLocalIsoDay('');
        const isToday = state.filterDate === todayIso;

        const bodyHtml = rows.map((r, idx) => renderDesktopRowHtml(r, idx + 1, {
            showDateCol: false,
            wallets,
            allWallets
        })).join('');

        return `
            <div class="bg-white border border-slate-300 rounded shadow-sm overflow-hidden">
                <!-- Toolbar Header -->
                <div class="bg-[#18492b] text-white px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                        <i class="fas fa-table text-amber-300"></i>
                        <div>
                            <h2 class="font-bold text-[13px] leading-tight">Jasa Transfer &amp; PPOB</h2>
                            <p class="text-[10.5px] text-emerald-100/90">
                                Jurnal Otomatis Jasa: Debit <b class="font-mono text-amber-200">${escHtml(kasCtx.kasCode)}</b> (${escHtml(kasCtx.kasName)}) &rarr; Kredit <b class="font-mono text-amber-200">${escHtml(kasCtx.revCode)}</b> (${escHtml(kasCtx.revName)})
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 text-[11.5px]">
                        <label class="flex items-center gap-1.5 bg-[#133b22] border border-emerald-700/60 rounded px-2 py-1">
                            <span class="text-emerald-100 font-semibold">Tanggal:</span>
                            <input type="date" id="ppob-filter-date" value="${escHtml(state.filterDate)}"
                                onchange="PpobTransferModule.setFilterDate(this.value)"
                                class="bg-white text-slate-900 rounded px-1.5 py-0.5 text-[11px] font-semibold outline-none">
                        </label>
                        ${!isToday ? `
                            <button type="button" onclick="PpobTransferModule.setFilterDate('${todayIso}')"
                                class="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white font-semibold border border-white/20">
                                Hari Ini
                            </button>
                        ` : ''}
                        <button type="button" onclick="PpobTransferModule.addRow()"
                            class="px-3 py-1.5 rounded bg-[#fbbf24] hover:bg-[#f59e0b] text-[#14532d] font-bold flex items-center gap-1.5 shadow-sm">
                            <i class="fas fa-plus"></i>
                            <span>Tambah Baris</span>
                        </button>
                    </div>
                </div>

                <!-- Tabel Desktop Muat 1 Layar Tanpa Horizontal Scroll -->
                <div class="w-full overflow-x-hidden">
                    <table class="w-full table-fixed border-collapse text-left">
                        <thead>
                            <tr class="bg-[#e8f0eb] text-[#14532d] border-b border-slate-300 text-[11px] font-bold">
                                <th class="px-1.5 py-2 text-center w-10 border-r border-slate-300">No</th>
                                <th class="px-2 py-2 w-[165px] lg:w-[190px] border-r border-slate-300 truncate" title="Sumber Dana (Default: Rekening Agen BRILink)">Sumber Dana (Default)</th>
                                <th class="px-2 py-2 w-[118px] lg:w-[132px] border-r border-slate-300">Transaksi</th>
                                <th class="px-2 py-2 border-r border-slate-300">Keterangan</th>
                                <th class="px-2 py-2 text-right w-[112px] lg:w-[132px] border-r border-slate-300">Nominal (Rp)</th>
                                <th class="px-2 py-2 text-right w-[100px] lg:w-[118px] border-r border-slate-300">Jasa (Rp)</th>
                                <th class="px-1.5 py-2 text-center w-[104px]">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bodyHtml}
                        </tbody>
                        <tfoot>
                            <tr class="bg-[#f1f5f9] border-t-2 border-slate-300 font-bold text-[12px] text-slate-900">
                                <td colspan="4" class="px-3 py-2 text-right border-r border-slate-300 uppercase tracking-wide text-[11px] text-slate-600">
                                    Total Transaksi (${escHtml(state.filterDate)})
                                </td>
                                <td id="ppob-foot-nominal" class="px-2 py-2 text-right font-mono tabular-nums border-r border-slate-300 text-slate-800">
                                    Rp ${fmtRp(totals.nominal)}
                                </td>
                                <td id="ppob-foot-jasa" class="px-2 py-2 text-right font-mono tabular-nums border-r border-slate-300 text-[#14532d]">
                                    Rp ${fmtRp(totals.jasa)}
                                </td>
                                <td class="px-1.5 py-2 text-center text-[10.5px] text-slate-500 font-normal">
                                    <span title="Tekan Enter untuk berpindah kolom">Enter &rarr;</span>
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                <div class="bg-slate-50 border-t border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-[10.5px] text-slate-600">
                    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
                        <span><i class="fas fa-keyboard mr-1 text-[#18492b]"></i>Navigasi: tekan <b>Enter</b> (Transaksi &rarr; Keterangan &rarr; Nominal &rarr; Jasa &rarr; tambah baris). Klik ikon <b>Edit (pensil)</b> untuk membuka kunci baris.</span>
                        <span class="text-slate-500">Kontrol saldo fisik Bank/E-Wallet dikelola di <b>Stock Opname Saldo</b>.</span>
                    </div>
                    <button type="button" data-ppob-action="save-all"
                        onclick="PpobTransferModule.saveAllPendingDesktop()"
                        class="px-4 py-1.5 rounded bg-[#18492b] hover:bg-[#133b22] active:scale-[0.99] text-white font-bold text-[11.5px] shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition">
                        <span>&#10003;</span>
                        <span>Simpan Transaksi</span>
                    </button>
                </div>
            </div>
        `;
    }

    // ==================== RIWAYAT TRANSAKSI (HARI SEBELUMNYA - DESKTOP) ====================

    function setRiwayatPreset(preset) {
        const p = String(preset || 'all_prev');
        state.riwayatPreset = p;
        if (p === 'yesterday') {
            state.riwayatDate = shiftIsoDay(toLocalIsoDay(''), -1);
        } else if (p !== 'date') {
            state.riwayatDate = '';
        }
        render();
    }

    function setRiwayatDate(dateVal) {
        const clean = String(dateVal || '').trim();
        if (clean) {
            state.riwayatPreset = 'date';
            state.riwayatDate = toLocalIsoDay(clean);
        } else {
            state.riwayatPreset = 'all_prev';
            state.riwayatDate = '';
        }
        render();
    }

    function renderRiwayatRowsAndFooterHtml() {
        const wallets = getBankEwalletOptions();
        const allWallets = getAllCashBankWallets();
        const trxs = getFilteredRiwayatTransactions();
        const rows = trxs.map(buildRowModel);
        const totals = computeTotals(rows);

        const bodyHtml = rows.length
            ? rows.map((r, idx) => renderDesktopRowHtml(r, idx + 1, {
                showDateCol: true,
                wallets,
                allWallets
            })).join('')
            : `
                <tr>
                    <td colspan="8" class="px-4 py-8 text-center text-xs text-slate-500 bg-white">
                        Tidak ada riwayat transaksi PPOB yang sesuai dengan filter tanggal/pencarian.
                    </td>
                </tr>
            `;

        return { bodyHtml, rows, totals };
    }

    function setRiwayatSearch(val) {
        state.riwayatSearch = String(val ?? '');
        const tbody = document.getElementById('ppob-riwayat-tbody');
        const countEl = document.getElementById('ppob-riwayat-count');
        const nomEl = document.getElementById('ppob-riwayat-foot-nominal');
        const jasaEl = document.getElementById('ppob-riwayat-foot-jasa');
        if (tbody) {
            const { bodyHtml, rows, totals } = renderRiwayatRowsAndFooterHtml();
            tbody.innerHTML = bodyHtml;
            if (countEl) countEl.textContent = `${rows.length} transaksi`;
            if (nomEl) nomEl.textContent = `Rp ${fmtRp(totals.nominal)}`;
            if (jasaEl) jasaEl.textContent = `Rp ${fmtRp(totals.jasa)}`;
        } else {
            render();
        }
    }

    function renderRiwayatPage() {
        const { bodyHtml, rows, totals } = renderRiwayatRowsAndFooterHtml();
        const todayIso = toLocalIsoDay('');
        const maxPrevIso = shiftIsoDay(todayIso, -1);
        const hasUnlocked = Object.keys(state.unlockedRows || {}).some(k => state.unlockedRows[k]);

        const presetBtnClass = (active) => active
            ? 'px-2.5 py-1 rounded bg-[#fbbf24] text-[#14532d] font-bold shadow-sm'
            : 'px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white font-semibold border border-white/20';

        return `
            <div class="bg-white border border-slate-300 rounded shadow-sm overflow-hidden">
                <!-- Toolbar Header -->
                <div class="bg-[#18492b] text-white px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                        <i class="fas fa-history text-amber-300"></i>
                        <div>
                            <h2 class="font-bold text-[13px] leading-tight">Riwayat Transaksi PPOB (Hari Sebelumnya)</h2>
                            <p class="text-[10.5px] text-emerald-100/90">
                                Lihat, filter berdasarkan tanggal, cetak ulang struk, serta edit atau hapus riwayat transaksi hari sebelumnya.
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <button type="button" onclick="PpobTransferModule.setRiwayatPreset('all_prev')"
                            class="${presetBtnClass(state.riwayatPreset === 'all_prev')}">
                            Semua Sebelumnya
                        </button>
                        <button type="button" onclick="PpobTransferModule.setRiwayatPreset('yesterday')"
                            class="${presetBtnClass(state.riwayatPreset === 'yesterday')}">
                            Kemarin
                        </button>
                        <button type="button" onclick="PpobTransferModule.setRiwayatPreset('7days')"
                            class="${presetBtnClass(state.riwayatPreset === '7days')}">
                            7 Hari Terakhir
                        </button>
                        <label class="flex items-center gap-1.5 bg-[#133b22] border border-emerald-700/60 rounded px-2 py-1">
                            <span class="text-emerald-100 font-semibold">Tanggal:</span>
                            <input type="date" id="ppob-riwayat-date" max="${escHtml(todayIso)}" value="${escHtml(state.riwayatDate)}"
                                onchange="PpobTransferModule.setRiwayatDate(this.value)"
                                class="bg-white text-slate-900 rounded px-1.5 py-0.5 text-[11px] font-semibold outline-none">
                        </label>
                        <input type="text" id="ppob-riwayat-search" value="${escHtml(state.riwayatSearch)}"
                            oninput="PpobTransferModule.setRiwayatSearch(this.value)"
                            placeholder="Cari keterangan / sumber dana..."
                            class="bg-white text-slate-900 placeholder:text-slate-400 rounded px-2.5 py-1 text-[11px] w-44 lg:w-52 outline-none">
                    </div>
                </div>

                <!-- Tabel Riwayat Transaksi Desktop -->
                <div class="w-full overflow-x-hidden">
                    <table class="w-full table-fixed border-collapse text-left">
                        <thead>
                            <tr class="bg-[#e8f0eb] text-[#14532d] border-b border-slate-300 text-[11px] font-bold">
                                <th class="px-1.5 py-2 text-center w-10 border-r border-slate-300">No</th>
                                <th class="px-2 py-2 w-[108px] lg:w-[118px] border-r border-slate-300">Tanggal</th>
                                <th class="px-2 py-2 w-[155px] lg:w-[175px] border-r border-slate-300 truncate" title="Sumber Dana">Sumber Dana</th>
                                <th class="px-2 py-2 w-[112px] lg:w-[126px] border-r border-slate-300">Transaksi</th>
                                <th class="px-2 py-2 border-r border-slate-300">Keterangan</th>
                                <th class="px-2 py-2 text-right w-[110px] lg:w-[124px] border-r border-slate-300">Nominal (Rp)</th>
                                <th class="px-2 py-2 text-right w-[96px] lg:w-[110px] border-r border-slate-300">Jasa (Rp)</th>
                                <th class="px-1.5 py-2 text-center w-[104px]">Aksi</th>
                            </tr>
                        </thead>
                        <tbody id="ppob-riwayat-tbody">
                            ${bodyHtml}
                        </tbody>
                        <tfoot>
                            <tr class="bg-[#f1f5f9] border-t-2 border-slate-300 font-bold text-[12px] text-slate-900">
                                <td colspan="5" class="px-3 py-2 text-right border-r border-slate-300 uppercase tracking-wide text-[11px] text-slate-600">
                                    Total Riwayat (<span id="ppob-riwayat-count">${rows.length} transaksi</span>)
                                </td>
                                <td id="ppob-riwayat-foot-nominal" class="px-2 py-2 text-right font-mono tabular-nums border-r border-slate-300 text-slate-800">
                                    Rp ${fmtRp(totals.nominal)}
                                </td>
                                <td id="ppob-riwayat-foot-jasa" class="px-2 py-2 text-right font-mono tabular-nums border-r border-slate-300 text-[#14532d]">
                                    Rp ${fmtRp(totals.jasa)}
                                </td>
                                <td class="px-1.5 py-2 text-center text-[10.5px] text-slate-500 font-normal">
                                    &le; ${escHtml(maxPrevIso)}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                <div class="bg-slate-50 border-t border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-[10.5px] text-slate-600">
                    <span><i class="fas fa-info-circle mr-1 text-[#18492b]"></i>Klik ikon <b>Edit (pensil)</b> pada baris untuk membuka kunci, lalu klik <b>&#10003; Simpan Transaksi</b> atau ikon pensil lagi untuk mengunci &amp; sinkron jurnal.</span>
                    ${hasUnlocked ? `
                        <button type="button" data-ppob-action="save-all"
                            onclick="PpobTransferModule.saveAllPendingDesktop()"
                            class="px-4 py-1.5 rounded bg-[#18492b] hover:bg-[#133b22] text-white font-bold text-[11.5px] shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition">
                            <span>&#10003;</span>
                            <span>Simpan Transaksi</span>
                        </button>
                    ` : `
                        <button type="button" onclick="PpobTransferModule.setTab('jasa')"
                            class="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition">
                            <i class="fas fa-arrow-left text-[#18492b]"></i>
                            <span>Kembali ke Input Hari Ini</span>
                        </button>
                    `}
                </div>
            </div>
        `;
    }

    function renderOpnameSaldoDesktopPage() {
        if (global.AkuntansiModule && typeof global.AkuntansiModule.injectStyles === 'function') {
            global.AkuntansiModule.injectStyles();
        }
        if (global.AccountingStore && typeof global.AccountingStore.ensureAccountingState === 'function') {
            global.AccountingStore.ensureAccountingState();
        }
        if (global.AkuntansiOpnameDana && typeof global.AkuntansiOpnameDana.render === 'function') {
            return `<div class="ipos5-acc-root rounded border border-slate-300 overflow-hidden">${global.AkuntansiOpnameDana.render()}</div>`;
        }
        return `<div class="bg-white border border-slate-300 rounded p-4 text-xs text-red-700">Modul Stock Opname Saldo belum termuat.</div>`;
    }

    function render() {
        const root = document.getElementById('view-ppob');
        if (!root) return;
        state.initialized = true;
        const mobileMode = isMobileModeActive();

        if (state.activeTab === 'opname_saldo') {
            if (mobileMode) {
                root.innerHTML = renderMobileHeaderAndTabs() + renderMobileOpnameView();
            } else {
                root.innerHTML = renderOpnameSaldoDesktopPage();
            }
            return;
        }

        if (mobileMode) {
            root.innerHTML = renderMobileHeaderAndTabs()
                + renderMobileJasaView()
                + renderMobileBottomSheetModal()
                + renderDeleteModal();
            return;
        }

        if (state.activeTab === 'riwayat') {
            root.innerHTML = renderRiwayatPage() + renderDeleteModal();
        } else {
            root.innerHTML = renderJasaPage() + renderDeleteModal();
        }

        if (state.pendingFocus && state.pendingFocus.rowKey) {
            const pf = state.pendingFocus;
            state.pendingFocus = null;
            focusCell(pf.rowKey, pf.col || 'transaksi', pf.col === 'nominal' || pf.col === 'jasa' || pf.col === 'keterangan');
        }
    }

    function refresh() {
        const root = document.getElementById('view-ppob');
        const activeEl = document.activeElement;
        if (state.activeTab === 'opname_saldo') {
            let activeOpdId = '';
            let activeOpdAttr = '';
            let opdSelStart = null;
            let opdSelEnd = null;
            if (root && activeEl && root.contains(activeEl)) {
                if (activeEl.dataset?.ppobOpdActual) activeOpdAttr = `input[data-ppob-opd-actual="${cssEscape(activeEl.dataset.ppobOpdActual)}"]`;
                else if (activeEl.dataset?.ppobOpdNote) activeOpdAttr = `input[data-ppob-opd-note="${cssEscape(activeEl.dataset.ppobOpdNote)}"]`;
                else if (activeEl.id) activeOpdId = activeEl.id;
                try {
                    if (typeof activeEl.selectionStart === 'number') {
                        opdSelStart = activeEl.selectionStart;
                        opdSelEnd = activeEl.selectionEnd;
                    }
                } catch (_) {}
            }
            render();
            const restored = activeOpdAttr
                ? document.querySelector(activeOpdAttr)
                : (activeOpdId ? document.getElementById(activeOpdId) : null);
            if (restored) {
                try {
                    restored.focus();
                    if (opdSelStart !== null && typeof restored.setSelectionRange === 'function') {
                        restored.setSelectionRange(opdSelStart, opdSelEnd ?? opdSelStart);
                    }
                } catch (_) {}
            }
            return;
        }

        let activeRowKey = '';
        let activeCol = '';
        let activeModalElId = '';
        let selStart = null;
        let selEnd = null;
        if (!state.pendingFocus && root && activeEl && root.contains(activeEl)) {
            if (state.modal.open && activeEl.id && activeEl.closest('#ppob-mob-modal')) {
                activeModalElId = activeEl.id;
            } else {
                const tr = activeEl.closest('tr[data-ppob-row]');
                if (tr) activeRowKey = tr.getAttribute('data-ppob-row') || '';
                activeCol = activeEl.getAttribute('data-ppob-col') || '';
            }
            try {
                if (typeof activeEl.selectionStart === 'number') {
                    selStart = activeEl.selectionStart;
                    selEnd = activeEl.selectionEnd;
                }
            } catch (_) {}
        }
        render();
        if (activeModalElId) {
            const restoredModalEl = document.getElementById(activeModalElId);
            if (restoredModalEl) {
                try {
                    restoredModalEl.focus();
                    if (selStart !== null && typeof restoredModalEl.setSelectionRange === 'function') {
                        restoredModalEl.setSelectionRange(selStart, selEnd ?? selStart);
                    }
                } catch (_) {}
            }
        } else if (activeRowKey && activeCol) {
            const restored = document.querySelector(`[data-ppob-row="${cssEscape(activeRowKey)}"] [data-ppob-col="${activeCol}"]`);
            if (restored) {
                try {
                    restored.focus();
                    if (selStart !== null && typeof restored.setSelectionRange === 'function') {
                        restored.setSelectionRange(selStart, selEnd ?? selStart);
                    }
                } catch (_) {}
            }
        }
    }

    function buildThermalReceiptHtml(trx) {
        const st = global.appState?.settings || {};
        const p = trx.ppob || {};
        if (p.isGridPpob) {
            const serviceLabel = p.serviceLabel || trx.description || 'JASA TRANSFER & PPOB';
            const bankName = p.bankName || getWalletLabel(trx.sourceWallet);
            const nominal = Math.max(0, Number(p.nominal) || 0);
            const jasa = Math.max(0, Number(p.jasa ?? trx.total) || 0);
            const totalAkhir = nominal + jasa;
            return `
                <div style="width:58mm;max-width:100%;margin:0 auto;font-family:'Courier New',Courier,monospace;font-size:11px;line-height:1.35;color:#000;">
                    <div class="text-center border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                        <div class="font-bold text-xs uppercase">${escHtml(st.storeName || 'ERAPOS')}</div>
                        ${st.storeAddress ? `<div class="text-[10px]">${escHtml(st.storeAddress)}</div>` : ''}
                        ${st.storePhone ? `<div class="text-[10px]">Telp: ${escHtml(st.storePhone)}</div>` : ''}
                    </div>
                    <div class="text-center font-bold text-[11px] tracking-wide border-b border-dashed border-slate-500 pb-1 mb-1.5 uppercase">
                        ${escHtml(serviceLabel)}
                    </div>
                    <div class="text-[10px] space-y-0.5 border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                        <div class="flex justify-between gap-2"><span>No</span><span class="font-bold">${escHtml(trx.id)}</span></div>
                        <div class="flex justify-between gap-2"><span>Tgl</span><span>${typeof global.formatHistoryDateTime === 'function' ? global.formatHistoryDateTime(trx.date) : new Date(trx.date).toLocaleString('id-ID')}</span></div>
                        <div class="flex justify-between gap-2"><span>Sumber</span><span class="font-bold text-right">${escHtml(bankName)}</span></div>
                        ${p.ref ? `<div class="flex justify-between gap-2"><span>Ref/SN</span><span class="font-bold">${escHtml(p.ref)}</span></div>` : ''}
                    </div>
                    <div class="text-[11px] space-y-1 border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                        <div class="flex justify-between gap-2">
                            <span>Nominal</span>
                            <span class="font-bold">Rp ${fmtRp(nominal)}</span>
                        </div>
                        <div class="flex justify-between gap-2">
                            <span>Biaya Jasa</span>
                            <span>Rp ${fmtRp(jasa)}</span>
                        </div>
                    </div>
                    <div class="flex justify-between gap-2 font-bold text-xs border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                        <span>TOTAL BAYAR</span>
                        <span>Rp ${fmtRp(totalAkhir)}</span>
                    </div>
                    ${st.storeFooter ? `<div class="text-center text-[10px] text-slate-700">${escHtml(st.storeFooter)}</div>` : ''}
                </div>
            `;
        }

        const tabName = p.tabLabel || (trx.module === 'BRILINK' ? 'BRILINK' : 'PPOB');
        const target = p.target || trx.description || '-';
        const nominal = p.nominal !== undefined ? Number(p.nominal) : (Number(trx.modal) || Number(trx.total) || 0);
        const admin = p.admin !== undefined ? Number(p.admin) : ((Number(trx.total) || 0) - nominal);
        const totalAkhir = p.totalAkhir !== undefined ? Number(p.totalAkhir) : (nominal + admin);

        return `
            <div style="width:58mm;max-width:100%;margin:0 auto;font-family:'Courier New',Courier,monospace;font-size:11px;line-height:1.35;color:#000;">
                <div class="text-center border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                    <div class="font-bold text-xs uppercase">${escHtml(st.storeName || 'ERAPOS')}</div>
                    ${st.storeAddress ? `<div class="text-[10px]">${escHtml(st.storeAddress)}</div>` : ''}
                    ${st.storePhone ? `<div class="text-[10px]">Telp: ${escHtml(st.storePhone)}</div>` : ''}
                </div>
                <div class="text-center font-bold text-[11px] tracking-wide border-b border-dashed border-slate-500 pb-1 mb-1.5 uppercase">
                    ${escHtml(tabName)}
                </div>
                <div class="text-[10px] space-y-0.5 border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                    <div class="flex justify-between gap-2"><span>No</span><span class="font-bold">${escHtml(trx.id)}</span></div>
                    <div class="flex justify-between gap-2"><span>Tgl</span><span>${typeof global.formatHistoryDateTime === 'function' ? global.formatHistoryDateTime(trx.date) : new Date(trx.date).toLocaleString('id-ID')}</span></div>
                    <div>
                        <div class="text-slate-600">Tujuan / Ket:</div>
                        <div class="font-bold break-words">${escHtml(target)}</div>
                    </div>
                    ${p.ref ? `<div>Ref/SN: <b>${escHtml(p.ref)}</b></div>` : ''}
                </div>
                <div class="text-[11px] space-y-1 border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                    <div class="flex justify-between gap-2">
                        <span>Nominal</span>
                        <span class="font-bold">Rp ${fmtRp(nominal)}</span>
                    </div>
                    <div class="flex justify-between gap-2">
                        <span>Biaya Admin</span>
                        <span>Rp ${fmtRp(admin)}</span>
                    </div>
                </div>
                <div class="flex justify-between gap-2 font-bold text-xs border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                    <span>TOTAL AKHIR</span>
                    <span>Rp ${fmtRp(totalAkhir)}</span>
                </div>
                ${st.storeFooter ? `<div class="text-center text-[10px] text-slate-700">${escHtml(st.storeFooter)}</div>` : ''}
            </div>
        `;
    }

    function buildThermalReceiptLines(trx, cols = 32) {
        const st = global.appState?.settings || {};
        const p = trx.ppob || {};
        const L = [];
        const dash = { t: '-'.repeat(cols) };
        const wrap = typeof global.btWrap === 'function' ? global.btWrap : (txt) => [String(txt || '')];
        const twoCol = typeof global.btTwoCol === 'function' ? global.btTwoCol : (l, r) => [`${l} ${r}`];
        const push = (txt, o = {}) => wrap(txt, cols).forEach(t => L.push({ t, ...o }));

        if (p.isGridPpob) {
            const serviceLabel = p.serviceLabel || trx.description || 'JASA TRANSFER & PPOB';
            const bankName = p.bankName || getWalletLabel(trx.sourceWallet);
            const nominal = Math.max(0, Number(p.nominal) || 0);
            const jasa = Math.max(0, Number(p.jasa ?? trx.total) || 0);
            const totalAkhir = nominal + jasa;

            push(st.storeName || 'ERAPOS', { a: 'c', b: true });
            if (st.storeAddress) push(st.storeAddress, { a: 'c' });
            if (st.storePhone) push('Telp: ' + st.storePhone, { a: 'c' });
            L.push(dash);
            push(String(serviceLabel).toUpperCase(), { a: 'c', b: true });
            L.push(dash);
            push('No    : ' + trx.id);
            push('Tgl   : ' + (typeof global.formatHistoryDateTime === 'function' ? global.formatHistoryDateTime(trx.date) : new Date(trx.date).toLocaleString('id-ID')));
            push('Sumber: ' + bankName);
            if (p.ref) push('Ref/SN: ' + p.ref);
            L.push(dash);
            twoCol('Nominal', 'Rp ' + fmtRp(nominal), cols).forEach(t => L.push({ t }));
            twoCol('Biaya Jasa', 'Rp ' + fmtRp(jasa), cols).forEach(t => L.push({ t }));
            L.push(dash);
            twoCol('TOTAL BAYAR', 'Rp ' + fmtRp(totalAkhir), cols).forEach(t => L.push({ t, b: true }));
            L.push(dash);
            if (st.storeFooter) push(st.storeFooter, { a: 'c' });
            return L;
        }

        const tabName = p.tabLabel || (trx.module === 'BRILINK' ? 'BRILINK' : 'PPOB');
        const target = p.target || trx.description || '-';
        const nominal = p.nominal !== undefined ? Number(p.nominal) : (Number(trx.modal) || Number(trx.total) || 0);
        const admin = p.admin !== undefined ? Number(p.admin) : ((Number(trx.total) || 0) - nominal);
        const totalAkhir = p.totalAkhir !== undefined ? Number(p.totalAkhir) : (nominal + admin);

        push(st.storeName || 'ERAPOS', { a: 'c', b: true });
        if (st.storeAddress) push(st.storeAddress, { a: 'c' });
        if (st.storePhone) push('Telp: ' + st.storePhone, { a: 'c' });
        L.push(dash);
        push(String(tabName).toUpperCase(), { a: 'c', b: true });
        L.push(dash);
        push('No : ' + trx.id);
        push('Tgl: ' + (typeof global.formatHistoryDateTime === 'function' ? global.formatHistoryDateTime(trx.date) : new Date(trx.date).toLocaleString('id-ID')));
        push('Tujuan/Ket: ' + target);
        if (p.ref) push('Ref/SN: ' + p.ref);
        L.push(dash);
        twoCol('Nominal', 'Rp ' + fmtRp(nominal), cols).forEach(t => L.push({ t }));
        twoCol('Biaya Admin', 'Rp ' + fmtRp(admin), cols).forEach(t => L.push({ t }));
        L.push(dash);
        twoCol('TOTAL AKHIR', 'Rp ' + fmtRp(totalAkhir), cols).forEach(t => L.push({ t, b: true }));
        L.push(dash);
        if (st.storeFooter) push(st.storeFooter, { a: 'c' });
        return L;
    }

    function mapOcrServiceLabel(provider, desc) {
        const s = `${provider || ''} ${desc || ''}`.toLowerCase();
        if (s.includes('pln') || s.includes('token') || s.includes('listrik')) return 'PLN (Token / Tagihan)';
        if (s.includes('tarik')) return 'Tarik Tunai';
        if (s.includes('dana') || s.includes('ovo') || s.includes('gopay') || s.includes('shopee') || s.includes('linkaja') || s.includes('e-wallet')) return 'Topup E-Wallet';
        if (s.includes('bpjs') || s.includes('pdam') || s.includes('angsuran') || s.includes('cicilan')) return 'BPJS / PDAM / Angsuran';
        if (s.includes('pulsa') || s.includes('kuota') || s.includes('data') || s.includes('telkomsel') || s.includes('indosat') || s.includes('xl') || s.includes('axis') || s.includes('tri') || s.includes('smartfren')) return 'Pulsa & Paket Data';
        if (s.includes('transfer') || s.includes('bri') || s.includes('bca') || s.includes('bni') || s.includes('mandiri')) return 'Transfer Bank';
        return 'Jasa Lainnya';
    }

    function applyOcr({ target, desc, provider, ref, amount, margin }) {
        state.activeTab = 'jasa';
        const isMobile = isMobileModeActive();
        if (isMobile) {
            const brilink = getDefaultBrilinkWallet();
            const mapped = mapOcrServiceLabel(provider, desc);
            const category = MOBILE_SERVICE_CHIPS.includes(mapped) ? mapped : MOBILE_SERVICE_CHIPS[0];
            state.modal = {
                open: true,
                mode: 'add',
                editingId: '',
                bankWalletId: brilink.id || 'SALDO_BRILINK',
                category,
                targetNote: [provider, target, ref].filter(Boolean).join(' ').trim(),
                nominal: Math.max(0, Math.round(Number(amount) || 0)),
                jasa: Math.max(0, Math.round(Number(margin) || 0)),
                saving: false
            };
            notifyMobileBackGuard();
            render();
            return;
        }
        ensureAtLeastOneDraft();
        let draft = state.draftRows.find(d => d.nominal === 0 && d.jasa === 0);
        if (!draft) {
            draft = createBlankDraft();
            state.draftRows.push(draft);
        }
        const mappedLabel = mapOcrServiceLabel(provider, desc);
        const mappedTransaksi = normalizeDesktopTransaksi(mappedLabel);
        const ocrKet = [ref, target].filter(Boolean).join(' - ');
        draft.transaksiType = mappedTransaksi;
        draft.keterangan = ocrKet;
        draft.serviceLabel = buildServiceLabel(mappedTransaksi, ocrKet);
        draft.nominal = Math.max(0, Math.round(Number(amount) || 0));
        draft.jasa = Math.max(0, Math.round(Number(margin) || 0));
        draft.ref = ocrKet;
        state.pendingFocus = { rowKey: draft.key, col: 'jasa', selectAll: true };
        render();
    }

    function getStateSnapshot() {
        return {
            initialized: true,
            activeTab: state.activeTab,
            filterDate: state.filterDate,
            riwayatPreset: state.riwayatPreset,
            riwayatDate: state.riwayatDate,
            riwayatSearch: state.riwayatSearch,
            draftRows: state.draftRows.map(d => ({ ...d }))
        };
    }

    function restoreStateSnapshot(snap) {
        if (!snap || !snap.initialized) return false;
        state.activeTab = normalizeTabId(snap.activeTab);
        state.filterDate = snap.filterDate ? toLocalIsoDay(snap.filterDate) : toLocalIsoDay('');
        state.riwayatPreset = snap.riwayatPreset || 'all_prev';
        state.riwayatDate = snap.riwayatDate ? toLocalIsoDay(snap.riwayatDate) : '';
        state.riwayatSearch = String(snap.riwayatSearch || '');
        state.draftRows = Array.isArray(snap.draftRows) && snap.draftRows.length
            ? snap.draftRows.map(d => ({ ...d }))
            : [createBlankDraft()];
        state.unlockedRows = {};
        state.initialized = true;
        render();
        return true;
    }

    global.PpobTransferModule = {
        SERVICE_OPTIONS,
        MOBILE_SERVICE_CHIPS,
        DESKTOP_TRANSAKSI_OPTIONS,
        render,
        refresh,
        setTab,
        setFilterDate,
        shiftFilterDate,
        setRiwayatPreset,
        setRiwayatDate,
        setRiwayatSearch,
        onMoneyInput,
        onTextInput,
        onSelectChange,
        onRowFocusOut,
        handleCellKeyDown,
        addRow,
        toggleEditRow,
        saveAllPendingDesktop,
        printRowReceipt,
        requestDeleteRow,
        cancelDeleteRow,
        confirmDeleteRow,
        openAddModal,
        openAddModalWithCategory,
        openEditModal,
        closeModal,
        setModalCategory,
        onModalTargetInput,
        onModalMoneyInput,
        addModalNominal,
        clearModalField,
        setModalJasa,
        submitModalTransaction,
        setMobileOpnameSubTab,
        setMobileOpnameCategory,
        setMobileOpnameSearch,
        setMobileOpnameHistorySearch,
        syncMobileOpnameDateTimeDraft,
        onOpnameTabOpened,
        onOpnameTabClosed,
        setMobileOpnameDateTime,
        setMobileOpnameRef,
        refreshMobileOpnameBalances,
        clearMobileOpnameDrafts,
        cancelMobileOpnameEdit,
        startMobileOpnameEdit,
        closeMobileOpnameEditWarning,
        confirmMobileOpnameEditWarning,
        onMobileOpnameActualInput,
        onMobileOpnameNoteInput,
        matchMobileOpnameSystem,
        requestMobileOpnameSave,
        closeMobileOpnameConfirm,
        executeMobileOpnameSave,
        openMobileOpnameDetail,
        closeMobileOpnameDetail,
        requestMobileOpnameDelete,
        setMobileOpnameDeleteAck,
        closeMobileOpnameDelete,
        executeMobileOpnameDelete,
        applyOcr,
        hasOpenModal,
        closeTopModal,
        getActiveTab: () => state.activeTab,
        getStateSnapshot,
        restoreStateSnapshot,
        buildThermalReceiptHtml,
        buildThermalReceiptLines
    };
})(window);
