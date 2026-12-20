/**
 * OpnameModule - Replika 100% Desktop iPos 5.0:
 * 1. Form Opname Item : Mode Scan 1 per 1 (latar putih polos #FFFFFF, Tahoma 11px)
 * 2. Modal Popup Opname Item List (max-width: 920px, 11 kolom asli + indikator ▸)
 * 3. Modal Popup Import Item dari Excel — Import Data Opname (max-width: 470px)
 * 4. Modal Cari Item untuk pemilihan cepat kode barang / barcode
 */
(function (global) {
    'use strict';

    const PANE_ID = 'mpane-opname';
    const STYLE_ID = 'ipos5-opname-styles';
    const LIST_MODAL_ID = 'opn-list-modal';
    const IMPORT_MODAL_ID = 'opn-import-modal';
    const PICKER_MODAL_ID = 'opn-item-picker-modal';

    // ==================== CUSTOM INLINE SVG ICONS (SHARP, DESKTOP iPOS 5.0) ====================
    const SVG = {
        search: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <circle cx="6.8" cy="6.8" r="4.4" fill="#DBEAFE" stroke="#0284C7" stroke-width="1.6"/>
            <path d="M10.2 10.2L14 14" stroke="#0369A1" stroke-width="2" stroke-linecap="round"/>
            <path d="M5 5.4C5.4 4.8 6.1 4.4 6.8 4.4" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round"/>
        </svg>`,
        searchBlue: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <circle cx="6.8" cy="6.8" r="4.4" fill="#DBEAFE" stroke="#0284C7" stroke-width="1.7"/>
            <path d="M10.2 10.2L14 14" stroke="#0284C7" stroke-width="2.1" stroke-linecap="round"/>
        </svg>`,
        refreshRed: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M13 8A5 5 0 1 1 11.4 4.3" stroke="#DC2626" stroke-width="1.8" stroke-linecap="round"/>
            <path d="M12.6 2.2V5.3H9.5" stroke="#DC2626" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        save: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M2.5 2.5H11.5L13.5 4.5V13.5H2.5V2.5Z" fill="#2563EB" stroke="#1E3A8A" stroke-width="1"/>
            <rect x="4.5" y="2.5" width="5.5" height="4" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="0.7"/>
            <rect x="7.8" y="3.2" width="1.2" height="2.6" fill="#1E3A8A"/>
            <rect x="4" y="8.8" width="8" height="4.7" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="0.7"/>
        </svg>`,
        gridIcon: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="1.5" y="2" width="13" height="12" rx="1" fill="#FFFFFF" stroke="#0284C7" stroke-width="1.2"/>
            <rect x="1.5" y="2" width="13" height="3.2" fill="#0284C7"/>
            <line x1="6" y1="5.2" x2="6" y2="14" stroke="#93C5FD" stroke-width="1"/>
            <line x1="10.2" y1="5.2" x2="10.2" y2="14" stroke="#93C5FD" stroke-width="1"/>
            <line x1="1.5" y1="8.3" x2="14.5" y2="8.3" stroke="#93C5FD" stroke-width="1"/>
            <line x1="1.5" y1="11.2" x2="14.5" y2="11.2" stroke="#93C5FD" stroke-width="1"/>
        </svg>`,
        excelImport: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="4.5" y="1.6" width="9.8" height="12.8" rx="0.8" fill="#FFFFFF" stroke="#15803D" stroke-width="1.1"/>
            <line x1="8.2" y1="4.8" x2="12.4" y2="4.8" stroke="#86EFAC" stroke-width="1"/>
            <line x1="8.2" y1="7.8" x2="12.4" y2="7.8" stroke="#86EFAC" stroke-width="1"/>
            <line x1="8.2" y1="10.8" x2="12.4" y2="10.8" stroke="#86EFAC" stroke-width="1"/>
            <rect x="1.3" y="3.8" width="7.4" height="8.4" rx="0.8" fill="#16A34A" stroke="#14532D" stroke-width="0.9"/>
            <path d="M3.3 6L6.7 10M6.7 6L3.3 10" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round"/>
        </svg>`,
        returnRed: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M6.6 3.8L2.6 7.8L6.6 11.8" stroke="#DC2626" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M3.2 7.8H11.5C12.5 7.8 13.2 8.5 13.2 9.5V12.5" stroke="#DC2626" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        deleteCircle: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <circle cx="8" cy="8" r="6.3" fill="#DC2626" stroke="#991B1B" stroke-width="0.9"/>
            <rect x="4.1" y="6.9" width="7.8" height="2.2" rx="0.6" fill="#FFFFFF"/>
        </svg>`,
        gearTeal: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M8.6 2H11.4L11.9 4.2C12.5 4.4 13.1 4.7 13.6 5.1L15.7 4.1L17.6 6L16.3 8C16.6 8.6 16.8 9.2 16.9 9.9L19 10.5V13.2L16.8 13.7C16.6 14.3 16.3 14.9 15.9 15.4L16.9 17.5L15 19.4L13 18.1C12.4 18.4 11.8 18.6 11.1 18.7L10.5 20H7.8L7.3 17.8C6.7 17.6 6.1 17.3 5.6 16.9L3.5 17.9L1.6 16L2.9 14C2.6 13.4 2.4 12.8 2.3 12.1L0.5 11.5V8.8L2.7 8.3C2.9 7.7 3.2 7.1 3.6 6.6L2.6 4.5L4.5 2.6L6.5 3.9C7.1 3.6 7.7 3.4 8.4 3.3L8.6 2Z" transform="translate(0.5 -0.8) scale(0.95)" fill="#0F9D58" stroke="#047857" stroke-width="0.9" stroke-linejoin="round"/>
            <circle cx="10" cy="10" r="3.4" fill="#FFFFFF" stroke="#047857" stroke-width="1.2"/>
        </svg>`,
        gearTealSm: `<svg width="15" height="15" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M8.6 2H11.4L11.9 4.2C12.5 4.4 13.1 4.7 13.6 5.1L15.7 4.1L17.6 6L16.3 8C16.6 8.6 16.8 9.2 16.9 9.9L19 10.5V13.2L16.8 13.7C16.6 14.3 16.3 14.9 15.9 15.4L16.9 17.5L15 19.4L13 18.1C12.4 18.4 11.8 18.6 11.1 18.7L10.5 20H7.8L7.3 17.8C6.7 17.6 6.1 17.3 5.6 16.9L3.5 17.9L1.6 16L2.9 14C2.6 13.4 2.4 12.8 2.3 12.1L0.5 11.5V8.8L2.7 8.3C2.9 7.7 3.2 7.1 3.6 6.6L2.6 4.5L4.5 2.6L6.5 3.9C7.1 3.6 7.7 3.4 8.4 3.3L8.6 2Z" transform="translate(0.5 -0.8) scale(0.95)" fill="#059669" stroke="#047857" stroke-width="0.9" stroke-linejoin="round"/>
            <circle cx="10" cy="10" r="3.4" fill="#FFFFFF" stroke="#047857" stroke-width="1.2"/>
        </svg>`,
        folderPurple: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M1.5 3.3H6L7.5 5H14.5V12.8H1.5V3.3Z" fill="#C4B5FD" stroke="#6D28D9" stroke-width="1.1" stroke-linejoin="round"/>
            <path d="M1.5 6.4H14.5L13.5 12.8H1.5V6.4Z" fill="#A78BFA" stroke="#6D28D9" stroke-width="1" stroke-linejoin="round"/>
        </svg>`,
        docOrange: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M3 1.5H10.2L13 4.3V14.5H3V1.5Z" fill="#FEF3C7" stroke="#D97706" stroke-width="1.1" stroke-linejoin="round"/>
            <path d="M10 1.5V4.5H13" fill="#FDE68A" stroke="#D97706" stroke-width="1" stroke-linejoin="round"/>
            <line x1="5" y1="7" x2="11" y2="7" stroke="#D97706" stroke-width="1.1" stroke-linecap="round"/>
            <line x1="5" y1="9.5" x2="11" y2="9.5" stroke="#D97706" stroke-width="1.1" stroke-linecap="round"/>
            <line x1="5" y1="12" x2="8.8" y2="12" stroke="#D97706" stroke-width="1.1" stroke-linecap="round"/>
        </svg>`
    };

    // ==================== STATE ====================
    let _clockTimer = null;
    let _selectedItemCode = '';
    let _headerDateText = '';
    let _headerAccountCode = '5-2200';
    let _headerWarehouse = '';

    // List modal state
    let _listDateFrom = '';
    let _listDateTo = '';
    let _listKeyword = '';
    let _listSelectedKey = '';
    let _listMaximized = false;
    let _listMinimized = false;

    // Import modal state
    let _importWorkbook = null;
    let _importFileName = '';
    let _importSheets = [];
    let _importSelectedSheet = '';
    let _importIsCsv = false;
    let _importCsvText = '';
    let _importHeader = false;
    let _importBusy = false;

    // ==================== HELPERS ====================
    const pad2 = (n) => String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');

    function esc(v) {
        if (typeof global.esc === 'function') return global.esc(v);
        return String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function fmtNum(n) {
        if (typeof global.formatNum === 'function') return global.formatNum(n);
        const val = Number(n) || 0;
        return val.toLocaleString('id-ID');
    }

    function toast(msg, type = 'info') {
        if (typeof global.showToast === 'function') global.showToast(msg, type);
    }

    function getState() {
        return global.appState || {};
    }

    function getCurrentUserLabel() {
        const u = global.currentUser;
        const name = (u && (u.username || u.rawUsername || u.name)) || 'ADMIN';
        return String(name).trim().toUpperCase() || 'ADMIN';
    }

    function formatNowDateTimeDisplay() {
        const d = new Date();
        return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    }

    function formatNowClockHms() {
        const d = new Date();
        return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    }

    function getDefaultMonthRange() {
        const d = new Date();
        const y = d.getFullYear();
        const m = d.getMonth();
        const last = new Date(y, m + 1, 0).getDate();
        return {
            from: `${y}-${pad2(m + 1)}-01`,
            to: `${y}-${pad2(m + 1)}-${pad2(last)}`
        };
    }

    function fmtIsoToDdMmYyyy(iso) {
        if (!iso) return '';
        const s = String(iso).trim();
        const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return `${m[3]}/${m[2]}/${m[1]}`;
        const d = new Date(s);
        if (!isNaN(d.getTime())) {
            return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
        }
        return s.slice(0, 10);
    }

    function fmtIsoToDdMmYyyyHms(iso) {
        if (!iso) return '-';
        const d = new Date(iso);
        if (isNaN(d.getTime())) return String(iso);
        return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    }

    function toLocalIsoDay(iso) {
        if (!iso) return '';
        if (typeof global.rptLocalDay === 'function') return global.rptLocalDay(iso);
        const s = String(iso).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        const d = new Date(s);
        if (isNaN(d.getTime())) return s.slice(0, 10);
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    }

    function parseHeaderDateTimeToIso(str) {
        const s = String(str || '').trim();
        const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?/);
        if (m) {
            const dd = Number(m[1]);
            const mm = Number(m[2]);
            const yy = Number(m[3]);
            const now = new Date();
            const hh = m[4] !== undefined ? Math.min(23, Math.max(0, Number(m[4]))) : now.getHours();
            const mi = m[5] !== undefined ? Math.min(59, Math.max(0, Number(m[5]))) : now.getMinutes();
            const ss = m[6] !== undefined ? Math.min(59, Math.max(0, Number(m[6]))) : now.getSeconds();
            const dt = new Date(yy, mm - 1, dd, hh, mi, ss);
            if (!isNaN(dt.getTime()) && dt.getFullYear() === yy && dt.getMonth() === mm - 1 && dt.getDate() === dd) {
                return dt.toISOString();
            }
        }
        const parsed = new Date(s);
        if (!isNaN(parsed.getTime())) return parsed.toISOString();
        return new Date().toISOString();
    }

    function parseNum(v) {
        if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
        const raw = String(v ?? '').trim();
        if (!raw) return 0;
        let t = raw.replace(/rp/ig, '').replace(/[^\d.,-]/g, '').replace(/(?!^)-/g, '');
        if (!t || t === '-') return 0;
        if (t.includes('.') && t.includes(',')) {
            if (t.lastIndexOf(',') > t.lastIndexOf('.')) {
                t = t.replace(/\./g, '').replace(',', '.');
            } else {
                t = t.replace(/,/g, '');
            }
        } else if (t.includes(',')) {
            const parts = t.split(',');
            if (parts.length === 2 && parts[1].length <= 2) {
                t = t.replace(',', '.');
            } else {
                t = t.replace(/,/g, '');
            }
        }
        const n = Number(t);
        return Number.isFinite(n) ? n : 0;
    }

    function getWarehouses() {
        if (global.PersediaanStore && typeof global.PersediaanStore.getWarehouses === 'function') {
            const list = global.PersediaanStore.getWarehouses();
            if (Array.isArray(list) && list.length) return list;
        }
        return [{ code: 'UTM', name: 'Gudang Utama' }];
    }

    function getActiveWarehouse() {
        const sel = document.getElementById('opname-wh');
        const defWh = typeof global.getActiveLocationCode === 'function' ? global.getActiveLocationCode() : 'UTM';
        return String(sel?.value || _headerWarehouse || defWh || 'UTM').trim().toUpperCase() || 'UTM';
    }

    function getSystemStock(item, wh) {
        if (!item) return 0;
        const targetWh = String(wh || getActiveWarehouse() || 'UTM').trim().toUpperCase() || 'UTM';
        const codeUpper = String(item.code || '').trim().toUpperCase();
        const app = getState();
        const tid = global.FifoEngine?.getTenantId?.() || 'DEFAULT';
        const fifoLayers = (app.fifo?.stockLayers || []).filter(l =>
            l && (!l.tenant_id || l.tenant_id === tid) &&
            String(l.item_code || '').trim().toUpperCase() === codeUpper
        );
        const whLayers = fifoLayers.filter(l => String(l.warehouse_code || 'UTM').trim().toUpperCase() === targetWh);
        if (whLayers.length > 0 && global.FifoEngine && typeof global.FifoEngine.getAvailableLayerStock === 'function') {
            return Number(global.FifoEngine.getAvailableLayerStock(item.code, targetWh)) || 0;
        }
        if (item.stockByLoc && typeof item.stockByLoc === 'object') {
            if (Object.prototype.hasOwnProperty.call(item.stockByLoc, targetWh)) return Number(item.stockByLoc[targetWh]) || 0;
            const foundKey = Object.keys(item.stockByLoc).find(k => String(k).trim().toUpperCase() === targetWh);
            if (foundKey !== undefined) return Number(item.stockByLoc[foundKey]) || 0;
        }
        if (fifoLayers.length > 0) return 0;
        return targetWh === 'UTM' ? (Number(item.stock) || 0) : 0;
    }

    function getPhysicalItems() {
        if (typeof global.getPhysicalStockItems === 'function') return global.getPhysicalStockItems();
        return Array.isArray(getState().items) ? getState().items : [];
    }

    function findItemByCodeOrBarcode(raw) {
        const q = String(raw || '').trim().toUpperCase();
        if (!q) return null;
        const items = getPhysicalItems();
        return items.find(i => i && String(i.code || '').trim().toUpperCase() === q)
            || items.find(i => i && String(i.barcode || '').trim().toUpperCase() === q)
            || items.find(i => i && Array.isArray(i.barcodes) && i.barcodes.some(b => String(b || '').trim().toUpperCase() === q))
            || null;
    }

    function getAccountOptions() {
        const app = getState();
        const coa = Array.isArray(app.accountingCoa) ? app.accountingCoa.filter(a => a && !a.isHeader && a.code) : [];
        const options = [];
        const has52200 = coa.some(a => String(a.code).trim() === '5-2200');
        if (!has52200) {
            options.push({ code: '5-2200', name: 'PENGATURAN' });
        }
        const preferred = coa.filter(a => /^(5|6|7|4|8|9|3)-/.test(String(a.code).trim()) || /opname|selisih|pengaturan|penyesuaian|rusak|hilang|lain/i.test(String(a.name || '')));
        const others = coa.filter(a => !preferred.includes(a));
        [...preferred, ...others].forEach(a => {
            options.push({ code: String(a.code).trim(), name: String(a.name || '').trim() });
        });
        if (options.length === 1) {
            options.push(
                { code: '6-9000', name: 'Biaya Selisih Stok / Opname' },
                { code: '4-9000', name: 'Pendapatan Lain-Lain / Selisih Lebih' },
                { code: '5-1000', name: 'HPP Barang Dagang' }
            );
        }
        return options;
    }

    // ==================== STYLES ====================
    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const css = `
            /* Full-bleed white iPos 5.0 pane — tanpa banner hijau tua */
            #view-masterdata.ipos5-opname-fullview {
                padding: 0 !important;
                margin: 0 !important;
                max-width: none !important;
                width: 100% !important;
                height: 100% !important;
                min-height: 0 !important;
                flex: 1 1 auto !important;
                background: #FFFFFF !important;
                overflow: hidden !important;
            }
            #view-masterdata.ipos5-opname-fullview #view-masterdata-panel {
                border: none !important;
                border-radius: 0 !important;
                box-shadow: none !important;
                margin: 0 !important;
                padding: 0 !important;
                height: 100% !important;
                min-height: 0 !important;
                background: #FFFFFF !important;
                overflow: hidden !important;
            }
            #view-masterdata.ipos5-opname-fullview #view-masterdata-header {
                display: none !important;
            }
            #view-masterdata.ipos5-opname-fullview #view-masterdata-body {
                padding: 0 !important;
                margin: 0 !important;
                gap: 0 !important;
                height: 100% !important;
                min-height: 0 !important;
                background: #FFFFFF !important;
                overflow: hidden !important;
            }

            /* Main Pane */
            #${PANE_ID}.ipos5-opname-pane {
                display: flex;
                flex-direction: column;
                width: 100%;
                height: 100%;
                min-height: 0;
                flex: 1 1 auto;
                background: #FFFFFF;
                font-family: 'Tahoma', 'Segoe UI', Arial, sans-serif;
                font-size: 11px;
                color: #1F2937;
                overflow: hidden;
                box-sizing: border-box;
            }
            #${PANE_ID}.ipos5-opname-pane.hidden {
                display: none !important;
            }
            #${PANE_ID} *, #${LIST_MODAL_ID} *, #${IMPORT_MODAL_ID} *, #${PICKER_MODAL_ID} * {
                box-sizing: border-box;
                font-family: 'Tahoma', 'Segoe UI', Arial, sans-serif;
            }

            .opn-body-scroll {
                flex: 1 1 auto;
                min-height: 0;
                overflow-y: auto;
                overflow-x: auto;
                background: #FFFFFF;
                padding: 16px 20px 14px 20px;
                display: flex;
                flex-direction: column;
            }

            /* Header Kiri & Kanan */
            .opn-top-header {
                display: flex;
                flex-wrap: wrap;
                justify-content: space-between;
                align-items: flex-start;
                gap: 16px 32px;
                padding-bottom: 14px;
                border-bottom: 1px solid #E5E7EB;
                margin-bottom: 20px;
            }
            .opn-hdr-col {
                display: grid;
                grid-template-columns: 90px auto;
                row-gap: 6px;
                column-gap: 8px;
                align-items: center;
            }
            .opn-hdr-col.opn-hdr-right {
                grid-template-columns: 60px auto;
            }
            .opn-hdr-label {
                font-size: 11px;
                color: #1F2937;
                font-weight: 400;
                white-space: nowrap;
                text-align: right;
            }

            /* Classic iPos 5.0 inputs */
            .opn-inp, .opn-sel {
                height: 22px;
                line-height: 20px;
                padding: 0 5px;
                font-size: 11px;
                color: #111827;
                background: #FFFFFF;
                border: 1px solid #9CA3AF;
                border-radius: 1px;
                outline: none;
            }
            .opn-inp:focus, .opn-sel:focus {
                border-color: #0284C7;
                box-shadow: 0 0 0 1px rgba(2, 132, 199, 0.25);
            }
            .opn-inp-ro {
                background: #D1D5DB !important;
                color: #111827 !important;
                border: 1px solid #9CA3AF !important;
            }
            .opn-num {
                text-align: right;
                font-variant-numeric: tabular-nums;
            }

            /* Center vertical scan form */
            .opn-scan-wrap {
                flex: 1 1 auto;
                display: flex;
                justify-content: flex-start;
                padding-left: 0;
                padding-top: 2px;
            }
            .opn-scan-grid {
                display: grid;
                grid-template-columns: 90px 1fr;
                row-gap: 7px;
                column-gap: 8px;
                align-items: center;
                width: 100%;
                max-width: 560px;
            }
            .opn-scan-label {
                font-size: 11px;
                color: #1F2937;
                white-space: nowrap;
                text-align: right;
            }
            .opn-code-row {
                display: flex;
                align-items: center;
                gap: 5px;
                flex-wrap: nowrap;
            }
            .opn-action-stack {
                grid-column: 2;
                display: flex;
                flex-direction: column;
                align-items: flex-start;
                gap: 6px;
                margin-top: 6px;
            }

            /* Classic beveled desktop button */
            .opn-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 5px;
                height: 24px;
                padding: 0 10px;
                font-size: 11px;
                font-weight: 400;
                color: #111827;
                background: linear-gradient(180deg, #FFFFFF 0%, #E5E7EB 100%);
                border: 1px solid #9CA3AF;
                border-radius: 2px;
                cursor: pointer;
                white-space: nowrap;
                user-select: none;
            }
            .opn-btn:hover:not(:disabled) {
                background: linear-gradient(180deg, #F0F9FF 0%, #DBEAFE 100%);
                border-color: #0284C7;
            }
            .opn-btn:active:not(:disabled) {
                background: linear-gradient(180deg, #DBEAFE 0%, #BFDBFE 100%);
            }
            .opn-btn:disabled {
                opacity: 0.52;
                cursor: not-allowed;
                background: #E5E7EB;
                color: #6B7280;
            }
            .opn-btn-save {
                width: 128px;
                height: 26px;
                font-weight: 700;
            }
            .opn-btn-serial {
                width: 128px;
                height: 24px;
            }

            /* Footer Bar (bottom of form pane, cleanly above #app-status-footer) */
            .opn-footer-bar {
                flex-shrink: 0;
                margin-top: auto;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 7px 14px;
                background: #FFFFFF;
                border-top: 1px solid #D1D5DB;
            }
            .opn-footer-left {
                display: flex;
                align-items: center;
                gap: 10px;
                flex-wrap: wrap;
            }
            .opn-footer-btn {
                height: 26px;
                padding: 0 11px;
                font-size: 11px;
            }
            .opn-footer-close {
                min-width: 78px;
                height: 26px;
                padding: 0 12px;
            }

            /* ==================== MODAL BACKDROP ==================== */
            .opn-modal-backdrop {
                position: fixed;
                inset: 0;
                z-index: 95;
                background: rgba(15, 23, 42, 0.36);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 12px;
                font-family: 'Tahoma', 'Segoe UI', Arial, sans-serif;
                font-size: 11px;
                color: #1F2937;
            }
            .opn-modal-backdrop.hidden {
                display: none !important;
            }

            /* ==================== 3. MODAL OPNAME ITEM LIST ==================== */
            .opn-list-win {
                max-width: 920px;
                width: 94%;
                max-height: 88vh;
                background: #FFFFFF;
                border: 1px solid #9CA3AF;
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            .opn-list-win.is-max {
                max-width: none;
                width: calc(100vw - 16px);
                height: calc(100vh - 36px);
                max-height: none;
            }
            .opn-list-titlebar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                height: 28px;
                padding: 0 6px 0 10px;
                background: linear-gradient(180deg, #F8FAFC 0%, #EEF2F6 100%);
                border-bottom: 1px solid #CBD5E1;
                flex-shrink: 0;
                user-select: none;
            }
            .opn-list-title {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12.5px;
                font-weight: 600;
                color: #0284C7;
            }
            .opn-win-btns {
                display: inline-flex;
                align-items: center;
                gap: 2px;
            }
            .opn-win-btn {
                width: 26px;
                height: 22px;
                border: none;
                background: transparent;
                color: #475569;
                font-size: 13px;
                line-height: 1;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            .opn-win-btn:hover {
                background: #E2E8F0;
                color: #0F172A;
            }
            .opn-win-btn.close-x:hover {
                background: #DC2626;
                color: #FFFFFF;
            }
            .opn-list-filter {
                padding: 8px 10px;
                background: #F8FAFC;
                border-bottom: 1px solid #CBD5E1;
                display: flex;
                flex-direction: column;
                gap: 6px;
                flex-shrink: 0;
            }
            .opn-list-filter-row {
                display: flex;
                align-items: center;
                gap: 6px;
                flex-wrap: wrap;
            }
            .opn-list-filter-lbl {
                width: 68px;
                font-size: 11px;
                color: #1F2937;
                white-space: nowrap;
                flex-shrink: 0;
                text-align: right;
            }
            .opn-list-icon-btn {
                width: 24px;
                height: 22px;
                padding: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                background: linear-gradient(180deg, #FFFFFF 0%, #E5E7EB 100%);
                border: 1px solid #9CA3AF;
                border-radius: 1px;
                cursor: pointer;
            }
            .opn-list-icon-btn:hover {
                background: linear-gradient(180deg, #F0F9FF 0%, #DBEAFE 100%);
                border-color: #0284C7;
            }
            .opn-list-grid-wrap {
                flex: 1 1 auto;
                min-height: 260px;
                overflow: auto;
                background: #FFFFFF;
                border-bottom: 1px solid #CBD5E1;
            }
            .opn-grid {
                width: 100%;
                border-collapse: collapse;
                font-size: 11px;
                background: #FFFFFF;
            }
            .opn-grid thead th {
                position: sticky;
                top: 0;
                z-index: 2;
                background: linear-gradient(180deg, #F3F4F6 0%, #E5E7EB 100%);
                color: #111827;
                font-weight: 400;
                text-align: left;
                padding: 4px 6px;
                border: 1px solid #CBD5E1;
                white-space: nowrap;
                height: 24px;
            }
            .opn-grid thead th.right { text-align: right; }
            .opn-grid thead th.center { text-align: center; }
            .opn-grid tbody td {
                padding: 3px 6px;
                border: 1px solid #E2E8F0;
                white-space: nowrap;
                height: 22px;
                color: #111827;
            }
            .opn-grid tbody td.right { text-align: right; font-variant-numeric: tabular-nums; }
            .opn-grid tbody td.center { text-align: center; }
            .opn-grid tbody tr:nth-child(even) { background: #F9FAFB; }
            .opn-grid tbody tr:hover { background: #E0F2FE; }
            .opn-grid tbody tr.is-selected {
                background: #0284C7 !important;
                color: #FFFFFF !important;
            }
            .opn-grid tbody tr.is-selected td {
                color: #FFFFFF !important;
                border-color: #0369A1 !important;
            }
            .opn-list-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 7px 10px;
                background: #FFFFFF;
                flex-shrink: 0;
            }

            /* ==================== 4. MODAL IMPORT ITEM DARI EXCEL ==================== */
            .opn-imp-win {
                max-width: 470px;
                width: 92%;
                background: #FFFFFF;
                border: 1px solid #9CA3AF;
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
                overflow: hidden;
                display: flex;
                flex-direction: column;
            }
            .opn-imp-titlebar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 8px 10px 7px 12px;
                background: #F8FAFC;
                border-bottom: 1px solid #E2E8F0;
            }
            .opn-imp-title {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                font-size: 14px;
                font-weight: 400;
                color: #0284C7;
            }
            .opn-imp-close-x {
                width: 24px;
                height: 24px;
                border: none;
                background: transparent;
                color: #6B7280;
                font-size: 18px;
                line-height: 1;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            .opn-imp-close-x:hover {
                background: #E5E7EB;
                color: #111827;
            }
            .opn-imp-body {
                padding: 14px 24px 10px 24px;
                font-size: 11px;
                color: #1F2937;
                line-height: 1.45;
            }
            .opn-imp-heading {
                font-size: 11px;
                font-weight: 700;
                color: #111827;
                margin: 0 0 6px 0;
            }
            .opn-imp-p {
                margin: 0 0 6px 0;
            }
            .opn-imp-list {
                margin: 0;
                padding-left: 16px;
                list-style-type: decimal;
            }
            .opn-imp-list li {
                margin-bottom: 2px;
            }
            .opn-imp-warn {
                text-align: center;
                font-weight: 700;
                font-size: 13px;
                line-height: 1.3;
                color: #DC2626;
                margin: 14px 0;
            }
            .opn-imp-form {
                display: grid;
                grid-template-columns: 88px 1fr;
                row-gap: 7px;
                column-gap: 6px;
                align-items: center;
            }
            .opn-imp-form label {
                text-align: right;
                white-space: nowrap;
            }
            .opn-imp-file-row {
                display: flex;
                align-items: center;
                gap: 5px;
            }
            .opn-imp-progress {
                width: 85%;
                height: 14px;
                border: 1px solid #9CA3AF;
                background: #FFFFFF;
                margin: 14px auto;
                overflow: hidden;
            }
            .opn-imp-progress-fill {
                height: 100%;
                width: 0%;
                background: linear-gradient(180deg, #22C55E 0%, #16A34A 100%);
                transition: width 0.14s linear;
            }
            .opn-imp-proses-wrap {
                display: flex;
                justify-content: center;
                margin: 4px 0 8px 0;
            }
            .opn-imp-proses-btn {
                width: 100px;
                height: 30px;
                font-size: 11px;
                font-weight: 700;
            }
            .opn-imp-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 10px 14px 12px 14px;
                background: #FFFFFF;
                border-top: 1px solid #E5E7EB;
            }
            .opn-imp-contoh-btn {
                width: 120px;
                height: 28px;
            }
            .opn-imp-tutup-btn {
                width: 80px;
                height: 26px;
            }

            /* ==================== MODAL CARI ITEM ==================== */
            .opn-picker-win {
                max-width: 720px;
                width: 94%;
                max-height: 82vh;
                background: #FFFFFF;
                border: 1px solid #9CA3AF;
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }

            /* Ensure bottom dark-green shortcut bar never clips text on desktop */
            #app-status-footer {
                line-height: 22px !important;
                overflow-y: hidden !important;
                overflow-x: auto !important;
            }
        `;
        const el = document.createElement('style');
        el.id = STYLE_ID;
        el.textContent = css;
        document.head.appendChild(el);
    }

    // ==================== CLOCK ====================
    function stopClock() {
        if (_clockTimer) {
            clearInterval(_clockTimer);
            _clockTimer = null;
        }
    }

    function startClock() {
        stopClock();
        _clockTimer = setInterval(() => {
            const el = document.getElementById('opname-clock-ro');
            const pane = document.getElementById(PANE_ID);
            if (!el || !pane || pane.classList.contains('hidden')) {
                stopClock();
                return;
            }
            el.value = formatNowClockHms();
        }, 1000);
    }

    // ==================== RENDER MAIN PANE ====================
    function renderPane(forceResetDate = false) {
        injectStyles();
        const pane = document.getElementById(PANE_ID);
        if (!pane) return;

        if (!_headerDateText || forceResetDate) {
            _headerDateText = formatNowDateTimeDisplay();
        }
        const warehouses = getWarehouses();
        if (!_headerWarehouse || !warehouses.some(w => w.code === _headerWarehouse)) {
            const defWh = typeof global.getActiveLocationCode === 'function' ? global.getActiveLocationCode() : 'UTM';
            _headerWarehouse = warehouses.some(w => w.code === defWh) ? defWh : (warehouses[0]?.code || 'UTM');
        }
        const accounts = getAccountOptions();
        if (!accounts.some(a => a.code === _headerAccountCode)) {
            _headerAccountCode = accounts[0]?.code || '5-2200';
        }

        const selItem = _selectedItemCode ? findItemByCodeOrBarcode(_selectedItemCode) : null;
        if (_selectedItemCode && !selItem) _selectedItemCode = '';

        const bukuVal = selItem ? getSystemStock(selItem, _headerWarehouse) : 0;
        const fisikVal = selItem ? (document.getElementById('opname-fisik')?.value ?? String(bukuVal)) : '0';
        const selisihVal = selItem ? (Math.round((parseNum(fisikVal) - bukuVal) * 1000) / 1000) : 0;
        const ketVal = document.getElementById('opname-note')?.value || '';

        const whOptions = warehouses.map(w =>
            `<option value="${esc(w.code)}" ${w.code === _headerWarehouse ? 'selected' : ''}>${esc(w.code)}${w.name ? ' - ' + esc(w.name) : ''}</option>`
        ).join('');

        const accOptions = accounts.map(a =>
            `<option value="${esc(a.code)}" ${a.code === _headerAccountCode ? 'selected' : ''}>${esc(a.code)} - ${esc(a.name)}</option>`
        ).join('');

        pane.innerHTML = `
            <div class="opn-body-scroll">
                <!-- HEADER KIRI & KANAN -->
                <div class="opn-top-header">
                    <div class="opn-hdr-col">
                        <label class="opn-hdr-label" for="opname-date">Tanggal :</label>
                        <input type="text" id="opname-date" class="opn-inp" style="width:155px;"
                            value="${esc(_headerDateText)}" placeholder="DD/MM/YYYY HH:mm" autocomplete="off">

                        <label class="opn-hdr-label" for="opname-account">Kode Akun :</label>
                        <select id="opname-account" class="opn-sel" style="width:240px;">${accOptions}</select>

                        <label class="opn-hdr-label" for="opname-wh">Gudang :</label>
                        <select id="opname-wh" class="opn-sel" style="width:155px;">${whOptions}</select>
                    </div>

                    <div class="opn-hdr-col opn-hdr-right">
                        <label class="opn-hdr-label" for="opname-clock-ro">Tanggal :</label>
                        <input type="text" id="opname-clock-ro" class="opn-inp opn-inp-ro" style="width:120px;"
                            value="${esc(formatNowClockHms())}" readonly tabindex="-1">

                        <label class="opn-hdr-label" for="opname-user-ro">User :</label>
                        <input type="text" id="opname-user-ro" class="opn-inp opn-inp-ro" style="width:120px;"
                            value="${esc(getCurrentUserLabel())}" readonly tabindex="-1">
                    </div>
                </div>

                <!-- FORM INPUT ITEM (TENGAH — SUSUNAN VERTIKAL RAPI) -->
                <div class="opn-scan-wrap">
                    <div class="opn-scan-grid">
                        <label class="opn-scan-label" for="opname-code-input">Kode Item :</label>
                        <div class="opn-code-row">
                            <input type="text" id="opname-code-input" class="opn-inp" style="width:170px;"
                                value="${esc(selItem ? selItem.code : '')}" placeholder="Scan / Ketik Kode..." autocomplete="off">
                            <input type="text" id="opname-code-ro" class="opn-inp opn-inp-ro" style="width:130px;"
                                value="${esc(selItem ? selItem.code : '')}" readonly tabindex="-1">
                            <button type="button" id="opname-btn-cari" class="opn-btn" style="height:22px; padding:0 9px;" title="Cari Item (F3)">
                                ${SVG.search}<span>Cari Item</span>
                            </button>
                        </div>

                        <label class="opn-scan-label" for="opname-name-ro">Nama Item :</label>
                        <input type="text" id="opname-name-ro" class="opn-inp opn-inp-ro" style="width:390px; max-width:100%;"
                            value="${esc(selItem ? selItem.name : '')}" readonly tabindex="-1">

                        <label class="opn-scan-label" for="opname-unit-ro">Satuan :</label>
                        <input type="text" id="opname-unit-ro" class="opn-inp opn-inp-ro" style="width:110px;"
                            value="${esc(selItem ? (selItem.unit || 'PCS') : '')}" readonly tabindex="-1">

                        <label class="opn-scan-label" for="opname-buku-ro">Buku :</label>
                        <input type="text" id="opname-buku-ro" class="opn-inp opn-inp-ro opn-num" style="width:110px;"
                            value="${esc(selItem ? bukuVal : 0)}" readonly tabindex="-1">

                        <label class="opn-scan-label" for="opname-fisik">Fisik :</label>
                        <input type="number" id="opname-fisik" step="any" min="0" class="opn-inp opn-num" style="width:110px;"
                            value="${esc(selItem ? fisikVal : 0)}" ${selItem ? '' : 'disabled'}>

                        <label class="opn-scan-label" for="opname-selisih-ro">Selisih :</label>
                        <input type="text" id="opname-selisih-ro" class="opn-inp opn-inp-ro opn-num" style="width:110px;"
                            value="${esc(selisihVal)}" readonly tabindex="-1">

                        <label class="opn-scan-label" for="opname-note">Keterangan :</label>
                        <input type="text" id="opname-note" class="opn-inp" style="width:390px; max-width:100%;"
                            value="${esc(ketVal)}" placeholder="Catatan opsional...">

                        <div class="opn-action-stack">
                            <button type="button" id="opname-btn-save" class="opn-btn opn-btn-save" ${selItem ? '' : 'disabled'}>
                                ${SVG.save}<span>Simpan Opname</span>
                            </button>
                            <button type="button" id="opname-btn-serial" class="opn-btn opn-btn-serial">
                                <span>Data Serial</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- FOOTER BAR (BAWAH) -->
            <div class="opn-footer-bar">
                <div class="opn-footer-left">
                    <button type="button" id="opname-btn-list" class="opn-btn opn-footer-btn">
                        ${SVG.gridIcon}<span>Tampil data Opname</span>
                    </button>
                    <button type="button" id="opname-btn-import" class="opn-btn opn-footer-btn">
                        ${SVG.excelImport}<span>Import Excel</span>
                    </button>
                </div>
                <button type="button" id="opname-btn-close" class="opn-btn opn-footer-close">
                    ${SVG.returnRed}<span>Tutup</span>
                </button>
            </div>
        `;

        bindMainEvents();
        startClock();
    }

    function bindMainEvents() {
        const dateEl = document.getElementById('opname-date');
        const accEl = document.getElementById('opname-account');
        const whEl = document.getElementById('opname-wh');
        const codeEl = document.getElementById('opname-code-input');
        const fisikEl = document.getElementById('opname-fisik');
        const selisihEl = document.getElementById('opname-selisih-ro');

        dateEl?.addEventListener('input', () => { _headerDateText = dateEl.value; });
        accEl?.addEventListener('change', () => { _headerAccountCode = accEl.value; });
        whEl?.addEventListener('change', () => {
            _headerWarehouse = whEl.value;
            if (_selectedItemCode) {
                const it = findItemByCodeOrBarcode(_selectedItemCode);
                if (it) {
                    const buku = getSystemStock(it, _headerWarehouse);
                    const bukuEl = document.getElementById('opname-buku-ro');
                    if (bukuEl) bukuEl.value = String(buku);
                    updateDiffDisplay();
                }
            }
        });

        codeEl?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                lookupAndSelectCode(codeEl.value);
            } else if (e.key === 'F3') {
                e.preventDefault();
                openItemPicker();
            }
        });

        fisikEl?.addEventListener('input', updateDiffDisplay);
        fisikEl?.addEventListener('focus', () => { try { fisikEl.select(); } catch (_) {} });
        fisikEl?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                saveCurrentItemOpname();
            }
        });

        document.getElementById('opname-note')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                saveCurrentItemOpname();
            }
        });

        document.getElementById('opname-btn-cari')?.addEventListener('click', openItemPicker);
        document.getElementById('opname-btn-save')?.addEventListener('click', saveCurrentItemOpname);
        document.getElementById('opname-btn-serial')?.addEventListener('click', openSerialModalForSelected);
        document.getElementById('opname-btn-list')?.addEventListener('click', () => openListModal());
        document.getElementById('opname-btn-import')?.addEventListener('click', openImportModal);
        document.getElementById('opname-btn-close')?.addEventListener('click', () => {
            stopClock();
            if (typeof global.closeActiveTab === 'function') global.closeActiveTab();
        });
    }

    function updateDiffDisplay() {
        const bukuEl = document.getElementById('opname-buku-ro');
        const fisikEl = document.getElementById('opname-fisik');
        const selEl = document.getElementById('opname-selisih-ro');
        if (!bukuEl || !fisikEl || !selEl) return;
        const buku = parseNum(bukuEl.value);
        const fisik = parseNum(fisikEl.value);
        const diff = Math.round((fisik - buku) * 1000) / 1000;
        selEl.value = String(diff);
        selEl.style.color = diff < 0 ? '#DC2626' : (diff > 0 ? '#059669' : '#111827');
        selEl.style.fontWeight = diff !== 0 ? '700' : '400';
    }

    function applySelectedItem(item) {
        if (!item) return;
        _selectedItemCode = item.code;
        const wh = getActiveWarehouse();
        const buku = getSystemStock(item, wh);

        const codeEl = document.getElementById('opname-code-input');
        const codeRo = document.getElementById('opname-code-ro');
        const nameRo = document.getElementById('opname-name-ro');
        const unitRo = document.getElementById('opname-unit-ro');
        const bukuRo = document.getElementById('opname-buku-ro');
        const fisikEl = document.getElementById('opname-fisik');
        const saveBtn = document.getElementById('opname-btn-save');

        if (codeEl) codeEl.value = item.code;
        if (codeRo) codeRo.value = item.code;
        if (nameRo) nameRo.value = item.name || '';
        if (unitRo) unitRo.value = item.unit || 'PCS';
        if (bukuRo) bukuRo.value = String(buku);
        if (fisikEl) {
            fisikEl.disabled = false;
            fisikEl.value = String(buku);
            setTimeout(() => { fisikEl.focus(); try { fisikEl.select(); } catch (_) {} }, 20);
        }
        if (saveBtn) saveBtn.disabled = false;
        updateDiffDisplay();
    }

    function clearSelectedItem(focusCode = true) {
        _selectedItemCode = '';
        const codeEl = document.getElementById('opname-code-input');
        const codeRo = document.getElementById('opname-code-ro');
        const nameRo = document.getElementById('opname-name-ro');
        const unitRo = document.getElementById('opname-unit-ro');
        const bukuRo = document.getElementById('opname-buku-ro');
        const fisikEl = document.getElementById('opname-fisik');
        const selEl = document.getElementById('opname-selisih-ro');
        const noteEl = document.getElementById('opname-note');
        const saveBtn = document.getElementById('opname-btn-save');

        if (codeEl) codeEl.value = '';
        if (codeRo) codeRo.value = '';
        if (nameRo) nameRo.value = '';
        if (unitRo) unitRo.value = '';
        if (bukuRo) bukuRo.value = '0';
        if (fisikEl) { fisikEl.value = '0'; fisikEl.disabled = true; }
        if (selEl) { selEl.value = '0'; selEl.style.color = '#111827'; selEl.style.fontWeight = '400'; }
        if (noteEl) noteEl.value = '';
        if (saveBtn) saveBtn.disabled = true;
        if (focusCode && codeEl) setTimeout(() => { codeEl.focus(); }, 20);
    }

    function lookupAndSelectCode(raw) {
        const q = String(raw || '').trim();
        if (!q) {
            openItemPicker();
            return;
        }
        const exact = findItemByCodeOrBarcode(q);
        if (exact) {
            applySelectedItem(exact);
            return;
        }
        // Fallback: open picker prefilled with query
        openItemPicker(q);
    }

    function openSerialModalForSelected() {
        if (global.PersediaanModule && typeof global.PersediaanModule.openSerialManajemenModal === 'function') {
            global.PersediaanModule.openSerialManajemenModal();
            if (_selectedItemCode) {
                setTimeout(() => {
                    const searchInp = document.getElementById('prs-sn-search');
                    if (searchInp) {
                        searchInp.value = _selectedItemCode;
                        searchInp.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                }, 40);
            }
            return;
        }
        toast('Modul Data Serial belum tersedia.', 'info');
    }

    // ==================== SAVE SINGLE OPNAME (MODE SCAN 1 PER 1) ====================
    async function saveCurrentItemOpname() {
        if (typeof global.requirePermission === 'function' && !global.requirePermission('master.opname', 'Menyimpan stok opname')) return;
        const item = _selectedItemCode ? findItemByCodeOrBarcode(_selectedItemCode) : null;
        if (!item) {
            toast('Pilih item terlebih dahulu.', 'warning');
            return;
        }

        const wh = getActiveWarehouse();
        const accountCode = document.getElementById('opname-account')?.value || _headerAccountCode || '5-2200';
        const trxIso = parseHeaderDateTimeToIso(document.getElementById('opname-date')?.value || _headerDateText);
        const note = (document.getElementById('opname-note')?.value || '').trim();
        const fisikRaw = document.getElementById('opname-fisik')?.value;
        const phys = parseNum(fisikRaw);
        if (phys < 0 || !Number.isFinite(phys)) {
            toast('Jumlah stok fisik tidak valid.', 'error');
            return;
        }

        if (global.FifoEngine && typeof global.FifoEngine.assertPeriodOpen === 'function') {
            try {
                await global.FifoEngine.assertPeriodOpen(trxIso);
            } catch (err) {
                toast(err?.message || 'Periode bulan ini sudah Tutup Buku.', 'error');
                return;
            }
        }

        const sys = getSystemStock(item, wh);
        const diff = Math.round((phys - sys) * 1000) / 1000;
        if (diff === 0) {
            toast(`Stok fisik ${item.code} sama dengan buku (${fmtNum(sys)}). Tidak ada selisih untuk disimpan.`, 'info');
            return;
        }

        const id = typeof global.generateInvoiceId === 'function'
            ? global.generateInvoiceId('OPN')
            : `OPN-${Date.now()}`;
        const userLabel = getCurrentUserLabel();
        const res = await applyOpnameAdjustmentLine({
            docId: id,
            lineIdx: 1,
            trxIso,
            warehouse: wh,
            item,
            sys,
            phys,
            diff
        });
        if (!res.ok) {
            toast(res.error || 'Gagal menyimpan opname.', 'error');
            return;
        }

        const app = getState();
        if (!Array.isArray(app.stockOpnames)) app.stockOpnames = [];
        app.stockOpnames.unshift({
            id,
            date: trxIso,
            warehouse: wh,
            location: wh,
            accountCode,
            note,
            totalValue: Math.round(res.lineVal),
            user: userLabel,
            items: [{
                code: item.code,
                name: item.name,
                unit: item.unit || 'PCS',
                warehouse: wh,
                system: sys,
                physical: phys,
                diff,
                cost: Math.round(res.unitCost),
                note
            }]
        });

        if (global.FifoEngine && typeof global.syncMasterItemsFromFifoMirror === 'function') {
            global.syncMasterItemsFromFifoMirror([item.code]);
        }
        if (typeof global.saveAppState === 'function') {
            await global.saveAppState();
        }
        toast(`Opname ${item.code} (${wh}) disimpan: Buku ${fmtNum(sys)} → Fisik ${fmtNum(phys)} (Selisih ${diff > 0 ? '+' : ''}${fmtNum(diff)}).`, 'success');
        clearSelectedItem(true);
    }

    async function applyOpnameAdjustmentLine({ docId, lineIdx, trxIso, warehouse, item, sys, phys, diff }) {
        const app = getState();
        const wh = String(warehouse || 'UTM').trim().toUpperCase() || 'UTM';
        const defWh = typeof global.getActiveLocationCode === 'function' ? global.getActiveLocationCode() : 'UTM';
        let unitCost = Number(item.cost) || 0;
        let lineVal = diff * unitCost;

        if (global.FifoEngine) {
            try {
                if (diff > 0) {
                    const lastCost = (typeof global.FifoEngine.getLastPurchaseUnitCost === 'function'
                        ? global.FifoEngine.getLastPurchaseUnitCost(item.code, wh)
                        : 0) || (Number(item.cost) || 0);
                    unitCost = lastCost;
                    lineVal = Math.round(diff * unitCost);
                    await global.FifoEngine.createStockLayer({
                        itemCode: item.code,
                        warehouseCode: wh,
                        sourceType: 'OPNAME_PLUS',
                        sourceDocNo: docId,
                        sourceDetailId: `${docId}#${lineIdx}`,
                        trxTimestamp: trxIso,
                        qty: diff,
                        unit: item.unit || 'PCS',
                        unitCost
                    });
                } else if (diff < 0) {
                    const outQty = Math.abs(diff);
                    const res = await global.FifoEngine.consumeFifo({
                        itemCode: item.code,
                        warehouseCode: wh,
                        outType: 'OPNAME_MINUS',
                        outDocNo: docId,
                        outDetailId: `${docId}#${lineIdx}`,
                        trxTimestamp: trxIso,
                        qty: outQty,
                        unit: item.unit || 'PCS',
                        allowNegative: false,
                        fallbackUnitCost: Number(item.cost) || 0
                    });
                    lineVal = -Math.round(Number(res?.total_hpp) || (outQty * (Number(item.cost) || 0)));
                    unitCost = outQty > 0 ? Math.round((Math.abs(lineVal) / outQty) * 100) / 100 : (Number(item.cost) || 0);
                }
            } catch (err) {
                return { ok: false, error: `Gagal FIFO Opname ${item.code}: ${err?.message || err}` };
            }
        }

        const prevStock = Number(item.stock) || 0;
        if (!item.stockByLoc || typeof item.stockByLoc !== 'object') {
            item.stockByLoc = { [defWh || 'UTM']: prevStock };
        }
        item.stockByLoc[wh] = phys;
        item.stock = Object.values(item.stockByLoc).reduce((s, v) => s + (Number(v) || 0), 0);

        if (!Array.isArray(app.stockLedger)) app.stockLedger = [];
        app.stockLedger.unshift({
            date: trxIso,
            ref: docId,
            code: item.code,
            name: item.name,
            type: 'OPNAME',
            warehouse: wh,
            location: wh,
            inQty: diff > 0 ? diff : 0,
            outQty: diff < 0 ? Math.abs(diff) : 0,
            balance: phys
        });

        return { ok: true, unitCost, lineVal };
    }

    // ==================== MODAL CARI ITEM ====================
    function closeItemPicker() {
        document.getElementById(PICKER_MODAL_ID)?.remove();
    }

    function openItemPicker(initialQuery = '') {
        injectStyles();
        closeItemPicker();

        const modal = document.createElement('div');
        modal.id = PICKER_MODAL_ID;
        modal.className = 'opn-modal-backdrop';
        modal.style.zIndex = '105';
        modal.innerHTML = `
            <div class="opn-picker-win" role="dialog" aria-modal="true" aria-label="Cari Item">
                <div class="opn-list-titlebar">
                    <span class="opn-list-title">${SVG.search}<span>Pilih Item Opname</span></span>
                    <div class="opn-win-btns">
                        <button type="button" class="opn-win-btn close-x" id="opn-pk-close" title="Tutup">&times;</button>
                    </div>
                </div>
                <div class="opn-list-filter">
                    <div class="opn-list-filter-row">
                        <span class="opn-list-filter-lbl">Kata Kunci :</span>
                        <input type="text" id="opn-pk-search" class="opn-inp" style="flex:1; min-width:180px;" value="${esc(initialQuery)}" placeholder="Kode / Nama / Barcode...">
                        <button type="button" id="opn-pk-clear" class="opn-list-icon-btn" title="Reset">${SVG.refreshRed}</button>
                    </div>
                </div>
                <div class="opn-list-grid-wrap">
                    <table class="opn-grid">
                        <thead>
                            <tr>
                                <th style="width:120px;">Kode Item</th>
                                <th>Nama Item</th>
                                <th class="center" style="width:70px;">Satuan</th>
                                <th class="right" style="width:80px;">Stok Buku</th>
                                <th class="center" style="width:68px;">Aksi</th>
                            </tr>
                        </thead>
                        <tbody id="opn-pk-tbody"></tbody>
                    </table>
                </div>
                <div class="opn-list-footer">
                    <span id="opn-pk-count" style="color:#4B5563;"></span>
                    <button type="button" class="opn-btn opn-footer-close" id="opn-pk-tutup">${SVG.returnRed}<span>Tutup</span></button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const renderRows = () => {
            const q = String(document.getElementById('opn-pk-search')?.value || '').trim();
            const wh = getActiveWarehouse();
            let list = getPhysicalItems();
            if (q) {
                if (typeof global.searchItemsMultiWord === 'function') {
                    list = global.searchItemsMultiWord(list, q, 250).items;
                } else {
                    const ql = q.toLowerCase();
                    list = list.filter(i => `${i.code || ''} ${i.name || ''} ${i.barcode || ''}`.toLowerCase().includes(ql));
                }
            }
            const shown = list.slice(0, 250);
            const tbody = document.getElementById('opn-pk-tbody');
            const countEl = document.getElementById('opn-pk-count');
            if (countEl) countEl.textContent = `Menampilkan ${shown.length} dari ${list.length} item (Gudang: ${wh})`;
            if (!tbody) return;
            if (!shown.length) {
                tbody.innerHTML = '<tr><td colspan="5" class="center" style="padding:18px; color:#6B7280;">Tidak ada barang yang cocok.</td></tr>';
                return;
            }
            tbody.innerHTML = shown.map(it => {
                const stok = getSystemStock(it, wh);
                return `<tr data-pk-code="${esc(it.code)}" style="cursor:pointer;">
                    <td>${esc(it.code)}</td>
                    <td>${esc(it.name)}</td>
                    <td class="center">${esc(it.unit || 'PCS')}</td>
                    <td class="right">${esc(fmtNum(stok))}</td>
                    <td class="center"><button type="button" class="opn-btn" style="height:19px; padding:0 7px;" data-pk-pick="${esc(it.code)}">Pilih</button></td>
                </tr>`;
            }).join('');

            tbody.querySelectorAll('tr[data-pk-code]').forEach(tr => {
                tr.addEventListener('dblclick', () => {
                    const code = tr.getAttribute('data-pk-code');
                    const it = findItemByCodeOrBarcode(code);
                    if (it) { closeItemPicker(); applySelectedItem(it); }
                });
            });
            tbody.querySelectorAll('button[data-pk-pick]').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const code = btn.getAttribute('data-pk-pick');
                    const it = findItemByCodeOrBarcode(code);
                    if (it) { closeItemPicker(); applySelectedItem(it); }
                });
            });
        };

        renderRows();
        const searchInp = document.getElementById('opn-pk-search');
        searchInp?.addEventListener('input', renderRows);
        searchInp?.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeItemPicker();
            if (e.key === 'Enter') {
                const firstBtn = document.querySelector('#opn-pk-tbody button[data-pk-pick]');
                if (firstBtn) firstBtn.click();
            }
        });
        document.getElementById('opn-pk-clear')?.addEventListener('click', () => {
            if (searchInp) { searchInp.value = ''; renderRows(); searchInp.focus(); }
        });
        document.getElementById('opn-pk-close')?.addEventListener('click', closeItemPicker);
        document.getElementById('opn-pk-tutup')?.addEventListener('click', closeItemPicker);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeItemPicker(); });
        setTimeout(() => { searchInp?.focus(); searchInp?.select?.(); }, 30);
    }

    // ==================== 3. MODAL OPNAME ITEM LIST ====================
    function closeListModal() {
        document.getElementById(LIST_MODAL_ID)?.remove();
    }

    function getFlattenedOpnameRows() {
        const app = getState();
        const docs = Array.isArray(app.stockOpnames) ? app.stockOpnames : [];
        const rows = [];
        docs.forEach((doc, docIdx) => {
            if (!doc) return;
            const docDay = toLocalIsoDay(doc.date);
            const perTgl = fmtIsoToDdMmYyyyHms(doc.date);
            const periodeDetail = docDay ? `${docDay.slice(0, 7)}` : '-';
            const items = Array.isArray(doc.items) ? doc.items : [];
            items.forEach((it, lineIdx) => {
                if (!it) return;
                const buku = Number(it.system) || 0;
                const fisik = Number(it.physical) || 0;
                const selisih = (it.diff !== undefined && it.diff !== null && it.diff !== '' && Number.isFinite(Number(it.diff)))
                    ? Number(it.diff)
                    : (fisik - buku);
                rows.push({
                    key: `${doc.id || docIdx}::${lineIdx}`,
                    docId: doc.id || '',
                    docIdx,
                    lineIdx,
                    docDay,
                    code: it.code || '',
                    name: it.name || '',
                    unit: it.unit || 'PCS',
                    warehouse: it.warehouse || doc.warehouse || doc.location || 'UTM',
                    perTanggal: perTgl,
                    buku,
                    fisik,
                    selisih,
                    periodeDetail: it.periodeDetail || periodeDetail,
                    user: doc.user || 'ADMIN',
                    note: it.note || doc.note || ''
                });
            });
        });
        return rows;
    }

    function filterOpnameListRows() {
        const q = String(_listKeyword || '').trim().toLowerCase();
        const from = _listDateFrom || '';
        const to = _listDateTo || '';
        return getFlattenedOpnameRows().filter(r => {
            if (from && (!r.docDay || r.docDay < from)) return false;
            if (to && (!r.docDay || r.docDay > to)) return false;
            if (q) {
                const hay = `${r.docId} ${r.code} ${r.name} ${r.unit} ${r.warehouse} ${r.user} ${r.note}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function renderOpnameListRows() {
        const tbody = document.getElementById('opn-list-tbody');
        const delBtn = document.getElementById('opn-list-btn-del');
        if (!tbody) return;
        const rows = filterOpnameListRows();
        if (rows.length && !rows.some(r => r.key === _listSelectedKey)) {
            _listSelectedKey = rows[0].key;
        } else if (!rows.length) {
            _listSelectedKey = '';
        }
        if (delBtn) delBtn.disabled = !_listSelectedKey;

        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="12" class="center" style="padding:26px; color:#6B7280;">Tidak ada data opname pada periode / kata kunci ini.</td></tr>';
            return;
        }

        tbody.innerHTML = rows.map(r => {
            const isSel = r.key === _listSelectedKey;
            const diffStyle = r.selisih < 0 ? 'color:#DC2626; font-weight:700;' : (r.selisih > 0 ? 'color:#059669; font-weight:700;' : '');
            return `<tr data-opn-key="${esc(r.key)}" class="${isSel ? 'is-selected' : ''}" style="cursor:pointer;">
                <td class="center" style="width:20px; padding:2px 3px;">${isSel ? '&#9656;' : ''}</td>
                <td>${esc(r.code)}</td>
                <td>${esc(r.name)}</td>
                <td class="center">${esc(r.unit)}</td>
                <td class="center">${esc(r.warehouse)}</td>
                <td class="center">${esc(r.perTanggal)}</td>
                <td class="right">${esc(fmtNum(r.buku))}</td>
                <td class="right">${esc(fmtNum(r.fisik))}</td>
                <td class="right" style="${isSel ? '' : diffStyle}">${esc(fmtNum(r.selisih))}</td>
                <td class="center">${esc(r.periodeDetail)}</td>
                <td class="center">${esc(r.user)}</td>
                <td>${esc(r.note)}</td>
            </tr>`;
        }).join('');

        tbody.querySelectorAll('tr[data-opn-key]').forEach(tr => {
            tr.addEventListener('click', () => {
                _listSelectedKey = tr.getAttribute('data-opn-key') || '';
                renderOpnameListRows();
            });
        });
    }

    function openListModal(highlightDocId = '') {
        injectStyles();
        closeListModal();

        const defRange = getDefaultMonthRange();
        if (!_listDateFrom) _listDateFrom = defRange.from;
        if (!_listDateTo) _listDateTo = defRange.to;
        _listMaximized = false;
        _listMinimized = false;

        if (highlightDocId) {
            const match = getFlattenedOpnameRows().find(r => r.docId === highlightDocId);
            if (match) {
                _listSelectedKey = match.key;
                if (match.docDay) {
                    if (match.docDay < _listDateFrom) _listDateFrom = match.docDay;
                    if (match.docDay > _listDateTo) _listDateTo = match.docDay;
                }
            }
        }

        const modal = document.createElement('div');
        modal.id = LIST_MODAL_ID;
        modal.className = 'opn-modal-backdrop';
        modal.innerHTML = `
            <div class="opn-list-win" id="opn-list-win" role="dialog" aria-modal="true" aria-label="Opname Item List">
                <!-- Title Bar -->
                <div class="opn-list-titlebar">
                    <span class="opn-list-title">${SVG.gridIcon}<span>Opname Item List</span></span>
                    <div class="opn-win-btns">
                        <button type="button" class="opn-win-btn" id="opn-list-min" title="Minimize">&mdash;</button>
                        <button type="button" class="opn-win-btn" id="opn-list-max" title="Maximize">&#9633;</button>
                        <button type="button" class="opn-win-btn close-x" id="opn-list-x" title="Tutup">&times;</button>
                    </div>
                </div>

                <!-- Filter Atas (2 Baris) -->
                <div class="opn-list-filter" id="opn-list-filter">
                    <div class="opn-list-filter-row">
                        <span class="opn-list-filter-lbl">Tanggal :</span>
                        <input type="date" id="opn-list-from" class="opn-inp" style="width:128px;" value="${esc(_listDateFrom)}">
                        <span style="padding:0 2px;">s/d</span>
                        <input type="date" id="opn-list-to" class="opn-inp" style="width:128px;" value="${esc(_listDateTo)}">
                    </div>
                    <div class="opn-list-filter-row">
                        <span class="opn-list-filter-lbl">Kata Kunci :</span>
                        <input type="text" id="opn-list-keyword" class="opn-inp" style="flex:1; min-width:200px;" value="${esc(_listKeyword)}" placeholder="Cari kode, nama item, gudang, user, keterangan...">
                        <button type="button" id="opn-list-btn-search" class="opn-list-icon-btn" title="Cari">${SVG.searchBlue}</button>
                        <button type="button" id="opn-list-btn-reset" class="opn-list-icon-btn" title="Reset Filter">${SVG.refreshRed}</button>
                    </div>
                </div>

                <!-- DataGrid (11 Kolom Asli + ▸) -->
                <div class="opn-list-grid-wrap" id="opn-list-grid-wrap">
                    <table class="opn-grid">
                        <thead>
                            <tr>
                                <th class="center" style="width:20px;">&#9656;</th>
                                <th>Kode Item</th>
                                <th>Nama Item</th>
                                <th class="center">Satuan</th>
                                <th class="center">Gudang</th>
                                <th class="center">Per Tanggal</th>
                                <th class="right">Buku</th>
                                <th class="right">Fisik</th>
                                <th class="right">Selisih</th>
                                <th class="center">Periode Detail</th>
                                <th class="center">User</th>
                                <th>Keterangan</th>
                            </tr>
                        </thead>
                        <tbody id="opn-list-tbody"></tbody>
                    </table>
                </div>

                <!-- Footer Modal -->
                <div class="opn-list-footer" id="opn-list-footer">
                    <button type="button" id="opn-list-btn-del" class="opn-btn" style="height:26px; padding:0 11px;" disabled>
                        ${SVG.deleteCircle}<span>Hapus Opname</span>
                    </button>
                    <button type="button" id="opn-list-btn-close" class="opn-btn opn-footer-close">
                        ${SVG.returnRed}<span>Tutup</span>
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        renderOpnameListRows();

        const syncFiltersAndRender = () => {
            _listDateFrom = document.getElementById('opn-list-from')?.value || '';
            _listDateTo = document.getElementById('opn-list-to')?.value || '';
            _listKeyword = document.getElementById('opn-list-keyword')?.value || '';
            renderOpnameListRows();
        };

        document.getElementById('opn-list-from')?.addEventListener('change', syncFiltersAndRender);
        document.getElementById('opn-list-to')?.addEventListener('change', syncFiltersAndRender);
        document.getElementById('opn-list-btn-search')?.addEventListener('click', syncFiltersAndRender);
        document.getElementById('opn-list-keyword')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); syncFiltersAndRender(); }
        });
        document.getElementById('opn-list-btn-reset')?.addEventListener('click', () => {
            const dr = getDefaultMonthRange();
            _listDateFrom = dr.from;
            _listDateTo = dr.to;
            _listKeyword = '';
            const fEl = document.getElementById('opn-list-from');
            const tEl = document.getElementById('opn-list-to');
            const kEl = document.getElementById('opn-list-keyword');
            if (fEl) fEl.value = _listDateFrom;
            if (tEl) tEl.value = _listDateTo;
            if (kEl) kEl.value = '';
            renderOpnameListRows();
        });

        document.getElementById('opn-list-min')?.addEventListener('click', () => {
            _listMinimized = !_listMinimized;
            const filterEl = document.getElementById('opn-list-filter');
            const gridEl = document.getElementById('opn-list-grid-wrap');
            const footEl = document.getElementById('opn-list-footer');
            if (filterEl) filterEl.style.display = _listMinimized ? 'none' : '';
            if (gridEl) gridEl.style.display = _listMinimized ? 'none' : '';
            if (footEl) footEl.style.display = _listMinimized ? 'none' : '';
        });
        document.getElementById('opn-list-max')?.addEventListener('click', () => {
            _listMaximized = !_listMaximized;
            if (_listMinimized) {
                _listMinimized = false;
                document.getElementById('opn-list-filter')?.style.removeProperty('display');
                document.getElementById('opn-list-grid-wrap')?.style.removeProperty('display');
                document.getElementById('opn-list-footer')?.style.removeProperty('display');
            }
            document.getElementById('opn-list-win')?.classList.toggle('is-max', _listMaximized);
        });
        document.getElementById('opn-list-x')?.addEventListener('click', closeListModal);
        document.getElementById('opn-list-btn-close')?.addEventListener('click', closeListModal);
        document.getElementById('opn-list-btn-del')?.addEventListener('click', deleteSelectedOpnameRow);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeListModal(); });
    }

    async function deleteSelectedOpnameRow() {
        if (typeof global.requirePermission === 'function' && !global.requirePermission('master.opname', 'Menghapus stok opname')) return;
        if (!_listSelectedKey) return;
        const rows = getFlattenedOpnameRows();
        const target = rows.find(r => r.key === _listSelectedKey);
        if (!target) return;

        const app = getState();
        const doc = (app.stockOpnames || [])[target.docIdx];
        if (!doc) return;

        const isSingleLine = (doc.items || []).length <= 1;
        const confirmMsg = isSingleLine
            ? `Hapus data opname ${target.code} (${target.name})?\n\nPer Tanggal: ${target.perTanggal}\nSelisih: ${fmtNum(target.selisih)}`
            : `Baris ${target.code} tergabung dalam dokumen batch ${target.docId}.\nHapus baris ini dari dokumen opname?`;
        const ok = typeof global.showIposConfirmDialog === 'function'
            ? (await global.showIposConfirmDialog({ type: 'confirm', buttons: 'yesno', message: confirmMsg })) === 'yes'
            : false;
        if (!ok) return;

        // Check closed period
        if (global.FifoEngine && typeof global.FifoEngine.assertPeriodOpen === 'function') {
            try {
                await global.FifoEngine.assertPeriodOpen(doc.date);
            } catch (err) {
                toast(err?.message || 'Periode transaksi sudah Tutup Buku.', 'error');
                return;
            }
        }

        const affectedCodes = (doc.items || []).map(x => x.code).filter(Boolean);
        if (isSingleLine) {
            if (global.FifoEngine && typeof global.FifoEngine.reverseFifoDoc === 'function') {
                try {
                    await global.FifoEngine.reverseFifoDoc(doc.id, 'BOTH');
                } catch (err) {
                    toast(`Gagal membatalkan FIFO opname ${doc.id}: ${err?.message || err}`, 'error');
                    return;
                }
            }
            app.stockOpnames.splice(target.docIdx, 1);
            if (Array.isArray(app.stockLedger)) {
                app.stockLedger = app.stockLedger.filter(l => !(l && l.ref === doc.id && l.type === 'OPNAME'));
            }
        } else {
            const removed = doc.items.splice(target.lineIdx, 1)[0];
            doc.totalValue = (doc.items || []).reduce((s, it) => {
                const d = Number(it.diff) || ((Number(it.physical) || 0) - (Number(it.system) || 0));
                return s + Math.round(d * (Number(it.cost) || 0));
            }, 0);
            if (Array.isArray(app.stockLedger) && removed) {
                const idx = app.stockLedger.findIndex(l => l && l.ref === doc.id && l.type === 'OPNAME' && l.code === removed.code);
                if (idx >= 0) app.stockLedger.splice(idx, 1);
            }
            if (global.FifoEngine && typeof global.FifoEngine.reconcileFifoAgainstDocuments === 'function') {
                try {
                    await global.FifoEngine.reconcileFifoAgainstDocuments({ itemCodes: affectedCodes });
                } catch (_) {}
            }
        }

        // Revert stockByLoc / stock mirror for removed item
        const itemObj = (app.items || []).find(i => i && i.code === target.code);
        if (itemObj) {
            const wh = String(target.warehouse || 'UTM').trim().toUpperCase() || 'UTM';
            if (global.FifoEngine && typeof global.FifoEngine.getAvailableLayerStock === 'function' && (app.fifo?.stockLayers || []).some(l => String(l.item_code || '').toUpperCase() === target.code.toUpperCase())) {
                const avail = global.FifoEngine.getAvailableLayerStock(itemObj.code, wh);
                if (!itemObj.stockByLoc || typeof itemObj.stockByLoc !== 'object') itemObj.stockByLoc = {};
                itemObj.stockByLoc[wh] = avail;
                itemObj.stock = Object.values(itemObj.stockByLoc).reduce((s, v) => s + (Number(v) || 0), 0);
            } else {
                const curWh = itemObj.stockByLoc && itemObj.stockByLoc[wh] !== undefined
                    ? Number(itemObj.stockByLoc[wh]) || 0
                    : (Number(itemObj.stock) || 0);
                const reverted = Math.max(0, curWh - target.selisih);
                if (!itemObj.stockByLoc || typeof itemObj.stockByLoc !== 'object') itemObj.stockByLoc = {};
                itemObj.stockByLoc[wh] = reverted;
                itemObj.stock = Object.values(itemObj.stockByLoc).reduce((s, v) => s + (Number(v) || 0), 0);
            }
        }

        if (global.FifoEngine && typeof global.syncMasterItemsFromFifoMirror === 'function' && affectedCodes.length) {
            global.syncMasterItemsFromFifoMirror(affectedCodes);
        }
        if (typeof global.saveAppState === 'function') {
            await global.saveAppState();
        }
        _listSelectedKey = '';
        renderOpnameListRows();
        if (_selectedItemCode === target.code) {
            const it = findItemByCodeOrBarcode(_selectedItemCode);
            if (it) applySelectedItem(it);
        }
        toast(`Data opname ${target.code} berhasil dihapus.`, 'success');
    }

    // ==================== 4. MODAL IMPORT ITEM DARI EXCEL — IMPORT DATA OPNAME ====================
    function closeImportModal() {
        if (_importBusy) return;
        document.getElementById(IMPORT_MODAL_ID)?.remove();
    }

    function openImportModal() {
        injectStyles();
        document.getElementById(IMPORT_MODAL_ID)?.remove();

        _importWorkbook = null;
        _importFileName = '';
        _importSheets = [];
        _importSelectedSheet = '';
        _importIsCsv = false;
        _importCsvText = '';
        _importHeader = false;
        _importBusy = false;

        const modal = document.createElement('div');
        modal.id = IMPORT_MODAL_ID;
        modal.className = 'opn-modal-backdrop';
        modal.style.zIndex = '110';
        modal.innerHTML = `
            <div class="opn-imp-win" role="dialog" aria-modal="true" aria-label="Import Item dari Excel">
                <!-- Title Bar Dialog -->
                <div class="opn-imp-titlebar">
                    <span class="opn-imp-title">${SVG.gearTeal}<span>Import Item dari Excel</span></span>
                    <button type="button" class="opn-imp-close-x" id="opn-imp-x" title="Tutup">&times;</button>
                </div>

                <!-- Teks Judul & Penjelasan -->
                <div class="opn-imp-body">
                    <div class="opn-imp-heading">IMPORT DATA OPNAME</div>
                    <p class="opn-imp-p">Import Data Opname berfungsi untuk menyesuaikan data stok dari File Excel ke Program.</p>
                    <div style="margin-bottom:2px;">Beberapa hal penting yang harus diketahui adalah :</div>
                    <ol class="opn-imp-list">
                        <li>Kolom pada Excel harus sama sesuai dengan kolom contoh file.<br>Format file Excel diambil dari export dari opname.</li>
                        <li>Fitur ini Tidak bisa import item dengan serial.</li>
                        <li>BACKUP DATA sebelum memulai import dari Excel.</li>
                    </ol>

                    <!-- Teks Peringatan Merah -->
                    <div class="opn-imp-warn">PASTIKAN ANDA SUDAH MEMBACKUP DATA<br>SEBELUM IMPORT/UPDATE.</div>

                    <!-- Form Input -->
                    <div class="opn-imp-form">
                        <label for="opn-imp-filename">Nama File :</label>
                        <div class="opn-imp-file-row">
                            <input type="text" id="opn-imp-filename" class="opn-inp" style="width:240px; height:22px; background:#FFFFFF;" readonly value="">
                            <button type="button" id="opn-imp-browse" class="opn-btn" style="height:22px; padding:0 8px;">
                                ${SVG.folderPurple}<span>Browse...</span>
                            </button>
                            <input type="file" id="opn-imp-file" accept=".xlsx,.xls,.csv" style="display:none;">
                        </div>

                        <label for="opn-imp-sheet">Worksheet :</label>
                        <select id="opn-imp-sheet" class="opn-sel" style="width:150px; height:22px;"></select>

                        <label for="opn-imp-header">Import Header :</label>
                        <div style="display:flex; align-items:center;">
                            <input type="checkbox" id="opn-imp-header" style="margin:0; width:13px; height:13px; cursor:pointer;">
                        </div>
                    </div>

                    <!-- Progress Bar -->
                    <div class="opn-imp-progress">
                        <div class="opn-imp-progress-fill" id="opn-imp-bar"></div>
                    </div>

                    <!-- Tombol PROSES (Tengah) -->
                    <div class="opn-imp-proses-wrap">
                        <button type="button" id="opn-imp-proses" class="opn-btn opn-imp-proses-btn">
                            ${SVG.gearTealSm}<span>PROSES</span>
                        </button>
                    </div>
                </div>

                <!-- Footer Modal -->
                <div class="opn-imp-footer">
                    <button type="button" id="opn-imp-contoh" class="opn-btn opn-imp-contoh-btn">
                        ${SVG.docOrange}<span>Contoh File</span>
                    </button>
                    <button type="button" id="opn-imp-tutup" class="opn-btn opn-imp-tutup-btn">
                        ${SVG.returnRed}<span>Tutup</span>
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('opn-imp-x')?.addEventListener('click', closeImportModal);
        document.getElementById('opn-imp-tutup')?.addEventListener('click', closeImportModal);
        document.getElementById('opn-imp-browse')?.addEventListener('click', () => {
            if (_importBusy) return;
            document.getElementById('opn-imp-file')?.click();
        });
        document.getElementById('opn-imp-file')?.addEventListener('change', handleImportFileSelected);
        document.getElementById('opn-imp-sheet')?.addEventListener('change', (e) => {
            _importSelectedSheet = e.target.value || '';
        });
        document.getElementById('opn-imp-header')?.addEventListener('change', (e) => {
            _importHeader = !!e.target.checked;
        });
        document.getElementById('opn-imp-contoh')?.addEventListener('click', downloadTemplateExcel);
        document.getElementById('opn-imp-proses')?.addEventListener('click', processImportExcel);
        modal.addEventListener('click', (e) => { if (e.target === modal && !_importBusy) closeImportModal(); });
    }

    function handleImportFileSelected(e) {
        const file = e.target?.files?.[0];
        if (!file) return;
        _importFileName = file.name || '';
        const nameEl = document.getElementById('opn-imp-filename');
        const sheetEl = document.getElementById('opn-imp-sheet');
        const barEl = document.getElementById('opn-imp-bar');
        if (nameEl) nameEl.value = _importFileName;
        if (barEl) barEl.style.width = '0%';

        const ext = _importFileName.toLowerCase().split('.').pop();
        if (ext === 'csv') {
            _importIsCsv = true;
            _importWorkbook = null;
            const reader = new FileReader();
            reader.onload = () => {
                _importCsvText = String(reader.result || '');
                _importSheets = ['CSV'];
                _importSelectedSheet = 'CSV';
                if (sheetEl) sheetEl.innerHTML = '<option value="CSV">CSV</option>';
            };
            reader.readAsText(file);
            return;
        }

        _importIsCsv = false;
        if (typeof global.XLSX === 'undefined') {
            toast('Library Excel (SheetJS) belum termuat. Periksa koneksi internet lalu muat ulang.', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const wb = global.XLSX.read(new Uint8Array(reader.result), { type: 'array' });
                _importWorkbook = wb;
                _importSheets = Array.isArray(wb.SheetNames) ? wb.SheetNames.slice() : [];
                _importSelectedSheet = _importSheets[0] || '';
                if (sheetEl) {
                    sheetEl.innerHTML = _importSheets.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
                }
            } catch (err) {
                toast(`Gagal membaca file Excel: ${err?.message || err}`, 'error');
            }
        };
        reader.readAsArrayBuffer(file);
    }

    function downloadTemplateExcel() {
        const header = ['Kode Item', 'Nama Item', 'Satuan', 'Gudang', 'Buku', 'Fisik', 'Keterangan'];
        const wh = getActiveWarehouse();
        const sampleItems = getPhysicalItems().slice(0, 3);
        const rows = [header];
        if (sampleItems.length) {
            sampleItems.forEach(it => {
                const buku = getSystemStock(it, wh);
                rows.push([it.code, it.name, it.unit || 'PCS', wh, buku, buku, 'Contoh opname']);
            });
        } else {
            rows.push(['BRG001', 'Contoh Barang 1', 'PCS', wh, 10, 10, 'Contoh opname']);
        }

        if (typeof global.XLSX !== 'undefined') {
            const ws = global.XLSX.utils.aoa_to_sheet(rows);
            ws['!cols'] = [{ wch: 16 }, { wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 24 }];
            const wb = global.XLSX.utils.book_new();
            global.XLSX.utils.book_append_sheet(wb, ws, 'Opname');
            global.XLSX.writeFile(wb, 'Contoh_Import_Opname.xlsx');
            toast('Template Contoh_Import_Opname.xlsx berhasil diunduh.', 'success');
            return;
        }

        // Fallback CSV download if SheetJS offline
        const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'Contoh_Import_Opname.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast('Template Contoh_Import_Opname.csv berhasil diunduh.', 'success');
    }

    function parseCsvRows(text) {
        const lines = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim().length > 0);
        return lines.map(line => {
            const sep = line.includes(';') && !line.includes(',') ? ';' : ',';
            const out = [];
            let cur = '';
            let inQ = false;
            for (let i = 0; i < line.length; i++) {
                const ch = line[i];
                if (ch === '"') {
                    if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
                    else inQ = !inQ;
                } else if (ch === sep && !inQ) {
                    out.push(cur.trim());
                    cur = '';
                } else {
                    cur += ch;
                }
            }
            out.push(cur.trim());
            return out;
        });
    }

    async function processImportExcel() {
        if (_importBusy) return;
        if (typeof global.requirePermission === 'function' && !global.requirePermission('master.opname', 'Import data stok opname')) return;
        if (!_importFileName) {
            toast('Pilih file Excel (.xlsx / .xls / .csv) terlebih dahulu.', 'warning');
            return;
        }

        let aoa = [];
        if (_importIsCsv) {
            aoa = parseCsvRows(_importCsvText);
        } else {
            if (!_importWorkbook || !_importSelectedSheet) {
                toast('Worksheet Excel belum tersedia.', 'warning');
                return;
            }
            const ws = _importWorkbook.Sheets[_importSelectedSheet];
            if (!ws) {
                toast('Worksheet tidak ditemukan.', 'error');
                return;
            }
            aoa = global.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        }

        if (!aoa.length) {
            toast('File Excel kosong.', 'warning');
            return;
        }

        const headerRow = (aoa[0] || []).map(c => String(c ?? '').trim().toLowerCase());
        const findCol = (preds, fallback) => {
            const idx = headerRow.findIndex(preds);
            return idx >= 0 ? idx : fallback;
        };
        const colCode = _importHeader ? findCol(h => h.includes('kode'), 0) : 0;
        const colWh = _importHeader ? findCol(h => h.includes('gudang') || h === 'wh' || h.includes('lokasi'), 3) : 3;
        const colFisik = _importHeader ? findCol(h => h.includes('fisik') || h.includes('stok akhir') || h === 'qty', 5) : 5;
        const colNote = _importHeader ? findCol(h => h.includes('ket') || h.includes('catatan') || h.includes('note'), 6) : 6;

        const dataRows = _importHeader ? aoa.slice(1) : aoa;
        if (!dataRows.length) {
            toast('Tidak ada baris data untuk diimport.', 'warning');
            return;
        }

        const trxIso = parseHeaderDateTimeToIso(document.getElementById('opname-date')?.value || _headerDateText);
        if (global.FifoEngine && typeof global.FifoEngine.assertPeriodOpen === 'function') {
            try {
                await global.FifoEngine.assertPeriodOpen(trxIso);
            } catch (err) {
                toast(err?.message || 'Periode bulan ini sudah Tutup Buku.', 'error');
                return;
            }
        }

        _importBusy = true;
        const barEl = document.getElementById('opn-imp-bar');
        const prosesBtn = document.getElementById('opn-imp-proses');
        const tutupBtn = document.getElementById('opn-imp-tutup');
        if (prosesBtn) prosesBtn.disabled = true;
        if (tutupBtn) tutupBtn.disabled = true;
        if (barEl) barEl.style.width = '5%';

        const id = typeof global.generateInvoiceId === 'function'
            ? global.generateInvoiceId('OPN')
            : `OPN-${Date.now()}`;
        const defaultWh = getActiveWarehouse();
        const accountCode = document.getElementById('opname-account')?.value || _headerAccountCode || '5-2200';
        const userLabel = getCurrentUserLabel();

        const opnameItems = [];
        let totalVal = 0;
        let skippedCount = 0;
        let errorCount = 0;
        const touchedCodes = [];

        const app = getState();
        const backupItems = JSON.stringify(app.items || []);
        const backupLedger = JSON.stringify(app.stockLedger || []);
        const backupOpnames = JSON.stringify(app.stockOpnames || []);
        let fifoSnap = null;
        if (global.FifoEngine && typeof global.FifoEngine.createFifoSnapshot === 'function') {
            try {
                fifoSnap = await global.FifoEngine.createFifoSnapshot();
            } catch (_) {
                fifoSnap = null;
            }
        }

        try {
            for (let i = 0; i < dataRows.length; i++) {
                const row = dataRows[i] || [];
                const rawCode = String(row[colCode] ?? '').trim();
                if (!rawCode) { skippedCount++; continue; }

                const item = findItemByCodeOrBarcode(rawCode);
                if (!item) { errorCount++; continue; }
                // Skip serial-tracked items as documented in iPos 5.0
                if (item.hasSerial || item.isSerial || String(item.itemType || '').toLowerCase() === 'serial') {
                    skippedCount++;
                    continue;
                }

                const wh = String(row[colWh] ?? '').trim().toUpperCase() || defaultWh;
                const phys = parseNum(row[colFisik]);
                if (phys < 0 || !Number.isFinite(phys)) { errorCount++; continue; }

                const sys = getSystemStock(item, wh);
                const diff = Math.round((phys - sys) * 1000) / 1000;
                const note = String(row[colNote] ?? '').trim() || 'Import Excel Opname';

                if (diff !== 0) {
                    const res = await applyOpnameAdjustmentLine({
                        docId: id,
                        lineIdx: opnameItems.length + 1,
                        trxIso,
                        warehouse: wh,
                        item,
                        sys,
                        phys,
                        diff
                    });
                    if (res.ok) {
                        totalVal += res.lineVal;
                        touchedCodes.push(item.code);
                        opnameItems.push({
                            code: item.code,
                            name: item.name,
                            unit: item.unit || 'PCS',
                            warehouse: wh,
                            system: sys,
                            physical: phys,
                            diff,
                            cost: Math.round(res.unitCost),
                            note
                        });
                    } else {
                        errorCount++;
                    }
                } else {
                    skippedCount++;
                }

                const pct = Math.min(100, Math.round(((i + 1) / dataRows.length) * 100));
                if (barEl) barEl.style.width = `${pct}%`;
                if (i % 15 === 0) await new Promise(r => setTimeout(r, 0));
            }

            if (opnameItems.length) {
                if (!Array.isArray(app.stockOpnames)) app.stockOpnames = [];
                app.stockOpnames.unshift({
                    id,
                    date: trxIso,
                    warehouse: defaultWh,
                    location: defaultWh,
                    accountCode,
                    note: `Import Excel (${_importFileName})`,
                    totalValue: Math.round(totalVal),
                    user: userLabel,
                    items: opnameItems
                });
                if (global.FifoEngine && typeof global.syncMasterItemsFromFifoMirror === 'function' && touchedCodes.length) {
                    global.syncMasterItemsFromFifoMirror(touchedCodes);
                }
                if (typeof global.saveAppState === 'function') {
                    await global.saveAppState();
                }
            }

            if (fifoSnap && global.FifoEngine && typeof global.FifoEngine.discardFifoSnapshot === 'function') {
                try { await global.FifoEngine.discardFifoSnapshot(fifoSnap); } catch (_) {}
            }

            if (barEl) barEl.style.width = '100%';
            toast(`Import Opname selesai: ${opnameItems.length} item disesuaikan, ${skippedCount} dilewati, ${errorCount} gagal.`, opnameItems.length ? 'success' : 'info');
            if (_selectedItemCode) {
                const cur = findItemByCodeOrBarcode(_selectedItemCode);
                if (cur) applySelectedItem(cur);
            }
        } catch (err) {
            console.error('[OpnameModule] Import Excel gagal, melakukan rollback:', err);
            try {
                app.items = JSON.parse(backupItems);
                app.stockLedger = JSON.parse(backupLedger);
                app.stockOpnames = JSON.parse(backupOpnames);
            } catch (_) {}
            if (fifoSnap && global.FifoEngine && typeof global.FifoEngine.restoreFifoSnapshot === 'function') {
                try { await global.FifoEngine.restoreFifoSnapshot(fifoSnap); } catch (_) {}
            }
            if (barEl) barEl.style.width = '0%';
            toast(`Import Opname dibatalkan (rollback): ${err?.message || 'Terjadi kesalahan saat memproses file.'}`, 'error');
        } finally {
            _importBusy = false;
            if (prosesBtn) prosesBtn.disabled = false;
            if (tutupBtn) tutupBtn.disabled = false;
        }
    }

    // ==================== PUBLIC API ====================
    global.OpnameModule = {
        renderPane,
        openListModal,
        closeListModal,
        openImportModal,
        closeImportModal,
        openItemPicker,
        getActiveWarehouse,
        getSystemStock,
        stopClock
    };
})(window);
