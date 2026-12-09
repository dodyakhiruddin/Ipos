import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FIFO_DATA_DIR = path.resolve(__dirname, '..', '..', '.data', 'fifo');

fs.mkdirSync(FIFO_DATA_DIR, { recursive: true });

const fifoLocks = new Map();
const tenantFifoCache = new Map();

function sanitizeTenantId(raw) {
  const tid = String(raw || '').trim();
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(tid)) return null;
  return tid;
}

function normCode(raw) {
  return String(raw || '').trim().toUpperCase();
}

function normWarehouse(raw) {
  return String(raw || 'UTM').trim().toUpperCase() || 'UTM';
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

function parseTimestampIso(raw) {
  if (!raw) return new Date().toISOString();
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function getJakartaYearMonth(iso) {
  const d = new Date(parseTimestampIso(iso));
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit'
  });
  const parts = fmt.formatToParts(d);
  const year = Number(parts.find(p => p.type === 'year')?.value || d.getUTCFullYear());
  const month = Number(parts.find(p => p.type === 'month')?.value || (d.getUTCMonth() + 1));
  return { year, month };
}

function getFifoFilePath(tid) {
  const filePath = path.resolve(FIFO_DATA_DIR, `${tid}.json`);
  if (!filePath.startsWith(FIFO_DATA_DIR + path.sep)) return null;
  return filePath;
}

function createEmptyStore(tid) {
  return {
    tenantId: tid,
    nextLayerId: 1,
    nextAllocId: 1,
    nextPeriodId: 1,
    stock_layers: [],
    stock_layer_allocations: [],
    accounting_periods: [],
    updatedAt: new Date().toISOString()
  };
}

function readFifoStore(rawTid) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw new Error('Tenant ID tidak valid');
  if (tenantFifoCache.has(tid)) return tenantFifoCache.get(tid);

  const filePath = getFifoFilePath(tid);
  if (!filePath || !fs.existsSync(filePath)) {
    const empty = createEmptyStore(tid);
    tenantFifoCache.set(tid, empty);
    return empty;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const store = {
      tenantId: tid,
      nextLayerId: Number(parsed?.nextLayerId) || 1,
      nextAllocId: Number(parsed?.nextAllocId) || 1,
      nextPeriodId: Number(parsed?.nextPeriodId) || 1,
      stock_layers: Array.isArray(parsed?.stock_layers) ? parsed.stock_layers : [],
      stock_layer_allocations: Array.isArray(parsed?.stock_layer_allocations) ? parsed.stock_layer_allocations : [],
      accounting_periods: Array.isArray(parsed?.accounting_periods) ? parsed.accounting_periods : [],
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString()
    };
    tenantFifoCache.set(tid, store);
    return store;
  } catch (e) {
    console.warn(`Failed reading FIFO store for ${tid}:`, e);
    const empty = createEmptyStore(tid);
    tenantFifoCache.set(tid, empty);
    return empty;
  }
}

function writeFifoStore(rawTid, store) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw new Error('Tenant ID tidak valid');
  const filePath = getFifoFilePath(tid);
  if (!filePath) throw new Error('Invalid FIFO tenant path');
  store.updatedAt = new Date().toISOString();
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store), 'utf8');
  fs.renameSync(tmpPath, filePath);
  tenantFifoCache.set(tid, store);
}

async function withFifoLock(lockKey, fn) {
  const prev = fifoLocks.get(lockKey) || Promise.resolve();
  let release;
  const next = new Promise(res => { release = res; });
  fifoLocks.set(lockKey, next);
  try {
    await prev;
    return await fn();
  } finally {
    release();
    if (fifoLocks.get(lockKey) === next) {
      fifoLocks.delete(lockKey);
    }
  }
}

function makeFifoError(message, code = 'P0001') {
  const err = new Error(message);
  err.code = code;
  err.isFifoRuleError = true;
  return err;
}

function assertPeriodOpen(store, tid, trxTimestamp) {
  const { year, month } = getJakartaYearMonth(trxTimestamp);
  const hit = (store.accounting_periods || []).find(p =>
    p && p.tenant_id === tid && Number(p.period_year) === year && Number(p.period_month) === month
  );
  if (hit && hit.is_closed) {
    throw makeFifoError(
      `Periode akuntansi ${String(month).padStart(2, '0')}/${year} untuk tenant ${tid} sudah Tutup Buku dan terkunci.`,
      'P0001'
    );
  }
}

function sortLayersChronologically(a, b) {
  const ta = Date.parse(a.trx_timestamp) || 0;
  const tb = Date.parse(b.trx_timestamp) || 0;
  if (ta !== tb) return ta - tb;
  return (Number(a.id) || 0) - (Number(b.id) || 0);
}

function recalculateItemFifoInStore(store, tid, itemCode, warehouseCode, allowNegative = false, fallbackUnitCost = 0) {
  const item = normCode(itemCode);
  const wh = normWarehouse(warehouseCode);
  const fallbackCost = roundCost(fallbackUnitCost);

  // Kumpulkan event keluar unik untuk (tenant, item, wh)
  const eventMap = new Map();
  const keptAllocs = [];
  for (const a of (store.stock_layer_allocations || [])) {
    if (a.tenant_id === tid && normCode(a.item_code) === item && normWarehouse(a.warehouse_code) === wh) {
      const key = `${a.out_type}::${a.out_doc_no}::${a.out_detail_id}`;
      const existing = eventMap.get(key);
      if (!existing) {
        eventMap.set(key, {
          out_type: a.out_type,
          out_doc_no: a.out_doc_no,
          out_detail_id: a.out_detail_id,
          trx_timestamp: a.trx_timestamp,
          qty_needed: roundQty(a.qty_taken),
          fallback_cost: roundCost(a.unit_cost) || fallbackCost
        });
      } else {
        existing.qty_needed = roundQty(existing.qty_needed + Number(a.qty_taken));
        if (Date.parse(a.trx_timestamp) < Date.parse(existing.trx_timestamp)) {
          existing.trx_timestamp = a.trx_timestamp;
        }
        if (Number(a.unit_cost) > 0 && !existing.fallback_cost) {
          existing.fallback_cost = roundCost(a.unit_cost);
        }
      }
    } else {
      keptAllocs.push(a);
    }
  }

  // Reset qty_remaining pada semua layer item+wh ini
  const itemLayers = [];
  for (const sl of (store.stock_layers || [])) {
    if (sl.tenant_id === tid && normCode(sl.item_code) === item && normWarehouse(sl.warehouse_code) === wh) {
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
    if (dCmp !== 0) return dCmp;
    return String(a.out_detail_id || '').localeCompare(String(b.out_detail_id || ''));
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
        id: store.nextAllocId++,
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
        throw makeFifoError(
          `Rekalkulasi FIFO gagal untuk item ${item} gudang ${wh} pada dokumen ${ev.out_doc_no}: stok tidak mencukupi (kurang ${need}).`,
          'P0001'
        );
      }
      const effCost = roundCost(fallbackCost || ev.fallback_cost || 0);
      const sub = roundCost(need * effCost);
      newAllocs.push({
        id: store.nextAllocId++,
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

  store.stock_layer_allocations = keptAllocs.concat(newAllocs);
  const totalRemaining = roundQty(itemLayers.reduce((s, l) => s + roundQty(l.qty_remaining), 0));

  return {
    ok: true,
    tenant_id: tid,
    item_code: item,
    warehouse_code: wh,
    replayed_events: outEvents.length,
    deficit_events: deficitEvents,
    qty_remaining: totalRemaining,
    doc_hpp_map: docHppMap
  };
}

export async function getFifoState(rawTid) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const store = readFifoStore(tid);
  return {
    ok: true,
    tenant_id: tid,
    stock_layers: store.stock_layers,
    stock_layer_allocations: store.stock_layer_allocations,
    accounting_periods: store.accounting_periods,
    updatedAt: store.updatedAt
  };
}

export async function createStockLayer(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const item = normCode(params.item_code || params.itemCode);
  const wh = normWarehouse(params.warehouse_code || params.warehouseCode);
  if (!item) throw makeFifoError('Kode barang wajib diisi.');
  const qtyIn = roundQty(params.qty_in ?? params.qtyIn);
  if (qtyIn <= 0) throw makeFifoError('Kuantitas masuk FIFO harus lebih besar dari 0.');

  return withFifoLock(`${tid}::${item}::${wh}`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    const ts = parseTimestampIso(params.trx_timestamp || params.trxTimestamp);
    const unitCost = roundCost(params.unit_cost ?? params.unitCost);
    const sourceType = normCode(params.source_type || params.sourceType || 'PEMBELIAN');
    const sourceDocNo = String(params.source_doc_no || params.sourceDocNo || '').trim();
    const sourceDetailId = String(params.source_detail_id || params.sourceDetailId || `${sourceDocNo}#${item}`).trim();
    const allowNegative = Boolean(params.allow_negative ?? params.allowNegative);

    assertPeriodOpen(clone, tid, ts);

    const newLayer = {
      id: clone.nextLayerId++,
      tenant_id: tid,
      item_code: item,
      warehouse_code: wh,
      source_type: sourceType,
      source_doc_no: sourceDocNo,
      source_detail_id: sourceDetailId,
      trx_timestamp: ts,
      qty_in: qtyIn,
      qty_remaining: qtyIn,
      unit_cost: unitCost,
      created_at: new Date().toISOString()
    };
    clone.stock_layers.push(newLayer);

    const tsMs = Date.parse(ts) || 0;
    const needRecalc = (clone.stock_layer_allocations || []).some(a =>
      a.tenant_id === tid &&
      normCode(a.item_code) === item &&
      normWarehouse(a.warehouse_code) === wh &&
      (a.is_deficit === true || (Date.parse(a.trx_timestamp) || 0) >= tsMs)
    );

    let recalcResult = null;
    if (needRecalc) {
      recalcResult = recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, unitCost);
    }

    writeFifoStore(tid, clone);
    return {
      ok: true,
      layer_id: newLayer.id,
      tenant_id: tid,
      item_code: item,
      warehouse_code: wh,
      qty_in: qtyIn,
      unit_cost: unitCost,
      recalculated: needRecalc,
      recalculate_result: recalcResult
    };
  });
}

export async function consumeFifo(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const item = normCode(params.item_code || params.itemCode);
  const wh = normWarehouse(params.warehouse_code || params.warehouseCode);
  if (!item) throw makeFifoError('Kode barang wajib diisi.');
  const qtyReq = roundQty(params.qty_out ?? params.qtyOut ?? params.qtyRequested);
  if (qtyReq <= 0) throw makeFifoError('Kuantitas keluar FIFO harus lebih besar dari 0.');

  return withFifoLock(`${tid}::${item}::${wh}`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    const ts = parseTimestampIso(params.trx_timestamp || params.trxTimestamp);
    const tsMs = Date.parse(ts) || 0;
    const outType = normCode(params.out_type || params.outType || 'PENJUALAN');
    const outDocNo = String(params.out_doc_no || params.outDocNo || '').trim();
    const outDetailId = String(params.out_detail_id || params.outDetailId || `${outDocNo}#${item}`).trim();
    const allowNegative = Boolean(params.allow_negative ?? params.allowNegative);
    const fallbackCost = roundCost(params.fallback_unit_cost ?? params.fallbackUnitCost);

    assertPeriodOpen(clone, tid, ts);

    const candidateLayers = (clone.stock_layers || [])
      .filter(sl =>
        sl.tenant_id === tid &&
        normCode(sl.item_code) === item &&
        normWarehouse(sl.warehouse_code) === wh &&
        roundQty(sl.qty_remaining) > 0 &&
        (Date.parse(sl.trx_timestamp) || 0) <= tsMs
      )
      .sort(sortLayersChronologically);

    const totalAvail = roundQty(candidateLayers.reduce((s, l) => s + roundQty(l.qty_remaining), 0));
    if (totalAvail < qtyReq && !allowNegative) {
      throw makeFifoError(
        `Stok Item ${item} di gudang ${wh} tidak mencukupi! Tersedia: ${totalAvail}, Diminta: ${qtyReq}.`,
        'P0001'
      );
    }

    let need = qtyReq;
    let totalHpp = 0;
    let deficitQty = 0;
    const allocations = [];

    for (const layer of candidateLayers) {
      if (need <= 0) break;
      const take = roundQty(Math.min(need, layer.qty_remaining));
      const sub = roundCost(take * layer.unit_cost);
      layer.qty_remaining = roundQty(layer.qty_remaining - take);

      const alloc = {
        id: clone.nextAllocId++,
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
      clone.stock_layer_allocations.push(alloc);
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
        id: clone.nextAllocId++,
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
      clone.stock_layer_allocations.push(alloc);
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

    const hasNewerOut = (clone.stock_layer_allocations || []).some(a =>
      a.tenant_id === tid &&
      normCode(a.item_code) === item &&
      normWarehouse(a.warehouse_code) === wh &&
      (Date.parse(a.trx_timestamp) || 0) > tsMs
    );
    if (hasNewerOut) {
      recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, fallbackCost);
    }

    writeFifoStore(tid, clone);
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
  });
}

export async function recalculateItemFifo(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const item = normCode(params.item_code || params.itemCode);
  const wh = normWarehouse(params.warehouse_code || params.warehouseCode);
  if (!item) throw makeFifoError('Kode barang wajib diisi.');
  const allowNegative = Boolean(params.allow_negative ?? params.allowNegative);
  const fallbackCost = roundCost(params.fallback_unit_cost ?? params.fallbackUnitCost);

  return withFifoLock(`${tid}::${item}::${wh}`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    const res = recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, fallbackCost);
    writeFifoStore(tid, clone);
    return res;
  });
}

export async function reverseFifoDoc(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const docNo = String(params.doc_no || params.docNo || '').trim();
  const dir = normCode(params.doc_direction || params.docDirection || 'BOTH');
  if (!docNo) return { ok: true, restored_allocations: 0, deleted_layers: 0 };

  return withFifoLock(`${tid}::DOC::${docNo}`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    let restoredCount = 0;
    let deletedLayers = 0;

    if (dir === 'OUT' || dir === 'BOTH') {
      const remainAllocs = [];
      for (const alloc of (clone.stock_layer_allocations || [])) {
        if (alloc.tenant_id === tid && alloc.out_doc_no === docNo) {
          assertPeriodOpen(clone, tid, alloc.trx_timestamp);
          if (alloc.layer_id !== null && alloc.layer_id !== undefined) {
            const layer = (clone.stock_layers || []).find(sl => sl.id === alloc.layer_id && sl.tenant_id === tid);
            if (layer) {
              layer.qty_remaining = roundQty(Math.min(layer.qty_in, roundQty(layer.qty_remaining) + roundQty(alloc.qty_taken)));
            }
          }
          restoredCount++;
        } else {
          remainAllocs.push(alloc);
        }
      }
      clone.stock_layer_allocations = remainAllocs;
    }

    if (dir === 'IN' || dir === 'BOTH') {
      const remainLayers = [];
      for (const layer of (clone.stock_layers || [])) {
        if (layer.tenant_id === tid && layer.source_doc_no === docNo) {
          assertPeriodOpen(clone, tid, layer.trx_timestamp);
          const consumed = roundQty(roundQty(layer.qty_in) - roundQty(layer.qty_remaining));
          if (consumed > 0) {
            throw makeFifoError(
              `Layer dokumen ${docNo} untuk barang ${layer.item_code} sudah terpakai sebanyak ${consumed} unit oleh transaksi keluar.`,
              'P0001'
            );
          }
          deletedLayers++;
        } else {
          remainLayers.push(layer);
        }
      }
      clone.stock_layers = remainLayers;
    }

    writeFifoStore(tid, clone);
    return {
      ok: true,
      restored_allocations: restoredCount,
      deleted_layers: deletedLayers
    };
  });
}

export async function migrateExistingStockToFifo(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const items = Array.isArray(params.items) ? params.items : [];
  const defaultTs = parseTimestampIso(params.default_timestamp || params.defaultTimestamp);

  return withFifoLock(`${tid}::MIGRATE`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    let migratedCount = 0;
    let skippedCount = 0;
    const createdLayers = [];

    for (const raw of items) {
      const code = normCode(raw?.item_code || raw?.code);
      const wh = normWarehouse(raw?.warehouse_code || raw?.warehouseCode || 'UTM');
      const qty = roundQty(raw?.qty ?? raw?.stock);
      const unitCost = roundCost(raw?.unit_cost ?? raw?.cost);

      if (!code || qty <= 0) {
        skippedCount++;
        continue;
      }

      const exists = (clone.stock_layers || []).some(sl =>
        sl.tenant_id === tid && normCode(sl.item_code) === code && normWarehouse(sl.warehouse_code) === wh
      );
      if (exists) {
        skippedCount++;
        continue;
      }

      const layer = {
        id: clone.nextLayerId++,
        tenant_id: tid,
        item_code: code,
        warehouse_code: wh,
        source_type: 'SALDO_AWAL',
        source_doc_no: 'MIGRASI-SALDO-AWAL',
        source_detail_id: `MIGRASI#${wh}#${code}`,
        trx_timestamp: defaultTs,
        qty_in: qty,
        qty_remaining: qty,
        unit_cost: unitCost,
        created_at: new Date().toISOString()
      };
      clone.stock_layers.push(layer);
      createdLayers.push(layer);
      migratedCount++;
    }

    if (migratedCount > 0) {
      writeFifoStore(tid, clone);
    }

    return {
      ok: true,
      tenant_id: tid,
      migrated_count: migratedCount,
      skipped_count: skippedCount,
      created_layers: createdLayers
    };
  });
}

export async function setAccountingPeriodStatus(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const year = Number(params.period_year ?? params.periodYear);
  const month = Number(params.period_month ?? params.periodMonth);
  const isClosed = Boolean(params.is_closed ?? params.isClosed);
  const closedBy = String(params.closed_by || params.closedBy || 'ADMIN').trim();

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw makeFifoError('Tahun periode akuntansi tidak valid.');
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw makeFifoError('Bulan periode akuntansi harus antara 1 sampai 12.');
  }

  return withFifoLock(`${tid}::PERIOD::${year}-${month}`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    let rec = (clone.accounting_periods || []).find(p =>
      p.tenant_id === tid && Number(p.period_year) === year && Number(p.period_month) === month
    );
    if (!rec) {
      rec = {
        id: clone.nextPeriodId++,
        tenant_id: tid,
        period_month: month,
        period_year: year,
        is_closed: isClosed,
        closed_at: isClosed ? new Date().toISOString() : null,
        closed_by: isClosed ? closedBy : null,
        created_at: new Date().toISOString()
      };
      clone.accounting_periods.push(rec);
    } else {
      rec.is_closed = isClosed;
      rec.closed_at = isClosed ? new Date().toISOString() : null;
      rec.closed_by = isClosed ? closedBy : null;
    }
    writeFifoStore(tid, clone);
    return { ok: true, period: rec };
  });
}
