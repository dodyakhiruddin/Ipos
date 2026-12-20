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

    async function recalculateInventoryBalances(warehouseFilter = 'UTM', opts = {}) {
        const app = ensurePersediaanState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };

        const targetWh = String(warehouseFilter || 'UTM').trim().toUpperCase() || 'UTM';
        const isAllWh = targetWh === 'ALL' || targetWh === 'SEMUA';
        const effectiveWh = isAllWh ? 'ALL' : normWh(targetWh);
        const onProgress = typeof opts?.onProgress === 'function' ? opts.onProgress : null;
        const items = Array.isArray(app.items) ? app.items : [];

        // Rekam stok sebelum rekalkulasi untuk menghitung daftar penyesuaian secara akurat
        const prevStockByCode = new Map();
        items.forEach(it => {
            if (!it || !it.code) return;
            const ck = String(it.code).trim().toUpperCase();
            prevStockByCode.set(ck, Number(it.stock) || 0);
        });

        let aksRes = null;
        if (onProgress) onProgress(12, `Menyiapkan mesin AKS (${effectiveWh === 'ALL' ? 'Semua Gudang' : effectiveWh})...`);
        try {
            if (global.PengaturanCoreModules && typeof global.PengaturanCoreModules.runAksEngine === 'function') {
                aksRes = await global.PengaturanCoreModules.runAksEngine(effectiveWh, { onProgress, skipSave: true });
            } else if (global.FifoEngine && typeof global.FifoEngine.recalculateAllItemsFifo === 'function') {
                aksRes = await global.FifoEngine.recalculateAllItemsFifo(effectiveWh, {
                    allowDeficitScan: true,
                    skipCloudSync: true,
                    reconcileDocs: true,
                    onProgress
                });
                if (typeof global.syncMasterItemsFromFifoMirror === 'function') {
                    global.syncMasterItemsFromFifoMirror(null, { warehouseFilter: effectiveWh });
                }
            } else {
                return { ok: false, error: 'Mesin rekalkulasi AKS (FifoEngine) tidak tersedia.' };
            }
        } catch (err) {
            return { ok: false, error: `Gagal menjalankan mesin AKS: ${err?.message || err}` };
        }

        // Hitung ulang saldo berjalan pada appState.stockLedger secara kronologis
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

        // Bangun ringkasan akurat dari hasil akhir master items
        const adjustments = [];
        let totalQty = 0;
        let totalAssetValue = 0;
        items.forEach(it => {
            if (!it || !it.code) return;
            const ck = String(it.code).trim().toUpperCase();
            const prevStock = prevStockByCode.get(ck) ?? 0;
            const nextStock = Number(it.stock) || 0;
            if (Math.abs(nextStock - prevStock) > 0.0001) {
                adjustments.push({
                    code: it.code,
                    name: it.name,
                    before: prevStock,
                    after: nextStock,
                    diff: Math.round((nextStock - prevStock) * 10000) / 10000
                });
            }
            totalQty += nextStock;
            totalAssetValue += nextStock * (Number(it.cost) || 0);
        });

        if (!app.settings || typeof app.settings !== 'object') app.settings = {};
        app.settings.lastBalanceRepairAt = new Date().toISOString();
        app.settings.lastBalanceRepairWarehouse = effectiveWh;

        if (global.PengaturanStore && typeof global.PengaturanStore.addActivityLog === 'function') {
            global.PengaturanStore.addActivityLog(
                'Proses Perbaikan Saldo',
                'Edit',
                `Perbaikan saldo via mesin AKS (${effectiveWh}): ${items.length} item diperiksa, ${Number(aksRes?.recalculatedPairs) || 0} pasangan item-gudang, ${Number(aksRes?.preservedInitialMasterCount) || 0} INITIAL_MASTER dipertahankan, ${adjustments.length} disesuaikan, ${(aksRes?.deficitItems || []).length} minus.`
            );
        }

        if (onProgress) onProgress(95, 'Menyimpan perubahan lokal...');
        await commitPersistence();

        if (onProgress) onProgress(100, 'Proses Selesai');
        return {
            ok: true,
            warehouse: effectiveWh,
            totalItems: items.length,
            checkedItems: Math.max(Number(aksRes?.itemCount) || 0, items.filter(it => !global.FifoEngine?.isExemptItem?.(it)).length),
            adjustedCount: adjustments.length,
            fifoRecalculatedPairs: Number(aksRes?.recalculatedPairs) || 0,
            rebuiltPairs: Number(aksRes?.rebuiltPairs) || 0,
            preservedInitialMasterCount: Number(aksRes?.preservedInitialMasterCount) || 0,
            ordersUpdated: Number(aksRes?.ordersUpdated) || 0,
            fifoDeficitEvents: Number(aksRes?.deficitEvents) || 0,
            deficitItems: Array.isArray(aksRes?.deficitItems) ? aksRes.deficitItems : [],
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
