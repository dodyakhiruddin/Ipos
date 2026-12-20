/**
 * FifoEngine - Mesin & Adapter Inventori FIFO Ketat (Standar iPos 5) Dual-Mode.
 * Mendukung eksekusi offline-first ke server lokal Laragon (/api/fifo -> .data/fifo)
 * serta eksekusi atomik Supabase PostgreSQL RPC (rpc_consume_fifo, rpc_create_stock_layer,
 * rpc_recalculate_item_fifo, rpc_migrate_existing_stock_to_fifo).
 */
(function (global) {
    'use strict';

    const DEFAULT_WH = 'UTM';
    let _migrationInFlight = null;
    const _hydratedTenants = new Set();

    function normCode(raw) {
        return String(raw || '').trim().toUpperCase();
    }

    function normWh(raw) {
        const active = typeof global.getActiveLocationCode === 'function' ? global.getActiveLocationCode() : DEFAULT_WH;
        return String(raw || active || DEFAULT_WH).trim().toUpperCase() || DEFAULT_WH;
    }

    function roundQty(n) {
        const v = Number(n);
        if (!Number.isFinite(v)) return 0;
        return Math.round(v * 10000) / 10000;
    }

    function roundCost(n) {
        const v = Number(n);
        if (!Number.isFinite(v) || v < 0) return 0;
        return Math.round(v * 10000) / 10000;
    }

    function roundCurrency(n) {
        const v = Number(n);
        if (!Number.isFinite(v)) return 0;
        return Math.round(v * 100) / 100;
    }

    function getTenantId() {
        const raw = typeof global.syncTid === 'function'
            ? global.syncTid()
            : (global.activeDatabaseName || 'GROSIRDONET');
        const clean = String(raw || 'DEFAULT').trim().replace(/[^A-Za-z0-9_-]/g, '_');
        return clean || 'DEFAULT';
    }

    function getAllowNegativeStock() {
        // Standar ketat iPOS 5.0: Anti-Minus dikunci permanen (Zero Tolerance).
        return false;
    }

    function getMasterItem(code) {
        const ck = normCode(code);
        if (!ck) return null;
        return (global.appState?.items || []).find(i => normCode(i?.code) === ck) || null;
    }

    function normItemType(raw) {
        const s = String(raw || 'INV').trim().toUpperCase();
        if (s === 'SRV' || s === 'JASA' || s === 'SERVICE') return 'SRV';
        if (s === 'NON-INV' || s === 'NONINV' || s === 'NON INVENTORY' || s === 'NON-INVENTORY' || s === 'NON-STOK') return 'NON-INV';
        return 'INV';
    }

    function isExemptItem(itemOrCode) {
        const item = (itemOrCode && typeof itemOrCode === 'object') ? itemOrCode : getMasterItem(itemOrCode);
        if (!item) return false;
        const t = normItemType(item.type || item.itemType || item.jenis);
        return t === 'SRV' || t === 'NON-INV';
    }

    function normHppMethod(raw) {
        const m = String(raw || 'FIFO').trim().toUpperCase();
        if (m === 'LIFO') return 'LIFO';
        if (m === 'AVG' || m === 'AVERAGE') return 'AVG';
        return 'FIFO';
    }

    function getItemHppMethod(itemOrCode) {
        const item = (itemOrCode && typeof itemOrCode === 'object') ? itemOrCode : getMasterItem(itemOrCode);
        return normHppMethod(item?.hppSystem || item?.hppMethod || 'FIFO');
    }

    function getTimestampSecondMs(raw) {
        const ms = Date.parse(raw);
        if (!Number.isFinite(ms)) return 0;
        return Math.floor(ms / 1000) * 1000;
    }

    function formatInsufficientStockMessage(itemCode, itemName, warehouseCode, available, requested) {
        const code = normCode(itemCode);
        const name = String(itemName || getMasterItem(code)?.name || '').trim();
        const wh = normWh(warehouseCode);
        const avail = roundQty(available);
        const req = roundQty(requested);
        return `Stok Tidak Cukup — Kode: ${code}${name ? ', Nama: ' + name : ''}, Gudang: ${wh}. Sisa stok tersedia: ${avail}, diminta: ${req}.`;
    }

    /**
     * Mengonversi kuantitas ke satuan dasar terkecil barang.
     * Jika barang memiliki konfigurasi multi-satuan (unitConversions / units),
     * faktor konversi dikalikan; jika satuan tunggal, faktor = 1.
     */
    function getUnitConversionFactor(item, unitCode) {
        if (!item) return 1;
        const reqUnit = normCode(unitCode || item.unit || 'PCS');
        const baseUnit = normCode(item.baseUnit || item.unit || 'PCS');
        if (!reqUnit || reqUnit === baseUnit) return 1;

        if (Array.isArray(item.units)) {
            const hit = item.units.find(u => normCode(u?.unit || u?.name) === reqUnit);
            const f = Number(hit?.factor ?? hit?.qty ?? hit?.conversion);
            if (Number.isFinite(f) && f > 0) return f;
        }
        if (item.unitConversions && typeof item.unitConversions === 'object') {
            for (const [k, val] of Object.entries(item.unitConversions)) {
                if (normCode(k) === reqUnit) {
                    const f = Number(val);
                    if (Number.isFinite(f) && f > 0) return f;
                }
            }
        }
        return 1;
    }

    function toBaseQty(qty, unitCode, item) {
        const q = Math.max(0, Number(qty) || 0);
        const factor = getUnitConversionFactor(item, unitCode);
        return roundQty(q * factor);
    }

    function calcBaseUnitCost(trxUnitPrice, trxQty, discountTotal, unitCode, item) {
        const q = Math.max(0, Number(trxQty) || 0);
        const baseQ = toBaseQty(q, unitCode, item);
        if (baseQ <= 0) return roundCost(trxUnitPrice);
        const gross = q * Math.max(0, Number(trxUnitPrice) || 0);
        const net = Math.max(0, gross - Math.max(0, Number(discountTotal) || 0));
        return roundCost(net / baseQ);
    }

    const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

    function formatWibIso(dateInput) {
        const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
        const ms = d.getTime();
        const safe = Number.isFinite(ms) ? ms : Date.now();
        const wib = new Date(safe + WIB_OFFSET_MS);
        const yyyy = wib.getUTCFullYear();
        const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(wib.getUTCDate()).padStart(2, '0');
        const hh = String(wib.getUTCHours()).padStart(2, '0');
        const mi = String(wib.getUTCMinutes()).padStart(2, '0');
        const ss = String(wib.getUTCSeconds()).padStart(2, '0');
        const mmm = String(wib.getUTCMilliseconds()).padStart(3, '0');
        return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}.${mmm}+07:00`;
    }

    function nowWibIso() {
        return formatWibIso(Date.now());
    }

    function generateIdempotencyKey(tid, op, uniqPart = '') {
        const cleanPart = String(uniqPart || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`).trim();
        return `${tid}:${op}:${cleanPart}`;
    }

    function buildHppMethodsMap() {
        const map = {};
        (global.appState?.items || []).forEach(m => {
            if (m && m.code) map[normCode(m.code)] = getItemHppMethod(m);
        });
        return map;
    }

    function parseTsIso(raw) {
        if (!raw) return nowWibIso();
        if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? nowWibIso() : formatWibIso(raw);
        const str = String(raw).trim();
        if (!str) return nowWibIso();
        const dateOnly = /^(\d{4}-\d{2}-\d{2})$/.exec(str);
        if (dateOnly) {
            const d = new Date(`${dateOnly[1]}T00:00:00.000+07:00`);
            return Number.isNaN(d.getTime()) ? nowWibIso() : formatWibIso(d);
        }
        const naiveDt = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)$/.exec(str);
        if (naiveDt) {
            const timePart = naiveDt[2].length === 5 ? `${naiveDt[2]}:00` : naiveDt[2];
            const d = new Date(`${naiveDt[1]}T${timePart}+07:00`);
            return Number.isNaN(d.getTime()) ? nowWibIso() : formatWibIso(d);
        }
        const d = new Date(str);
        return Number.isNaN(d.getTime()) ? nowWibIso() : formatWibIso(d);
    }

    function getJakartaYearMonth(iso) {
        const d = new Date(parseTsIso(iso));
        try {
            const fmt = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Jakarta',
                year: 'numeric',
                month: '2-digit'
            });
            const parts = fmt.formatToParts(d);
            const year = Number(parts.find(p => p.type === 'year')?.value || d.getUTCFullYear());
            const month = Number(parts.find(p => p.type === 'month')?.value || (d.getUTCMonth() + 1));
            return { year, month };
        } catch (_) {
            return { year: d.getFullYear(), month: d.getMonth() + 1 };
        }
    }

    function ensureFifoState() {
        const app = global.appState;
        if (!app || typeof app !== 'object') return null;
        if (!app.fifo || typeof app.fifo !== 'object') {
            app.fifo = {
                nextLayerId: 1,
                nextAllocId: 1,
                nextPeriodId: 1,
                stockLayers: [],
                stockLayerAllocations: [],
                accountingPeriods: [],
                pendingSyncOps: [],
                migratedAt: null
            };
        }
        if (!Array.isArray(app.fifo.stockLayers)) app.fifo.stockLayers = [];
        if (!Array.isArray(app.fifo.stockLayerAllocations)) app.fifo.stockLayerAllocations = [];
        if (!Array.isArray(app.fifo.accountingPeriods)) app.fifo.accountingPeriods = [];
        if (!Array.isArray(app.fifo.pendingSyncOps)) app.fifo.pendingSyncOps = [];
        if (!Number.isInteger(app.fifo.nextLayerId) || app.fifo.nextLayerId < 1) {
            app.fifo.nextLayerId = app.fifo.stockLayers.reduce((m, x) => Math.max(m, (Number(x?.id) || 0) + 1), 1);
        }
        if (!Number.isInteger(app.fifo.nextAllocId) || app.fifo.nextAllocId < 1) {
            app.fifo.nextAllocId = app.fifo.stockLayerAllocations.reduce((m, x) => Math.max(m, (Number(x?.id) || 0) + 1), 1);
        }
        if (!Number.isInteger(app.fifo.nextPeriodId) || app.fifo.nextPeriodId < 1) {
            app.fifo.nextPeriodId = app.fifo.accountingPeriods.reduce((m, x) => Math.max(m, (Number(x?.id) || 0) + 1), 1);
        }
        return app.fifo;
    }

    function isPeriodClosed(trxTimestamp) {
        const fifo = ensureFifoState();
        if (!fifo) return false;
        const tid = getTenantId();
        const { year, month } = getJakartaYearMonth(trxTimestamp);
        return Boolean(fifo.accountingPeriods.find(p =>
            p && (!p.tenant_id || p.tenant_id === tid) &&
            Number(p.period_year) === year &&
            Number(p.period_month) === month &&
            Boolean(p.is_closed)
        ));
    }

    function getAccountingPeriods() {
        const fifo = ensureFifoState();
        if (!fifo) return [];
        const tid = getTenantId();
        return (fifo.accountingPeriods || [])
            .filter(p => p && (!p.tenant_id || p.tenant_id === tid))
            .slice()
            .sort((a, b) => (Number(b.period_year) - Number(a.period_year)) || (Number(b.period_month) - Number(a.period_month)));
    }

    function assertPeriodOpenMirror(trxTimestamp) {
        const { year, month } = getJakartaYearMonth(trxTimestamp);
        if (isPeriodClosed(trxTimestamp)) {
            const err = new Error(`Periode akuntansi ${String(month).padStart(2, '0')}/${year} sudah Tutup Buku dan terkunci.`);
            err.code = 'P0001';
            err.isFifoRuleError = true;
            throw err;
        }
    }

    function sortLayersChronologically(a, b) {
        const ta = getTimestampSecondMs(a.trx_timestamp);
        const tb = getTimestampSecondMs(b.trx_timestamp);
        if (ta !== tb) return ta - tb;
        return (Number(a.id) || 0) - (Number(b.id) || 0);
    }

    function sortLayersLifo(a, b) {
        const ta = getTimestampSecondMs(a.trx_timestamp);
        const tb = getTimestampSecondMs(b.trx_timestamp);
        if (ta !== tb) return tb - ta;
        return (Number(b.id) || 0) - (Number(a.id) || 0);
    }

    function isSupabaseOnlineMode() {
        const mode = typeof global.getSyncMode === 'function' ? global.getSyncMode() : 'server';
        return mode === 'supabase' && Boolean(global.supabaseClient) && (typeof navigator === 'undefined' || navigator.onLine !== false);
    }

    function classifyError(err) {
        const code = String(err?.code || err?.sqlstate || '').trim().toUpperCase();
        const msg = String(err?.message || err?.error || err || '').trim();
        const isRule = Boolean(err?.isFifoRuleError) || code === 'P0001' || /tidak mencukupi|tutup buku|terkunci|sudah terpakai/i.test(msg);
        const isMissingRpc = code === 'PGRST202' || code === '42883' || /Could not find the function/i.test(msg);
        return { code, message: msg, isRule, isMissingRpc };
    }

    async function hydrateLocalServerIfEmpty(force = false) {
        const fifo = ensureFifoState();
        const tid = getTenantId();
        if (!fifo || !tid) return null;
        if (!force && _hydratedTenants.has(tid)) return null;
        const layers = (fifo.stockLayers || []).filter(sl => sl && (!sl.tenant_id || sl.tenant_id === tid));
        const allocs = (fifo.stockLayerAllocations || []).filter(al => al && (!al.tenant_id || al.tenant_id === tid));
        if (layers.length === 0 && allocs.length === 0) return null;
        try {
            const res = await callLocalServerFifo('hydrate', {
                force: Boolean(force),
                stock_layers: layers,
                stock_layer_allocations: allocs,
                accounting_periods: (fifo.accountingPeriods || []).filter(p => p && (!p.tenant_id || p.tenant_id === tid))
            });
            _hydratedTenants.add(tid);
            return res;
        } catch (_) {
            return null;
        }
    }

    async function callLocalServerFifo(endpoint, payload, method = 'POST') {
        const tid = getTenantId();
        const skipPreHydrate = endpoint === 'hydrate' || endpoint === 'reset-opening' || (method === 'GET' && endpoint === 'state');
        if (!skipPreHydrate) {
            await hydrateLocalServerIfEmpty();
        }
        const url = `/api/fifo/${encodeURIComponent(tid)}/${endpoint}`;
        const opts = method === 'GET'
            ? { method: 'GET', cache: 'no-store' }
            : {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload || {})
            };
        const res = await fetch(url, opts);
        const text = await res.text();
        let data = null;
        try { data = text ? JSON.parse(text) : null; } catch (_) { data = null; }
        if (!res.ok || (data && data.ok === false)) {
            const err = new Error(data?.error || `HTTP ${res.status}`);
            err.code = data?.code || (res.status === 422 ? 'P0001' : String(res.status));
            err.isFifoRuleError = res.status === 422 || err.code === 'P0001';
            throw err;
        }
        return data;
    }

    async function refreshMirrorFromLocalServer(opts = {}) {
        try {
            const data = await callLocalServerFifo('state', null, 'GET');
            if (data && data.ok) {
                const fifo = ensureFifoState();
                if (fifo) {
                    const srvLayers = Array.isArray(data.stock_layers) ? data.stock_layers : [];
                    const srvAllocs = Array.isArray(data.stock_layer_allocations) ? data.stock_layer_allocations : [];
                    const srvPeriods = Array.isArray(data.accounting_periods) ? data.accounting_periods : [];
                    const srvHasData = srvLayers.length > 0 || srvAllocs.length > 0;
                    const mirrorHasData = (fifo.stockLayers && fifo.stockLayers.length > 0) || (fifo.stockLayerAllocations && fifo.stockLayerAllocations.length > 0);
                    if (opts.allowEmpty || srvHasData || !mirrorHasData) {
                        fifo.stockLayers = srvLayers;
                        fifo.stockLayerAllocations = srvAllocs;
                        fifo.accountingPeriods = srvPeriods;
                        fifo.nextLayerId = fifo.stockLayers.reduce((m, x) => Math.max(m, (Number(x?.id) || 0) + 1), 1);
                        fifo.nextAllocId = fifo.stockLayerAllocations.reduce((m, x) => Math.max(m, (Number(x?.id) || 0) + 1), 1);
                        fifo.nextPeriodId = fifo.accountingPeriods.reduce((m, x) => Math.max(m, (Number(x?.id) || 0) + 1), 1);
                    }
                }
            }
            return data;
        } catch (_) {
            return null;
        }
    }

    async function callSupabaseRpc(fnName, rpcParams) {
        if (!global.supabaseClient) throw new Error('Supabase client belum terhubung.');
        const { data, error } = await global.supabaseClient.rpc(fnName, rpcParams);
        if (error) {
            const err = new Error(error.message || `RPC ${fnName} gagal`);
            err.code = error.code || '';
            if (err.code === 'P0001') err.isFifoRuleError = true;
            throw err;
        }
        return data;
    }

    /**
     * Sinkronisasi balik mirror lokal di appState.fifo (offline-first fallback & mirror).
     */
    function applyCreateLayerToMirror(params) {
        const fifo = ensureFifoState();
        if (!fifo) return null;
        const tid = getTenantId();
        const item = normCode(params.item_code);
        const wh = normWh(params.warehouse_code);
        const ts = parseTsIso(params.trx_timestamp);
        const qtyIn = roundQty(params.qty_in);
        const unitCost = roundCost(params.unit_cost);
        assertPeriodOpenMirror(ts);

        const layer = {
            id: fifo.nextLayerId++,
            tenant_id: tid,
            item_code: item,
            warehouse_code: wh,
            source_type: normCode(params.source_type || 'PEMBELIAN'),
            source_doc_no: String(params.source_doc_no || '').trim(),
            source_detail_id: String(params.source_detail_id || `${params.source_doc_no}#${item}`).trim(),
            trx_timestamp: ts,
            qty_in: qtyIn,
            qty_remaining: qtyIn,
            unit_cost: unitCost,
            hpp_method: normHppMethod(params.hpp_method || getItemHppMethod(item)),
            created_at: nowWibIso()
        };
        fifo.stockLayers.push(layer);

        const tsMs = Date.parse(ts) || 0;
        const needRecalc = fifo.stockLayerAllocations.some(a =>
            (!a.tenant_id || a.tenant_id === tid) &&
            normCode(a.item_code) === item &&
            normWh(a.warehouse_code) === wh &&
            (a.is_deficit === true || (Date.parse(a.trx_timestamp) || 0) >= tsMs)
        );
        let recalcRes = null;
        if (needRecalc) {
            const method = normHppMethod(params.hpp_method || getItemHppMethod(item));
            recalcRes = recalculateMirror(item, wh, Boolean(params.allow_negative), unitCost, method);
        }
        return {
            ok: true,
            layer_id: layer.id,
            tenant_id: tid,
            item_code: item,
            warehouse_code: wh,
            qty_in: qtyIn,
            unit_cost: unitCost,
            recalculated: needRecalc,
            recalculate_result: recalcRes
        };
    }

    function applyConsumeToMirror(params) {
        const fifo = ensureFifoState();
        if (!fifo) return null;
        const tid = getTenantId();
        const item = normCode(params.item_code);
        const wh = normWh(params.warehouse_code);
        const master = getMasterItem(item);
        const ts = parseTsIso(params.trx_timestamp);
        const tsMs = getTimestampSecondMs(ts);
        const qtyReq = roundQty(params.qty_out);
        const method = normHppMethod(params.hpp_method || getItemHppMethod(master));
        const fallbackCost = roundCost(params.fallback_unit_cost);
        const outType = normCode(params.out_type || 'PENJUALAN');
        const outDocNo = String(params.out_doc_no || '').trim();
        const outDetailId = String(params.out_detail_id || `${outDocNo}#${item}`).trim();

        assertPeriodOpenMirror(ts);

        const candidates = fifo.stockLayers
            .filter(sl =>
                (!sl.tenant_id || sl.tenant_id === tid) &&
                normCode(sl.item_code) === item &&
                normWh(sl.warehouse_code) === wh &&
                roundQty(sl.qty_remaining) > 0 &&
                getTimestampSecondMs(sl.trx_timestamp) <= tsMs
            );
        if (method === 'LIFO') {
            candidates.sort(sortLayersLifo);
        } else {
            candidates.sort(sortLayersChronologically);
        }

        const totalAvail = roundQty(candidates.reduce((s, l) => s + roundQty(l.qty_remaining), 0));
        if (totalAvail < qtyReq) {
            const err = new Error(formatInsufficientStockMessage(item, params.item_name || master?.name, wh, totalAvail, qtyReq));
            err.code = 'P0001';
            err.isFifoRuleError = true;
            throw err;
        }

        let avgUnitCost = 0;
        if (method === 'AVG' && candidates.length > 0) {
            let sumQ = 0;
            let sumV = 0;
            for (const l of candidates) {
                const rq = roundQty(l.qty_remaining);
                sumQ += rq;
                sumV += rq * roundCost(l.unit_cost);
            }
            avgUnitCost = sumQ > 0 ? roundCost(sumV / sumQ) : 0;
        }

        let need = qtyReq;
        let totalHpp = 0;
        const allocations = [];

        for (const layer of candidates) {
            if (need <= 0) break;
            const take = roundQty(Math.min(need, layer.qty_remaining));
            const appliedCost = method === 'AVG' ? avgUnitCost : roundCost(layer.unit_cost);
            const sub = roundCost(take * appliedCost);
            layer.qty_remaining = roundQty(layer.qty_remaining - take);

            const alloc = {
                id: fifo.nextAllocId++,
                tenant_id: tid,
                layer_id: layer.id,
                item_code: item,
                warehouse_code: wh,
                out_type: outType,
                out_doc_no: outDocNo,
                out_detail_id: outDetailId,
                trx_timestamp: ts,
                qty_taken: take,
                unit_cost: appliedCost,
                subtotal_hpp: sub,
                hpp_method: method,
                is_deficit: false,
                created_at: nowWibIso()
            };
            fifo.stockLayerAllocations.push(alloc);
            allocations.push({
                allocation_id: alloc.id,
                batch_id: layer.id,
                layer_id: layer.id,
                source_doc_no: layer.source_doc_no,
                qty_taken: take,
                unit_cost: appliedCost,
                subtotal_hpp: sub,
                hpp_method: method,
                is_deficit: false
            });
            totalHpp += sub;
            need = roundQty(need - take);
        }

        const hasNewerOut = fifo.stockLayerAllocations.some(a =>
            (!a.tenant_id || a.tenant_id === tid) &&
            normCode(a.item_code) === item &&
            normWh(a.warehouse_code) === wh &&
            getTimestampSecondMs(a.trx_timestamp) > tsMs
        );
        let deficitQty = 0;
        let recalcRes = null;
        if (hasNewerOut) {
            recalcRes = recalculateMirror(item, wh, false, fallbackCost, method);
            // Refresh returned allocations & HPP from recalculated mirror state to prevent stale results
            const layerMap = new Map((fifo.stockLayers || []).filter(sl => !sl.tenant_id || sl.tenant_id === tid).map(sl => [sl.id, sl]));
            const refreshedAllocs = (fifo.stockLayerAllocations || []).filter(a =>
                (!a.tenant_id || a.tenant_id === tid) &&
                normCode(a.item_code) === item &&
                normWh(a.warehouse_code) === wh &&
                a.out_type === outType &&
                a.out_doc_no === outDocNo &&
                a.out_detail_id === outDetailId
            );
            if (refreshedAllocs.length > 0) {
                totalHpp = 0;
                deficitQty = 0;
                allocations.length = 0;
                for (const ra of refreshedAllocs) {
                    const srcLayer = ra.layer_id !== null && ra.layer_id !== undefined ? layerMap.get(ra.layer_id) : null;
                    const sub = roundCost(ra.subtotal_hpp);
                    totalHpp += sub;
                    if (ra.is_deficit) deficitQty = roundQty(deficitQty + roundQty(ra.qty_taken));
                    allocations.push({
                        allocation_id: ra.id,
                        batch_id: ra.layer_id,
                        layer_id: ra.layer_id,
                        source_doc_no: srcLayer?.source_doc_no || null,
                        qty_taken: roundQty(ra.qty_taken),
                        unit_cost: roundCost(ra.unit_cost),
                        subtotal_hpp: sub,
                        hpp_method: normHppMethod(ra.hpp_method || method),
                        is_deficit: Boolean(ra.is_deficit)
                    });
                }
            }
        }

        return {
            ok: true,
            tenant_id: tid,
            item_code: item,
            warehouse_code: wh,
            out_doc_no: outDocNo,
            out_detail_id: outDetailId,
            hpp_method: method,
            total_qty: qtyReq,
            total_hpp: roundCurrency(totalHpp),
            avg_unit_cost: qtyReq > 0 ? roundCost(totalHpp / qtyReq) : 0,
            deficit_qty: deficitQty,
            recalculated: hasNewerOut,
            recalculate_result: recalcRes,
            allocations
        };
    }

    function recalculateMirror(itemCode, warehouseCode, allowNegative = false, fallbackUnitCost = 0, hppMethod = null) {
        const fifo = ensureFifoState();
        if (!fifo) return null;
        const tid = getTenantId();
        const item = normCode(itemCode);
        const wh = normWh(warehouseCode);
        const fallbackCost = roundCost(fallbackUnitCost);
        const method = normHppMethod(hppMethod || getItemHppMethod(item));

        const eventMap = new Map();
        const keptAllocs = [];
        for (const a of fifo.stockLayerAllocations) {
            if ((!a.tenant_id || a.tenant_id === tid) && normCode(a.item_code) === item && normWh(a.warehouse_code) === wh) {
                const key = `${a.out_type}::${a.out_doc_no}::${a.out_detail_id}`;
                const ex = eventMap.get(key);
                if (!ex) {
                    eventMap.set(key, {
                        out_type: a.out_type,
                        out_doc_no: a.out_doc_no,
                        out_detail_id: a.out_detail_id,
                        trx_timestamp: a.trx_timestamp,
                        qty_needed: roundQty(a.qty_taken),
                        fallback_cost: roundCost(a.unit_cost) || fallbackCost
                    });
                } else {
                    ex.qty_needed = roundQty(ex.qty_needed + Number(a.qty_taken));
                    if (getTimestampSecondMs(a.trx_timestamp) < getTimestampSecondMs(ex.trx_timestamp)) ex.trx_timestamp = a.trx_timestamp;
                    if (Number(a.unit_cost) > 0 && !ex.fallback_cost) ex.fallback_cost = roundCost(a.unit_cost);
                }
            } else {
                keptAllocs.push(a);
            }
        }

        const itemLayers = [];
        for (const sl of fifo.stockLayers) {
            if ((!sl.tenant_id || sl.tenant_id === tid) && normCode(sl.item_code) === item && normWh(sl.warehouse_code) === wh) {
                sl.qty_remaining = roundQty(sl.qty_in);
                itemLayers.push(sl);
            }
        }
        itemLayers.sort(sortLayersChronologically);

        const outEvents = Array.from(eventMap.values()).sort((a, b) => {
            const ta = getTimestampSecondMs(a.trx_timestamp);
            const tb = getTimestampSecondMs(b.trx_timestamp);
            if (ta !== tb) return ta - tb;
            const dCmp = String(a.out_doc_no || '').localeCompare(String(b.out_doc_no || ''));
            return dCmp !== 0 ? dCmp : String(a.out_detail_id || '').localeCompare(String(b.out_detail_id || ''));
        });

        const newAllocs = [];
        const docHppMap = {};
        let deficitEvents = 0;
        let totalDeficitQty = 0;

        for (const ev of outEvents) {
            let need = roundQty(ev.qty_needed);
            let evHpp = 0;
            const evTsMs = getTimestampSecondMs(ev.trx_timestamp);

            const eligible = itemLayers.filter(l => roundQty(l.qty_remaining) > 0 && getTimestampSecondMs(l.trx_timestamp) <= evTsMs);
            if (method === 'LIFO') {
                eligible.sort(sortLayersLifo);
            } else {
                eligible.sort(sortLayersChronologically);
            }

            let avgCost = 0;
            if (method === 'AVG' && eligible.length > 0) {
                let sumQ = 0;
                let sumV = 0;
                for (const l of eligible) {
                    const rq = roundQty(l.qty_remaining);
                    sumQ += rq;
                    sumV += rq * roundCost(l.unit_cost);
                }
                avgCost = sumQ > 0 ? roundCost(sumV / sumQ) : 0;
            }

            for (const layer of eligible) {
                if (need <= 0) break;
                const avail = roundQty(layer.qty_remaining);
                if (avail <= 0) continue;

                const take = roundQty(Math.min(need, avail));
                const appliedCost = method === 'AVG' ? avgCost : roundCost(layer.unit_cost);
                const sub = roundCost(take * appliedCost);
                layer.qty_remaining = roundQty(avail - take);

                newAllocs.push({
                    id: fifo.nextAllocId++,
                    tenant_id: tid,
                    layer_id: layer.id,
                    item_code: item,
                    warehouse_code: wh,
                    out_type: ev.out_type,
                    out_doc_no: ev.out_doc_no,
                    out_detail_id: ev.out_detail_id,
                    trx_timestamp: ev.trx_timestamp,
                    qty_taken: take,
                    unit_cost: appliedCost,
                    subtotal_hpp: sub,
                    hpp_method: method,
                    is_deficit: false,
                    created_at: nowWibIso()
                });
                need = roundQty(need - take);
                evHpp += sub;
            }

            if (need > 0) {
                if (!allowNegative) {
                    const err = new Error(formatInsufficientStockMessage(item, getMasterItem(item)?.name, wh, 0, need));
                    err.code = 'P0001';
                    err.isFifoRuleError = true;
                    throw err;
                }
                const effCost = roundCost(fallbackCost || ev.fallback_cost || avgCost || 0);
                const sub = roundCost(need * effCost);
                newAllocs.push({
                    id: fifo.nextAllocId++,
                    tenant_id: tid,
                    layer_id: null,
                    item_code: item,
                    warehouse_code: wh,
                    out_type: ev.out_type,
                    out_doc_no: ev.out_doc_no,
                    out_detail_id: ev.out_detail_id,
                    trx_timestamp: ev.trx_timestamp,
                    qty_taken: need,
                    unit_cost: effCost,
                    subtotal_hpp: sub,
                    hpp_method: method,
                    is_deficit: true,
                    created_at: nowWibIso()
                });
                deficitEvents++;
                totalDeficitQty = roundQty(totalDeficitQty + need);
                evHpp += sub;
            }

            docHppMap[ev.out_doc_no] = roundCurrency((docHppMap[ev.out_doc_no] || 0) + evHpp);
        }

        fifo.stockLayerAllocations = keptAllocs.concat(newAllocs);
        return {
            ok: true,
            tenant_id: tid,
            item_code: item,
            warehouse_code: wh,
            hpp_method: method,
            replayed_events: outEvents.length,
            deficit_events: deficitEvents,
            deficit_qty: totalDeficitQty,
            qty_remaining: roundQty(itemLayers.reduce((s, l) => s + roundQty(l.qty_remaining), 0)),
            doc_hpp_map: docHppMap
        };
    }

    function applyReverseDocToMirror(docNo, direction = 'BOTH') {
        const fifo = ensureFifoState();
        if (!fifo || !docNo) return { ok: true, restored_allocations: 0, deleted_layers: 0 };
        const tid = getTenantId();
        const dir = normCode(direction || 'BOTH');
        let restoredCount = 0;
        let deletedLayers = 0;

        if (dir === 'OUT' || dir === 'BOTH') {
            const kept = [];
            for (const alloc of fifo.stockLayerAllocations) {
                if ((!alloc.tenant_id || alloc.tenant_id === tid) && alloc.out_doc_no === docNo) {
                    assertPeriodOpenMirror(alloc.trx_timestamp);
                    if (alloc.layer_id !== null && alloc.layer_id !== undefined) {
                        const layer = fifo.stockLayers.find(sl => sl.id === alloc.layer_id && (!sl.tenant_id || sl.tenant_id === tid));
                        if (layer) {
                            layer.qty_remaining = roundQty(Math.min(layer.qty_in, roundQty(layer.qty_remaining) + roundQty(alloc.qty_taken)));
                        }
                    }
                    restoredCount++;
                } else {
                    kept.push(alloc);
                }
            }
            fifo.stockLayerAllocations = kept;
        }

        if (dir === 'IN' || dir === 'BOTH') {
            const kept = [];
            for (const layer of fifo.stockLayers) {
                if ((!layer.tenant_id || layer.tenant_id === tid) && layer.source_doc_no === docNo) {
                    assertPeriodOpenMirror(layer.trx_timestamp);
                    const consumed = roundQty(roundQty(layer.qty_in) - roundQty(layer.qty_remaining));
                    if (consumed > 0) {
                        const err = new Error(`Layer dokumen ${docNo} untuk barang ${layer.item_code} sudah terpakai sebanyak ${consumed} unit oleh transaksi keluar.`);
                        err.code = 'P0001';
                        err.isFifoRuleError = true;
                        throw err;
                    }
                    deletedLayers++;
                } else {
                    kept.push(layer);
                }
            }
            fifo.stockLayers = kept;
        }

        return { ok: true, restored_allocations: restoredCount, deleted_layers: deletedLayers };
    }

    /**
     * Sinkronisasi ulang HPP/Modal pada transaksi penjualan di appState ketika rekalkulasi
     * FIFO mengubah alokasi dokumen lama (misalnya pelunasan stok minus).
     */
    function applyRecalcDocHppToTransactions(recalcRes, itemCode = null) {
        if (!recalcRes || !recalcRes.doc_hpp_map || !Array.isArray(global.appState?.transactions)) return;
        const fifo = ensureFifoState();
        const tid = getTenantId();
        const ck = itemCode ? normCode(itemCode) : null;

        for (const [docNo] of Object.entries(recalcRes.doc_hpp_map)) {
            const trx = global.appState.transactions.find(t => t && t.id === docNo && t.module === 'POS');
            if (!trx || !Array.isArray(trx.items)) continue;
            let newModal = 0;
            trx.items.forEach((line, idx) => {
                const lineCode = normCode(line.code);
                const detailId = `${docNo}#${idx + 1}`;
                const lineAllocs = (fifo?.stockLayerAllocations || []).filter(a =>
                    (!a.tenant_id || a.tenant_id === tid) &&
                    a.out_doc_no === docNo &&
                    normCode(a.item_code) === lineCode &&
                    (a.out_detail_id === detailId || trx.items.length === 1)
                );
                if ((!ck || lineCode === ck) && lineAllocs.length > 0) {
                    const sumHpp = lineAllocs.reduce((s, a) => s + (Number(a.subtotal_hpp) || 0), 0);
                    const sumQty = lineAllocs.reduce((s, a) => s + (Number(a.qty_taken) || 0), 0);
                    line.totalHpp = roundCurrency(sumHpp);
                    line.cost = sumQty > 0 ? roundCost(sumHpp / sumQty) : (Number(line.cost) || 0);
                    line.fifoAllocations = lineAllocs.map(a => ({
                        batch_id: a.layer_id,
                        layer_id: a.layer_id,
                        qty_taken: a.qty_taken,
                        unit_cost: a.unit_cost,
                        subtotal_hpp: a.subtotal_hpp,
                        hpp_method: a.hpp_method || getItemHppMethod(lineCode),
                        is_deficit: Boolean(a.is_deficit)
                    }));
                }
                const qty = Math.max(0, Number(line.qty) || 0);
                const lineModal = line.totalHpp !== undefined ? Number(line.totalHpp) : (qty * (Number(line.cost) || 0));
                newModal += lineModal;
            });
            trx.modal = roundCurrency(newModal);
            trx.profit = roundCurrency((Number(trx.total) || 0) - trx.modal);
        }
    }

    /**
     * Cek stok layer tersedia pada gudang aktif untuk validasi cepat sebelum transaksi keluar.
     * Parameter opsional excludeDocNo memperhitungkan kembali alokasi milik dokumen lama (mode Edit).
     */
    function getAvailableLayerStock(itemCode, warehouseCode, upToIso = null, excludeDocNo = null) {
        const fifo = ensureFifoState();
        const ck = normCode(itemCode);
        const wh = normWh(warehouseCode);
        const tid = getTenantId();
        const master = getMasterItem(ck);
        const masterStock = master ? (Number(master.stock) || 0) : 0;
        const cleanExclude = excludeDocNo ? String(excludeDocNo).trim() : '';

        if (!fifo || !ck) return masterStock;

        const allItemLayers = fifo.stockLayers.filter(sl =>
            (!sl.tenant_id || sl.tenant_id === tid) &&
            normCode(sl.item_code) === ck &&
            normWh(sl.warehouse_code) === wh
        );
        if (allItemLayers.length === 0) {
            if (master && master.stockByLoc && typeof master.stockByLoc === 'object') {
                const locKey = Object.keys(master.stockByLoc).find(k => normWh(k) === wh);
                if (locKey !== undefined) return roundQty(Number(master.stockByLoc[locKey]) || 0);
            }
            const hasLayersInOtherWh = fifo.stockLayers.some(sl =>
                (!sl.tenant_id || sl.tenant_id === tid) &&
                normCode(sl.item_code) === ck
            );
            if (hasLayersInOtherWh) return 0;
            return wh === DEFAULT_WH ? masterStock : 0;
        }
        const restoredByLayerId = new Map();
        if (cleanExclude && Array.isArray(fifo.stockLayerAllocations)) {
            for (const alloc of fifo.stockLayerAllocations) {
                if (
                    (!alloc.tenant_id || alloc.tenant_id === tid) &&
                    String(alloc.out_doc_no || '').trim() === cleanExclude &&
                    normCode(alloc.item_code) === ck &&
                    normWh(alloc.warehouse_code) === wh &&
                    alloc.layer_id !== null &&
                    alloc.layer_id !== undefined
                ) {
                    restoredByLayerId.set(
                        alloc.layer_id,
                        roundQty((restoredByLayerId.get(alloc.layer_id) || 0) + roundQty(alloc.qty_taken))
                    );
                }
            }
        }
        const limitMs = upToIso ? getTimestampSecondMs(upToIso) : Infinity;
        return roundQty(allItemLayers.reduce((s, sl) => {
            const slMs = getTimestampSecondMs(sl.trx_timestamp);
            if (Number.isFinite(limitMs) && slMs > limitMs) return s;
            const restored = restoredByLayerId.get(sl.id) || 0;
            const effRem = restored > 0
                ? Math.min(roundQty(sl.qty_in), roundQty(sl.qty_remaining) + restored)
                : Math.max(0, Number(sl.qty_remaining) || 0);
            return s + Math.max(0, effRem);
        }, 0));
    }

    /**
     * Estimasi HPP satuan riil berdasarkan metode item (FIFO/LIFO/AVG) dan batch aktif
     * untuk menampilkan peringatan opsional jika harga jual di bawah HPP.
     * Parameter opsional excludeDocNo memperhitungkan kembali alokasi milik dokumen lama (mode Edit).
     */
    function estimateBatchCostForSale(itemCode, warehouseCode, qtyRequested, unitCode = null, upToIso = null, excludeDocNo = null) {
        const master = getMasterItem(itemCode);
        if (!master || isExemptItem(master)) return { avgUnitCost: 0, totalHpp: 0, method: 'EXEMPT', available: Infinity };
        const fifo = ensureFifoState();
        const tid = getTenantId();
        const ck = normCode(itemCode);
        const wh = normWh(warehouseCode);
        const method = getItemHppMethod(master);
        const baseQty = toBaseQty(qtyRequested, unitCode || master.unit || 'PCS', master);
        const factor = Math.max(1, getUnitConversionFactor(master, unitCode || master.unit || 'PCS'));
        const limitMs = upToIso ? getTimestampSecondMs(upToIso) : Infinity;
        const cleanExclude = excludeDocNo ? String(excludeDocNo).trim() : '';

        if (!fifo) {
            const c = roundCost(master.cost || 0) * factor;
            return { avgUnitCost: c, totalHpp: c * Math.max(0, Number(qtyRequested) || 0), method, available: Number(master.stock) || 0 };
        }

        const restoredByLayerId = new Map();
        if (cleanExclude && Array.isArray(fifo.stockLayerAllocations)) {
            for (const alloc of fifo.stockLayerAllocations) {
                if (
                    (!alloc.tenant_id || alloc.tenant_id === tid) &&
                    String(alloc.out_doc_no || '').trim() === cleanExclude &&
                    normCode(alloc.item_code) === ck &&
                    normWh(alloc.warehouse_code) === wh &&
                    alloc.layer_id !== null &&
                    alloc.layer_id !== undefined
                ) {
                    restoredByLayerId.set(
                        alloc.layer_id,
                        roundQty((restoredByLayerId.get(alloc.layer_id) || 0) + roundQty(alloc.qty_taken))
                    );
                }
            }
        }

        const candidates = fifo.stockLayers
            .filter(sl =>
                (!sl.tenant_id || sl.tenant_id === tid) &&
                normCode(sl.item_code) === ck &&
                normWh(sl.warehouse_code) === wh &&
                (!Number.isFinite(limitMs) || getTimestampSecondMs(sl.trx_timestamp) <= limitMs)
            )
            .map(sl => {
                const restored = restoredByLayerId.get(sl.id) || 0;
                const effRem = restored > 0
                    ? Math.min(roundQty(sl.qty_in), roundQty(sl.qty_remaining) + restored)
                    : roundQty(sl.qty_remaining);
                return restored > 0 ? { ...sl, qty_remaining: effRem } : sl;
            })
            .filter(sl => roundQty(sl.qty_remaining) > 0);
        if (method === 'LIFO') {
            candidates.sort(sortLayersLifo);
        } else {
            candidates.sort(sortLayersChronologically);
        }
        const avail = roundQty(candidates.reduce((s, l) => s + roundQty(l.qty_remaining), 0));
        if (candidates.length === 0 || baseQty <= 0) {
            const c = roundCost(master.cost || 0) * factor;
            return { avgUnitCost: c, totalHpp: 0, method, available: avail };
        }

        if (method === 'AVG') {
            let sumQ = 0;
            let sumV = 0;
            for (const l of candidates) {
                const rq = roundQty(l.qty_remaining);
                sumQ += rq;
                sumV += rq * roundCost(l.unit_cost);
            }
            const avgBase = sumQ > 0 ? roundCost(sumV / sumQ) : roundCost(master.cost || 0);
            return { avgUnitCost: roundCost(avgBase * factor), totalHpp: roundCurrency(avgBase * baseQty), method, available: avail };
        }

        let need = baseQty;
        let tot = 0;
        let taken = 0;
        for (const l of candidates) {
            if (need <= 0) break;
            const take = roundQty(Math.min(need, l.qty_remaining));
            tot += take * roundCost(l.unit_cost);
            taken += take;
            need = roundQty(need - take);
        }
        const avgBase = taken > 0 ? roundCost(tot / taken) : roundCost(master.cost || 0);
        return { avgUnitCost: roundCost(avgBase * factor), totalHpp: roundCurrency(tot), method, available: avail };
    }

    async function assertPeriodOpen(trxTimestamp) {
        assertPeriodOpenMirror(trxTimestamp);
        if (isSupabaseOnlineMode()) {
            try {
                await callSupabaseRpc('rpc_assert_period_open', {
                    p_tenant_id: getTenantId(),
                    p_trx_timestamp: parseTsIso(trxTimestamp)
                });
            } catch (e) {
                const info = classifyError(e);
                if (info.isRule) throw e;
            }
        }
    }

    /**
     * Pembentukan layer baru untuk Pembelian, Saldo Awal, Retur Penjualan, Item Masuk.
     */
    async function createStockLayer(opts = {}) {
        const tid = getTenantId();
        const item = normCode(opts.itemCode || opts.item_code);
        const wh = normWh(opts.warehouseCode || opts.warehouse_code);
        const master = getMasterItem(item);
        const unitCode = opts.unit || master?.unit || 'PCS';
        const qtyIn = opts.isBaseQty
            ? roundQty(opts.qtyIn ?? opts.qty_in)
            : toBaseQty(opts.qty ?? opts.qtyIn ?? opts.qty_in, unitCode, master);
        if (qtyIn <= 0) return { ok: true, skipped: true };

        const unitCost = opts.isBaseUnitCost
            ? roundCost(opts.unitCost ?? opts.unit_cost)
            : (opts.unitCost !== undefined
                ? roundCost(opts.unitCost / Math.max(1, getUnitConversionFactor(master, unitCode)))
                : roundCost(master?.cost || 0));

        if (isExemptItem(master)) {
            return { ok: true, skipped: true, exempt: true };
        }
        const payload = {
            tenant_id: tid,
            item_code: item,
            warehouse_code: wh,
            source_type: normCode(opts.sourceType || opts.source_type || 'PEMBELIAN'),
            source_doc_no: String(opts.sourceDocNo || opts.source_doc_no || '').trim(),
            source_detail_id: String(opts.sourceDetailId || opts.source_detail_id || `${opts.sourceDocNo || ''}#${item}`).trim(),
            trx_timestamp: parseTsIso(opts.trxTimestamp || opts.trx_timestamp),
            qty_in: qtyIn,
            unit_cost: unitCost,
            hpp_method: getItemHppMethod(master),
            allow_negative: false
        };

        assertPeriodOpenMirror(payload.trx_timestamp);

        let remoteRes = null;
        if (isSupabaseOnlineMode()) {
            try {
                remoteRes = await callSupabaseRpc('rpc_create_stock_layer', {
                    p_tenant_id: payload.tenant_id,
                    p_item_code: payload.item_code,
                    p_warehouse_code: payload.warehouse_code,
                    p_source_type: payload.source_type,
                    p_source_doc_no: payload.source_doc_no,
                    p_source_detail_id: payload.source_detail_id,
                    p_trx_timestamp: payload.trx_timestamp,
                    p_qty_in: payload.qty_in,
                    p_unit_cost: payload.unit_cost,
                    p_allow_negative: payload.allow_negative
                });
            } catch (e) {
                const info = classifyError(e);
                if (info.isRule) throw e;
                if (!info.isMissingRpc) {
                    const fifo = ensureFifoState();
                    if (fifo) {
                        fifo.pendingSyncOps.push({
                            idempotency_key: generateIdempotencyKey(tid, 'create_layer', `${payload.source_doc_no}#${payload.source_detail_id}#${payload.trx_timestamp}#${payload.qty_in}`),
                            op: 'create_layer',
                            hpp_method: payload.hpp_method,
                            payload,
                            at: nowWibIso()
                        });
                    }
                }
            }
        }

        let localRes = null;
        try {
            localRes = await callLocalServerFifo('layer', payload);
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;
            localRes = applyCreateLayerToMirror(payload);
        }

        const effective = remoteRes || localRes;
        if (effective?.recalculated && effective?.recalculate_result) {
            applyRecalcDocHppToTransactions(effective.recalculate_result, item);
        }
        return effective;
    }

    /**
     * Pemotongan layer tertua FIFO saat Penjualan, Retur Pembelian, atau Item Keluar.
     * Mengembalikan total_hpp, avg_unit_cost, deficit_qty, serta rincian allocations (split layer).
     */
    async function consumeFifo(opts = {}) {
        const tid = getTenantId();
        const item = normCode(opts.itemCode || opts.item_code);
        const wh = normWh(opts.warehouseCode || opts.warehouse_code);
        const master = getMasterItem(item);
        const unitCode = opts.unit || master?.unit || 'PCS';
        const qtyOut = opts.isBaseQty
            ? roundQty(opts.qtyOut ?? opts.qty_out ?? opts.qty)
            : toBaseQty(opts.qty ?? opts.qtyOut ?? opts.qty_out, unitCode, master);
        if (qtyOut <= 0) {
            return { ok: true, total_qty: 0, total_hpp: 0, avg_unit_cost: 0, deficit_qty: 0, allocations: [] };
        }

        if (isExemptItem(master)) {
            return { ok: true, exempt: true, total_qty: 0, total_hpp: 0, avg_unit_cost: 0, deficit_qty: 0, allocations: [] };
        }
        const hppMethod = getItemHppMethod(master);
        const allowNegative = false;
        const fallbackCost = roundCost(opts.fallbackUnitCost ?? opts.fallback_unit_cost ?? master?.cost ?? 0);

        const payload = {
            tenant_id: tid,
            item_code: item,
            item_name: master?.name || opts.itemName || '',
            warehouse_code: wh,
            out_type: normCode(opts.outType || opts.out_type || 'PENJUALAN'),
            out_doc_no: String(opts.outDocNo || opts.out_doc_no || '').trim(),
            out_detail_id: String(opts.outDetailId || opts.out_detail_id || `${opts.outDocNo || ''}#${item}`).trim(),
            trx_timestamp: parseTsIso(opts.trxTimestamp || opts.trx_timestamp),
            qty_out: qtyOut,
            hpp_method: hppMethod,
            allow_negative: allowNegative,
            fallback_unit_cost: fallbackCost
        };

        assertPeriodOpenMirror(payload.trx_timestamp);

        let remoteRes = null;
        if (isSupabaseOnlineMode()) {
            try {
                remoteRes = await callSupabaseRpc('rpc_consume_fifo', {
                    p_tenant_id: payload.tenant_id,
                    p_item_code: payload.item_code,
                    p_warehouse_code: payload.warehouse_code,
                    p_out_type: payload.out_type,
                    p_out_doc_no: payload.out_doc_no,
                    p_out_detail_id: payload.out_detail_id,
                    p_trx_timestamp: payload.trx_timestamp,
                    p_qty_out: payload.qty_out,
                    p_allow_negative: false,
                    p_fallback_unit_cost: payload.fallback_unit_cost,
                    p_hpp_method: hppMethod
                });
            } catch (e) {
                const info = classifyError(e);
                if (info.isRule) throw e;
                if (!info.isMissingRpc) {
                    const fifo = ensureFifoState();
                    if (fifo) {
                        fifo.pendingSyncOps.push({
                            idempotency_key: generateIdempotencyKey(tid, 'consume', `${payload.out_type}#${payload.out_doc_no}#${payload.out_detail_id}#${payload.trx_timestamp}#${payload.qty_out}`),
                            op: 'consume',
                            hpp_method: hppMethod,
                            payload,
                            at: nowWibIso()
                        });
                    }
                }
            }
        }

        let localRes = null;
        try {
            localRes = await callLocalServerFifo('consume', payload);
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;
            localRes = applyConsumeToMirror(payload);
        }

        return remoteRes || localRes;
    }

    async function reverseFifoDoc(docNo, direction = 'BOTH') {
        const cleanDoc = String(docNo || '').trim();
        if (!cleanDoc) return { ok: true, restored_allocations: 0, deleted_layers: 0 };
        const tid = getTenantId();
        const dir = normCode(direction || 'BOTH');

        let remoteRes = null;
        if (isSupabaseOnlineMode()) {
            try {
                remoteRes = await callSupabaseRpc('rpc_reverse_fifo_doc', {
                    p_tenant_id: tid,
                    p_doc_no: cleanDoc,
                    p_doc_direction: dir
                });
            } catch (e) {
                const info = classifyError(e);
                if (info.isRule) throw e;
                if (!info.isMissingRpc) {
                    const fifo = ensureFifoState();
                    if (fifo) {
                        fifo.pendingSyncOps.push({
                            idempotency_key: generateIdempotencyKey(tid, 'reverse_doc', `${cleanDoc}#${dir}#${Date.now().toString(36)}`),
                            op: 'reverse_doc',
                            payload: { doc_no: cleanDoc, doc_direction: dir },
                            at: nowWibIso()
                        });
                    }
                }
            }
        }

        let localRes = null;
        try {
            localRes = await callLocalServerFifo('reverse-doc', { doc_no: cleanDoc, doc_direction: dir });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;
            localRes = applyReverseDocToMirror(cleanDoc, dir);
        }

        return remoteRes || localRes;
    }

    async function recalculateItemFifo(itemCode, warehouseCode = 'UTM', fallbackUnitCost = null) {
        const tid = getTenantId();
        const item = normCode(itemCode);
        const wh = normWh(warehouseCode);
        const master = getMasterItem(item);
        const hppMethod = getItemHppMethod(master);
        const allowNegative = false;
        const fallbackCost = roundCost(fallbackUnitCost ?? master?.cost ?? 0);

        let remoteRes = null;
        if (isSupabaseOnlineMode()) {
            try {
                remoteRes = await callSupabaseRpc('rpc_recalculate_item_fifo', {
                    p_tenant_id: tid,
                    p_item_code: item,
                    p_warehouse_code: wh,
                    p_allow_negative: allowNegative,
                    p_fallback_unit_cost: fallbackCost,
                    p_hpp_method: hppMethod
                });
            } catch (e) {
                const info = classifyError(e);
                if (info.isRule) throw e;
            }
        }

        let localRes = null;
        try {
            localRes = await callLocalServerFifo('recalculate', {
                item_code: item,
                warehouse_code: wh,
                allow_negative: allowNegative,
                fallback_unit_cost: fallbackCost,
                hpp_method: hppMethod
            });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;
            localRes = recalculateMirror(item, wh, allowNegative, fallbackCost, hppMethod);
        }

        const effective = remoteRes || localRes;
        if (effective) applyRecalcDocHppToTransactions(effective, item);
        return effective;
    }

    function isOpeningDocNo(docNo) {
        const d = String(docNo || '').trim().toUpperCase();
        return d === 'SALDO-AWAL' || d === 'MIGRASI-SALDO-AWAL' || d === 'INITIAL_MASTER' || d === 'INITIAL-MASTER';
    }

    function isInitialMasterLayer(sl) {
        if (!sl) return false;
        const d = String(sl.source_doc_no || '').trim().toUpperCase();
        const t = String(sl.source_type || '').trim().toUpperCase();
        return d === 'INITIAL_MASTER' || d === 'INITIAL-MASTER' || t === 'INITIAL_MASTER';
    }

    function collectItemsWithMutationHistory(app) {
        const docItemSet = new Set();
        const docPairSet = new Set();
        if (!app || typeof app !== 'object') return { docItemSet, docPairSet };

        const mark = (rawCode, rawWh) => {
            const ck = normCode(rawCode);
            if (!ck) return;
            docItemSet.add(ck);
            docPairSet.add(`${ck}::${normWh(rawWh)}`);
        };

        const normItems = (rec) => typeof global.normalizeOrderItems === 'function'
            ? global.normalizeOrderItems(rec)
            : (Array.isArray(rec?.items) ? rec.items : []);
        const normSales = (rec) => typeof global.normalizeSalesItems === 'function'
            ? global.normalizeSalesItems(rec)
            : (Array.isArray(rec?.items) ? rec.items : []);

        (app.saldoAwalItems || []).forEach(r => {
            if (!r || !r.code) return;
            mark(r.code, r.warehouse || DEFAULT_WH);
        });
        (app.stockLedger || []).forEach(l => {
            if (!l || !l.code) return;
            if (l.type === 'STOK AWAL' || l.type === 'KOREKSI STOK') {
                mark(l.code, l.warehouse || l.location || DEFAULT_WH);
            }
        });
        (app.purchaseRecords || []).forEach(p => {
            if (!p) return;
            const wh = p.warehouse || p.location;
            normItems(p).forEach(oi => { if (oi?.code && (Number(oi.qty) || 0) !== 0) mark(oi.code, wh); });
        });
        (app.purchaseReturns || []).forEach(r => {
            if (r?.itemCode && (Number(r.qty) || 0) !== 0) mark(r.itemCode, r.warehouse || r.location);
        });
        (app.transactions || []).forEach(t => {
            if (!t) return;
            const wh = t.warehouse || t.location;
            if (t.module === 'POS') {
                normSales(t).forEach(si => { if (si?.code && (Number(si.qty) || 0) !== 0) mark(si.code, wh); });
            } else if (t.module === 'SERVICE') {
                (t.stockOut || []).forEach(so => { if (so?.code && (Number(so.qty) || 0) !== 0) mark(so.code, wh); });
            }
        });
        (app.serviceTickets || []).forEach(st => {
            if (st && st.status === 'SELESAI' && st.sparepartCode && (Number(st.sparepartQty) || 0) > 0) {
                mark(st.sparepartCode, st.warehouse || st.location);
            }
        });
        (app.salesReturns || []).forEach(r => {
            if (r?.itemCode && (Number(r.qty) || 0) !== 0) mark(r.itemCode, r.warehouse || r.location);
        });
        (app.stockOpnames || []).forEach(o => {
            if (!o) return;
            const wh = o.warehouse || o.location;
            (o.items || []).forEach(oi => {
                if (!oi?.code) return;
                const diff = Number(oi.diff) || ((Number(oi.physical) || 0) - (Number(oi.system) || 0));
                if (diff !== 0) mark(oi.code, wh);
            });
        });
        (app.voucherProductions || []).forEach(v => {
            if (!v) return;
            const wh = v.warehouse || v.location;
            const subItems = Array.isArray(v.items) && v.items.length
                ? v.items
                : [{ zeroCode: v.zeroCode, targetCode: v.targetCode, qty: v.qty }];
            const singleFallbackZero = !String(v.zeroCode || '').includes(',') ? String(v.zeroCode || '').trim() : '';
            subItems.forEach(sub => {
                if (!((Number(sub?.qty) || 0) > 0)) return;
                if (sub.targetCode) mark(sub.targetCode, wh);
                const z = String(sub.zeroCode || singleFallbackZero || '').trim();
                if (z) mark(z, wh);
            });
        });
        (app.stockIns || []).forEach(s => {
            if (!s) return;
            (s.items || []).forEach(it => { if (it?.code && (Number(it.qty) || 0) !== 0) mark(it.code, s.warehouse); });
        });
        (app.stockOuts || []).forEach(s => {
            if (!s) return;
            (s.items || []).forEach(it => { if (it?.code && (Number(it.qty) || 0) !== 0) mark(it.code, s.warehouse); });
        });
        (app.stockTransfers || []).forEach(tr => {
            if (!tr) return;
            (tr.items || []).forEach(it => {
                if (!it?.code || (Number(it.qty) || 0) === 0) return;
                mark(it.code, tr.fromWarehouse);
                mark(it.code, tr.toWarehouse);
            });
        });

        return { docItemSet, docPairSet };
    }

    function buildInitialMasterLayersFromAppState(whFilterRaw = 'ALL') {
        const app = global.appState;
        const fifo = ensureFifoState();
        if (!app || !fifo || !Array.isArray(app.items)) return [];

        const tid = getTenantId();
        const isAll = !whFilterRaw || whFilterRaw === 'ALL' || whFilterRaw === 'SEMUA';
        const filterWh = isAll ? 'ALL' : normWh(whFilterRaw);
        const defaultTs = parseTsIso(app.settings?.tanggal_saldo_awal || '2000-01-01T00:00:00.000Z');
        const { docItemSet } = collectItemsWithMutationHistory(app);

        const validWhSet = new Set(
            (Array.isArray(app.warehouses) ? app.warehouses : [])
                .map(w => normWh(w?.code))
                .filter(Boolean)
        );
        validWhSet.add(DEFAULT_WH);

        const nonInitialFifoItems = new Set();
        (fifo.stockLayers || []).forEach(sl => {
            if (!sl || (sl.tenant_id && sl.tenant_id !== tid)) return;
            if (!isInitialMasterLayer(sl)) nonInitialFifoItems.add(normCode(sl.item_code));
        });
        (fifo.stockLayerAllocations || []).forEach(al => {
            if (!al || (al.tenant_id && al.tenant_id !== tid)) return;
            nonInitialFifoItems.add(normCode(al.item_code));
        });

        const out = [];
        for (const it of app.items) {
            if (!it || !it.code || isExemptItem(it)) continue;
            const code = normCode(it.code);
            // Hanya lindungi item yang BELUM PERNAH memiliki dokumen transaksi mutasi stok sama sekali
            if (docItemSet.has(code) || nonInitialFifoItems.has(code)) continue;

            const unitCost = roundCost(it.cost || 0);
            const locMap = [it.stockByLoc, it.stocks, it.locationStocks, it.stokLokasi]
                .find(m => m && typeof m === 'object' && Object.keys(m).length > 0);
            if (locMap) {
                let anyPositive = false;
                for (const [whRaw, rawQty] of Object.entries(locMap)) {
                    const wh = normWh(whRaw);
                    if (validWhSet.size > 0 && !validWhSet.has(wh)) continue;
                    const qty = roundQty(rawQty);
                    if (qty <= 0) continue;
                    anyPositive = true;
                    if (isAll || wh === filterWh) {
                        out.push({ item_code: code, warehouse_code: wh, qty, unit_cost: unitCost, trx_timestamp: defaultTs });
                    }
                }
                if (!anyPositive) {
                    const fallbackQty = roundQty(it.stock);
                    if (fallbackQty > 0 && (isAll || DEFAULT_WH === filterWh)) {
                        out.push({ item_code: code, warehouse_code: DEFAULT_WH, qty: fallbackQty, unit_cost: unitCost, trx_timestamp: defaultTs });
                    }
                }
            } else {
                const qty = roundQty(it.stock);
                if (qty > 0 && (isAll || DEFAULT_WH === filterWh)) {
                    out.push({ item_code: code, warehouse_code: DEFAULT_WH, qty, unit_cost: unitCost, trx_timestamp: defaultTs });
                }
            }
        }
        return out;
    }

    function applyInitialMasterLayersToMirror(initialMasterLayers, whFilterRaw = 'ALL') {
        const fifo = ensureFifoState();
        if (!fifo || !Array.isArray(initialMasterLayers) || initialMasterLayers.length === 0) return 0;
        const tid = getTenantId();
        const isAll = !whFilterRaw || whFilterRaw === 'ALL' || whFilterRaw === 'SEMUA';
        const filterWh = isAll ? 'ALL' : normWh(whFilterRaw);
        let preserved = 0;

        for (const entry of initialMasterLayers) {
            const item = normCode(entry?.item_code);
            const wh = normWh(entry?.warehouse_code || DEFAULT_WH);
            const qty = roundQty(entry?.qty);
            const unitCost = roundCost(entry?.unit_cost);
            if (!item || qty <= 0 || (!isAll && wh !== filterWh)) continue;

            const existingLayers = (fifo.stockLayers || []).filter(sl =>
                (!sl.tenant_id || sl.tenant_id === tid) &&
                normCode(sl.item_code) === item &&
                normWh(sl.warehouse_code) === wh
            );
            const hasAllocs = (fifo.stockLayerAllocations || []).some(al =>
                (!al.tenant_id || al.tenant_id === tid) &&
                normCode(al.item_code) === item &&
                normWh(al.warehouse_code) === wh
            );
            if (hasAllocs || existingLayers.some(sl => !isInitialMasterLayer(sl))) continue;

            const existingInit = existingLayers.find(sl => isInitialMasterLayer(sl));
            const ts = parseTsIso(entry.trx_timestamp || '2000-01-01T00:00:00.000Z');
            if (existingInit) {
                existingInit.source_type = 'INITIAL_MASTER';
                existingInit.source_doc_no = 'INITIAL_MASTER';
                existingInit.source_detail_id = `INITIAL_MASTER#${wh}#${item}`;
                existingInit.qty_in = qty;
                existingInit.qty_remaining = qty;
                existingInit.unit_cost = unitCost;
            } else {
                fifo.stockLayers.push({
                    id: fifo.nextLayerId++,
                    tenant_id: tid,
                    item_code: item,
                    warehouse_code: wh,
                    source_type: 'INITIAL_MASTER',
                    source_doc_no: 'INITIAL_MASTER',
                    source_detail_id: `INITIAL_MASTER#${wh}#${item}`,
                    trx_timestamp: ts,
                    qty_in: qty,
                    qty_remaining: qty,
                    unit_cost: unitCost,
                    created_at: nowWibIso()
                });
            }
            preserved++;
        }
        return preserved;
    }

    /**
     * Migrasi otomatis sekali jalan (idempotent) untuk mengubah barang existing dengan stock > 0
     * yang belum memiliki stock_layers menjadi layer awal SALDO_AWAL dengan HPP terakhir barang.
     * Jika barang sudah terdaftar pada saldoAwalItems, gunakan data saldoAwalItems agar tidak terjadi duplikasi layer awal.
     */
    async function migrateExistingStockToFifo(opts = {}) {
        if (_migrationInFlight) return await _migrationInFlight;
        _migrationInFlight = (async () => {
            const app = global.appState;
            const fifo = ensureFifoState();
            if (!app || !fifo || !Array.isArray(app.items)) {
                return { ok: false, migrated_count: 0, skipped_count: 0 };
            }

            // Sinkronkan state FIFO dari server lokal dulu bila tersedia (hydrate dulu jika server kosong)
            await hydrateLocalServerIfEmpty();
            if (!opts.skipServerPull) {
                await refreshMirrorFromLocalServer();
            }

            const tid = getTenantId();
            const defaultTs = parseTsIso(opts.defaultTimestamp || app.settings?.tanggal_saldo_awal || nowWibIso());
            const existingSet = new Set(
                (fifo.stockLayers || [])
                    .filter(sl => !sl.tenant_id || sl.tenant_id === tid)
                    .map(sl => `${normCode(sl.item_code)}::${normWh(sl.warehouse_code)}`)
            );
            const openingSet = new Set(
                (fifo.stockLayers || [])
                    .filter(sl => (!sl.tenant_id || sl.tenant_id === tid) && isOpeningDocNo(sl.source_doc_no))
                    .map(sl => `${normCode(sl.item_code)}::${normWh(sl.warehouse_code)}`)
            );

            const validWhSet = new Set(
                (Array.isArray(app.warehouses) ? app.warehouses : [])
                    .map(w => normWh(w?.code))
                    .filter(Boolean)
            );
            validWhSet.add(DEFAULT_WH);

            const saiByPair = new Map();
            for (const r of (app.saldoAwalItems || [])) {
                if (!r || !r.code) continue;
                const code = normCode(r.code);
                const wh = normWh(r.warehouse || DEFAULT_WH);
                const pk = `${code}::${wh}`;
                const master = getMasterItem(code);
                const unitCode = r.unit || master?.unit || 'PCS';
                const qty = toBaseQty(r.qty ?? 0, unitCode, master);
                const cost = roundCost((Number(r.cost ?? r.unit_cost ?? master?.cost) || 0) / Math.max(1, getUnitConversionFactor(master, unitCode)));
                if (!saiByPair.has(pk)) {
                    saiByPair.set(pk, { item_code: code, warehouse_code: wh, qty, unit_cost: cost });
                } else {
                    const ex = saiByPair.get(pk);
                    const sub = ex.qty * ex.unit_cost + qty * cost;
                    ex.qty = roundQty(ex.qty + qty);
                    ex.unit_cost = ex.qty > 0 ? roundCost(sub / ex.qty) : cost;
                }
            }

            const candidates = [];
            for (const it of app.items) {
                if (!it || !it.code) continue;
                const code = normCode(it.code);
                const unitCost = roundCost(it.cost || 0);
                const locMaps = [it.stockByLoc, it.stocks, it.locationStocks, it.stokLokasi].find(m => m && typeof m === 'object');
                if (locMaps && Object.keys(locMaps).length > 0) {
                    for (const [whRaw, rawQty] of Object.entries(locMaps)) {
                        const wh = normWh(whRaw);
                        if (validWhSet.size > 0 && !validWhSet.has(wh)) continue;
                        const pk = `${code}::${wh}`;
                        if (saiByPair.has(pk)) continue;
                        const qty = roundQty(rawQty);
                        if (qty > 0 && !existingSet.has(pk)) {
                            candidates.push({ item_code: code, warehouse_code: wh, qty, unit_cost: unitCost });
                        }
                    }
                } else {
                    const wh = DEFAULT_WH;
                    const pk = `${code}::${wh}`;
                    if (saiByPair.has(pk)) continue;
                    const qty = roundQty(it.stock);
                    if (qty > 0 && !existingSet.has(pk)) {
                        candidates.push({ item_code: code, warehouse_code: wh, qty, unit_cost: unitCost });
                    }
                }
            }

            // Buat layer SALDO-AWAL resmi bagi saldoAwalItems yang belum memiliki layer SALDO-AWAL (meski layer pembelian sudah ada)
            const missingSaiEntries = [];
            for (const [pk, sai] of saiByPair.entries()) {
                if (sai.qty > 0 && !openingSet.has(pk)) {
                    missingSaiEntries.push({
                        item_code: sai.item_code,
                        warehouse_code: sai.warehouse_code,
                        qty: sai.qty,
                        unit_cost: sai.unit_cost,
                        trx_timestamp: defaultTs,
                        isBaseQty: true,
                        isBaseUnitCost: true
                    });
                }
            }

            let createdFromSaiCount = 0;
            if (missingSaiEntries.length > 0) {
                try {
                    await reconcileSaldoAwalLayers({
                        entries: missingSaiEntries,
                        trxTimestamp: defaultTs,
                        allowNegative: getAllowNegativeStock()
                    });
                    createdFromSaiCount = missingSaiEntries.length;
                } catch (err) {
                    console.warn('Sinkronisasi layer Saldo Awal saat migrasi dilewati:', err?.message || err);
                }
            }

            if (candidates.length === 0) {
                if (!fifo.migratedAt) fifo.migratedAt = nowWibIso();
                return {
                    ok: true,
                    migrated_count: createdFromSaiCount,
                    skipped_count: app.items.length,
                    already_migrated: createdFromSaiCount === 0
                };
            }

            let remoteRes = null;
            if (isSupabaseOnlineMode()) {
                try {
                    remoteRes = await callSupabaseRpc('rpc_migrate_existing_stock_to_fifo', {
                        p_tenant_id: tid,
                        p_items_json: candidates,
                        p_default_timestamp: defaultTs
                    });
                } catch (e) {
                    const info = classifyError(e);
                    if (!info.isMissingRpc) {
                        console.warn('Migrasi FIFO ke Supabase tertunda:', info.message);
                    }
                }
            }

            let localRes = null;
            try {
                localRes = await callLocalServerFifo('migrate', {
                    items: candidates,
                    default_timestamp: defaultTs
                });
                await refreshMirrorFromLocalServer();
            } catch (_) {
                // Fallback ke mirror appState jika dijalankan tanpa server Node.js
                let migratedCount = 0;
                for (const c of candidates) {
                    if (existingSet.has(`${c.item_code}::${c.warehouse_code}`)) continue;
                    fifo.stockLayers.push({
                        id: fifo.nextLayerId++,
                        tenant_id: tid,
                        item_code: c.item_code,
                        warehouse_code: c.warehouse_code,
                        source_type: 'SALDO_AWAL',
                        source_doc_no: 'MIGRASI-SALDO-AWAL',
                        source_detail_id: `MIGRASI#${c.warehouse_code}#${c.item_code}`,
                        trx_timestamp: defaultTs,
                        qty_in: c.qty,
                        qty_remaining: c.qty,
                        unit_cost: c.unit_cost,
                        created_at: nowWibIso()
                    });
                    existingSet.add(`${c.item_code}::${c.warehouse_code}`);
                    migratedCount++;
                }
                localRes = { ok: true, migrated_count: migratedCount, skipped_count: app.items.length - migratedCount };
            }

            fifo.migratedAt = nowWibIso();
            const res = remoteRes || localRes || { ok: true, migrated_count: candidates.length };
            if (createdFromSaiCount > 0) {
                res.migrated_count = (Number(res.migrated_count) || 0) + createdFromSaiCount;
            }
            if (!opts.silent && Number(res.migrated_count) > 0 && typeof global.showToast === 'function') {
                global.showToast(`Migrasi FIFO selesai: ${res.migrated_count} batch SALDO_AWAL terbentuk.`, 'success');
            }
            if (!opts.skipSave && Number(res.migrated_count) > 0 && typeof global.saveAppState === 'function') {
                try { await global.saveAppState(); } catch (_) {}
            }
            return res;
        })();

        try {
            return await _migrationInFlight;
        } finally {
            _migrationInFlight = null;
        }
    }

    async function setAccountingPeriodStatus(year, month, isClosed, closedBy = 'ADMIN') {
        const tid = getTenantId();
        const fifo = ensureFifoState();
        const y = Number(year);
        const m = Number(month);
        const closed = Boolean(isClosed);

        if (fifo) {
            let rec = fifo.accountingPeriods.find(p =>
                (!p.tenant_id || p.tenant_id === tid) && Number(p.period_year) === y && Number(p.period_month) === m
            );
            if (!rec) {
                rec = {
                    id: fifo.nextPeriodId++,
                    tenant_id: tid,
                    period_month: m,
                    period_year: y,
                    is_closed: closed,
                    closed_at: closed ? nowWibIso() : null,
                    closed_by: closed ? closedBy : null
                };
                fifo.accountingPeriods.push(rec);
            } else {
                rec.is_closed = closed;
                rec.closed_at = closed ? nowWibIso() : null;
                rec.closed_by = closed ? closedBy : null;
            }
        }

        if (isSupabaseOnlineMode()) {
            try {
                await global.supabaseClient.from('accounting_periods').upsert({
                    tenant_id: tid,
                    period_year: y,
                    period_month: m,
                    is_closed: closed,
                    closed_at: closed ? nowWibIso() : null,
                    closed_by: closed ? closedBy : null
                }, { onConflict: 'tenant_id,period_year,period_month' });
            } catch (_) {}
        }

        try {
            await callLocalServerFifo('period', {
                period_year: y,
                period_month: m,
                is_closed: closed,
                closed_by: closedBy
            });
            await refreshMirrorFromLocalServer();
        } catch (_) {}

        return { ok: true };
    }

    function getLayerUsageForDoc(docNo, itemCode = null, warehouseCode = null) {
        const fifo = ensureFifoState();
        const cleanDoc = String(docNo || '').trim();
        if (!fifo || !cleanDoc) {
            return { totalQtyIn: 0, totalRemaining: 0, consumed: 0, isLockedByUsage: false, layers: [] };
        }
        const tid = getTenantId();
        const ck = itemCode ? normCode(itemCode) : null;
        const wh = warehouseCode ? normWh(warehouseCode) : null;
        const matched = fifo.stockLayers.filter(sl =>
            (!sl.tenant_id || sl.tenant_id === tid) &&
            String(sl.source_doc_no || '').trim() === cleanDoc &&
            (!ck || normCode(sl.item_code) === ck) &&
            (!wh || normWh(sl.warehouse_code) === wh)
        );
        const totalQtyIn = roundQty(matched.reduce((s, l) => s + roundQty(l.qty_in), 0));
        const totalRemaining = roundQty(matched.reduce((s, l) => s + roundQty(l.qty_remaining), 0));
        const consumed = roundQty(Math.max(0, totalQtyIn - totalRemaining));
        return {
            totalQtyIn,
            totalRemaining,
            consumed,
            isLockedByUsage: consumed > 0,
            layers: matched
        };
    }

    function hasItemHistoryInFifo(itemCode) {
        const fifo = ensureFifoState();
        const ck = normCode(itemCode);
        if (!fifo || !ck) return false;
        const tid = getTenantId();
        const inLayers = fifo.stockLayers.some(sl => (!sl.tenant_id || sl.tenant_id === tid) && normCode(sl.item_code) === ck);
        if (inLayers) return true;
        return fifo.stockLayerAllocations.some(a => (!a.tenant_id || a.tenant_id === tid) && normCode(a.item_code) === ck);
    }

    function getLastPurchaseUnitCost(itemCode, warehouseCode = null) {
        const fifo = ensureFifoState();
        const ck = normCode(itemCode);
        const master = getMasterItem(ck);
        const wh = warehouseCode ? normWh(warehouseCode) : null;
        if (fifo && ck) {
            const tid = getTenantId();
            const sortDesc = (a, b) => ((Date.parse(b.trx_timestamp) || 0) - (Date.parse(a.trx_timestamp) || 0)) || ((Number(b.id) || 0) - (Number(a.id) || 0));
            const allLayers = fifo.stockLayers
                .filter(sl => (!sl.tenant_id || sl.tenant_id === tid) && normCode(sl.item_code) === ck && Number(sl.unit_cost) > 0)
                .sort(sortDesc);
            const preferTypes = new Set(['PEMBELIAN', 'PEMBELIAN_PO', 'SALDO_AWAL', 'TRANSFER_MASUK', 'PERAKITAN_MASUK', 'STOK_MASUK']);
            const whPurchase = wh ? allLayers.find(l => normWh(l.warehouse_code) === wh && l.source_type === 'PEMBELIAN') : null;
            if (whPurchase) return roundCost(whPurchase.unit_cost);
            const anyPurchase = allLayers.find(l => l.source_type === 'PEMBELIAN');
            if (anyPurchase) return roundCost(anyPurchase.unit_cost);
            const whAny = wh ? allLayers.find(l => normWh(l.warehouse_code) === wh && preferTypes.has(l.source_type)) : null;
            if (whAny) return roundCost(whAny.unit_cost);
            if (allLayers[0]) return roundCost(allLayers[0].unit_cost);
        }
        return roundCost(master?.cost || 0);
    }

    async function flushPendingSyncOps() {
        const fifo = ensureFifoState();
        if (!fifo) return { ok: true, flushed: 0, recalculated: 0 };

        let flushed = 0;
        let skippedDuplicates = 0;
        const recalcPairs = new Set();
        const pairHppMap = new Map();
        const hppMethodsMap = buildHppMethodsMap();

        if (!Array.isArray(fifo.syncedIdempotencyKeys)) fifo.syncedIdempotencyKeys = [];
        const syncedKeysSet = new Set(fifo.syncedIdempotencyKeys);

        if (isSupabaseOnlineMode() && Array.isArray(fifo.pendingSyncOps) && fifo.pendingSyncOps.length > 0) {
            const tid = getTenantId();
            const remaining = [];
            for (let i = 0; i < fifo.pendingSyncOps.length; i++) {
                const entry = fifo.pendingSyncOps[i];
                if (!entry || !entry.op) continue;
                const p = entry.payload || {};
                const idemKey = String(
                    entry.idempotency_key ||
                    `${tid}:${entry.op}:${p.item_code || ''}:${p.warehouse_code || ''}:${p.source_doc_no || p.out_doc_no || p.doc_no || ''}:${p.source_detail_id || p.out_detail_id || p.doc_direction || ''}:${p.trx_timestamp || ''}:${p.qty_in ?? p.qty_out ?? ''}:${entry.at || ''}`
                ).trim();
                entry.idempotency_key = idemKey;
                if (syncedKeysSet.has(idemKey)) {
                    skippedDuplicates++;
                    continue;
                }

                const entryMethod = normHppMethod(entry.hpp_method || p.hpp_method || hppMethodsMap[normCode(p.item_code)] || getItemHppMethod(p.item_code));
                const pairKey = `${normCode(p.item_code)}::${normWh(p.warehouse_code)}`;
                if (p.item_code) pairHppMap.set(pairKey, entryMethod);

                try {
                    if (entry.op === 'create_layer') {
                        await callSupabaseRpc('rpc_create_stock_layer', {
                            p_tenant_id: p.tenant_id || tid,
                            p_item_code: p.item_code,
                            p_warehouse_code: p.warehouse_code,
                            p_source_type: p.source_type,
                            p_source_doc_no: p.source_doc_no,
                            p_source_detail_id: p.source_detail_id,
                            p_trx_timestamp: parseTsIso(p.trx_timestamp),
                            p_qty_in: p.qty_in,
                            p_unit_cost: p.unit_cost,
                            p_allow_negative: p.allow_negative
                        });
                        recalcPairs.add(pairKey);
                    } else if (entry.op === 'consume') {
                        await callSupabaseRpc('rpc_consume_fifo', {
                            p_tenant_id: p.tenant_id || tid,
                            p_item_code: p.item_code,
                            p_warehouse_code: p.warehouse_code,
                            p_out_type: p.out_type,
                            p_out_doc_no: p.out_doc_no,
                            p_out_detail_id: p.out_detail_id,
                            p_trx_timestamp: parseTsIso(p.trx_timestamp),
                            p_qty_out: p.qty_out,
                            p_allow_negative: p.allow_negative,
                            p_fallback_unit_cost: p.fallback_unit_cost,
                            p_hpp_method: entryMethod
                        });
                        recalcPairs.add(pairKey);
                    } else if (entry.op === 'reverse_doc') {
                        await callSupabaseRpc('rpc_reverse_fifo_doc', {
                            p_tenant_id: tid,
                            p_doc_no: p.doc_no,
                            p_doc_direction: p.doc_direction || 'BOTH'
                        });
                    }
                    syncedKeysSet.add(idemKey);
                    fifo.syncedIdempotencyKeys.push(idemKey);
                    flushed++;
                } catch (e) {
                    const info = classifyError(e);
                    if (!info.isRule && !info.isMissingRpc) {
                        remaining.push(...fifo.pendingSyncOps.slice(i));
                        break;
                    }
                }
            }
            fifo.pendingSyncOps = remaining;
            if (fifo.syncedIdempotencyKeys.length > 5000) {
                fifo.syncedIdempotencyKeys = fifo.syncedIdempotencyKeys.slice(-5000);
            }
        }

        try {
            const url = (global.appState?.settings?.supabaseUrl || '').trim();
            const key = (global.appState?.settings?.supabaseKey || '').trim();
            const serverRes = await callLocalServerFifo('sync-supabase', {
                supabaseUrl: url || undefined,
                supabaseKey: key || undefined,
                allowNegative: getAllowNegativeStock(),
                hppMethods: hppMethodsMap
            });
            if (serverRes && serverRes.flushed_count) {
                flushed += Number(serverRes.flushed_count) || 0;
            }
            if (serverRes && serverRes.skipped_duplicates) {
                skippedDuplicates += Number(serverRes.skipped_duplicates) || 0;
            }
        } catch (_) {}

        let recalculated = 0;
        for (const pair of recalcPairs) {
            const [item, wh] = pair.split('::');
            if (!item) continue;
            try {
                const method = pairHppMap.get(pair) || hppMethodsMap[item] || getItemHppMethod(item);
                await recalculateItemFifo(item, wh, { hppMethod: method });
                recalculated++;
            } catch (_) {}
        }

        return { ok: true, flushed, skipped_duplicates: skippedDuplicates, recalculated };
    }

    function buildDocTimestampMapFromAppState() {
        const map = {};
        const app = global.appState;
        if (!app) return map;
        const combineRec = (rawDate, rawTime) => {
            if (!rawDate) return null;
            const s = String(rawDate).trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(s) && rawTime) {
                const t = String(rawTime).trim().replace(/\./g, ':');
                const m = t.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
                if (m) {
                    const pad = n => String(n).padStart(2, '0');
                    const ts = `${s}T${pad(Math.min(23, Number(m[1]) || 0))}:${pad(Math.min(59, Number(m[2]) || 0))}:${pad(Math.min(59, Number(m[3]) || 0))}+07:00`;
                    const d = new Date(ts);
                    if (!Number.isNaN(d.getTime())) return formatWibIso(d);
                }
            }
            if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
                const d = new Date(`${s}T00:00:00.000+07:00`);
                return Number.isNaN(d.getTime()) ? null : formatWibIso(d);
            }
            const d = new Date(s);
            return Number.isNaN(d.getTime()) ? null : formatWibIso(d);
        };
        (app.purchaseRecords || []).forEach(p => {
            if (!p || !p.id) return;
            const iso = combineRec(p.date, p.time);
            if (iso) map[String(p.id).trim()] = iso;
        });
        (app.purchaseReturns || []).forEach(r => {
            if (!r || !r.id) return;
            const iso = combineRec(r.date, r.time);
            if (iso) map[String(r.id).trim()] = iso;
        });
        (app.transactions || []).forEach(t => {
            if (!t || !t.id) return;
            if (t.module !== 'POS' && t.module !== 'SERVICE') return;
            const iso = combineRec(t.date, t.time);
            if (iso) map[String(t.id).trim()] = iso;
        });
        (app.serviceTickets || []).forEach(st => {
            if (!st || !st.id) return;
            const iso = combineRec(st.date, st.time);
            if (iso) map[String(st.id).trim()] = iso;
        });
        (app.salesReturns || []).forEach(r => {
            if (!r || !r.id) return;
            const iso = combineRec(r.date, r.time);
            if (iso) map[String(r.id).trim()] = iso;
        });
        (app.stockOpnames || []).forEach(o => {
            if (!o || !o.id) return;
            const iso = combineRec(o.date, o.time);
            if (iso) map[String(o.id).trim()] = iso;
        });
        (app.voucherProductions || []).forEach(v => {
            if (!v || !v.id) return;
            const iso = combineRec(v.date, v.time);
            if (iso) map[String(v.id).trim()] = iso;
        });
        (app.stockIns || []).forEach(s => {
            if (!s || !s.id) return;
            const iso = combineRec(s.date, s.time);
            if (iso) map[String(s.id).trim()] = iso;
        });
        (app.stockOuts || []).forEach(s => {
            if (!s || !s.id) return;
            const iso = combineRec(s.date, s.time);
            if (iso) map[String(s.id).trim()] = iso;
        });
        (app.stockTransfers || []).forEach(tr => {
            if (!tr || !tr.id) return;
            const iso = combineRec(tr.date, tr.time);
            if (iso) map[String(tr.id).trim()] = iso;
        });
        return map;
    }

    async function recalculateAllItemsFifo(warehouseCode = 'ALL', opts = {}) {
        const fifo = ensureFifoState();
        if (!fifo) return { ok: false, error: 'State FIFO tidak tersedia.' };
        const tid = getTenantId();
        const whFilterRaw = String(warehouseCode || 'ALL').trim().toUpperCase();
        const isAll = !whFilterRaw || whFilterRaw === 'ALL' || whFilterRaw === 'SEMUA';
        const effectiveWh = isAll ? 'ALL' : normWh(whFilterRaw);
        // Untuk AKS & Proses Perbaikan Saldo (scan defisit menyeluruh), allowDeficitScan boleh true agar seluruh item selesai diproses & dilaporkan.
        const allowNegative = Boolean(opts && opts.allowDeficitScan);
        const skipCloudSync = Boolean(opts && opts.skipCloudSync);
        const shouldReconcileDocs = opts && opts.reconcileDocs !== undefined ? Boolean(opts.reconcileDocs) : true;
        const onProgress = typeof opts?.onProgress === 'function' ? opts.onProgress : null;

        if (!skipCloudSync) {
            try { await flushPendingSyncOps(); } catch (_) {}
        }

        if (onProgress) onProgress(20, 'Membaca seluruh dokumen mutasi stok...');
        let docReconcileRes = null;
        if (shouldReconcileDocs && global.appState && typeof global.appState === 'object') {
            try {
                docReconcileRes = await reconcileFifoAgainstDocuments({
                    allowNegative,
                    warehouseCode: effectiveWh,
                    skipCloudSync
                });
            } catch (_) {
                docReconcileRes = null;
            }
        }

        if (onProgress) onProgress(50, 'Melindungi saldo awal Master Data & menyusun batch...');
        const defaultOpeningTs = parseTsIso(global.appState?.settings?.tanggal_saldo_awal || '2000-01-01T00:00:00.000Z');
        const initialMasterLayers = buildInitialMasterLayersFromAppState(effectiveWh);
        applyInitialMasterLayersToMirror(initialMasterLayers, effectiveWh);

        const docTimestamps = buildDocTimestampMapFromAppState();
        const pairSet = new Set();
        const fallbackCosts = {};
        const hppMethods = {};
        (fifo.stockLayers || []).forEach(sl => {
            if (sl.tenant_id && sl.tenant_id !== tid) return;
            const dk = String(sl.source_doc_no || '').trim();
            if (dk && docTimestamps[dk]) sl.trx_timestamp = parseTsIso(docTimestamps[dk]);
            const item = normCode(sl.item_code);
            const wh = normWh(sl.warehouse_code);
            if (!item || (!isAll && wh !== effectiveWh)) return;
            const m = getMasterItem(item);
            if (isExemptItem(m)) return;
            pairSet.add(`${item}::${wh}`);
            if (fallbackCosts[item] === undefined) fallbackCosts[item] = roundCost(m?.cost || 0);
            if (!hppMethods[item]) hppMethods[item] = getItemHppMethod(m);
        });
        (fifo.stockLayerAllocations || []).forEach(al => {
            if (al.tenant_id && al.tenant_id !== tid) return;
            const dk = String(al.out_doc_no || '').trim();
            if (dk && docTimestamps[dk]) al.trx_timestamp = parseTsIso(docTimestamps[dk]);
            const item = normCode(al.item_code);
            const wh = normWh(al.warehouse_code);
            if (!item || (!isAll && wh !== effectiveWh)) return;
            const m = getMasterItem(item);
            if (isExemptItem(m)) return;
            pairSet.add(`${item}::${wh}`);
            if (fallbackCosts[item] === undefined) fallbackCosts[item] = roundCost(m?.cost || 0);
            if (!hppMethods[item]) hppMethods[item] = getItemHppMethod(m);
        });
        initialMasterLayers.forEach(entry => {
            const item = normCode(entry.item_code);
            const wh = normWh(entry.warehouse_code);
            if (!item || (!isAll && wh !== effectiveWh)) return;
            const m = getMasterItem(item);
            if (isExemptItem(m)) return;
            pairSet.add(`${item}::${wh}`);
            if (fallbackCosts[item] === undefined) fallbackCosts[item] = roundCost(m?.cost || entry.unit_cost || 0);
            if (!hppMethods[item]) hppMethods[item] = getItemHppMethod(m);
        });

        if (onProgress) onProgress(68, 'Menghitung ulang rantai batch FIFO / LIFO / AVG...');
        let localRes = null;
        try {
            localRes = await callLocalServerFifo('recalculate-all', {
                warehouse_code: effectiveWh,
                allow_negative: allowNegative,
                fallback_costs: fallbackCosts,
                hpp_methods: hppMethods,
                doc_timestamps: docTimestamps,
                initial_master_layers: initialMasterLayers,
                default_opening_timestamp: defaultOpeningTs
            });
            await refreshMirrorFromLocalServer();
        } catch (_) {
            const combinedHpp = {};
            const deficitItems = [];
            let deficitEvents = 0;
            let recalculatedPairs = 0;
            const preservedMirror = applyInitialMasterLayersToMirror(initialMasterLayers, effectiveWh);
            for (const pair of pairSet) {
                const [item, wh] = pair.split('::');
                try {
                    const r = recalculateMirror(item, wh, allowNegative, fallbackCosts[item] || 0, hppMethods[item] || 'FIFO');
                    if (r) {
                        recalculatedPairs++;
                        deficitEvents += Number(r.deficit_events) || 0;
                        if (r.deficit_events > 0 || r.deficit_qty > 0) {
                            deficitItems.push({
                                item_code: item,
                                warehouse_code: wh,
                                hpp_method: r.hpp_method || hppMethods[item] || 'FIFO',
                                deficit_events: r.deficit_events,
                                deficit_qty: r.deficit_qty || 0,
                                qty_remaining: r.qty_remaining
                            });
                        }
                        for (const [docNo, v] of Object.entries(r.doc_hpp_map || {})) {
                            combinedHpp[docNo] = roundCurrency((combinedHpp[docNo] || 0) + (Number(v) || 0));
                        }
                    }
                } catch (_) {}
            }
            localRes = {
                ok: true,
                recalculated_pairs: recalculatedPairs,
                preserved_initial_master_count: preservedMirror,
                deficit_events: deficitEvents,
                deficit_items: deficitItems,
                doc_hpp_map: combinedHpp
            };
        }

        if (!skipCloudSync && isSupabaseOnlineMode()) {
            for (const pair of pairSet) {
                const [item, wh] = pair.split('::');
                try {
                    await callSupabaseRpc('rpc_recalculate_item_fifo', {
                        p_tenant_id: tid,
                        p_item_code: item,
                        p_warehouse_code: wh,
                        p_allow_negative: allowNegative,
                        p_fallback_unit_cost: fallbackCosts[item] || 0,
                        p_hpp_method: hppMethods[item] || 'FIFO'
                    });
                } catch (_) {}
            }
        }

        const mergedHppMap = { ...(docReconcileRes?.doc_hpp_map || {}), ...(localRes?.doc_hpp_map || {}) };
        if (Object.keys(mergedHppMap).length > 0) {
            applyRecalcDocHppToTransactions({ doc_hpp_map: mergedHppMap }, null);
        }

        const allItemCodes = Array.from(new Set(Array.from(pairSet).map(p => p.split('::')[0])));
        const preservedCount = Math.max(
            Number(localRes?.preserved_initial_master_count) || 0,
            initialMasterLayers.length
        );

        return {
            ok: true,
            warehouse: effectiveWh,
            recalculatedPairs: Number(localRes?.recalculated_pairs) || pairSet.size,
            rebuiltPairs: Number(docReconcileRes?.rebuilt_pairs) || 0,
            preservedInitialMasterCount: preservedCount,
            itemCount: allItemCodes.length,
            itemCodes: allItemCodes,
            deficitEvents: Number(localRes?.deficit_events) || 0,
            deficitItems: Array.isArray(localRes?.deficit_items) ? localRes.deficit_items : [],
            docHppMap: mergedHppMap
        };
    }

    async function reconcileInDocLayers(opts = {}) {
        const tid = getTenantId();
        const docNo = String(opts.docNo || opts.doc_no || '').trim();
        if (!docNo) return { ok: false, error: 'Nomor dokumen wajib diisi.' };
        const wh = normWh(opts.warehouseCode || opts.warehouse_code);
        const trxTs = parseTsIso(opts.trxTimestamp || opts.trx_timestamp);
        const sourceType = normCode(opts.sourceType || opts.source_type || 'PEMBELIAN');
        const allowNegative = opts.allowNegative !== undefined ? Boolean(opts.allowNegative) : getAllowNegativeStock();
        const items = (Array.isArray(opts.items) ? opts.items : []).map((it, idx) => {
            const master = getMasterItem(it.code || it.item_code);
            const unitCode = it.unit || master?.unit || 'PCS';
            const qtyBase = toBaseQty(it.qty ?? it.qty_in, unitCode, master);
            const unitCost = roundCost((Number(it.unitCost ?? it.cost) || 0) / Math.max(1, getUnitConversionFactor(master, unitCode)));
            return {
                item_code: normCode(it.code || it.item_code),
                qty_in: qtyBase,
                unit_cost: unitCost,
                detail_id: `${docNo}#${idx + 1}`
            };
        }).filter(x => x.item_code && x.qty_in > 0);

        assertPeriodOpenMirror(trxTs);

        const fifo = ensureFifoState();
        const existingLayers = (fifo?.stockLayers || []).filter(sl =>
            (!sl.tenant_id || sl.tenant_id === tid) && sl.source_doc_no === docNo
        );
        const anyConsumed = existingLayers.some(sl => roundQty(sl.qty_in) - roundQty(sl.qty_remaining) > 0);

        if (!anyConsumed) {
            await reverseFifoDoc(docNo, 'IN');
            for (let i = 0; i < items.length; i++) {
                await createStockLayer({
                    itemCode: items[i].item_code,
                    warehouseCode: wh,
                    sourceType,
                    sourceDocNo: docNo,
                    sourceDetailId: items[i].detail_id,
                    trxTimestamp: trxTs,
                    qty: items[i].qty_in,
                    isBaseQty: true,
                    unitCost: items[i].unit_cost,
                    isBaseUnitCost: true,
                    allowNegative
                });
            }
            return { ok: true, doc_no: docNo };
        }

        // Some lines have consumed units: update via local server endpoint or mirror cleanly
        const desiredMap = new Map();
        items.forEach(x => {
            if (!desiredMap.has(x.item_code)) desiredMap.set(x.item_code, { ...x });
            else {
                const cur = desiredMap.get(x.item_code);
                const sub = cur.qty_in * cur.unit_cost + x.qty_in * x.unit_cost;
                cur.qty_in = roundQty(cur.qty_in + x.qty_in);
                cur.unit_cost = cur.qty_in > 0 ? roundCost(sub / cur.qty_in) : x.unit_cost;
            }
        });

        const consumedMap = new Map();
        existingLayers.forEach(sl => {
            const ck = normCode(sl.item_code);
            const cons = roundQty(Math.max(0, roundQty(sl.qty_in) - roundQty(sl.qty_remaining)));
            consumedMap.set(ck, roundQty((consumedMap.get(ck) || 0) + cons));
        });
        for (const [ck, cons] of consumedMap.entries()) {
            if (cons <= 0) continue;
            const d = desiredMap.get(ck);
            if (!d) {
                const err = new Error(`Barang ${ck} pada ${docNo} tidak bisa dihapus karena ${cons} unit sudah terpakai transaksi keluar.`);
                err.code = 'P0001';
                err.isFifoRuleError = true;
                throw err;
            }
            if (d.qty_in < cons) {
                const err = new Error(`Jumlah barang ${ck} pada ${docNo} (${d.qty_in}) tidak boleh kurang dari jumlah terpakai (${cons} unit).`);
                err.code = 'P0001';
                err.isFifoRuleError = true;
                throw err;
            }
        }

        let localRes = null;
        const hppMethodsMap = buildHppMethodsMap();
        try {
            localRes = await callLocalServerFifo('reconcile-in', {
                doc_no: docNo,
                warehouse_code: wh,
                source_type: sourceType,
                trx_timestamp: trxTs,
                allow_negative: allowNegative,
                hpp_methods: hppMethodsMap,
                items
            });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;
            // Fallback mirror update (prevent qty duplication across multiple consumed layers)
            const recalcPairs = new Set();
            const kept = [];
            const consumedCountByCode = new Map();
            const processedConsByCode = new Map();
            const remainingQtyByCode = new Map();
            for (const sl of (fifo.stockLayers || [])) {
                if ((sl.tenant_id && sl.tenant_id !== tid) || sl.source_doc_no !== docNo) continue;
                const ck = normCode(sl.item_code);
                const cons = roundQty(Math.max(0, roundQty(sl.qty_in) - roundQty(sl.qty_remaining)));
                if (cons > 0) consumedCountByCode.set(ck, (consumedCountByCode.get(ck) || 0) + 1);
            }
            for (const [ck, d] of desiredMap.entries()) {
                remainingQtyByCode.set(ck, roundQty(d.qty_in));
                processedConsByCode.set(ck, 0);
            }
            for (const sl of (fifo.stockLayers || [])) {
                if ((sl.tenant_id && sl.tenant_id !== tid) || sl.source_doc_no !== docNo) {
                    kept.push(sl);
                    continue;
                }
                const ck = normCode(sl.item_code);
                const cons = roundQty(Math.max(0, roundQty(sl.qty_in) - roundQty(sl.qty_remaining)));
                if (cons > 0) {
                    const d = desiredMap.get(ck);
                    const totalConsLayers = consumedCountByCode.get(ck) || 1;
                    const idx = processedConsByCode.get(ck) || 0;
                    processedConsByCode.set(ck, idx + 1);
                    const isLastConsLayer = (idx + 1) >= totalConsLayers;
                    if (d) {
                        const prevTsMs = Date.parse(sl.trx_timestamp) || 0;
                        const nextTsMs = Date.parse(trxTs) || 0;
                        const prevCost = roundCost(sl.unit_cost);
                        const nextCost = roundCost(d.unit_cost);
                        const remQty = remainingQtyByCode.get(ck) ?? cons;
                        const nextLayerQty = isLastConsLayer ? roundQty(Math.max(cons, remQty)) : cons;
                        remainingQtyByCode.set(ck, roundQty(Math.max(0, remQty - nextLayerQty)));
                        if (nextLayerQty !== roundQty(sl.qty_in) || prevTsMs !== nextTsMs || prevCost !== nextCost) {
                            sl.qty_in = nextLayerQty;
                            sl.qty_remaining = roundQty(Math.max(0, nextLayerQty - cons));
                            sl.trx_timestamp = trxTs;
                            sl.unit_cost = nextCost;
                            recalcPairs.add(`${ck}::${normWh(sl.warehouse_code)}`);
                        }
                        if (isLastConsLayer) desiredMap.delete(ck);
                    }
                    kept.push(sl);
                } else {
                    recalcPairs.add(`${ck}::${normWh(sl.warehouse_code)}`);
                }
            }
            fifo.stockLayers = kept;
            for (const [ck, d] of desiredMap.entries()) {
                fifo.stockLayers.push({
                    id: fifo.nextLayerId++,
                    tenant_id: tid,
                    item_code: ck,
                    warehouse_code: wh,
                    source_type: sourceType,
                    source_doc_no: docNo,
                    source_detail_id: d.detail_id,
                    trx_timestamp: trxTs,
                    qty_in: d.qty_in,
                    qty_remaining: d.qty_in,
                    unit_cost: d.unit_cost,
                    hpp_method: hppMethodsMap[ck] || getItemHppMethod(ck),
                    created_at: nowWibIso()
                });
                recalcPairs.add(`${ck}::${wh}`);
            }
            const docHppMap = {};
            for (const pair of recalcPairs) {
                const [item, w] = pair.split('::');
                const r = recalculateMirror(item, w, allowNegative, 0, hppMethodsMap[item] || getItemHppMethod(item));
                if (r && r.doc_hpp_map) {
                    for (const [dNo, v] of Object.entries(r.doc_hpp_map)) {
                        docHppMap[dNo] = roundCurrency((docHppMap[dNo] || 0) + (Number(v) || 0));
                    }
                }
            }
            localRes = recalcPairs.size > 0 ? { recalculate_result: { doc_hpp_map: docHppMap } } : null;
        }
        if (localRes?.recalculate_result?.doc_hpp_map) {
            applyRecalcDocHppToTransactions(localRes.recalculate_result, null);
        }

        if (isSupabaseOnlineMode()) {
            // Queue or create additional delta layers if Supabase is active
            for (const [ck, d] of desiredMap.entries()) {
                const prevCons = consumedMap.get(ck) || 0;
                const oldTotal = existingLayers.filter(l => normCode(l.item_code) === ck).reduce((s, l) => s + roundQty(l.qty_in), 0);
                if (prevCons === 0 && oldTotal === 0) {
                    try {
                        await callSupabaseRpc('rpc_create_stock_layer', {
                            p_tenant_id: tid,
                            p_item_code: ck,
                            p_warehouse_code: wh,
                            p_source_type: sourceType,
                            p_source_doc_no: docNo,
                            p_source_detail_id: d.detail_id,
                            p_trx_timestamp: trxTs,
                            p_qty_in: d.qty_in,
                            p_unit_cost: d.unit_cost,
                            p_allow_negative: allowNegative
                        });
                    } catch (_) {}
                }
            }
        }

        return { ok: true, doc_no: docNo };
    }

    async function createFifoSnapshot() {
        const fifo = ensureFifoState();
        const mirrorClone = fifo ? JSON.parse(JSON.stringify(fifo)) : null;
        let snapshotId = null;
        try {
            const res = await callLocalServerFifo('snapshot', {});
            if (res && res.snapshot_id) snapshotId = res.snapshot_id;
        } catch (_) {
            snapshotId = null;
        }
        return { snapshotId, mirrorClone };
    }

    async function restoreFifoSnapshot(snapshotToken) {
        if (!snapshotToken) return { ok: false };
        if (snapshotToken.snapshotId) {
            try {
                await callLocalServerFifo('restore-snapshot', { snapshot_id: snapshotToken.snapshotId });
                await refreshMirrorFromLocalServer();
                return { ok: true, serverRestored: true };
            } catch (_) {}
        }
        if (snapshotToken.mirrorClone && global.appState) {
            global.appState.fifo = JSON.parse(JSON.stringify(snapshotToken.mirrorClone));
        }
        return { ok: true, serverRestored: false };
    }

    async function discardFifoSnapshot(snapshotToken) {
        if (!snapshotToken || !snapshotToken.snapshotId) return { ok: true };
        try {
            await callLocalServerFifo('discard-snapshot', { snapshot_id: snapshotToken.snapshotId });
        } catch (_) {}
        return { ok: true };
    }

    async function reconcileSaldoAwalLayers(opts = {}) {
        const fifo = ensureFifoState();
        const tid = getTenantId();
        const defaultTs = parseTsIso(opts.trxTimestamp || opts.trx_timestamp || global.appState?.settings?.tanggal_saldo_awal || nowWibIso());
        const allowNegative = opts.allowNegative !== undefined ? Boolean(opts.allowNegative) : getAllowNegativeStock();

        assertPeriodOpenMirror(defaultTs);

        const rawEntries = Array.isArray(opts.entries) ? opts.entries : [];
        const normalizedEntries = rawEntries.map(e => {
            const code = normCode(e?.code || e?.item_code);
            if (!code) return null;
            const master = getMasterItem(code);
            const wh = normWh(e?.warehouse || e?.warehouse_code || DEFAULT_WH);
            const unitCode = e?.unit || master?.unit || 'PCS';
            const qty = e?.isBaseQty ? roundQty(e?.qty ?? e?.qty_in) : toBaseQty(e?.qty ?? e?.qty_in, unitCode, master);
            const rawCost = Number(e?.unitCost ?? e?.cost ?? e?.unit_cost ?? master?.cost) || 0;
            const unitCost = e?.isBaseUnitCost ? roundCost(rawCost) : roundCost(rawCost / Math.max(1, getUnitConversionFactor(master, unitCode)));
            const ts = parseTsIso(e?.trxTimestamp || e?.trx_timestamp || defaultTs);
            return {
                item_code: code,
                warehouse_code: wh,
                qty: Math.max(0, qty),
                unit_cost: unitCost,
                trx_timestamp: ts
            };
        }).filter(Boolean);

        const rawRemoved = Array.isArray(opts.removedPairs || opts.removed_pairs) ? (opts.removedPairs || opts.removed_pairs) : [];
        const normRemoved = rawRemoved.map(r => ({
            item_code: normCode(typeof r === 'string' ? r : (r?.code || r?.item_code)),
            warehouse_code: normWh(typeof r === 'string' ? DEFAULT_WH : (r?.warehouse || r?.warehouse_code || DEFAULT_WH))
        })).filter(r => r.item_code);

        let localRes = null;
        const hppMethodsMap = buildHppMethodsMap();
        try {
            localRes = await callLocalServerFifo('reconcile-opening', {
                entries: normalizedEntries,
                removed_pairs: normRemoved,
                trx_timestamp: defaultTs,
                allow_negative: allowNegative,
                hpp_methods: hppMethodsMap
            });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;

            if (!fifo) return { ok: true, updated_pairs: 0, doc_hpp_map: {} };
            const desiredByPair = new Map();
            for (const d of normalizedEntries) {
                const pk = `${d.item_code}::${d.warehouse_code}`;
                const ex = desiredByPair.get(pk);
                if (!ex) {
                    desiredByPair.set(pk, { ...d });
                } else {
                    const sub = ex.qty * ex.unit_cost + d.qty * d.unit_cost;
                    ex.qty = roundQty(ex.qty + d.qty);
                    ex.unit_cost = ex.qty > 0 ? roundCost(sub / ex.qty) : d.unit_cost;
                    if (Date.parse(d.trx_timestamp) < Date.parse(ex.trx_timestamp)) ex.trx_timestamp = d.trx_timestamp;
                }
            }
            for (const r of normRemoved) {
                const pk = `${r.item_code}::${r.warehouse_code}`;
                if (!desiredByPair.has(pk)) {
                    desiredByPair.set(pk, { item_code: r.item_code, warehouse_code: r.warehouse_code, qty: 0, unit_cost: 0, trx_timestamp: defaultTs });
                }
            }

            const allocConsumedByLayerId = new Map();
            for (const al of (fifo.stockLayerAllocations || [])) {
                if ((al.tenant_id && al.tenant_id !== tid) || al.is_deficit || al.layer_id === null || al.layer_id === undefined) continue;
                allocConsumedByLayerId.set(al.layer_id, roundQty((allocConsumedByLayerId.get(al.layer_id) || 0) + roundQty(al.qty_taken)));
            }

            const pairMeta = new Map();
            for (const [pk, d] of desiredByPair.entries()) {
                assertPeriodOpenMirror(d.trx_timestamp);
                const openingLayers = (fifo.stockLayers || [])
                    .filter(sl =>
                        (!sl.tenant_id || sl.tenant_id === tid) &&
                        normCode(sl.item_code) === d.item_code &&
                        normWh(sl.warehouse_code) === d.warehouse_code &&
                        isOpeningDocNo(sl.source_doc_no)
                    )
                    .sort((a, b) => {
                        const aSa = String(a.source_doc_no || '').trim().toUpperCase() === 'SALDO-AWAL' ? 0 : 1;
                        const bSa = String(b.source_doc_no || '').trim().toUpperCase() === 'SALDO-AWAL' ? 0 : 1;
                        if (aSa !== bSa) return aSa - bSa;
                        return (Number(a.id) || 0) - (Number(b.id) || 0);
                    });
                let totalConsumed = 0;
                let hasInconsistentRemaining = false;
                for (const l of openingLayers) {
                    assertPeriodOpenMirror(l.trx_timestamp);
                    const byDiff = Math.max(0, roundQty(l.qty_in) - roundQty(l.qty_remaining));
                    const byAlloc = allocConsumedByLayerId.get(l.id) || 0;
                    const expectedRem = roundQty(Math.max(0, roundQty(l.qty_in) - byAlloc));
                    if (roundQty(l.qty_remaining) !== expectedRem) {
                        hasInconsistentRemaining = true;
                    }
                    totalConsumed = roundQty(totalConsumed + Math.max(byDiff, byAlloc));
                }
                if (d.qty < totalConsumed) {
                    const err = new Error(`Jumlah Saldo Awal ${d.item_code} di gudang ${d.warehouse_code} (${d.qty}) tidak boleh kurang dari jumlah yang sudah terpakai transaksi keluar (${totalConsumed} unit).`);
                    err.code = 'P0001';
                    err.isFifoRuleError = true;
                    throw err;
                }
                pairMeta.set(pk, { openingLayers, totalConsumed, hasInconsistentRemaining });
            }

            const recalcPairs = new Set();
            const removeLayerIds = new Set();
            for (const [pk, d] of desiredByPair.entries()) {
                const { openingLayers, hasInconsistentRemaining } = pairMeta.get(pk);
                const hasAnyOpening = openingLayers.length > 0;
                const hadDuplicate = openingLayers.length > 1 || openingLayers.some(l => String(l.source_doc_no || '').trim().toUpperCase() === 'MIGRASI-SALDO-AWAL');

                if (d.qty <= 0) {
                    for (const l of openingLayers) removeLayerIds.add(l.id);
                    if (hasAnyOpening) recalcPairs.add(pk);
                    continue;
                }

                let primaryLayer = openingLayers[0] || null;
                if (!primaryLayer) {
                    fifo.stockLayers.push({
                        id: fifo.nextLayerId++,
                        tenant_id: tid,
                        item_code: d.item_code,
                        warehouse_code: d.warehouse_code,
                        source_type: 'SALDO_AWAL',
                        source_doc_no: 'SALDO-AWAL',
                        source_detail_id: `SALDO-AWAL#${d.warehouse_code}#${d.item_code}`,
                        trx_timestamp: d.trx_timestamp,
                        qty_in: d.qty,
                        qty_remaining: d.qty,
                        unit_cost: d.unit_cost,
                        created_at: nowWibIso()
                    });
                    recalcPairs.add(pk);
                } else {
                    const changed = (
                        hadDuplicate ||
                        hasInconsistentRemaining ||
                        roundQty(primaryLayer.qty_in) !== d.qty ||
                        roundCost(primaryLayer.unit_cost) !== d.unit_cost ||
                        (Date.parse(primaryLayer.trx_timestamp) || 0) !== (Date.parse(d.trx_timestamp) || 0)
                    );
                    if (changed) {
                        primaryLayer.source_type = 'SALDO_AWAL';
                        primaryLayer.source_doc_no = 'SALDO-AWAL';
                        primaryLayer.source_detail_id = `SALDO-AWAL#${d.warehouse_code}#${d.item_code}`;
                        primaryLayer.trx_timestamp = d.trx_timestamp;
                        primaryLayer.qty_in = d.qty;
                        primaryLayer.qty_remaining = d.qty;
                        primaryLayer.unit_cost = d.unit_cost;
                        for (let i = 1; i < openingLayers.length; i++) {
                            removeLayerIds.add(openingLayers[i].id);
                        }
                        recalcPairs.add(pk);
                    }
                }
            }

            if (removeLayerIds.size > 0) {
                fifo.stockLayers = (fifo.stockLayers || []).filter(sl => !removeLayerIds.has(sl.id));
            }

            const docHppMap = {};
            for (const pk of recalcPairs) {
                const [item, wh] = pk.split('::');
                const d = desiredByPair.get(pk);
                const r = recalculateMirror(item, wh, allowNegative, d?.unit_cost || 0, hppMethodsMap[item] || getItemHppMethod(item));
                if (r && r.doc_hpp_map) {
                    for (const [docNo, hppVal] of Object.entries(r.doc_hpp_map)) {
                        docHppMap[docNo] = roundCurrency((docHppMap[docNo] || 0) + (Number(hppVal) || 0));
                    }
                }
            }
            localRes = { ok: true, updated_pairs: desiredByPair.size, recalculated_pairs: recalcPairs.size, doc_hpp_map: docHppMap };
        }

        if (localRes?.doc_hpp_map && Object.keys(localRes.doc_hpp_map).length > 0) {
            applyRecalcDocHppToTransactions(localRes, null);
        }

        if (isSupabaseOnlineMode()) {
            const seenPairs = new Set();
            for (const d of normalizedEntries) {
                const pk = `${d.item_code}::${d.warehouse_code}`;
                if (seenPairs.has(pk)) continue;
                seenPairs.add(pk);
                try {
                    await callSupabaseRpc('rpc_recalculate_item_fifo', {
                        p_tenant_id: tid,
                        p_item_code: d.item_code,
                        p_warehouse_code: d.warehouse_code,
                        p_allow_negative: allowNegative,
                        p_fallback_unit_cost: d.unit_cost || 0,
                        p_hpp_method: hppMethodsMap[d.item_code] || getItemHppMethod(d.item_code)
                    });
                } catch (_) {}
            }
        }

        return localRes || { ok: true, updated_pairs: 0, doc_hpp_map: {} };
    }

    async function deduplicateOpeningLayers(saldoAwalItems = null, opts = {}) {
        const fifo = ensureFifoState();
        const tid = getTenantId();
        const saiList = Array.isArray(saldoAwalItems)
            ? saldoAwalItems
            : (Array.isArray(global.appState?.saldoAwalItems) ? global.appState.saldoAwalItems : []);
        const allowNegative = opts.allowNegative !== undefined ? Boolean(opts.allowNegative) : getAllowNegativeStock();
        const defaultTs = opts.defaultTimestamp || global.appState?.settings?.tanggal_saldo_awal || null;

        let localRes = null;
        const hppMethodsMap = buildHppMethodsMap();
        try {
            localRes = await callLocalServerFifo('deduplicate-opening', {
                saldo_awal_items: saiList,
                allow_negative: allowNegative,
                default_timestamp: defaultTs,
                hpp_methods: hppMethodsMap
            });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;

            if (!fifo) return { ok: true, deduped_count: 0, removed_count: 0, fixed_items: [], doc_hpp_map: {} };
            const saiMap = new Map();
            for (const r of saiList) {
                const code = normCode(r?.code || r?.item_code);
                if (!code) continue;
                const wh = normWh(r?.warehouse || r?.warehouse_code || DEFAULT_WH);
                const pk = `${code}::${wh}`;
                const master = getMasterItem(code);
                const unitCode = r?.unit || master?.unit || 'PCS';
                const qty = Math.max(0, toBaseQty(r?.qty ?? 0, unitCode, master));
                const cost = Math.max(0, roundCost((Number(r?.cost ?? r?.unit_cost) || 0) / Math.max(1, getUnitConversionFactor(master, unitCode))));
                const prev = saiMap.get(pk);
                if (!prev) saiMap.set(pk, { code, wh, qty, cost });
                else {
                    prev.qty = roundQty(prev.qty + qty);
                    if (cost > 0) prev.cost = cost;
                }
            }

            const openingByPair = new Map();
            for (const sl of (fifo.stockLayers || [])) {
                if ((sl.tenant_id && sl.tenant_id !== tid) || !isOpeningDocNo(sl.source_doc_no)) continue;
                const pk = `${normCode(sl.item_code)}::${normWh(sl.warehouse_code)}`;
                if (!openingByPair.has(pk)) openingByPair.set(pk, []);
                openingByPair.get(pk).push(sl);
            }

            const removeLayerIds = new Set();
            const recalcPairs = new Set();
            const fixedItems = [];
            let dedupedCount = 0;
            let removedCount = 0;

            for (const [pk, layers] of openingByPair.entries()) {
                const hasMigrasi = layers.some(l => String(l.source_doc_no || '').trim().toUpperCase() === 'MIGRASI-SALDO-AWAL');
                const hasSa = layers.some(l => String(l.source_doc_no || '').trim().toUpperCase() === 'SALDO-AWAL');
                const sai = saiMap.get(pk) || null;
                if (layers.length <= 1 && !(sai && hasMigrasi)) continue;

                const sorted = layers.slice().sort((a, b) => {
                    const aSa = String(a.source_doc_no || '').trim().toUpperCase() === 'SALDO-AWAL' ? 0 : 1;
                    const bSa = String(b.source_doc_no || '').trim().toUpperCase() === 'SALDO-AWAL' ? 0 : 1;
                    if (aSa !== bSa) return aSa - bSa;
                    return (Number(a.id) || 0) - (Number(b.id) || 0);
                });

                const primary = sorted[0];
                const saLayer = sorted.find(l => String(l.source_doc_no || '').trim().toUpperCase() === 'SALDO-AWAL') || primary;
                const totalConsumed = roundQty(sorted.reduce((s, l) => s + Math.max(0, roundQty(l.qty_in) - roundQty(l.qty_remaining)), 0));
                let targetQty = sai ? sai.qty : roundQty(saLayer.qty_in);
                if (targetQty < totalConsumed) targetQty = totalConsumed;
                const targetCost = (sai && sai.cost > 0) ? sai.cost : roundCost(saLayer.unit_cost);
                const targetTs = defaultTs ? parseTsIso(defaultTs) : (saLayer.trx_timestamp || primary.trx_timestamp);

                if (targetQty <= 0 && totalConsumed === 0) {
                    for (const l of sorted) {
                        removeLayerIds.add(l.id);
                        removedCount++;
                    }
                    recalcPairs.add(pk);
                } else {
                    primary.source_type = 'SALDO_AWAL';
                    primary.source_doc_no = 'SALDO-AWAL';
                    primary.source_detail_id = `SALDO-AWAL#${normWh(primary.warehouse_code)}#${normCode(primary.item_code)}`;
                    primary.trx_timestamp = targetTs;
                    primary.qty_in = targetQty;
                    primary.qty_remaining = targetQty;
                    primary.unit_cost = targetCost;
                    for (let i = 1; i < sorted.length; i++) {
                        removeLayerIds.add(sorted[i].id);
                        removedCount++;
                    }
                    dedupedCount++;
                    recalcPairs.add(pk);
                    fixedItems.push({
                        item_code: normCode(primary.item_code),
                        warehouse_code: normWh(primary.warehouse_code),
                        qty_in: targetQty,
                        had_both: hasMigrasi && hasSa,
                        layer_count_before: layers.length,
                        layer_count_after: 1
                    });
                }
            }

            if (dedupedCount > 0 || removeLayerIds.size > 0) {
                if (removeLayerIds.size > 0) {
                    fifo.stockLayers = (fifo.stockLayers || []).filter(sl => !removeLayerIds.has(sl.id));
                }
                const docHppMap = {};
                for (const pk of recalcPairs) {
                    const [item, wh] = pk.split('::');
                    const sai = saiMap.get(pk);
                    const r = recalculateMirror(item, wh, allowNegative, sai?.cost || 0, hppMethodsMap[item] || getItemHppMethod(item));
                    if (r && r.doc_hpp_map) {
                        for (const [docNo, hppVal] of Object.entries(r.doc_hpp_map)) {
                            docHppMap[docNo] = roundCurrency((docHppMap[docNo] || 0) + (Number(hppVal) || 0));
                        }
                    }
                }
                localRes = { ok: true, deduped_count: dedupedCount, removed_count: removedCount, fixed_items: fixedItems, doc_hpp_map: docHppMap };
            } else {
                localRes = { ok: true, deduped_count: 0, removed_count: 0, fixed_items: [], doc_hpp_map: {} };
            }
        }

        if (localRes?.doc_hpp_map && Object.keys(localRes.doc_hpp_map).length > 0) {
            applyRecalcDocHppToTransactions(localRes, null);
        }

        return localRes || { ok: true, deduped_count: 0, removed_count: 0, fixed_items: [], doc_hpp_map: {} };
    }

    function parseDocTimestampForReconcile(dateVal, timeVal, createdAtVal, existingIso) {
        const parseDateOnlyYmd = (raw) => {
            if (!raw) return '';
            const s = String(raw).trim();
            const isoM = s.match(/^(\d{4}-\d{2}-\d{2})/);
            if (isoM) return isoM[1];
            const dmyM = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
            if (dmyM) return `${dmyM[3]}-${String(dmyM[2]).padStart(2, '0')}-${String(dmyM[1]).padStart(2, '0')}`;
            return '';
        };
        const rawStr = String(dateVal || '').trim();
        const rawYmd = parseDateOnlyYmd(rawStr);
        if (existingIso) {
            const exDate = new Date(existingIso);
            if (!Number.isNaN(exDate.getTime())) {
                const exWib = formatWibIso(exDate);
                const exYmd = parseDateOnlyYmd(exWib);
                if (!rawYmd || exYmd === rawYmd) return exWib;
            }
        }
        if (rawStr && (/[T ]\d{1,2}[:.]\d{2}/.test(rawStr))) {
            const dmyTime = rawStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?/);
            if (dmyTime) {
                const pad = n => String(n).padStart(2, '0');
                const dt = new Date(`${dmyTime[3]}-${pad(dmyTime[2])}-${pad(dmyTime[1])}T${pad(dmyTime[4])}:${pad(dmyTime[5])}:${pad(dmyTime[6] || 0)}+07:00`);
                if (!Number.isNaN(dt.getTime())) return formatWibIso(dt);
            }
            return parseTsIso(rawStr);
        }
        if (rawYmd && timeVal) {
            const m = String(timeVal).trim().replace(/\./g, ':').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
            if (m) {
                const pad = n => String(n).padStart(2, '0');
                const dt = new Date(`${rawYmd}T${pad(Math.min(23, Number(m[1]) || 0))}:${pad(Math.min(59, Number(m[2]) || 0))}:${pad(Math.min(59, Number(m[3]) || 0))}+07:00`);
                if (!Number.isNaN(dt.getTime())) return formatWibIso(dt);
            }
        }
        if (createdAtVal) {
            const cDt = new Date(createdAtVal);
            if (!Number.isNaN(cDt.getTime())) {
                const cWib = formatWibIso(cDt);
                const cYmd = parseDateOnlyYmd(cWib);
                if (!rawYmd || cYmd === rawYmd) return cWib;
            }
        }
        if (rawYmd) {
            const dt = new Date(`${rawYmd}T00:00:00.000+07:00`);
            if (!Number.isNaN(dt.getTime())) return formatWibIso(dt);
        }
        return parseTsIso(rawStr);
    }

    async function reconcileFifoAgainstDocuments(opts = {}) {
        const app = global.appState;
        const fifo = ensureFifoState();
        if (!app || !fifo) return { ok: true, rebuilt_pairs: 0, item_codes: [], doc_hpp_map: {} };

        const tid = getTenantId();
        const allowNegative = opts.allowNegative !== undefined ? Boolean(opts.allowNegative) : getAllowNegativeStock();
        const whFilterRaw = String(opts.warehouseCode || opts.warehouse_code || 'ALL').trim().toUpperCase();
        const isAllWh = !whFilterRaw || whFilterRaw === 'ALL' || whFilterRaw === 'SEMUA';
        const effectiveWh = isAllWh ? 'ALL' : normWh(whFilterRaw);
        const normItems = (rec) => typeof global.normalizeOrderItems === 'function'
            ? global.normalizeOrderItems(rec)
            : (Array.isArray(rec?.items) ? rec.items : []);
        const normSales = (rec) => typeof global.normalizeSalesItems === 'function'
            ? global.normalizeSalesItems(rec)
            : (Array.isArray(rec?.items) ? rec.items : []);

        const existingLayers = (fifo.stockLayers || []).filter(sl => sl && (!sl.tenant_id || sl.tenant_id === tid));
        const existingAllocs = (fifo.stockLayerAllocations || []).filter(al => al && (!al.tenant_id || al.tenant_id === tid));

        // Simpan timestamp historis dokumen yang sudah pernah tercatat di FIFO agar urutan intraday tetap akurat
        const existingInDocTs = new Map();
        const existingOutDocTs = new Map();
        const existingOpeningTs = new Map();
        const existingMigrasiByPair = new Map();

        for (const sl of existingLayers) {
            const ck = normCode(sl.item_code);
            const wh = normWh(sl.warehouse_code);
            const pk = `${ck}::${wh}`;
            const docNo = String(sl.source_doc_no || '').trim();
            if (isOpeningDocNo(docNo)) {
                if (!existingOpeningTs.has(pk) && sl.trx_timestamp) existingOpeningTs.set(pk, sl.trx_timestamp);
                const docUp = docNo.toUpperCase();
                if (docUp === 'MIGRASI-SALDO-AWAL' || docUp === 'INITIAL_MASTER' || docUp === 'INITIAL-MASTER') {
                    if (!existingMigrasiByPair.has(pk)) existingMigrasiByPair.set(pk, sl);
                }
            } else if (docNo && sl.trx_timestamp && !existingInDocTs.has(docNo)) {
                existingInDocTs.set(docNo, sl.trx_timestamp);
            }
        }
        for (const al of existingAllocs) {
            const docNo = String(al.out_doc_no || '').trim();
            if (docNo && al.trx_timestamp && !existingOutDocTs.has(docNo)) {
                existingOutDocTs.set(docNo, al.trx_timestamp);
            }
        }

        const expectedMap = new Map();
        const ensurePair = (rawCode, rawWh) => {
            const itemCode = normCode(rawCode);
            if (!itemCode) return null;
            const wh = normWh(rawWh);
            const pk = `${itemCode}::${wh}`;
            let entry = expectedMap.get(pk);
            if (!entry) {
                const m = getMasterItem(itemCode);
                entry = {
                    item_code: itemCode,
                    warehouse_code: wh,
                    fallback_unit_cost: roundCost(m?.cost || 0),
                    openingQty: 0,
                    hasExplicitSai: false,
                    in_events: [],
                    out_events: []
                };
                expectedMap.set(pk, entry);
            }
            return entry;
        };

        // 0. Saldo Awal Item eksplisit per (item, gudang)
        const saiAgg = new Map();
        const codesWithSai = new Set();
        for (const r of (app.saldoAwalItems || [])) {
            if (!r || !r.code) continue;
            const ck = normCode(r.code);
            const wh = normWh(r.warehouse || DEFAULT_WH);
            const pk = `${ck}::${wh}`;
            codesWithSai.add(ck);
            const master = getMasterItem(ck);
            const unitCode = r.unit || master?.unit || 'PCS';
            const qty = toBaseQty(r.qty ?? 0, unitCode, master);
            const cost = roundCost((Number(r.cost ?? r.unit_cost ?? master?.cost) || 0) / Math.max(1, getUnitConversionFactor(master, unitCode)));
            const ex = saiAgg.get(pk);
            if (!ex) saiAgg.set(pk, { ck, wh, qty, cost });
            else {
                const sub = ex.qty * ex.cost + qty * cost;
                ex.qty = roundQty(ex.qty + qty);
                ex.cost = ex.qty > 0 ? roundCost(sub / ex.qty) : cost;
            }
        }
        for (const sai of saiAgg.values()) {
            const p = ensurePair(sai.ck, sai.wh);
            if (!p) continue;
            p.hasExplicitSai = true;
            p.openingQty = roundQty(sai.qty);
            if (sai.qty > 0) {
                const pk = `${sai.ck}::${sai.wh}`;
                const ts = parseTsIso(app.settings?.tanggal_saldo_awal || existingOpeningTs.get(pk) || '2000-01-01T00:00:00.000Z');
                p.in_events.push({
                    source_type: 'SALDO_AWAL',
                    source_doc_no: 'SALDO-AWAL',
                    source_detail_id: `SALDO-AWAL#${sai.wh}#${sai.ck}`,
                    trx_timestamp: ts,
                    qty_in: sai.qty,
                    unit_cost: sai.cost
                });
            }
        }

        // Fallback STOK AWAL di stockLedger bila item tidak punya saldoAwalItems
        for (const l of (app.stockLedger || [])) {
            if (!l || l.type !== 'STOK AWAL' || !l.code) continue;
            const ck = normCode(l.code);
            if (codesWithSai.has(ck)) continue;
            const wh = normWh(l.warehouse || l.location || DEFAULT_WH);
            const net = roundQty((Number(l.inQty) || 0) - (Number(l.outQty) || 0));
            if (net <= 0) continue;
            const p = ensurePair(ck, wh);
            if (!p) continue;
            p.hasExplicitSai = true;
            p.openingQty = roundQty(p.openingQty + net);
            const m = getMasterItem(ck);
            const pk = `${ck}::${wh}`;
            p.in_events.push({
                source_type: 'SALDO_AWAL',
                source_doc_no: 'SALDO-AWAL',
                source_detail_id: `SALDO-AWAL#${wh}#${ck}`,
                trx_timestamp: parseTsIso(l.date || app.settings?.tanggal_saldo_awal || existingOpeningTs.get(pk) || '2000-01-01T00:00:00.000Z'),
                qty_in: net,
                unit_cost: roundCost(m?.cost || 0)
            });
        }

        // Fallback MIGRASI-SALDO-AWAL / INITIAL_MASTER untuk barang lama tanpa saldoAwalItems
        for (const [pk, sl] of existingMigrasiByPair.entries()) {
            const [ck, wh] = pk.split('::');
            if (codesWithSai.has(ck)) continue;
            const p = ensurePair(ck, wh);
            if (!p || p.hasExplicitSai) continue;
            const qty = roundQty(sl.qty_in);
            if (qty > 0) {
                const isInit = isInitialMasterLayer(sl);
                p.openingQty = qty;
                p.in_events.push({
                    source_type: isInit ? 'INITIAL_MASTER' : 'SALDO_AWAL',
                    source_doc_no: isInit ? 'INITIAL_MASTER' : 'MIGRASI-SALDO-AWAL',
                    source_detail_id: sl.source_detail_id || `${isInit ? 'INITIAL_MASTER' : 'MIGRASI'}#${wh}#${ck}`,
                    trx_timestamp: parseTsIso(sl.trx_timestamp),
                    qty_in: qty,
                    unit_cost: roundCost(sl.unit_cost)
                });
            }
        }

        // 1. Pembelian (+IN)
        for (const rec of (app.purchaseRecords || [])) {
            if (!rec) continue;
            const docNo = String(rec.id || '').trim();
            const wh = normWh(rec.warehouse || rec.location);
            const ts = parseDocTimestampForReconcile(rec.date, rec.time, rec.createdAt, existingInDocTs.get(docNo));
            const lines = normItems(rec);
            lines.forEach((oi, lineIdx) => {
                const ck = normCode(oi?.code);
                if (!ck) return;
                const master = getMasterItem(ck);
                const unitCode = oi.unit || master?.unit || 'PCS';
                const qtyIn = toBaseQty(oi.qty ?? 0, unitCode, master);
                if (qtyIn <= 0) return;
                const costRaw = Number(oi.cost ?? oi.unitCost ?? master?.cost ?? 0);
                const disc = Number(oi.discount ?? oi.disc ?? 0) || 0;
                const unitCost = calcBaseUnitCost(costRaw, Number(oi.qty) || 0, disc, unitCode, master);
                const p = ensurePair(ck, wh);
                if (p) {
                    p.in_events.push({
                        source_type: 'PEMBELIAN',
                        source_doc_no: docNo,
                        source_detail_id: `${docNo}#${lineIdx + 1}`,
                        trx_timestamp: ts,
                        qty_in: qtyIn,
                        unit_cost: unitCost
                    });
                }
            });
        }

        // 2. Retur Pembelian (-OUT)
        for (const r of (app.purchaseReturns || [])) {
            if (!r || !r.itemCode) continue;
            const docNo = String(r.id || '').trim();
            const wh = normWh(r.warehouse || r.location);
            const ck = normCode(r.itemCode);
            const master = getMasterItem(ck);
            const unitCode = r.unit || master?.unit || 'PCS';
            const qtyOut = toBaseQty(r.qty ?? 0, unitCode, master);
            if (qtyOut <= 0) continue;
            const ts = parseDocTimestampForReconcile(r.date, r.time, r.createdAt, existingOutDocTs.get(docNo));
            const p = ensurePair(ck, wh);
            if (p) {
                p.out_events.push({
                    out_type: 'RETUR_BELI',
                    out_doc_no: docNo,
                    out_detail_id: `${docNo}#${ck}`,
                    trx_timestamp: ts,
                    qty_out: qtyOut,
                    fallback_unit_cost: roundCost(r.cost ?? master?.cost ?? 0)
                });
            }
        }

        // 3. Penjualan POS & Service HP (-OUT)
        const seenServiceIds = new Set();
        for (const t of (app.transactions || [])) {
            if (!t) continue;
            const docNo = String(t.id || '').trim();
            const wh = normWh(t.warehouse || t.location);
            const ts = parseDocTimestampForReconcile(t.date, t.time, t.createdAt, existingOutDocTs.get(docNo));
            if (t.module === 'POS') {
                const lines = normSales(t);
                lines.forEach((si, lineIdx) => {
                    const ck = normCode(si?.code);
                    if (!ck) return;
                    const master = getMasterItem(ck);
                    const unitCode = si.unit || master?.unit || 'PCS';
                    const qtyOut = toBaseQty(si.qty ?? 0, unitCode, master);
                    if (qtyOut <= 0) return;
                    const p = ensurePair(ck, wh);
                    if (p) {
                        p.out_events.push({
                            out_type: 'PENJUALAN',
                            out_doc_no: docNo,
                            out_detail_id: `${docNo}#${lineIdx + 1}`,
                            trx_timestamp: ts,
                            qty_out: qtyOut,
                            fallback_unit_cost: roundCost(si.cost ?? master?.cost ?? 0)
                        });
                    }
                });
            } else if (t.module === 'SERVICE') {
                seenServiceIds.add(t.id);
                if (t.serviceTicketId) seenServiceIds.add(t.serviceTicketId);
                (t.stockOut || []).forEach((so, lineIdx) => {
                    const ck = normCode(so?.code);
                    if (!ck) return;
                    const master = getMasterItem(ck);
                    const unitCode = so.unit || master?.unit || 'PCS';
                    const qtyOut = toBaseQty(so.qty ?? 0, unitCode, master);
                    if (qtyOut <= 0) return;
                    const p = ensurePair(ck, wh);
                    if (p) {
                        p.out_events.push({
                            out_type: 'SERVICE',
                            out_doc_no: docNo,
                            out_detail_id: `${docNo}#${lineIdx + 1}`,
                            trx_timestamp: ts,
                            qty_out: qtyOut,
                            fallback_unit_cost: roundCost(so.cost ?? master?.cost ?? 0)
                        });
                    }
                });
            }
        }
        for (const st of (app.serviceTickets || [])) {
            if (!st || st.status !== 'SELESAI' || seenServiceIds.has(st.id) || !st.sparepartCode) continue;
            const docNo = String(st.id || '').trim();
            const wh = normWh(st.warehouse || st.location);
            const ck = normCode(st.sparepartCode);
            const master = getMasterItem(ck);
            const qtyOut = toBaseQty(st.sparepartQty ?? 0, master?.unit || 'PCS', master);
            if (qtyOut <= 0) continue;
            const ts = parseDocTimestampForReconcile(st.date, st.time, st.createdAt, existingOutDocTs.get(docNo));
            const p = ensurePair(ck, wh);
            if (p) {
                p.out_events.push({
                    out_type: 'SERVICE',
                    out_doc_no: docNo,
                    out_detail_id: `${docNo}#${ck}`,
                    trx_timestamp: ts,
                    qty_out: qtyOut,
                    fallback_unit_cost: roundCost(master?.cost || 0)
                });
            }
        }

        // 4. Retur Penjualan (+IN)
        for (const r of (app.salesReturns || [])) {
            if (!r || !r.itemCode) continue;
            const docNo = String(r.id || '').trim();
            const wh = normWh(r.warehouse || r.location);
            const ck = normCode(r.itemCode);
            const master = getMasterItem(ck);
            const unitCode = r.unit || master?.unit || 'PCS';
            const qtyIn = toBaseQty(r.qty ?? 0, unitCode, master);
            if (qtyIn <= 0) continue;
            const ts = parseDocTimestampForReconcile(r.date, r.time, r.createdAt, existingInDocTs.get(docNo));
            const p = ensurePair(ck, wh);
            if (p) {
                p.in_events.push({
                    source_type: 'RETUR_JUAL',
                    source_doc_no: docNo,
                    source_detail_id: `${docNo}#${ck}`,
                    trx_timestamp: ts,
                    qty_in: qtyIn,
                    unit_cost: roundCost((Number(r.cost ?? master?.cost ?? 0)) / Math.max(1, getUnitConversionFactor(master, unitCode)))
                });
            }
        }

        // 5. Stock Opname (+/-)
        for (const o of (app.stockOpnames || [])) {
            if (!o) continue;
            const docNo = String(o.id || '').trim();
            const wh = normWh(o.warehouse || o.location);
            const ts = parseDocTimestampForReconcile(o.date, o.time, o.createdAt, existingInDocTs.get(docNo) || existingOutDocTs.get(docNo));
            (o.items || []).forEach((oi, lineIdx) => {
                const ck = normCode(oi?.code);
                if (!ck) return;
                const master = getMasterItem(ck);
                const unitCode = oi.unit || master?.unit || 'PCS';
                const diff = Number(oi.diff) || ((Number(oi.physical) || 0) - (Number(oi.system) || 0));
                if (!diff) return;
                const baseDiff = toBaseQty(Math.abs(diff), unitCode, master);
                if (baseDiff <= 0) return;
                const p = ensurePair(ck, wh);
                if (!p) return;
                const unitCost = roundCost((Number(oi.cost ?? master?.cost ?? 0)) / Math.max(1, getUnitConversionFactor(master, unitCode)));
                if (diff > 0) {
                    p.in_events.push({
                        source_type: 'OPNAME_PLUS',
                        source_doc_no: docNo,
                        source_detail_id: `${docNo}#${lineIdx + 1}`,
                        trx_timestamp: ts,
                        qty_in: baseDiff,
                        unit_cost: unitCost
                    });
                } else {
                    p.out_events.push({
                        out_type: 'OPNAME_MINUS',
                        out_doc_no: docNo,
                        out_detail_id: `${docNo}#${lineIdx + 1}`,
                        trx_timestamp: ts,
                        qty_out: baseDiff,
                        fallback_unit_cost: unitCost
                    });
                }
            });
        }

        // 6. Perakitan Voucher & Perdana (target +IN, zero per-row -OUT)
        for (const v of (app.voucherProductions || [])) {
            if (!v) continue;
            const docNo = String(v.id || '').trim();
            const wh = normWh(v.warehouse || v.location);
            const ts = parseDocTimestampForReconcile(v.date, v.time, v.createdAt, existingInDocTs.get(docNo) || existingOutDocTs.get(docNo));
            const subItems = Array.isArray(v.items) && v.items.length
                ? v.items
                : [{ zeroCode: v.zeroCode, zeroName: v.zeroName, targetCode: v.targetCode, targetName: v.targetName, qty: v.qty, newHpp: v.qty ? (Number(v.totalModal) || 0) / Number(v.qty) : 0 }];
            const singleFallbackZero = !String(v.zeroCode || '').includes(',') ? String(v.zeroCode || '').trim() : '';
            subItems.forEach((sub, lineIdx) => {
                const qty = Number(sub?.qty) || 0;
                if (qty <= 0) return;
                const ck = normCode(sub?.targetCode);
                if (ck) {
                    const master = getMasterItem(ck);
                    const qtyIn = toBaseQty(qty, master?.unit || 'PCS', master);
                    const unitCost = roundCost(sub.newHpp ?? (sub.subtotalModal ? sub.subtotalModal / qty : (sub.subtotal ? sub.subtotal / qty : (master?.cost || 0))));
                    const p = ensurePair(ck, wh);
                    if (p && qtyIn > 0) {
                        p.in_events.push({
                            source_type: 'PERAKITAN_MASUK',
                            source_doc_no: docNo,
                            source_detail_id: `${docNo}#${lineIdx + 1}`,
                            trx_timestamp: ts,
                            qty_in: qtyIn,
                            unit_cost: unitCost
                        });
                    }
                }
                const rowZeroRaw = String(sub?.zeroCode || singleFallbackZero || '').trim();
                if (rowZeroRaw) {
                    const zCode = normCode(rowZeroRaw);
                    const zMaster = getMasterItem(zCode);
                    const qtyOut = toBaseQty(qty, zMaster?.unit || 'PCS', zMaster);
                    const pZero = ensurePair(zCode, wh);
                    if (pZero && qtyOut > 0) {
                        pZero.out_events.push({
                            out_type: 'PERAKITAN_KELUAR',
                            out_doc_no: docNo,
                            out_detail_id: `${docNo}#${lineIdx + 1}`,
                            trx_timestamp: ts,
                            qty_out: qtyOut,
                            fallback_unit_cost: roundCost(sub.zeroUnitCost ?? zMaster?.cost ?? 0)
                        });
                    }
                }
            });
        }

        // 7. Koreksi stok manual (stockLedger type === 'KOREKSI STOK')
        (app.stockLedger || []).forEach((r, rIdx) => {
            if (!r || r.type !== 'KOREKSI STOK' || !r.code) return;
            const docNo = String(r.ref || `KOREKSI-${rIdx}`).trim();
            const wh = normWh(r.warehouse || r.location);
            const ck = normCode(r.code);
            const master = getMasterItem(ck);
            const delta = roundQty((Number(r.inQty) || 0) - (Number(r.outQty) || 0));
            if (!delta) return;
            const ts = parseDocTimestampForReconcile(r.date, r.time, r.createdAt, existingInDocTs.get(docNo) || existingOutDocTs.get(docNo));
            const p = ensurePair(ck, wh);
            if (!p) return;
            if (delta > 0) {
                p.in_events.push({
                    source_type: 'KOREKSI_MASUK',
                    source_doc_no: docNo,
                    source_detail_id: `${docNo}#${ck}`,
                    trx_timestamp: ts,
                    qty_in: delta,
                    unit_cost: roundCost(master?.cost || 0)
                });
            } else {
                p.out_events.push({
                    out_type: 'KOREKSI_KELUAR',
                    out_doc_no: docNo,
                    out_detail_id: `${docNo}#${ck}`,
                    trx_timestamp: ts,
                    qty_out: Math.abs(delta),
                    fallback_unit_cost: roundCost(master?.cost || 0)
                });
            }
        });

        // 8. Modul Persediaan: Item Masuk (IM), Item Keluar (IK), Item Transfer (IT)
        for (const s of (app.stockIns || [])) {
            if (!s) continue;
            const docNo = String(s.id || '').trim();
            const wh = normWh(s.warehouse);
            const ts = parseDocTimestampForReconcile(s.date, s.time, s.createdAt, existingInDocTs.get(docNo));
            (s.items || []).forEach((it, lineIdx) => {
                const ck = normCode(it?.code);
                if (!ck) return;
                const master = getMasterItem(ck);
                const unitCode = it.unit || master?.unit || 'PCS';
                const qtyIn = toBaseQty(it.qty ?? 0, unitCode, master);
                if (qtyIn <= 0) return;
                const unitCost = roundCost((Number(it.cost ?? it.unitCost ?? master?.cost ?? 0)) / Math.max(1, getUnitConversionFactor(master, unitCode)));
                const p = ensurePair(ck, wh);
                if (p) {
                    p.in_events.push({
                        source_type: 'ITEM_MASUK',
                        source_doc_no: docNo,
                        source_detail_id: `${docNo}#${lineIdx + 1}`,
                        trx_timestamp: ts,
                        qty_in: qtyIn,
                        unit_cost: unitCost
                    });
                }
            });
        }
        for (const s of (app.stockOuts || [])) {
            if (!s) continue;
            const docNo = String(s.id || '').trim();
            const wh = normWh(s.warehouse);
            const ts = parseDocTimestampForReconcile(s.date, s.time, s.createdAt, existingOutDocTs.get(docNo));
            (s.items || []).forEach((it, lineIdx) => {
                const ck = normCode(it?.code);
                if (!ck) return;
                const master = getMasterItem(ck);
                const unitCode = it.unit || master?.unit || 'PCS';
                const qtyOut = toBaseQty(it.qty ?? 0, unitCode, master);
                if (qtyOut <= 0) return;
                const p = ensurePair(ck, wh);
                if (p) {
                    p.out_events.push({
                        out_type: 'ITEM_KELUAR',
                        out_doc_no: docNo,
                        out_detail_id: `${docNo}#${lineIdx + 1}`,
                        trx_timestamp: ts,
                        qty_out: qtyOut,
                        fallback_unit_cost: roundCost(it.cost ?? master?.cost ?? 0)
                    });
                }
            });
        }
        for (const tr of (app.stockTransfers || [])) {
            if (!tr) continue;
            const docNo = String(tr.id || '').trim();
            const fromWh = normWh(tr.fromWarehouse);
            const toWh = normWh(tr.toWarehouse);
            const ts = parseDocTimestampForReconcile(tr.date, tr.time, tr.createdAt, existingOutDocTs.get(docNo) || existingInDocTs.get(docNo));
            (tr.items || []).forEach((it, lineIdx) => {
                const ck = normCode(it?.code);
                if (!ck) return;
                const master = getMasterItem(ck);
                const unitCode = it.unit || master?.unit || 'PCS';
                const qty = toBaseQty(it.qty ?? 0, unitCode, master);
                if (qty <= 0) return;
                const unitCost = roundCost((Number(it.cost ?? master?.cost ?? 0)) / Math.max(1, getUnitConversionFactor(master, unitCode)));
                const pOut = ensurePair(ck, fromWh);
                if (pOut) {
                    pOut.out_events.push({
                        out_type: 'TRANSFER_OUT',
                        out_doc_no: docNo,
                        out_detail_id: `${docNo}#OUT#${lineIdx + 1}`,
                        trx_timestamp: ts,
                        qty_out: qty,
                        fallback_unit_cost: unitCost
                    });
                }
                const pIn = ensurePair(ck, toWh);
                if (pIn) {
                    pIn.in_events.push({
                        source_type: 'TRANSFER_IN',
                        source_doc_no: docNo,
                        source_detail_id: `${docNo}#IN#${lineIdx + 1}`,
                        trx_timestamp: ts,
                        qty_in: qty,
                        unit_cost: unitCost
                    });
                }
            });
        }

        // Kumpulkan semua pasangan (item, wh) yang ada di dokumen atau sudah ada di FIFO
        const allPairKeys = new Set(expectedMap.keys());
        for (const sl of existingLayers) {
            const pk = `${normCode(sl.item_code)}::${normWh(sl.warehouse_code)}`;
            if (sl.item_code) allPairKeys.add(pk);
        }
        for (const al of existingAllocs) {
            const pk = `${normCode(al.item_code)}::${normWh(al.warehouse_code)}`;
            if (al.item_code) allPairKeys.add(pk);
        }

        const pairsToRebuild = [];
        for (const pk of allPairKeys) {
            const [ck, wh] = pk.split('::');
            if (!isAllWh && wh !== effectiveWh) continue;
            const pairLayers = existingLayers.filter(sl => normCode(sl.item_code) === ck && normWh(sl.warehouse_code) === wh);
            const pairAllocs = existingAllocs.filter(al => normCode(al.item_code) === ck && normWh(al.warehouse_code) === wh);
            const docSpec = expectedMap.get(pk) || {
                item_code: ck,
                warehouse_code: wh,
                fallback_unit_cost: roundCost(getMasterItem(ck)?.cost || 0),
                openingQty: 0,
                hasExplicitSai: codesWithSai.has(ck),
                in_events: [],
                out_events: []
            };

            // Hormati kunci periode Tutup Buku secara ketat
            const hasClosedPeriod = pairLayers.some(l => isPeriodClosed(l.trx_timestamp))
                || pairAllocs.some(a => isPeriodClosed(a.trx_timestamp))
                || docSpec.in_events.some(e => isPeriodClosed(e.trx_timestamp))
                || docSpec.out_events.some(e => isPeriodClosed(e.trx_timestamp));
            if (hasClosedPeriod) continue;

            // Lindungi lapisan INITIAL_MASTER untuk item tanpa dokumen transaksi mutasi sama sekali
            const hasOnlyInitialMaster = pairLayers.length > 0 && pairAllocs.length === 0 && pairLayers.every(l => isInitialMasterLayer(l));
            const hasNoRealDocs = docSpec.in_events.every(e => isInitialMasterLayer(e)) && docSpec.out_events.length === 0 && !docSpec.hasExplicitSai;
            if (hasOnlyInitialMaster && hasNoRealDocs) continue;

            const docInSum = roundQty(docSpec.in_events.reduce((s, e) => s + roundQty(e.qty_in), 0));
            const docOutSum = roundQty(docSpec.out_events.reduce((s, e) => s + roundQty(e.qty_out), 0));
            const docNet = allowNegative ? roundQty(docInSum - docOutSum) : roundQty(Math.max(0, docInSum - docOutSum));

            const fifoInSum = roundQty(pairLayers.reduce((s, l) => s + roundQty(l.qty_in), 0));
            const fifoOutSum = roundQty(pairAllocs.reduce((s, a) => s + roundQty(a.qty_taken), 0));
            const fifoDeficitSum = roundQty(pairAllocs.filter(a => a.is_deficit).reduce((s, a) => s + roundQty(a.qty_taken), 0));
            const fifoRemSum = roundQty(pairLayers.reduce((s, l) => s + Math.max(0, roundQty(l.qty_remaining)), 0));
            const fifoNet = allowNegative ? roundQty(fifoRemSum - fifoDeficitSum) : fifoRemSum;

            const openingLayers = pairLayers.filter(l => isOpeningDocNo(l.source_doc_no));
            const openingInFifo = roundQty(openingLayers.reduce((s, l) => s + roundQty(l.qty_in), 0));
            const expectedOpeningQty = roundQty(docSpec.openingQty);
            const openingMismatch = (expectedOpeningQty > 0 && (openingInFifo !== expectedOpeningQty || openingLayers.length !== 1))
                || (expectedOpeningQty === 0 && codesWithSai.has(ck) && openingInFifo > 0);

            const hasLegacyPerakitan = pairAllocs.some(a => normCode(a.out_type) === 'PERAKITAN_ZERO')
                || pairLayers.some(l => normCode(l.source_type) === 'PERAKITAN');

            if (fifoInSum !== docInSum || fifoOutSum !== docOutSum || fifoNet !== docNet || openingMismatch || hasLegacyPerakitan) {
                pairsToRebuild.push({
                    item_code: ck,
                    warehouse_code: wh,
                    hpp_method: getItemHppMethod(ck),
                    fallback_unit_cost: docSpec.fallback_unit_cost,
                    in_events: docSpec.in_events,
                    out_events: docSpec.out_events
                });
            }
        }

        if (pairsToRebuild.length === 0) {
            return { ok: true, rebuilt_pairs: 0, item_codes: [], doc_hpp_map: {} };
        }

        let localRes = null;
        try {
            localRes = await callLocalServerFifo('rebuild-pairs', {
                pairs: pairsToRebuild,
                allow_negative: allowNegative
            });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;

            const docHppMap = {};
            const rebuiltItems = new Set();
            let rebuiltCount = 0;

            for (const pair of pairsToRebuild) {
                const item = pair.item_code;
                const wh = pair.warehouse_code;
                const backupLayers = JSON.parse(JSON.stringify(fifo.stockLayers));
                const backupAllocs = JSON.parse(JSON.stringify(fifo.stockLayerAllocations));
                const backupNextL = fifo.nextLayerId;
                const backupNextA = fifo.nextAllocId;

                try {
                    fifo.stockLayers = (fifo.stockLayers || []).filter(sl =>
                        !((!sl.tenant_id || sl.tenant_id === tid) && normCode(sl.item_code) === item && normWh(sl.warehouse_code) === wh)
                    );
                    fifo.stockLayerAllocations = (fifo.stockLayerAllocations || []).filter(al =>
                        !((!al.tenant_id || al.tenant_id === tid) && normCode(al.item_code) === item && normWh(al.warehouse_code) === wh)
                    );

                    const sortedIns = (pair.in_events || [])
                        .map((ev, idx) => ({ ...ev, idx }))
                        .filter(ev => roundQty(ev.qty_in) > 0)
                        .sort((a, b) => {
                            const ta = Date.parse(a.trx_timestamp) || 0;
                            const tb = Date.parse(b.trx_timestamp) || 0;
                            if (ta !== tb) return ta - tb;
                            const aOpen = isOpeningDocNo(a.source_doc_no) ? 0 : 1;
                            const bOpen = isOpeningDocNo(b.source_doc_no) ? 0 : 1;
                            if (aOpen !== bOpen) return aOpen - bOpen;
                            return a.idx - b.idx;
                        });
                    for (const ev of sortedIns) {
                        fifo.stockLayers.push({
                            id: fifo.nextLayerId++,
                            tenant_id: tid,
                            item_code: item,
                            warehouse_code: wh,
                            source_type: normCode(ev.source_type || 'PEMBELIAN'),
                            source_doc_no: String(ev.source_doc_no || '').trim(),
                            source_detail_id: String(ev.source_detail_id || `${ev.source_doc_no || ''}#${item}`).trim(),
                            trx_timestamp: parseTsIso(ev.trx_timestamp),
                            qty_in: roundQty(ev.qty_in),
                            qty_remaining: roundQty(ev.qty_in),
                            unit_cost: roundCost(ev.unit_cost),
                            created_at: nowWibIso()
                        });
                    }

                    const sortedOuts = (pair.out_events || [])
                        .map((ev, idx) => ({ ...ev, idx }))
                        .filter(ev => roundQty(ev.qty_out) > 0)
                        .sort((a, b) => ((Date.parse(a.trx_timestamp) || 0) - (Date.parse(b.trx_timestamp) || 0)) || (a.idx - b.idx));
                    for (const ev of sortedOuts) {
                        fifo.stockLayerAllocations.push({
                            id: fifo.nextAllocId++,
                            tenant_id: tid,
                            layer_id: null,
                            item_code: item,
                            warehouse_code: wh,
                            out_type: normCode(ev.out_type || 'PENJUALAN'),
                            out_doc_no: String(ev.out_doc_no || '').trim(),
                            out_detail_id: String(ev.out_detail_id || `${ev.out_doc_no || ''}#${item}`).trim(),
                            trx_timestamp: parseTsIso(ev.trx_timestamp),
                            qty_taken: roundQty(ev.qty_out),
                            unit_cost: roundCost(ev.fallback_unit_cost ?? pair.fallback_unit_cost),
                            subtotal_hpp: roundCost(roundQty(ev.qty_out) * roundCost(ev.fallback_unit_cost ?? pair.fallback_unit_cost)),
                            is_deficit: true,
                            created_at: nowWibIso()
                        });
                    }

                    const r = recalculateMirror(item, wh, allowNegative, pair.fallback_unit_cost || 0, pair.hpp_method || getItemHppMethod(item));
                    rebuiltCount++;
                    rebuiltItems.add(item);
                    for (const [dNo, hppVal] of Object.entries(r?.doc_hpp_map || {})) {
                        docHppMap[dNo] = roundCurrency((docHppMap[dNo] || 0) + (Number(hppVal) || 0));
                    }
                } catch (_) {
                    fifo.stockLayers = backupLayers;
                    fifo.stockLayerAllocations = backupAllocs;
                    fifo.nextLayerId = backupNextL;
                    fifo.nextAllocId = backupNextA;
                }
            }
            localRes = { ok: true, rebuilt_pairs: rebuiltCount, item_codes: Array.from(rebuiltItems), doc_hpp_map: docHppMap };
        }

        if (localRes?.doc_hpp_map && Object.keys(localRes.doc_hpp_map).length > 0) {
            applyRecalcDocHppToTransactions(localRes, null);
        }

        return localRes || { ok: true, rebuilt_pairs: 0, item_codes: [], doc_hpp_map: {} };
    }

    async function repairInconsistentLayers(opts = {}) {
        const fifo = ensureFifoState();
        const tid = getTenantId();
        if (!fifo) return { ok: true, repaired_pairs: 0, item_codes: [], doc_hpp_map: {} };
        const allowNegative = opts.allowNegative !== undefined ? Boolean(opts.allowNegative) : getAllowNegativeStock();

        const fallbackCosts = {};
        (global.appState?.items || []).forEach(m => {
            if (m && m.code) fallbackCosts[normCode(m.code)] = roundCost(m.cost || 0);
        });

        let localRes = null;
        const hppMethodsMap = buildHppMethodsMap();
        try {
            localRes = await callLocalServerFifo('repair-inconsistent', {
                allow_negative: allowNegative,
                fallback_costs: fallbackCosts,
                hpp_methods: hppMethodsMap
            });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;

            const layers = (fifo.stockLayers || []).filter(sl => sl && (!sl.tenant_id || sl.tenant_id === tid));
            const allocs = (fifo.stockLayerAllocations || []).filter(al => al && (!al.tenant_id || al.tenant_id === tid));
            const layerIdSet = new Set(layers.map(sl => sl.id));
            const allocByLayerId = new Map();
            const suspectPairs = new Set();

            for (const al of allocs) {
                if (al.is_deficit) {
                    const pk = `${normCode(al.item_code)}::${normWh(al.warehouse_code)}`;
                    const evMs = Date.parse(al.trx_timestamp) || 0;
                    const hasPosBefore = layers.some(sl =>
                        normCode(sl.item_code) === normCode(al.item_code) &&
                        normWh(sl.warehouse_code) === normWh(al.warehouse_code) &&
                        roundQty(sl.qty_remaining) > 0 &&
                        (Date.parse(sl.trx_timestamp) || 0) <= evMs
                    );
                    if (hasPosBefore) suspectPairs.add(pk);
                    continue;
                }
                if (al.layer_id === null || al.layer_id === undefined || !layerIdSet.has(al.layer_id)) {
                    suspectPairs.add(`${normCode(al.item_code)}::${normWh(al.warehouse_code)}`);
                    continue;
                }
                allocByLayerId.set(al.layer_id, roundQty((allocByLayerId.get(al.layer_id) || 0) + roundQty(al.qty_taken)));
            }

            for (const sl of layers) {
                const taken = allocByLayerId.get(sl.id) || 0;
                const expectedRem = roundQty(Math.max(0, roundQty(sl.qty_in) - taken));
                if (roundQty(sl.qty_remaining) !== expectedRem) {
                    suspectPairs.add(`${normCode(sl.item_code)}::${normWh(sl.warehouse_code)}`);
                }
            }

            const docHppMap = {};
            const repairedItems = new Set();
            let repairedCount = 0;
            for (const pair of suspectPairs) {
                const [item, wh] = pair.split('::');
                if (!item) continue;
                const backupLayers = JSON.parse(JSON.stringify(fifo.stockLayers));
                const backupAllocs = JSON.parse(JSON.stringify(fifo.stockLayerAllocations));
                try {
                    const r = recalculateMirror(item, wh, allowNegative, fallbackCosts[item] || 0, hppMethodsMap[item] || getItemHppMethod(item));
                    repairedCount++;
                    repairedItems.add(item);
                    for (const [dNo, hppVal] of Object.entries(r?.doc_hpp_map || {})) {
                        docHppMap[dNo] = roundCurrency((docHppMap[dNo] || 0) + (Number(hppVal) || 0));
                    }
                } catch (_) {
                    fifo.stockLayers = backupLayers;
                    fifo.stockLayerAllocations = backupAllocs;
                }
            }
            localRes = { ok: true, repaired_pairs: repairedCount, item_codes: Array.from(repairedItems), doc_hpp_map: docHppMap };
        }

        if (localRes?.doc_hpp_map && Object.keys(localRes.doc_hpp_map).length > 0) {
            applyRecalcDocHppToTransactions(localRes, null);
        }

        let docReconcileRes = null;
        if (!opts.skipDocReconcile && global.appState && typeof global.appState === 'object') {
            try {
                docReconcileRes = await reconcileFifoAgainstDocuments({ allowNegative });
            } catch (_) {
                docReconcileRes = null;
            }
        }

        const totalRepaired = (Number(localRes?.repaired_pairs) || 0) + (Number(docReconcileRes?.rebuilt_pairs) || 0);
        const mergedItems = Array.from(new Set([...(localRes?.item_codes || []), ...(docReconcileRes?.item_codes || [])]));
        const mergedHpp = { ...(localRes?.doc_hpp_map || {}), ...(docReconcileRes?.doc_hpp_map || {}) };

        return {
            ok: true,
            repaired_pairs: totalRepaired,
            rebuilt_pairs: Number(docReconcileRes?.rebuilt_pairs) || 0,
            item_codes: mergedItems,
            doc_hpp_map: mergedHpp
        };
    }

    async function resetFifoForBookClosing(opts = {}) {
        const fifo = ensureFifoState();
        const tid = getTenantId();
        _hydratedTenants.delete(tid);
        const defaultTs = parseTsIso(opts.trxTimestamp || opts.trx_timestamp || global.appState?.settings?.tanggal_saldo_awal || nowWibIso());
        const rawEntries = Array.isArray(opts.entries) ? opts.entries : [];

        const normalizedEntries = rawEntries.map(e => {
            const code = normCode(e?.code || e?.item_code);
            if (!code) return null;
            const master = getMasterItem(code);
            const wh = normWh(e?.warehouse || e?.warehouse_code || DEFAULT_WH);
            const unitCode = e?.unit || master?.unit || 'PCS';
            const qty = e?.isBaseQty ? roundQty(e?.qty ?? e?.qty_in) : toBaseQty(e?.qty ?? e?.qty_in, unitCode, master);
            if (qty <= 0) return null;
            const rawCost = Number(e?.unitCost ?? e?.cost ?? e?.unit_cost ?? master?.cost) || 0;
            const unitCost = e?.isBaseUnitCost ? roundCost(rawCost) : roundCost(rawCost / Math.max(1, getUnitConversionFactor(master, unitCode)));
            return {
                item_code: code,
                warehouse_code: wh,
                qty,
                unit_cost: unitCost,
                trx_timestamp: parseTsIso(e?.trxTimestamp || e?.trx_timestamp || defaultTs)
            };
        }).filter(Boolean);

        let localRes = null;
        try {
            localRes = await callLocalServerFifo('reset-opening', {
                entries: normalizedEntries,
                trx_timestamp: defaultTs
            });
            await refreshMirrorFromLocalServer({ allowEmpty: true });
        } catch (_) {
            if (fifo) {
                fifo.stockLayers = (fifo.stockLayers || []).filter(sl => sl.tenant_id && sl.tenant_id !== tid);
                fifo.stockLayerAllocations = (fifo.stockLayerAllocations || []).filter(al => al.tenant_id && al.tenant_id !== tid);
                fifo.pendingSyncOps = [];

                const aggMap = new Map();
                for (const d of normalizedEntries) {
                    const pk = `${d.item_code}::${d.warehouse_code}`;
                    const ex = aggMap.get(pk);
                    if (!ex) aggMap.set(pk, { ...d });
                    else {
                        const sub = ex.qty * ex.unit_cost + d.qty * d.unit_cost;
                        ex.qty = roundQty(ex.qty + d.qty);
                        ex.unit_cost = ex.qty > 0 ? roundCost(sub / ex.qty) : d.unit_cost;
                    }
                }
                let createdCount = 0;
                for (const d of aggMap.values()) {
                    fifo.stockLayers.push({
                        id: fifo.nextLayerId++,
                        tenant_id: tid,
                        item_code: d.item_code,
                        warehouse_code: d.warehouse_code,
                        source_type: 'SALDO_AWAL',
                        source_doc_no: 'SALDO-AWAL',
                        source_detail_id: `SALDO-AWAL#${d.warehouse_code}#${d.item_code}`,
                        trx_timestamp: d.trx_timestamp,
                        qty_in: d.qty,
                        qty_remaining: d.qty,
                        unit_cost: d.unit_cost,
                        created_at: nowWibIso()
                    });
                    createdCount++;
                }
                localRes = { ok: true, created_count: createdCount };
            }
        }
        return localRes || { ok: true, created_count: 0 };
    }

    async function renameItemCode(oldCodeRaw, newCodeRaw) {
        const oldCode = normCode(oldCodeRaw);
        const newCode = normCode(newCodeRaw);
        if (!oldCode || !newCode || oldCode === newCode) {
            return { ok: true, updated_layers: 0, updated_allocs: 0 };
        }
        const fifo = ensureFifoState();
        const tid = getTenantId();
        let res = null;
        try {
            res = await callLocalServerFifo('rename-item', {
                old_code: oldCode,
                new_code: newCode
            });
            await refreshMirrorFromLocalServer();
        } catch (_) {}

        let updatedLayers = Number(res?.updated_layers) || 0;
        let updatedAllocs = Number(res?.updated_allocs) || 0;

        if (fifo) {
            for (const sl of (fifo.stockLayers || [])) {
                if (!sl || (sl.tenant_id && sl.tenant_id !== tid)) continue;
                if (normCode(sl.item_code) !== oldCode) continue;
                sl.item_code = newCode;
                const wh = normWh(sl.warehouse_code);
                const docUpper = String(sl.source_doc_no || '').trim().toUpperCase();
                const detStr = String(sl.source_detail_id || '').trim();
                if (docUpper === 'SALDO-AWAL' || detStr.toUpperCase().startsWith('SALDO-AWAL#')) {
                    sl.source_detail_id = `SALDO-AWAL#${wh}#${newCode}`;
                } else if (detStr.toUpperCase().endsWith(`#${oldCode}`)) {
                    sl.source_detail_id = detStr.slice(0, detStr.length - oldCode.length) + newCode;
                }
                if (!res) updatedLayers++;
            }
            for (const al of (fifo.stockLayerAllocations || [])) {
                if (!al || (al.tenant_id && al.tenant_id !== tid)) continue;
                if (normCode(al.item_code) !== oldCode) continue;
                al.item_code = newCode;
                if (!res) updatedAllocs++;
            }
            for (const op of (fifo.pendingSyncOps || [])) {
                if (!op || !op.payload || typeof op.payload !== 'object') continue;
                if (op.payload.p_item_code && normCode(op.payload.p_item_code) === oldCode) {
                    op.payload.p_item_code = newCode;
                }
            }
        }

        return { ok: true, updated_layers: updatedLayers, updated_allocs: updatedAllocs };
    }

    global.FifoEngine = {
        ensureFifoState,
        getTenantId,
        getWarehouseCode: normWh,
        getAllowNegativeStock,
        isExemptItem,
        normItemType,
        getItemHppMethod,
        normHppMethod,
        formatInsufficientStockMessage,
        estimateBatchCostForSale,
        getUnitConversionFactor,
        toBaseQty,
        calcBaseUnitCost,
        getAvailableLayerStock,
        getAccountingPeriods,
        isPeriodClosed,
        assertPeriodOpen,
        getLayerUsageForDoc,
        hasItemHistoryInFifo,
        getLastPurchaseUnitCost,
        createStockLayer,
        consumeFifo,
        reverseFifoDoc,
        reconcileInDocLayers,
        reconcileSaldoAwalLayers,
        deduplicateOpeningLayers,
        reconcileFifoAgainstDocuments,
        repairInconsistentLayers,
        resetFifoForBookClosing,
        recalculateItemFifo,
        recalculateAllItemsFifo,
        flushPendingSyncOps,
        migrateExistingStockToFifo,
        setAccountingPeriodStatus,
        refreshMirrorFromLocalServer,
        createFifoSnapshot,
        restoreFifoSnapshot,
        discardFifoSnapshot,
        isOpeningDocNo,
        isInitialMasterLayer,
        collectItemsWithMutationHistory,
        buildInitialMasterLayersFromAppState,
        renameItemCode
    };
})(window);


