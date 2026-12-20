/**
 * PersediaanStore - Pusat State, Gudang, Item Masuk, Item Keluar, Item Transfer,
 * dan Analisa Stok Minimum standar Toko iPos 5.0.
 * Terhubung langsung ke appState.items, Kartu Stok, Tutup Buku, dan AccountingStore.
 */
(function (global) {
    'use strict';

    const DEFAULT_WAREHOUSES = [
        { code: 'UTM', name: 'Gudang Utama (Pusat)', address: '', note: 'Gudang default toko', isDefault: true }
    ];

    function ensurePersediaanState() {
        const app = global.appState;
        if (!app || typeof app !== 'object') return null;
        if (!Array.isArray(app.stockIns)) app.stockIns = [];
        if (!Array.isArray(app.stockOuts)) app.stockOuts = [];
        if (!Array.isArray(app.stockTransfers)) app.stockTransfers = [];
        if (!Array.isArray(app.warehouses) || app.warehouses.length === 0) {
            app.warehouses = DEFAULT_WAREHOUSES.map(w => ({ ...w }));
        } else {
            const hasUtm = app.warehouses.some(w => String(w?.code || '').trim().toUpperCase() === 'UTM');
            if (!hasUtm) {
                app.warehouses.unshift({ ...DEFAULT_WAREHOUSES[0] });
            }
        }
        return app;
    }

    function todayIso() {
        if (typeof global.getTodayIsoDate === 'function') return global.getTodayIsoDate();
        return new Date().toISOString().slice(0, 10);
    }

    function activeUser() {
        return (global.currentUser && (global.currentUser.username || global.currentUser.name)) || 'ADMIN';
    }

    function nextDocNo(prefix, list) {
        if (typeof global.generateInvoiceId === 'function') {
            let candidate = global.generateInvoiceId(prefix);
            const used = new Set((list || []).map(x => String(x?.id || '').toUpperCase()));
            let bump = 1;
            while (used.has(candidate.toUpperCase())) {
                const base = candidate.replace(/-\d+$/, '');
                const numMatch = candidate.match(/-(\d+)$/);
                const n = numMatch ? (parseInt(numMatch[1], 10) + bump) : bump;
                candidate = `${base}-${String(n).padStart(3, '0')}`;
                bump++;
            }
            return candidate;
        }
        const d = todayIso().replace(/-/g, '');
        const seq = String((list?.length || 0) + 1).padStart(3, '0');
        return `${prefix}-${d}-${seq}`;
    }

    function getWarehouses() {
        const app = ensurePersediaanState();
        return (app?.warehouses || []).slice().sort((a, b) => {
            if (a.code === 'UTM') return -1;
            if (b.code === 'UTM') return 1;
            return String(a.code || '').localeCompare(String(b.code || ''));
        });
    }

    function findMasterItem(code) {
        const q = String(code || '').trim().toUpperCase();
        if (!q) return null;
        return (global.appState?.items || []).find(i => String(i?.code || '').trim().toUpperCase() === q) || null;
    }

    function normalizeDocItems(rawItems) {
        const clean = [];
        (Array.isArray(rawItems) ? rawItems : []).forEach(line => {
            if (!line) return;
            const code = String(line.code || '').trim().toUpperCase();
            if (!code) return;
            const qty = Math.max(0, Number(line.qty) || 0);
            if (qty <= 0) return;
            const master = findMasterItem(code);
            const cost = Math.max(0, Number(line.cost ?? master?.cost) || 0);
            clean.push({
                code: master ? master.code : code,
                name: String(line.name || master?.name || code),
                unit: String(line.unit || master?.unit || 'PCS'),
                qty,
                cost,
                subtotal: Math.round(qty * cost),
                note: String(line.note || '').trim()
            });
        });
        return clean;
    }

    function applyStockDeltaForLines(lines, sign, warehouseCode = '') {
        const app = ensurePersediaanState();
        if (!app || !sign) return;
        const defWh = (typeof global.getActiveLocationCode === 'function' ? global.getActiveLocationCode() : 'UTM') || 'UTM';
        const wh = String(warehouseCode || defWh || 'UTM').trim().toUpperCase() || 'UTM';
        (lines || []).forEach(line => {
            const master = findMasterItem(line.code);
            if (!master) return;
            const delta = sign * (Number(line.qty) || 0);
            const cur = Number(master.stock) || 0;
            if (!master.stockByLoc || typeof master.stockByLoc !== 'object') {
                master.stockByLoc = { [defWh]: cur };
            }
            const curWh = Number(master.stockByLoc[wh]) || 0;
            master.stockByLoc[wh] = curWh + delta;
            master.stock = Object.values(master.stockByLoc).reduce((s, v) => s + (Number(v) || 0), 0);
        });
    }

    async function commitPersistence() {
        if (typeof global.bumpAppDataVersion === 'function') global.bumpAppDataVersion();
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        if (typeof global.refreshAllUI === 'function') global.refreshAllUI();
    }

    async function saveStockIn(payload) {
        const app = ensurePersediaanState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };
        const items = normalizeDocItems(payload?.items);
        if (!items.length) return { ok: false, error: 'Masukkan minimal 1 item barang dengan Qty > 0.' };

        const wh = String(payload?.warehouse || 'UTM').trim().toUpperCase() || 'UTM';
        const trxDateIso = payload?.date ? new Date(String(payload.date).includes('T') ? payload.date : `${payload.date}T00:00:00`).toISOString() : new Date().toISOString();
        const editIdx = typeof payload?.editIdx === 'number' ? payload.editIdx : -1;
        const existing = (editIdx >= 0 && app.stockIns[editIdx]) ? app.stockIns[editIdx] : null;
        const id = existing ? existing.id : (String(payload?.id || '').trim().toUpperCase() || nextDocNo('IM', app.stockIns));

        if (global.FifoEngine) {
            try {
                await global.FifoEngine.assertPeriodOpen(trxDateIso);
                if (existing) {
                    const oldIso = existing.date ? new Date(String(existing.date).includes('T') ? existing.date : `${existing.date}T00:00:00`).toISOString() : trxDateIso;
                    await global.FifoEngine.assertPeriodOpen(oldIso);
                    await global.FifoEngine.reverseFifoDoc(existing.id, 'IN');
                }
            } catch (err) {
                return { ok: false, error: err?.message || 'Operasi FIFO ditolak.' };
            }
        }

        if (existing) {
            applyStockDeltaForLines(existing.items, -1, existing.warehouse || wh);
        }

        const totalQty = items.reduce((s, it) => s + it.qty, 0);
        const totalValue = items.reduce((s, it) => s + it.subtotal, 0);
        const record = {
            id,
            date: payload?.date || todayIso(),
            warehouse: wh,
            accountCode: String(payload?.accountCode || '4-9000').trim(),
            reason: String(payload?.reason || '').trim() || 'Penyesuaian Item Masuk',
            items,
            totalQty,
            totalValue,
            user: existing?.user || activeUser(),
            updatedAt: new Date().toISOString()
        };

        if (global.FifoEngine) {
            try {
                for (let idx = 0; idx < items.length; idx++) {
                    const it = items[idx];
                    await global.FifoEngine.createStockLayer({
                        itemCode: it.code,
                        warehouseCode: wh,
                        sourceType: 'STOK_MASUK',
                        sourceDocNo: id,
                        sourceDetailId: `${id}#${idx + 1}`,
                        trxTimestamp: trxDateIso,
                        qty: it.qty,
                        unit: it.unit,
                        unitCost: it.cost
                    });
                }
            } catch (err) {
                return { ok: false, error: err?.message || 'Gagal membentuk layer FIFO Item Masuk.' };
            }
        }

        applyStockDeltaForLines(items, +1, wh);
        if (existing) {
            app.stockIns[editIdx] = record;
        } else {
            app.stockIns.unshift(record);
        }
        await commitPersistence();
        return { ok: true, record };
    }

    async function deleteStockIn(idx) {
        const app = ensurePersediaanState();
        const existing = app?.stockIns?.[idx];
        if (!existing) return { ok: false, error: 'Data Item Masuk tidak ditemukan.' };
        if (global.FifoEngine) {
            try {
                const oldIso = existing.date ? new Date(String(existing.date).includes('T') ? existing.date : `${existing.date}T00:00:00`).toISOString() : '';
                if (oldIso) await global.FifoEngine.assertPeriodOpen(oldIso);
                await global.FifoEngine.reverseFifoDoc(existing.id, 'IN');
            } catch (err) {
                return { ok: false, error: err?.message || 'Layer Item Masuk sudah terpakai transaksi keluar.' };
            }
        }
        applyStockDeltaForLines(existing.items, -1, existing.warehouse || 'UTM');
        app.stockIns.splice(idx, 1);
        await commitPersistence();
        return { ok: true };
    }

    async function saveStockOut(payload) {
        const app = ensurePersediaanState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };
        const items = normalizeDocItems(payload?.items);
        if (!items.length) return { ok: false, error: 'Masukkan minimal 1 item barang dengan Qty > 0.' };

        const wh = String(payload?.warehouse || 'UTM').trim().toUpperCase() || 'UTM';
        const trxDateIso = payload?.date ? new Date(String(payload.date).includes('T') ? payload.date : `${payload.date}T00:00:00`).toISOString() : new Date().toISOString();
        const editIdx = typeof payload?.editIdx === 'number' ? payload.editIdx : -1;
        const existing = (editIdx >= 0 && app.stockOuts[editIdx]) ? app.stockOuts[editIdx] : null;
        const allowNeg = Boolean(global.FifoEngine?.getAllowNegativeStock?.());

        if (global.FifoEngine) {
            try {
                await global.FifoEngine.assertPeriodOpen(trxDateIso);
                if (existing) {
                    const oldIso = existing.date ? new Date(String(existing.date).includes('T') ? existing.date : `${existing.date}T00:00:00`).toISOString() : trxDateIso;
                    await global.FifoEngine.assertPeriodOpen(oldIso);
                    await global.FifoEngine.reverseFifoDoc(existing.id, 'OUT');
                }
            } catch (err) {
                return { ok: false, error: err?.message || 'Periode transaksi terkunci.' };
            }
        }

        if (existing) {
            applyStockDeltaForLines(existing.items, +1, existing.warehouse || wh);
        }

        // Validasi stok tersedia per item di gudang aktif
        const reqMap = new Map();
        items.forEach(it => reqMap.set(it.code.toUpperCase(), (reqMap.get(it.code.toUpperCase()) || 0) + it.qty));
        for (const [codeUp, needQty] of reqMap.entries()) {
            const master = findMasterItem(codeUp);
            if (!master) {
                if (existing) applyStockDeltaForLines(existing.items, -1, existing.warehouse || wh);
                return { ok: false, error: `Barang "${codeUp}" tidak ditemukan di Master Item.` };
            }
            if (global.FifoEngine?.isExemptItem?.(master)) continue;
            const avail = global.FifoEngine
                ? global.FifoEngine.getAvailableLayerStock(codeUp, wh, trxDateIso)
                : (Number(master.stockByLoc?.[wh] ?? master.stock) || 0);
            if (avail < needQty) {
                if (existing) applyStockDeltaForLines(existing.items, -1, existing.warehouse || wh);
                return { ok: false, error: `Stok Tidak Cukup — Kode: ${codeUp}, Nama: ${master.name}, Gudang: ${wh}. Sisa stok tersedia: ${avail}, diminta: ${needQty}.` };
            }
        }

        const id = existing ? existing.id : (String(payload?.id || '').trim().toUpperCase() || nextDocNo('IK', app.stockOuts));

        if (global.FifoEngine) {
            try {
                for (let idx = 0; idx < items.length; idx++) {
                    const it = items[idx];
                    if (global.FifoEngine.isExemptItem?.(it.code)) continue;
                    const res = await global.FifoEngine.consumeFifo({
                        itemCode: it.code,
                        warehouseCode: wh,
                        outType: 'STOK_KELUAR',
                        outDocNo: id,
                        outDetailId: `${id}#${idx + 1}`,
                        trxTimestamp: trxDateIso,
                        qty: it.qty,
                        unit: it.unit,
                        allowNegative: false,
                        fallbackUnitCost: it.cost
                    });
                    it.subtotal = Number(res?.total_hpp) || it.subtotal;
                    it.cost = Number(res?.avg_unit_cost) || it.cost;
                    it.fifoAllocations = res?.allocations || [];
                }
            } catch (err) {
                if (existing) applyStockDeltaForLines(existing.items, -1, existing.warehouse || wh);
                return { ok: false, error: err?.message || 'Gagal memotong layer FIFO Item Keluar.' };
            }
        }

        const totalQty = items.reduce((s, it) => s + it.qty, 0);
        const totalValue = items.reduce((s, it) => s + it.subtotal, 0);
        const record = {
            id,
            date: payload?.date || todayIso(),
            warehouse: wh,
            accountCode: String(payload?.accountCode || '6-9000').trim(),
            reason: String(payload?.reason || '').trim() || 'Penyesuaian Item Keluar',
            items,
            totalQty,
            totalValue,
            user: existing?.user || activeUser(),
            updatedAt: new Date().toISOString()
        };

        applyStockDeltaForLines(items, -1, wh);
        if (existing) {
            app.stockOuts[editIdx] = record;
        } else {
            app.stockOuts.unshift(record);
        }
        await commitPersistence();
        return { ok: true, record };
    }

    async function deleteStockOut(idx) {
        const app = ensurePersediaanState();
        const existing = app?.stockOuts?.[idx];
        if (!existing) return { ok: false, error: 'Data Item Keluar tidak ditemukan.' };
        if (global.FifoEngine) {
            try {
                const oldIso = existing.date ? new Date(String(existing.date).includes('T') ? existing.date : `${existing.date}T00:00:00`).toISOString() : '';
                if (oldIso) await global.FifoEngine.assertPeriodOpen(oldIso);
                await global.FifoEngine.reverseFifoDoc(existing.id, 'OUT');
            } catch (err) {
                return { ok: false, error: err?.message || 'Gagal membalik alokasi FIFO Item Keluar.' };
            }
        }
        applyStockDeltaForLines(existing.items, +1, existing.warehouse || 'UTM');
        app.stockOuts.splice(idx, 1);
        await commitPersistence();
        return { ok: true };
    }

    async function saveStockTransfer(payload) {
        const app = ensurePersediaanState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };
        const fromWh = String(payload?.fromWarehouse || 'UTM').trim().toUpperCase() || 'UTM';
        const toWh = String(payload?.toWarehouse || '').trim().toUpperCase();
        if (!toWh) return { ok: false, error: 'Pilih Gudang Tujuan transfer terlebih dahulu.' };
        if (fromWh === toWh) return { ok: false, error: 'Gudang Asal dan Gudang Tujuan tidak boleh sama.' };

        const items = normalizeDocItems(payload?.items);
        if (!items.length) return { ok: false, error: 'Masukkan minimal 1 item barang dengan Qty > 0.' };

        const trxDateIso = payload?.date ? new Date(String(payload.date).includes('T') ? payload.date : `${payload.date}T00:00:00`).toISOString() : new Date().toISOString();
        const editIdx = typeof payload?.editIdx === 'number' ? payload.editIdx : -1;
        const existing = (editIdx >= 0 && app.stockTransfers[editIdx]) ? app.stockTransfers[editIdx] : null;
        const allowNeg = Boolean(global.FifoEngine?.getAllowNegativeStock?.());

        if (global.FifoEngine) {
            try {
                await global.FifoEngine.assertPeriodOpen(trxDateIso);
                if (existing) {
                    const oldIso = existing.date ? new Date(String(existing.date).includes('T') ? existing.date : `${existing.date}T00:00:00`).toISOString() : trxDateIso;
                    await global.FifoEngine.assertPeriodOpen(oldIso);
                    await global.FifoEngine.reverseFifoDoc(existing.id, 'BOTH');
                }
            } catch (err) {
                return { ok: false, error: err?.message || 'Transfer tidak dapat diproses/diubah (layer tujuan sudah terpakai atau periode terkunci).' };
            }
        }

        if (existing) {
            applyStockDeltaForLines(existing.items, +1, existing.fromWarehouse || fromWh);
            applyStockDeltaForLines(existing.items, -1, existing.toWarehouse || toWh);
        }

        const reqMap = new Map();
        items.forEach(it => reqMap.set(it.code.toUpperCase(), (reqMap.get(it.code.toUpperCase()) || 0) + it.qty));
        for (const [codeUp, needQty] of reqMap.entries()) {
            const master = findMasterItem(codeUp);
            if (!master) {
                if (existing) {
                    applyStockDeltaForLines(existing.items, -1, existing.fromWarehouse || fromWh);
                    applyStockDeltaForLines(existing.items, +1, existing.toWarehouse || toWh);
                }
                return { ok: false, error: `Barang "${codeUp}" tidak ditemukan di Master Item.` };
            }
            if (global.FifoEngine?.isExemptItem?.(master)) continue;
            const avail = global.FifoEngine
                ? global.FifoEngine.getAvailableLayerStock(codeUp, fromWh, trxDateIso)
                : (Number(master.stockByLoc?.[fromWh] ?? master.stock) || 0);
            if (avail < needQty) {
                if (existing) {
                    applyStockDeltaForLines(existing.items, -1, existing.fromWarehouse || fromWh);
                    applyStockDeltaForLines(existing.items, +1, existing.toWarehouse || toWh);
                }
                return { ok: false, error: `Stok Tidak Cukup — Kode: ${codeUp}, Nama: ${master.name}, Gudang Asal: ${fromWh}. Sisa stok tersedia: ${avail}, diminta: ${needQty}.` };
            }
        }

        const id = existing ? existing.id : (String(payload?.id || '').trim().toUpperCase() || nextDocNo('IT', app.stockTransfers));

        if (global.FifoEngine) {
            try {
                for (let idx = 0; idx < items.length; idx++) {
                    const it = items[idx];
                    if (global.FifoEngine.isExemptItem?.(it.code)) continue;
                    const res = await global.FifoEngine.consumeFifo({
                        itemCode: it.code,
                        warehouseCode: fromWh,
                        outType: 'TRANSFER_KELUAR',
                        outDocNo: id,
                        outDetailId: `${id}#${idx + 1}`,
                        trxTimestamp: trxDateIso,
                        qty: it.qty,
                        unit: it.unit,
                        allowNegative: false,
                        fallbackUnitCost: it.cost
                    });
                    const allocs = Array.isArray(res?.allocations) ? res.allocations : [];
                    if (allocs.length > 0) {
                        for (let aIdx = 0; aIdx < allocs.length; aIdx++) {
                            const chunk = allocs[aIdx];
                            const chunkQty = Number(chunk.qty_taken) || 0;
                            if (chunkQty <= 0) continue;
                            await global.FifoEngine.createStockLayer({
                                itemCode: it.code,
                                warehouseCode: toWh,
                                sourceType: 'TRANSFER_MASUK',
                                sourceDocNo: id,
                                sourceDetailId: `${id}#${idx + 1}:L${aIdx + 1}`,
                                trxTimestamp: trxDateIso,
                                qty: chunkQty,
                                unit: it.unit,
                                unitCost: Number(chunk.unit_cost) ?? it.cost
                            });
                        }
                    } else {
                        await global.FifoEngine.createStockLayer({
                            itemCode: it.code,
                            warehouseCode: toWh,
                            sourceType: 'TRANSFER_MASUK',
                            sourceDocNo: id,
                            sourceDetailId: `${id}#${idx + 1}`,
                            trxTimestamp: trxDateIso,
                            qty: it.qty,
                            unit: it.unit,
                            unitCost: Number(res?.avg_unit_cost) || it.cost
                        });
                    }
                    it.subtotal = Number(res?.total_hpp) || it.subtotal;
                    it.cost = Number(res?.avg_unit_cost) || it.cost;
                    it.fifoAllocations = allocs;
                }
            } catch (err) {
                if (existing) {
                    applyStockDeltaForLines(existing.items, -1, existing.fromWarehouse || fromWh);
                    applyStockDeltaForLines(existing.items, +1, existing.toWarehouse || toWh);
                }
                return { ok: false, error: err?.message || 'Gagal memproses transfer FIFO antar gudang.' };
            }
        }

        const totalQty = items.reduce((s, it) => s + it.qty, 0);
        const totalValue = items.reduce((s, it) => s + it.subtotal, 0);

        const record = {
            id,
            date: payload?.date || todayIso(),
            fromWarehouse: fromWh,
            toWarehouse: toWh,
            note: String(payload?.note || '').trim() || `Transfer stok ${fromWh} ke ${toWh}`,
            items,
            totalQty,
            totalValue,
            user: existing?.user || activeUser(),
            updatedAt: new Date().toISOString()
        };

        applyStockDeltaForLines(items, -1, fromWh);
        applyStockDeltaForLines(items, +1, toWh);

        if (existing) {
            app.stockTransfers[editIdx] = record;
        } else {
            app.stockTransfers.unshift(record);
        }
        await commitPersistence();
        return { ok: true, record };
    }

    async function deleteStockTransfer(idx) {
        const app = ensurePersediaanState();
        const existing = app?.stockTransfers?.[idx];
        if (!existing) return { ok: false, error: 'Data Transfer Item tidak ditemukan.' };
        if (global.FifoEngine) {
            try {
                const oldIso = existing.date ? new Date(String(existing.date).includes('T') ? existing.date : `${existing.date}T00:00:00`).toISOString() : '';
                if (oldIso) await global.FifoEngine.assertPeriodOpen(oldIso);
                await global.FifoEngine.reverseFifoDoc(existing.id, 'BOTH');
            } catch (err) {
                return { ok: false, error: err?.message || 'Transfer tidak dapat dihapus karena stok di gudang tujuan sudah terpakai atau periode terkunci.' };
            }
        }
        applyStockDeltaForLines(existing.items, +1, existing.fromWarehouse || 'UTM');
        applyStockDeltaForLines(existing.items, -1, existing.toWarehouse || 'UTM');
        app.stockTransfers.splice(idx, 1);
        await commitPersistence();
        return { ok: true };
    }

    async function saveWarehouse(payload) {
        const app = ensurePersediaanState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };
        const code = String(payload?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        const name = String(payload?.name || '').trim();
        if (!code) return { ok: false, error: 'Kode Gudang wajib diisi (misal: GDG2, TOKO, CAB1).' };
        if (!name) return { ok: false, error: 'Nama Gudang wajib diisi.' };

        const editCode = String(payload?.editCode || '').trim().toUpperCase();
        const existingIdx = app.warehouses.findIndex(w => String(w?.code || '').toUpperCase() === (editCode || code));
        if (!editCode && existingIdx >= 0) {
            return { ok: false, error: `Kode Gudang "${code}" sudah terdaftar.` };
        }
        if (editCode && editCode !== code && app.warehouses.some(w => String(w?.code || '').toUpperCase() === code)) {
            return { ok: false, error: `Kode Gudang "${code}" sudah dipakai gudang lain.` };
        }

        const row = {
            code: editCode === 'UTM' ? 'UTM' : code,
            name,
            address: String(payload?.address || '').trim(),
            note: String(payload?.note || '').trim(),
            isDefault: (editCode === 'UTM' || code === 'UTM')
        };

        if (existingIdx >= 0) {
            app.warehouses[existingIdx] = row;
        } else {
            app.warehouses.push(row);
        }
        await commitPersistence();
        return { ok: true, record: row };
    }

    async function deleteWarehouse(code) {
        const app = ensurePersediaanState();
        const up = String(code || '').trim().toUpperCase();
        if (!up || up === 'UTM') return { ok: false, error: 'Gudang utama (UTM) tidak dapat dihapus.' };
        const idx = app.warehouses.findIndex(w => String(w?.code || '').toUpperCase() === up);
        if (idx < 0) return { ok: false, error: 'Gudang tidak ditemukan.' };
        app.warehouses.splice(idx, 1);
        await commitPersistence();
        return { ok: true };
    }

    function parseDateMs(raw, timeRaw) {
        if (raw && timeRaw && /^\d{4}-\d{2}-\d{2}$/.test(String(raw).trim())) {
            const t = String(timeRaw).trim().replace(/\./g, ':');
            const m = t.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
            if (m) {
                const pad = n => String(n).padStart(2, '0');
                const combined = `${String(raw).trim()}T${pad(Math.min(23, Number(m[1]) || 0))}:${pad(Math.min(59, Number(m[2]) || 0))}:${pad(Math.min(59, Number(m[3]) || 0))}`;
                const ms = Date.parse(combined);
                if (Number.isFinite(ms)) return ms;
            }
        }
        if (typeof global.parseKartuStokDateMs === 'function') return global.parseKartuStokDateMs(raw);
        if (!raw) return 0;
        const ms = Date.parse(raw);
        return Number.isFinite(ms) ? ms : 0;
    }

    function normWh(v) {
        const def = (typeof global.getActiveLocationCode === 'function' ? global.getActiveLocationCode() : 'UTM') || 'UTM';
        return String(v || def || 'UTM').trim().toUpperCase() || 'UTM';
    }

    async function recalculateInventoryBalances(warehouseFilter = 'UTM') {
        const app = ensurePersediaanState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };

        const targetWh = String(warehouseFilter || 'UTM').trim().toUpperCase() || 'UTM';
        const isAllWh = targetWh === 'ALL' || targetWh === 'SEMUA';
        const items = Array.isArray(app.items) ? app.items : [];

        let fifoRes = null;
        if (global.FifoEngine) {
            try {
                if (typeof global.FifoEngine.flushPendingSyncOps === 'function') {
                    await global.FifoEngine.flushPendingSyncOps();
                }
                if (typeof global.FifoEngine.deduplicateOpeningLayers === 'function') {
                    await global.FifoEngine.deduplicateOpeningLayers(app.saldoAwalItems, {
                        defaultTimestamp: app.settings?.tanggal_saldo_awal
                    });
                }
                if (typeof global.FifoEngine.migrateExistingStockToFifo === 'function') {
                    await global.FifoEngine.migrateExistingStockToFifo({ silent: true, skipSave: true });
                }
                if (typeof global.FifoEngine.repairInconsistentLayers === 'function') {
                    await global.FifoEngine.repairInconsistentLayers({
                        allowNegative: Boolean(global.FifoEngine.getAllowNegativeStock?.())
                    });
                }
                if (typeof global.FifoEngine.recalculateAllItemsFifo === 'function') {
                    fifoRes = await global.FifoEngine.recalculateAllItemsFifo(isAllWh ? 'ALL' : targetWh);
                }
            } catch (err) {
                console.warn('Rekalkulasi FIFO parsial:', err?.message || err);
            }
        }

        const tid = global.FifoEngine?.getTenantId?.() || (typeof global.activeDatabaseName === 'string' && global.activeDatabaseName) || 'DEFAULT';
        const fifoLayers = Array.isArray(app.fifo?.stockLayers)
            ? app.fifo.stockLayers.filter(sl => sl && (!sl.tenant_id || sl.tenant_id === tid))
            : [];
        const fifoQtyByCodeWh = new Map();
        const fifoOldestActiveCost = new Map();
        const sortedLayers = fifoLayers.slice().sort((a, b) => ((Date.parse(a.trx_timestamp) || 0) - (Date.parse(b.trx_timestamp) || 0)) || ((Number(a.id) || 0) - (Number(b.id) || 0)));
        sortedLayers.forEach(sl => {
            const ck = String(sl.item_code || '').trim().toUpperCase();
            const wh = normWh(sl.warehouse_code);
            if (!ck) return;
            if (!fifoQtyByCodeWh.has(ck)) fifoQtyByCodeWh.set(ck, new Map());
            const whMap = fifoQtyByCodeWh.get(ck);
            const rem = Math.max(0, Number(sl.qty_remaining) || 0);
            whMap.set(wh, (whMap.get(wh) || 0) + rem);
            if (rem > 0 && !fifoOldestActiveCost.has(ck)) {
                const uc = Math.round(Number(sl.unit_cost) || 0);
                if (uc > 0) fifoOldestActiveCost.set(ck, uc);
            }
        });

        // Map kode item -> metadata + array event mutasi
        const byCode = new Map();
        items.forEach(it => {
            if (!it || !it.code) return;
            const ck = String(it.code).trim().toUpperCase();
            byCode.set(ck, {
                item: it,
                code: it.code,
                codeUp: ck,
                hasExplicitOpening: false,
                openingQty: 0,
                events: []
            });
        });

        const getBucket = (code, fallbackName) => {
            const ck = String(code || '').trim().toUpperCase();
            if (ck && byCode.has(ck)) return byCode.get(ck);
            if (fallbackName) {
                const fn = String(fallbackName).trim().toLowerCase();
                for (const b of byCode.values()) {
                    if (String(b.item?.name || '').trim().toLowerCase() === fn) return b;
                }
            }
            return null;
        };

        const matchesWh = (wh) => isAllWh || normWh(wh) === targetWh;

        // 0a. Saldo Awal Item eksplisit (dari menu Saldo Awal Item / Tutup Buku)
        const saiMap = new Map();
        (app.saldoAwalItems || []).forEach(r => {
            if (!r || !r.code) return;
            const ck = String(r.code).trim().toUpperCase();
            const wh = normWh(r.warehouse);
            if (!isAllWh && wh !== targetWh) return;
            saiMap.set(ck, (saiMap.get(ck) || 0) + (Number(r.qty) || 0));
        });
        saiMap.forEach((qty, ck) => {
            const b = byCode.get(ck);
            if (b) {
                b.hasExplicitOpening = true;
                b.openingQty = qty;
            }
        });

        // 0b. Fallback STOK AWAL di stockLedger bila tidak tercatat di saldoAwalItems
        (app.stockLedger || []).forEach(l => {
            if (!l || l.type !== 'STOK AWAL') return;
            const ck = String(l.code || '').trim().toUpperCase();
            const b = byCode.get(ck);
            if (!b || saiMap.has(ck)) return;
            if (!matchesWh(l.location || l.warehouse)) return;
            b.hasExplicitOpening = true;
            b.openingQty += (Number(l.inQty) || 0) - (Number(l.outQty) || 0);
        });

        const normOrd = (p) => typeof global.normalizeOrderItems === 'function'
            ? global.normalizeOrderItems(p)
            : (Array.isArray(p?.items) ? p.items : []);
        const normSales = (t) => typeof global.normalizeSalesItems === 'function'
            ? global.normalizeSalesItems(t)
            : (Array.isArray(t?.items) ? t.items : []);

        // 1. Pembelian (+qty)
        (app.purchaseRecords || []).forEach(p => {
            if (!p || !matchesWh(p.location || p.warehouse)) return;
            normOrd(p).forEach(oi => {
                const qty = Number(oi.qty) || 0;
                if (!qty) return;
                const b = getBucket(oi.code, oi.name);
                if (b) b.events.push({ ts: parseDateMs(p.date, p.time), delta: qty });
            });
        });

        // 2. Retur Pembelian (-qty)
        (app.purchaseReturns || []).forEach(r => {
            if (!r || !matchesWh(r.location || r.warehouse)) return;
            const qty = Number(r.qty) || 0;
            if (!qty) return;
            const b = getBucket(r.itemCode, r.itemName);
            if (b) b.events.push({ ts: parseDateMs(r.date, r.time), delta: -qty });
        });

        // 3. Penjualan POS & Service HP (-qty)
        const seenServiceIds = new Set();
        (app.transactions || []).forEach(t => {
            if (!t || !matchesWh(t.location || t.warehouse)) return;
            if (t.module === 'POS') {
                normSales(t).forEach(si => {
                    const qty = Number(si.qty) || 0;
                    if (!qty) return;
                    const b = getBucket(si.code, si.name);
                    if (b) b.events.push({ ts: parseDateMs(t.date, t.time), delta: -qty });
                });
            } else if (t.module === 'SERVICE') {
                seenServiceIds.add(t.id);
                (t.stockOut || []).forEach(so => {
                    const qty = Number(so.qty) || 0;
                    if (!qty) return;
                    const b = getBucket(so.code, so.name || so.code);
                    if (b) b.events.push({ ts: parseDateMs(t.date, t.time), delta: -qty });
                });
            }
        });
        (app.serviceTickets || []).forEach(st => {
            if (!st || st.status !== 'SELESAI' || seenServiceIds.has(st.id)) return;
            if (!matchesWh(st.location || st.warehouse)) return;
            const qty = Number(st.sparepartQty) || 0;
            if (!st.sparepartCode || qty <= 0) return;
            const b = getBucket(st.sparepartCode, st.sparepartCode);
            if (b) b.events.push({ ts: parseDateMs(st.date), delta: -qty });
        });

        // 4. Retur Penjualan (+qty)
        (app.salesReturns || []).forEach(r => {
            if (!r || !matchesWh(r.location || r.warehouse)) return;
            const qty = Number(r.qty) || 0;
            if (!qty) return;
            const b = getBucket(r.itemCode, r.itemName);
            if (b) b.events.push({ ts: parseDateMs(r.date), delta: qty });
        });

        // 5. Stock Opname (+/- diff)
        (app.stockOpnames || []).forEach(o => {
            if (!o || !matchesWh(o.location || o.warehouse)) return;
            (o.items || []).forEach(oi => {
                const diff = Number(oi.diff) || ((Number(oi.physical) || 0) - (Number(oi.system) || 0));
                if (!diff) return;
                const b = getBucket(oi.code, oi.name);
                if (b) b.events.push({ ts: parseDateMs(o.date), delta: diff });
            });
        });

        // 6. Perakitan Voucher & Perdana
        (app.voucherProductions || []).forEach(v => {
            if (!v || !matchesWh(v.location || v.warehouse)) return;
            const subItems = Array.isArray(v.items) && v.items.length
                ? v.items
                : [{ zeroCode: v.zeroCode, zeroName: v.zeroName, targetCode: v.targetCode, targetName: v.targetName, qty: v.qty }];
            const singleFallbackZero = !String(v.zeroCode || '').includes(',') ? String(v.zeroCode || '').trim() : '';
            const ts = parseDateMs(v.date);
            subItems.forEach(sub => {
                const qty = Number(sub.qty) || 0;
                if (!qty) return;
                const b = getBucket(sub.targetCode, sub.targetName);
                if (b) b.events.push({ ts, delta: qty });
                const rowZero = String(sub.zeroCode || singleFallbackZero || '').trim();
                if (rowZero) {
                    const bz = getBucket(rowZero, sub.zeroName || '');
                    if (bz) bz.events.push({ ts, delta: -qty });
                }
            });
        });

        // 7. Koreksi Stok manual dari stockLedger
        (app.stockLedger || []).forEach(r => {
            if (!r || r.type !== 'KOREKSI STOK') return;
            if (!matchesWh(r.location || r.warehouse)) return;
            const delta = (Number(r.inQty) || 0) - (Number(r.outQty) || 0);
            if (!delta) return;
            const b = getBucket(r.code, r.name);
            if (b) b.events.push({ ts: parseDateMs(r.date), delta });
        });

        // 8. Item Masuk (+qty), Item Keluar (-qty), Item Transfer (-/+qty)
        (app.stockIns || []).forEach(s => {
            if (!s || !matchesWh(s.warehouse)) return;
            (s.items || []).forEach(it => {
                const qty = Number(it.qty) || 0;
                if (!qty) return;
                const b = getBucket(it.code, it.name);
                if (b) b.events.push({ ts: parseDateMs(s.date), delta: qty });
            });
        });
        (app.stockOuts || []).forEach(s => {
            if (!s || !matchesWh(s.warehouse)) return;
            (s.items || []).forEach(it => {
                const qty = Number(it.qty) || 0;
                if (!qty) return;
                const b = getBucket(it.code, it.name);
                if (b) b.events.push({ ts: parseDateMs(s.date), delta: -qty });
            });
        });
        (app.stockTransfers || []).forEach(tr => {
            if (!tr) return;
            const fromW = normWh(tr.fromWarehouse);
            const toW = normWh(tr.toWarehouse);
            (tr.items || []).forEach(it => {
                const qty = Number(it.qty) || 0;
                if (!qty) return;
                const b = getBucket(it.code, it.name);
                if (!b) return;
                if (isAllWh || fromW === targetWh) b.events.push({ ts: parseDateMs(tr.date), delta: -qty });
                if (isAllWh || toW === targetWh) b.events.push({ ts: parseDateMs(tr.date), delta: qty });
            });
        });

        // Hitung & perbaiki saldo stok pada master item (per gudang & total) serta sinkronkan HPP layer FIFO
        const adjustments = [];
        let totalQty = 0;
        let totalAssetValue = 0;
        const defWh = normWh('');

        const validWhSet = new Set(
            (Array.isArray(app.warehouses) ? app.warehouses : [])
                .map(w => String(w?.code || '').trim().toUpperCase())
                .filter(Boolean)
        );
        validWhSet.add(defWh);
        validWhSet.add('UTM');

        byCode.forEach(b => {
            const prevStock = Number(b.item.stock) || 0;
            const whMap = fifoQtyByCodeWh.get(b.codeUp);
            let nextStock = prevStock;

            if (b.item.stockByLoc && typeof b.item.stockByLoc === 'object') {
                Object.keys(b.item.stockByLoc).forEach(k => {
                    const ku = String(k || '').trim().toUpperCase();
                    if (!validWhSet.has(ku) && !(whMap && whMap.has(ku))) {
                        delete b.item.stockByLoc[k];
                    }
                });
            }

            if (whMap && whMap.size > 0) {
                if (!b.item.stockByLoc || typeof b.item.stockByLoc !== 'object') {
                    b.item.stockByLoc = {};
                }
                if (isAllWh) {
                    Object.keys(b.item.stockByLoc).forEach(k => {
                        const ku = String(k || '').trim().toUpperCase();
                        if (!whMap.has(ku)) b.item.stockByLoc[k] = 0;
                    });
                } else if (!whMap.has(targetWh)) {
                    b.item.stockByLoc[targetWh] = 0;
                }
                whMap.forEach((remQty, wh) => {
                    if (isAllWh || wh === targetWh) {
                        b.item.stockByLoc[wh] = Math.round(remQty * 1000) / 1000;
                    }
                });
                nextStock = Math.round(Object.values(b.item.stockByLoc).reduce((s, v) => s + (Number(v) || 0), 0) * 1000) / 1000;
            } else {
                const netEvents = b.events.reduce((s, ev) => s + (Number(ev.delta) || 0), 0);
                if (b.hasExplicitOpening) {
                    nextStock = Math.round((b.openingQty + netEvents) * 1000) / 1000;
                } else {
                    nextStock = Math.round(prevStock * 1000) / 1000;
                }
                if (isAllWh || targetWh === defWh) {
                    if (b.item.stockByLoc && typeof b.item.stockByLoc === 'object') {
                        b.item.stockByLoc[targetWh === 'ALL' ? defWh : targetWh] = nextStock;
                    }
                }
            }

            if (fifoOldestActiveCost.has(b.codeUp)) {
                b.item.cost = fifoOldestActiveCost.get(b.codeUp);
            }

            if (nextStock !== prevStock) {
                b.item.stock = nextStock;
                adjustments.push({
                    code: b.item.code,
                    name: b.item.name,
                    before: prevStock,
                    after: nextStock,
                    diff: nextStock - prevStock
                });
            }

            const finalQty = Number(b.item.stock) || 0;
            totalQty += finalQty;
            totalAssetValue += finalQty * (Number(b.item.cost) || 0);
        });

        // Sinkronkan nilai balance berjalan pada appState.stockLedger secara kronologis
        if (Array.isArray(app.stockLedger) && app.stockLedger.length > 0) {
            const ledgerByCode = new Map();
            app.stockLedger.forEach((row, idx) => {
                if (!row || !row.code) return;
                const ck = String(row.code).trim().toUpperCase();
                if (!ledgerByCode.has(ck)) ledgerByCode.set(ck, []);
                ledgerByCode.get(ck).push({ row, idx, ts: parseDateMs(row.date) });
            });
            ledgerByCode.forEach((entries) => {
                entries.sort((a, b) => (a.ts - b.ts) || (b.idx - a.idx));
                let run = 0;
                entries.forEach(({ row }) => {
                    run += (Number(row.inQty) || 0) - (Number(row.outQty) || 0);
                    row.balance = run;
                });
            });
        }

        if (!app.settings || typeof app.settings !== 'object') app.settings = {};
        app.settings.lastBalanceRepairAt = new Date().toISOString();
        app.settings.lastBalanceRepairWarehouse = targetWh;

        await commitPersistence();
        return {
            ok: true,
            warehouse: targetWh,
            totalItems: items.length,
            adjustedCount: adjustments.length,
            fifoRecalculatedPairs: Number(fifoRes?.recalculatedPairs) || fifoQtyByCodeWh.size,
            fifoDeficitEvents: Number(fifoRes?.deficitEvents) || 0,
            totalQty,
            totalAssetValue,
            adjustments
        };
    }

    global.PersediaanStore = {
        ensurePersediaanState,
        getWarehouses,
        findMasterItem,
        nextDocNo,
        saveStockIn,
        deleteStockIn,
        saveStockOut,
        deleteStockOut,
        saveStockTransfer,
        deleteStockTransfer,
        saveWarehouse,
        deleteWarehouse,
        recalculateInventoryBalances
    };
})(window);
