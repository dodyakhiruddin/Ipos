import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_DATA_DIR = process.env.ERAPOS_DATA_DIR || process.env.USER_DATA_PATH || path.resolve(__dirname, '..', '..', '.data');
const FIFO_DATA_DIR = path.join(BASE_DATA_DIR, 'fifo');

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

function parseTimestampIso(raw) {
  if (!raw) return nowWibIso();
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? nowWibIso() : formatWibIso(raw);
  const str = String(raw).trim();
  if (!str) return nowWibIso();
  // Interpret naive date/datetime strings consistently as WIB (+07:00)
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
    pending_supabase_ops: [],
    synced_idempotency_keys: [],
    updatedAt: nowWibIso()
  };
}

function generateIdempotencyKey(tid, op, uniqPart = '') {
  const cleanPart = String(uniqPart || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`).trim();
  return `${tid}:${op}:${cleanPart}`;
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
    const rawContent = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(rawContent);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Struktur JSON FIFO tidak valid (harus berupa objek).');
    }
    const store = {
      tenantId: tid,
      nextLayerId: Number(parsed?.nextLayerId) || 1,
      nextAllocId: Number(parsed?.nextAllocId) || 1,
      nextPeriodId: Number(parsed?.nextPeriodId) || 1,
      stock_layers: Array.isArray(parsed?.stock_layers) ? parsed.stock_layers : [],
      stock_layer_allocations: Array.isArray(parsed?.stock_layer_allocations) ? parsed.stock_layer_allocations : [],
      accounting_periods: Array.isArray(parsed?.accounting_periods) ? parsed.accounting_periods : [],
      pending_supabase_ops: Array.isArray(parsed?.pending_supabase_ops) ? parsed.pending_supabase_ops : [],
      synced_idempotency_keys: Array.isArray(parsed?.synced_idempotency_keys) ? parsed.synced_idempotency_keys : [],
      updatedAt: typeof parsed?.updatedAt === 'string' ? parseTimestampIso(parsed.updatedAt) : nowWibIso()
    };
    tenantFifoCache.set(tid, store);
    return store;
  } catch (e) {
    console.error(`[FIFO] Gagal membaca/mem-parse store FIFO korup untuk tenant ${tid} (${filePath}):`, e);
    tenantFifoCache.delete(tid);
    throw makeFifoError(`File data FIFO untuk tenant ${tid} rusak/tidak dapat dibaca. Proses dihentikan agar data tidak tertimpa.`, 'FIFO_CORRUPT_STORE');
  }
}

function writeFifoStore(rawTid, store) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw new Error('Tenant ID tidak valid');
  const filePath = getFifoFilePath(tid);
  if (!filePath) throw new Error('Invalid FIFO tenant path');
  store.updatedAt = nowWibIso();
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

function normHppMethod(raw) {
  const m = String(raw || 'FIFO').trim().toUpperCase();
  if (m === 'LIFO' || m === 'AVG' || m === 'AVERAGE') return m === 'AVERAGE' ? 'AVG' : m;
  return 'FIFO';
}

function resolvePairHppMethod(store, tid, itemCode, warehouseCode, hppMethodsMap = null, explicitFallback = null) {
  const item = normCode(itemCode);
  const wh = normWarehouse(warehouseCode);
  if (hppMethodsMap && typeof hppMethodsMap === 'object') {
    const fromMap = hppMethodsMap[item] ?? hppMethodsMap[itemCode];
    if (fromMap) return normHppMethod(fromMap);
  }
  if (explicitFallback) return normHppMethod(explicitFallback);
  const existingAlloc = (store?.stock_layer_allocations || []).find(a =>
    a && a.tenant_id === tid && normCode(a.item_code) === item && normWarehouse(a.warehouse_code) === wh && a.hpp_method
  );
  if (existingAlloc?.hpp_method) return normHppMethod(existingAlloc.hpp_method);
  const existingLayer = (store?.stock_layers || []).find(l =>
    l && l.tenant_id === tid && normCode(l.item_code) === item && normWarehouse(l.warehouse_code) === wh && l.hpp_method
  );
  if (existingLayer?.hpp_method) return normHppMethod(existingLayer.hpp_method);
  return 'FIFO';
}

function getTimestampSecondMs(raw) {
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return 0;
  return Math.floor(ms / 1000) * 1000;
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

function recalculateItemFifoInStore(store, tid, itemCode, warehouseCode, allowNegative = false, fallbackUnitCost = 0, hppMethod = 'FIFO') {
  const item = normCode(itemCode);
  const wh = normWarehouse(warehouseCode);
  const fallbackCost = roundCost(fallbackUnitCost);
  const method = normHppMethod(hppMethod);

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
        if (getTimestampSecondMs(a.trx_timestamp) < getTimestampSecondMs(existing.trx_timestamp)) {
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
    const ta = getTimestampSecondMs(a.trx_timestamp);
    const tb = getTimestampSecondMs(b.trx_timestamp);
    if (ta !== tb) return ta - tb;
    const dCmp = String(a.out_doc_no || '').localeCompare(String(b.out_doc_no || ''));
    if (dCmp !== 0) return dCmp;
    return String(a.out_detail_id || '').localeCompare(String(b.out_detail_id || ''));
  });

  const newAllocs = [];
  const docHppMap = {};
  const docAllocMap = {};
  let deficitEvents = 0;
  let totalDeficitQty = 0;

  for (const ev of outEvents) {
    let need = roundQty(ev.qty_needed);
    let evHpp = 0;
    const evTsMs = getTimestampSecondMs(ev.trx_timestamp);

    const eligibleLayers = itemLayers
      .filter(layer => roundQty(layer.qty_remaining) > 0 && getTimestampSecondMs(layer.trx_timestamp) <= evTsMs);

    if (method === 'LIFO') {
      eligibleLayers.sort(sortLayersLifo);
    } else {
      eligibleLayers.sort(sortLayersChronologically);
    }

    let avgUnitCost = 0;
    if (method === 'AVG' && eligibleLayers.length > 0) {
      let sumQty = 0;
      let sumVal = 0;
      for (const l of eligibleLayers) {
        const rq = roundQty(l.qty_remaining);
        sumQty += rq;
        sumVal += rq * roundCost(l.unit_cost);
      }
      avgUnitCost = sumQty > 0 ? roundCost(sumVal / sumQty) : 0;
    }

    for (const layer of eligibleLayers) {
      if (need <= 0) break;
      const avail = roundQty(layer.qty_remaining);
      if (avail <= 0) continue;

      const take = roundQty(Math.min(need, avail));
      const appliedUnitCost = method === 'AVG' ? avgUnitCost : roundCost(layer.unit_cost);
      const sub = roundCost(take * appliedUnitCost);
      layer.qty_remaining = roundQty(avail - take);

      const alloc = {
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
        unit_cost: appliedUnitCost,
        subtotal_hpp: sub,
        hpp_method: method,
        is_deficit: false,
        created_at: nowWibIso()
      };
      newAllocs.push(alloc);
      if (!docAllocMap[ev.out_doc_no]) docAllocMap[ev.out_doc_no] = [];
      docAllocMap[ev.out_doc_no].push({
        batch_id: layer.id,
        layer_id: layer.id,
        source_doc_no: layer.source_doc_no,
        item_code: item,
        warehouse_code: wh,
        qty_taken: take,
        unit_cost: appliedUnitCost,
        subtotal_hpp: sub,
        hpp_method: method
      });

      need = roundQty(need - take);
      evHpp += sub;
    }

    if (need > 0) {
      if (!allowNegative) {
        throw makeFifoError(
          `Stok Tidak Cukup — Rekalkulasi ${method} gagal untuk item ${item} gudang ${wh} pada dokumen ${ev.out_doc_no} (kurang ${need}).`,
          'P0001'
        );
      }
      const effCost = roundCost(fallbackCost || ev.fallback_cost || avgUnitCost || 0);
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

  store.stock_layer_allocations = keptAllocs.concat(newAllocs);
  const totalRemaining = roundQty(itemLayers.reduce((s, l) => s + roundQty(l.qty_remaining), 0));

  return {
    ok: true,
    tenant_id: tid,
    item_code: item,
    warehouse_code: wh,
    hpp_method: method,
    replayed_events: outEvents.length,
    deficit_events: deficitEvents,
    deficit_qty: totalDeficitQty,
    qty_remaining: totalRemaining,
    doc_hpp_map: docHppMap,
    doc_alloc_map: docAllocMap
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
    const allowNegative = false;
    const hppMethod = normHppMethod(params.hpp_method || params.hppMethod);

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
      hpp_method: hppMethod,
      created_at: nowWibIso()
    };
    clone.stock_layers.push(newLayer);

    const tsMs = getTimestampSecondMs(ts);
    const needRecalc = (clone.stock_layer_allocations || []).some(a =>
      a.tenant_id === tid &&
      normCode(a.item_code) === item &&
      normWarehouse(a.warehouse_code) === wh &&
      (a.is_deficit === true || getTimestampSecondMs(a.trx_timestamp) >= tsMs)
    );

    let recalcResult = null;
    if (needRecalc) {
      recalcResult = recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, unitCost, hppMethod);
    }

    if (!Array.isArray(clone.pending_supabase_ops)) clone.pending_supabase_ops = [];
    clone.pending_supabase_ops.push({
      idempotency_key: generateIdempotencyKey(tid, 'create_layer', `${sourceDocNo}#${sourceDetailId}#${ts}#${qtyIn}#${unitCost}`),
      op: 'create_layer',
      item_code: item,
      warehouse_code: wh,
      hpp_method: hppMethod,
      need_recalc: needRecalc,
      payload: {
        p_tenant_id: tid,
        p_item_code: item,
        p_warehouse_code: wh,
        p_source_type: sourceType,
        p_source_doc_no: sourceDocNo,
        p_source_detail_id: sourceDetailId,
        p_trx_timestamp: ts,
        p_qty_in: qtyIn,
        p_unit_cost: unitCost,
        p_allow_negative: false
      },
      at: nowWibIso()
    });
    if (clone.pending_supabase_ops.length > 5000) {
      clone.pending_supabase_ops = clone.pending_supabase_ops.slice(-5000);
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
    const tsMs = getTimestampSecondMs(ts);
    const outType = normCode(params.out_type || params.outType || 'PENJUALAN');
    const outDocNo = String(params.out_doc_no || params.outDocNo || '').trim();
    const outDetailId = String(params.out_detail_id || params.outDetailId || `${outDocNo}#${item}`).trim();
    const itemName = String(params.item_name || params.itemName || '').trim();
    const hppMethod = normHppMethod(params.hpp_method || params.hppMethod);
    const allowNegative = false;
    const fallbackCost = roundCost(params.fallback_unit_cost ?? params.fallbackUnitCost);

    assertPeriodOpen(clone, tid, ts);

    const candidateLayers = (clone.stock_layers || [])
      .filter(sl =>
        sl.tenant_id === tid &&
        normCode(sl.item_code) === item &&
        normWarehouse(sl.warehouse_code) === wh &&
        roundQty(sl.qty_remaining) > 0 &&
        getTimestampSecondMs(sl.trx_timestamp) <= tsMs
      );
    if (hppMethod === 'LIFO') {
      candidateLayers.sort(sortLayersLifo);
    } else {
      candidateLayers.sort(sortLayersChronologically);
    }

    const totalAvail = roundQty(candidateLayers.reduce((s, l) => s + roundQty(l.qty_remaining), 0));
    if (totalAvail < qtyReq && !allowNegative) {
      throw makeFifoError(
        `Stok Tidak Cukup — Kode: ${item}${itemName ? ', Nama: ' + itemName : ''}, Gudang: ${wh}. Sisa stok tersedia: ${totalAvail}, diminta: ${qtyReq}.`,
        'P0001'
      );
    }

    let avgUnitCost = 0;
    if (hppMethod === 'AVG' && candidateLayers.length > 0) {
      let sumQty = 0;
      let sumVal = 0;
      for (const l of candidateLayers) {
        const rq = roundQty(l.qty_remaining);
        sumQty += rq;
        sumVal += rq * roundCost(l.unit_cost);
      }
      avgUnitCost = sumQty > 0 ? roundCost(sumVal / sumQty) : 0;
    }

    let need = qtyReq;
    let totalHpp = 0;
    let deficitQty = 0;
    const allocations = [];

    for (const layer of candidateLayers) {
      if (need <= 0) break;
      const take = roundQty(Math.min(need, layer.qty_remaining));
      const appliedUnitCost = hppMethod === 'AVG' ? avgUnitCost : roundCost(layer.unit_cost);
      const sub = roundCost(take * appliedUnitCost);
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
        unit_cost: appliedUnitCost,
        subtotal_hpp: sub,
        hpp_method: hppMethod,
        is_deficit: false,
        created_at: nowWibIso()
      };
      clone.stock_layer_allocations.push(alloc);
      allocations.push({
        allocation_id: alloc.id,
        batch_id: layer.id,
        layer_id: layer.id,
        source_doc_no: layer.source_doc_no,
        qty_taken: take,
        unit_cost: appliedUnitCost,
        subtotal_hpp: sub,
        hpp_method: hppMethod,
        is_deficit: false
      });

      totalHpp += sub;
      need = roundQty(need - take);
    }

    const hasNewerOut = (clone.stock_layer_allocations || []).some(a =>
      a.tenant_id === tid &&
      normCode(a.item_code) === item &&
      normWarehouse(a.warehouse_code) === wh &&
      getTimestampSecondMs(a.trx_timestamp) > tsMs
    );
    let recalcResult = null;
    if (hasNewerOut) {
      recalcResult = recalculateItemFifoInStore(clone, tid, item, wh, false, fallbackCost, hppMethod);
      // Refresh returned allocations & HPP from recalculated state to prevent stale results
      const layerMap = new Map((clone.stock_layers || []).filter(sl => sl.tenant_id === tid).map(sl => [sl.id, sl]));
      const refreshedAllocs = (clone.stock_layer_allocations || []).filter(a =>
        a.tenant_id === tid &&
        normCode(a.item_code) === item &&
        normWarehouse(a.warehouse_code) === wh &&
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
            hpp_method: normHppMethod(ra.hpp_method || hppMethod),
            is_deficit: Boolean(ra.is_deficit)
          });
        }
      }
    }

    if (!Array.isArray(clone.pending_supabase_ops)) clone.pending_supabase_ops = [];
    clone.pending_supabase_ops.push({
      idempotency_key: generateIdempotencyKey(tid, 'consume', `${outType}#${outDocNo}#${outDetailId}#${ts}#${qtyReq}`),
      op: 'consume',
      item_code: item,
      warehouse_code: wh,
      hpp_method: hppMethod,
      need_recalc: hasNewerOut,
      payload: {
        p_tenant_id: tid,
        p_item_code: item,
        p_warehouse_code: wh,
        p_out_type: outType,
        p_out_doc_no: outDocNo,
        p_out_detail_id: outDetailId,
        p_trx_timestamp: ts,
        p_qty_out: qtyReq,
        p_allow_negative: false,
        p_fallback_unit_cost: fallbackCost,
        p_hpp_method: hppMethod
      },
      at: nowWibIso()
    });
    if (clone.pending_supabase_ops.length > 5000) {
      clone.pending_supabase_ops = clone.pending_supabase_ops.slice(-5000);
    }

    writeFifoStore(tid, clone);
    return {
      ok: true,
      tenant_id: tid,
      item_code: item,
      warehouse_code: wh,
      out_doc_no: outDocNo,
      out_detail_id: outDetailId,
      hpp_method: hppMethod,
      total_qty: qtyReq,
      total_hpp: roundCurrency(totalHpp),
      avg_unit_cost: qtyReq > 0 ? roundCost(totalHpp / qtyReq) : 0,
      deficit_qty: deficitQty,
      recalculated: hasNewerOut,
      recalculate_result: recalcResult,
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
  const hppMethod = normHppMethod(params.hpp_method || params.hppMethod);

  return withFifoLock(`${tid}::${item}::${wh}`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    const res = recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, fallbackCost, hppMethod);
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

    if (!Array.isArray(clone.pending_supabase_ops)) clone.pending_supabase_ops = [];
    clone.pending_supabase_ops.push({
      idempotency_key: generateIdempotencyKey(tid, 'reverse_doc', `${docNo}#${dir}#${Date.now().toString(36)}`),
      op: 'reverse_doc',
      payload: { p_tenant_id: tid, p_doc_no: docNo, p_doc_direction: dir },
      at: nowWibIso()
    });

    writeFifoStore(tid, clone);
    return {
      ok: true,
      restored_allocations: restoredCount,
      deleted_layers: deletedLayers
    };
  });
}

export async function reconcileInDocLayers(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const docNo = String(params.doc_no || params.docNo || '').trim();
  if (!docNo) throw makeFifoError('Nomor dokumen wajib diisi.');
  const trxTs = parseTimestampIso(params.trx_timestamp || params.trxTimestamp);
  const wh = normWarehouse(params.warehouse_code || params.warehouseCode || 'UTM');
  const sourceType = normCode(params.source_type || params.sourceType || 'PEMBELIAN');
  const allowNegative = Boolean(params.allow_negative ?? params.allowNegative);
  const hppMethodsMap = (params.hpp_methods || params.hppMethods || null);
  const hppMethodFallback = params.hpp_method || params.hppMethod || null;
  const newLines = Array.isArray(params.items) ? params.items : [];

  return withFifoLock(`${tid}::DOC::${docNo}`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    assertPeriodOpen(clone, tid, trxTs);

    const existingLayers = (clone.stock_layers || []).filter(sl => sl.tenant_id === tid && sl.source_doc_no === docNo);
    for (const l of existingLayers) {
      assertPeriodOpen(clone, tid, l.trx_timestamp);
    }

    // Aggregate desired quantities per item_code for this doc
    const desiredByCode = new Map();
    newLines.forEach((ln, idx) => {
      const code = normCode(ln.item_code || ln.code);
      const qty = roundQty(ln.qty_in ?? ln.qty);
      if (!code || qty <= 0) return;
      const cost = roundCost(ln.unit_cost ?? ln.cost);
      if (!desiredByCode.has(code)) {
        desiredByCode.set(code, { code, qty, cost, detailId: `${docNo}#${idx + 1}` });
      } else {
        const cur = desiredByCode.get(code);
        const totalSub = cur.qty * cur.cost + qty * cost;
        cur.qty = roundQty(cur.qty + qty);
        cur.cost = cur.qty > 0 ? roundCost(totalSub / cur.qty) : cost;
      }
    });

    const consumedByCode = new Map();
    const consumedLayersByCode = new Map();
    existingLayers.forEach(l => {
      const ck = normCode(l.item_code);
      const cons = roundQty(Math.max(0, roundQty(l.qty_in) - roundQty(l.qty_remaining)));
      consumedByCode.set(ck, roundQty((consumedByCode.get(ck) || 0) + cons));
      if (cons > 0) {
        if (!consumedLayersByCode.has(ck)) consumedLayersByCode.set(ck, []);
        consumedLayersByCode.get(ck).push(l.id);
      }
    });

    for (const [ck, cons] of consumedByCode.entries()) {
      if (cons <= 0) continue;
      const d = desiredByCode.get(ck);
      if (!d) {
        throw makeFifoError(`Barang ${ck} pada dokumen ${docNo} tidak dapat dihapus karena sudah terpakai ${cons} unit oleh transaksi keluar.`, 'P0001');
      }
      if (d.qty < cons) {
        throw makeFifoError(`Jumlah barang ${ck} pada dokumen ${docNo} (${d.qty}) tidak boleh dikurangi di bawah jumlah terpakai (${cons} unit).`, 'P0001');
      }
      const existingWhs = existingLayers
        .filter(l => normCode(l.item_code) === ck && roundQty(l.qty_in) - roundQty(l.qty_remaining) > 0)
        .map(l => normWarehouse(l.warehouse_code));
      if (existingWhs.some(ew => ew !== wh)) {
        throw makeFifoError(`Gudang dokumen ${docNo} untuk barang ${ck} tidak dapat diubah karena stok batch sudah terpakai ${cons} unit oleh transaksi keluar.`, 'P0001');
      }
    }

    const recalcPairs = new Set();
    const keptLayers = [];
    // Track remaining desired qty across multiple consumed layers for the same item_code
    const remainingDesiredQty = new Map();
    const processedConsumedCount = new Map();
    for (const [ck, d] of desiredByCode.entries()) {
      remainingDesiredQty.set(ck, roundQty(d.qty));
      processedConsumedCount.set(ck, 0);
    }

    for (const sl of (clone.stock_layers || [])) {
      if (sl.tenant_id !== tid || sl.source_doc_no !== docNo) {
        keptLayers.push(sl);
        continue;
      }
      const ck = normCode(sl.item_code);
      const cons = roundQty(Math.max(0, roundQty(sl.qty_in) - roundQty(sl.qty_remaining)));
      if (cons > 0) {
        const d = desiredByCode.get(ck);
        const totalConsLayers = (consumedLayersByCode.get(ck) || []).length;
        const idx = processedConsumedCount.get(ck) || 0;
        processedConsumedCount.set(ck, idx + 1);
        const isLastConsLayer = (idx + 1) >= totalConsLayers;

        if (d) {
          const prevQty = roundQty(sl.qty_in);
          const prevTsMs = Date.parse(sl.trx_timestamp) || 0;
          const nextTsMs = Date.parse(trxTs) || 0;
          const prevCost = roundCost(sl.unit_cost);
          const nextCost = roundCost(d.cost);
          const remQty = remainingDesiredQty.get(ck) ?? cons;
          // Non-last consumed layers keep only their consumed portion; last consumed layer absorbs remaining qty
          const nextLayerQty = isLastConsLayer ? roundQty(Math.max(cons, remQty)) : cons;
          remainingDesiredQty.set(ck, roundQty(Math.max(0, remQty - nextLayerQty)));

          if (nextLayerQty !== prevQty || prevTsMs !== nextTsMs || prevCost !== nextCost) {
            sl.qty_in = nextLayerQty;
            sl.qty_remaining = roundQty(Math.max(0, nextLayerQty - cons));
            sl.trx_timestamp = trxTs;
            sl.unit_cost = nextCost;
            recalcPairs.add(`${ck}::${normWarehouse(sl.warehouse_code)}`);
          }
          if (isLastConsLayer) {
            desiredByCode.delete(ck);
          }
        }
        keptLayers.push(sl);
      } else {
        recalcPairs.add(`${ck}::${normWarehouse(sl.warehouse_code)}`);
      }
    }

    clone.stock_layers = keptLayers;

    for (const [ck, d] of desiredByCode.entries()) {
      const layerMethod = resolvePairHppMethod(clone, tid, ck, wh, hppMethodsMap, hppMethodFallback);
      clone.stock_layers.push({
        id: clone.nextLayerId++,
        tenant_id: tid,
        item_code: ck,
        warehouse_code: wh,
        source_type: sourceType,
        source_doc_no: docNo,
        source_detail_id: d.detailId,
        trx_timestamp: trxTs,
        qty_in: d.qty,
        qty_remaining: d.qty,
        unit_cost: d.cost,
        hpp_method: layerMethod,
        created_at: nowWibIso()
      });
      recalcPairs.add(`${ck}::${wh}`);
    }

    const docHppMap = {};
    for (const pair of recalcPairs) {
      const [item, w] = pair.split('::');
      const pairMethod = resolvePairHppMethod(clone, tid, item, w, hppMethodsMap, hppMethodFallback);
      const r = recalculateItemFifoInStore(clone, tid, item, w, allowNegative, 0, pairMethod);
      if (r && r.doc_hpp_map) {
        for (const [dNo, hppVal] of Object.entries(r.doc_hpp_map)) {
          docHppMap[dNo] = roundCurrency((docHppMap[dNo] || 0) + (Number(hppVal) || 0));
        }
      }
    }

    writeFifoStore(tid, clone);
    return {
      ok: true,
      doc_no: docNo,
      recalculated_pairs: recalcPairs.size,
      recalculate_result: recalcPairs.size > 0 ? { doc_hpp_map: docHppMap } : null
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
        created_at: nowWibIso()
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

function isOpeningDocNo(docNo) {
  const d = String(docNo || '').trim().toUpperCase();
  return d === 'SALDO-AWAL' || d === 'MIGRASI-SALDO-AWAL' || d === 'INITIAL_MASTER' || d === 'INITIAL-MASTER';
}

function isInitialMasterLayer(layer) {
  if (!layer) return false;
  const doc = String(layer.source_doc_no || '').trim().toUpperCase();
  const src = String(layer.source_type || '').trim().toUpperCase();
  return doc === 'INITIAL_MASTER' || doc === 'INITIAL-MASTER' || src === 'INITIAL_MASTER';
}

export async function reconcileOpeningLayers(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');

  const entries = Array.isArray(params.entries) ? params.entries : [];
  const removedPairs = Array.isArray(params.removed_pairs || params.removedPairs) ? (params.removed_pairs || params.removedPairs) : [];
  const defaultTs = parseTimestampIso(params.trx_timestamp || params.trxTimestamp || params.default_timestamp);
  const allowNegative = Boolean(params.allow_negative ?? params.allowNegative);

  return withFifoLock(`${tid}::RECONCILE_OPENING`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    assertPeriodOpen(clone, tid, defaultTs);

    const desiredByPair = new Map();
    for (const raw of entries) {
      const code = normCode(raw?.item_code || raw?.code);
      if (!code) continue;
      const wh = normWarehouse(raw?.warehouse_code || raw?.warehouse || 'UTM');
      const qty = roundQty(raw?.qty ?? raw?.qty_in ?? 0);
      const cost = roundCost(raw?.unit_cost ?? raw?.cost ?? 0);
      const ts = parseTimestampIso(raw?.trx_timestamp || raw?.trxTimestamp || defaultTs);
      const pairKey = `${code}::${wh}`;
      const existing = desiredByPair.get(pairKey);
      if (!existing) {
        desiredByPair.set(pairKey, { code, wh, qty, cost, ts });
      } else {
        const sub = existing.qty * existing.cost + qty * cost;
        existing.qty = roundQty(existing.qty + qty);
        existing.cost = existing.qty > 0 ? roundCost(sub / existing.qty) : cost;
        if (Date.parse(ts) < Date.parse(existing.ts)) existing.ts = ts;
      }
    }

    for (const raw of removedPairs) {
      const code = normCode(raw?.item_code || raw?.code);
      if (!code) continue;
      const wh = normWarehouse(raw?.warehouse_code || raw?.warehouse || 'UTM');
      const pairKey = `${code}::${wh}`;
      if (!desiredByPair.has(pairKey)) {
        desiredByPair.set(pairKey, { code, wh, qty: 0, cost: 0, ts: defaultTs });
      }
    }

    if (desiredByPair.size === 0) {
      return { ok: true, tenant_id: tid, updated_pairs: 0, doc_hpp_map: {} };
    }

    // Hitung total unit yang benar-benar sudah terpakai (cek baik qty_in - qty_remaining maupun stock_layer_allocations)
    const allocConsumedByLayerId = new Map();
    for (const al of (clone.stock_layer_allocations || [])) {
      if (al.tenant_id !== tid || al.is_deficit || al.layer_id === null || al.layer_id === undefined) continue;
      allocConsumedByLayerId.set(al.layer_id, roundQty((allocConsumedByLayerId.get(al.layer_id) || 0) + roundQty(al.qty_taken)));
    }

    // Validasi aturan FIFO terlebih dahulu sebelum mutasi (periode & jumlah sudah terpakai)
    const pairMeta = new Map();
    for (const [pairKey, d] of desiredByPair.entries()) {
      assertPeriodOpen(clone, tid, d.ts);
      const openingLayers = (clone.stock_layers || [])
        .filter(sl =>
          sl.tenant_id === tid &&
          normCode(sl.item_code) === d.code &&
          normWarehouse(sl.warehouse_code) === d.wh &&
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
        assertPeriodOpen(clone, tid, l.trx_timestamp);
        const byDiff = Math.max(0, roundQty(l.qty_in) - roundQty(l.qty_remaining));
        const byAlloc = allocConsumedByLayerId.get(l.id) || 0;
        const expectedRem = roundQty(Math.max(0, roundQty(l.qty_in) - byAlloc));
        if (roundQty(l.qty_remaining) !== expectedRem) {
          hasInconsistentRemaining = true;
        }
        totalConsumed = roundQty(totalConsumed + Math.max(byDiff, byAlloc));
      }

      if (d.qty < totalConsumed) {
        throw makeFifoError(
          `Jumlah Saldo Awal ${d.code} di gudang ${d.wh} (${d.qty}) tidak boleh kurang dari jumlah yang sudah terpakai transaksi keluar (${totalConsumed} unit).`,
          'P0001'
        );
      }

      pairMeta.set(pairKey, { openingLayers, totalConsumed, hasInconsistentRemaining });
    }

    const recalcPairs = new Set();
    const removeLayerIds = new Set();

    for (const [pairKey, d] of desiredByPair.entries()) {
      const { openingLayers, hasInconsistentRemaining } = pairMeta.get(pairKey);
      const hasAnyOpening = openingLayers.length > 0;
      const hadDuplicate = openingLayers.length > 1 || openingLayers.some(l => String(l.source_doc_no || '').trim().toUpperCase() === 'MIGRASI-SALDO-AWAL');

      if (d.qty <= 0) {
        for (const l of openingLayers) {
          removeLayerIds.add(l.id);
        }
        if (hasAnyOpening) recalcPairs.add(pairKey);
        continue;
      }

      let primaryLayer = openingLayers[0] || null;
      if (!primaryLayer) {
        primaryLayer = {
          id: clone.nextLayerId++,
          tenant_id: tid,
          item_code: d.code,
          warehouse_code: d.wh,
          source_type: 'SALDO_AWAL',
          source_doc_no: 'SALDO-AWAL',
          source_detail_id: `SALDO-AWAL#${d.wh}#${d.code}`,
          trx_timestamp: d.ts,
          qty_in: d.qty,
          qty_remaining: d.qty,
          unit_cost: d.cost,
          created_at: nowWibIso()
        };
        clone.stock_layers.push(primaryLayer);
        recalcPairs.add(pairKey);
      } else {
        const changed = (
          hadDuplicate ||
          hasInconsistentRemaining ||
          roundQty(primaryLayer.qty_in) !== d.qty ||
          roundCost(primaryLayer.unit_cost) !== d.cost ||
          (Date.parse(primaryLayer.trx_timestamp) || 0) !== (Date.parse(d.ts) || 0)
        );
        if (changed) {
          primaryLayer.source_type = 'SALDO_AWAL';
          primaryLayer.source_doc_no = 'SALDO-AWAL';
          primaryLayer.source_detail_id = `SALDO-AWAL#${d.wh}#${d.code}`;
          primaryLayer.trx_timestamp = d.ts;
          primaryLayer.qty_in = d.qty;
          primaryLayer.qty_remaining = d.qty;
          primaryLayer.unit_cost = d.cost;

          for (let i = 1; i < openingLayers.length; i++) {
            removeLayerIds.add(openingLayers[i].id);
          }
          recalcPairs.add(pairKey);
        }
      }
    }

    if (removeLayerIds.size > 0) {
      clone.stock_layers = (clone.stock_layers || []).filter(sl => !removeLayerIds.has(sl.id));
    }

    const docHppMap = {};
    const openHppMap = (params.hpp_methods || params.hppMethods || null);
    const openHppFallback = params.hpp_method || params.hppMethod || null;
    for (const pairKey of recalcPairs) {
      const [item, wh] = pairKey.split('::');
      const d = desiredByPair.get(pairKey);
      const pairMethod = resolvePairHppMethod(clone, tid, item, wh, openHppMap, openHppFallback);
      const r = recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, d?.cost || 0, pairMethod);
      if (r && r.doc_hpp_map) {
        for (const [docNo, hppVal] of Object.entries(r.doc_hpp_map)) {
          docHppMap[docNo] = roundCurrency((docHppMap[docNo] || 0) + (Number(hppVal) || 0));
        }
      }
    }

    writeFifoStore(tid, clone);
    return {
      ok: true,
      tenant_id: tid,
      updated_pairs: desiredByPair.size,
      recalculated_pairs: recalcPairs.size,
      doc_hpp_map: docHppMap
    };
  });
}

export async function deduplicateOpeningLayers(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');

  const saiList = Array.isArray(params.saldo_awal_items || params.saldoAwalItems)
    ? (params.saldo_awal_items || params.saldoAwalItems)
    : [];
  const allowNegative = Boolean(params.allow_negative ?? params.allowNegative);
  const defaultTs = params.default_timestamp || params.defaultTimestamp || null;
  const hppMethodsMap = (params.hpp_methods || params.hppMethods || null);
  const hppMethodFallback = params.hpp_method || params.hppMethod || null;

  return withFifoLock(`${tid}::DEDUP_OPENING`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));

    const saiMap = new Map();
    for (const r of saiList) {
      const code = normCode(r?.code || r?.item_code);
      if (!code) continue;
      const wh = normWarehouse(r?.warehouse || r?.warehouse_code || 'UTM');
      const pk = `${code}::${wh}`;
      const qty = Math.max(0, roundQty(r?.qty ?? 0));
      const cost = Math.max(0, roundCost(r?.cost ?? r?.unit_cost ?? 0));
      const prev = saiMap.get(pk);
      if (!prev) saiMap.set(pk, { code, wh, qty, cost });
      else {
        prev.qty = roundQty(prev.qty + qty);
        if (cost > 0) prev.cost = cost;
      }
    }

    const openingByPair = new Map();
    for (const sl of (clone.stock_layers || [])) {
      if (sl.tenant_id !== tid || !isOpeningDocNo(sl.source_doc_no)) continue;
      const pk = `${normCode(sl.item_code)}::${normWarehouse(sl.warehouse_code)}`;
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
      const isDuplicate = layers.length > 1;
      const isMigrasiWhenSaiExists = Boolean(sai && hasMigrasi);

      if (!isDuplicate && !isMigrasiWhenSaiExists) continue;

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
      if (targetQty < totalConsumed) {
        targetQty = totalConsumed;
      }
      const targetCost = (sai && sai.cost > 0) ? sai.cost : roundCost(saLayer.unit_cost);
      const targetTs = defaultTs ? parseTimestampIso(defaultTs) : (saLayer.trx_timestamp || primary.trx_timestamp);

      if (targetQty <= 0 && totalConsumed === 0) {
        for (const l of sorted) {
          removeLayerIds.add(l.id);
          removedCount++;
        }
        // Do not count fully deleted layers in dedupedCount/fixedItems
        recalcPairs.add(pk);
      } else {
        primary.source_type = 'SALDO_AWAL';
        primary.source_doc_no = 'SALDO-AWAL';
        primary.source_detail_id = `SALDO-AWAL#${normWarehouse(primary.warehouse_code)}#${normCode(primary.item_code)}`;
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
          warehouse_code: normWarehouse(primary.warehouse_code),
          qty_in: targetQty,
          had_both: hasMigrasi && hasSa,
          layer_count_before: layers.length,
          layer_count_after: 1
        });
      }
    }

    if (dedupedCount === 0 && removeLayerIds.size === 0) {
      return { ok: true, tenant_id: tid, deduped_count: 0, removed_count: 0, fixed_items: [], doc_hpp_map: {} };
    }

    if (removeLayerIds.size > 0) {
      clone.stock_layers = (clone.stock_layers || []).filter(sl => !removeLayerIds.has(sl.id));
    }

    const docHppMap = {};
    for (const pk of recalcPairs) {
      const [item, wh] = pk.split('::');
      const sai = saiMap.get(pk);
      const pairMethod = resolvePairHppMethod(clone, tid, item, wh, hppMethodsMap, hppMethodFallback);
      const r = recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, sai?.cost || 0, pairMethod);
      if (r && r.doc_hpp_map) {
        for (const [docNo, hppVal] of Object.entries(r.doc_hpp_map)) {
          docHppMap[docNo] = roundCurrency((docHppMap[docNo] || 0) + (Number(hppVal) || 0));
        }
      }
    }

    writeFifoStore(tid, clone);
    return {
      ok: true,
      tenant_id: tid,
      deduped_count: dedupedCount,
      removed_count: removedCount,
      fixed_items: fixedItems,
      doc_hpp_map: docHppMap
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
        closed_at: isClosed ? nowWibIso() : null,
        closed_by: isClosed ? closedBy : null,
        created_at: nowWibIso()
      };
      clone.accounting_periods.push(rec);
    } else {
      rec.is_closed = isClosed;
      rec.closed_at = isClosed ? nowWibIso() : null;
      rec.closed_by = isClosed ? closedBy : null;
    }
    if (!Array.isArray(clone.pending_supabase_ops)) clone.pending_supabase_ops = [];
    clone.pending_supabase_ops.push({
      idempotency_key: generateIdempotencyKey(tid, 'period', `${year}-${month}#${isClosed ? 'C' : 'O'}#${rec.closed_at || 'open'}`),
      op: 'period',
      payload: {
        tenant_id: tid,
        period_year: year,
        period_month: month,
        is_closed: isClosed,
        closed_at: rec.closed_at,
        closed_by: rec.closed_by
      },
      at: nowWibIso()
    });
    writeFifoStore(tid, clone);
    return { ok: true, period: rec };
  });
}

export function listAllTenantIds() {
  if (!fs.existsSync(FIFO_DATA_DIR)) return [];
  return fs.readdirSync(FIFO_DATA_DIR)
    .filter(f => f.endsWith('.json'))
    .map(f => sanitizeTenantId(f.slice(0, -5)))
    .filter(Boolean);
}

export async function recalculateAllFifo(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const whFilterRaw = String(params.warehouse_code || params.warehouseCode || 'ALL').trim().toUpperCase();
  const isAll = !whFilterRaw || whFilterRaw === 'ALL' || whFilterRaw === 'SEMUA';
  const allowNegative = Boolean(params.allow_negative ?? params.allowNegative);
  const fallbackMap = (params.fallback_costs && typeof params.fallback_costs === 'object') ? params.fallback_costs : {};
  const hppMethodsMap = (params.hpp_methods && typeof params.hpp_methods === 'object') ? params.hpp_methods : {};
  const docTimestamps = (params.doc_timestamps && typeof params.doc_timestamps === 'object') ? params.doc_timestamps : {};
  const initialMasterLayers = Array.isArray(params.initial_master_layers || params.initialMasterLayers)
    ? (params.initial_master_layers || params.initialMasterLayers)
    : [];
  const defaultOpeningTs = parseTimestampIso(params.default_opening_timestamp || '2000-01-01T00:00:00.000Z');

  return withFifoLock(`${tid}::RECALC_ALL`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    const pairSet = new Set();

    for (const sl of (clone.stock_layers || [])) {
      if (sl.tenant_id !== tid) continue;
      const docKey = String(sl.source_doc_no || '').trim();
      if (docKey && docTimestamps[docKey]) {
        sl.trx_timestamp = parseTimestampIso(docTimestamps[docKey]);
      }
      const item = normCode(sl.item_code);
      const wh = normWarehouse(sl.warehouse_code);
      if (!item || (!isAll && wh !== whFilterRaw)) continue;
      pairSet.add(`${item}::${wh}`);
    }
    for (const al of (clone.stock_layer_allocations || [])) {
      if (al.tenant_id !== tid) continue;
      const docKey = String(al.out_doc_no || '').trim();
      if (docKey && docTimestamps[docKey]) {
        al.trx_timestamp = parseTimestampIso(docTimestamps[docKey]);
      }
      const item = normCode(al.item_code);
      const wh = normWarehouse(al.warehouse_code);
      if (!item || (!isAll && wh !== whFilterRaw)) continue;
      pairSet.add(`${item}::${wh}`);
    }

    // Lindungi stok awal Master Data (INITIAL_MASTER) untuk barang tanpa riwayat transaksi mutasi sama sekali
    let preservedInitialMasterCount = 0;
    for (const raw of initialMasterLayers) {
      const item = normCode(raw?.item_code || raw?.code);
      const wh = normWarehouse(raw?.warehouse_code || raw?.warehouse || 'UTM');
      const qty = roundQty(raw?.qty ?? raw?.stock ?? 0);
      const unitCost = roundCost(raw?.unit_cost ?? raw?.cost ?? 0);
      if (!item || qty <= 0 || (!isAll && wh !== whFilterRaw)) continue;

      const existingLayers = (clone.stock_layers || []).filter(sl =>
        sl.tenant_id === tid && normCode(sl.item_code) === item && normWarehouse(sl.warehouse_code) === wh
      );
      const hasAllocs = (clone.stock_layer_allocations || []).some(al =>
        al.tenant_id === tid && normCode(al.item_code) === item && normWarehouse(al.warehouse_code) === wh
      );
      const hasNonInitialLayer = existingLayers.some(sl => !isInitialMasterLayer(sl));
      if (hasAllocs || hasNonInitialLayer) continue;

      const existingInit = existingLayers.find(sl => isInitialMasterLayer(sl));
      const ts = parseTimestampIso(raw?.trx_timestamp || defaultOpeningTs);
      if (existingInit) {
        existingInit.source_type = 'INITIAL_MASTER';
        existingInit.source_doc_no = 'INITIAL_MASTER';
        existingInit.source_detail_id = `INITIAL_MASTER#${wh}#${item}`;
        existingInit.qty_in = qty;
        existingInit.qty_remaining = qty;
        existingInit.unit_cost = unitCost;
        if (existingLayers.length > 1) {
          clone.stock_layers = (clone.stock_layers || []).filter(sl =>
            !(sl.tenant_id === tid && normCode(sl.item_code) === item && normWarehouse(sl.warehouse_code) === wh && sl.id !== existingInit.id)
          );
        }
      } else {
        clone.stock_layers.push({
          id: clone.nextLayerId++,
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
      pairSet.add(`${item}::${wh}`);
      preservedInitialMasterCount++;
    }

    const results = [];
    const deficitItems = [];
    const docHppMap = {};
    const docAllocMap = {};
    const touchedItems = new Set();
    let totalDeficits = 0;

    for (const pair of pairSet) {
      const [item, wh] = pair.split('::');
      const fb = roundCost(fallbackMap[item] ?? 0);
      const hppMethod = normHppMethod(hppMethodsMap[item] || 'FIFO');
      const res = recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, fb, hppMethod);
      const row = {
        item_code: item,
        warehouse_code: wh,
        hpp_method: hppMethod,
        replayed_events: res.replayed_events,
        deficit_events: res.deficit_events,
        deficit_qty: res.deficit_qty || 0,
        qty_remaining: res.qty_remaining
      };
      results.push(row);
      if (row.deficit_events > 0 || row.deficit_qty > 0) {
        deficitItems.push(row);
      }
      touchedItems.add(item);
      totalDeficits += Number(res.deficit_events) || 0;
      for (const [docNo, hppVal] of Object.entries(res.doc_hpp_map || {})) {
        docHppMap[docNo] = roundCurrency((docHppMap[docNo] || 0) + (Number(hppVal) || 0));
      }
      for (const [docNo, allocs] of Object.entries(res.doc_alloc_map || {})) {
        if (!docAllocMap[docNo]) docAllocMap[docNo] = [];
        docAllocMap[docNo].push(...allocs);
      }
    }

    writeFifoStore(tid, clone);
    return {
      ok: true,
      tenant_id: tid,
      warehouse_code: isAll ? 'ALL' : whFilterRaw,
      recalculated_pairs: results.length,
      preserved_initial_master_count: preservedInitialMasterCount,
      item_codes: Array.from(touchedItems),
      deficit_events: totalDeficits,
      deficit_items: deficitItems,
      doc_hpp_map: docHppMap,
      doc_alloc_map: docAllocMap,
      results
    };
  });
}

function validateSafeSupabaseBaseUrl(rawUrl) {
  const txt = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!txt) return null;
  let parsed;
  try {
    parsed = new URL(txt);
  } catch (_) {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  const envUrl = String(process.env.SUPABASE_URL || '').trim();
  let envHost = '';
  try {
    if (envUrl) envHost = new URL(envUrl).hostname.toLowerCase();
  } catch (_) {}
  if (!host.endsWith('.supabase.co') && (!envHost || host !== envHost)) {
    return null;
  }
  return `${parsed.protocol}//${parsed.host}`;
}

async function callSupabaseRestRpc(baseUrl, apiKey, fnName, body, idempotencyKey = '') {
  const headers = {
    'Content-Type': 'application/json',
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`
  };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = String(idempotencyKey);
  }
  const res = await fetch(`${baseUrl}/rest/v1/rpc/${encodeURIComponent(fnName)}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body || {})
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (_) { json = null; }
  if (!res.ok) {
    const err = new Error(json?.message || json?.error || `Supabase RPC ${fnName} HTTP ${res.status}`);
    err.code = json?.code || String(res.status);
    throw err;
  }
  return json;
}

async function upsertSupabasePeriod(baseUrl, apiKey, periodRow, idempotencyKey = '') {
  const headers = {
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`
  };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = String(idempotencyKey);
  }
  const res = await fetch(`${baseUrl}/rest/v1/accounting_periods?on_conflict=tenant_id,period_year,period_month`, {
    method: 'POST',
    headers,
    body: JSON.stringify(periodRow)
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase period upsert HTTP ${res.status}: ${text}`);
  }
}

function buildFallbackOpIdempotencyKey(tid, entry) {
  const p = entry?.payload || {};
  const parts = [
    tid,
    entry?.op || 'op',
    p.p_item_code || entry?.item_code || '',
    p.p_warehouse_code || entry?.warehouse_code || '',
    p.p_source_doc_no || p.p_out_doc_no || p.p_doc_no || '',
    p.p_source_detail_id || p.p_out_detail_id || p.p_doc_direction || '',
    p.p_trx_timestamp || `${p.period_year || ''}-${p.period_month || ''}`,
    p.p_qty_in ?? p.p_qty_out ?? (p.is_closed !== undefined ? String(Boolean(p.is_closed)) : ''),
    entry?.at || ''
  ];
  return parts.join(':');
}

export async function syncFifoToSupabase(rawTid, config = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');

  const safeBaseUrl = validateSafeSupabaseBaseUrl(config.supabaseUrl || process.env.SUPABASE_URL);
  const apiKey = String(config.supabaseKey || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!safeBaseUrl || !apiKey) {
    return { ok: false, skipped: true, reason: 'Konfigurasi Supabase server belum lengkap.' };
  }

  return withFifoLock(`${tid}::SUPABASE_SYNC`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    const queue = Array.isArray(clone.pending_supabase_ops) ? clone.pending_supabase_ops : [];
    const syncedKeysList = Array.isArray(clone.synced_idempotency_keys) ? clone.synced_idempotency_keys : [];
    const syncedKeysSet = new Set(syncedKeysList);
    const hppMethodsMap = (config.hppMethods && typeof config.hppMethods === 'object') ? config.hppMethods : {};
    const defaultHppMethod = config.hppMethod || null;
    const pairHppMap = new Map();
    const remainingOps = [];
    const recalcPairs = new Set();
    let flushedCount = 0;
    let skippedDuplicates = 0;

    for (let i = 0; i < queue.length; i++) {
      const entry = queue[i];
      if (!entry || !entry.op) continue;
      const idemKey = String(entry.idempotency_key || buildFallbackOpIdempotencyKey(tid, entry)).trim();
      entry.idempotency_key = idemKey;
      if (syncedKeysSet.has(idemKey)) {
        skippedDuplicates++;
        continue;
      }

      const entryPairKey = `${normCode(entry.item_code || entry.payload?.p_item_code)}::${normWarehouse(entry.warehouse_code || entry.payload?.p_warehouse_code)}`;
      const entryMethod = entry.hpp_method || entry.payload?.p_hpp_method || null;
      if (entryMethod && entryPairKey !== '::UTM') {
        pairHppMap.set(entryPairKey, normHppMethod(entryMethod));
      }

      try {
        if (entry.op === 'create_layer') {
          await callSupabaseRestRpc(safeBaseUrl, apiKey, 'rpc_create_stock_layer', entry.payload, idemKey);
          recalcPairs.add(entryPairKey);
        } else if (entry.op === 'consume') {
          const resolvedConsumeMethod = resolvePairHppMethod(clone, tid, entry.item_code || entry.payload?.p_item_code, entry.warehouse_code || entry.payload?.p_warehouse_code, hppMethodsMap, entryMethod || defaultHppMethod);
          const consumePayload = {
            ...(entry.payload || {}),
            p_hpp_method: resolvedConsumeMethod
          };
          await callSupabaseRestRpc(safeBaseUrl, apiKey, 'rpc_consume_fifo', consumePayload, idemKey);
          if (entry.need_recalc) {
            recalcPairs.add(entryPairKey);
          }
        } else if (entry.op === 'reverse_doc') {
          await callSupabaseRestRpc(safeBaseUrl, apiKey, 'rpc_reverse_fifo_doc', entry.payload, idemKey);
        } else if (entry.op === 'period') {
          await upsertSupabasePeriod(safeBaseUrl, apiKey, entry.payload, idemKey);
        }
        syncedKeysSet.add(idemKey);
        syncedKeysList.push(idemKey);
        flushedCount++;
      } catch (err) {
        remainingOps.push(...queue.slice(i));
        clone.pending_supabase_ops = remainingOps;
        clone.synced_idempotency_keys = syncedKeysList.slice(-5000);
        writeFifoStore(tid, clone);
        return {
          ok: false,
          flushed_count: flushedCount,
          skipped_duplicates: skippedDuplicates,
          pending_count: remainingOps.length,
          error: err?.message || 'Gagal sinkronisasi FIFO ke Supabase'
        };
      }
    }

    if (config.forceRecalcAll) {
      for (const sl of (clone.stock_layers || [])) {
        if (sl.tenant_id === tid) {
          recalcPairs.add(`${normCode(sl.item_code)}::${normWarehouse(sl.warehouse_code)}`);
        }
      }
    }

    let recalculatedCount = 0;
    for (const pair of recalcPairs) {
      const [item, wh] = pair.split('::');
      if (!item) continue;
      const pairMethod = resolvePairHppMethod(clone, tid, item, wh, hppMethodsMap, pairHppMap.get(pair) || defaultHppMethod);
      recalculateItemFifoInStore(clone, tid, item, wh, Boolean(config.allowNegative), 0, pairMethod);
      const recalcIdemKey = generateIdempotencyKey(tid, 'recalc', `${item}#${wh}#${pairMethod}#${Date.now().toString(36)}`);
      await callSupabaseRestRpc(safeBaseUrl, apiKey, 'rpc_recalculate_item_fifo', {
        p_tenant_id: tid,
        p_item_code: item,
        p_warehouse_code: wh,
        p_allow_negative: Boolean(config.allowNegative),
        p_fallback_unit_cost: 0,
        p_hpp_method: pairMethod
      }, recalcIdemKey);
      recalculatedCount++;
    }

    clone.pending_supabase_ops = [];
    clone.synced_idempotency_keys = syncedKeysList.slice(-5000);
    writeFifoStore(tid, clone);
    return {
      ok: true,
      tenant_id: tid,
      flushed_count: flushedCount,
      skipped_duplicates: skippedDuplicates,
      recalculated_count: recalculatedCount,
      pending_count: 0
    };
  });
}

const fifoSnapshots = new Map();

export async function createFifoSnapshot(rawTid) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');

  return withFifoLock(`${tid}::SNAPSHOT`, async () => {
    const now = Date.now();
    for (const [k, entry] of fifoSnapshots.entries()) {
      if (now - entry.createdAtMs > 30 * 60 * 1000) {
        fifoSnapshots.delete(k);
      }
    }
    const store = readFifoStore(tid);
    const cloned = JSON.parse(JSON.stringify(store));
    const snapshotId = `${tid}-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    fifoSnapshots.set(snapshotId, {
      tenantId: tid,
      createdAtMs: now,
      store: cloned
    });
    return {
      ok: true,
      tenant_id: tid,
      snapshot_id: snapshotId
    };
  });
}

export async function restoreFifoSnapshot(rawTid, snapshotId) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const sid = String(snapshotId || '').trim();
  if (!sid) throw makeFifoError('Snapshot ID wajib diisi.', '400');

  return withFifoLock(`${tid}::SNAPSHOT`, async () => {
    const entry = fifoSnapshots.get(sid);
    if (!entry || entry.tenantId !== tid || !entry.store) {
      throw makeFifoError('Snapshot FIFO tidak ditemukan atau sudah kedaluwarsa.', '400');
    }
    const restored = JSON.parse(JSON.stringify(entry.store));
    writeFifoStore(tid, restored);
    fifoSnapshots.delete(sid);
    return {
      ok: true,
      tenant_id: tid,
      restored: true
    };
  });
}

export async function discardFifoSnapshot(rawTid, snapshotId) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const sid = String(snapshotId || '').trim();
  if (sid && fifoSnapshots.has(sid)) {
    const entry = fifoSnapshots.get(sid);
    if (!entry || entry.tenantId === tid) {
      fifoSnapshots.delete(sid);
    }
  }
  return { ok: true };
}

export async function repairInconsistentFifoLayers(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const allowNegative = Boolean(params.allow_negative ?? params.allowNegative);
  const fallbackMap = (params.fallback_costs && typeof params.fallback_costs === 'object') ? params.fallback_costs : {};
  const hppMethodsMap = (params.hpp_methods || params.hppMethods || null);
  const hppMethodFallback = params.hpp_method || params.hppMethod || null;

  return withFifoLock(`${tid}::REPAIR_INCONSISTENT`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    const layers = (clone.stock_layers || []).filter(sl => sl && sl.tenant_id === tid);
    const allocs = (clone.stock_layer_allocations || []).filter(al => al && al.tenant_id === tid);

    const layerIdSet = new Set(layers.map(sl => sl.id));
    const allocByLayerId = new Map();
    const suspectPairs = new Set();

    for (const al of allocs) {
      if (al.is_deficit) {
        const pk = `${normCode(al.item_code)}::${normWarehouse(al.warehouse_code)}`;
        const evMs = Date.parse(al.trx_timestamp) || 0;
        const hasPosBefore = layers.some(sl =>
          normCode(sl.item_code) === normCode(al.item_code) &&
          normWarehouse(sl.warehouse_code) === normWarehouse(al.warehouse_code) &&
          roundQty(sl.qty_remaining) > 0 &&
          (Date.parse(sl.trx_timestamp) || 0) <= evMs
        );
        if (hasPosBefore) suspectPairs.add(pk);
        continue;
      }
      if (al.layer_id === null || al.layer_id === undefined || !layerIdSet.has(al.layer_id)) {
        suspectPairs.add(`${normCode(al.item_code)}::${normWarehouse(al.warehouse_code)}`);
        continue;
      }
      allocByLayerId.set(al.layer_id, roundQty((allocByLayerId.get(al.layer_id) || 0) + roundQty(al.qty_taken)));
    }

    for (const sl of layers) {
      const taken = allocByLayerId.get(sl.id) || 0;
      const expectedRem = roundQty(Math.max(0, roundQty(sl.qty_in) - taken));
      if (roundQty(sl.qty_remaining) !== expectedRem) {
        suspectPairs.add(`${normCode(sl.item_code)}::${normWarehouse(sl.warehouse_code)}`);
      }
    }

    if (suspectPairs.size === 0) {
      return { ok: true, tenant_id: tid, repaired_pairs: 0, item_codes: [], doc_hpp_map: {} };
    }

    const docHppMap = {};
    const repairedItems = new Set();
    let repairedCount = 0;

    for (const pair of suspectPairs) {
      const [item, wh] = pair.split('::');
      if (!item) continue;
      const pairBackupLayers = JSON.parse(JSON.stringify(clone.stock_layers));
      const pairBackupAllocs = JSON.parse(JSON.stringify(clone.stock_layer_allocations));
      try {
        const pairMethod = resolvePairHppMethod(clone, tid, item, wh, hppMethodsMap, hppMethodFallback);
        const res = recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, roundCost(fallbackMap[item] ?? 0), pairMethod);
        repairedCount++;
        repairedItems.add(item);
        for (const [docNo, hppVal] of Object.entries(res?.doc_hpp_map || {})) {
          docHppMap[docNo] = roundCurrency((docHppMap[docNo] || 0) + (Number(hppVal) || 0));
        }
      } catch (_) {
        clone.stock_layers = pairBackupLayers;
        clone.stock_layer_allocations = pairBackupAllocs;
      }
    }

    if (repairedCount > 0) {
      writeFifoStore(tid, clone);
    }
    return {
      ok: true,
      tenant_id: tid,
      repaired_pairs: repairedCount,
      item_codes: Array.from(repairedItems),
      doc_hpp_map: docHppMap
    };
  });
}

export async function resetOpeningLayers(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const entries = Array.isArray(params.entries) ? params.entries : [];
  const defaultTs = parseTimestampIso(params.trx_timestamp || params.trxTimestamp || params.default_timestamp);

  return withFifoLock(`${tid}::RESET_OPENING`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    clone.stock_layers = (clone.stock_layers || []).filter(sl => sl.tenant_id !== tid);
    clone.stock_layer_allocations = (clone.stock_layer_allocations || []).filter(al => al.tenant_id !== tid);
    clone.pending_supabase_ops = [];

    const aggMap = new Map();
    for (const raw of entries) {
      const code = normCode(raw?.item_code || raw?.code);
      if (!code) continue;
      const wh = normWarehouse(raw?.warehouse_code || raw?.warehouse || 'UTM');
      const qty = roundQty(raw?.qty ?? raw?.qty_in ?? 0);
      if (qty <= 0) continue;
      const cost = roundCost(raw?.unit_cost ?? raw?.cost ?? 0);
      const ts = parseTimestampIso(raw?.trx_timestamp || raw?.trxTimestamp || defaultTs);
      const pk = `${code}::${wh}`;
      const ex = aggMap.get(pk);
      if (!ex) {
        aggMap.set(pk, { code, wh, qty, cost, ts });
      } else {
        const sub = ex.qty * ex.cost + qty * cost;
        ex.qty = roundQty(ex.qty + qty);
        ex.cost = ex.qty > 0 ? roundCost(sub / ex.qty) : cost;
        if (Date.parse(ts) < Date.parse(ex.ts)) ex.ts = ts;
      }
    }

    let createdCount = 0;
    for (const d of aggMap.values()) {
      clone.stock_layers.push({
        id: clone.nextLayerId++,
        tenant_id: tid,
        item_code: d.code,
        warehouse_code: d.wh,
        source_type: 'SALDO_AWAL',
        source_doc_no: 'SALDO-AWAL',
        source_detail_id: `SALDO-AWAL#${d.wh}#${d.code}`,
        trx_timestamp: d.ts,
        qty_in: d.qty,
        qty_remaining: d.qty,
        unit_cost: d.cost,
        created_at: nowWibIso()
      });
      createdCount++;
    }

    writeFifoStore(tid, clone);
    return {
      ok: true,
      tenant_id: tid,
      created_count: createdCount
    };
  });
}

export async function hydrateFifoStore(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const force = Boolean(params.force);
  const layersIn = Array.isArray(params.stock_layers || params.stockLayers) ? (params.stock_layers || params.stockLayers) : [];
  const allocsIn = Array.isArray(params.stock_layer_allocations || params.stockLayerAllocations) ? (params.stock_layer_allocations || params.stockLayerAllocations) : [];
  const periodsIn = Array.isArray(params.accounting_periods || params.accountingPeriods) ? (params.accounting_periods || params.accountingPeriods) : [];

  return withFifoLock(`${tid}::HYDRATE`, async () => {
    const store = readFifoStore(tid);
    const hasServerData = (store.stock_layers || []).some(sl => sl && sl.tenant_id === tid)
      || (store.stock_layer_allocations || []).some(al => al && al.tenant_id === tid);
    if (hasServerData && !force) {
      return {
        ok: true,
        tenant_id: tid,
        hydrated: false,
        skipped_reason: 'already_has_data',
        layer_count: (store.stock_layers || []).length,
        alloc_count: (store.stock_layer_allocations || []).length
      };
    }

    const next = createEmptyStore(tid);
    let maxLayerId = 0;
    for (const raw of layersIn) {
      if (!raw || typeof raw !== 'object') continue;
      const item = normCode(raw.item_code);
      if (!item) continue;
      const lid = Number(raw.id) > 0 ? Number(raw.id) : (++maxLayerId);
      if (lid > maxLayerId) maxLayerId = lid;
      next.stock_layers.push({
        id: lid,
        tenant_id: tid,
        item_code: item,
        warehouse_code: normWarehouse(raw.warehouse_code),
        source_type: normCode(raw.source_type || 'SALDO_AWAL'),
        source_doc_no: String(raw.source_doc_no || '').trim(),
        source_detail_id: String(raw.source_detail_id || '').trim(),
        trx_timestamp: parseTimestampIso(raw.trx_timestamp),
        qty_in: roundQty(raw.qty_in),
        qty_remaining: roundQty(raw.qty_remaining),
        unit_cost: roundCost(raw.unit_cost),
        hpp_method: raw.hpp_method ? normHppMethod(raw.hpp_method) : undefined,
        created_at: raw.created_at ? parseTimestampIso(raw.created_at) : nowWibIso()
      });
    }
    let maxAllocId = 0;
    for (const raw of allocsIn) {
      if (!raw || typeof raw !== 'object') continue;
      const item = normCode(raw.item_code);
      if (!item) continue;
      const aid = Number(raw.id) > 0 ? Number(raw.id) : (++maxAllocId);
      if (aid > maxAllocId) maxAllocId = aid;
      const isDeficit = Boolean(raw.is_deficit);
      next.stock_layer_allocations.push({
        id: aid,
        tenant_id: tid,
        layer_id: isDeficit || raw.layer_id === null || raw.layer_id === undefined ? null : Number(raw.layer_id),
        item_code: item,
        warehouse_code: normWarehouse(raw.warehouse_code),
        out_type: normCode(raw.out_type || 'PENJUALAN'),
        out_doc_no: String(raw.out_doc_no || '').trim(),
        out_detail_id: String(raw.out_detail_id || '').trim(),
        trx_timestamp: parseTimestampIso(raw.trx_timestamp),
        qty_taken: roundQty(raw.qty_taken),
        unit_cost: roundCost(raw.unit_cost),
        subtotal_hpp: roundCost(raw.subtotal_hpp),
        hpp_method: normHppMethod(raw.hpp_method || 'FIFO'),
        is_deficit: isDeficit,
        created_at: raw.created_at ? parseTimestampIso(raw.created_at) : nowWibIso()
      });
    }
    let maxPeriodId = 0;
    for (const raw of periodsIn) {
      if (!raw || typeof raw !== 'object') continue;
      const pid = Number(raw.id) > 0 ? Number(raw.id) : (++maxPeriodId);
      if (pid > maxPeriodId) maxPeriodId = pid;
      next.accounting_periods.push({
        id: pid,
        tenant_id: tid,
        period_year: Number(raw.period_year),
        period_month: Number(raw.period_month),
        is_closed: Boolean(raw.is_closed),
        closed_at: raw.closed_at || null,
        closed_by: raw.closed_by || null
      });
    }
    next.nextLayerId = maxLayerId + 1;
    next.nextAllocId = maxAllocId + 1;
    next.nextPeriodId = maxPeriodId + 1;
    writeFifoStore(tid, next);
    return {
      ok: true,
      tenant_id: tid,
      hydrated: true,
      layer_count: next.stock_layers.length,
      alloc_count: next.stock_layer_allocations.length
    };
  });
}

export async function rebuildPairsFromDocuments(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const pairs = Array.isArray(params.pairs) ? params.pairs : [];
  const allowNegative = Boolean(params.allow_negative ?? params.allowNegative);

  if (pairs.length === 0) {
    return { ok: true, tenant_id: tid, rebuilt_pairs: 0, item_codes: [], doc_hpp_map: {} };
  }

  return withFifoLock(`${tid}::REBUILD_PAIRS`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    const docHppMap = {};
    const rebuiltItems = new Set();
    let rebuiltCount = 0;

    for (const pair of pairs) {
      const item = normCode(pair?.item_code || pair?.itemCode);
      const wh = normWarehouse(pair?.warehouse_code || pair?.warehouseCode || 'UTM');
      if (!item) continue;

      const inEvents = Array.isArray(pair.in_events) ? pair.in_events : [];
      const outEvents = Array.isArray(pair.out_events) ? pair.out_events : [];
      const fallbackCost = roundCost(pair.fallback_unit_cost ?? 0);

      // Pastikan seluruh layer/alokasi lama dan dokumen baru tidak berada di periode Tutup Buku
      let periodLocked = false;
      try {
        for (const sl of (clone.stock_layers || [])) {
          if (sl.tenant_id === tid && normCode(sl.item_code) === item && normWarehouse(sl.warehouse_code) === wh) {
            assertPeriodOpen(clone, tid, sl.trx_timestamp);
          }
        }
        for (const al of (clone.stock_layer_allocations || [])) {
          if (al.tenant_id === tid && normCode(al.item_code) === item && normWarehouse(al.warehouse_code) === wh) {
            assertPeriodOpen(clone, tid, al.trx_timestamp);
          }
        }
        for (const ev of inEvents) {
          assertPeriodOpen(clone, tid, ev.trx_timestamp);
        }
        for (const ev of outEvents) {
          assertPeriodOpen(clone, tid, ev.trx_timestamp);
        }
      } catch (e) {
        if (e?.code === 'P0001' || e?.isFifoRuleError) periodLocked = true;
      }
      if (periodLocked) continue;

      const backupLayers = JSON.parse(JSON.stringify(clone.stock_layers));
      const backupAllocs = JSON.parse(JSON.stringify(clone.stock_layer_allocations));
      const backupNextL = clone.nextLayerId;
      const backupNextA = clone.nextAllocId;

      try {
        clone.stock_layers = (clone.stock_layers || []).filter(sl =>
          !(sl.tenant_id === tid && normCode(sl.item_code) === item && normWarehouse(sl.warehouse_code) === wh)
        );
        clone.stock_layer_allocations = (clone.stock_layer_allocations || []).filter(al =>
          !(al.tenant_id === tid && normCode(al.item_code) === item && normWarehouse(al.warehouse_code) === wh)
        );

        const sortedIns = inEvents
          .map((ev, idx) => ({
            idx,
            source_type: normCode(ev.source_type || 'PEMBELIAN'),
            source_doc_no: String(ev.source_doc_no || '').trim(),
            source_detail_id: String(ev.source_detail_id || `${ev.source_doc_no || ''}#${item}`).trim(),
            trx_timestamp: parseTimestampIso(ev.trx_timestamp),
            qty_in: roundQty(ev.qty_in),
            unit_cost: roundCost(ev.unit_cost)
          }))
          .filter(ev => ev.qty_in > 0)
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
          clone.stock_layers.push({
            id: clone.nextLayerId++,
            tenant_id: tid,
            item_code: item,
            warehouse_code: wh,
            source_type: ev.source_type,
            source_doc_no: ev.source_doc_no,
            source_detail_id: ev.source_detail_id,
            trx_timestamp: ev.trx_timestamp,
            qty_in: ev.qty_in,
            qty_remaining: ev.qty_in,
            unit_cost: ev.unit_cost,
            created_at: nowWibIso()
          });
        }

        const sortedOuts = outEvents
          .map((ev, idx) => ({
            idx,
            out_type: normCode(ev.out_type || 'PENJUALAN'),
            out_doc_no: String(ev.out_doc_no || '').trim(),
            out_detail_id: String(ev.out_detail_id || `${ev.out_doc_no || ''}#${item}`).trim(),
            trx_timestamp: parseTimestampIso(ev.trx_timestamp),
            qty_out: roundQty(ev.qty_out),
            fallback_unit_cost: roundCost(ev.fallback_unit_cost ?? fallbackCost)
          }))
          .filter(ev => ev.qty_out > 0)
          .sort((a, b) => {
            const ta = Date.parse(a.trx_timestamp) || 0;
            const tb = Date.parse(b.trx_timestamp) || 0;
            if (ta !== tb) return ta - tb;
            return a.idx - b.idx;
          });

        const pairMethod = normHppMethod(pair.hpp_method || pair.hppMethod || 'FIFO');
        for (const ev of sortedOuts) {
          clone.stock_layer_allocations.push({
            id: clone.nextAllocId++,
            tenant_id: tid,
            layer_id: null,
            item_code: item,
            warehouse_code: wh,
            out_type: ev.out_type,
            out_doc_no: ev.out_doc_no,
            out_detail_id: ev.out_detail_id,
            trx_timestamp: ev.trx_timestamp,
            qty_taken: ev.qty_out,
            unit_cost: ev.fallback_unit_cost,
            subtotal_hpp: roundCost(ev.qty_out * ev.fallback_unit_cost),
            hpp_method: pairMethod,
            is_deficit: true,
            created_at: nowWibIso()
          });
        }

        const r = recalculateItemFifoInStore(clone, tid, item, wh, allowNegative, fallbackCost, pairMethod);
        rebuiltCount++;
        rebuiltItems.add(item);
        for (const [docNo, hppVal] of Object.entries(r?.doc_hpp_map || {})) {
          docHppMap[docNo] = roundCurrency((docHppMap[docNo] || 0) + (Number(hppVal) || 0));
        }
      } catch (_) {
        clone.stock_layers = backupLayers;
        clone.stock_layer_allocations = backupAllocs;
        clone.nextLayerId = backupNextL;
        clone.nextAllocId = backupNextA;
      }
    }

    if (rebuiltCount > 0) {
      writeFifoStore(tid, clone);
    }
    return {
      ok: true,
      tenant_id: tid,
      rebuilt_pairs: rebuiltCount,
      item_codes: Array.from(rebuiltItems),
      doc_hpp_map: docHppMap
    };
  });
}

export async function renameItemCode(rawTid, params = {}) {
  const tid = sanitizeTenantId(rawTid);
  if (!tid) throw makeFifoError('Tenant ID tidak valid', '400');
  const oldCode = normCode(params.old_code || params.oldCode);
  const newCode = normCode(params.new_code || params.newCode);
  if (!oldCode || !newCode || oldCode === newCode) {
    return { ok: true, tenant_id: tid, updated_layers: 0, updated_allocs: 0 };
  }

  return withFifoLock(`${tid}::RENAME_ITEM`, async () => {
    const store = readFifoStore(tid);
    const clone = JSON.parse(JSON.stringify(store));
    let updatedLayers = 0;
    let updatedAllocs = 0;
    let changed = false;

    for (const sl of (clone.stock_layers || [])) {
      if (!sl || sl.tenant_id !== tid) continue;
      if (normCode(sl.item_code) !== oldCode) continue;
      sl.item_code = newCode;
      const wh = normWarehouse(sl.warehouse_code);
      const docUpper = String(sl.source_doc_no || '').trim().toUpperCase();
      const detStr = String(sl.source_detail_id || '').trim();
      if (docUpper === 'SALDO-AWAL' || detStr.toUpperCase().startsWith('SALDO-AWAL#')) {
        sl.source_detail_id = `SALDO-AWAL#${wh}#${newCode}`;
      } else if (detStr.toUpperCase().endsWith(`#${oldCode}`)) {
        sl.source_detail_id = detStr.slice(0, detStr.length - oldCode.length) + newCode;
      }
      updatedLayers++;
      changed = true;
    }

    for (const al of (clone.stock_layer_allocations || [])) {
      if (!al || al.tenant_id !== tid) continue;
      if (normCode(al.item_code) !== oldCode) continue;
      al.item_code = newCode;
      updatedAllocs++;
      changed = true;
    }

    for (const op of (clone.pending_supabase_ops || [])) {
      if (!op || !op.payload || typeof op.payload !== 'object') continue;
      if (op.payload.p_item_code && normCode(op.payload.p_item_code) === oldCode) {
        op.payload.p_item_code = newCode;
        changed = true;
      }
    }

    if (changed) {
      writeFifoStore(tid, clone);
    }

    return {
      ok: true,
      tenant_id: tid,
      updated_layers: updatedLayers,
      updated_allocs: updatedAllocs
    };
  });
}


