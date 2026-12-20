/**
 * CascadeEngine - Orchestrator Cascade Update & Replay Kronologis ala IPOS 5
 * Memanggil fungsi FIFO existing secara berurutan (tanpa mengubah rumus inti FIFO/HPP/Jurnal),
 * dilengkapi In-Memory Snapshot, Rollback Otomatis jika stok < 0, dan Modal Progress Bar.
 */
(function (global) {
    'use strict';

    const MODAL_ID = 'cascade-progress-modal';
    let _cascadeRunning = false;

    function normCode(raw) {
        return String(raw || '').trim().toUpperCase();
    }

    function normWh(raw) {
        const def = typeof global.getActiveLocationCode === 'function' ? global.getActiveLocationCode() : 'UTM';
        return String(raw || def || 'UTM').trim().toUpperCase() || 'UTM';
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

    function combineRecordIso(rawDate, rawTime) {
        if (!rawDate) return new Date().toISOString();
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
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
            const d = new Date(`${s}T00:00:00`);
            if (!Number.isNaN(d.getTime())) return d.toISOString();
        }
        const d = new Date(s);
        return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
    }

    function nextPaintFrame() {
        return new Promise(resolve => {
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => setTimeout(resolve, 12));
            } else {
                setTimeout(resolve, 16);
            }
        });
    }

    function ensureProgressModal() {
        let el = document.getElementById(MODAL_ID);
        if (el) return el;

        el = document.createElement('div');
        el.id = MODAL_ID;
        el.className = 'fixed inset-0 z-[9999] hidden items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-4';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.setAttribute('aria-labelledby', 'cascade-modal-title');
        el.innerHTML = `
            <div class="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
                <div class="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                    <h3 id="cascade-modal-title" class="text-sm font-bold text-slate-900 tracking-tight">
                        Proses Hitung Ulang FIFO &amp; Jurnal
                    </h3>
                    <span class="text-xs font-medium text-slate-500 whitespace-nowrap">IPOS Auto Update</span>
                </div>
                <div class="p-5 space-y-3.5">
                    <div id="cascade-progress-doc" class="text-sm font-semibold text-slate-900 font-mono tabular-nums truncate">
                        Update Transaksi: Menyiapkan...
                    </div>
                    <div class="w-full h-3 bg-slate-200 rounded-sm overflow-hidden border border-slate-300/70">
                        <div id="cascade-progress-bar" class="h-full bg-[#18492b] transition-[width] duration-150 ease-out" style="width: 0%;"></div>
                    </div>
                    <div class="flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
                        <span id="cascade-progress-count">Menyiapkan data...</span>
                        <span id="cascade-progress-pct" class="font-bold text-slate-800">0%</span>
                    </div>
                    <p id="cascade-progress-hint" class="text-[11px] text-slate-500 leading-relaxed">
                        Sedang menghitung ulang alokasi FIFO, HPP, kartu stok, saldo akun, dan jurnal akuntansi secara kronologis. Mohon tunggu hingga selesai.
                    </p>
                </div>
            </div>
        `;
        document.body.appendChild(el);
        return el;
    }

    function showProgressModal(docText, current, total, hintText) {
        const el = ensureProgressModal();
        el.classList.remove('hidden');
        el.classList.add('flex');

        const docEl = document.getElementById('cascade-progress-doc');
        const barEl = document.getElementById('cascade-progress-bar');
        const countEl = document.getElementById('cascade-progress-count');
        const pctEl = document.getElementById('cascade-progress-pct');
        const hintEl = document.getElementById('cascade-progress-hint');

        const safeTotal = Math.max(1, Number(total) || 1);
        const safeCur = Math.max(0, Math.min(safeTotal, Number(current) || 0));
        const pct = total > 0 ? Math.round((safeCur / safeTotal) * 100) : 100;

        if (docEl) docEl.textContent = docText || 'Update Transaksi: ...';
        if (barEl) barEl.style.width = `${pct}%`;
        if (countEl) {
            countEl.textContent = total > 0
                ? `Memproses ${safeCur} dari ${safeTotal} transaksi`
                : 'Memperbarui dokumen & saldo';
        }
        if (pctEl) pctEl.textContent = `${pct}%`;
        if (hintEl && hintText) hintEl.textContent = hintText;
    }

    function hideProgressModal() {
        const el = document.getElementById(MODAL_ID);
        if (!el) return;
        el.classList.add('hidden');
        el.classList.remove('flex');
    }

    function restoreAppStateInPlace(snapshotObj) {
        const app = global.appState;
        if (!app || !snapshotObj) return;
        for (const key of Object.keys(app)) {
            if (!(key in snapshotObj)) {
                delete app[key];
            }
        }
        for (const [key, val] of Object.entries(snapshotObj)) {
            app[key] = val;
        }
    }

    function showAlert(title, message, type = 'warning') {
        if (typeof global.showIposDialog === 'function') {
            global.showIposDialog({ type, title, message });
        } else if (typeof global.showToast === 'function') {
            global.showToast(`${title}: ${message}`, 'error');
        }
    }

    function findMasterItem(code) {
        const ck = normCode(code);
        if (!ck) return null;
        return (global.appState?.items || []).find(i => i && normCode(i.code) === ck) || null;
    }

    function adjustItemLocStock(item, whCode, delta) {
        if (!item) return;
        const defWh = normWh();
        const wh = normWh(whCode || defWh);
        const prev = Number(item.stock) || 0;
        if (!item.stockByLoc || typeof item.stockByLoc !== 'object') {
            item.stockByLoc = { [defWh]: prev };
        }
        item.stockByLoc[wh] = roundQty((Number(item.stockByLoc[wh]) || 0) + (Number(delta) || 0));
        item.stock = roundQty(Object.values(item.stockByLoc).reduce((s, v) => s + (Number(v) || 0), 0));
    }

    function getDocFifoMeta(docNo) {
        const fifo = global.appState?.fifo;
        const cleanDoc = String(docNo || '').trim();
        const layerIds = new Set();
        let minSeq = Infinity;
        if (fifo && cleanDoc) {
            for (const sl of (fifo.stockLayers || [])) {
                if (String(sl?.source_doc_no || '').trim() === cleanDoc) {
                    layerIds.add(sl.id);
                    const sid = Number(sl.id) || 0;
                    if (sid > 0 && sid < minSeq) minSeq = sid;
                }
            }
            for (const al of (fifo.stockLayerAllocations || [])) {
                if (String(al?.out_doc_no || '').trim() === cleanDoc) {
                    const aid = Number(al.id) || 0;
                    if (aid > 0 && aid < minSeq) minSeq = aid;
                }
            }
        }
        const directlyConsumedDocs = new Set();
        if (fifo && layerIds.size > 0) {
            for (const al of (fifo.stockLayerAllocations || [])) {
                if (layerIds.has(al?.layer_id) && al?.out_doc_no) {
                    directlyConsumedDocs.add(String(al.out_doc_no).trim());
                }
            }
        }
        return {
            minSeq: Number.isFinite(minSeq) ? minSeq : 0,
            directlyConsumedDocs
        };
    }

    function getOutDocMinAllocSeq(docNo) {
        const fifo = global.appState?.fifo;
        const cleanDoc = String(docNo || '').trim();
        let minSeq = Infinity;
        if (fifo && cleanDoc) {
            for (const al of (fifo.stockLayerAllocations || [])) {
                if (String(al?.out_doc_no || '').trim() === cleanDoc) {
                    const aid = Number(al.id) || 0;
                    if (aid > 0 && aid < minSeq) minSeq = aid;
                }
            }
            for (const sl of (fifo.stockLayers || [])) {
                if (String(sl?.source_doc_no || '').trim() === cleanDoc) {
                    const sid = Number(sl.id) || 0;
                    if (sid > 0 && sid < minSeq) minSeq = sid;
                }
            }
        }
        return Number.isFinite(minSeq) ? minSeq : 0;
    }

    function collectAffectedTransactions({ docNo, cutoffMs, isDateChanged }) {
        const app = global.appState || {};
        const editedMeta = getDocFifoMeta(docNo);
        const candidates = [];

        const shouldInclude = (id, tsMs) => {
            if (!id || id === docNo) return false;
            if (editedMeta.directlyConsumedDocs.has(id)) return true;
            if (tsMs > cutoffMs) return true;
            if (tsMs === cutoffMs) {
                if (isDateChanged) return true;
                const docSeq = getOutDocMinAllocSeq(id);
                if (editedMeta.minSeq > 0 && docSeq > 0) {
                    return docSeq > editedMeta.minSeq;
                }
                return true;
            }
            return false;
        };

        // 1. Penjualan POS & Kasir Cepat (+ Service yang punya stockOut / alokasi FIFO)
        (app.transactions || []).forEach(t => {
            if (!t || !t.id) return;
            const trxIso = combineRecordIso(t.date, t.time);
            const tsMs = Date.parse(trxIso) || 0;
            if (!shouldInclude(t.id, tsMs)) return;

            if (t.module === 'POS') {
                candidates.push({
                    kind: 'POS_SALE',
                    dir: 'OUT',
                    id: t.id,
                    tsIso: trxIso,
                    tsMs,
                    wh: normWh(t.warehouse || t.location),
                    minSeq: getOutDocMinAllocSeq(t.id),
                    rec: t
                });
            } else if (t.module === 'SERVICE' && Array.isArray(t.stockOut) && t.stockOut.length > 0) {
                const hasFifoAlloc = (app.fifo?.stockLayerAllocations || []).some(a => a && a.out_doc_no === t.id);
                if (hasFifoAlloc) {
                    candidates.push({
                        kind: 'SERVICE_OUT',
                        dir: 'OUT',
                        id: t.id,
                        tsIso: trxIso,
                        tsMs,
                        wh: normWh(t.warehouse || t.location),
                        minSeq: getOutDocMinAllocSeq(t.id),
                        rec: t
                    });
                }
            }
        });

        // 2. Perakitan Voucher & Perakitan Perdana
        (app.voucherProductions || []).forEach(v => {
            if (!v || !v.id) return;
            const vIso = combineRecordIso(v.date, v.time);
            const tsMs = Date.parse(vIso) || 0;
            if (!shouldInclude(v.id, tsMs)) return;
            candidates.push({
                kind: 'VOUCHER_ASSEMBLY',
                dir: 'BOTH',
                id: v.id,
                tsIso: vIso,
                tsMs,
                wh: normWh(v.warehouse || v.location),
                minSeq: getOutDocMinAllocSeq(v.id),
                rec: v
            });
        });

        // 3. Retur Pembelian
        (app.purchaseReturns || []).forEach(r => {
            if (!r || !r.id) return;
            const rIso = combineRecordIso(r.date, r.time);
            const tsMs = Date.parse(rIso) || 0;
            if (!shouldInclude(r.id, tsMs)) return;
            candidates.push({
                kind: 'PURCHASE_RETURN',
                dir: 'OUT',
                id: r.id,
                tsIso: rIso,
                tsMs,
                wh: normWh(r.warehouse || r.location),
                minSeq: getOutDocMinAllocSeq(r.id),
                rec: r
            });
        });

        // 4. Item Keluar (Modul Persediaan)
        (app.stockOuts || []).forEach(r => {
            if (!r || !r.id) return;
            const rIso = combineRecordIso(r.date, r.time);
            const tsMs = Date.parse(rIso) || 0;
            if (!shouldInclude(r.id, tsMs)) return;
            candidates.push({
                kind: 'STOCK_OUT',
                dir: 'OUT',
                id: r.id,
                tsIso: rIso,
                tsMs,
                wh: normWh(r.warehouse || r.location),
                minSeq: getOutDocMinAllocSeq(r.id),
                rec: r
            });
        });

        // 5. Transfer Antar Gudang (Modul Persediaan)
        (app.stockTransfers || []).forEach(tr => {
            if (!tr || !tr.id) return;
            const trIso = combineRecordIso(tr.date, tr.time);
            const tsMs = Date.parse(trIso) || 0;
            if (!shouldInclude(tr.id, tsMs)) return;
            candidates.push({
                kind: 'STOCK_TRANSFER',
                dir: 'BOTH',
                id: tr.id,
                tsIso: trIso,
                tsMs,
                wh: normWh(tr.fromWarehouse),
                minSeq: getOutDocMinAllocSeq(tr.id),
                rec: tr
            });
        });

        // 6. Stok Opname
        (app.stockOpnames || []).forEach(o => {
            if (!o || !o.id) return;
            const oIso = combineRecordIso(o.date, o.time);
            const tsMs = Date.parse(oIso) || 0;
            if (!shouldInclude(o.id, tsMs)) return;
            const hasFifo = (app.fifo?.stockLayerAllocations || []).some(a => a && a.out_doc_no === o.id)
                || (app.fifo?.stockLayers || []).some(l => l && l.source_doc_no === o.id);
            if (!hasFifo) return;
            candidates.push({
                kind: 'STOCK_OPNAME',
                dir: 'BOTH',
                id: o.id,
                tsIso: oIso,
                tsMs,
                wh: normWh(o.warehouse || o.location),
                minSeq: getOutDocMinAllocSeq(o.id),
                rec: o
            });
        });

        candidates.sort((a, b) => {
            if (a.tsMs !== b.tsMs) return a.tsMs - b.tsMs;
            if (a.minSeq > 0 && b.minSeq > 0 && a.minSeq !== b.minSeq) return a.minSeq - b.minSeq;
            return String(a.id || '').localeCompare(String(b.id || ''));
        });

        return candidates;
    }

    function trackTouchedPair(touchedPairs, code, wh) {
        const ck = normCode(code);
        const w = normWh(wh);
        if (ck) touchedPairs.add(`${ck}::${w}`);
    }

    function syncTouchedMasterItemsFromFifo(touchedPairs) {
        const app = global.appState;
        const fifo = app?.fifo;
        const tid = global.FifoEngine?.getTenantId?.() || 'DEFAULT';
        if (!app || !fifo || !Array.isArray(app.items)) return;

        const layers = (fifo.stockLayers || []).filter(sl => sl && (!sl.tenant_id || sl.tenant_id === tid));
        const byItem = new Map();
        for (const pair of touchedPairs) {
            const [ck, wh] = pair.split('::');
            if (!ck) continue;
            if (!byItem.has(ck)) byItem.set(ck, new Set());
            byItem.get(ck).add(wh);
        }

        const validWhSet = new Set(
            (Array.isArray(app.warehouses) ? app.warehouses : [])
                .map(w => normWh(w?.code))
                .filter(Boolean)
        );
        validWhSet.add(normWh());
        validWhSet.add('UTM');

        for (const [ck, whSet] of byItem.entries()) {
            const master = findMasterItem(ck);
            if (!master) continue;
            const defWh = normWh();
            if (!master.stockByLoc || typeof master.stockByLoc !== 'object') {
                master.stockByLoc = {};
            }

            const itemLayersAll = layers
                .filter(sl => normCode(sl.item_code) === ck)
                .sort((a, b) => ((Date.parse(a.trx_timestamp) || 0) - (Date.parse(b.trx_timestamp) || 0)) || ((Number(a.id) || 0) - (Number(b.id) || 0)));

            const layerWhSet = new Set(itemLayersAll.map(sl => normWh(sl.warehouse_code)));
            Object.keys(master.stockByLoc).forEach(k => {
                const ku = normWh(k);
                if (!validWhSet.has(ku) && !layerWhSet.has(ku)) {
                    delete master.stockByLoc[k];
                }
            });

            for (const wh of whSet) {
                const whLayers = itemLayersAll.filter(sl => normWh(sl.warehouse_code) === wh);
                const sumRem = roundQty(whLayers.reduce((s, sl) => s + Math.max(0, Number(sl.qty_remaining) || 0), 0));
                master.stockByLoc[wh] = sumRem;
            }
            master.stock = roundQty(Object.values(master.stockByLoc).reduce((s, v) => s + Math.max(0, Number(v) || 0), 0));

            const oldestActive = itemLayersAll.find(sl => (Number(sl.qty_remaining) || 0) > 0 && (Number(sl.unit_cost) || 0) > 0);
            if (oldestActive) {
                master.cost = Math.round(Number(oldestActive.unit_cost) || 0);
            } else {
                const latestLayer = [...itemLayersAll].reverse().find(sl => (Number(sl.unit_cost) || 0) > 0);
                if (latestLayer) {
                    master.cost = Math.round(Number(latestLayer.unit_cost) || 0);
                }
            }
        }
    }

    function reconcileStockLedgerForDocs(affectedIds, touchedPairs) {
        const app = global.appState;
        if (!app || !Array.isArray(app.stockLedger)) return;
        const touchedCodes = new Set(Array.from(touchedPairs).map(p => p.split('::')[0]));
        const itemsByCode = new Map();
        (app.items || []).forEach(it => {
            if (it && it.code) itemsByCode.set(normCode(it.code), it);
        });

        // Recalculate running balance per touched item in chronological order
        for (const ck of touchedCodes) {
            const rows = app.stockLedger
                .map((r, idx) => ({ r, idx }))
                .filter(({ r }) => r && normCode(r.code) === ck);
            if (!rows.length) continue;

            // Sort oldest -> newest to compute running balances, keeping descending order in array
            const sortedAsc = rows.slice().sort((a, b) => {
                const ta = Date.parse(a.r.date) || 0;
                const tb = Date.parse(b.r.date) || 0;
                if (ta !== tb) return ta - tb;
                return b.idx - a.idx;
            });

            const master = itemsByCode.get(ck);
            const finalStock = Number(master?.stock) || 0;
            const totalNet = sortedAsc.reduce((s, { r }) => s + (Number(r.inQty) || 0) - (Number(r.outQty) || 0), 0);
            let runBal = roundQty(finalStock - totalNet);
            for (const { r } of sortedAsc) {
                runBal = roundQty(runBal + (Number(r.inQty) || 0) - (Number(r.outQty) || 0));
                r.balance = runBal;
            }
        }
    }

    async function replayAffectedTransaction(entry, touchedPairs) {
        const Fifo = global.FifoEngine;
        const app = global.appState;
        if (!Fifo || !app) throw new Error('Engine FIFO atau state aplikasi tidak tersedia.');

        await Fifo.assertPeriodOpen(entry.tsIso);

        if (entry.kind === 'POS_SALE') {
            const trx = entry.rec;
            const origItems = Array.isArray(trx.items) ? trx.items : [];
            const items = typeof global.normalizeSalesItems === 'function'
                ? global.normalizeSalesItems(trx).map((normIt, sIdx) => ({
                    ...(origItems[sIdx] && origItems[sIdx].fromOrder !== undefined ? { fromOrder: Boolean(origItems[sIdx].fromOrder) } : {}),
                    ...normIt
                }))
                : origItems;
            let totalModal = 0;

            for (let sIdx = 0; sIdx < items.length; sIdx++) {
                const line = items[sIdx];
                if (!line || !line.code) continue;
                const qty = Math.max(0, Number(line.qty) || 0);
                const master = findMasterItem(line.code);
                trackTouchedPair(touchedPairs, line.code, entry.wh);
                if (qty <= 0 || !master) continue;

                const res = await Fifo.consumeFifo({
                    itemCode: master.code,
                    warehouseCode: entry.wh,
                    outType: 'PENJUALAN',
                    outDocNo: trx.id,
                    outDetailId: `${trx.id}#${sIdx + 1}`,
                    trxTimestamp: entry.tsIso,
                    qty,
                    unit: line.unit || master.unit || 'PCS',
                    allowNegative: false,
                    fallbackUnitCost: Number(line.cost) || Number(master.cost) || 0
                });

                const lineModal = roundCurrency(Number(res?.total_hpp) || 0);
                line.totalHpp = lineModal;
                line.cost = roundCost(Number(res?.avg_unit_cost) || Number(line.cost) || 0);
                line.fifoAllocations = Array.isArray(res?.allocations) ? res.allocations : [];
                totalModal += lineModal;
            }

            trx.items = items;
            trx.modal = roundCurrency(totalModal);
            trx.profit = roundCurrency((Number(trx.total) || 0) - trx.modal);
            return;
        }

        if (entry.kind === 'SERVICE_OUT') {
            const trx = entry.rec;
            const outs = Array.isArray(trx.stockOut) ? trx.stockOut : [];
            let totalModal = 0;
            for (let sIdx = 0; sIdx < outs.length; sIdx++) {
                const so = outs[sIdx];
                if (!so || !so.code) continue;
                const qty = Math.max(0, Number(so.qty) || 0);
                const master = findMasterItem(so.code);
                trackTouchedPair(touchedPairs, so.code, entry.wh);
                if (qty <= 0 || !master) continue;

                const res = await Fifo.consumeFifo({
                    itemCode: master.code,
                    warehouseCode: entry.wh,
                    outType: 'SERVICE',
                    outDocNo: trx.id,
                    outDetailId: `${trx.id}#${sIdx + 1}`,
                    trxTimestamp: entry.tsIso,
                    qty,
                    unit: so.unit || master.unit || 'PCS',
                    allowNegative: false,
                    fallbackUnitCost: Number(so.cost) || Number(master.cost) || 0
                });
                const lineHpp = roundCurrency(Number(res?.total_hpp) || 0);
                so.cost = roundCost(Number(res?.avg_unit_cost) || Number(so.cost) || 0);
                so.totalHpp = lineHpp;
                totalModal += lineHpp;
            }
            if (totalModal > 0) {
                trx.modal = roundCurrency(totalModal);
                trx.profit = roundCurrency((Number(trx.total) || 0) - trx.modal);
            }
            return;
        }

        if (entry.kind === 'VOUCHER_ASSEMBLY') {
            const v = entry.rec;
            const norm = typeof global.normalizeVoucherNote === 'function' ? global.normalizeVoucherNote(v) : v;
            const rows = Array.isArray(norm.items) ? norm.items : [];
            let actualTotalZeroCost = 0;
            let actualGrandTotal = 0;

            for (let rIdx = 0; rIdx < rows.length; rIdx++) {
                const row = rows[rIdx];
                const qty = Math.max(0, Number(row.qty) || 0);
                const zCode = row.zeroCode || norm.zeroCode || '';
                const zMaster = zCode ? findMasterItem(zCode) : null;
                const tMaster = row.targetCode ? findMasterItem(row.targetCode) : null;
                if (zCode) trackTouchedPair(touchedPairs, zCode, entry.wh);
                if (row.targetCode) trackTouchedPair(touchedPairs, row.targetCode, entry.wh);

                let actualZeroCost = 0;
                if (zMaster && qty > 0) {
                    const resOut = await Fifo.consumeFifo({
                        itemCode: zMaster.code,
                        warehouseCode: entry.wh,
                        outType: 'PERAKITAN_KELUAR',
                        outDocNo: v.id,
                        outDetailId: `${v.id}#${rIdx + 1}`,
                        trxTimestamp: entry.tsIso,
                        qty,
                        unit: zMaster.unit || 'PCS',
                        allowNegative: false,
                        fallbackUnitCost: Number(zMaster.cost) || 0
                    });
                    actualZeroCost = Number(resOut?.total_hpp) || 0;
                }

                const injectSub = Math.max(0, Number(row.subtotalInject) || Math.round(qty * (Number(row.injectCost) || 0)));
                const actualZeroUnit = qty > 0 ? Math.round(actualZeroCost / qty) : (Number(row.zeroUnitCost) || 0);
                const totalModalRow = Math.round(actualZeroCost + injectSub);
                const exactNewHpp = qty > 0 ? roundCost((actualZeroCost + injectSub) / qty) : (Number(row.newHpp) || 0);
                const displayNewHpp = Math.round(exactNewHpp);

                if (tMaster && qty > 0) {
                    await Fifo.createStockLayer({
                        itemCode: tMaster.code,
                        warehouseCode: entry.wh,
                        sourceType: 'PERAKITAN_MASUK',
                        sourceDocNo: v.id,
                        sourceDetailId: `${v.id}#${rIdx + 1}`,
                        trxTimestamp: entry.tsIso,
                        qty,
                        unit: tMaster.unit || 'PCS',
                        unitCost: exactNewHpp,
                        allowNegative: false
                    });
                }

                row.zeroUnitCost = actualZeroUnit;
                row.zeroCost = Math.round(actualZeroCost);
                row.newHpp = displayNewHpp;
                row.subtotalInject = injectSub;
                row.subtotalModal = totalModalRow;
                actualTotalZeroCost += Math.round(actualZeroCost);
                actualGrandTotal += totalModalRow;
            }

            v.items = rows;
            v.totalZeroCost = actualTotalZeroCost;
            v.totalModal = actualGrandTotal;
            return;
        }

        if (entry.kind === 'PURCHASE_RETURN') {
            const r = entry.rec;
            const master = findMasterItem(r.itemCode);
            const qty = Math.max(0, Number(r.qty) || 0);
            trackTouchedPair(touchedPairs, r.itemCode, entry.wh);
            if (!master || qty <= 0) return;

            const oldTotal = Math.max(0, Number(r.total) || 0);
            const res = await Fifo.consumeFifo({
                itemCode: master.code,
                warehouseCode: entry.wh,
                outType: 'RETUR_BELI',
                outDocNo: r.id,
                outDetailId: `${r.id}#1`,
                trxTimestamp: entry.tsIso,
                qty,
                unit: master.unit || 'PCS',
                allowNegative: false,
                fallbackUnitCost: Number(r.cost) || Number(master.cost) || 0
            });
            const newTotal = roundCurrency(Number(res?.total_hpp) || oldTotal);
            const newCost = roundCost(Number(res?.avg_unit_cost) || Number(r.cost) || 0);
            r.total = newTotal;
            r.cost = newCost;
            r.fifoAllocations = Array.isArray(res?.allocations) ? res.allocations : [];
            if (r.wallet && r.wallet !== 'POTONG_UTANG' && app.wallets && app.wallets[r.wallet] !== undefined) {
                app.wallets[r.wallet] += (newTotal - oldTotal);
            }
            return;
        }

        if (entry.kind === 'STOCK_OUT') {
            const r = entry.rec;
            const items = Array.isArray(r.items) ? r.items : [];
            let totalValue = 0;
            for (let idx = 0; idx < items.length; idx++) {
                const it = items[idx];
                const master = findMasterItem(it?.code);
                const qty = Math.max(0, Number(it?.qty) || 0);
                trackTouchedPair(touchedPairs, it?.code, entry.wh);
                if (!master || qty <= 0) continue;

                const res = await Fifo.consumeFifo({
                    itemCode: master.code,
                    warehouseCode: entry.wh,
                    outType: 'STOK_KELUAR',
                    outDocNo: r.id,
                    outDetailId: `${r.id}#${idx + 1}`,
                    trxTimestamp: entry.tsIso,
                    qty,
                    unit: it.unit || master.unit || 'PCS',
                    allowNegative: false,
                    fallbackUnitCost: Number(it.cost) || Number(master.cost) || 0
                });
                it.subtotal = roundCurrency(Number(res?.total_hpp) || 0);
                it.cost = roundCost(Number(res?.avg_unit_cost) || Number(it.cost) || 0);
                it.fifoAllocations = Array.isArray(res?.allocations) ? res.allocations : [];
                totalValue += it.subtotal;
            }
            r.totalValue = roundCurrency(totalValue);
            return;
        }

        if (entry.kind === 'STOCK_TRANSFER') {
            const tr = entry.rec;
            const fromWh = normWh(tr.fromWarehouse);
            const toWh = normWh(tr.toWarehouse);
            const items = Array.isArray(tr.items) ? tr.items : [];
            let totalValue = 0;

            for (let idx = 0; idx < items.length; idx++) {
                const it = items[idx];
                const master = findMasterItem(it?.code);
                const qty = Math.max(0, Number(it?.qty) || 0);
                trackTouchedPair(touchedPairs, it?.code, fromWh);
                trackTouchedPair(touchedPairs, it?.code, toWh);
                if (!master || qty <= 0) continue;

                const res = await Fifo.consumeFifo({
                    itemCode: master.code,
                    warehouseCode: fromWh,
                    outType: 'TRANSFER_KELUAR',
                    outDocNo: tr.id,
                    outDetailId: `${tr.id}#${idx + 1}`,
                    trxTimestamp: entry.tsIso,
                    qty,
                    unit: it.unit || master.unit || 'PCS',
                    allowNegative: false,
                    fallbackUnitCost: Number(it.cost) || Number(master.cost) || 0
                });

                const allocs = Array.isArray(res?.allocations) ? res.allocations : [];
                if (allocs.length > 0) {
                    for (let aIdx = 0; aIdx < allocs.length; aIdx++) {
                        const chunk = allocs[aIdx];
                        const chunkQty = Number(chunk.qty_taken) || 0;
                        if (chunkQty <= 0) continue;
                        await Fifo.createStockLayer({
                            itemCode: master.code,
                            warehouseCode: toWh,
                            sourceType: 'TRANSFER_MASUK',
                            sourceDocNo: tr.id,
                            sourceDetailId: `${tr.id}#${idx + 1}:L${aIdx + 1}`,
                            trxTimestamp: entry.tsIso,
                            qty: chunkQty,
                            unit: it.unit || master.unit || 'PCS',
                            unitCost: Number(chunk.unit_cost) ?? it.cost,
                            allowNegative: false
                        });
                    }
                } else {
                    await Fifo.createStockLayer({
                        itemCode: master.code,
                        warehouseCode: toWh,
                        sourceType: 'TRANSFER_MASUK',
                        sourceDocNo: tr.id,
                        sourceDetailId: `${tr.id}#${idx + 1}`,
                        trxTimestamp: entry.tsIso,
                        qty,
                        unit: it.unit || master.unit || 'PCS',
                        unitCost: Number(res?.avg_unit_cost) || it.cost,
                        allowNegative: false
                    });
                }

                it.subtotal = roundCurrency(Number(res?.total_hpp) || 0);
                it.cost = roundCost(Number(res?.avg_unit_cost) || Number(it.cost) || 0);
                it.fifoAllocations = allocs;
                totalValue += it.subtotal;
            }
            tr.totalValue = roundCurrency(totalValue);
            return;
        }

        if (entry.kind === 'STOCK_OPNAME') {
            const o = entry.rec;
            const items = Array.isArray(o.items) ? o.items : [];
            let totalValue = 0;
            for (let idx = 0; idx < items.length; idx++) {
                const oi = items[idx];
                const master = findMasterItem(oi?.code);
                const diff = Number(oi?.diff) || ((Number(oi?.physical) || 0) - (Number(oi?.system) || 0));
                trackTouchedPair(touchedPairs, oi?.code, entry.wh);
                if (!master || !diff) continue;

                if (diff > 0) {
                    const unitCost = roundCost(Number(oi.unitCost) || Number(oi.cost) || Number(master.cost) || 0);
                    await Fifo.createStockLayer({
                        itemCode: master.code,
                        warehouseCode: entry.wh,
                        sourceType: 'OPNAME_PLUS',
                        sourceDocNo: o.id,
                        sourceDetailId: `${o.id}#${idx + 1}`,
                        trxTimestamp: entry.tsIso,
                        qty: diff,
                        unit: master.unit || 'PCS',
                        unitCost,
                        allowNegative: false
                    });
                    totalValue += Math.round(diff * unitCost);
                } else {
                    const outQty = Math.abs(diff);
                    const res = await Fifo.consumeFifo({
                        itemCode: master.code,
                        warehouseCode: entry.wh,
                        outType: 'OPNAME_MINUS',
                        outDocNo: o.id,
                        outDetailId: `${o.id}#${idx + 1}`,
                        trxTimestamp: entry.tsIso,
                        qty: outQty,
                        unit: master.unit || 'PCS',
                        allowNegative: false,
                        fallbackUnitCost: Number(oi.unitCost) || Number(master.cost) || 0
                    });
                    totalValue -= Math.round(Number(res?.total_hpp) || 0);
                }
            }
            o.totalValue = Math.round(totalValue);
        }
    }

    async function executeCascadeWorkflow({
        docNo,
        oldTsIso,
        newTsIso,
        isDelete,
        unwindDocDir,
        applyEditedDocFn,
        affectedSeedPairs = []
    }) {
        if (_cascadeRunning) {
            showAlert('Proses Sedang Berjalan', 'Mohon tunggu proses Cascade Update sebelumnya selesai.', 'info');
            return { ok: false, aborted: true };
        }
        const Fifo = global.FifoEngine;
        const app = global.appState;
        if (!Fifo || !app) {
            return { ok: false, error: 'Engine FIFO atau state aplikasi belum siap.' };
        }

        _cascadeRunning = true;
        let appSnapshot = null;
        let fifoSnapToken = null;
        let currentStageDoc = docNo;

        try {
            // 1. Validasi periode tutup buku dokumen induk sebelum mutasi
            if (oldTsIso) await Fifo.assertPeriodOpen(oldTsIso);
            if (!isDelete && newTsIso) await Fifo.assertPeriodOpen(newTsIso);

            const oldMs = oldTsIso ? (Date.parse(oldTsIso) || 0) : Infinity;
            const newMs = (!isDelete && newTsIso) ? (Date.parse(newTsIso) || 0) : Infinity;
            const cutoffMs = Math.min(oldMs, newMs);
            const isDateChanged = Boolean(oldTsIso && newTsIso && oldTsIso !== newTsIso);

            // 2. Kumpulkan seluruh transaksi terdampak secara kronologis
            const affected = Number.isFinite(cutoffMs)
                ? collectAffectedTransactions({ docNo, cutoffMs, isDateChanged })
                : [];

            for (const entry of affected) {
                await Fifo.assertPeriodOpen(entry.tsIso);
            }

            // 3. Buat cadangan penuh (deep clone) data tenant di memori + snapshot FIFO server
            showProgressModal(`Update Transaksi: ${docNo}`, 0, Math.max(1, affected.length), 'Membuat snapshot cadangan data sebelum hitung ulang...');
            await nextPaintFrame();

            appSnapshot = JSON.parse(JSON.stringify(app));
            fifoSnapToken = await Fifo.createFifoSnapshot();

            const touchedPairs = new Set();
            affectedSeedPairs.forEach(p => {
                if (p && p.code) trackTouchedPair(touchedPairs, p.code, p.wh);
            });

            // 4. Unwind alokasi FIFO transaksi terdampak (dari terbaru -> terlama)
            for (let i = affected.length - 1; i >= 0; i--) {
                const entry = affected[i];
                currentStageDoc = entry.id;
                await Fifo.reverseFifoDoc(entry.id, entry.dir);
            }

            // 5. Unwind layer dokumen Pembelian / Perakitan lama yang sedang diedit/dihapus
            if (oldTsIso && unwindDocDir) {
                currentStageDoc = docNo;
                await Fifo.reverseFifoDoc(docNo, unwindDocDir);
            }

            // 6. Terapkan perubahan dokumen Pembelian / Perakitan (atau lewati pada mode Hapus)
            currentStageDoc = docNo;
            if (typeof applyEditedDocFn === 'function') {
                await applyEditedDocFn(touchedPairs);
            }

            // 7. Replay kronologis semua transaksi terdampak dari paling awal hingga paling akhir
            const totalReplay = affected.length;
            for (let i = 0; i < totalReplay; i++) {
                const entry = affected[i];
                currentStageDoc = entry.id;
                showProgressModal(`Update Transaksi: ${entry.id}`, i + 1, totalReplay);
                await nextPaintFrame();
                await replayAffectedTransaction(entry, touchedPairs);
            }

            if (totalReplay === 0) {
                showProgressModal(`Update Transaksi: ${docNo}`, 1, 1);
                await nextPaintFrame();
            }

            // 8. Rekonsiliasi stok master item, HPP terkini, dan saldo kartu stok
            syncTouchedMasterItemsFromFifo(touchedPairs);
            reconcileStockLedgerForDocs(new Set(affected.map(a => a.id).concat([docNo])), touchedPairs);

            if (typeof global.bumpAppDataVersion === 'function') global.bumpAppDataVersion();
            if (typeof global.saveAppState === 'function') await global.saveAppState();
            await Fifo.discardFifoSnapshot(fifoSnapToken);
            fifoSnapToken = null;
            appSnapshot = null;

            hideProgressModal();
            return {
                ok: true,
                replayedCount: totalReplay,
                affectedIds: affected.map(a => a.id)
            };
        } catch (err) {
            // ROLLBACK OTOMATIS PENUH JIKA TERJADI STOK MINUS (< 0) ATAU ERROR
            showProgressModal(`Rollback Transaksi: ${currentStageDoc}`, 0, 1, 'Terdeteksi kendala stok/validasi. Mengembalikan data ke kondisi semula...');
            try {
                if (appSnapshot) {
                    restoreAppStateInPlace(appSnapshot);
                }
                if (fifoSnapToken) {
                    await Fifo.restoreFifoSnapshot(fifoSnapToken);
                }
                if (typeof global.refreshAllUI === 'function') {
                    global.refreshAllUI();
                }
            } catch (rbErr) {
                console.error('Rollback error:', rbErr);
            } finally {
                hideProgressModal();
            }

            const errMsg = err?.message || 'Terjadi kesalahan saat menghitung ulang transaksi terdampak.';
            showAlert(
                'Cascade Update Dibatalkan (Rollback)',
                `Perubahan dibatalkan dan seluruh data dikembalikan ke kondisi semula.\n\nDokumen: ${currentStageDoc}\nAlasan: ${errMsg}`,
                'warning'
            );
            return {
                ok: false,
                aborted: true,
                docNo: currentStageDoc,
                error: errMsg
            };
        } finally {
            _cascadeRunning = false;
        }
    }

    async function runPurchaseSaveCascade(params) {
        const app = global.appState;
        const Fifo = global.FifoEngine;
        const {
            editIdx,
            docNo,
            buyDate,
            buyTimeStr,
            buyTrxIso,
            supplier,
            srcWallet,
            dueDate,
            linkedPoId,
            isTempo,
            noteText,
            dpVal,
            dept,
            savedItems,
            totalQty,
            grandTotal,
            buyWh,
            ppnMode,
            ppnPct,
            taxAmount,
            discPct,
            discNom,
            discNotaPct,
            discNota,
            otherCost,
            dpPo,
            deposit,
            fakturPajak,
            currency
        } = params;

        const oldRecord = (editIdx >= 0 && app.purchaseRecords[editIdx]) ? app.purchaseRecords[editIdx] : null;
        const oldDocId = oldRecord ? oldRecord.id : docNo;
        const oldTsIso = oldRecord ? combineRecordIso(oldRecord.date, oldRecord.time) : null;
        const prevLinkedPoId = oldRecord?.poRef || '';

        const seedPairs = [];
        if (oldRecord && typeof global.normalizeOrderItems === 'function') {
            global.normalizeOrderItems(oldRecord).forEach(oi => {
                if (oi && oi.code) seedPairs.push({ code: oi.code, wh: normWh(oldRecord.warehouse || oldRecord.location || buyWh) });
            });
        }
        savedItems.forEach(di => {
            if (di && di.code) seedPairs.push({ code: di.code, wh: buyWh });
        });

        const res = await executeCascadeWorkflow({
            docNo: oldDocId,
            oldTsIso,
            newTsIso: buyTrxIso,
            isDelete: false,
            unwindDocDir: oldRecord ? 'IN' : null,
            affectedSeedPairs: seedPairs,
            applyEditedDocFn: async (touchedPairs) => {
                // Reverse old financial/PO/ledger effects of this purchase
                if (oldRecord) {
                    const oldItems = typeof global.normalizeOrderItems === 'function' ? global.normalizeOrderItems(oldRecord) : (oldRecord.items || []);
                    let oldItemsFallbackSum = 0;
                    oldItems.forEach(oi => {
                        oldItemsFallbackSum += Number(oi.subtotal) || ((Number(oi.qty) || 0) * (Number(oi.cost) || 0));
                        trackTouchedPair(touchedPairs, oi.code, oldRecord.warehouse || oldRecord.location || buyWh);
                    });
                    const oldTotal = (oldRecord.total !== undefined && oldRecord.total !== null && Number.isFinite(Number(oldRecord.total)))
                        ? Number(oldRecord.total)
                        : oldItemsFallbackSum;
                    if (!oldRecord.isTempo && oldRecord.sourceWallet && app.wallets[oldRecord.sourceWallet] !== undefined) {
                        app.wallets[oldRecord.sourceWallet] += oldTotal;
                    }
                    app.stockLedger = (app.stockLedger || []).filter(r => !(r && r.ref === oldDocId && (r.type === 'PEMBELIAN' || r.type === 'EDIT BELI')));
                }

                // Create FIFO IN layers for new/edited purchase
                for (let rIdx = 0; rIdx < savedItems.length; rIdx++) {
                    const di = savedItems[rIdx];
                    trackTouchedPair(touchedPairs, di.code, buyWh);
                    if ((Number(di.qty) || 0) <= 0) continue;
                    const netCost = di.qty > 0 ? roundCost(di.subtotal / di.qty) : di.cost;
                    await Fifo.createStockLayer({
                        itemCode: di.code,
                        warehouseCode: buyWh,
                        sourceType: 'PEMBELIAN',
                        sourceDocNo: docNo,
                        sourceDetailId: `${docNo}#${rIdx + 1}`,
                        trxTimestamp: buyTrxIso,
                        qty: di.qty,
                        unit: di.unit || 'PCS',
                        unitCost: netCost,
                        allowNegative: false
                    });

                    const master = findMasterItem(di.code);
                    if (master) {
                        app.stockLedger.unshift({
                            date: buyTrxIso,
                            ref: docNo,
                            code: master.code,
                            name: master.name,
                            type: oldRecord ? 'EDIT BELI' : 'PEMBELIAN',
                            warehouse: buyWh,
                            location: buyWh,
                            inQty: di.qty,
                            outQty: 0,
                            balance: Number(master.stock) || 0
                        });
                    }
                }

                // Update Utang / Kas
                const toDebtId = (rawId) => {
                    const s = String(rawId || '').trim();
                    if (!s) return '';
                    if (/^BLI(?=-|_|$)/i.test(s)) return s.replace(/^BLI(?=-|_|$)/i, 'UTG');
                    if (/BLI/i.test(s)) return s.replace(/BLI/gi, 'UTG');
                    return `UTG-${s}`;
                };
                const debtId = toDebtId(docNo);
                const oldDebtId = toDebtId(oldDocId);
                const debtDesc = `Kulakan Faktur ${docNo} (${savedItems.map(x => `${x.name} x${x.qty}`).join(', ')})`;
                const existingDebt = (app.debtsReceivables || []).find(d =>
                    d.type === 'UTANG' && (
                        (d.sourceDocId && d.sourceDocId === oldDocId) ||
                        d.id === oldDebtId ||
                        d.id === debtId
                    )
                );
                if (isTempo) {
                    if (existingDebt) {
                        existingDebt.id = debtId;
                        existingDebt.sourceDocId = docNo;
                        existingDebt.date = buyTrxIso;
                        existingDebt.party = supplier;
                        existingDebt.dueDate = dueDate || existingDebt.dueDate;
                        existingDebt.description = debtDesc;
                        existingDebt.totalAmount = grandTotal;
                        if ((Number(existingDebt.paidAmount) || 0) >= grandTotal) {
                            existingDebt.paidAmount = grandTotal;
                            existingDebt.status = 'LUNAS';
                        } else {
                            existingDebt.status = 'BELUM_LUNAS';
                        }
                    } else {
                        app.debtsReceivables.unshift({
                            id: debtId,
                            sourceDocId: docNo,
                            type: 'UTANG',
                            date: buyTrxIso,
                            dueDate: dueDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                            party: supplier,
                            description: debtDesc,
                            totalAmount: grandTotal,
                            paidAmount: 0,
                            status: 'BELUM_LUNAS',
                            payments: []
                        });
                    }
                } else {
                    if (existingDebt && typeof global.removeLinkedDebt === 'function') {
                        global.removeLinkedDebt(existingDebt.id);
                    }
                    if (app.wallets[srcWallet] !== undefined) {
                        app.wallets[srcWallet] -= grandTotal;
                    }
                }

                const activeUserLbl = typeof global.getActiveUserLabel === 'function' ? global.getActiveUserLabel() : 'ADMIN';
                const record = {
                    id: docNo,
                    poRef: linkedPoId,
                    date: buyTrxIso,
                    time: buyTimeStr,
                    warehouse: buyWh,
                    location: buyWh,
                    supplier,
                    currency: currency || oldRecord?.currency || 'IDR',
                    items: savedItems,
                    qty: totalQty,
                    total: grandTotal,
                    dp: dpVal,
                    sourceWallet: srcWallet,
                    dueDate,
                    isTempo,
                    dept: dept || 'UTM',
                    note: noteText,
                    ppnMode: ppnMode || oldRecord?.ppnMode || 'Include',
                    ppnPct: Number(ppnPct ?? oldRecord?.ppnPct ?? 0) || 0,
                    taxAmount: Number(taxAmount ?? oldRecord?.taxAmount ?? 0) || 0,
                    discPct: Number(discPct ?? oldRecord?.discPct ?? 0) || 0,
                    discNom: Number(discNom ?? oldRecord?.discNom ?? 0) || 0,
                    discNotaPct: Number(discNotaPct ?? oldRecord?.discNotaPct ?? 0) || 0,
                    discNota: Number(discNota ?? oldRecord?.discNota ?? 0) || 0,
                    otherCost: Number(otherCost ?? oldRecord?.otherCost ?? 0) || 0,
                    dpPo: Number(dpPo ?? oldRecord?.dpPo ?? 0) || 0,
                    deposit: Number(deposit ?? oldRecord?.deposit ?? 0) || 0,
                    fakturPajak: String(fakturPajak ?? oldRecord?.fakturPajak ?? '').trim(),
                    pos: oldRecord?.pos || 'LOKAL',
                    createdBy: (oldRecord && (oldRecord.createdBy || oldRecord.user)) || activeUserLbl,
                    updatedBy: oldRecord ? activeUserLbl : ''
                };

                if (editIdx >= 0 && app.purchaseRecords[editIdx]) {
                    app.purchaseRecords[editIdx] = record;
                    global.selectedPurchaseIndex = editIdx;
                } else {
                    app.purchaseRecords.unshift(record);
                    global.selectedPurchaseIndex = 0;
                }

                if (typeof global.recomputeOrderFulfillment === 'function') {
                    if (prevLinkedPoId && prevLinkedPoId !== linkedPoId) global.recomputeOrderFulfillment('po', prevLinkedPoId);
                    if (linkedPoId) global.recomputeOrderFulfillment('po', linkedPoId);
                }
            }
        });

        return res;
    }

    async function runPurchaseDeleteCascade(purchaseIndex) {
        const app = global.appState;
        const targetBuy = app?.purchaseRecords?.[purchaseIndex];
        if (!targetBuy) return { ok: false, error: 'Transaksi pembelian tidak ditemukan.' };
        const buyWh = normWh(targetBuy.warehouse || targetBuy.location);
        const oldTsIso = combineRecordIso(targetBuy.date, targetBuy.time);
        const oldItems = typeof global.normalizeOrderItems === 'function' ? global.normalizeOrderItems(targetBuy) : (targetBuy.items || []);
        const seedPairs = oldItems.filter(oi => oi && oi.code).map(oi => ({ code: oi.code, wh: buyWh }));

        let debtNote = '';
        let poNote = '';

        const res = await executeCascadeWorkflow({
            docNo: targetBuy.id,
            oldTsIso,
            newTsIso: null,
            isDelete: true,
            unwindDocDir: 'IN',
            affectedSeedPairs: seedPairs,
            applyEditedDocFn: async (touchedPairs) => {
                const old = app.purchaseRecords.splice(purchaseIndex, 1)[0];
                const items = typeof global.normalizeOrderItems === 'function' ? global.normalizeOrderItems(old) : (old.items || []);
                let oldItemsFallbackSum = 0;
                items.forEach(oi => {
                    oldItemsFallbackSum += Number(oi.subtotal) || ((Number(oi.qty) || 0) * (Number(oi.cost) || 0));
                    trackTouchedPair(touchedPairs, oi.code, buyWh);
                });
                const oldTotal = (old.total !== undefined && old.total !== null && Number.isFinite(Number(old.total)))
                    ? Number(old.total)
                    : oldItemsFallbackSum;
                if (!old.isTempo && old.sourceWallet && app.wallets[old.sourceWallet] !== undefined) {
                    app.wallets[old.sourceWallet] += oldTotal;
                }
                if (old.isTempo && typeof global.removeLinkedDebt === 'function') {
                    const oldRawId = String(old.id || '').trim();
                    const mappedDebtId = /^BLI(?=-|_|$)/i.test(oldRawId)
                        ? oldRawId.replace(/^BLI(?=-|_|$)/i, 'UTG')
                        : (/BLI/i.test(oldRawId) ? oldRawId.replace(/BLI/gi, 'UTG') : `UTG-${oldRawId}`);
                    const matchedDebt = (app.debtsReceivables || []).find(d => d.type === 'UTANG' && ((d.sourceDocId && d.sourceDocId === oldRawId) || d.id === mappedDebtId));
                    const r = global.removeLinkedDebt(matchedDebt ? matchedDebt.id : mappedDebtId);
                    if (r.found && r.unknownPaid > 0) {
                        debtNote = ` Catatan: cicilan lama Rp ${global.formatRp ? global.formatRp(r.unknownPaid) : r.unknownPaid} tidak tercatat dompetnya.`;
                    }
                }
                if (old.poRef && typeof global.recomputeOrderFulfillment === 'function') {
                    const updatedPo = global.recomputeOrderFulfillment('po', old.poRef);
                    if (updatedPo && typeof global.getOrderStatusMeta === 'function') {
                        poNote = ` Status ${updatedPo.id} diperbarui ke ${global.getOrderStatusMeta(updatedPo.status).label}.`;
                    }
                }
                app.stockLedger = (app.stockLedger || []).filter(r => !(r && r.ref === old.id && (r.type === 'PEMBELIAN' || r.type === 'EDIT BELI')));
            }
        });

        if (res.ok) {
            res.debtNote = debtNote;
            res.poNote = poNote;
            res.deletedId = targetBuy.id;
        }
        return res;
    }

    async function runVoucherAssemblySaveCascade({
        isEdit,
        editIdx,
        docNo,
        assemblyType,
        vfWh,
        trxIso,
        srcWallet,
        note,
        dept,
        rows
    }) {
        const app = global.appState;
        const Fifo = global.FifoEngine;
        const rawOld = isEdit ? (app.voucherProductions || [])[editIdx] : null;
        const oldNote = rawOld && typeof global.normalizeVoucherNote === 'function' ? global.normalizeVoucherNote(rawOld) : rawOld;
        const oldWh = rawOld ? normWh(rawOld.warehouse || rawOld.location || vfWh) : vfWh;
        const oldTsIso = rawOld ? combineRecordIso(rawOld.date, rawOld.time) : null;
        const effectiveDocNo = oldNote ? oldNote.id : docNo;
        const normType = String(assemblyType || 'VOUCHER').trim().toUpperCase() === 'PERDANA' ? 'PERDANA' : 'VOUCHER';
        const ledgerType = normType === 'PERDANA' ? 'PERAKITAN PERDANA' : 'PERAKITAN VOUCHER';

        const seedPairs = [];
        if (oldNote && Array.isArray(oldNote.items)) {
            oldNote.items.forEach(it => {
                const zRaw = it.zeroCode || oldNote.zeroCode || '';
                String(zRaw).split(',').map(s => s.trim()).filter(Boolean).forEach(zc => {
                    seedPairs.push({ code: zc, wh: oldWh });
                });
                if (it.targetCode) seedPairs.push({ code: it.targetCode, wh: oldWh });
            });
        }
        rows.forEach(r => {
            if (r.zeroCode) seedPairs.push({ code: r.zeroCode, wh: vfWh });
            if (r.targetCode) seedPairs.push({ code: r.targetCode, wh: vfWh });
        });

        const res = await executeCascadeWorkflow({
            docNo: effectiveDocNo,
            oldTsIso,
            newTsIso: trxIso,
            isDelete: false,
            unwindDocDir: oldNote ? 'BOTH' : null,
            affectedSeedPairs: seedPairs,
            applyEditedDocFn: async (touchedPairs) => {
                // Reverse old wallet & stockLedger if editing
                if (oldNote) {
                    if (oldNote.sourceWallet && app.wallets[oldNote.sourceWallet] !== undefined) {
                        app.wallets[oldNote.sourceWallet] += (Number(oldNote.totalInject) || 0);
                    }
                    app.stockLedger = (app.stockLedger || []).filter(r => !(r && r.ref === oldNote.id && (r.type === 'PERAKITAN VOUCHER' || r.type === 'PERAKITAN PERDANA')));
                }

                // Calculate inject & consume raw materials sequentially via FifoEngine (allowNegative: false!)
                let totalQty = 0;
                let totalInject = 0;
                let actualTotalZeroCost = 0;
                let actualGrandTotal = 0;
                const zeroUsageMap = {};
                const zeroMetaList = [];
                const savedItems = [];

                for (let rIdx = 0; rIdx < rows.length; rIdx++) {
                    const row = rows[rIdx];
                    const qty = Math.max(0, Number(row.qty) || 0);
                    const zCode = row.zeroCode || '';
                    const zIt = zCode ? findMasterItem(zCode) : null;
                    const tIt = row.targetCode ? findMasterItem(row.targetCode) : null;
                    if (!tIt || qty <= 0) continue;

                    if (zCode) trackTouchedPair(touchedPairs, zCode, vfWh);
                    trackTouchedPair(touchedPairs, tIt.code, vfWh);

                    let actualZeroCost = 0;
                    if (zIt) {
                        const resOut = await Fifo.consumeFifo({
                            itemCode: zIt.code,
                            warehouseCode: vfWh,
                            outType: 'PERAKITAN_KELUAR',
                            outDocNo: effectiveDocNo,
                            outDetailId: `${effectiveDocNo}#${rIdx + 1}`,
                            trxTimestamp: trxIso,
                            qty,
                            unit: zIt.unit || 'PCS',
                            allowNegative: false,
                            fallbackUnitCost: Number(zIt.cost) || 0
                        });
                        actualZeroCost = Number(resOut?.total_hpp) || 0;
                        zeroUsageMap[zIt.code] = (zeroUsageMap[zIt.code] || 0) + qty;
                    }

                    const grossInject = Math.max(0, Number(row.injectCost) || 0);
                    const discPct = Math.max(0, Math.min(100, Number(row.discPct) || 0));
                    const discNom = Math.max(0, Number(row.discNom) || 0);
                    let effectiveInjectCost = grossInject;
                    if (row.discMode === 'pct' && discPct > 0) {
                        effectiveInjectCost = Math.max(0, grossInject * (1 - discPct / 100));
                    } else if (discNom > 0) {
                        effectiveInjectCost = Math.max(0, grossInject - discNom);
                    }
                    const injectSub = Math.round(qty * effectiveInjectCost);
                    const actualZeroUnit = qty > 0 ? Math.round(actualZeroCost / qty) : 0;
                    const totalModalRow = Math.round(actualZeroCost + injectSub);
                    const exactNewHpp = qty > 0 ? roundCost((actualZeroCost + injectSub) / qty) : 0;
                    const displayNewHpp = Math.round(exactNewHpp);

                    await Fifo.createStockLayer({
                        itemCode: tIt.code,
                        warehouseCode: vfWh,
                        sourceType: 'PERAKITAN_MASUK',
                        sourceDocNo: effectiveDocNo,
                        sourceDetailId: `${effectiveDocNo}#${rIdx + 1}`,
                        trxTimestamp: trxIso,
                        qty,
                        unit: tIt.unit || 'PCS',
                        unitCost: exactNewHpp,
                        allowNegative: false
                    });

                    const oldRow = oldNote?.items?.find(x => x.targetCode === tIt.code);
                    const prevHpp = (oldRow && oldRow.prevHpp !== undefined) ? Number(oldRow.prevHpp) : (Number(tIt.cost) || 0);

                    totalQty += qty;
                    totalInject += injectSub;
                    actualTotalZeroCost += Math.round(actualZeroCost);
                    actualGrandTotal += totalModalRow;

                    savedItems.push({
                        zeroCode: zIt ? zIt.code : '',
                        zeroName: zIt ? zIt.name : '',
                        targetCode: tIt.code,
                        targetName: tIt.name,
                        qty,
                        injectCost: effectiveInjectCost,
                        grossInjectCost: grossInject,
                        discPct,
                        discNom,
                        refInjectCost: Number(row.refInjectCost) || 0,
                        zeroUnitCost: actualZeroUnit,
                        zeroCost: Math.round(actualZeroCost),
                        prevHpp,
                        newHpp: displayNewHpp,
                        subtotalInject: injectSub,
                        subtotalModal: totalModalRow
                    });

                    app.stockLedger.unshift({
                        date: trxIso,
                        ref: effectiveDocNo,
                        code: tIt.code,
                        name: tIt.name,
                        type: ledgerType,
                        warehouse: vfWh,
                        location: vfWh,
                        inQty: qty,
                        outQty: 0,
                        balance: Number(tIt.stock) || 0
                    });
                }

                for (const [zCode, usedQty] of Object.entries(zeroUsageMap)) {
                    const zIt = findMasterItem(zCode);
                    if (!zIt) continue;
                    zeroMetaList.push({ code: zIt.code, name: zIt.name, qty: usedQty });
                    app.stockLedger.unshift({
                        date: trxIso,
                        ref: effectiveDocNo,
                        code: zIt.code,
                        name: zIt.name,
                        type: ledgerType,
                        warehouse: vfWh,
                        location: vfWh,
                        inQty: 0,
                        outQty: usedQty,
                        balance: Number(zIt.stock) || 0
                    });
                }

                if (srcWallet && app.wallets[srcWallet] !== undefined) {
                    app.wallets[srcWallet] -= totalInject;
                }

                const newRecord = {
                    id: effectiveDocNo,
                    assemblyType: normType,
                    warehouse: vfWh,
                    location: vfWh,
                    dept: dept || 'GROSIRDONET',
                    date: trxIso,
                    updatedAt: new Date().toISOString(),
                    user: (oldNote && oldNote.user) || (typeof global.getActiveUserLabel === 'function' ? global.getActiveUserLabel() : 'ADMIN'),
                    zeroCode: zeroMetaList.map(z => z.code).join(', '),
                    zeroName: zeroMetaList.map(z => z.name).join(', '),
                    sourceWallet: srcWallet,
                    note,
                    totalQty,
                    totalInject,
                    totalZeroCost: actualTotalZeroCost,
                    totalModal: actualGrandTotal,
                    items: savedItems
                };

                if (isEdit && editIdx >= 0 && app.voucherProductions[editIdx]) {
                    app.voucherProductions[editIdx] = newRecord;
                    global.selectedVfIndex = editIdx;
                } else {
                    app.voucherProductions.unshift(newRecord);
                    global.selectedVfIndex = 0;
                }
            }
        });

        if (res.ok) {
            res.docNo = effectiveDocNo;
        }
        return res;
    }

    async function runVoucherAssemblyDeleteCascade(voucherIndex) {
        const app = global.appState;
        const raw = app?.voucherProductions?.[voucherIndex];
        if (!raw) return { ok: false, error: 'Nota perakitan tidak ditemukan.' };
        const oldNote = typeof global.normalizeVoucherNote === 'function' ? global.normalizeVoucherNote(raw) : raw;
        const oldWh = normWh(raw.warehouse || raw.location);
        const oldTsIso = combineRecordIso(raw.date, raw.time);

        const seedPairs = [];
        (oldNote.items || []).forEach(it => {
            const zRaw = it.zeroCode || oldNote.zeroCode || '';
            String(zRaw).split(',').map(s => s.trim()).filter(Boolean).forEach(zc => {
                seedPairs.push({ code: zc, wh: oldWh });
            });
            if (it.targetCode) seedPairs.push({ code: it.targetCode, wh: oldWh });
        });

        const res = await executeCascadeWorkflow({
            docNo: oldNote.id,
            oldTsIso,
            newTsIso: null,
            isDelete: true,
            unwindDocDir: 'BOTH',
            affectedSeedPairs: seedPairs,
            applyEditedDocFn: async (touchedPairs) => {
                (oldNote.items || []).forEach(it => {
                    const zRaw = it.zeroCode || oldNote.zeroCode || '';
                    String(zRaw).split(',').map(s => s.trim()).filter(Boolean).forEach(zc => {
                        trackTouchedPair(touchedPairs, zc, oldWh);
                    });
                    if (it.targetCode) trackTouchedPair(touchedPairs, it.targetCode, oldWh);
                });
                if (oldNote.sourceWallet && app.wallets[oldNote.sourceWallet] !== undefined) {
                    app.wallets[oldNote.sourceWallet] += (Number(oldNote.totalInject) || 0);
                }
                app.voucherProductions.splice(voucherIndex, 1);
                app.stockLedger = (app.stockLedger || []).filter(r => !(r && r.ref === oldNote.id && (r.type === 'PERAKITAN VOUCHER' || r.type === 'PERAKITAN PERDANA')));
            }
        });

        if (res.ok) {
            res.deletedId = oldNote.id;
            res.oldNote = oldNote;
        }
        return res;
    }

    /**
     * Alur atomik Simpan / Edit Faktur Penjualan:
     * 1) Membuat snapshot appState + FIFO server.
     * 2) Pada mode Edit (old != null), melepas alokasi FIFO faktur lama terlebih dahulu (reverseFifoDoc OUT).
     * 3) Memvalidasi stok baru terhadap stok aktual pasca-pelepasan alokasi lama.
     * 4) Menjalankan consumeFifo ulang memakai docNo asli (preserving WIB & hppMethod).
     * 5) Mengembalikan fifoSnapToken agar pemanggil bisa rollback bila persistensi remote gagal.
     */
    async function runSaleSaveCascade(params = {}) {
        const app = global.appState;
        const Fifo = global.FifoEngine;
        const {
            old = null,
            docNo,
            saleWh,
            dateIso,
            draftItems = [],
            calcLineSubtotalFn = null,
            fallbackStockFn = null
        } = params;

        const cleanDocNo = String((old && (old.id || old.invoice_no)) || docNo || '').trim();
        const oldDocId = old ? String(old.id || '').trim() : '';
        const oldInvNo = old && old.invoice_no ? String(old.invoice_no).trim() : '';
        const wh = normWh(saleWh);
        const appSnapshot = JSON.parse(JSON.stringify({
            items: app?.items || [],
            wallets: app?.wallets || {},
            stockLedger: app?.stockLedger || [],
            transactions: app?.transactions || [],
            debtsReceivables: app?.debtsReceivables || [],
            salesOrders: app?.salesOrders || [],
            fifo: app?.fifo || null
        }));

        const restoreAll = async (snapToken) => {
            if (app) {
                app.items = JSON.parse(JSON.stringify(appSnapshot.items));
                app.wallets = JSON.parse(JSON.stringify(appSnapshot.wallets));
                app.stockLedger = JSON.parse(JSON.stringify(appSnapshot.stockLedger));
                app.transactions = JSON.parse(JSON.stringify(appSnapshot.transactions));
                app.debtsReceivables = JSON.parse(JSON.stringify(appSnapshot.debtsReceivables));
                app.salesOrders = JSON.parse(JSON.stringify(appSnapshot.salesOrders));
                app.fifo = appSnapshot.fifo ? JSON.parse(JSON.stringify(appSnapshot.fifo)) : appSnapshot.fifo;
            }
            if (Fifo && snapToken && typeof Fifo.restoreFifoSnapshot === 'function') {
                await Fifo.restoreFifoSnapshot(snapToken);
            }
        };

        let fifoSnapToken = null;
        try {
            if (Fifo && typeof Fifo.createFifoSnapshot === 'function') {
                fifoSnapToken = await Fifo.createFifoSnapshot();
            }

            // 1. Lepaskan / kembalikan terlebih dahulu alokasi FIFO milik faktur lama
            if (old && Fifo && typeof Fifo.reverseFifoDoc === 'function') {
                if (oldDocId) await Fifo.reverseFifoDoc(oldDocId, 'OUT');
                if (oldInvNo && oldInvNo !== oldDocId) await Fifo.reverseFifoDoc(oldInvNo, 'OUT');
            }

            // 2. Validasi stok baru setelah alokasi lama dikembalikan (dalam satuan dasar)
            const totalBaseByCode = new Map();
            for (const di of draftItems) {
                const ck = normCode(di?.code);
                if (!ck) continue;
                const it = (app?.items || []).find(x => normCode(x.code) === ck);
                const qty = Math.max(0, Number(di?.qty) || 0);
                if (qty <= 0 || !it || (Fifo && typeof Fifo.isExemptItem === 'function' && Fifo.isExemptItem(it))) continue;
                const unitCode = di?.unit || it.unit || 'PCS';
                const baseQty = (Fifo && typeof Fifo.toBaseQty === 'function')
                    ? Fifo.toBaseQty(qty, unitCode, it)
                    : qty;
                totalBaseByCode.set(ck, roundQty((totalBaseByCode.get(ck) || 0) + baseQty));
            }

            for (const [ck, reqBase] of totalBaseByCode.entries()) {
                if (reqBase <= 0) continue;
                const it = (app?.items || []).find(x => normCode(x.code) === ck);
                if (!it) continue;
                const avail = (Fifo && typeof Fifo.getAvailableLayerStock === 'function')
                    ? Fifo.getAvailableLayerStock(it.code, wh, dateIso)
                    : (typeof fallbackStockFn === 'function' ? Number(fallbackStockFn(it.code, wh)) || 0 : (Number(it.stock) || 0));
                if (avail <= 0 || reqBase > avail) {
                    const msg = (Fifo && typeof Fifo.formatInsufficientStockMessage === 'function')
                        ? Fifo.formatInsufficientStockMessage(it.code, it.name, wh, avail, reqBase)
                        : `Stok Tidak Cukup — Kode: ${it.code}, Nama: ${it.name || ''}, Gudang: ${wh}. Sisa stok tersedia: ${avail}, diminta: ${reqBase}.`;
                    const err = new Error(msg);
                    err.code = 'P0001';
                    err.isStockError = true;
                    throw err;
                }
            }

            // 3. Potong FIFO ulang dengan docNo asli (mempertahankan hppMethod & timestamp WIB)
            let totalModal = 0;
            const newQtyMap = new Map();
            const soldItems = [];
            for (let sIdx = 0; sIdx < draftItems.length; sIdx++) {
                const di = draftItems[sIdx];
                const ck = normCode(di?.code);
                const it = (app?.items || []).find(x => normCode(x.code) === ck);
                const qty = Math.max(0, Number(di?.qty) || 0);
                const price = Math.max(0, Number(di?.price) || 0);
                let unitCost = (di?.cost !== undefined && di?.cost !== null) ? Number(di.cost) || 0 : (Number(it && it.cost) || 0);
                let lineModal = unitCost * qty;
                let fifoAllocations = [];

                const isExemptSale = Boolean(it && Fifo && typeof Fifo.isExemptItem === 'function' && Fifo.isExemptItem(it));
                if (qty > 0 && it && Fifo && !isExemptSale) {
                    const fifoRes = await Fifo.consumeFifo({
                        itemCode: it.code,
                        warehouseCode: wh,
                        outType: 'PENJUALAN',
                        outDocNo: cleanDocNo,
                        outDetailId: `${cleanDocNo}#${sIdx + 1}`,
                        trxTimestamp: dateIso,
                        qty,
                        unit: di?.unit || it.unit || 'PCS',
                        allowNegative: false,
                        fallbackUnitCost: unitCost
                    });
                    if (fifoRes) {
                        lineModal = Number(fifoRes.total_hpp) || 0;
                        unitCost = Number(fifoRes.avg_unit_cost) || unitCost;
                        fifoAllocations = Array.isArray(fifoRes.allocations) ? fifoRes.allocations : [];
                    }
                } else if (isExemptSale) {
                    lineModal = 0;
                    unitCost = 0;
                }

                totalModal += lineModal;
                if (ck) newQtyMap.set(ck, (newQtyMap.get(ck) || 0) + qty);
                const subtotal = typeof calcLineSubtotalFn === 'function'
                    ? calcLineSubtotalFn(di)
                    : (qty * price);
                soldItems.push({
                    code: di.code,
                    name: di.name,
                    unit: di.unit || (it && it.unit) || 'PCS',
                    qty,
                    price,
                    potPct: Math.max(0, Math.min(100, Number(di.potPct) || 0)),
                    taxPct: Math.max(0, Math.min(100, Number(di.taxPct) || 0)),
                    cost: unitCost,
                    totalHpp: lineModal,
                    fifoAllocations,
                    subtotal,
                    fromOrder: Boolean(di.fromOrder)
                });
            }

            return {
                ok: true,
                docNo: cleanDocNo,
                totalModal,
                newQtyMap,
                soldItems,
                fifoSnapToken,
                rollback: () => restoreAll(fifoSnapToken),
                commit: async () => {
                    if (Fifo && fifoSnapToken && typeof Fifo.discardFifoSnapshot === 'function') {
                        await Fifo.discardFifoSnapshot(fifoSnapToken);
                    }
                    fifoSnapToken = null;
                }
            };
        } catch (err) {
            await restoreAll(fifoSnapToken).catch(rbErr => console.error('Sale FIFO rollback error:', rbErr));
            return {
                ok: false,
                code: err?.code || '',
                isStockError: Boolean(err?.isStockError || err?.code === 'P0001'),
                error: err?.message || 'Gagal memproses alokasi FIFO penjualan.'
            };
        }
    }

    global.CascadeEngine = {
        runPurchaseSaveCascade,
        runPurchaseDeleteCascade,
        runVoucherAssemblySaveCascade,
        runVoucherAssemblyDeleteCascade,
        runSaleSaveCascade,
        isRunning: () => _cascadeRunning
    };
})(window);
