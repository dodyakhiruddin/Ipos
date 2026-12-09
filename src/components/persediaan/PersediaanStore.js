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

    function applyStockDeltaForLines(lines, sign) {
        const app = ensurePersediaanState();
        if (!app || !sign) return;
        (lines || []).forEach(line => {
            const master = findMasterItem(line.code);
            if (!master) return;
            const cur = Number(master.stock) || 0;
            master.stock = cur + (sign * (Number(line.qty) || 0));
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

        const editIdx = typeof payload?.editIdx === 'number' ? payload.editIdx : -1;
        const existing = (editIdx >= 0 && app.stockIns[editIdx]) ? app.stockIns[editIdx] : null;
        if (existing) {
            applyStockDeltaForLines(existing.items, -1);
        }

        const totalQty = items.reduce((s, it) => s + it.qty, 0);
        const totalValue = items.reduce((s, it) => s + it.subtotal, 0);
        const id = existing ? existing.id : (String(payload?.id || '').trim().toUpperCase() || nextDocNo('IM', app.stockIns));
        const record = {
            id,
            date: payload?.date || todayIso(),
            warehouse: String(payload?.warehouse || 'UTM').trim().toUpperCase() || 'UTM',
            accountCode: String(payload?.accountCode || '4-9000').trim(),
            reason: String(payload?.reason || '').trim() || 'Penyesuaian Item Masuk',
            items,
            totalQty,
            totalValue,
            user: existing?.user || activeUser(),
            updatedAt: new Date().toISOString()
        };

        applyStockDeltaForLines(items, +1);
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
        applyStockDeltaForLines(existing.items, -1);
        app.stockIns.splice(idx, 1);
        await commitPersistence();
        return { ok: true };
    }

    async function saveStockOut(payload) {
        const app = ensurePersediaanState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };
        const items = normalizeDocItems(payload?.items);
        if (!items.length) return { ok: false, error: 'Masukkan minimal 1 item barang dengan Qty > 0.' };

        const editIdx = typeof payload?.editIdx === 'number' ? payload.editIdx : -1;
        const existing = (editIdx >= 0 && app.stockOuts[editIdx]) ? app.stockOuts[editIdx] : null;
        if (existing) {
            applyStockDeltaForLines(existing.items, +1);
        }

        // Validasi stok tersedia per item
        const reqMap = new Map();
        items.forEach(it => reqMap.set(it.code.toUpperCase(), (reqMap.get(it.code.toUpperCase()) || 0) + it.qty));
        for (const [codeUp, needQty] of reqMap.entries()) {
            const master = findMasterItem(codeUp);
            if (!master) {
                if (existing) applyStockDeltaForLines(existing.items, -1);
                return { ok: false, error: `Barang "${codeUp}" tidak ditemukan di Master Item.` };
            }
            const avail = Number(master.stock) || 0;
            if (avail < needQty) {
                if (existing) applyStockDeltaForLines(existing.items, -1);
                return { ok: false, error: `Stok "${master.name}" tidak mencukupi (tersedia ${avail}, diminta ${needQty}).` };
            }
        }

        const totalQty = items.reduce((s, it) => s + it.qty, 0);
        const totalValue = items.reduce((s, it) => s + it.subtotal, 0);
        const id = existing ? existing.id : (String(payload?.id || '').trim().toUpperCase() || nextDocNo('IK', app.stockOuts));
        const record = {
            id,
            date: payload?.date || todayIso(),
            warehouse: String(payload?.warehouse || 'UTM').trim().toUpperCase() || 'UTM',
            accountCode: String(payload?.accountCode || '6-9000').trim(),
            reason: String(payload?.reason || '').trim() || 'Penyesuaian Item Keluar',
            items,
            totalQty,
            totalValue,
            user: existing?.user || activeUser(),
            updatedAt: new Date().toISOString()
        };

        applyStockDeltaForLines(items, -1);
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
        applyStockDeltaForLines(existing.items, +1);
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

        const editIdx = typeof payload?.editIdx === 'number' ? payload.editIdx : -1;
        const existing = (editIdx >= 0 && app.stockTransfers[editIdx]) ? app.stockTransfers[editIdx] : null;
        const totalQty = items.reduce((s, it) => s + it.qty, 0);
        const totalValue = items.reduce((s, it) => s + it.subtotal, 0);
        const id = existing ? existing.id : (String(payload?.id || '').trim().toUpperCase() || nextDocNo('IT', app.stockTransfers));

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
        if (!app?.stockTransfers?.[idx]) return { ok: false, error: 'Data Transfer Item tidak ditemukan.' };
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
        deleteWarehouse
    };
})(window);
