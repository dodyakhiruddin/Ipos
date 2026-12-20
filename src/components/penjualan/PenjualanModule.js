/**
 * PenjualanModule - Sub-pane & modal pelengkap untuk Ribbon Penjualan IPOS 5:
 * - Daftar Penjualan Kasir (`jual_kasir`)
 * - History Harga Jual (`history_harga_jual`)
 * - Tukar Tambah (`tukar_tambah`)
 * - Point Penjualan (`point_penjualan`)
 * - Daftar Pembayaran Komisi Sales (`bayar_komisi`)
 * - Status Lunas BG/Cek Sales (`bg_cek_sales`)
 * - Data Pengiriman (`pengiriman`)
 * - Ekspor CSV Faktur Pajak Keluaran (`openFakturPajakModal`)
 */
(function (global) {
    'use strict';

    const MODAL_ID = 'penjualan-module-modal';

    function getState() {
        return global.appState || {};
    }

    function ensureCollections() {
        const st = getState();
        if (!Array.isArray(st.salesTradeIns)) st.salesTradeIns = [];
        if (!Array.isArray(st.salesCommissionPayments)) st.salesCommissionPayments = [];
        if (!Array.isArray(st.salesDeliveries)) st.salesDeliveries = [];
        if (!Array.isArray(st.customerPoints)) st.customerPoints = [];
        if (!st.customerPointConfig || typeof st.customerPointConfig !== 'object') {
            st.customerPointConfig = { nominalPerPoint: 10000, pointValueRp: 100, minRedeem: 10 };
        }
        return st;
    }

    function escFn(v) {
        if (typeof global.esc === 'function') return global.esc(v);
        return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function rpFn(v) {
        if (typeof global.formatRp === 'function') return global.formatRp(v);
        return Number(v || 0).toLocaleString('id-ID');
    }

    function numFn(v) {
        if (typeof global.formatNum === 'function') return global.formatNum(v);
        return Number(v || 0).toLocaleString('id-ID');
    }

    function toastFn(msg, type = 'info') {
        if (typeof global.showToast === 'function') global.showToast(msg, type);
    }

    function todayIso() {
        if (typeof global.getTodayIsoDate === 'function') return global.getTodayIsoDate();
        return new Date().toISOString().slice(0, 10);
    }

    function toLocalDateStr(iso) {
        if (typeof global.isoToLocalDate === 'function') return global.isoToLocalDate(iso);
        return String(iso || '').slice(0, 10);
    }

    function inDateRange(iso, from, to) {
        if (typeof global.inHistoryDateRange === 'function') return global.inHistoryDateRange(iso, from, to);
        const d = toLocalDateStr(iso);
        if (!d) return true;
        if (from && d < from) return false;
        if (to && d > to) return false;
        return true;
    }

    function activeUser() {
        return typeof global.getActiveUserLabel === 'function' ? global.getActiveUserLabel() : 'Admin';
    }

    function nextDocNo(prefix, list) {
        const ymd = todayIso().replace(/-/g, '');
        let maxSeq = 0;
        (list || []).forEach(r => {
            const m = String(r?.id || '').match(new RegExp(`^${prefix}-${ymd}-(\\d+)`));
            if (m) maxSeq = Math.max(maxSeq, Number(m[1]) || 0);
        });
        return `${prefix}-${ymd}-${String(maxSeq + 1).padStart(3, '0')}`;
    }

    let selectedKasirSaleIdx = -1;
    let selectedTradeInIdx = -1;
    let selectedPointIdx = -1;
    let selectedKomisiIdx = -1;
    let selectedBgSalesIdx = -1;
    let selectedDeliveryIdx = -1;

    // -------------------------------------------------------------------------
    // 1. DAFTAR PENJUALAN KASIR (`spane-jual_kasir`)
    // -------------------------------------------------------------------------
    function renderKasirSalesTable() {
        const tbody = document.getElementById('jk-list-tbody');
        if (!tbody) return;
        if (typeof global.ensureHistoryFilterDefaults === 'function') global.ensureHistoryFilterDefaults('jk');

        const q = (document.getElementById('jk-search-input')?.value || '').trim().toLowerCase();
        const dateFrom = document.getElementById('jk-date-from')?.value || '';
        const dateTo = document.getElementById('jk-date-to')?.value || '';
        const channelFilter = document.getElementById('jk-channel-filter')?.value || 'ALL';

        const st = getState();
        const rows = [];
        (st.transactions || []).forEach((t, idx) => {
            if (!t || t.module !== 'POS') return;
            const isKasir = t.saleChannel === 'KASIR' || (!t.saleChannel && !t.soRef && t.dp === undefined && !t.time);
            if (channelFilter === 'KASIR' && !isKasir) return;
            if (!inDateRange(t.date, dateFrom, dateTo)) return;
            const items = typeof global.normalizeSalesItems === 'function' ? global.normalizeSalesItems(t) : (t.items || []);
            if (q) {
                const hay = `${t.id || ''} ${t.customer || ''} ${t.paymentMethod || ''} ${items.map(i => `${i.code || ''} ${i.name || ''}`).join(' ')}`.toLowerCase();
                if (!hay.includes(q)) return;
            }
            const qty = items.reduce((s, it) => s + (Number(it.qty) || 0), 0);
            rows.push({ t, realIdx: idx, qty, isKasir });
        });

        rows.sort((a, b) => new Date(b.t.date || 0).getTime() - new Date(a.t.date || 0).getTime());
        const cntEl = document.getElementById('jk-total-count');
        if (cntEl) cntEl.textContent = String(rows.length);

        const sumEl = document.getElementById('jk-total-sum');
        if (sumEl) {
            const grand = rows.reduce((s, r) => s + (Number(r.t.total) || 0), 0);
            sumEl.textContent = `Rp ${rpFn(grand)}`;
        }

        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-slate-400">Tidak ada transaksi Penjualan Kasir pada periode/filter ini.</td></tr>';
            selectedKasirSaleIdx = -1;
            const lbl = document.getElementById('selected-jk-label');
            if (lbl) lbl.textContent = 'Belum ada yang dipilih';
            return;
        }

        tbody.innerHTML = rows.map(({ t, realIdx, qty, isKasir }, i) => {
            const sel = realIdx === selectedKasirSaleIdx;
            const dtStr = typeof global.formatHistoryDateTime === 'function' ? global.formatHistoryDateTime(t.date) : toLocalDateStr(t.date);
            const userStr = typeof global.getRecordUserLabel === 'function' ? global.getRecordUserLabel(t) : (t.createdBy || '-');
            return `
                <tr onclick="PenjualanModule.selectKasirSale(${realIdx})" ondblclick="PenjualanModule.printSelectedKasirSale(${realIdx})" class="cursor-pointer ${sel ? 'ipos-row-selected !bg-emerald-100/90 font-semibold' : ''}">
                    <td class="text-center whitespace-nowrap">
                        <label class="inline-flex items-center justify-center gap-1 cursor-pointer">
                            <input type="radio" name="jk-row-radio" ${sel ? 'checked' : ''} onchange="PenjualanModule.selectKasirSale(${realIdx})">
                            <span>${i + 1}</span>
                        </label>
                    </td>
                    <td class="font-mono whitespace-nowrap">${escFn(dtStr)}</td>
                    <td class="font-mono font-bold text-emerald-900 whitespace-nowrap">${escFn(t.id)}</td>
                    <td class="truncate" title="${escFn(t.customer || 'UMUM')}">${escFn(t.customer || 'UMUM')}</td>
                    <td class="text-center whitespace-nowrap"><span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${isKasir ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-700'}">${isKasir ? 'Kasir POS' : 'Faktur'}</span></td>
                    <td class="text-right font-mono font-bold whitespace-nowrap">${numFn(qty)}</td>
                    <td class="text-right font-mono font-bold text-blue-900 whitespace-nowrap">${rpFn(t.total || 0)}</td>
                    <td class="whitespace-nowrap truncate">${escFn(t.paymentMethod || '-')} · ${escFn(userStr)}</td>
                </tr>
            `;
        }).join('');
    }

    function selectKasirSale(idx) {
        selectedKasirSaleIdx = idx;
        const t = (getState().transactions || [])[idx];
        const lbl = document.getElementById('selected-jk-label');
        if (lbl) lbl.textContent = t ? `${t.id} (${t.customer || 'UMUM'})` : 'Belum ada yang dipilih';
        renderKasirSalesTable();
    }

    function printSelectedKasirSale(idxOverride = null) {
        const idx = idxOverride !== null ? idxOverride : selectedKasirSaleIdx;
        const t = (getState().transactions || [])[idx];
        if (!t || t.module !== 'POS') {
            toastFn('Pilih salah satu transaksi penjualan kasir terlebih dahulu.', 'warning');
            return;
        }
        if (typeof global.showReceiptModal === 'function') global.showReceiptModal(t);
    }

    // -------------------------------------------------------------------------
    // 2. HISTORY HARGA JUAL (`spane-history_harga_jual`)
    // -------------------------------------------------------------------------
    function renderHistoryHargaJualTable() {
        const tbody = document.getElementById('hhj-list-tbody');
        if (!tbody) return;
        if (typeof global.ensureHistoryFilterDefaults === 'function') global.ensureHistoryFilterDefaults('hhj');
        const q = (document.getElementById('hhj-search-input')?.value || '').trim().toLowerCase();
        const dateFrom = document.getElementById('hhj-date-from')?.value || '';
        const dateTo = document.getElementById('hhj-date-to')?.value || '';

        const flatRows = [];
        (getState().transactions || []).forEach(rec => {
            if (!rec || rec.module !== 'POS' || !inDateRange(rec.date, dateFrom, dateTo)) return;
            const cust = String(rec.customer || 'UMUM');
            const items = typeof global.normalizeSalesItems === 'function'
                ? global.normalizeSalesItems(rec)
                : (Array.isArray(rec.items) ? rec.items : []);
            items.forEach(it => {
                const code = String(it?.code || '-');
                const name = String(it?.name || '-');
                if (q) {
                    const hay = `${rec.id || ''} ${cust} ${code} ${name}`.toLowerCase();
                    if (!hay.includes(q)) return;
                }
                const qty = Number(it?.qty) || 0;
                const price = Number(it?.price) || 0;
                const potPct = Number(it?.potPct) || 0;
                const sub = Number(it?.subtotal) || Math.round(qty * price * (1 - potPct / 100));
                flatRows.push({
                    ts: new Date(rec.date || 0).getTime() || 0,
                    tgl: toLocalDateStr(rec.date) || '-',
                    docNo: rec.id || '-',
                    customer: cust,
                    code,
                    name,
                    qty,
                    price,
                    potPct,
                    subtotal: sub
                });
            });
        });

        flatRows.sort((a, b) => b.ts - a.ts);
        const cntEl = document.getElementById('hhj-total-count');
        if (cntEl) cntEl.textContent = String(flatRows.length);

        if (!flatRows.length) {
            tbody.innerHTML = '<tr><td colspan="10" class="text-center py-6 text-slate-400">Tidak ada riwayat harga jual pada periode/filter ini.</td></tr>';
            return;
        }
        tbody.innerHTML = flatRows.map((r, i) => `
            <tr>
                <td class="text-center text-slate-600">${i + 1}</td>
                <td class="font-mono whitespace-nowrap">${escFn(r.tgl)}</td>
                <td class="font-mono font-bold text-[#18492b] whitespace-nowrap">${escFn(r.docNo)}</td>
                <td class="truncate" title="${escFn(r.customer)}">${escFn(r.customer)}</td>
                <td class="font-mono whitespace-nowrap">${escFn(r.code)}</td>
                <td class="truncate" title="${escFn(r.name)}">${escFn(r.name)}</td>
                <td class="text-right font-mono">${numFn(r.qty)}</td>
                <td class="text-right font-mono">${rpFn(r.price)}</td>
                <td class="text-right font-mono">${r.potPct ? r.potPct + '%' : '-'}</td>
                <td class="text-right font-mono font-bold text-slate-900">${rpFn(r.subtotal)}</td>
            </tr>
        `).join('');
    }

    // -------------------------------------------------------------------------
    // 3. TUKAR TAMBAH (`spane-tukar_tambah`)
    // -------------------------------------------------------------------------
    function renderTradeInTable() {
        const tbody = document.getElementById('tt-list-tbody');
        if (!tbody) return;
        const st = ensureCollections();
        if (typeof global.ensureHistoryFilterDefaults === 'function') global.ensureHistoryFilterDefaults('tt');
        const q = (document.getElementById('tt-search-input')?.value || '').trim().toLowerCase();
        const dateFrom = document.getElementById('tt-date-from')?.value || '';
        const dateTo = document.getElementById('tt-date-to')?.value || '';

        const list = st.salesTradeIns.map((r, idx) => ({ r, idx })).filter(({ r }) => {
            if (!r || !inDateRange(r.date, dateFrom, dateTo)) return false;
            if (!q) return true;
            return `${r.id || ''} ${r.customer || ''} ${r.itemIn || ''} ${r.itemOut || ''} ${r.note || ''}`.toLowerCase().includes(q);
        });
        list.sort((a, b) => new Date(b.r.date || 0).getTime() - new Date(a.r.date || 0).getTime());

        const cntEl = document.getElementById('tt-total-count');
        if (cntEl) cntEl.textContent = String(list.length);

        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center py-6 text-slate-400">Belum ada data Tukar Tambah pada periode/filter ini. Klik <b>+ Tambah</b> untuk mencatat transaksi tukar tambah.</td></tr>';
            selectedTradeInIdx = -1;
            const lbl = document.getElementById('selected-tt-label');
            if (lbl) lbl.textContent = 'Belum ada yang dipilih';
            return;
        }

        tbody.innerHTML = list.map(({ r, idx }, i) => {
            const sel = idx === selectedTradeInIdx;
            const diff = (Number(r.outValue) || 0) - (Number(r.inValue) || 0);
            return `
                <tr onclick="PenjualanModule.selectTradeIn(${idx})" ondblclick="PenjualanModule.openTradeInModal(${idx})" class="cursor-pointer ${sel ? 'ipos-row-selected !bg-amber-100/90 font-semibold' : ''}">
                    <td class="text-center whitespace-nowrap">
                        <label class="inline-flex items-center justify-center gap-1 cursor-pointer">
                            <input type="radio" name="tt-row-radio" ${sel ? 'checked' : ''} onchange="PenjualanModule.selectTradeIn(${idx})">
                            <span>${i + 1}</span>
                        </label>
                    </td>
                    <td class="font-mono whitespace-nowrap">${escFn(toLocalDateStr(r.date))}</td>
                    <td class="font-mono font-bold text-amber-900 whitespace-nowrap">${escFn(r.id)}</td>
                    <td class="truncate">${escFn(r.customer || 'UMUM')}</td>
                    <td class="truncate">${escFn(r.itemIn || '-')}</td>
                    <td class="text-right font-mono whitespace-nowrap">${rpFn(r.inValue || 0)}</td>
                    <td class="truncate">${escFn(r.itemOut || '-')}</td>
                    <td class="text-right font-mono font-bold ${diff >= 0 ? 'text-emerald-800' : 'text-rose-700'} whitespace-nowrap">${rpFn(diff)}</td>
                    <td class="truncate">${escFn(r.note || '-')}</td>
                </tr>
            `;
        }).join('');
    }

    function selectTradeIn(idx) {
        selectedTradeInIdx = idx;
        const r = ensureCollections().salesTradeIns[idx];
        const lbl = document.getElementById('selected-tt-label');
        if (lbl) lbl.textContent = r ? `${r.id} (${r.customer || 'UMUM'})` : 'Belum ada yang dipilih';
        renderTradeInTable();
    }

    function openTradeInModal(idx = -1) {
        const st = ensureCollections();
        const rec = idx >= 0 ? st.salesTradeIns[idx] : null;
        const custOpts = (st.customers || []).map(c => `<option value="${escFn(c.name)}" ${rec?.customer === c.name ? 'selected' : ''}>${escFn(c.name)}</option>`).join('');
        showModal(`
            <div class="bg-[#144718] text-white px-4 py-2.5 flex items-center justify-between">
                <span class="font-bold text-sm">${rec ? 'Edit Tukar Tambah: ' + escFn(rec.id) : 'Tambah Catatan Tukar Tambah'}</span>
                <button type="button" onclick="PenjualanModule.closeModal()" class="text-white/80 hover:text-amber-300 font-bold text-base leading-none">&times;</button>
            </div>
            <form onsubmit="PenjualanModule.saveTradeIn(event, ${idx})" class="p-4 space-y-3 text-xs bg-[#f0f4f9]">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Tanggal</label>
                        <input type="date" id="pm-tt-date" required value="${escFn(rec ? toLocalDateStr(rec.date) : todayIso())}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Pelanggan</label>
                        <input type="text" list="pm-tt-cust-dl" id="pm-tt-customer" required value="${escFn(rec?.customer || 'UMUM (Pelanggan Retail)')}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                        <datalist id="pm-tt-cust-dl">${custOpts}</datalist>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Barang Masuk (Dari Pelanggan)</label>
                        <input type="text" id="pm-tt-in-item" required value="${escFn(rec?.itemIn || '')}" placeholder="Contoh: HP Bekas / Kabel Rusak" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Nilai Terima Tukar (Rp)</label>
                        <input type="number" id="pm-tt-in-val" min="0" value="${Number(rec?.inValue || 0)}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-right">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Barang Pengganti (Keluar)</label>
                        <input type="text" id="pm-tt-out-item" required value="${escFn(rec?.itemOut || '')}" placeholder="Contoh: Unit / Aksesoris Baru" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Harga Barang Pengganti (Rp)</label>
                        <input type="number" id="pm-tt-out-val" min="0" value="${Number(rec?.outValue || 0)}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-right">
                    </div>
                </div>
                <div>
                    <label class="block font-bold text-slate-700 mb-1">Keterangan</label>
                    <input type="text" id="pm-tt-note" value="${escFn(rec?.note || '')}" placeholder="Catatan kondisi barang / metode selisih bayar..." class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                </div>
                <div class="flex justify-end gap-2 pt-2 border-t border-slate-300">
                    <button type="button" onclick="PenjualanModule.closeModal()" class="ipos-btn px-3.5 py-1.5 rounded font-semibold">Batal</button>
                    <button type="submit" class="ipos-btn-primary px-4 py-1.5 rounded font-bold">Simpan</button>
                </div>
            </form>
        `);
    }

    async function saveTradeIn(ev, idx) {
        if (ev) ev.preventDefault();
        const st = ensureCollections();
        const payload = {
            id: idx >= 0 && st.salesTradeIns[idx] ? st.salesTradeIns[idx].id : nextDocNo('TKT', st.salesTradeIns),
            date: document.getElementById('pm-tt-date')?.value || todayIso(),
            customer: (document.getElementById('pm-tt-customer')?.value || 'UMUM').trim(),
            itemIn: (document.getElementById('pm-tt-in-item')?.value || '').trim(),
            inValue: Math.max(0, Number(document.getElementById('pm-tt-in-val')?.value || 0)),
            itemOut: (document.getElementById('pm-tt-out-item')?.value || '').trim(),
            outValue: Math.max(0, Number(document.getElementById('pm-tt-out-val')?.value || 0)),
            note: (document.getElementById('pm-tt-note')?.value || '').trim(),
            createdBy: idx >= 0 && st.salesTradeIns[idx] ? st.salesTradeIns[idx].createdBy : activeUser()
        };
        if (idx >= 0 && st.salesTradeIns[idx]) st.salesTradeIns[idx] = payload;
        else st.salesTradeIns.unshift(payload);
        closeModal();
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        renderTradeInTable();
        toastFn(`Tukar Tambah ${payload.id} berhasil disimpan.`, 'success');
    }

    async function deleteSelectedTradeIn() {
        const st = ensureCollections();
        if (selectedTradeInIdx < 0 || !st.salesTradeIns[selectedTradeInIdx]) {
            toastFn('Pilih baris Tukar Tambah terlebih dahulu.', 'warning');
            return;
        }
        const cur = st.salesTradeIns[selectedTradeInIdx];
        const msgTi = `Hapus catatan Tukar Tambah ${cur.id}?`;
        if (typeof global.showIposConfirmDialog !== 'function') {
            toastFn('Dialog konfirmasi tidak tersedia.', 'warning');
            return;
        }
        const okTi = (await global.showIposConfirmDialog({ type: 'confirm', buttons: 'yesno', message: msgTi })) === 'yes';
        if (!okTi) return;
        st.salesTradeIns.splice(selectedTradeInIdx, 1);
        selectedTradeInIdx = -1;
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        renderTradeInTable();
        toastFn(`Data ${cur.id} dihapus.`, 'info');
    }

    // -------------------------------------------------------------------------
    // 4. POINT PENJUALAN (`spane-point_penjualan`)
    // -------------------------------------------------------------------------
    function renderPointPenjualanTable() {
        const tbody = document.getElementById('pt-list-tbody');
        if (!tbody) return;
        const st = ensureCollections();
        const cfg = st.customerPointConfig;
        const cfgBar = document.getElementById('pt-rule-summary');
        if (cfgBar) {
            cfgBar.innerHTML = `Aturan Aktif: Belanja <b>Rp ${rpFn(cfg.nominalPerPoint)}</b> = 1 Point · Nilai 1 Point = <b>Rp ${rpFn(cfg.pointValueRp)}</b> · Min. Tukar: <b>${numFn(cfg.minRedeem)} Point</b>`;
        }
        const q = (document.getElementById('pt-search-input')?.value || '').trim().toLowerCase();
        const list = st.customerPoints.map((r, idx) => ({ r, idx })).filter(({ r }) => {
            if (!r) return false;
            if (!q) return true;
            return `${r.customerCode || ''} ${r.type || ''} ${r.note || ''} ${r.date || ''}`.toLowerCase().includes(q);
        });
        list.sort((a, b) => String(b.r.date || '').localeCompare(String(a.r.date || '')));
        const cntEl = document.getElementById('pt-total-count');
        if (cntEl) cntEl.textContent = String(list.length);

        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-slate-400">Belum ada riwayat mutasi Point Penjualan. Klik <b>+ Mutasi Point</b> atau <b>Atur Point Pelanggan</b> di bawah.</td></tr>';
            selectedPointIdx = -1;
            const lbl = document.getElementById('selected-pt-label');
            if (lbl) lbl.textContent = 'Belum ada yang dipilih';
            return;
        }
        tbody.innerHTML = list.map(({ r, idx }, i) => {
            const sel = idx === selectedPointIdx;
            const badgeCls = r.type === 'TUKAR' ? 'bg-amber-100 text-amber-800' : (r.type === 'PENYESUAIAN' ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800');
            return `
                <tr onclick="PenjualanModule.selectPointRow(${idx})" class="cursor-pointer ${sel ? 'ipos-row-selected !bg-emerald-100/90 font-semibold' : ''}">
                    <td class="text-center whitespace-nowrap">
                        <label class="inline-flex items-center justify-center gap-1 cursor-pointer">
                            <input type="radio" name="pt-row-radio" ${sel ? 'checked' : ''} onchange="PenjualanModule.selectPointRow(${idx})">
                            <span>${i + 1}</span>
                        </label>
                    </td>
                    <td class="font-mono whitespace-nowrap">${escFn(r.date || '-')}</td>
                    <td class="truncate font-semibold">${escFn(r.customerCode || '-')}</td>
                    <td class="text-center whitespace-nowrap"><span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${badgeCls}">${escFn(r.type || 'TAMBAH')}</span></td>
                    <td class="text-right font-mono font-bold whitespace-nowrap">${numFn(r.points || 0)}</td>
                    <td class="truncate">${escFn(r.note || '-')}</td>
                </tr>
            `;
        }).join('');
    }

    function selectPointRow(idx) {
        selectedPointIdx = idx;
        const r = ensureCollections().customerPoints[idx];
        const lbl = document.getElementById('selected-pt-label');
        if (lbl) lbl.textContent = r ? `${r.customerCode} (${r.type}: ${r.points} pt)` : 'Belum ada yang dipilih';
        renderPointPenjualanTable();
    }

    // -------------------------------------------------------------------------
    // 5. DAFTAR PEMBAYARAN KOMISI SALES (`spane-bayar_komisi`) & BG/CEK SALES (`spane-bg_cek_sales`)
    // -------------------------------------------------------------------------
    function renderKomisiSalesTable() {
        const tbody = document.getElementById('bk-list-tbody');
        if (!tbody) return;
        const st = ensureCollections();
        if (typeof global.ensureHistoryFilterDefaults === 'function') global.ensureHistoryFilterDefaults('bk');
        const q = (document.getElementById('bk-search-input')?.value || '').trim().toLowerCase();
        const dateFrom = document.getElementById('bk-date-from')?.value || '';
        const dateTo = document.getElementById('bk-date-to')?.value || '';

        const list = st.salesCommissionPayments.map((r, idx) => ({ r, idx })).filter(({ r }) => {
            if (!r || !inDateRange(r.date, dateFrom, dateTo)) return false;
            if (!q) return true;
            return `${r.id || ''} ${r.salesCode || ''} ${r.salesName || ''} ${r.refNo || ''} ${r.note || ''}`.toLowerCase().includes(q);
        });
        list.sort((a, b) => new Date(b.r.date || 0).getTime() - new Date(a.r.date || 0).getTime());

        const cntEl = document.getElementById('bk-total-count');
        if (cntEl) cntEl.textContent = String(list.length);

        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center py-6 text-slate-400">Belum ada pembayaran komisi sales pada periode/filter ini.</td></tr>';
            selectedKomisiIdx = -1;
            const lbl = document.getElementById('selected-bk-label');
            if (lbl) lbl.textContent = 'Belum ada yang dipilih';
            return;
        }

        tbody.innerHTML = list.map(({ r, idx }, i) => {
            const sel = idx === selectedKomisiIdx;
            const stBadge = r.method === 'BG'
                ? (r.bgStatus === 'CAIR' ? '<span class="bp-bg-badge cair">BG Cair</span>' : (r.bgStatus === 'TOLAK' ? '<span class="bp-bg-badge tolak">BG Tolak</span>' : '<span class="bp-bg-badge pending">BG Proses</span>'))
                : '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Lunas</span>';
            return `
                <tr onclick="PenjualanModule.selectKomisiRow(${idx})" ondblclick="PenjualanModule.openKomisiModal(${idx})" class="cursor-pointer ${sel ? 'ipos-row-selected !bg-emerald-100/90 font-semibold' : ''}">
                    <td class="text-center whitespace-nowrap">
                        <label class="inline-flex items-center justify-center gap-1 cursor-pointer">
                            <input type="radio" name="bk-row-radio" ${sel ? 'checked' : ''} onchange="PenjualanModule.selectKomisiRow(${idx})">
                            <span>${i + 1}</span>
                        </label>
                    </td>
                    <td class="font-mono font-bold text-[#18492b] whitespace-nowrap">${escFn(r.id)}</td>
                    <td class="font-mono whitespace-nowrap">${escFn(toLocalDateStr(r.date))}</td>
                    <td class="text-center whitespace-nowrap">${escFn(r.method || 'TUNAI')}</td>
                    <td class="font-mono whitespace-nowrap">${escFn(r.salesCode || '-')}</td>
                    <td class="truncate">${escFn(r.salesName || '-')}</td>
                    <td class="truncate">${escFn(r.note || r.refNo || '-')}</td>
                    <td class="text-right font-mono font-bold text-slate-900 whitespace-nowrap">${rpFn(r.amount || 0)}</td>
                    <td class="text-center whitespace-nowrap">${stBadge}</td>
                </tr>
            `;
        }).join('');
    }

    function selectKomisiRow(idx) {
        selectedKomisiIdx = idx;
        const r = ensureCollections().salesCommissionPayments[idx];
        const lbl = document.getElementById('selected-bk-label');
        if (lbl) lbl.textContent = r ? `${r.id} (${r.salesName})` : 'Belum ada yang dipilih';
        renderKomisiSalesTable();
    }

    function openKomisiModal(idx = -1) {
        const st = ensureCollections();
        const rec = idx >= 0 ? st.salesCommissionPayments[idx] : null;
        const salesOpts = (st.salesmen || []).map(s => `<option value="${escFn(s.code)}" data-name="${escFn(s.name)}" ${rec?.salesCode === s.code ? 'selected' : ''}>${escFn(s.code)} - ${escFn(s.name)}</option>`).join('');
        showModal(`
            <div class="bg-[#144718] text-white px-4 py-2.5 flex items-center justify-between">
                <span class="font-bold text-sm">${rec ? 'Edit Pembayaran Komisi: ' + escFn(rec.id) : 'Tambah Pembayaran Komisi Sales'}</span>
                <button type="button" onclick="PenjualanModule.closeModal()" class="text-white/80 hover:text-amber-300 font-bold text-base leading-none">&times;</button>
            </div>
            <form onsubmit="PenjualanModule.saveKomisi(event, ${idx})" class="p-4 space-y-3 text-xs bg-[#f0f4f9]">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Tanggal</label>
                        <input type="date" id="pm-bk-date" required value="${escFn(rec ? toLocalDateStr(rec.date) : todayIso())}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Salesman</label>
                        <select id="pm-bk-sales" required class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">${salesOpts || '<option value="SLS-01">SLS-01 - Sales Counter</option>'}</select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Cara Bayar</label>
                        <select id="pm-bk-method" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            <option value="TUNAI" ${rec?.method === 'TUNAI' ? 'selected' : ''}>Tunai</option>
                            <option value="TRANSFER" ${rec?.method === 'TRANSFER' ? 'selected' : ''}>Transfer</option>
                            <option value="BG" ${rec?.method === 'BG' ? 'selected' : ''}>BG / Cek</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">No. BG / Cek / Referensi</label>
                        <input type="text" id="pm-bk-ref" value="${escFn(rec?.refNo || '')}" placeholder="Opsional (wajib jika BG/Cek)" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Nominal Komisi (Rp)</label>
                        <input type="number" id="pm-bk-amount" min="1" required value="${Number(rec?.amount || 0)}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-right">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Keterangan</label>
                        <input type="text" id="pm-bk-note" value="${escFn(rec?.note || '')}" placeholder="Komisi penjualan periode..." class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                    </div>
                </div>
                <div class="flex justify-end gap-2 pt-2 border-t border-slate-300">
                    <button type="button" onclick="PenjualanModule.closeModal()" class="ipos-btn px-3.5 py-1.5 rounded font-semibold">Batal</button>
                    <button type="submit" class="ipos-btn-primary px-4 py-1.5 rounded font-bold">Simpan</button>
                </div>
            </form>
        `);
    }

    async function saveKomisi(ev, idx) {
        if (ev) ev.preventDefault();
        const st = ensureCollections();
        const selEl = document.getElementById('pm-bk-sales');
        const salesCode = selEl?.value || 'SLS-01';
        const salesName = selEl?.selectedOptions?.[0]?.dataset?.name || selEl?.selectedOptions?.[0]?.textContent || salesCode;
        const method = document.getElementById('pm-bk-method')?.value || 'TUNAI';
        const refNo = (document.getElementById('pm-bk-ref')?.value || '').trim();
        const amount = Math.max(0, Number(document.getElementById('pm-bk-amount')?.value || 0));
        if (!(amount > 0)) {
            toastFn('Nominal komisi harus lebih dari 0.', 'warning');
            return;
        }
        const prev = idx >= 0 ? st.salesCommissionPayments[idx] : null;
        const payload = {
            id: prev ? prev.id : nextDocNo('KMS', st.salesCommissionPayments),
            date: document.getElementById('pm-bk-date')?.value || todayIso(),
            salesCode,
            salesName,
            method,
            refNo: refNo || (method === 'BG' ? `BG-${Date.now().toString().slice(-6)}` : ''),
            amount,
            note: (document.getElementById('pm-bk-note')?.value || '').trim(),
            bgStatus: method === 'BG' ? (prev?.bgStatus || 'BELUM_CAIR') : 'CAIR',
            bgClearDate: prev?.bgClearDate || '',
            bgClearUser: prev?.bgClearUser || '',
            createdBy: prev?.createdBy || activeUser()
        };
        if (prev) st.salesCommissionPayments[idx] = payload;
        else st.salesCommissionPayments.unshift(payload);
        closeModal();
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        renderKomisiSalesTable();
        renderBgCekSalesTable();
        toastFn(`Pembayaran komisi ${payload.id} disimpan.`, 'success');
    }

    async function deleteSelectedKomisi() {
        const st = ensureCollections();
        if (selectedKomisiIdx < 0 || !st.salesCommissionPayments[selectedKomisiIdx]) {
            toastFn('Pilih baris pembayaran komisi terlebih dahulu.', 'warning');
            return;
        }
        const cur = st.salesCommissionPayments[selectedKomisiIdx];
        const msgKm = `Hapus pembayaran komisi ${cur.id}?`;
        if (typeof global.showIposConfirmDialog !== 'function') {
            toastFn('Dialog konfirmasi tidak tersedia.', 'warning');
            return;
        }
        const okKm = (await global.showIposConfirmDialog({ type: 'confirm', buttons: 'yesno', message: msgKm })) === 'yes';
        if (!okKm) return;
        st.salesCommissionPayments.splice(selectedKomisiIdx, 1);
        selectedKomisiIdx = -1;
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        renderKomisiSalesTable();
        renderBgCekSalesTable();
        toastFn(`Pembayaran komisi ${cur.id} dihapus.`, 'info');
    }

    function renderBgCekSalesTable() {
        const tbody = document.getElementById('bgs-list-tbody');
        if (!tbody) return;
        const st = ensureCollections();
        if (typeof global.ensureHistoryFilterDefaults === 'function') global.ensureHistoryFilterDefaults('bgs');
        const q = (document.getElementById('bgs-search-input')?.value || '').trim().toLowerCase();
        const statusFilter = document.getElementById('bgs-status-filter')?.value || 'ALL';
        const dateFrom = document.getElementById('bgs-date-from')?.value || '';
        const dateTo = document.getElementById('bgs-date-to')?.value || '';

        const list = st.salesCommissionPayments.map((r, idx) => ({ r, idx })).filter(({ r }) => {
            if (!r || String(r.method || '').toUpperCase() !== 'BG') return false;
            const bgSt = String(r.bgStatus || 'BELUM_CAIR').toUpperCase();
            if (statusFilter !== 'ALL' && bgSt !== statusFilter) return false;
            if (!inDateRange(r.date, dateFrom, dateTo)) return false;
            if (!q) return true;
            return `${r.id || ''} ${r.refNo || ''} ${r.salesCode || ''} ${r.salesName || ''}`.toLowerCase().includes(q);
        });
        list.sort((a, b) => new Date(b.r.date || 0).getTime() - new Date(a.r.date || 0).getTime());

        const cntEl = document.getElementById('bgs-total-count');
        if (cntEl) cntEl.textContent = String(list.length);

        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center py-6 text-slate-400">Tidak ada transaksi BG/Cek Pembayaran Sales pada filter ini.</td></tr>';
            selectedBgSalesIdx = -1;
            const lbl = document.getElementById('selected-bgs-label');
            if (lbl) lbl.textContent = 'Belum ada yang dipilih';
            return;
        }

        tbody.innerHTML = list.map(({ r, idx }, i) => {
            const sel = idx === selectedBgSalesIdx;
            const bgSt = String(r.bgStatus || 'BELUM_CAIR').toUpperCase();
            const badge = bgSt === 'CAIR'
                ? '<span class="bp-bg-badge cair">Cair / Lunas</span>'
                : (bgSt === 'TOLAK' ? '<span class="bp-bg-badge tolak">Ditolak</span>' : '<span class="bp-bg-badge pending">Belum Cair</span>');
            return `
                <tr onclick="PenjualanModule.selectBgSalesRow(${idx})" class="cursor-pointer ${sel ? 'ipos-row-selected !bg-indigo-100/80 font-semibold' : ''}">
                    <td class="text-center whitespace-nowrap">
                        <label class="inline-flex items-center justify-center gap-1 cursor-pointer">
                            <input type="radio" name="bgs-row-radio" ${sel ? 'checked' : ''} onchange="PenjualanModule.selectBgSalesRow(${idx})">
                            <span>${i + 1}</span>
                        </label>
                    </td>
                    <td class="font-mono font-bold text-indigo-900 whitespace-nowrap">${escFn(r.id)}</td>
                    <td class="font-mono whitespace-nowrap">${escFn(toLocalDateStr(r.date))}</td>
                    <td class="font-mono font-semibold whitespace-nowrap">${escFn(r.refNo || '-')}</td>
                    <td class="font-mono whitespace-nowrap">${escFn(r.salesCode || '-')}</td>
                    <td class="truncate">${escFn(r.salesName || '-')}</td>
                    <td class="text-right font-mono font-bold whitespace-nowrap">${rpFn(r.amount || 0)}</td>
                    <td class="text-center whitespace-nowrap">${badge}</td>
                    <td class="font-mono whitespace-nowrap">${escFn(r.bgClearDate || '-')} ${escFn(r.bgClearUser || '')}</td>
                </tr>
            `;
        }).join('');
    }

    function selectBgSalesRow(idx) {
        selectedBgSalesIdx = idx;
        const r = ensureCollections().salesCommissionPayments[idx];
        const lbl = document.getElementById('selected-bgs-label');
        if (lbl) lbl.textContent = r ? `${r.id} / ${r.refNo || '-'} (${r.salesName})` : 'Belum ada yang dipilih';
        renderBgCekSalesTable();
    }

    async function setBgSalesStatus(status) {
        const st = ensureCollections();
        const rec = selectedBgSalesIdx >= 0 ? st.salesCommissionPayments[selectedBgSalesIdx] : null;
        if (!rec || rec.method !== 'BG') {
            toastFn('Pilih baris BG/Cek Sales terlebih dahulu.', 'warning');
            return;
        }
        rec.bgStatus = status;
        rec.bgClearDate = todayIso();
        rec.bgClearUser = activeUser();
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        renderBgCekSalesTable();
        renderKomisiSalesTable();
        toastFn(`BG/Cek ${rec.refNo || rec.id} ditandai ${status === 'CAIR' ? 'Cair / Lunas' : 'Ditolak'}.`, status === 'CAIR' ? 'success' : 'info');
    }

    // -------------------------------------------------------------------------
    // 6. DATA PENGIRIMAN (`spane-pengiriman`)
    // -------------------------------------------------------------------------
    function renderPengirimanTable() {
        const tbody = document.getElementById('krm-list-tbody');
        if (!tbody) return;
        const st = ensureCollections();
        if (typeof global.ensureHistoryFilterDefaults === 'function') global.ensureHistoryFilterDefaults('krm');
        const q = (document.getElementById('krm-search-input')?.value || '').trim().toLowerCase();
        const statusFilter = document.getElementById('krm-status-filter')?.value || 'ALL';
        const dateFrom = document.getElementById('krm-date-from')?.value || '';
        const dateTo = document.getElementById('krm-date-to')?.value || '';

        const list = st.salesDeliveries.map((r, idx) => ({ r, idx })).filter(({ r }) => {
            if (!r) return false;
            if (statusFilter !== 'ALL' && String(r.status || 'PROSES').toUpperCase() !== statusFilter) return false;
            if (!inDateRange(r.date, dateFrom, dateTo)) return false;
            if (!q) return true;
            return `${r.id || ''} ${r.invoiceRef || ''} ${r.customer || ''} ${r.courier || ''} ${r.trackingNo || ''}`.toLowerCase().includes(q);
        });
        list.sort((a, b) => new Date(b.r.date || 0).getTime() - new Date(a.r.date || 0).getTime());

        const cntEl = document.getElementById('krm-total-count');
        if (cntEl) cntEl.textContent = String(list.length);

        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center py-6 text-slate-400">Belum ada data pengiriman pada periode/filter ini.</td></tr>';
            selectedDeliveryIdx = -1;
            const lbl = document.getElementById('selected-krm-label');
            if (lbl) lbl.textContent = 'Belum ada yang dipilih';
            return;
        }

        tbody.innerHTML = list.map(({ r, idx }, i) => {
            const sel = idx === selectedDeliveryIdx;
            const dSt = String(r.status || 'PROSES').toUpperCase();
            const badgeCls = dSt === 'TERKIRIM'
                ? 'bg-emerald-100 text-emerald-800'
                : (dSt === 'DIKIRIM' ? 'bg-sky-100 text-sky-800' : (dSt === 'BATAL' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'));
            return `
                <tr onclick="PenjualanModule.selectDeliveryRow(${idx})" ondblclick="PenjualanModule.openDeliveryModal(${idx})" class="cursor-pointer ${sel ? 'ipos-row-selected !bg-sky-100/80 font-semibold' : ''}">
                    <td class="text-center whitespace-nowrap">
                        <label class="inline-flex items-center justify-center gap-1 cursor-pointer">
                            <input type="radio" name="krm-row-radio" ${sel ? 'checked' : ''} onchange="PenjualanModule.selectDeliveryRow(${idx})">
                            <span>${i + 1}</span>
                        </label>
                    </td>
                    <td class="font-mono font-bold text-sky-900 whitespace-nowrap">${escFn(r.id)}</td>
                    <td class="font-mono whitespace-nowrap">${escFn(toLocalDateStr(r.date))}</td>
                    <td class="font-mono whitespace-nowrap">${escFn(r.invoiceRef || '-')}</td>
                    <td class="truncate">${escFn(r.customer || '-')}</td>
                    <td class="truncate">${escFn(r.courier || '-')}</td>
                    <td class="font-mono whitespace-nowrap">${escFn(r.trackingNo || '-')}</td>
                    <td class="text-right font-mono whitespace-nowrap">${rpFn(r.cost || 0)}</td>
                    <td class="text-center whitespace-nowrap"><span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${badgeCls}">${escFn(dSt)}</span></td>
                </tr>
            `;
        }).join('');
    }

    function selectDeliveryRow(idx) {
        selectedDeliveryIdx = idx;
        const r = ensureCollections().salesDeliveries[idx];
        const lbl = document.getElementById('selected-krm-label');
        if (lbl) lbl.textContent = r ? `${r.id} (${r.customer})` : 'Belum ada yang dipilih';
        renderPengirimanTable();
    }

    function openDeliveryModal(idx = -1) {
        const st = ensureCollections();
        const rec = idx >= 0 ? st.salesDeliveries[idx] : null;
        const invOpts = (st.transactions || []).filter(t => t && t.module === 'POS').slice(0, 60)
            .map(t => `<option value="${escFn(t.id)}">${escFn(t.id)} - ${escFn(t.customer || 'UMUM')}</option>`).join('');
        const rateOpts = (st.shippingRates || [])
            .map(r => `<option value="${escFn(r.courier)}">${escFn(r.courier)} (${escFn(r.destination)} - Rp ${rpFn(r.rate)})</option>`).join('');
        showModal(`
            <div class="bg-[#144718] text-white px-4 py-2.5 flex items-center justify-between">
                <span class="font-bold text-sm">${rec ? 'Edit Data Pengiriman: ' + escFn(rec.id) : 'Tambah Data Pengiriman'}</span>
                <button type="button" onclick="PenjualanModule.closeModal()" class="text-white/80 hover:text-amber-300 font-bold text-base leading-none">&times;</button>
            </div>
            <form onsubmit="PenjualanModule.saveDelivery(event, ${idx})" class="p-4 space-y-3 text-xs bg-[#f0f4f9]">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Tanggal</label>
                        <input type="date" id="pm-krm-date" required value="${escFn(rec ? toLocalDateStr(rec.date) : todayIso())}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">No. Faktur / Referensi</label>
                        <input type="text" list="pm-krm-inv-dl" id="pm-krm-inv" value="${escFn(rec?.invoiceRef || '')}" placeholder="JUA-..." class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                        <datalist id="pm-krm-inv-dl">${invOpts}</datalist>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Pelanggan / Penerima</label>
                        <input type="text" id="pm-krm-cust" required value="${escFn(rec?.customer || '')}" placeholder="Nama penerima" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Kurir / Ekspedisi</label>
                        <input type="text" list="pm-krm-rate-dl" id="pm-krm-courier" required value="${escFn(rec?.courier || 'Kurir Toko')}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                        <datalist id="pm-krm-rate-dl">${rateOpts}</datalist>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">No. Resi</label>
                        <input type="text" id="pm-krm-resi" value="${escFn(rec?.trackingNo || '')}" placeholder="Nomor resi pengiriman" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Biaya Ongkir (Rp)</label>
                        <input type="number" id="pm-krm-cost" min="0" value="${Number(rec?.cost || 0)}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-right">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Status Pengiriman</label>
                        <select id="pm-krm-status" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            <option value="PROSES" ${rec?.status === 'PROSES' ? 'selected' : ''}>PROSES</option>
                            <option value="DIKIRIM" ${rec?.status === 'DIKIRIM' ? 'selected' : ''}>DIKIRIM</option>
                            <option value="TERKIRIM" ${rec?.status === 'TERKIRIM' ? 'selected' : ''}>TERKIRIM</option>
                            <option value="BATAL" ${rec?.status === 'BATAL' ? 'selected' : ''}>BATAL</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Catatan</label>
                        <input type="text" id="pm-krm-note" value="${escFn(rec?.note || '')}" placeholder="Alamat / catatan kurir" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                    </div>
                </div>
                <div class="flex justify-end gap-2 pt-2 border-t border-slate-300">
                    <button type="button" onclick="PenjualanModule.closeModal()" class="ipos-btn px-3.5 py-1.5 rounded font-semibold">Batal</button>
                    <button type="submit" class="ipos-btn-primary px-4 py-1.5 rounded font-bold">Simpan</button>
                </div>
            </form>
        `);
    }

    async function saveDelivery(ev, idx) {
        if (ev) ev.preventDefault();
        const st = ensureCollections();
        const prev = idx >= 0 ? st.salesDeliveries[idx] : null;
        const payload = {
            id: prev ? prev.id : nextDocNo('KRM', st.salesDeliveries),
            date: document.getElementById('pm-krm-date')?.value || todayIso(),
            invoiceRef: (document.getElementById('pm-krm-inv')?.value || '').trim(),
            customer: (document.getElementById('pm-krm-cust')?.value || '').trim(),
            courier: (document.getElementById('pm-krm-courier')?.value || '').trim(),
            trackingNo: (document.getElementById('pm-krm-resi')?.value || '').trim(),
            cost: Math.max(0, Number(document.getElementById('pm-krm-cost')?.value || 0)),
            status: document.getElementById('pm-krm-status')?.value || 'PROSES',
            note: (document.getElementById('pm-krm-note')?.value || '').trim(),
            createdBy: prev?.createdBy || activeUser()
        };
        if (prev) st.salesDeliveries[idx] = payload;
        else st.salesDeliveries.unshift(payload);
        closeModal();
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        renderPengirimanTable();
        toastFn(`Data pengiriman ${payload.id} disimpan.`, 'success');
    }

    async function deleteSelectedDelivery() {
        const st = ensureCollections();
        if (selectedDeliveryIdx < 0 || !st.salesDeliveries[selectedDeliveryIdx]) {
            toastFn('Pilih baris Data Pengiriman terlebih dahulu.', 'warning');
            return;
        }
        const cur = st.salesDeliveries[selectedDeliveryIdx];
        const msgDl = `Hapus data pengiriman ${cur.id}?`;
        if (typeof global.showIposConfirmDialog !== 'function') {
            toastFn('Dialog konfirmasi tidak tersedia.', 'warning');
            return;
        }
        const okDl = (await global.showIposConfirmDialog({ type: 'confirm', buttons: 'yesno', message: msgDl })) === 'yes';
        if (!okDl) return;
        st.salesDeliveries.splice(selectedDeliveryIdx, 1);
        selectedDeliveryIdx = -1;
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        renderPengirimanTable();
        toastFn(`Data pengiriman ${cur.id} dihapus.`, 'info');
    }

    // -------------------------------------------------------------------------
    // 7. EKSPOR CSV FAKTUR PAJAK KELUARAN
    // -------------------------------------------------------------------------
    function getTaxInvoices(from, to) {
        return (getState().transactions || []).filter(t => t && t.module === 'POS' && inDateRange(t.date, from, to));
    }

    function findTaxCustomer(custList, t) {
        const cid = String(t?.customerId ?? t?.custId ?? t?.customerCode ?? '').trim();
        if (cid) {
            const byId = custList.find(c => c && (String(c.id ?? '').trim() === cid || String(c.code ?? '').trim() === cid));
            if (byId) return byId;
        }
        const cname = String(t?.customer || '').trim();
        if (cname) {
            return custList.find(c => c && String(c.name || '').trim() === cname) || null;
        }
        return null;
    }

    function calcTaxBreakdown(t, fallbackPpnPct) {
        const total = Number(t?.total) || 0;
        const rawTax = t?.taxAmount;
        if (rawTax !== undefined && rawTax !== null && rawTax !== '' && Number.isFinite(Number(rawTax))) {
            const ppn = Math.max(0, Math.round(Number(rawTax)));
            const dpp = Math.max(0, Math.round(Number(t?.dppAmount ?? (total - ppn)) || 0));
            return { total, dpp, ppn };
        }
        const pct = Number.isFinite(Number(t?.ppnPct)) && Number(t?.ppnPct) >= 0 ? Number(t.ppnPct) : fallbackPpnPct;
        const ppnMode = String(t?.ppnMode || 'Include').toLowerCase();
        if (ppnMode.startsWith('non') || pct <= 0) {
            return { total, dpp: Math.round(total), ppn: 0 };
        }
        const dpp = Math.round(total / (1 + pct / 100));
        return { total, dpp, ppn: Math.round(total - dpp) };
    }

    function updateTaxPreview() {
        const from = document.getElementById('pm-tax-from')?.value || '';
        const to = document.getElementById('pm-tax-to')?.value || '';
        const ppnPct = Math.max(0, Number(document.getElementById('pm-tax-rate')?.value ?? 11));
        const rows = getTaxInvoices(from, to);
        let totalBruto = 0;
        let dpp = 0;
        let ppn = 0;
        rows.forEach(t => {
            const bd = calcTaxBreakdown(t, ppnPct);
            totalBruto += bd.total;
            dpp += bd.dpp;
            ppn += bd.ppn;
        });
        const box = document.getElementById('pm-tax-preview');
        if (box) {
            box.innerHTML = `Faktur ditemukan: <b>${rows.length}</b> · Total Bruto: <b>Rp ${rpFn(totalBruto)}</b> · DPP: <b>Rp ${rpFn(dpp)}</b> · PPN (${ppnPct}%): <b>Rp ${rpFn(ppn)}</b>`;
        }
    }

    function openFakturPajakModal() {
        const now = todayIso();
        const firstDay = `${now.slice(0, 8)}01`;
        showModal(`
            <div class="bg-[#144718] text-white px-4 py-2.5 flex items-center justify-between">
                <span class="font-bold text-sm">Ekspor CSV Faktur Pajak Keluaran</span>
                <button type="button" onclick="PenjualanModule.closeModal()" class="text-white/80 hover:text-amber-300 font-bold text-base leading-none">&times;</button>
            </div>
            <div class="p-4 space-y-3 text-xs bg-[#f0f4f9]">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Dari Tanggal</label>
                        <input type="date" id="pm-tax-from" value="${firstDay}" onchange="PenjualanModule.updateTaxPreview()" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Sampai Tanggal</label>
                        <input type="date" id="pm-tax-to" value="${now}" onchange="PenjualanModule.updateTaxPreview()" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Tarif PPN (%)</label>
                        <input type="number" id="pm-tax-rate" value="11" min="0" max="100" step="0.5" oninput="PenjualanModule.updateTaxPreview()" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-right">
                    </div>
                </div>
                <div id="pm-tax-preview" class="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-950 font-medium"></div>
                <div class="flex justify-end gap-2 pt-2 border-t border-slate-300">
                    <button type="button" onclick="PenjualanModule.closeModal()" class="ipos-btn px-3.5 py-1.5 rounded font-semibold">Tutup</button>
                    <button type="button" onclick="PenjualanModule.downloadFakturPajakCsv()" class="ipos-btn-success px-4 py-1.5 rounded font-bold flex items-center gap-1.5">
                        <i class="fas fa-file-csv"></i> Download CSV Faktur Pajak
                    </button>
                </div>
            </div>
        `);
        updateTaxPreview();
    }

    function downloadFakturPajakCsv() {
        const from = document.getElementById('pm-tax-from')?.value || '';
        const to = document.getElementById('pm-tax-to')?.value || '';
        const ppnPct = Math.max(0, Number(document.getElementById('pm-tax-rate')?.value ?? 11));
        const rows = getTaxInvoices(from, to);
        if (!rows.length) {
            toastFn('Tidak ada faktur penjualan pada periode yang dipilih.', 'warning');
            return;
        }
        const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const headers = ['FK', 'KD_JENIS_TRANSAKSI', 'FG_PENGGANTI', 'NOMOR_FAKTUR', 'TANGGAL_FAKTUR', 'NPWP', 'NAMA_PELANGGAN', 'JUMLAH_DPP', 'JUMLAH_PPN', 'JUMLAH_PPNBM', 'REFERENSI'];
        const custList = getState().customers || [];
        const lines = rows.map(t => {
            const { dpp, ppn } = calcTaxBreakdown(t, ppnPct);
            const cust = findTaxCustomer(custList, t);
            return [
                'FK',
                '01',
                '0',
                t.id || '',
                toLocalDateStr(t.date),
                cust?.npwp || '000000000000000',
                cust?.name || t.customer || 'UMUM',
                dpp,
                ppn,
                0,
                t.soRef || t.id || ''
            ].map(csvCell).join(',');
        });
        const csv = [headers.map(csvCell).join(','), ...lines].join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `faktur-pajak-keluaran-${from || 'all'}_${to || 'all'}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        closeModal();
        toastFn(`Ekspor ${rows.length} Faktur Pajak Keluaran CSV berhasil.`, 'success');
    }

    // -------------------------------------------------------------------------
    // SHARED MODAL SHELL
    // -------------------------------------------------------------------------
    function showModal(innerHtml) {
        let modal = document.getElementById(MODAL_ID);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = MODAL_ID;
            modal.className = 'fixed inset-0 bg-slate-900/45 backdrop-blur-[1px] z-[88] flex items-center justify-center p-3';
            modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
            document.body.appendChild(modal);
        }
        modal.innerHTML = `<div class="bg-[#f0f4f9] rounded-md w-full max-w-2xl ipos-win-modal overflow-hidden flex flex-col max-h-[90vh] shadow-xl">${innerHtml}</div>`;
        modal.classList.remove('hidden');
    }

    function closeModal() {
        document.getElementById(MODAL_ID)?.classList.add('hidden');
    }

    function renderAllSubTables() {
        renderKasirSalesTable();
        renderHistoryHargaJualTable();
        renderTradeInTable();
        renderPointPenjualanTable();
        renderKomisiSalesTable();
        renderBgCekSalesTable();
        renderPengirimanTable();
    }

    global.PenjualanModule = {
        ensureCollections,
        renderAllSubTables,
        renderKasirSalesTable,
        selectKasirSale,
        printSelectedKasirSale,
        renderHistoryHargaJualTable,
        renderTradeInTable,
        selectTradeIn,
        openTradeInModal,
        saveTradeIn,
        deleteSelectedTradeIn,
        renderPointPenjualanTable,
        selectPointRow,
        renderKomisiSalesTable,
        selectKomisiRow,
        openKomisiModal,
        saveKomisi,
        deleteSelectedKomisi,
        renderBgCekSalesTable,
        selectBgSalesRow,
        setBgSalesStatus,
        renderPengirimanTable,
        selectDeliveryRow,
        openDeliveryModal,
        saveDelivery,
        deleteSelectedDelivery,
        openFakturPajakModal,
        updateTaxPreview,
        downloadFakturPajakCsv,
        closeModal
    };
})(window);
