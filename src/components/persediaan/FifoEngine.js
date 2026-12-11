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
        return Boolean(global.appState?.settings?.allowNegativeStock);
    }

    function getMasterItem(code) {
        const ck = normCode(code);
        if (!ck) return null;
        return (global.appState?.items || []).find(i => normCode(i?.code) === ck) || null;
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

    function parseTsIso(raw) {
        if (!raw) return new Date().toISOString();
        const d = new Date(raw);
        return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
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
        const ta = Date.parse(a.trx_timestamp) || 0;
        const tb = Date.parse(b.trx_timestamp) || 0;
        if (ta !== tb) return ta - tb;
        return (Number(a.id) || 0) - (Number(b.id) || 0);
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

    async function callLocalServerFifo(endpoint, payload, method = 'POST') {
        const tid = getTenantId();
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

    async function refreshMirrorFromLocalServer() {
        try {
            const data = await callLocalServerFifo('state', null, 'GET');
            if (data && data.ok) {
                const fifo = ensureFifoState();
                if (fifo) {
                    fifo.stockLayers = Array.isArray(data.stock_layers) ? data.stock_layers : [];
                    fifo.stockLayerAllocations = Array.isArray(data.stock_layer_allocations) ? data.stock_layer_allocations : [];
                    fifo.accountingPeriods = Array.isArray(data.accounting_periods) ? data.accounting_periods : [];
                    fifo.nextLayerId = fifo.stockLayers.reduce((m, x) => Math.max(m, (Number(x?.id) || 0) + 1), 1);
                    fifo.nextAllocId = fifo.stockLayerAllocations.reduce((m, x) => Math.max(m, (Number(x?.id) || 0) + 1), 1);
                    fifo.nextPeriodId = fifo.accountingPeriods.reduce((m, x) => Math.max(m, (Number(x?.id) || 0) + 1), 1);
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
            created_at: new Date().toISOString()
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
            recalcRes = recalculateMirror(item, wh, Boolean(params.allow_negative), unitCost);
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
        const ts = parseTsIso(params.trx_timestamp);
        const tsMs = Date.parse(ts) || 0;
        const qtyReq = roundQty(params.qty_out);
        const allowNegative = Boolean(params.allow_negative);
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
                (Date.parse(sl.trx_timestamp) || 0) <= tsMs
            )
            .sort(sortLayersChronologically);

        const totalAvail = roundQty(candidates.reduce((s, l) => s + roundQty(l.qty_remaining), 0));
        if (totalAvail < qtyReq && !allowNegative) {
            const err = new Error(`Stok Item ${item} di gudang ${wh} tidak mencukupi! Tersedia: ${totalAvail}, Diminta: ${qtyReq}.`);
            err.code = 'P0001';
            err.isFifoRuleError = true;
            throw err;
        }

        let need = qtyReq;
        let totalHpp = 0;
        let deficitQty = 0;
        const allocations = [];

        for (const layer of candidates) {
            if (need <= 0) break;
            const take = roundQty(Math.min(need, layer.qty_remaining));
            const sub = roundCost(take * layer.unit_cost);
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
                unit_cost: roundCost(layer.unit_cost),
                subtotal_hpp: sub,
                is_deficit: false,
                created_at: new Date().toISOString()
            };
            fifo.stockLayerAllocations.push(alloc);
            allocations.push({
                allocation_id: alloc.id,
                layer_id: layer.id,
                source_doc_no: layer.source_doc_no,
                qty_taken: take,
                unit_cost: roundCost(layer.unit_cost),
                subtotal_hpp: sub,
                is_deficit: false
            });
            totalHpp += sub;
            need = roundQty(need - take);
        }

        if (need > 0) {
            deficitQty = need;
            const sub = roundCost(deficitQty * fallbackCost);
            const alloc = {
                id: fifo.nextAllocId++,
                tenant_id: tid,
                layer_id: null,
                item_code: item,
                warehouse_code: wh,
                out_type: outType,
                out_doc_no: outDocNo,
                out_detail_id: outDetailId,
                trx_timestamp: ts,
                qty_taken: deficitQty,
                unit_cost: fallbackCost,
                subtotal_hpp: sub,
                is_deficit: true,
                created_at: new Date().toISOString()
            };
            fifo.stockLayerAllocations.push(alloc);
            allocations.push({
                allocation_id: alloc.id,
                layer_id: null,
                source_doc_no: null,
                qty_taken: deficitQty,
                unit_cost: fallbackCost,
                subtotal_hpp: sub,
                is_deficit: true
            });
            totalHpp += sub;
        }

        const hasNewerOut = fifo.stockLayerAllocations.some(a =>
            (!a.tenant_id || a.tenant_id === tid) &&
            normCode(a.item_code) === item &&
            normWh(a.warehouse_code) === wh &&
            (Date.parse(a.trx_timestamp) || 0) > tsMs
        );
        if (hasNewerOut) {
            recalculateMirror(item, wh, allowNegative, fallbackCost);
        }

        return {
            ok: true,
            tenant_id: tid,
            item_code: item,
            warehouse_code: wh,
            out_doc_no: outDocNo,
            out_detail_id: outDetailId,
            total_qty: qtyReq,
            total_hpp: roundCurrency(totalHpp),
            avg_unit_cost: qtyReq > 0 ? roundCost(totalHpp / qtyReq) : 0,
            deficit_qty: deficitQty,
            allocations
        };
    }

    function recalculateMirror(itemCode, warehouseCode, allowNegative = false, fallbackUnitCost = 0) {
        const fifo = ensureFifoState();
        if (!fifo) return null;
        const tid = getTenantId();
        const item = normCode(itemCode);
        const wh = normWh(warehouseCode);
        const fallbackCost = roundCost(fallbackUnitCost);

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
                    if (Date.parse(a.trx_timestamp) < Date.parse(ex.trx_timestamp)) ex.trx_timestamp = a.trx_timestamp;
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
            const ta = Date.parse(a.trx_timestamp) || 0;
            const tb = Date.parse(b.trx_timestamp) || 0;
            if (ta !== tb) return ta - tb;
            const dCmp = String(a.out_doc_no || '').localeCompare(String(b.out_doc_no || ''));
            return dCmp !== 0 ? dCmp : String(a.out_detail_id || '').localeCompare(String(b.out_detail_id || ''));
        });

        const newAllocs = [];
        const docHppMap = {};
        let deficitEvents = 0;

        for (const ev of outEvents) {
            let need = roundQty(ev.qty_needed);
            let evHpp = 0;
            const evTsMs = Date.parse(ev.trx_timestamp) || 0;

            for (const layer of itemLayers) {
                if (need <= 0) break;
                if (roundQty(layer.qty_remaining) <= 0) continue;
                if ((Date.parse(layer.trx_timestamp) || 0) > evTsMs) continue;

                const take = roundQty(Math.min(need, layer.qty_remaining));
                const sub = roundCost(take * layer.unit_cost);
                layer.qty_remaining = roundQty(layer.qty_remaining - take);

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
                    unit_cost: roundCost(layer.unit_cost),
                    subtotal_hpp: sub,
                    is_deficit: false,
                    created_at: new Date().toISOString()
                });
                need = roundQty(need - take);
                evHpp += sub;
            }

            if (need > 0) {
                if (!allowNegative) {
                    const err = new Error(`Rekalkulasi FIFO gagal untuk item ${item} gudang ${wh} dokumen ${ev.out_doc_no}: stok tidak mencukupi (kurang ${need}).`);
                    err.code = 'P0001';
                    err.isFifoRuleError = true;
                    throw err;
                }
                const effCost = roundCost(fallbackCost || ev.fallback_cost || 0);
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
                    is_deficit: true,
                    created_at: new Date().toISOString()
                });
                deficitEvents++;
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
            replayed_events: outEvents.length,
            deficit_events: deficitEvents,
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
                        layer_id: a.layer_id,
                        qty_taken: a.qty_taken,
                        unit_cost: a.unit_cost,
                        subtotal_hpp: a.subtotal_hpp,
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
     */
    function getAvailableLayerStock(itemCode, warehouseCode, upToIso = null) {
        const fifo = ensureFifoState();
        const ck = normCode(itemCode);
        const wh = normWh(warehouseCode);
        const tid = getTenantId();
        const master = getMasterItem(ck);
        const masterStock = master ? (Number(master.stock) || 0) : 0;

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
        const limitMs = upToIso ? Date.parse(upToIso) : Infinity;
        return roundQty(allItemLayers.reduce((s, sl) => {
            const slMs = Date.parse(sl.trx_timestamp) || 0;
            if (Number.isFinite(limitMs) && slMs > limitMs) return s;
            return s + Math.max(0, Number(sl.qty_remaining) || 0);
        }, 0));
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
            allow_negative: opts.allowNegative !== undefined ? Boolean(opts.allowNegative) : getAllowNegativeStock()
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
                    if (fifo) fifo.pendingSyncOps.push({ op: 'create_layer', payload, at: new Date().toISOString() });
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

        const allowNegative = opts.allowNegative !== undefined ? Boolean(opts.allowNegative) : getAllowNegativeStock();
        const fallbackCost = roundCost(opts.fallbackUnitCost ?? opts.fallback_unit_cost ?? master?.cost ?? 0);

        const payload = {
            tenant_id: tid,
            item_code: item,
            warehouse_code: wh,
            out_type: normCode(opts.outType || opts.out_type || 'PENJUALAN'),
            out_doc_no: String(opts.outDocNo || opts.out_doc_no || '').trim(),
            out_detail_id: String(opts.outDetailId || opts.out_detail_id || `${opts.outDocNo || ''}#${item}`).trim(),
            trx_timestamp: parseTsIso(opts.trxTimestamp || opts.trx_timestamp),
            qty_out: qtyOut,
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
                    p_allow_negative: payload.allow_negative,
                    p_fallback_unit_cost: payload.fallback_unit_cost
                });
            } catch (e) {
                const info = classifyError(e);
                if (info.isRule) throw e;
                if (!info.isMissingRpc) {
                    const fifo = ensureFifoState();
                    if (fifo) fifo.pendingSyncOps.push({ op: 'consume', payload, at: new Date().toISOString() });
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
                    if (fifo) fifo.pendingSyncOps.push({ op: 'reverse_doc', payload: { doc_no: cleanDoc, doc_direction: dir }, at: new Date().toISOString() });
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
        const allowNegative = getAllowNegativeStock();
        const fallbackCost = roundCost(fallbackUnitCost ?? master?.cost ?? 0);

        let remoteRes = null;
        if (isSupabaseOnlineMode()) {
            try {
                remoteRes = await callSupabaseRpc('rpc_recalculate_item_fifo', {
                    p_tenant_id: tid,
                    p_item_code: item,
                    p_warehouse_code: wh,
                    p_allow_negative: allowNegative,
                    p_fallback_unit_cost: fallbackCost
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
                fallback_unit_cost: fallbackCost
            });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;
            localRes = recalculateMirror(item, wh, allowNegative, fallbackCost);
        }

        const effective = remoteRes || localRes;
        if (effective) applyRecalcDocHppToTransactions(effective, item);
        return effective;
    }

    function isOpeningDocNo(docNo) {
        const d = String(docNo || '').trim().toUpperCase();
        return d === 'SALDO-AWAL' || d === 'MIGRASI-SALDO-AWAL';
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

            // Sinkronkan state FIFO dari server lokal dulu bila tersedia
            if (!opts.skipServerPull) {
                await refreshMirrorFromLocalServer();
            }

            const tid = getTenantId();
            const defaultTs = parseTsIso(opts.defaultTimestamp || app.settings?.tanggal_saldo_awal || new Date().toISOString());
            const existingSet = new Set(
                (fifo.stockLayers || [])
                    .filter(sl => !sl.tenant_id || sl.tenant_id === tid)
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

            // Buat layer SALDO-AWAL resmi bagi saldoAwalItems yang belum memiliki layer apapun
            const missingSaiEntries = [];
            for (const [pk, sai] of saiByPair.entries()) {
                if (sai.qty > 0 && !existingSet.has(pk)) {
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
                if (!fifo.migratedAt) fifo.migratedAt = new Date().toISOString();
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
                        created_at: new Date().toISOString()
                    });
                    existingSet.add(`${c.item_code}::${c.warehouse_code}`);
                    migratedCount++;
                }
                localRes = { ok: true, migrated_count: migratedCount, skipped_count: app.items.length - migratedCount };
            }

            fifo.migratedAt = new Date().toISOString();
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
                    closed_at: closed ? new Date().toISOString() : null,
                    closed_by: closed ? closedBy : null
                };
                fifo.accountingPeriods.push(rec);
            } else {
                rec.is_closed = closed;
                rec.closed_at = closed ? new Date().toISOString() : null;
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
                    closed_at: closed ? new Date().toISOString() : null,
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
        const recalcPairs = new Set();

        if (isSupabaseOnlineMode() && Array.isArray(fifo.pendingSyncOps) && fifo.pendingSyncOps.length > 0) {
            const tid = getTenantId();
            const remaining = [];
            for (let i = 0; i < fifo.pendingSyncOps.length; i++) {
                const entry = fifo.pendingSyncOps[i];
                if (!entry || !entry.op) continue;
                try {
                    const p = entry.payload || {};
                    if (entry.op === 'create_layer') {
                        await callSupabaseRpc('rpc_create_stock_layer', {
                            p_tenant_id: p.tenant_id || tid,
                            p_item_code: p.item_code,
                            p_warehouse_code: p.warehouse_code,
                            p_source_type: p.source_type,
                            p_source_doc_no: p.source_doc_no,
                            p_source_detail_id: p.source_detail_id,
                            p_trx_timestamp: p.trx_timestamp,
                            p_qty_in: p.qty_in,
                            p_unit_cost: p.unit_cost,
                            p_allow_negative: p.allow_negative
                        });
                        recalcPairs.add(`${normCode(p.item_code)}::${normWh(p.warehouse_code)}`);
                    } else if (entry.op === 'consume') {
                        await callSupabaseRpc('rpc_consume_fifo', {
                            p_tenant_id: p.tenant_id || tid,
                            p_item_code: p.item_code,
                            p_warehouse_code: p.warehouse_code,
                            p_out_type: p.out_type,
                            p_out_doc_no: p.out_doc_no,
                            p_out_detail_id: p.out_detail_id,
                            p_trx_timestamp: p.trx_timestamp,
                            p_qty_out: p.qty_out,
                            p_allow_negative: p.allow_negative,
                            p_fallback_unit_cost: p.fallback_unit_cost
                        });
                        recalcPairs.add(`${normCode(p.item_code)}::${normWh(p.warehouse_code)}`);
                    } else if (entry.op === 'reverse_doc') {
                        await callSupabaseRpc('rpc_reverse_fifo_doc', {
                            p_tenant_id: tid,
                            p_doc_no: p.doc_no,
                            p_doc_direction: p.doc_direction || 'BOTH'
                        });
                    }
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
        }

        try {
            const url = (global.appState?.settings?.supabaseUrl || '').trim();
            const key = (global.appState?.settings?.supabaseKey || '').trim();
            const serverRes = await callLocalServerFifo('sync-supabase', {
                supabaseUrl: url || undefined,
                supabaseKey: key || undefined,
                allowNegative: getAllowNegativeStock()
            });
            if (serverRes && serverRes.flushed_count) {
                flushed += Number(serverRes.flushed_count) || 0;
            }
        } catch (_) {}

        let recalculated = 0;
        for (const pair of recalcPairs) {
            const [item, wh] = pair.split('::');
            if (!item) continue;
            try {
                await recalculateItemFifo(item, wh);
                recalculated++;
            } catch (_) {}
        }

        return { ok: true, flushed, recalculated };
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
                    const ts = `${s}T${pad(Math.min(23, Number(m[1]) || 0))}:${pad(Math.min(59, Number(m[2]) || 0))}:${pad(Math.min(59, Number(m[3]) || 0))}`;
                    const d = new Date(ts);
                    if (!Number.isNaN(d.getTime())) return d.toISOString();
                }
            }
            const d = new Date(s);
            return Number.isNaN(d.getTime()) ? null : d.toISOString();
        };
        (app.purchaseRecords || []).forEach(p => {
            if (!p || !p.id) return;
            const iso = combineRec(p.date, p.time);
            if (iso) map[String(p.id).trim()] = iso;
        });
        (app.transactions || []).forEach(t => {
            if (!t || !t.id || t.module !== 'POS') return;
            const iso = combineRec(t.date, t.time);
            if (iso) map[String(t.id).trim()] = iso;
        });
        return map;
    }

    async function recalculateAllItemsFifo(warehouseCode = 'ALL') {
        const fifo = ensureFifoState();
        if (!fifo) return { ok: false, error: 'State FIFO tidak tersedia.' };
        const tid = getTenantId();
        const whFilterRaw = String(warehouseCode || 'ALL').trim().toUpperCase();
        const isAll = !whFilterRaw || whFilterRaw === 'ALL' || whFilterRaw === 'SEMUA';
        const allowNegative = getAllowNegativeStock();

        try { await flushPendingSyncOps(); } catch (_) {}

        const docTimestamps = buildDocTimestampMapFromAppState();
        const pairSet = new Set();
        const fallbackCosts = {};
        (fifo.stockLayers || []).forEach(sl => {
            if (sl.tenant_id && sl.tenant_id !== tid) return;
            const dk = String(sl.source_doc_no || '').trim();
            if (dk && docTimestamps[dk]) sl.trx_timestamp = parseTsIso(docTimestamps[dk]);
            const item = normCode(sl.item_code);
            const wh = normWh(sl.warehouse_code);
            if (!item || (!isAll && wh !== whFilterRaw)) return;
            pairSet.add(`${item}::${wh}`);
            if (fallbackCosts[item] === undefined) {
                const m = getMasterItem(item);
                fallbackCosts[item] = roundCost(m?.cost || 0);
            }
        });
        (fifo.stockLayerAllocations || []).forEach(al => {
            if (al.tenant_id && al.tenant_id !== tid) return;
            const dk = String(al.out_doc_no || '').trim();
            if (dk && docTimestamps[dk]) al.trx_timestamp = parseTsIso(docTimestamps[dk]);
            const item = normCode(al.item_code);
            const wh = normWh(al.warehouse_code);
            if (!item || (!isAll && wh !== whFilterRaw)) return;
            pairSet.add(`${item}::${wh}`);
            if (fallbackCosts[item] === undefined) {
                const m = getMasterItem(item);
                fallbackCosts[item] = roundCost(m?.cost || 0);
            }
        });

        let localRes = null;
        try {
            localRes = await callLocalServerFifo('recalculate-all', {
                warehouse_code: isAll ? 'ALL' : whFilterRaw,
                allow_negative: allowNegative,
                fallback_costs: fallbackCosts,
                doc_timestamps: docTimestamps
            });
            await refreshMirrorFromLocalServer();
        } catch (_) {
            const combinedHpp = {};
            let deficitEvents = 0;
            let recalculatedPairs = 0;
            for (const pair of pairSet) {
                const [item, wh] = pair.split('::');
                try {
                    const r = recalculateMirror(item, wh, allowNegative, fallbackCosts[item] || 0);
                    if (r) {
                        recalculatedPairs++;
                        deficitEvents += Number(r.deficit_events) || 0;
                        for (const [docNo, v] of Object.entries(r.doc_hpp_map || {})) {
                            combinedHpp[docNo] = roundCurrency((combinedHpp[docNo] || 0) + (Number(v) || 0));
                        }
                    }
                } catch (_) {}
            }
            localRes = {
                ok: true,
                recalculated_pairs: recalculatedPairs,
                deficit_events: deficitEvents,
                doc_hpp_map: combinedHpp
            };
        }

        if (isSupabaseOnlineMode()) {
            for (const pair of pairSet) {
                const [item, wh] = pair.split('::');
                try {
                    await callSupabaseRpc('rpc_recalculate_item_fifo', {
                        p_tenant_id: tid,
                        p_item_code: item,
                        p_warehouse_code: wh,
                        p_allow_negative: allowNegative,
                        p_fallback_unit_cost: fallbackCosts[item] || 0
                    });
                } catch (_) {}
            }
        }

        if (localRes && localRes.doc_hpp_map) {
            applyRecalcDocHppToTransactions(localRes, null);
        }

        return {
            ok: true,
            recalculatedPairs: Number(localRes?.recalculated_pairs) || pairSet.size,
            itemCount: pairSet.size,
            deficitEvents: Number(localRes?.deficit_events) || 0,
            docHppMap: localRes?.doc_hpp_map || {}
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
        try {
            localRes = await callLocalServerFifo('reconcile-in', {
                doc_no: docNo,
                warehouse_code: wh,
                source_type: sourceType,
                trx_timestamp: trxTs,
                allow_negative: allowNegative,
                items
            });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;
            // Fallback mirror update
            const recalcPairs = new Set();
            const kept = [];
            for (const sl of (fifo.stockLayers || [])) {
                if ((sl.tenant_id && sl.tenant_id !== tid) || sl.source_doc_no !== docNo) {
                    kept.push(sl);
                    continue;
                }
                const ck = normCode(sl.item_code);
                const cons = roundQty(Math.max(0, roundQty(sl.qty_in) - roundQty(sl.qty_remaining)));
                if (cons > 0) {
                    const d = desiredMap.get(ck);
                    if (d) {
                        const prevTsMs = Date.parse(sl.trx_timestamp) || 0;
                        const nextTsMs = Date.parse(trxTs) || 0;
                        const prevCost = roundCost(sl.unit_cost);
                        const nextCost = roundCost(d.unit_cost);
                        if (d.qty_in !== roundQty(sl.qty_in) || prevTsMs !== nextTsMs || prevCost !== nextCost) {
                            sl.qty_in = d.qty_in;
                            sl.qty_remaining = roundQty(Math.max(0, d.qty_in - cons));
                            sl.trx_timestamp = trxTs;
                            sl.unit_cost = nextCost;
                            recalcPairs.add(`${ck}::${normWh(sl.warehouse_code)}`);
                        }
                        desiredMap.delete(ck);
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
                    created_at: new Date().toISOString()
                });
                recalcPairs.add(`${ck}::${wh}`);
            }
            const docHppMap = {};
            for (const pair of recalcPairs) {
                const [item, w] = pair.split('::');
                const r = recalculateMirror(item, w, allowNegative, 0);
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
        const defaultTs = parseTsIso(opts.trxTimestamp || opts.trx_timestamp || global.appState?.settings?.tanggal_saldo_awal || new Date().toISOString());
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
        try {
            localRes = await callLocalServerFifo('reconcile-opening', {
                entries: normalizedEntries,
                removed_pairs: normRemoved,
                trx_timestamp: defaultTs,
                allow_negative: allowNegative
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
                        created_at: new Date().toISOString()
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
                const r = recalculateMirror(item, wh, allowNegative, d?.unit_cost || 0);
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
                        p_fallback_unit_cost: d.unit_cost || 0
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
        try {
            localRes = await callLocalServerFifo('deduplicate-opening', {
                saldo_awal_items: saiList,
                allow_negative: allowNegative,
                default_timestamp: defaultTs
            });
            await refreshMirrorFromLocalServer();
        } catch (e) {
            const info = classifyError(e);
            if (info.isRule) throw e;

            if (!fifo) return { ok: true, deduped_count: 0, fixed_items: [], doc_hpp_map: {} };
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
                    for (const l of sorted) removeLayerIds.add(l.id);
                } else {
                    primary.source_type = 'SALDO_AWAL';
                    primary.source_doc_no = 'SALDO-AWAL';
                    primary.source_detail_id = `SALDO-AWAL#${normWh(primary.warehouse_code)}#${normCode(primary.item_code)}`;
                    primary.trx_timestamp = targetTs;
                    primary.qty_in = targetQty;
                    primary.qty_remaining = targetQty;
                    primary.unit_cost = targetCost;
                    for (let i = 1; i < sorted.length; i++) removeLayerIds.add(sorted[i].id);
                }

                dedupedCount++;
                recalcPairs.add(pk);
                fixedItems.push({
                    item_code: normCode(primary.item_code),
                    warehouse_code: normWh(primary.warehouse_code),
                    qty_in: targetQty,
                    had_both: hasMigrasi && hasSa,
                    layer_count_before: layers.length
                });
            }

            if (dedupedCount > 0) {
                if (removeLayerIds.size > 0) {
                    fifo.stockLayers = (fifo.stockLayers || []).filter(sl => !removeLayerIds.has(sl.id));
                }
                const docHppMap = {};
                for (const pk of recalcPairs) {
                    const [item, wh] = pk.split('::');
                    const sai = saiMap.get(pk);
                    const r = recalculateMirror(item, wh, allowNegative, sai?.cost || 0);
                    if (r && r.doc_hpp_map) {
                        for (const [docNo, hppVal] of Object.entries(r.doc_hpp_map)) {
                            docHppMap[docNo] = roundCurrency((docHppMap[docNo] || 0) + (Number(hppVal) || 0));
                        }
                    }
                }
                localRes = { ok: true, deduped_count: dedupedCount, fixed_items: fixedItems, doc_hpp_map: docHppMap };
            } else {
                localRes = { ok: true, deduped_count: 0, fixed_items: [], doc_hpp_map: {} };
            }
        }

        if (localRes?.doc_hpp_map && Object.keys(localRes.doc_hpp_map).length > 0) {
            applyRecalcDocHppToTransactions(localRes, null);
        }

        return localRes || { ok: true, deduped_count: 0, fixed_items: [], doc_hpp_map: {} };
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
        try {
            localRes = await callLocalServerFifo('repair-inconsistent', {
                allow_negative: allowNegative,
                fallback_costs: fallbackCosts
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
                    const r = recalculateMirror(item, wh, allowNegative, fallbackCosts[item] || 0);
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

        return localRes || { ok: true, repaired_pairs: 0, item_codes: [], doc_hpp_map: {} };
    }

    async function resetFifoForBookClosing(opts = {}) {
        const fifo = ensureFifoState();
        const tid = getTenantId();
        const defaultTs = parseTsIso(opts.trxTimestamp || opts.trx_timestamp || global.appState?.settings?.tanggal_saldo_awal || new Date().toISOString());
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
            await refreshMirrorFromLocalServer();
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
                        created_at: new Date().toISOString()
                    });
                    createdCount++;
                }
                localRes = { ok: true, created_count: createdCount };
            }
        }
        return localRes || { ok: true, created_count: 0 };
    }

    global.FifoEngine = {
        ensureFifoState,
        getTenantId,
        getWarehouseCode: normWh,
        getAllowNegativeStock,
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
        discardFifoSnapshot
    };
})(window);

