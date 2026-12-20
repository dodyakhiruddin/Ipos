/**
 * DatasheetModule - Modul Datasheet Harga Jual Item (Master Data)
 * Replika presisi desktop iPos 5.0:
 * - Panel filter 4 baris kompak
 * - DataGrid putih polos (#FFFFFF) dengan baris terpilih biru (#0284C7) & sel aktif #1E5C2A
 * - Kolom dinamis untuk 5 Tipe Harga Jual: Tanpa Harga, Satu Harga, Satuan, Jumlah, Level Harga
 * - Footer action bar bawah (Simpan, Batal, Export Excel, Import Excel | Info Proses, Tutup)
 * - 5 Template Export Excel polos tanpa warna fill
 * - Modal Import Item dari Excel, Dialog Peringatan File Terkunci (iPos Profesional 5.0.1.4),
 *   dan Modal Laporan Proses (Import & Simpan / Info Proses)
 * - Seluruh ikon menggunakan Custom Inline SVG tajam (tanpa font icon / emoji)
 */
(function (global) {
    'use strict';

    const PANE_ID = 'mpane-datasheet';
    const IMPORT_MODAL_ID = 'ds-import-modal';
    const WARN_MODAL_ID = 'ds-warn-modal';
    const REPORT_MODAL_ID = 'ds-report-modal';
    const CONFIRM_MODAL_ID = 'ds-confirm-modal';
    const INITIAL_RENDER_LIMIT = 400;

    // ==================== CUSTOM INLINE SVG ICONS (SHARP, DESKTOP iPOS 5.0) ====================
    const SVG = {
        sortAZ: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <text x="1.5" y="7" font-family="Tahoma,Arial,sans-serif" font-size="6.5" font-weight="700" fill="#1D4ED8">A</text>
            <text x="1.8" y="14" font-family="Tahoma,Arial,sans-serif" font-size="6.5" font-weight="700" fill="#374151">Z</text>
            <line x1="11.5" y1="2.5" x2="11.5" y2="13" stroke="#1F2937" stroke-width="1.4" stroke-linecap="round"/>
            <path d="M9 10.6L11.5 13.3L14 10.6" stroke="#1F2937" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        sortZA: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <text x="1.8" y="7" font-family="Tahoma,Arial,sans-serif" font-size="6.5" font-weight="700" fill="#374151">Z</text>
            <text x="1.5" y="14" font-family="Tahoma,Arial,sans-serif" font-size="6.5" font-weight="700" fill="#1D4ED8">A</text>
            <line x1="11.5" y1="13.5" x2="11.5" y2="3" stroke="#1F2937" stroke-width="1.4" stroke-linecap="round"/>
            <path d="M9 5.4L11.5 2.7L14 5.4" stroke="#1F2937" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        search: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <circle cx="6.8" cy="6.8" r="4.5" fill="#DBEAFE" stroke="#0284C7" stroke-width="1.6"/>
            <path d="M10.2 10.2L14 14" stroke="#0369A1" stroke-width="2" stroke-linecap="round"/>
            <path d="M5 5.4C5.4 4.8 6.1 4.4 6.8 4.4" stroke="#FFFFFF" stroke-width="1.1" stroke-linecap="round"/>
        </svg>`,
        refresh: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M13 8A5 5 0 1 1 11.4 4.3" stroke="#DC2626" stroke-width="1.7" stroke-linecap="round"/>
            <path d="M12.6 2.2V5.3H9.5" stroke="#DC2626" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        save: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M2.5 2.5H11.5L13.5 4.5V13.5H2.5V2.5Z" fill="#2563EB" stroke="#1E3A8A" stroke-width="1"/>
            <rect x="4.5" y="2.5" width="5.5" height="4" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="0.7"/>
            <rect x="7.8" y="3.2" width="1.2" height="2.6" fill="#1E3A8A"/>
            <rect x="4" y="8.8" width="8" height="4.7" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="0.7"/>
            <line x1="5.2" y1="10.4" x2="10.8" y2="10.4" stroke="#9CA3AF" stroke-width="0.9"/>
            <line x1="5.2" y1="12" x2="9.5" y2="12" stroke="#9CA3AF" stroke-width="0.9"/>
        </svg>`,
        cancel: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M3.2 6.8C4.4 4.1 7.5 2.8 10.3 4C12.8 5 14 7.7 13.1 10.2C12.2 12.6 9.5 13.9 7 13.1" stroke="#D97706" stroke-width="1.7" stroke-linecap="round"/>
            <path d="M2.5 3.6V7.1H6" stroke="#D97706" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        excelExport: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="4.2" y="1.8" width="9.8" height="12.4" rx="0.8" fill="#FFFFFF" stroke="#15803D" stroke-width="1.1"/>
            <line x1="7.5" y1="5" x2="12.2" y2="5" stroke="#86EFAC" stroke-width="1"/>
            <line x1="7.5" y1="8" x2="12.2" y2="8" stroke="#86EFAC" stroke-width="1"/>
            <line x1="7.5" y1="11" x2="12.2" y2="11" stroke="#86EFAC" stroke-width="1"/>
            <rect x="1.5" y="4" width="7.2" height="8" rx="0.8" fill="#16A34A" stroke="#14532D" stroke-width="0.9"/>
            <path d="M3.5 6L6.7 10M6.7 6L3.5 10" stroke="#FFFFFF" stroke-width="1.35" stroke-linecap="round"/>
        </svg>`,
        excelImport: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="4.2" y="1.8" width="9.8" height="12.4" rx="0.8" fill="#FFFFFF" stroke="#15803D" stroke-width="1.1"/>
            <rect x="1.5" y="4" width="7.2" height="8" rx="0.8" fill="#15803D" stroke="#14532D" stroke-width="0.9"/>
            <path d="M3.5 6L6.7 10M6.7 6L3.5 10" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round"/>
            <path d="M11.2 6.2V11.2M11.2 11.2L9.4 9.4M11.2 11.2L13 9.4" stroke="#0284C7" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        infoDoc: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M3 1.8H10.2L13 4.6V14.2H3V1.8Z" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.2" stroke-linejoin="round"/>
            <path d="M10 1.8V4.8H13" stroke="#2563EB" stroke-width="1.1" stroke-linejoin="round"/>
            <line x1="5" y1="7.2" x2="11" y2="7.2" stroke="#2563EB" stroke-width="1.1" stroke-linecap="round"/>
            <line x1="5" y1="9.6" x2="11" y2="9.6" stroke="#2563EB" stroke-width="1.1" stroke-linecap="round"/>
            <line x1="5" y1="12" x2="8.8" y2="12" stroke="#2563EB" stroke-width="1.1" stroke-linecap="round"/>
        </svg>`,
        closeArrow: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M9.5 4L13.2 7.8L9.5 11.6" stroke="#DC2626" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M12.6 7.8H4.2C3.3 7.8 2.8 8.3 2.8 9.2V12.5" stroke="#DC2626" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        closeArrowLeft: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M6.8 3.8L2.8 7.8L6.8 11.8" stroke="#DC2626" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M3.4 7.8H11.5C12.5 7.8 13.2 8.5 13.2 9.5V12.4" stroke="#DC2626" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        folderPurple: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M1.8 3.5H6.2L7.7 5.2H14.2V12.8H1.8V3.5Z" fill="#C4B5FD" stroke="#6D28D9" stroke-width="1.1" stroke-linejoin="round"/>
            <path d="M1.8 6.5H14.2L13.2 12.8H1.8V6.5Z" fill="#A78BFA" stroke="#6D28D9" stroke-width="1" stroke-linejoin="round"/>
        </svg>`,
        gearTeal: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M8.6 2H11.4L11.9 4.2C12.5 4.4 13.1 4.7 13.6 5.1L15.7 4.1L17.6 6L16.3 8C16.6 8.6 16.8 9.2 16.9 9.9L19 10.5V13.2L16.8 13.7C16.6 14.3 16.3 14.9 15.9 15.4L16.9 17.5L15 19.4L13 18.1C12.4 18.4 11.8 18.6 11.1 18.7L10.5 20H7.8L7.3 17.8C6.7 17.6 6.1 17.3 5.6 16.9L3.5 17.9L1.6 16L2.9 14C2.6 13.4 2.4 12.8 2.3 12.1L0.5 11.5V8.8L2.7 8.3C2.9 7.7 3.2 7.1 3.6 6.6L2.6 4.5L4.5 2.6L6.5 3.9C7.1 3.6 7.7 3.4 8.4 3.3L8.6 2Z" transform="translate(0.5 -0.8) scale(0.95)" fill="#059669" stroke="#047857" stroke-width="0.9" stroke-linejoin="round"/>
            <circle cx="10" cy="10" r="3.4" fill="#FFFFFF" stroke="#047857" stroke-width="1.2"/>
        </svg>`,
        gearTealSm: `<svg width="16" height="16" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M8.6 2H11.4L11.9 4.2C12.5 4.4 13.1 4.7 13.6 5.1L15.7 4.1L17.6 6L16.3 8C16.6 8.6 16.8 9.2 16.9 9.9L19 10.5V13.2L16.8 13.7C16.6 14.3 16.3 14.9 15.9 15.4L16.9 17.5L15 19.4L13 18.1C12.4 18.4 11.8 18.6 11.1 18.7L10.5 20H7.8L7.3 17.8C6.7 17.6 6.1 17.3 5.6 16.9L3.5 17.9L1.6 16L2.9 14C2.6 13.4 2.4 12.8 2.3 12.1L0.5 11.5V8.8L2.7 8.3C2.9 7.7 3.2 7.1 3.6 6.6L2.6 4.5L4.5 2.6L6.5 3.9C7.1 3.6 7.7 3.4 8.4 3.3L8.6 2Z" transform="translate(0.5 -0.8) scale(0.95)" fill="#0F9D58" stroke="#047857" stroke-width="0.9" stroke-linejoin="round"/>
            <circle cx="10" cy="10" r="3.4" fill="#FFFFFF" stroke="#047857" stroke-width="1.2"/>
        </svg>`,
        docBlueTitle: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M3.5 2H11.5L14.5 5V16H3.5V2Z" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.3" stroke-linejoin="round"/>
            <path d="M11.2 2V5.3H14.5" stroke="#2563EB" stroke-width="1.2" stroke-linejoin="round"/>
            <line x1="5.8" y1="8.2" x2="12.2" y2="8.2" stroke="#2563EB" stroke-width="1.2" stroke-linecap="round"/>
            <line x1="5.8" y1="10.8" x2="12.2" y2="10.8" stroke="#2563EB" stroke-width="1.2" stroke-linecap="round"/>
            <line x1="5.8" y1="13.4" x2="9.8" y2="13.4" stroke="#2563EB" stroke-width="1.2" stroke-linecap="round"/>
        </svg>`
    };

    const PRICE_MODES = {
        tanpa: { label: 'Tanpa Harga', fileTag: 'Tanpa_Harga' },
        satu: { label: 'Satu Harga', fileTag: 'Satu_Harga' },
        satuan: { label: 'Satuan', fileTag: 'Satuan' },
        jumlah: { label: 'Jumlah', fileTag: 'Jumlah' },
        level: { label: 'Level Harga', fileTag: 'Level_Harga' }
    };

    // ==================== INTERNAL STATE ====================
    let _rows = [];            // Each row represents an item (base) OR a unitConversion row
    let _baselineMap = new Map();
    let _dirtyIds = new Set();
    let _newIds = new Set();
    let _uidCounter = 1;
    let _loadedVersion = -1;

    // Filters & sorting
    let _keyword1 = '';
    let _keyword2 = '';
    let _filterBrand = '';
    let _priceMode = 'satu';   // 'tanpa' | 'satu' | 'satuan' | 'jumlah' | 'level'
    let _sortBy = 'code';      // 'code' | 'name' | 'category' | 'brand' | 'cost'
    let _sortDir = 'asc';      // 'asc' | 'desc'
    let _selectedUid = null;
    let _activeCell = { uid: null, col: null };
    let _renderLimit = INITIAL_RENDER_LIMIT;
    let _eventsBound = false;

    // Import & Report state
    let _importWorkbook = null;
    let _importFileName = '';
    let _importSheetNames = [];
    let _importSelectedSheet = '';
    let _importIsCsv = false;
    let _importCsvText = '';
    let _importProcessing = false;
    let _lastReport = null;    // { mode: 'import' | 'save', errors: string[] }

    // ==================== HELPERS ====================
    const esc = (v) => (typeof global.esc === 'function'
        ? global.esc(v)
        : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

    const toast = (msg, type = 'info') => {
        if (typeof global.showToast === 'function') global.showToast(msg, type);
    };

    function getState() {
        return global.appState || {};
    }

    function parseNum(v) {
        if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
        let t = String(v ?? '').replace(/rp/ig, '').replace(/[^\d.,-]/g, '').replace(/(?!^)-/g, '');
        if (!t) return 0;
        if (t.includes('.') && t.includes(',')) {
            if (t.lastIndexOf(',') > t.lastIndexOf('.')) {
                t = t.replace(/\./g, '').replace(',', '.');
            } else {
                t = t.replace(/,/g, '');
            }
        } else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) {
            t = t.replace(/\./g, '');
        } else if (/^-?\d{1,3}(,\d{3})+$/.test(t)) {
            t = t.replace(/,/g, '');
        } else {
            t = t.replace(',', '.');
        }
        const n = Number(t);
        return Number.isFinite(n) ? n : 0;
    }

    // Format bulat tanpa ,00 (contoh: 1.500 atau 0)
    function fmtInt(v) {
        const n = Number(v);
        if (!Number.isFinite(n)) return '0';
        return Math.round(n).toLocaleString('id-ID');
    }

    // Format konversi (tanpa ,00 jika bulat, maks 2 desimal jika pecahan)
    function fmtConv(v) {
        const n = Number(v);
        if (!Number.isFinite(n) || n <= 0) return '1';
        if (Math.abs(n - Math.round(n)) < 0.0001) return String(Math.round(n));
        return n.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    }

    function fmtIposNum(n) {
        if (typeof global.ipos5FmtNum === 'function') return global.ipos5FmtNum(n);
        return (Number(n) || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function normalizeItemType(raw) {
        const s = String(raw || 'INV').trim().toUpperCase();
        if (s === 'ASM' || s === 'RAKITAN') return 'ASM';
        if (s === 'NON-INV' || s === 'NONINV' || s === 'NON INVENTORY' || s === 'NON-INVENTORY') return 'NON-INV';
        if (s === 'SRV' || s === 'JASA' || s === 'SERVICE') return 'SRV';
        if (s === 'COST' || s === 'BIAYA') return 'COST';
        return 'INV';
    }

    function extractLevelPrice(it, idx, fallback) {
        if (!it || !Array.isArray(it.levelPrices)) return fallback;
        const lv = it.levelPrices[idx];
        if (lv === undefined || lv === null) return fallback;
        if (typeof lv === 'number') return lv;
        const parsed = parseNum(lv.harga ?? lv.price ?? lv.value);
        return parsed > 0 ? parsed : fallback;
    }

    function extractTier(it, idx) {
        const tiers = Array.isArray(it?.priceTiers) ? it.priceTiers : [];
        const t = tiers[idx];
        if (!t) return { qty: 0, price: 0 };
        const qty = parseNum(t.min ?? t.qty ?? t.jumlah ?? t.from ?? 0);
        const price = parseNum(t.harga ?? t.price ?? t.value ?? 0);
        return { qty: Math.max(0, qty), price: Math.max(0, price) };
    }

    function rowSnapshot(r) {
        return JSON.stringify({
            code: String(r.code || '').trim().toUpperCase(),
            barcode: String(r.barcode || '').trim(),
            name: String(r.name || '').trim(),
            category: String(r.category || '').trim(),
            brand: String(r.brand || '').trim(),
            rack: String(r.rack || '').trim(),
            conv: Number(r.conv) || 1,
            itemType: normalizeItemType(r.itemType),
            unit: String(r.unit || 'PCS').trim().toUpperCase(),
            cost: Number(r.cost) || 0,
            price1: Number(r.price1) || 0,
            q1: Number(r.q1) || 0, h1: Number(r.h1) || 0,
            q2: Number(r.q2) || 0, h2: Number(r.h2) || 0,
            q3: Number(r.q3) || 0, h3: Number(r.h3) || 0,
            q4: Number(r.q4) || 0, h4: Number(r.h4) || 0,
            lvl1: Number(r.lvl1) || 0,
            lvl2: Number(r.lvl2) || 0,
            lvl3: Number(r.lvl3) || 0,
            lvl4: Number(r.lvl4) || 0,
            notes: String(r.notes || '').trim(),
            poin: Number(r.poin) || 0,
            komisi: Number(r.komisi) || 0
        });
    }

    function buildRowsFromItem(it, srcIndex) {
        const list = [];
        const cost = Math.round(Number(it.cost) || 0);
        const price1 = Math.round(Number(it.price) || 0);
        const lvl1 = Math.round(extractLevelPrice(it, 0, price1));
        const lvl2 = Math.round((it.price2 !== undefined && it.price2 !== null && it.price2 !== '')
            ? Number(it.price2) || 0
            : (it.wholesalePrice !== undefined && it.wholesalePrice !== null && it.wholesalePrice !== '')
                ? Number(it.wholesalePrice) || 0
                : extractLevelPrice(it, 1, lvl1));
        const lvl3 = Math.round((it.price3 !== undefined && it.price3 !== null && it.price3 !== '')
            ? Number(it.price3) || 0
            : extractLevelPrice(it, 2, lvl2));
        const lvl4 = Math.round((it.price4 !== undefined && it.price4 !== null && it.price4 !== '')
            ? Number(it.price4) || 0
            : extractLevelPrice(it, 3, lvl3));

        const t0 = extractTier(it, 0);
        const t1 = extractTier(it, 1);
        const t2 = extractTier(it, 2);
        const t3 = extractTier(it, 3);

        const rawBarcode = (typeof global.normalizeBarcodeValue === 'function')
            ? (global.normalizeBarcodeValue(it.barcode) || '')
            : String(it.barcode || '');

        const code = String(it.code || '').trim().toUpperCase();
        const baseUnit = String(it.unit || 'PCS').trim().toUpperCase();
        const notes = String(it.notes || it.description || '').trim();
        const basePoint = Math.round(parseNum(it.basePoint ?? it.point ?? it.poin ?? 0));
        const baseKomisi = Math.round(parseNum(it.baseCommission ?? it.commission ?? it.komisi ?? 0));

        // Base row
        list.push({
            uid: `ds_${_uidCounter++}`,
            srcIndex,
            origCode: code,
            isBase: true,
            convIndex: -1,
            code,
            barcode: String(rawBarcode || '').trim(),
            name: String(it.name || '').trim(),
            category: String(it.category || '').trim(),
            brand: String(it.brand || it.merek || '').trim(),
            rack: String(it.rack || '').trim(),
            conv: 1,
            itemType: normalizeItemType(it.itemType),
            unit: baseUnit,
            cost,
            price1,
            q1: Math.round(t0.qty), h1: Math.round(t0.price),
            q2: Math.round(t1.qty), h2: Math.round(t1.price),
            q3: Math.round(t2.qty), h3: Math.round(t2.price),
            q4: Math.round(t3.qty), h4: Math.round(t3.price),
            lvl1,
            lvl2,
            lvl3,
            lvl4,
            notes,
            poin: basePoint,
            komisi: baseKomisi
        });

        // Additional unit conversion rows (for Satuan mode)
        const convs = Array.isArray(it.unitConversions) ? it.unitConversions : [];
        convs.forEach((uc, cIdx) => {
            if (!uc) return;
            const ucUnit = String(uc.satuan || uc.unit || '').trim().toUpperCase();
            if (!ucUnit) return;
            const convFactor = parseNum(uc.konversi ?? uc.conversion ?? 1) || 1;
            const ucCost = Math.round(parseNum(uc.hpp ?? uc.cost ?? (cost * convFactor)));
            const ucPrice = Math.round(parseNum(uc.harga ?? uc.price ?? uc.hargaJual ?? (price1 * convFactor)));
            list.push({
                uid: `ds_${_uidCounter++}`,
                srcIndex,
                origCode: code,
                isBase: false,
                convIndex: cIdx,
                code,
                barcode: String(uc.barcode || '').trim(),
                name: String(it.name || '').trim(),
                category: String(it.category || '').trim(),
                brand: String(it.brand || it.merek || '').trim(),
                rack: String(it.rack || '').trim(),
                conv: convFactor,
                itemType: normalizeItemType(it.itemType),
                unit: ucUnit,
                cost: ucCost,
                price1: ucPrice,
                q1: 0, h1: 0, q2: 0, h2: 0, q3: 0, h3: 0, q4: 0, h4: 0,
                lvl1: ucPrice, lvl2: ucPrice, lvl3: ucPrice, lvl4: ucPrice,
                notes: String(uc.notes ?? notes ?? '').trim(),
                poin: Math.round(parseNum(uc.poin ?? uc.point ?? 0)),
                komisi: Math.round(parseNum(uc.komisi ?? uc.commission ?? 0))
            });
        });

        return list;
    }

    function loadFromAppState(force = false) {
        const curVer = typeof global.appDataVersion === 'number' ? global.appDataVersion : 0;
        if (!force && _dirtyIds.size > 0) return;
        if (!force && _rows.length > 0 && _loadedVersion === curVer) return;

        const items = Array.isArray(getState().items) ? getState().items : [];
        _rows = [];
        _baselineMap.clear();
        _dirtyIds.clear();
        _newIds.clear();

        items.forEach((it, idx) => {
            if (!it) return;
            const built = buildRowsFromItem(it, idx);
            built.forEach(r => {
                _rows.push(r);
                _baselineMap.set(r.uid, rowSnapshot(r));
            });
        });
        _loadedVersion = curVer;
    }

    function getBrandOptions() {
        const seen = new Map();
        const add = (raw) => {
            const v = String(raw || '').trim();
            if (!v) return;
            const k = v.toLowerCase();
            if (!seen.has(k)) seen.set(k, v);
        };
        const st = getState();
        (st.brands || []).forEach(b => add(b?.name || b?.code));
        (st.items || []).forEach(it => add(it?.brand || it?.merek));
        _rows.forEach(r => add(r.brand));
        return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'id'));
    }

    function getFilteredAndSortedRows() {
        const q1 = _keyword1.trim().toLowerCase();
        const q2 = _keyword2.trim().toLowerCase();
        const brand = _filterBrand.trim().toLowerCase();
        const isSatuanMode = (_priceMode === 'satuan');

        const filtered = _rows.filter(r => {
            if (!isSatuanMode && !r.isBase) return false;
            if (brand && String(r.brand || '').trim().toLowerCase() !== brand) return false;

            if (q1) {
                const hay1 = [r.code, r.barcode, r.name, r.notes].map(x => String(x || '').toLowerCase()).join(' ');
                const words = q1.split(/\s+/).filter(Boolean);
                for (const w of words) {
                    if (!hay1.includes(w)) return false;
                }
            }
            if (q2) {
                const hay2 = [r.category, r.unit, r.rack].map(x => String(x || '').toLowerCase()).join(' ');
                const words = q2.split(/\s+/).filter(Boolean);
                for (const w of words) {
                    if (!hay2.includes(w)) return false;
                }
            }
            return true;
        });

        const dir = _sortDir === 'desc' ? -1 : 1;
        filtered.sort((a, b) => {
            let cmp = 0;
            if (_sortBy === 'cost') {
                cmp = (Number(a.cost) || 0) - (Number(b.cost) || 0);
            } else {
                const av = String(a[_sortBy] || '');
                const bv = String(b[_sortBy] || '');
                cmp = av.localeCompare(bv, 'id', { numeric: true, sensitivity: 'base' });
            }
            if (cmp === 0 && a.code !== b.code) {
                cmp = String(a.code || '').localeCompare(String(b.code || ''), 'id', { numeric: true });
            }
            if (cmp === 0 && a.isBase !== b.isBase) {
                return a.isBase ? -1 : 1;
            }
            return cmp * dir;
        });

        return filtered;
    }

    // ==================== COLUMN DEFINITIONS PER PRICE MODE ====================
    function getColumnsForMode(mode) {
        const baseLeft = [
            { key: 'code', label: 'Kode Item', width: 100, align: 'left', type: 'text', upper: true },
            { key: 'barcode', label: 'Barcode', width: 105, align: 'left', type: 'text' },
            { key: 'name', label: 'Nama Item', width: 230, align: 'left', type: 'text' },
            { key: 'category', label: 'Jenis', width: 90, align: 'left', type: 'text' },
            { key: 'brand', label: 'Merek', width: 75, align: 'left', type: 'text' },
            { key: 'rack', label: 'Rak', width: 65, align: 'left', type: 'text' }
        ];
        const convCol = [{ key: 'conv', label: 'Konversi', width: 70, align: 'right', type: 'conv' }];
        const itemMid = [
            { key: 'itemType', label: 'Tipe Item', width: 65, align: 'center', type: 'itemType' },
            { key: 'unit', label: 'Satuan', width: 60, align: 'center', type: 'text', upper: true },
            { key: 'cost', label: 'Harga Pokok', width: 90, align: 'right', type: 'num' }
        ];
        const endRight = [
            { key: 'notes', label: 'Keterangan', width: 120, align: 'left', type: 'text' },
            { key: 'poin', label: 'Poin', width: 55, align: 'right', type: 'num' },
            { key: 'komisi', label: 'Komisi Sales', width: 85, align: 'right', type: 'num' }
        ];

        if (mode === 'tanpa') {
            return [...baseLeft, ...itemMid, ...endRight];
        }
        if (mode === 'satu') {
            return [
                ...baseLeft, ...itemMid,
                { key: 'price1', label: 'Harga Jual', width: 90, align: 'right', type: 'num' },
                ...endRight
            ];
        }
        if (mode === 'satuan') {
            return [
                ...baseLeft, ...convCol, ...itemMid,
                { key: 'price1', label: 'Harga Jual', width: 90, align: 'right', type: 'num' },
                ...endRight
            ];
        }
        if (mode === 'jumlah') {
            return [
                ...baseLeft, ...convCol, ...itemMid,
                { key: 'q1', label: 'Jumlah 1', width: 65, align: 'right', type: 'num' },
                { key: 'h1', label: 'Harga 1', width: 85, align: 'right', type: 'num' },
                { key: 'q2', label: 'Jumlah 2', width: 65, align: 'right', type: 'num' },
                { key: 'h2', label: 'Harga 2', width: 85, align: 'right', type: 'num' },
                { key: 'q3', label: 'Jumlah 3', width: 65, align: 'right', type: 'num' },
                { key: 'h3', label: 'Harga 3', width: 85, align: 'right', type: 'num' },
                { key: 'q4', label: 'Jumlah 4', width: 65, align: 'right', type: 'num' },
                { key: 'h4', label: 'Harga 4', width: 85, align: 'right', type: 'num' },
                ...endRight
            ];
        }
        // mode === 'level' (17 columns matching Excel template)
        return [
            ...baseLeft, ...convCol, ...itemMid,
            { key: 'lvl1', label: 'Harga Level 1', width: 90, align: 'right', type: 'num' },
            { key: 'lvl2', label: 'Harga Level 2', width: 90, align: 'right', type: 'num' },
            { key: 'lvl3', label: 'Harga Level 3', width: 90, align: 'right', type: 'num' },
            { key: 'lvl4', label: 'Harga Level 4', width: 90, align: 'right', type: 'num' },
            ...endRight
        ];
    }

    // ==================== MAIN RENDER ====================
    function renderPane(forceReload = false) {
        const host = document.getElementById(PANE_ID);
        if (!host) return;
        loadFromAppState(forceReload);
        bindGlobalShortcutsOnce();

        const brands = getBrandOptions();
        const brandOpts = `<option value=""></option>` +
            brands.map(b => `<option value="${esc(b)}" ${_filterBrand.toLowerCase() === b.toLowerCase() ? 'selected' : ''}>${esc(b)}</option>`).join('');

        const radioOpt = (val, label) => `
            <label class="ipos5-ds-radio">
                <input type="radio" name="ds-price-mode" value="${val}" ${_priceMode === val ? 'checked' : ''} onchange="DatasheetModule.setPriceMode('${val}')">
                <span>${esc(label)}</span>
            </label>
        `;

        host.innerHTML = `
            <!-- 2. PANEL FILTER ATAS (4 BARIS KOMPAK PERSIS iPOS 5.0) -->
            <div class="ipos5-ds-filter-panel">
                <!-- Baris 1 -->
                <div class="ipos5-ds-frow">
                    <label class="ipos5-ds-flabel" for="ds-kw1">Kata Kunci 1 :</label>
                    <input type="text" id="ds-kw1" class="ipos5-ds-input-long" value="${esc(_keyword1)}" autocomplete="off"
                        oninput="DatasheetModule.setKeyword1(this.value)"
                        onkeydown="if(event.key==='Enter'){event.preventDefault();DatasheetModule.applySearch();}">
                </div>
                <!-- Baris 2 -->
                <div class="ipos5-ds-frow">
                    <label class="ipos5-ds-flabel" for="ds-kw2">Kata Kunci 2 :</label>
                    <input type="text" id="ds-kw2" class="ipos5-ds-input-short" value="${esc(_keyword2)}" autocomplete="off"
                        oninput="DatasheetModule.setKeyword2(this.value)"
                        onkeydown="if(event.key==='Enter'){event.preventDefault();DatasheetModule.applySearch();}">
                    <span class="ipos5-ds-hint">Jenis / Satuan / Rak</span>
                    <label class="ipos5-ds-flabel-inline" for="ds-brand">Merek :</label>
                    <select id="ds-brand" class="ipos5-ds-select" onchange="DatasheetModule.setBrand(this.value)">
                        ${brandOpts}
                    </select>
                </div>
                <!-- Baris 3 -->
                <div class="ipos5-ds-frow">
                    <span class="ipos5-ds-flabel bold">Tipe Harga Jual :</span>
                    <div class="ipos5-ds-radios">
                        ${radioOpt('tanpa', 'Tanpa Harga')}
                        ${radioOpt('satu', 'Satu Harga')}
                        ${radioOpt('satuan', 'Satuan')}
                        ${radioOpt('jumlah', 'Jumlah')}
                        ${radioOpt('level', 'Level Harga')}
                    </div>
                </div>
                <!-- Baris 4 -->
                <div class="ipos5-ds-frow">
                    <label class="ipos5-ds-flabel" for="ds-sort-by">Urut berdasar :</label>
                    <select id="ds-sort-by" class="ipos5-ds-select-sort" onchange="DatasheetModule.setSortBy(this.value)">
                        <option value="code" ${_sortBy === 'code' ? 'selected' : ''}>Kode Item</option>
                        <option value="name" ${_sortBy === 'name' ? 'selected' : ''}>Nama Item</option>
                        <option value="category" ${_sortBy === 'category' ? 'selected' : ''}>Jenis</option>
                        <option value="brand" ${_sortBy === 'brand' ? 'selected' : ''}>Merek</option>
                        <option value="cost" ${_sortBy === 'cost' ? 'selected' : ''}>Harga Pokok</option>
                    </select>
                    <button type="button" id="ds-sort-asc" class="ipos5-ds-sort-btn${_sortDir === 'asc' ? ' active' : ''}" title="Urut Naik (A-Z)" onclick="DatasheetModule.setSortDir('asc')">
                        ${SVG.sortAZ}
                    </button>
                    <button type="button" id="ds-sort-desc" class="ipos5-ds-sort-btn${_sortDir === 'desc' ? ' active' : ''}" title="Urut Turun (Z-A)" onclick="DatasheetModule.setSortDir('desc')">
                        ${SVG.sortZA}
                    </button>
                    <button type="button" class="ipos5-ds-icon-btn" title="Cari Data [F2]" onclick="DatasheetModule.applySearch()">
                        ${SVG.search}
                    </button>
                    <button type="button" class="ipos5-ds-icon-btn" title="Refresh Data" onclick="DatasheetModule.refresh()">
                        ${SVG.refresh}
                    </button>
                    <span class="ipos5-ds-total" id="ds-total-text">Total data yang ditemukan : 0.</span>
                </div>
            </div>

            <!-- 3. DATAGRID EDIT MASSAL (PUTIH POLOS #FFFFFF) -->
            <div class="ipos5-ds-grid-wrap" id="ds-grid-wrap">
                <table class="ipos5-ds-grid" id="ds-table">
                    <colgroup id="ds-colgroup"></colgroup>
                    <thead id="ds-thead"></thead>
                    <tbody id="ds-tbody"></tbody>
                </table>
            </div>

            <!-- 4. FOOTER ACTION BAR (BAWAH — 42px) -->
            <div class="ipos5-ds-footer">
                <div class="ipos5-ds-footer-left">
                    <button type="button" class="ipos5-ds-act-btn ipos5-ds-btn-simpan" onclick="DatasheetModule.save()" title="Simpan Perubahan [F8]">
                        ${SVG.save}
                        <span>Simpan</span>
                    </button>
                    <button type="button" class="ipos5-ds-act-btn ipos5-ds-btn-batal" onclick="DatasheetModule.cancel()" title="Batalkan Perubahan [Esc]">
                        ${SVG.cancel}
                        <span>Batal</span>
                    </button>
                    <button type="button" class="ipos5-ds-act-btn ipos5-ds-btn-export" onclick="DatasheetModule.exportExcel()" title="Export Data ke Excel">
                        ${SVG.excelExport}
                        <span>Export Excel</span>
                    </button>
                    <button type="button" class="ipos5-ds-act-btn ipos5-ds-btn-import" onclick="DatasheetModule.openImportModal()" title="Import Item dari Excel">
                        ${SVG.excelImport}
                        <span>Import Excel</span>
                    </button>
                </div>
                <div class="ipos5-ds-footer-right">
                    <button type="button" id="ds-btn-info-proses" class="ipos5-ds-act-btn ipos5-ds-btn-info" style="display:${_lastReport ? 'inline-flex' : 'none'};" onclick="DatasheetModule.openLastReport()" title="Buka Laporan Proses Terakhir">
                        ${SVG.infoDoc}
                        <span>Info Proses</span>
                    </button>
                    <button type="button" class="ipos5-ds-act-btn ipos5-ds-btn-tutup" onclick="DatasheetModule.close()" title="Tutup Modul Datasheet">
                        ${SVG.closeArrow}
                        <span>Tutup</span>
                    </button>
                </div>
            </div>
        `;

        renderTable();
    }

    function renderTable() {
        const colgroup = document.getElementById('ds-colgroup');
        const thead = document.getElementById('ds-thead');
        const tbody = document.getElementById('ds-tbody');
        const totalEl = document.getElementById('ds-total-text');
        if (!colgroup || !thead || !tbody) return;

        const cols = getColumnsForMode(_priceMode);
        const list = getFilteredAndSortedRows();

        if (totalEl) {
            totalEl.textContent = `Total data yang ditemukan : ${list.length}.`;
        }

        // Update sort button states
        document.getElementById('ds-sort-asc')?.classList.toggle('active', _sortDir === 'asc');
        document.getElementById('ds-sort-desc')?.classList.toggle('active', _sortDir === 'desc');

        // Default selection to first row if current selected not present
        if (list.length > 0 && (!_selectedUid || !list.some(r => r.uid === _selectedUid))) {
            _selectedUid = list[0].uid;
        }

        colgroup.innerHTML = `<col style="width:22px;">` +
            cols.map(c => `<col style="width:${c.width}px;">`).join('');

        thead.innerHTML = `<tr><th class="center"></th>` +
            cols.map(c => `<th class="${c.align}">${esc(c.label)}</th>`).join('') +
            `</tr>`;

        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="${cols.length + 1}" style="height:40px;text-align:center;color:#6B7280;background:#FFFFFF;">Tidak ada data yang ditemukan.</td></tr>`;
            return;
        }

        const slice = list.slice(0, _renderLimit);
        const htmlRows = slice.map(r => {
            const isSel = r.uid === _selectedUid;
            const cellsHtml = cols.map(c => {
                const isAct = (_activeCell.uid === r.uid && _activeCell.col === c.key);
                const tdCls = isAct ? 'ds-cell-active' : '';
                if (c.type === 'itemType') {
                    const cur = normalizeItemType(r.itemType);
                    return `<td class="${tdCls}">
                        <select class="ds-sel center" data-uid="${esc(r.uid)}" data-col="${c.key}"
                            onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','${c.key}','text')"
                            onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','${c.key}','text')"
                            onchange="DatasheetModule.onCellInput(this,'${esc(r.uid)}','${c.key}','text')"
                            onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','${c.key}')">
                            <option value="INV" ${cur === 'INV' ? 'selected' : ''}>INV</option>
                            <option value="SRV" ${cur === 'SRV' ? 'selected' : ''}>SRV</option>
                            <option value="ASM" ${cur === 'ASM' ? 'selected' : ''}>ASM</option>
                            <option value="NON-INV" ${cur === 'NON-INV' ? 'selected' : ''}>NON-INV</option>
                        </select>
                    </td>`;
                }
                if (c.type === 'num') {
                    return `<td class="${tdCls}">
                        <input type="text" inputmode="numeric" class="ds-inp right" data-uid="${esc(r.uid)}" data-col="${c.key}"
                            value="${fmtInt(r[c.key])}" autocomplete="off"
                            onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','${c.key}','num')"
                            onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','${c.key}','num')"
                            oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','${c.key}','num')"
                            onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','${c.key}')">
                    </td>`;
                }
                if (c.type === 'conv') {
                    return `<td class="${tdCls}">
                        <input type="text" inputmode="decimal" class="ds-inp right" data-uid="${esc(r.uid)}" data-col="${c.key}"
                            value="${fmtConv(r.conv)}" autocomplete="off"
                            onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','${c.key}','conv')"
                            onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','${c.key}','conv')"
                            oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','${c.key}','conv')"
                            onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','${c.key}')">
                    </td>`;
                }
                const upperCls = c.upper ? ' uppercase' : '';
                return `<td class="${tdCls}">
                    <input type="text" class="ds-inp ${c.align}${upperCls}" data-uid="${esc(r.uid)}" data-col="${c.key}"
                        value="${esc(r[c.key] ?? '')}" autocomplete="off"
                        onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','${c.key}','text')"
                        onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','${c.key}','text')"
                        oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','${c.key}','text')"
                        onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','${c.key}')">
                </td>`;
            }).join('');

            return `<tr data-uid="${esc(r.uid)}" class="${isSel ? 'ds-row-selected' : ''}" onclick="DatasheetModule.selectRow('${esc(r.uid)}')">
                <td class="ds-sel-indicator" onclick="DatasheetModule.selectRow('${esc(r.uid)}')">${isSel ? '&#9656;' : ''}</td>
                ${cellsHtml}
            </tr>`;
        }).join('');

        let moreHtml = '';
        if (list.length > _renderLimit) {
            const remain = list.length - _renderLimit;
            moreHtml = `<tr><td colspan="${cols.length + 1}" style="height:26px;text-align:center;background:#F3F4F6;cursor:pointer;color:#0284C7;font-weight:700;" onclick="DatasheetModule.loadMore()">Tampilkan ${Math.min(400, remain)} baris berikutnya (tersisa ${remain} data)</td></tr>`;
        }

        tbody.innerHTML = htmlRows + moreHtml;
    }

    function loadMore() {
        _renderLimit += 400;
        renderTable();
    }

    function selectRow(uid) {
        if (_selectedUid === uid) return;
        const prev = document.querySelector('#ds-tbody tr.ds-row-selected');
        if (prev) {
            prev.classList.remove('ds-row-selected');
            const ind = prev.querySelector('.ds-sel-indicator');
            if (ind) ind.innerHTML = '';
        }
        _selectedUid = uid;
        const escUid = (global.CSS && CSS.escape) ? CSS.escape(uid) : uid;
        const next = document.querySelector(`#ds-tbody tr[data-uid="${escUid}"]`);
        if (next) {
            next.classList.add('ds-row-selected');
            const ind = next.querySelector('.ds-sel-indicator');
            if (ind) ind.innerHTML = '&#9656;';
        }
    }

    function findRow(uid) {
        return _rows.find(r => r.uid === uid) || null;
    }

    function updateRowDirtyState(row) {
        if (!row) return;
        const isNew = _newIds.has(row.uid);
        const baseline = _baselineMap.get(row.uid);
        const dirty = isNew || (baseline !== rowSnapshot(row));
        if (dirty) _dirtyIds.add(row.uid);
        else _dirtyIds.delete(row.uid);
    }

    function onCellFocus(el, uid, col, type) {
        selectRow(uid);
        _activeCell = { uid, col };
        document.querySelectorAll('#ds-tbody td.ds-cell-active').forEach(td => td.classList.remove('ds-cell-active'));
        el.closest('td')?.classList.add('ds-cell-active');
        if (type === 'num') {
            const row = findRow(uid);
            const raw = row ? (Number(row[col]) || 0) : parseNum(el.value);
            el.value = String(Math.round(raw));
            requestAnimationFrame(() => { try { el.select(); } catch (_) {} });
        } else if (type === 'conv') {
            const row = findRow(uid);
            const raw = row ? (Number(row.conv) || 1) : (parseNum(el.value) || 1);
            el.value = String(raw);
            requestAnimationFrame(() => { try { el.select(); } catch (_) {} });
        }
    }

    function onCellBlur(el, uid, col, type) {
        el.closest('td')?.classList.remove('ds-cell-active');
        const row = findRow(uid);
        if (!row) return;
        if (type === 'num') {
            const val = Math.max(0, Math.round(parseNum(el.value)));
            row[col] = val;
            el.value = fmtInt(val);
            if (_priceMode === 'satu' && col === 'price1' && row.isBase) {
                row.lvl1 = val;
            } else if (_priceMode === 'level' && col === 'lvl1' && row.isBase) {
                row.price1 = val;
            }
        } else if (type === 'conv') {
            const val = Math.max(0.01, parseNum(el.value) || 1);
            row.conv = val;
            el.value = fmtConv(val);
        } else if (col === 'code' || col === 'unit') {
            const clean = String(el.value || '').trim().toUpperCase();
            row[col] = clean;
            el.value = clean;
        } else {
            row[col] = String(el.value ?? '').trim();
        }
        updateRowDirtyState(row);
    }

    function onCellInput(el, uid, col, type) {
        const row = findRow(uid);
        if (!row) return;
        if (type === 'num') {
            row[col] = Math.max(0, Math.round(parseNum(el.value)));
        } else if (type === 'conv') {
            row.conv = Math.max(0.01, parseNum(el.value) || 1);
        } else if (col === 'code' || col === 'unit') {
            row[col] = String(el.value || '').toUpperCase();
        } else {
            row[col] = String(el.value ?? '');
        }
        updateRowDirtyState(row);
    }

    function onCellKeydown(e, uid, col) {
        if (e.key === 'Enter' || (e.key === 'ArrowDown' && e.target.tagName === 'INPUT')) {
            e.preventDefault();
            const nextTr = e.target.closest('tr')?.nextElementSibling;
            const target = nextTr?.querySelector(`[data-col="${col}"]`);
            if (target) target.focus();
            return;
        }
        if (e.key === 'ArrowUp' && e.target.tagName === 'INPUT') {
            e.preventDefault();
            const prevTr = e.target.closest('tr')?.previousElementSibling;
            const target = prevTr?.querySelector(`[data-col="${col}"]`);
            if (target) target.focus();
        }
    }

    // ==================== FILTER & SORT HANDLERS ====================
    function setKeyword1(val) {
        _keyword1 = String(val || '');
        _renderLimit = INITIAL_RENDER_LIMIT;
        renderTable();
    }

    function setKeyword2(val) {
        _keyword2 = String(val || '');
        _renderLimit = INITIAL_RENDER_LIMIT;
        renderTable();
    }

    function setBrand(val) {
        _filterBrand = String(val || '');
        _renderLimit = INITIAL_RENDER_LIMIT;
        renderTable();
    }

    function setPriceMode(val) {
        if (PRICE_MODES[val]) {
            _priceMode = val;
            _renderLimit = INITIAL_RENDER_LIMIT;
            renderTable();
        }
    }

    function setSortBy(val) {
        _sortBy = val || 'code';
        renderTable();
    }

    function setSortDir(dir) {
        _sortDir = (dir === 'desc') ? 'desc' : 'asc';
        renderTable();
    }

    function applySearch() {
        const kw1 = document.getElementById('ds-kw1');
        const kw2 = document.getElementById('ds-kw2');
        const br = document.getElementById('ds-brand');
        if (kw1) _keyword1 = kw1.value;
        if (kw2) _keyword2 = kw2.value;
        if (br) _filterBrand = br.value;
        _renderLimit = INITIAL_RENDER_LIMIT;
        renderTable();
    }

    function refresh() {
        if (_dirtyIds.size > 0) {
            showConfirmModal(
                'Konfirmasi Refresh',
                `Terdapat ${_dirtyIds.size} baris perubahan yang belum disimpan. Muat ulang data akan membuang perubahan tersebut.`,
                [
                    { label: 'Ya, Refresh', action: () => { _dirtyIds.clear(); _newIds.clear(); renderPane(true); } },
                    { label: 'Batal', action: () => {} }
                ]
            );
            return;
        }
        renderPane(true);
    }

    // ==================== SAVE / CANCEL / CLOSE ====================
    function buildLevelPrices(existingLevels, row) {
        const cost = Number(row.cost) || 0;
        const marginPct = (p) => {
            if (!cost || cost <= 0) return '0,00';
            return (((p - cost) / cost) * 100).toFixed(2).replace('.', ',');
        };
        const defs = [
            { name: 'Level 1 (Umum)', p: row.lvl1 },
            { name: 'Level 2 (Member)', p: row.lvl2 },
            { name: 'Level 3 (Grosir)', p: row.lvl3 },
            { name: 'Level 4 (Partai)', p: row.lvl4 }
        ];
        const prev = Array.isArray(existingLevels) ? existingLevels : [];
        return defs.map((d, i) => ({
            name: (prev[i] && prev[i].name) ? prev[i].name : d.name,
            margin: marginPct(d.p),
            harga: fmtIposNum(d.p)
        }));
    }

    function buildPriceTiers(row) {
        const cost = Number(row.cost) || 0;
        const marginPct = (p) => {
            if (!cost || cost <= 0) return '0,00';
            return (((p - cost) / cost) * 100).toFixed(2).replace('.', ',');
        };
        const pairs = [
            { q: row.q1, h: row.h1 },
            { q: row.q2, h: row.h2 },
            { q: row.q3, h: row.h3 },
            { q: row.q4, h: row.h4 }
        ];
        return pairs
            .filter(p => Number(p.q) > 0 || Number(p.h) > 0)
            .map((p, i, arr) => {
                const nextQ = arr[i + 1] ? Math.max(Number(p.q), Number(arr[i + 1].q) - 1) : 99999;
                return {
                    min: String(Math.round(Number(p.q) || 0)),
                    max: String(Math.round(nextQ)),
                    margin: marginPct(Number(p.h) || 0),
                    harga: fmtIposNum(Number(p.h) || 0)
                };
            });
    }

    function ensureRefEntriesSaved() {
        const st = getState();
        if (!Array.isArray(st.units)) st.units = [];
        if (!Array.isArray(st.brands)) st.brands = [];
        if (!Array.isArray(st.itemTypes)) st.itemTypes = [];

        const unitSet = new Set(st.units.map(u => String(typeof u === 'string' ? u : (u?.code || '')).trim().toUpperCase()));
        const brandSet = new Set(st.brands.map(b => String(b?.name || b?.code || '').trim().toLowerCase()));

        _rows.forEach(r => {
            if (!_dirtyIds.has(r.uid)) return;
            const u = String(r.unit || '').trim().toUpperCase();
            if (u && !unitSet.has(u)) {
                st.units.push({ code: u, name: u, note: 'Dari Datasheet' });
                unitSet.add(u);
            }
            const b = String(r.brand || '').trim();
            if (b && !brandSet.has(b.toLowerCase())) {
                const code = b.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'MRK';
                st.brands.push({ code, name: b, note: 'Dari Datasheet' });
                brandSet.add(b.toLowerCase());
            }
        });
    }

    async function save() {
        const activeEl = document.activeElement;
        if (activeEl && activeEl.closest('#ds-tbody')) activeEl.blur();

        const errors = [];
        const baseCodes = new Map();
        const barcodeOwners = new Map();
        const normBc = (v) => {
            const raw = (typeof global.normalizeBarcodeValue === 'function')
                ? (global.normalizeBarcodeValue(v) || '')
                : String(v || '');
            return String(raw || '').trim().toUpperCase();
        };

        // Validate base rows for empty/duplicate codes and duplicate barcodes
        for (let i = 0; i < _rows.length; i++) {
            const r = _rows[i];
            if (!r.isBase) continue;
            const code = String(r.code || '').trim().toUpperCase();
            if (!code) {
                errors.push(`Baris ${i + 1}: Kode Item tidak boleh kosong (Nama: ${r.name || '-'}).`);
                continue;
            }
            if (baseCodes.has(code)) {
                errors.push(`Baris ${i + 1}: Kode Item duplikat "${code}".`);
                continue;
            }
            baseCodes.set(code, r);
            const bc = normBc(r.barcode);
            if (bc) {
                if (barcodeOwners.has(bc)) {
                    const prev = barcodeOwners.get(bc);
                    errors.push(`Baris ${i + 1}: Barcode "${bc}" duplikat dengan ${prev.label} (Kode: ${prev.code}).`);
                } else {
                    barcodeOwners.set(bc, { code, label: `Baris ${i + 1}` });
                }
            }
        }

        // Validate conversion (Satuan) rows for duplicate barcodes and valid conversion factor
        for (let i = 0; i < _rows.length; i++) {
            const r = _rows[i];
            if (r.isBase) continue;
            const code = String(r.code || '').trim().toUpperCase();
            const convNum = Number(r.conv);
            if (!Number.isFinite(convNum) || convNum <= 0) {
                errors.push(`Baris ${i + 1}: Nilai konversi satuan "${r.unit || '-'}" untuk Kode "${code}" harus lebih besar dari 0.`);
            }
            const bc = normBc(r.barcode);
            if (bc) {
                if (barcodeOwners.has(bc)) {
                    const prev = barcodeOwners.get(bc);
                    errors.push(`Baris ${i + 1}: Barcode satuan "${bc}" duplikat dengan ${prev.label} (Kode: ${prev.code}).`);
                } else {
                    barcodeOwners.set(bc, { code, label: `Baris ${i + 1} (${r.unit || 'Satuan'})` });
                }
            }
        }

        if (errors.length === 0) {
            const st = getState();
            if (!Array.isArray(st.items)) st.items = [];

            // Also guard barcode uniqueness against untouched existing master items not currently loaded in _rows
            const loadedOrigCodes = new Set(_rows.filter(r => r.isBase && !_newIds.has(r.uid)).map(r => String(r.origCode || r.code || '').trim().toUpperCase()));
            for (const existing of st.items) {
                if (!existing) continue;
                const exCode = String(existing.code || '').trim().toUpperCase();
                if (loadedOrigCodes.has(exCode)) continue;
                const exBc = normBc(existing.barcode);
                if (exBc && barcodeOwners.has(exBc)) {
                    const owner = barcodeOwners.get(exBc);
                    if (owner.code !== exCode) {
                        errors.push(`Barcode "${exBc}" (${owner.label}) sudah digunakan oleh item "${exCode}".`);
                    }
                }
                if (Array.isArray(existing.unitConversions)) {
                    for (const uc of existing.unitConversions) {
                        const uBc = normBc(uc?.barcode);
                        if (uBc && barcodeOwners.has(uBc)) {
                            const owner = barcodeOwners.get(uBc);
                            if (owner.code !== exCode) {
                                errors.push(`Barcode "${uBc}" (${owner.label}) sudah digunakan oleh satuan ${uc?.satuan || ''} pada item "${exCode}".`);
                            }
                        }
                    }
                }
            }
        }

        if (errors.length === 0) {
            const st = getState();
            if (!Array.isArray(st.items)) st.items = [];

            // Apply base rows first
            for (const r of _rows) {
                if (!r.isBase || !_dirtyIds.has(r.uid)) continue;
                const cleanCode = String(r.code || '').trim().toUpperCase();
                const isNew = _newIds.has(r.uid);

                let target = null;
                if (!isNew) {
                    if (typeof r.srcIndex === 'number' && st.items[r.srcIndex]) {
                        const cand = st.items[r.srcIndex];
                        if (String(cand.code || '').trim().toUpperCase() === r.origCode) target = cand;
                    }
                    if (!target) {
                        target = st.items.find(it => it && String(it.code || '').trim().toUpperCase() === r.origCode) || null;
                    }
                }

                if (target) {
                    const oldCode = String(target.code || '').trim().toUpperCase();
                    const oldCost = Math.round(Number(target.cost) || 0);
                    const nextCost = Math.round(Number(r.cost) || 0);
                    const hasFifoHistory = Boolean(
                        global.FifoEngine &&
                        typeof global.FifoEngine.hasItemHistoryInFifo === 'function' &&
                        global.FifoEngine.hasItemHistoryInFifo(oldCode || cleanCode)
                    );

                    target.code = cleanCode;
                    target.barcode = String(r.barcode || '').trim() || null;
                    target.name = String(r.name || '').trim() || cleanCode;
                    target.category = String(r.category || '').trim();
                    target.brand = String(r.brand || '').trim();
                    if ('merek' in target) target.merek = target.brand;
                    target.rack = String(r.rack || '').trim();
                    target.itemType = normalizeItemType(r.itemType);
                    target.unit = String(r.unit || 'PCS').trim().toUpperCase();
                    if (hasFifoHistory && nextCost !== oldCost) {
                        // Prevent silent overwrite of HPP when FIFO layers/history exist
                        target.cost = oldCost;
                        errors.push(`Kode "${cleanCode}": Harga Pokok (HPP) tidak diubah (${oldCost} -> ${nextCost}) karena item memiliki riwayat/layer FIFO. Gunakan menu Pembelian, Saldo Awal, atau Penyesuaian Stok agar FIFO tetap sinkron.`);
                    } else {
                        target.cost = nextCost;
                    }
                    target.price = Math.round(Number(r.price1) || 0);
                    target.wholesalePrice = Math.round(Number(r.lvl2) || 0);
                    target.price2 = Math.round(Number(r.lvl2) || 0);
                    target.price3 = Math.round(Number(r.lvl3) || 0);
                    target.price4 = Math.round(Number(r.lvl4) || 0);
                    target.levelPrices = buildLevelPrices(target.levelPrices, r);
                    // Always assign buildPriceTiers so clearing all tiers removes them (sets [])
                    target.priceTiers = buildPriceTiers(r);
                    target.notes = String(r.notes || '').trim();
                    target.basePoint = Math.round(Number(r.poin) || 0);
                    target.baseCommission = Math.round(Number(r.komisi) || 0);
                } else {
                    st.items.push({
                        code: cleanCode,
                        barcode: String(r.barcode || '').trim() || null,
                        name: String(r.name || '').trim() || cleanCode,
                        itemType: normalizeItemType(r.itemType),
                        category: String(r.category || '').trim() || 'Umum',
                        brand: String(r.brand || '').trim(),
                        rack: String(r.rack || '').trim(),
                        department: 'UTM',
                        hppSystem: 'FIFO',
                        taxInclude: 0,
                        sellStatus: 'aktif',
                        isSerial: false,
                        isConsignment: false,
                        unit: String(r.unit || 'PCS').trim().toUpperCase(),
                        stock: 0,
                        cost: Math.round(Number(r.cost) || 0),
                        price: Math.round(Number(r.price1) || 0),
                        wholesalePrice: Math.round(Number(r.lvl2) || 0),
                        price2: Math.round(Number(r.lvl2) || 0),
                        price3: Math.round(Number(r.lvl3) || 0),
                        price4: Math.round(Number(r.lvl4) || 0),
                        basePoint: Math.round(Number(r.poin) || 0),
                        baseCommission: Math.round(Number(r.komisi) || 0),
                        minStock: 0,
                        notes: String(r.notes || '').trim(),
                        levelPrices: buildLevelPrices([], r),
                        priceMode: _priceMode,
                        unitConversions: [],
                        priceTiers: buildPriceTiers(r),
                        priceDiscounts: []
                    });
                }
            }

            // Apply conversion (Satuan) rows
            for (const r of _rows) {
                if (r.isBase || !_dirtyIds.has(r.uid)) continue;
                const cleanCode = String(r.code || '').trim().toUpperCase();
                const target = st.items.find(it => it && String(it.code || '').trim().toUpperCase() === (r.origCode || cleanCode));
                if (!target) {
                    errors.push(`Satuan ${r.unit} untuk Kode Item "${cleanCode}" gagal disimpan (Item induk tidak ditemukan).`);
                    continue;
                }
                if (!Array.isArray(target.unitConversions)) target.unitConversions = [];
                const convObj = {
                    satuan: String(r.unit || '').trim().toUpperCase(),
                    poin: Math.round(Number(r.poin) || 0),
                    konversi: Number(r.conv) || 1,
                    barcode: String(r.barcode || '').trim(),
                    hpp: Math.round(Number(r.cost) || 0),
                    harga: Math.round(Number(r.price1) || 0),
                    komisi: Math.round(Number(r.komisi) || 0),
                    notes: String(r.notes || '').trim()
                };
                if (typeof r.convIndex === 'number' && r.convIndex >= 0 && target.unitConversions[r.convIndex]) {
                    target.unitConversions[r.convIndex] = convObj;
                } else {
                    const existIdx = target.unitConversions.findIndex(uc => String(uc?.satuan || '').trim().toUpperCase() === convObj.satuan);
                    if (existIdx >= 0) target.unitConversions[existIdx] = convObj;
                    else target.unitConversions.push(convObj);
                }
            }

            ensureRefEntriesSaved();

            try {
                if (typeof global.saveAppState === 'function') await global.saveAppState();
            } catch (err) {
                errors.push(`Gagal menyimpan ke penyimpanan: ${err?.message || 'Error tidak diketahui'}`);
            }

            if (typeof global.populateMasterCategoryRangeFilters === 'function') {
                try { global.populateMasterCategoryRangeFilters(); } catch (_) {}
            }
            if (typeof global.renderMasterItemsTable === 'function') {
                try { global.renderMasterItemsTable(); } catch (_) {}
            }
            if (typeof global.renderPriceList === 'function') {
                try { global.renderPriceList(); } catch (_) {}
            }

            _dirtyIds.clear();
            _newIds.clear();
            renderPane(true);
        }

        _lastReport = { mode: 'save', errors };
        const infoBtn = document.getElementById('ds-btn-info-proses');
        if (infoBtn) infoBtn.style.display = 'inline-flex';
        if (errors.length === 0) {
            toast('Data berhasil disimpan.', 'success');
        } else {
            openReportModal('save', errors);
        }
        return errors.length === 0;
    }

    function cancel() {
        if (_dirtyIds.size === 0) return;
        _dirtyIds.clear();
        _newIds.clear();
        renderPane(true);
    }

    function close() {
        if (_dirtyIds.size > 0) {
            showConfirmModal(
                'Perubahan Belum Disimpan',
                `Terdapat ${_dirtyIds.size} baris berubah yang belum disimpan. Simpan sebelum menutup?`,
                [
                    {
                        label: 'Simpan & Tutup',
                        action: async () => {
                            const ok = await save();
                            if (ok) closeViewNow();
                        }
                    },
                    {
                        label: 'Buang & Tutup',
                        action: () => {
                            _dirtyIds.clear();
                            _newIds.clear();
                            closeViewNow();
                        }
                    },
                    { label: 'Batal', action: () => {} }
                ]
            );
            return;
        }
        closeViewNow();
    }

    function closeViewNow() {
        if (typeof global.masterItemCloseView === 'function') {
            global.masterItemCloseView();
        } else if (typeof global.closeActiveTab === 'function') {
            global.closeActiveTab();
        }
    }

    // ==================== 5A. EXPORT EXCEL (5 TEMPLATE POLOS TANPA WARNA) ====================
    function getExportSpec(mode) {
        const baseH = ['Kode Item', 'Barcode', 'Nama Item', 'Jenis', 'Merek', 'Rak'];
        const baseW = [14, 16, 34, 16, 13, 10];
        if (mode === 'tanpa') {
            return {
                headers: [...baseH, 'Tipe Item', 'Satuan', 'Harga Pokok', 'Keterangan', 'Poin', 'Komisi Sales'],
                widths: [...baseW, 10, 9, 13, 22, 8, 12],
                rowMap: (r) => [r.code || '', r.barcode || '', r.name || '', r.category || '', r.brand || '', r.rack || '', r.itemType || 'INV', r.unit || 'PCS', Math.round(Number(r.cost) || 0), r.notes || '', Math.round(Number(r.poin) || 0), Math.round(Number(r.komisi) || 0)]
            };
        }
        if (mode === 'satu') {
            return {
                headers: [...baseH, 'Tipe Item', 'Satuan', 'Harga Pokok', 'Harga Jual', 'Keterangan', 'Poin', 'Komisi Sales'],
                widths: [...baseW, 10, 9, 13, 13, 22, 8, 12],
                rowMap: (r) => [r.code || '', r.barcode || '', r.name || '', r.category || '', r.brand || '', r.rack || '', r.itemType || 'INV', r.unit || 'PCS', Math.round(Number(r.cost) || 0), Math.round(Number(r.price1) || 0), r.notes || '', Math.round(Number(r.poin) || 0), Math.round(Number(r.komisi) || 0)]
            };
        }
        if (mode === 'satuan') {
            return {
                headers: [...baseH, 'Konversi', 'Tipe Item', 'Satuan', 'Harga Pokok', 'Harga Jual', 'Keterangan', 'Poin', 'Komisi Sales'],
                widths: [...baseW, 10, 10, 9, 13, 13, 22, 8, 12],
                rowMap: (r) => [r.code || '', r.barcode || '', r.name || '', r.category || '', r.brand || '', r.rack || '', Number(r.conv) || 1, r.itemType || 'INV', r.unit || 'PCS', Math.round(Number(r.cost) || 0), Math.round(Number(r.price1) || 0), r.notes || '', Math.round(Number(r.poin) || 0), Math.round(Number(r.komisi) || 0)]
            };
        }
        if (mode === 'jumlah') {
            return {
                headers: [...baseH, 'Konversi', 'Tipe Item', 'Satuan', 'Harga Pokok', 'Jumlah 1', 'Harga 1', 'Jumlah 2', 'Harga 2', 'Jumlah 3', 'Harga 3', 'Jumlah 4', 'Harga 4', 'Keterangan', 'Poin', 'Komisi Sales'],
                widths: [...baseW, 10, 10, 9, 13, 10, 12, 10, 12, 10, 12, 10, 12, 22, 8, 12],
                rowMap: (r) => [r.code || '', r.barcode || '', r.name || '', r.category || '', r.brand || '', r.rack || '', Number(r.conv) || 1, r.itemType || 'INV', r.unit || 'PCS', Math.round(Number(r.cost) || 0), Math.round(Number(r.q1) || 0), Math.round(Number(r.h1) || 0), Math.round(Number(r.q2) || 0), Math.round(Number(r.h2) || 0), Math.round(Number(r.q3) || 0), Math.round(Number(r.h3) || 0), Math.round(Number(r.q4) || 0), Math.round(Number(r.h4) || 0), r.notes || '', Math.round(Number(r.poin) || 0), Math.round(Number(r.komisi) || 0)]
            };
        }
        // level (17 kolom)
        return {
            headers: [...baseH, 'Konversi', 'Tipe Item', 'Satuan', 'Harga Pokok', 'Harga Level 1', 'Harga Level 2', 'Harga Level 3', 'Harga Level 4', 'Keterangan', 'Poin', 'Komisi Sales'],
            widths: [...baseW, 10, 10, 9, 13, 13, 13, 13, 13, 22, 8, 12],
            rowMap: (r) => [r.code || '', r.barcode || '', r.name || '', r.category || '', r.brand || '', r.rack || '', Number(r.conv) || 1, r.itemType || 'INV', r.unit || 'PCS', Math.round(Number(r.cost) || 0), Math.round(Number(r.lvl1) || 0), Math.round(Number(r.lvl2) || 0), Math.round(Number(r.lvl3) || 0), Math.round(Number(r.lvl4) || 0), r.notes || '', Math.round(Number(r.poin) || 0), Math.round(Number(r.komisi) || 0)]
        };
    }

    function exportExcel() {
        const list = getFilteredAndSortedRows();
        const spec = getExportSpec(_priceMode);
        const modeMeta = PRICE_MODES[_priceMode] || PRICE_MODES.satu;
        const dataRows = list.map(spec.rowMap);
        const stamp = new Date().toISOString().slice(0, 10);
        const fileName = `Datasheet_${modeMeta.fileTag}_${stamp}.xlsx`;

        if (typeof global.XLSX !== 'undefined') {
            const aoa = [spec.headers, ...dataRows];
            const wb = global.XLSX.utils.book_new();
            const ws = global.XLSX.utils.aoa_to_sheet(aoa);
            ws['!cols'] = spec.widths.map(wch => ({ wch }));
            global.XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
            global.XLSX.writeFile(wb, fileName);
            toast(`${list.length} baris diekspor (${modeMeta.label}).`, 'success');
            return;
        }

        // CSV fallback
        const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = [spec.headers.map(csvCell).join(','), ...dataRows.map(r => r.map(csvCell).join(','))].join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName.replace(/\.xlsx$/i, '.csv');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast(`${list.length} baris diekspor ke CSV (${modeMeta.label}).`, 'success');
    }

    // ==================== 5B. MODAL DIALOG IMPORT ITEM DARI EXCEL ====================
    function openImportModal() {
        _importWorkbook = null;
        _importFileName = '';
        _importSheetNames = [];
        _importSelectedSheet = '';
        _importIsCsv = false;
        _importCsvText = '';
        _importProcessing = false;

        let modal = document.getElementById(IMPORT_MODAL_ID);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = IMPORT_MODAL_ID;
            modal.className = 'ipos5-ds-overlay hidden';
            document.body.appendChild(modal);
        }

        const modeLabel = (PRICE_MODES[_priceMode] || PRICE_MODES.satu).label;

        modal.innerHTML = `
            <div class="ipos5-ds-dialog-import" role="dialog" aria-modal="true" aria-label="Import Item dari Excel">
                <div class="ipos5-ds-dlg-titlebar">
                    <div class="ipos5-ds-dlg-title-left">
                        ${SVG.gearTeal}
                        <span>Import Item dari Excel</span>
                    </div>
                    <button type="button" class="ipos5-ds-dlg-close" onclick="DatasheetModule.closeImportModal()" aria-label="Tutup">&times;</button>
                </div>

                <div class="ipos5-ds-import-body">
                    <div style="font-weight:700;margin-bottom:4px;">IMPORT DATA ITEM DATASHEET</div>
                    <div style="margin-bottom:8px;">Import Data Item berfungsi untuk memindahkan data Item dari File Excel ke Program.</div>

                    <div style="margin-bottom:4px;">Beberapa hal penting yang harus diketahui adalah :</div>
                    <div style="padding-left:2px;line-height:1.45;">
                        <div>1. Kolom pada Excel harus sama sesuai dengan kolom datasheet.</div>
                        <div style="padding-left:14px;">Format file Excel diambil dari export dari datasheet.</div>
                        <div>2. Format excel sesuai dengan tipe harga yang dipilih.</div>
                        <div>3. BACKUP DATA sebelum memulai import dari Excel.</div>
                    </div>

                    <div class="ipos5-ds-import-warn">
                        PASTIKAN ANDA SUDAH MEMBACKUP DATA<br>SEBELUM IMPORT/UPDATE.
                    </div>

                    <div class="ipos5-ds-form-row">
                        <span class="ipos5-ds-form-label">Tipe Harga :</span>
                        <span style="color:#DC2626;font-weight:700;">${esc(modeLabel)}</span>
                    </div>

                    <div class="ipos5-ds-form-row">
                        <label class="ipos5-ds-form-label" for="ds-imp-filename">Nama File :</label>
                        <input type="text" id="ds-imp-filename" readonly value=""
                            style="width:220px;height:22px;padding:0 5px;font-size:11px;background:#FFFFFF;border:1px solid #9CA3AF;color:#1F2937;">
                        <button type="button" class="ipos5-ds-browse-btn" onclick="DatasheetModule.triggerBrowseFile()">
                            ${SVG.folderPurple}
                            <span>Browse...</span>
                        </button>
                        <input type="file" id="ds-imp-file-input" accept=".xlsx,.xls,.csv" style="display:none;"
                            onchange="DatasheetModule.onImportFileSelected(this)">
                    </div>

                    <div class="ipos5-ds-form-row">
                        <label class="ipos5-ds-form-label" for="ds-imp-sheet">Worksheet :</label>
                        <select id="ds-imp-sheet" style="width:150px;height:22px;font-size:11px;background:#FFFFFF;border:1px solid #9CA3AF;color:#1F2937;"
                            onchange="DatasheetModule.onImportSheetChange(this.value)">
                            <option value=""></option>
                        </select>
                    </div>

                    <div class="ipos5-ds-form-row">
                        <label class="ipos5-ds-form-label" for="ds-imp-header">Import Header :</label>
                        <input type="checkbox" id="ds-imp-header" style="margin:0;width:13px;height:13px;cursor:pointer;">
                    </div>

                    <div class="ipos5-ds-progress-outer">
                        <div id="ds-imp-progress" class="ipos5-ds-progress-inner"></div>
                    </div>

                    <div style="display:flex;justify-content:center;margin:8px 0 6px 0;">
                        <button type="button" id="ds-imp-btn-proses" class="ipos5-ds-proses-btn" onclick="DatasheetModule.processImport()">
                            ${SVG.gearTealSm}
                            <span>PROSES</span>
                        </button>
                    </div>

                    <div style="display:flex;justify-content:flex-end;margin-top:6px;">
                        <button type="button" class="ipos5-ds-dlg-tutup-btn" onclick="DatasheetModule.closeImportModal()">
                            ${SVG.closeArrowLeft}
                            <span>Tutup</span>
                        </button>
                    </div>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
    }

    function closeImportModal() {
        const modal = document.getElementById(IMPORT_MODAL_ID);
        if (modal) modal.classList.add('hidden');
        _importProcessing = false;
    }

    function triggerBrowseFile() {
        const inp = document.getElementById('ds-imp-file-input');
        if (inp) {
            inp.value = '';
            inp.click();
        }
    }

    function onImportSheetChange(val) {
        _importSelectedSheet = val || '';
    }

    function onImportFileSelected(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        const name = file.name || 'file.xlsx';
        _importFileName = name;

        const fnEl = document.getElementById('ds-imp-filename');
        const sheetEl = document.getElementById('ds-imp-sheet');
        const progEl = document.getElementById('ds-imp-progress');
        if (fnEl) fnEl.value = name;
        if (progEl) progEl.style.width = '0%';

        const isCsv = /\.csv$/i.test(name);
        _importIsCsv = isCsv;
        _importWorkbook = null;
        _importCsvText = '';
        _importSheetNames = [];
        _importSelectedSheet = '';

        const reader = new FileReader();
        reader.onerror = () => {
            showFileLockedWarning(name);
        };
        reader.onload = (ev) => {
            try {
                if (isCsv) {
                    _importCsvText = String(ev.target.result || '');
                    _importSheetNames = ['Sheet1'];
                    _importSelectedSheet = 'Sheet1';
                } else {
                    if (typeof global.XLSX === 'undefined') {
                        throw new Error('Library XLSX belum tersedia');
                    }
                    const wb = global.XLSX.read(ev.target.result, { type: 'array' });
                    if (!wb || !Array.isArray(wb.SheetNames) || wb.SheetNames.length === 0) {
                        throw new Error('Worksheet tidak ditemukan');
                    }
                    _importWorkbook = wb;
                    _importSheetNames = wb.SheetNames.slice();
                    _importSelectedSheet = _importSheetNames[0];
                }
                if (sheetEl) {
                    sheetEl.innerHTML = _importSheetNames
                        .map(sn => `<option value="${esc(sn)}" ${sn === _importSelectedSheet ? 'selected' : ''}>${esc(sn)}</option>`)
                        .join('');
                }
            } catch (_) {
                if (sheetEl) sheetEl.innerHTML = '<option value=""></option>';
                showFileLockedWarning(name);
            }
        };

        try {
            if (isCsv) reader.readAsText(file, 'utf-8');
            else reader.readAsArrayBuffer(file);
        } catch (_) {
            showFileLockedWarning(name);
        }
    }

    function parseCsvFallback(text) {
        const rows = [];
        let cur = '';
        let row = [];
        let inQuotes = false;
        const firstLine = text.split(/\r?\n/)[0] || '';
        const delim = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (ch === '"') {
                if (inQuotes && text[i + 1] === '"') { cur += '"'; i++; }
                else inQuotes = !inQuotes;
            } else if (ch === delim && !inQuotes) {
                row.push(cur); cur = '';
            } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
                if (ch === '\r' && text[i + 1] === '\n') i++;
                row.push(cur); cur = '';
                if (row.some(c => String(c).trim() !== '')) rows.push(row);
                row = [];
            } else {
                cur += ch;
            }
        }
        row.push(cur);
        if (row.some(c => String(c).trim() !== '')) rows.push(row);
        return rows;
    }

    function mapHeaderKey(rawHeader) {
        const k = String(rawHeader ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!k) return null;
        if (['kodeitem', 'kode', 'kodebarang', 'kditem', 'code', 'sku', 'plu'].includes(k)) return 'code';
        if (['barcode', 'kodebarcode', 'nobarcode', 'ean', 'upc'].includes(k)) return 'barcode';
        if (['namaitem', 'nama', 'namabarang', 'namaproduk', 'name'].includes(k)) return 'name';
        if (['jenis', 'kategori', 'jeniskategori', 'category'].includes(k)) return 'category';
        if (['merek', 'merk', 'brand'].includes(k)) return 'brand';
        if (['rak', 'rack', 'lokasi'].includes(k)) return 'rack';
        if (['konversi', 'conversion', 'isi'].includes(k)) return 'conv';
        if (['tipeitem', 'tipe', 'itemtype'].includes(k)) return 'itemType';
        if (['satuan', 'sat', 'unit', 'uom'].includes(k)) return 'unit';
        if (['hargapokok', 'hpp', 'hargabeli', 'modal', 'cost'].includes(k)) return 'cost';
        if (['hargajual', 'hargaumum', 'price', 'price1'].includes(k)) return 'price1';
        if (['jumlah1', 'jml1', 'qty1'].includes(k)) return 'q1';
        if (['harga1', 'hrg1'].includes(k)) return 'h1';
        if (['jumlah2', 'jml2', 'qty2'].includes(k)) return 'q2';
        if (['harga2', 'hrg2'].includes(k)) return 'h2';
        if (['jumlah3', 'jml3', 'qty3'].includes(k)) return 'q3';
        if (['harga3', 'hrg3'].includes(k)) return 'h3';
        if (['jumlah4', 'jml4', 'qty4'].includes(k)) return 'q4';
        if (['harga4', 'hrg4'].includes(k)) return 'h4';
        if (['hargalevel1', 'hargajual1', 'level1', 'hj1'].includes(k)) return 'lvl1';
        if (['hargalevel2', 'hargajual2', 'level2', 'hj2'].includes(k)) return 'lvl2';
        if (['hargalevel3', 'hargajual3', 'level3', 'hj3'].includes(k)) return 'lvl3';
        if (['hargalevel4', 'hargajual4', 'level4', 'hj4'].includes(k)) return 'lvl4';
        if (['keterangan', 'ket', 'notes', 'deskripsi'].includes(k)) return 'notes';
        if (['poin', 'point'].includes(k)) return 'poin';
        if (['komisisales', 'komisi', 'commission'].includes(k)) return 'komisi';
        return null;
    }

    function positionalKeysForMode(mode) {
        if (mode === 'tanpa') return ['code', 'barcode', 'name', 'category', 'brand', 'rack', 'itemType', 'unit', 'cost', 'notes', 'poin', 'komisi'];
        if (mode === 'satu') return ['code', 'barcode', 'name', 'category', 'brand', 'rack', 'itemType', 'unit', 'cost', 'price1', 'notes', 'poin', 'komisi'];
        if (mode === 'satuan') return ['code', 'barcode', 'name', 'category', 'brand', 'rack', 'conv', 'itemType', 'unit', 'cost', 'price1', 'notes', 'poin', 'komisi'];
        if (mode === 'jumlah') return ['code', 'barcode', 'name', 'category', 'brand', 'rack', 'conv', 'itemType', 'unit', 'cost', 'q1', 'h1', 'q2', 'h2', 'q3', 'h3', 'q4', 'h4', 'notes', 'poin', 'komisi'];
        return ['code', 'barcode', 'name', 'category', 'brand', 'rack', 'conv', 'itemType', 'unit', 'cost', 'lvl1', 'lvl2', 'lvl3', 'lvl4', 'notes', 'poin', 'komisi'];
    }

    function processImport() {
        if (_importProcessing) return;
        const name = _importFileName || (document.getElementById('ds-imp-filename')?.value || '').trim();
        if (!name || (!_importWorkbook && !_importIsCsv)) {
            showFileLockedWarning(name || 'file.xlsx');
            return;
        }

        let aoa = [];
        try {
            if (_importIsCsv) {
                aoa = parseCsvFallback(_importCsvText);
            } else {
                const wsName = _importSelectedSheet || _importSheetNames[0];
                const ws = _importWorkbook.Sheets[wsName];
                if (!ws) throw new Error('Worksheet tidak ditemukan');
                aoa = global.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
            }
        } catch (_) {
            showFileLockedWarning(name);
            return;
        }

        const importHeader = Boolean(document.getElementById('ds-imp-header')?.checked);
        const progEl = document.getElementById('ds-imp-progress');
        const btnEl = document.getElementById('ds-imp-btn-proses');
        _importProcessing = true;
        if (btnEl) btnEl.disabled = true;

        // Build column map from header row if it looks like headers, otherwise positional for active mode
        const defaultKeys = positionalKeysForMode(_priceMode);
        const colMap = {};
        let firstRowIsHeader = false;
        if (aoa.length > 0 && Array.isArray(aoa[0])) {
            const tempMap = {};
            let matches = 0;
            aoa[0].forEach((cell, idx) => {
                const k = mapHeaderKey(cell);
                if (k && !(k in tempMap)) {
                    tempMap[k] = idx;
                    matches++;
                }
            });
            if (matches >= 2 && ('code' in tempMap)) {
                firstRowIsHeader = true;
                Object.assign(colMap, tempMap);
            }
        }
        if (!firstRowIsHeader) {
            defaultKeys.forEach((k, idx) => { colMap[k] = idx; });
        }

        const startIdx = importHeader ? 0 : (firstRowIsHeader ? 1 : 0);
        const dataRows = aoa.slice(startIdx).filter(r => Array.isArray(r) && r.some(c => String(c ?? '').trim() !== ''));
        const errors = [];

        // Animate progress bar smoothly while applying rows
        let pct = 10;
        if (progEl) progEl.style.width = `${pct}%`;

        const timer = setInterval(() => {
            pct = Math.min(100, pct + 18);
            if (progEl) progEl.style.width = `${pct}%`;
            if (pct >= 100) {
                clearInterval(timer);
                finalizeImportRows(dataRows, colMap, startIdx, errors);
                _importProcessing = false;
                if (btnEl) btnEl.disabled = false;
            }
        }, 55);
    }

    function finalizeImportRows(dataRows, colMap, startIdx, errors) {
        const isSatuanMode = (_priceMode === 'satuan');
        const baseMap = new Map();
        const convMap = new Map(); // `${code}__${unit}` -> row
        _rows.forEach(r => {
            const c = String(r.code || '').trim().toUpperCase();
            if (!c) return;
            if (r.isBase) baseMap.set(c, r);
            else convMap.set(`${c}__${String(r.unit || '').trim().toUpperCase()}`, r);
        });

        dataRows.forEach((arr, i) => {
            const rowNo = startIdx + i + 1;
            const get = (k) => (k in colMap ? arr[colMap[k]] : undefined);
            const rawCode = String(get('code') ?? '').trim().toUpperCase();
            if (!rawCode) {
                errors.push(`Baris ${rowNo}: Kolom Kode Item kosong.`);
                return;
            }
            const unit = String(get('unit') ?? 'PCS').trim().toUpperCase() || 'PCS';
            const conv = Math.max(0.01, parseNum(get('conv') ?? 1) || 1);

            const applyCommon = (row) => {
                if ('barcode' in colMap) row.barcode = String(get('barcode') ?? '').trim();
                if ('name' in colMap && String(get('name') ?? '').trim() !== '') row.name = String(get('name')).trim();
                if ('category' in colMap) row.category = String(get('category') ?? '').trim();
                if ('brand' in colMap) row.brand = String(get('brand') ?? '').trim();
                if ('rack' in colMap) row.rack = String(get('rack') ?? '').trim();
                if ('conv' in colMap && String(get('conv') ?? '').trim() !== '') row.conv = conv;
                if ('itemType' in colMap && String(get('itemType') ?? '').trim() !== '') row.itemType = normalizeItemType(get('itemType'));
                if ('unit' in colMap && unit) row.unit = unit;
                if ('cost' in colMap && String(get('cost') ?? '').trim() !== '') row.cost = Math.max(0, Math.round(parseNum(get('cost'))));
                if ('price1' in colMap && String(get('price1') ?? '').trim() !== '') {
                    const p = Math.max(0, Math.round(parseNum(get('price1'))));
                    row.price1 = p;
                    if (row.isBase && _priceMode === 'satu') row.lvl1 = p;
                }
                if ('q1' in colMap && String(get('q1') ?? '').trim() !== '') row.q1 = Math.max(0, Math.round(parseNum(get('q1'))));
                if ('h1' in colMap && String(get('h1') ?? '').trim() !== '') row.h1 = Math.max(0, Math.round(parseNum(get('h1'))));
                if ('q2' in colMap && String(get('q2') ?? '').trim() !== '') row.q2 = Math.max(0, Math.round(parseNum(get('q2'))));
                if ('h2' in colMap && String(get('h2') ?? '').trim() !== '') row.h2 = Math.max(0, Math.round(parseNum(get('h2'))));
                if ('q3' in colMap && String(get('q3') ?? '').trim() !== '') row.q3 = Math.max(0, Math.round(parseNum(get('q3'))));
                if ('h3' in colMap && String(get('h3') ?? '').trim() !== '') row.h3 = Math.max(0, Math.round(parseNum(get('h3'))));
                if ('q4' in colMap && String(get('q4') ?? '').trim() !== '') row.q4 = Math.max(0, Math.round(parseNum(get('q4'))));
                if ('h4' in colMap && String(get('h4') ?? '').trim() !== '') row.h4 = Math.max(0, Math.round(parseNum(get('h4'))));
                if ('lvl1' in colMap && String(get('lvl1') ?? '').trim() !== '') {
                    row.lvl1 = Math.max(0, Math.round(parseNum(get('lvl1'))));
                    if (row.isBase && _priceMode === 'level') row.price1 = row.lvl1;
                }
                if ('lvl2' in colMap && String(get('lvl2') ?? '').trim() !== '') row.lvl2 = Math.max(0, Math.round(parseNum(get('lvl2'))));
                if ('lvl3' in colMap && String(get('lvl3') ?? '').trim() !== '') row.lvl3 = Math.max(0, Math.round(parseNum(get('lvl3'))));
                if ('lvl4' in colMap && String(get('lvl4') ?? '').trim() !== '') row.lvl4 = Math.max(0, Math.round(parseNum(get('lvl4'))));
                if ('notes' in colMap) row.notes = String(get('notes') ?? '').trim();
                if ('poin' in colMap && String(get('poin') ?? '').trim() !== '') row.poin = Math.max(0, Math.round(parseNum(get('poin'))));
                if ('komisi' in colMap && String(get('komisi') ?? '').trim() !== '') row.komisi = Math.max(0, Math.round(parseNum(get('komisi'))));
            };

            const existingBase = baseMap.get(rawCode);
            if (isSatuanMode && existingBase && existingBase.unit !== unit) {
                const cKey = `${rawCode}__${unit}`;
                if (convMap.has(cKey)) {
                    const cr = convMap.get(cKey);
                    applyCommon(cr);
                    _dirtyIds.add(cr.uid);
                } else {
                    const uid = `ds_${_uidCounter++}`;
                    const newConv = {
                        uid,
                        srcIndex: existingBase.srcIndex,
                        origCode: rawCode,
                        isBase: false,
                        convIndex: -1,
                        code: rawCode,
                        barcode: '',
                        name: existingBase.name,
                        category: existingBase.category,
                        brand: existingBase.brand,
                        rack: existingBase.rack,
                        conv,
                        itemType: existingBase.itemType,
                        unit,
                        cost: 0,
                        price1: 0,
                        q1: 0, h1: 0, q2: 0, h2: 0, q3: 0, h3: 0, q4: 0, h4: 0,
                        lvl1: 0, lvl2: 0, lvl3: 0, lvl4: 0,
                        notes: existingBase.notes,
                        poin: 0,
                        komisi: 0
                    };
                    applyCommon(newConv);
                    _rows.push(newConv);
                    convMap.set(cKey, newConv);
                    _newIds.add(uid);
                    _dirtyIds.add(uid);
                }
            } else if (existingBase) {
                applyCommon(existingBase);
                _dirtyIds.add(existingBase.uid);
            } else {
                const uid = `ds_${_uidCounter++}`;
                const newRow = {
                    uid,
                    srcIndex: -1,
                    origCode: '',
                    isBase: true,
                    convIndex: -1,
                    code: rawCode,
                    barcode: '',
                    name: rawCode,
                    category: '',
                    brand: '',
                    rack: '',
                    conv: 1,
                    itemType: 'INV',
                    unit,
                    cost: 0,
                    price1: 0,
                    q1: 0, h1: 0, q2: 0, h2: 0, q3: 0, h3: 0, q4: 0, h4: 0,
                    lvl1: 0, lvl2: 0, lvl3: 0, lvl4: 0,
                    notes: '',
                    poin: 0,
                    komisi: 0
                };
                applyCommon(newRow);
                _rows.push(newRow);
                baseMap.set(rawCode, newRow);
                _newIds.add(uid);
                _dirtyIds.add(uid);
            }
        });

        renderTable();
        _lastReport = { mode: 'import', errors };
        const infoBtn = document.getElementById('ds-btn-info-proses');
        if (infoBtn) infoBtn.style.display = 'inline-flex';
        openReportModal('import', errors);
    }

    // ==================== 5C. DIALOG PERINGATAN FILE TERKUNCI (iPos Profesional 5.0.1.4) ====================
    function showFileLockedWarning(fileName) {
        const cleanName = String(fileName || 'file.xlsx');
        let modal = document.getElementById(WARN_MODAL_ID);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = WARN_MODAL_ID;
            modal.className = 'ipos5-ds-overlay z-warn hidden';
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="ipos5-ds-dialog-warn" role="alertdialog" aria-modal="true" aria-label="iPos Profesional 5.0.1.4">
                <div class="ipos5-ds-warn-titlebar">
                    <span>iPos Profesional 5.0.1.4</span>
                    <button type="button" class="ipos5-ds-dlg-close" onclick="DatasheetModule.closeWarnModal()" aria-label="Tutup">&times;</button>
                </div>
                <div class="ipos5-ds-warn-body">
                    <div class="ipos5-ds-warn-icon">i</div>
                    <div style="word-break:break-word;">
                        Gagal Membuka File ${esc(cleanName)}.<br>
                        Pesanan Error : The process cannot access the file '${esc(cleanName)}' because it is being used by another process.
                    </div>
                </div>
                <div class="ipos5-ds-warn-footer">
                    <button type="button" id="ds-warn-ok-btn" class="ipos5-ds-warn-ok" onclick="DatasheetModule.closeWarnModal()">OK</button>
                </div>
            </div>
        `;
        modal.classList.remove('hidden');
        requestAnimationFrame(() => document.getElementById('ds-warn-ok-btn')?.focus());
    }

    function closeWarnModal() {
        const modal = document.getElementById(WARN_MODAL_ID);
        if (modal) modal.classList.add('hidden');
    }

    // ==================== 5D. MODAL DIALOG LAPORAN PROSES ====================
    function openReportModal(mode, errors) {
        let modal = document.getElementById(REPORT_MODAL_ID);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = REPORT_MODAL_ID;
            modal.className = 'ipos5-ds-overlay z-report hidden';
            document.body.appendChild(modal);
        }

        const isImport = (mode === 'import');
        const headingHtml = isImport
            ? 'Proses Import Selesai.<br>Laporan Import dapat dilihat dibawah ini :'
            : 'Proses Simpan Data Selesai.<br>Laporan Simpan Data dapat dilihat dibawah ini :';

        const errList = Array.isArray(errors) ? errors : [];
        const logText = errList.length > 0
            ? errList.join('\n')
            : (isImport ? 'Tidak ada Error pada proses Import data.' : 'Tidak ada error pada proses simpan data.');

        modal.innerHTML = `
            <div class="ipos5-ds-dialog-report" role="dialog" aria-modal="true" aria-label="Laporan Proses">
                <div class="ipos5-ds-dlg-titlebar">
                    <div class="ipos5-ds-dlg-title-left">
                        ${SVG.docBlueTitle}
                        <span>Laporan Proses</span>
                    </div>
                    <button type="button" class="ipos5-ds-dlg-close" onclick="DatasheetModule.closeReportModal()" aria-label="Tutup">&times;</button>
                </div>
                <div class="ipos5-ds-report-head">
                    <div class="ipos5-ds-report-icon">i</div>
                    <div style="padding-top:4px;">${headingHtml}</div>
                </div>
                <div class="ipos5-ds-report-log" readonly>${esc(logText)}</div>
                <div class="ipos5-ds-report-footer">
                    <button type="button" id="ds-report-close-btn" class="ipos5-ds-dlg-tutup-btn" onclick="DatasheetModule.closeReportModal()">
                        ${SVG.closeArrowLeft}
                        <span>Tutup</span>
                    </button>
                </div>
            </div>
        `;
        modal.classList.remove('hidden');
        requestAnimationFrame(() => document.getElementById('ds-report-close-btn')?.focus());
    }

    function openLastReport() {
        if (!_lastReport) return;
        openReportModal(_lastReport.mode, _lastReport.errors);
    }

    function closeReportModal() {
        const modal = document.getElementById(REPORT_MODAL_ID);
        if (modal) modal.classList.add('hidden');
    }

    // ==================== CONFIRM DIALOG (PLAIN DESKTOP STYLE) ====================
    function showConfirmModal(title, message, buttons) {
        let modal = document.getElementById(CONFIRM_MODAL_ID);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = CONFIRM_MODAL_ID;
            modal.className = 'ipos5-ds-overlay z-warn hidden';
            document.body.appendChild(modal);
        }
        const actions = buttons || [];
        modal._actions = actions;
        const btnsHtml = actions.map((b, i) => `
            <button type="button" class="ipos5-ds-act-btn" style="width:auto;min-width:74px;height:24px;padding:0 10px;" onclick="DatasheetModule._runConfirmAction(${i})">
                ${esc(b.label)}
            </button>
        `).join('');

        modal.innerHTML = `
            <div class="ipos5-ds-dialog-warn" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
                <div class="ipos5-ds-warn-titlebar">
                    <span>${esc(title)}</span>
                    <button type="button" class="ipos5-ds-dlg-close" onclick="document.getElementById('${CONFIRM_MODAL_ID}').classList.add('hidden')" aria-label="Tutup">&times;</button>
                </div>
                <div class="ipos5-ds-warn-body">
                    <div class="ipos5-ds-warn-icon">i</div>
                    <div>${esc(message)}</div>
                </div>
                <div class="ipos5-ds-warn-footer" style="gap:6px;">
                    ${btnsHtml}
                </div>
            </div>
        `;
        modal.classList.remove('hidden');
    }

    function _runConfirmAction(idx) {
        const modal = document.getElementById(CONFIRM_MODAL_ID);
        if (!modal) return;
        const act = modal._actions?.[idx]?.action;
        modal.classList.add('hidden');
        if (typeof act === 'function') act();
    }

    // ==================== KEYBOARD SHORTCUTS ====================
    function isPaneVisible() {
        const pane = document.getElementById(PANE_ID);
        const view = document.getElementById('view-masterdata');
        return Boolean(pane && !pane.classList.contains('hidden') && view && !view.classList.contains('hidden'));
    }

    function bindGlobalShortcutsOnce() {
        if (_eventsBound) return;
        _eventsBound = true;
        document.addEventListener('keydown', (e) => {
            const reportOpen = !document.getElementById(REPORT_MODAL_ID)?.classList.contains('hidden') && Boolean(document.getElementById(REPORT_MODAL_ID));
            const warnOpen = !document.getElementById(WARN_MODAL_ID)?.classList.contains('hidden') && Boolean(document.getElementById(WARN_MODAL_ID));
            const importOpen = !document.getElementById(IMPORT_MODAL_ID)?.classList.contains('hidden') && Boolean(document.getElementById(IMPORT_MODAL_ID));
            const confirmOpen = !document.getElementById(CONFIRM_MODAL_ID)?.classList.contains('hidden') && Boolean(document.getElementById(CONFIRM_MODAL_ID));

            if (e.key === 'Escape') {
                if (reportOpen) { e.preventDefault(); closeReportModal(); return; }
                if (warnOpen) { e.preventDefault(); closeWarnModal(); return; }
                if (confirmOpen) { e.preventDefault(); document.getElementById(CONFIRM_MODAL_ID).classList.add('hidden'); return; }
                if (importOpen) { e.preventDefault(); closeImportModal(); return; }
                if (isPaneVisible()) { e.preventDefault(); cancel(); }
                return;
            }

            if (!isPaneVisible() || reportOpen || warnOpen || importOpen || confirmOpen) return;

            if (e.key === 'F8') {
                e.preventDefault();
                save();
                return;
            }
            if (e.key === 'F2') {
                e.preventDefault();
                const kw = document.getElementById('ds-kw1');
                if (kw) { kw.focus(); kw.select(); }
            }
        });
    }

    global.DatasheetModule = {
        renderPane,
        setKeyword1,
        setKeyword2,
        setBrand,
        setPriceMode,
        setSortBy,
        setSortDir,
        applySearch,
        refresh,
        save,
        cancel,
        close,
        isDirty: () => _dirtyIds.size > 0,
        exportExcel,
        openImportModal,
        closeImportModal,
        triggerBrowseFile,
        onImportFileSelected,
        onImportSheetChange,
        processImport,
        showFileLockedWarning,
        closeWarnModal,
        openReportModal,
        openLastReport,
        closeReportModal,
        selectRow,
        loadMore,
        onCellFocus,
        onCellBlur,
        onCellInput,
        onCellKeydown,
        _runConfirmAction
    };
})(window);
