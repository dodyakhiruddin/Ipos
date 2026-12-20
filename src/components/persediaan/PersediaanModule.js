/**
 * PersediaanModule - Pengendali Utama Menu Persediaan Standar Toko iPos 5.0
 * Gaya Klasik iPos 5 dengan Tema Hijau Tua (#18492b / #133b22) & Soft Sage (#F4F9F6).
 * Modul: Item Masuk, Item Keluar, Item Transfer, Stok Minimum, Daftar Gudang,
 * serta jembatan mulus ke Daftar Item, Saldo Awal Item, Kartu Stok, Stok Opname & Cetak Opname.
 */
(function (global) {
    'use strict';

    const SUB_META = {
        item_masuk: { id: 'persediaan-item-masuk', title: 'Daftar Item Masuk' },
        item_keluar: { id: 'persediaan-item-keluar', title: 'Daftar Item Keluar' },
        item_transfer: { id: 'persediaan-item-transfer', title: 'Transfer Gudang' },
        perbaikan_saldo: { id: 'persediaan-perbaikan-saldo', title: 'Perbaikan Saldo & Hitung Ulang HPP' }
    };

    const LEGACY_MAP = {
        masuk: 'item_masuk',
        keluar: 'item_keluar',
        transfer: 'item_transfer'
    };

    let activeTab = 'item_masuk';
    let styleInjected = false;

    const uiState = {
        mode: 'list', // 'list' | 'form'
        editIdx: -1,
        selectedRowIdx: -1,
        selectedLineIdx: 0,
        searchQuery: '',
        dateFrom: '',
        dateTo: '',
        warehouseFilter: 'ALL',
        minThreshold: 5,
        minOnlyAlert: false,
        minCategory: 'ALL',
        formDoc: {
            id: '',
            date: '',
            warehouse: 'UTM',
            fromWarehouse: 'UTM',
            toWarehouse: '',
            accountCode: '',
            reason: '',
            lines: []
        },
        whEditCode: '',
        whForm: { code: '', name: '', address: '', note: '' },
        pickerRowIdx: -1
    };

    function normalizeSub(sub) {
        const s = String(sub || '').trim();
        if (LEGACY_MAP[s]) return LEGACY_MAP[s];
        return SUB_META[s] ? s : 'item_masuk';
    }

    function getSubMeta(sub) {
        const norm = normalizeSub(sub);
        const m = SUB_META[norm] || SUB_META.item_masuk;
        return { ...m, norm };
    }

    function esc(v) {
        if (typeof global.esc === 'function') return global.esc(v);
        return String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function fmtRp(n) {
        return Math.round(Number(n) || 0).toLocaleString('id-ID');
    }

    function fmtNum(n) {
        if (typeof global.formatNum === 'function') return global.formatNum(n);
        return (Number(n) || 0).toLocaleString('id-ID');
    }

    function todayIso() {
        if (typeof global.getTodayIsoDate === 'function') return global.getTodayIsoDate();
        return new Date().toISOString().slice(0, 10);
    }

    function fmtDay(d) {
        if (typeof global.rptFmtDay === 'function') return global.rptFmtDay(d);
        if (!d) return '-';
        const s = String(d).slice(0, 10);
        const p = s.split('-');
        return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : s;
    }

    function canManage() {
        if (typeof global.hasAnyPermission !== 'function') return true;
        return global.hasAnyPermission(['persediaan.manage', 'master.opname', 'master.create_edit']);
    }

    function toast(msg, type = 'info') {
        if (typeof global.showToast === 'function') global.showToast(msg, type);
    }

    function injectStyles() {
        if (styleInjected || document.getElementById('ipos5-persediaan-styles')) {
            styleInjected = true;
            return;
        }
        const css = `
            .ipos5-prs-root {
                font-family: Tahoma, 'Segoe UI', Arial, sans-serif;
                font-size: 11.5px;
                line-height: 1.35;
                background-color: #F4F9F6;
                color: #1E2923;
            }
            .ipos5-prs-root .font-mono {
                font-family: 'JetBrains Mono', Consolas, monospace;
            }
            .ipos5-prs-toolbar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                background: #FAFCFB;
                border: 1px solid #C2D9CC;
                border-radius: 2px;
                padding: 6px 10px;
            }
            .ipos5-prs-title {
                font-size: 12px;
                font-weight: 700;
                color: #133b22;
                white-space: nowrap;
            }
            .ipos5-prs-ctrl {
                height: 24px !important;
                min-height: 24px !important;
                line-height: 22px !important;
                padding: 0 7px !important;
                font-size: 11.5px !important;
                border: 1px solid #C2D9CC !important;
                border-radius: 2px !important;
                background: #FAFCFB !important;
                color: #1E2923 !important;
                box-sizing: border-box;
            }
            .ipos5-prs-ctrl:focus {
                border-color: #1B4332 !important;
                outline: none !important;
                box-shadow: 0 0 0 1px rgba(27, 67, 50, 0.25) !important;
            }
            .ipos5-prs-btn {
                height: 25px;
                min-height: 25px;
                padding: 0 10px;
                font-size: 11.5px;
                font-weight: 600;
                border: 1px solid #C2D9CC;
                border-radius: 2px;
                background: #FAFCFB;
                color: #1E2923;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                cursor: pointer;
                white-space: nowrap;
            }
            .ipos5-prs-btn:hover:not(:disabled) {
                background: #E8F2EC;
                border-color: #1B4332;
            }
            .ipos5-prs-btn:disabled {
                opacity: 0.45;
                cursor: not-allowed;
            }
            .ipos5-prs-btn-primary {
                background: #133b22 !important;
                border-color: #0f2e22 !important;
                color: #ffffff !important;
            }
            .ipos5-prs-btn-primary:hover:not(:disabled) {
                background: #18492b !important;
            }
            .ipos5-prs-btn-danger {
                background: #fff1f2 !important;
                border-color: #fecdd3 !important;
                color: #9f1239 !important;
            }
            .ipos5-prs-btn-danger:hover:not(:disabled) {
                background: #ffe4e6 !important;
                border-color: #fb7185 !important;
            }
            .ipos5-prs-grid-box {
                background: #FAFCFB;
                border: 1px solid #C2D9CC;
                border-radius: 2px;
                overflow: hidden;
            }
            .ipos5-prs-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 11.5px;
            }
            .ipos5-prs-table thead th {
                background: #DCECE3;
                color: #133b22;
                font-weight: 700;
                padding: 5px 7px;
                border: 1px solid #C2D9CC;
                white-space: nowrap;
                text-align: left;
            }
            .ipos5-prs-table tbody td {
                padding: 4px 7px;
                border: 1px solid #D1E2D8;
                vertical-align: middle;
            }
            .ipos5-prs-table tbody tr:nth-child(odd) {
                background: #FAFCFB;
            }
            .ipos5-prs-table tbody tr:nth-child(even) {
                background: #F4F9F6;
            }
            .ipos5-prs-table tbody tr:hover {
                background: #E3EFE8;
            }
            .ipos5-prs-table tbody tr.prs-row-selected {
                background: #CBE7D5 !important;
                font-weight: 600;
            }
            .ipos5-prs-footer {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                background: #FAFCFB;
                border: 1px solid #C2D9CC;
                border-radius: 2px;
                padding: 6px 10px;
                font-size: 11.5px;
            }
            .ipos5-prs-card {
                background: #FAFCFB;
                border: 1px solid #C2D9CC;
                border-radius: 2px;
                padding: 10px;
            }
            .ipos5-psaldo-backdrop {
                position: fixed;
                inset: 0;
                z-index: 70;
                background: rgba(15, 23, 42, 0.42);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 14px;
            }
            .ipos5-psaldo-win {
                width: 100%;
                max-width: 500px;
                background: #ffffff;
                border: 1px solid #9ca3af;
                border-radius: 3px;
                box-shadow: 0 14px 34px rgba(0, 0, 0, 0.28);
                font-family: Tahoma, 'Segoe UI', Arial, sans-serif;
                overflow: hidden;
            }
            .ipos5-psaldo-win-hdr {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 7px 12px;
                background: #f8fafc;
                border-bottom: 1px solid #e2e8f0;
            }
            .ipos5-psaldo-win-title {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                font-size: 13.5px;
                font-weight: 600;
                color: #1e73be;
            }
            .ipos5-psaldo-close-x {
                width: 24px;
                height: 24px;
                border: none;
                background: transparent;
                color: #64748b;
                font-size: 18px;
                line-height: 1;
                cursor: pointer;
                border-radius: 2px;
            }
            .ipos5-psaldo-close-x:hover {
                background: #e2e8f0;
                color: #0f172a;
            }
            .ipos5-psaldo-classic-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                height: 32px;
                padding: 0 18px;
                font-size: 12.5px;
                font-weight: 700;
                color: #1e293b;
                background: linear-gradient(180deg, #ffffff 0%, #e5e7eb 100%);
                border: 1px solid #b8bec7;
                border-radius: 3px;
                cursor: pointer;
                box-shadow: 0 1px 2px rgba(0,0,0,0.06);
            }
            .ipos5-psaldo-classic-btn:hover:not(:disabled) {
                background: linear-gradient(180deg, #f8fafc 0%, #dbe2ea 100%);
                border-color: #64748b;
            }
            .ipos5-psaldo-classic-btn:disabled {
                opacity: 0.6;
                cursor: wait;
            }
            .ipos5-psaldo-progress-track {
                width: 100%;
                height: 16px;
                background: #f8fafc;
                border: 1px solid #cbd5e1;
                border-radius: 1px;
                overflow: hidden;
            }
            .ipos5-psaldo-progress-fill {
                height: 100%;
                width: 0%;
                background: linear-gradient(180deg, #22c55e 0%, #16a34a 100%);
                transition: width 0.16s ease;
            }
        `;
        const el = document.createElement('style');
        el.id = 'ipos5-persediaan-styles';
        el.textContent = css;
        document.head.appendChild(el);
        styleInjected = true;
    }

    function openSubTab(subKey) {
        const s = String(subKey || '').trim();
        if (s === 'saldo_awal_item') {
            if (typeof global.openSaldoAwalFromPersediaan === 'function') {
                global.openSaldoAwalFromPersediaan();
                return;
            }
            if (typeof global.switchMasterSubTab === 'function') {
                global.switchMasterSubTab('saldoawalitem');
                return;
            }
        }
        if (s === 'stok_opname' && typeof global.switchMasterSubTab === 'function') {
            global.switchMasterSubTab('opname');
            return;
        }
        if (s === 'perbaikan_saldo') {
            openPerbaikanSaldoModal();
            return;
        }
        if (s === 'serial_manajemen') {
            openSerialManajemenModal();
            return;
        }
        if (s === 'transfer_beda_lokasi') {
            openTransferBedaLokasiModal();
            return;
        }
        if (typeof global.switchPersediaanSubTab === 'function') {
            global.switchPersediaanSubTab(normalizeSub(s));
        }
    }

    function initDefaultDatesIfEmpty() {
        if (!uiState.dateFrom && !uiState.dateTo) {
            const range = typeof global.getCurrentMonthDateRange === 'function' ? global.getCurrentMonthDateRange() : null;
            if (range) {
                uiState.dateFrom = range.from || '';
                uiState.dateTo = range.to || '';
            }
        }
    }

    function getCollectionKey(sub) {
        if (sub === 'item_masuk') return 'stockIns';
        if (sub === 'item_keluar') return 'stockOuts';
        return 'stockTransfers';
    }

    function getDocTitle(sub) {
        if (sub === 'item_masuk') return 'Daftar Item Masuk';
        if (sub === 'item_keluar') return 'Daftar Item Keluar';
        if (sub === 'item_transfer') return 'Transfer Gudang';
        if (sub === 'perbaikan_saldo') return 'Proses Perbaikan Saldo';
        return 'Daftar Item Masuk';
    }

    function getDocPrefix(sub) {
        if (sub === 'item_masuk') return 'IM';
        if (sub === 'item_keluar') return 'IK';
        return 'IT';
    }

    function buildWarehouseOptions(selectedVal, includeAll = false, excludeCode = '') {
        const list = global.PersediaanStore ? global.PersediaanStore.getWarehouses() : [{ code: 'UTM', name: 'Gudang Utama' }];
        let html = includeAll ? '<option value="ALL">Semua Gudang</option>' : '';
        list.forEach(w => {
            if (excludeCode && w.code === excludeCode) return;
            const sel = String(selectedVal || '') === w.code ? 'selected' : '';
            html += `<option value="${esc(w.code)}" ${sel}>${esc(w.code)} - ${esc(w.name)}</option>`;
        });
        return html;
    }

    function buildCoaOptions(sub, selectedCode) {
        const list = (global.appState?.accountingCoa || []).filter(a => a && !a.isHeader);
        const fallback = sub === 'item_masuk'
            ? [{ code: '4-9000', name: 'Pendapatan Lain-Lain / Penyesuaian' }, { code: '3-9000', name: 'Ekuitas Saldo Awal' }, { code: '1-1100', name: 'Kas Tunai Laci Toko' }]
            : [{ code: '6-9000', name: 'Biaya Operasional / Selisih Stok' }, { code: '5-1000', name: 'HPP Barang Dagang' }, { code: '6-4000', name: 'Biaya Perlengkapan / Internal' }];
        const src = list.length ? list : fallback;
        return src.map(a => `<option value="${esc(a.code)}" ${a.code === selectedCode ? 'selected' : ''}>${esc(a.code)} - ${esc(a.name)}</option>`).join('');
    }

    function getFilteredDocs(sub) {
        const app = global.PersediaanStore?.ensurePersediaanState();
        const col = getCollectionKey(sub);
        const all = Array.isArray(app?.[col]) ? app[col] : [];
        const q = String(uiState.searchQuery || '').trim().toLowerCase();
        const dFrom = uiState.dateFrom || '';
        const dTo = uiState.dateTo || '';
        const wh = String(uiState.warehouseFilter || 'ALL').toUpperCase();

        return all
            .map((doc, idx) => ({ doc, idx }))
            .filter(({ doc }) => {
                if (!doc) return false;
                const day = typeof global.rptLocalDay === 'function' ? global.rptLocalDay(doc.date) : String(doc.date || '').slice(0, 10);
                if (dFrom && (!day || day < dFrom)) return false;
                if (dTo && (!day || day > dTo)) return false;
                if (wh && wh !== 'ALL') {
                    if (sub === 'item_transfer') {
                        if (String(doc.fromWarehouse || '').toUpperCase() !== wh && String(doc.toWarehouse || '').toUpperCase() !== wh) return false;
                    } else {
                        if (String(doc.warehouse || 'UTM').toUpperCase() !== wh) return false;
                    }
                }
                if (q) {
                    const itemsStr = (doc.items || []).map(it => `${it.code} ${it.name}`).join(' ');
                    const hay = `${doc.id || ''} ${doc.reason || ''} ${doc.note || ''} ${doc.warehouse || ''} ${doc.fromWarehouse || ''} ${doc.toWarehouse || ''} ${doc.user || ''} ${itemsStr}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });
    }

    function createBlankLines(count = 1) {
        const arr = [];
        for (let i = 0; i < count; i++) {
            arr.push({ code: '', name: '', unit: 'PCS', qty: 1, cost: 0, note: '' });
        }
        return arr;
    }

    function startNewDoc(sub) {
        if (!canManage()) {
            toast('Akses ditolak: Anda tidak memiliki izin menambah transaksi Persediaan.', 'error');
            return;
        }
        const app = global.PersediaanStore?.ensurePersediaanState();
        const col = getCollectionKey(sub);
        const list = app?.[col] || [];
        const warehouses = global.PersediaanStore?.getWarehouses() || [];
        const secondWh = warehouses.find(w => w.code !== 'UTM')?.code || '';
        uiState.mode = 'form';
        uiState.editIdx = -1;
        uiState.formDoc = {
            id: global.PersediaanStore?.nextDocNo(getDocPrefix(sub), list) || '',
            date: todayIso(),
            warehouse: 'UTM',
            fromWarehouse: 'UTM',
            toWarehouse: secondWh,
            accountCode: sub === 'item_masuk' ? '4-9000' : '6-9000',
            reason: '',
            lines: createBlankLines(3)
        };
        render(sub);
    }

    function openEditDoc(sub, origIdx) {
        const app = global.PersediaanStore?.ensurePersediaanState();
        const col = getCollectionKey(sub);
        const doc = app?.[col]?.[origIdx];
        if (!doc) return;
        uiState.mode = 'form';
        uiState.editIdx = origIdx;
        uiState.formDoc = {
            id: doc.id || '',
            date: (typeof global.rptLocalDay === 'function' ? global.rptLocalDay(doc.date) : String(doc.date || '').slice(0, 10)) || todayIso(),
            warehouse: doc.warehouse || 'UTM',
            fromWarehouse: doc.fromWarehouse || 'UTM',
            toWarehouse: doc.toWarehouse || '',
            accountCode: doc.accountCode || (sub === 'item_masuk' ? '4-9000' : '6-9000'),
            reason: doc.reason || doc.note || '',
            lines: (doc.items || []).map(it => ({
                code: it.code || '',
                name: it.name || '',
                unit: it.unit || 'PCS',
                qty: Number(it.qty) || 1,
                cost: Number(it.cost) || 0,
                note: it.note || ''
            }))
        };
        if (uiState.formDoc.lines.length === 0) uiState.formDoc.lines = createBlankLines(2);
        render(sub);
    }

    function printDocSlip(sub, doc) {
        if (!doc) return;
        const rows = (doc.items || []).map((it, i) => [
            String(i + 1),
            it.code || '-',
            it.name || '-',
            it.unit || 'PCS',
            fmtNum(it.qty || 0),
            Number(it.cost) || 0,
            Number(it.subtotal) || ((Number(it.qty) || 0) * (Number(it.cost) || 0))
        ]);
        const totQty = (doc.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0);
        const totVal = (doc.items || []).reduce((s, it) => s + (Number(it.subtotal) || ((Number(it.qty) || 0) * (Number(it.cost) || 0))), 0);
        const subtitle = sub === 'item_transfer'
            ? `Gudang Asal: ${doc.fromWarehouse || 'UTM'} -> Tujuan: ${doc.toWarehouse || '-'}`
            : `Gudang: ${doc.warehouse || 'UTM'} | Ket: ${doc.reason || doc.note || '-'}`;
        const reportData = {
            title: `BUKTI ${getDocTitle(sub).toUpperCase()}`,
            periodText: `No: ${doc.id} | Tgl: ${fmtDay(doc.date)} | ${subtitle}`,
            summary: [
                { l: 'No Transaksi', v: doc.id },
                { l: 'Tanggal', v: fmtDay(doc.date) },
                { l: 'Total Qty', v: fmtNum(totQty) },
                { l: 'Total Nilai HPP', v: totVal, money: true }
            ],
            sections: [{
                title: `${doc.id} (${subtitle})`,
                cols: [
                    { h: 'No', a: 'center' },
                    { h: 'Kode Item' },
                    { h: 'Nama Item' },
                    { h: 'Sat', a: 'center' },
                    { h: 'Qty', a: 'right' },
                    { h: 'Harga Pokok', a: 'right' },
                    { h: 'Subtotal', a: 'right' }
                ],
                rows,
                foot: ['', 'TOTAL', '', '', totQty, '', totVal]
            }]
        };
        const sheet = document.getElementById('doc-print-sheet');
        const titleEl = document.getElementById('doc-preview-title');
        if (titleEl) titleEl.innerHTML = `<i class="fas fa-print text-emerald-700 mr-1.5"></i> Cetak ${esc(getDocTitle(sub))}: ${esc(doc.id)}`;
        if (sheet && typeof global.buildCompactReportPrintHtml === 'function') {
            sheet.innerHTML = global.buildCompactReportPrintHtml(reportData);
            document.getElementById('doc-preview-modal')?.classList.remove('hidden');
        }
    }

    function renderListScreen(sub) {
        initDefaultDatesIfEmpty();
        const rows = getFilteredDocs(sub);
        const isTransfer = sub === 'item_transfer';
        const totDocs = rows.length;
        const totQty = rows.reduce((s, { doc }) => s + (Number(doc.totalQty) || 0), 0);
        const totVal = rows.reduce((s, { doc }) => s + (Number(doc.totalValue) || 0), 0);
        const selectedExists = uiState.selectedRowIdx >= 0 && rows.some(r => r.idx === uiState.selectedRowIdx);

        const bodyRows = rows.length
            ? rows.map(({ doc, idx }) => {
                const isSel = uiState.selectedRowIdx === idx;
                const itemSummary = (doc.items || []).slice(0, 2).map(it => `${it.name} (${it.qty})`).join(', ')
                    + ((doc.items || []).length > 2 ? ` +${doc.items.length - 2} item` : '');
                return `<tr data-prs-idx="${idx}" class="cursor-pointer ${isSel ? 'prs-row-selected' : ''}" data-prs-act="select-row" data-idx="${idx}">
                    <td class="text-center font-mono">${isSel ? '&#9654;' : ''}</td>
                    <td class="font-mono font-bold text-[#133b22] whitespace-nowrap">${esc(doc.id)}</td>
                    <td class="font-mono whitespace-nowrap">${esc(fmtDay(doc.date))}</td>
                    ${isTransfer
                        ? `<td class="text-center font-mono font-semibold">${esc(doc.fromWarehouse || 'UTM')}</td>
                           <td class="text-center font-mono font-semibold">${esc(doc.toWarehouse || '-')}</td>`
                        : `<td class="text-center font-mono font-semibold">${esc(doc.warehouse || 'UTM')}</td>`}
                    <td class="text-center font-mono">${(doc.items || []).length}</td>
                    <td class="text-right font-mono font-bold">${fmtNum(doc.totalQty || 0)}</td>
                    <td class="text-right font-mono font-semibold">${fmtRp(doc.totalValue || 0)}</td>
                    <td class="max-w-[260px] truncate" title="${esc(itemSummary)}">${esc(itemSummary || '-')}</td>
                    <td class="max-w-[200px] truncate">${esc(doc.reason || doc.note || '-')}</td>
                    <td class="text-center font-mono">${esc(doc.user || '-')}</td>
                </tr>`;
            }).join('')
            : `<tr><td colspan="${isTransfer ? 11 : 10}" class="text-center py-8 text-slate-500">Belum ada data ${esc(getDocTitle(sub))} pada periode ini. Klik <b>+ Tambah</b> untuk membuat transaksi baru.</td></tr>`;

        return `
            <div class="ipos5-prs-toolbar">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="ipos5-prs-title">${esc(getDocTitle(sub))}</span>
                    <button type="button" class="ipos5-prs-btn ipos5-prs-btn-primary" data-prs-act="new-doc" ${!canManage() ? 'disabled' : ''}>
                        <i class="fas fa-plus"></i><span>Tambah</span>
                    </button>
                    <button type="button" class="ipos5-prs-btn" data-prs-act="edit-selected" ${!selectedExists ? 'disabled' : ''}>
                        <i class="fas fa-edit text-[#133b22]"></i><span>Edit / Lihat</span>
                    </button>
                    <button type="button" class="ipos5-prs-btn" data-prs-act="print-selected" ${!selectedExists ? 'disabled' : ''}>
                        <i class="fas fa-print text-[#133b22]"></i><span>Cetak</span>
                    </button>
                    <button type="button" class="ipos5-prs-btn ipos5-prs-btn-danger" data-prs-act="delete-selected" ${(!selectedExists || !canManage()) ? 'disabled' : ''}>
                        <i class="fas fa-trash"></i><span>Hapus</span>
                    </button>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <label class="text-[11px] font-semibold">Periode:</label>
                    <input type="date" id="prs-flt-from" value="${esc(uiState.dateFrom)}" class="ipos5-prs-ctrl">
                    <span class="text-[11px]">s/d</span>
                    <input type="date" id="prs-flt-to" value="${esc(uiState.dateTo)}" class="ipos5-prs-ctrl">
                    <select id="prs-flt-wh" class="ipos5-prs-ctrl">${buildWarehouseOptions(uiState.warehouseFilter, true)}</select>
                    <input type="text" id="prs-flt-q" value="${esc(uiState.searchQuery)}" placeholder="Cari No / Barang / Ket..." class="ipos5-prs-ctrl w-44">
                    <button type="button" class="ipos5-prs-btn" data-prs-act="reset-filter" title="Reset Filter">Reset</button>
                </div>
            </div>

            <div class="ipos5-prs-grid-box overflow-x-auto">
                <table class="ipos5-prs-table">
                    <thead>
                        <tr>
                            <th class="w-6 text-center"></th>
                            <th>No Transaksi</th>
                            <th>Tanggal</th>
                            ${isTransfer ? '<th class="text-center">Gudang Asal</th><th class="text-center">Gudang Tujuan</th>' : '<th class="text-center">Gudang</th>'}
                            <th class="text-center">Item</th>
                            <th class="text-right">Total Qty</th>
                            <th class="text-right">Total Nilai (HPP)</th>
                            <th>Rincian Barang</th>
                            <th>Keterangan</th>
                            <th class="text-center">User</th>
                        </tr>
                    </thead>
                    <tbody>${bodyRows}</tbody>
                </table>
            </div>

            <div class="ipos5-prs-footer">
                <div class="flex flex-wrap items-center gap-4">
                    <span>Jumlah Transaksi: <b class="font-mono text-[#133b22]">${fmtNum(totDocs)}</b></span>
                    <span>Total Qty: <b class="font-mono text-[#133b22]">${fmtNum(totQty)}</b></span>
                    <span>Total Nilai: <b class="font-mono text-[#133b22]">Rp ${fmtRp(totVal)}</b></span>
                </div>
                <div class="flex items-center gap-2">
                    <span class="text-[11px] text-slate-500">Klik ganda baris untuk membuka detail transaksi.</span>
                    <button type="button" class="ipos5-prs-btn" onclick="closeActiveTab()">
                        <i class="ipos-close-icon" aria-hidden="true"></i><span>Tutup</span>
                    </button>
                </div>
            </div>
        `;
    }

    function renderFormScreen(sub) {
        const d = uiState.formDoc;
        const isTransfer = sub === 'item_transfer';
        const totQty = (d.lines || []).reduce((s, l) => s + (Math.max(0, Number(l.qty) || 0)), 0);
        const totVal = (d.lines || []).reduce((s, l) => s + (Math.max(0, Number(l.qty) || 0) * Math.max(0, Number(l.cost) || 0)), 0);

        const lineRows = (d.lines || []).map((ln, idx) => {
            const subTot = (Math.max(0, Number(ln.qty) || 0)) * (Math.max(0, Number(ln.cost) || 0));
            return `<tr data-prs-line-row="${idx}" class="${uiState.selectedLineIdx === idx ? 'bg-[#E8F5E9]' : ''}">
                <td class="text-center font-mono w-8">${idx + 1}</td>
                <td class="w-40">
                    <div class="flex items-center gap-1">
                        <input type="text" value="${esc(ln.code)}" data-prs-line="${idx}" data-field="code" placeholder="Kode / Nama..." autocomplete="off" class="ipos5-prs-ctrl w-full font-mono uppercase prs-line-code-inp">
                        <button type="button" class="ipos5-prs-btn px-1.5" data-prs-act="pick-item" data-line="${idx}" title="Cari Barang (F3)"><i class="fas fa-search text-[#133b22]"></i></button>
                    </div>
                </td>
                <td><input type="text" value="${esc(ln.name)}" readonly class="ipos5-prs-ctrl w-full bg-[#EEF5F0]"></td>
                <td class="w-16"><input type="text" value="${esc(ln.unit || 'PCS')}" readonly class="ipos5-prs-ctrl w-full text-center font-mono"></td>
                <td class="w-20"><input type="number" min="0" step="1" value="${esc(ln.qty)}" data-prs-line="${idx}" data-field="qty" class="ipos5-prs-ctrl w-full text-right font-mono font-bold"></td>
                <td class="w-28"><input type="text" inputmode="numeric" data-money autocomplete="off" value="${fmtRp(Number(ln.cost) || 0)}" data-prs-line="${idx}" data-field="cost" onfocus="this.select?.()" class="ipos5-prs-ctrl w-full text-right font-mono"></td>
                <td class="w-28 text-right font-mono font-bold text-[#133b22]">${fmtRp(subTot)}</td>
                <td><input type="text" value="${esc(ln.note || '')}" data-prs-line="${idx}" data-field="note" placeholder="Catatan baris..." class="ipos5-prs-ctrl w-full"></td>
            </tr>`;
        }).join('');

        return `
            <div class="ipos5-prs-toolbar">
                <div class="flex items-center gap-2">
                    <span class="ipos5-prs-title">${uiState.editIdx >= 0 ? 'Edit' : 'Input'} ${esc(getDocTitle(sub))}</span>
                    <button type="button" class="ipos5-prs-btn ipos5-prs-btn-primary" data-prs-act="save-doc" ${!canManage() ? 'disabled' : ''}>
                        <i class="fas fa-save"></i><span>Simpan</span>
                    </button>
                    <button type="button" class="ipos5-prs-btn" data-prs-act="add-line">
                        <i class="fas fa-plus text-[#133b22]"></i><span>Tambah Baris</span>
                    </button>
                    <button type="button" class="ipos5-prs-btn ipos5-prs-btn-danger" data-prs-act="remove-line" title="Hapus baris terpilih (Del / Ctrl+Del)">
                        <i class="fas fa-trash-alt"></i><span>Hapus Baris</span>
                    </button>
                    <button type="button" class="ipos5-prs-btn" data-prs-act="cancel-form">
                        <i class="fas fa-arrow-left"></i><span>Kembali ke Daftar</span>
                    </button>
                </div>
                <span class="text-[11px] font-mono text-[#133b22] font-bold">${esc(d.id)}</span>
            </div>

            <div class="ipos5-prs-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                    <label class="block text-[11px] font-bold mb-0.5">No Transaksi</label>
                    <input type="text" id="prs-frm-id" value="${esc(d.id)}" ${uiState.editIdx >= 0 ? 'readonly' : ''} class="ipos5-prs-ctrl w-full font-mono uppercase">
                </div>
                <div>
                    <label class="block text-[11px] font-bold mb-0.5">Tanggal</label>
                    <input type="date" id="prs-frm-date" value="${esc(d.date)}" class="ipos5-prs-ctrl w-full">
                </div>
                ${isTransfer ? `
                    <div>
                        <label class="block text-[11px] font-bold mb-0.5">Dari Gudang Asal</label>
                        <select id="prs-frm-from-wh" class="ipos5-prs-ctrl w-full">${buildWarehouseOptions(d.fromWarehouse, false)}</select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold mb-0.5">Ke Gudang Tujuan</label>
                        <select id="prs-frm-to-wh" class="ipos5-prs-ctrl w-full"><option value="">-- Pilih Gudang --</option>${buildWarehouseOptions(d.toWarehouse, false, d.fromWarehouse)}</select>
                    </div>
                ` : `
                    <div>
                        <label class="block text-[11px] font-bold mb-0.5">Gudang</label>
                        <select id="prs-frm-wh" class="ipos5-prs-ctrl w-full">${buildWarehouseOptions(d.warehouse, false)}</select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold mb-0.5">${sub === 'item_masuk' ? 'Akun Lawan (Kredit)' : 'Akun Beban / Lawan (Debit)'}</label>
                        <select id="prs-frm-acc" class="ipos5-prs-ctrl w-full">${buildCoaOptions(sub, d.accountCode)}</select>
                    </div>
                `}
                <div class="sm:col-span-2 lg:col-span-4">
                    <label class="block text-[11px] font-bold mb-0.5">Keterangan / Alasan</label>
                    <input type="text" id="prs-frm-reason" value="${esc(d.reason)}" placeholder="Contoh: Bonus supplier / barang rusak / pemindahan cabang..." class="ipos5-prs-ctrl w-full">
                </div>
            </div>

            <div class="ipos5-prs-grid-box overflow-x-auto">
                <table class="ipos5-prs-table">
                    <thead>
                        <tr>
                            <th class="text-center">No</th>
                            <th>Kode Item</th>
                            <th>Nama Item</th>
                            <th class="text-center">Satuan</th>
                            <th class="text-right">Qty</th>
                            <th class="text-right">Harga Pokok</th>
                            <th class="text-right">Subtotal</th>
                            <th>Keterangan Baris</th>
                        </tr>
                    </thead>
                    <tbody>${lineRows}</tbody>
                </table>
            </div>

            <div class="ipos5-prs-footer">
                <div class="flex flex-wrap items-center gap-5">
                    <span>Total Baris Valid: <b class="font-mono text-[#133b22]">${(d.lines || []).filter(l => l.code && Number(l.qty) > 0).length}</b></span>
                    <span>Total Qty: <b id="prs-frm-totqty" class="font-mono text-[#133b22]">${fmtNum(totQty)}</b></span>
                    <span>Total Nilai HPP: <b id="prs-frm-totval" class="font-mono text-[#133b22]">Rp ${fmtRp(totVal)}</b></span>
                </div>
                <div class="flex items-center gap-2">
                    <button type="button" class="ipos5-prs-btn ipos5-prs-btn-danger" data-prs-act="remove-line" title="Hapus baris terpilih (Del / Ctrl+Del)">Hapus Baris</button>
                    <button type="button" class="ipos5-prs-btn" data-prs-act="cancel-form">Batal</button>
                    <button type="button" class="ipos5-prs-btn ipos5-prs-btn-primary" data-prs-act="save-doc" ${!canManage() ? 'disabled' : ''}>
                        <i class="fas fa-save"></i><span>Simpan ${esc(getDocTitle(sub))}</span>
                    </button>
                </div>
            </div>
        `;
    }

    function renderStokMinimumScreen() {
        const cats = typeof global.getMasterUniqueCategories === 'function' ? global.getMasterUniqueCategories() : [];
        const threshold = Math.max(0, Number(uiState.minThreshold) || 0);
        const q = String(uiState.searchQuery || '').trim().toLowerCase();
        const physItems = typeof global.getPhysicalStockItems === 'function'
            ? global.getPhysicalStockItems()
            : (global.appState?.items || []);

        const filtered = physItems.filter(it => {
            if (!it) return false;
            if (uiState.minCategory !== 'ALL' && (it.category || '') !== uiState.minCategory) return false;
            const st = Number(it.stock) || 0;
            if (uiState.minOnlyAlert && st > threshold) return false;
            if (q && !`${it.code} ${it.name} ${it.category}`.toLowerCase().includes(q)) return false;
            return true;
        }).sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0));

        const lowCount = physItems.filter(it => (Number(it.stock) || 0) <= threshold).length;
        const emptyCount = physItems.filter(it => (Number(it.stock) || 0) <= 0).length;
        const totalAsset = filtered.reduce((s, it) => s + ((Number(it.stock) || 0) * (Number(it.cost) || 0)), 0);
        const totalQty = filtered.reduce((s, it) => s + (Number(it.stock) || 0), 0);

        const rowsHtml = filtered.length
            ? filtered.map((it, idx) => {
                const st = Number(it.stock) || 0;
                const val = st * (Number(it.cost) || 0);
                const statusBadge = st <= 0
                    ? '<span class="px-1.5 py-0.5 rounded-sm bg-rose-100 text-rose-800 font-bold text-[10px]">HABIS</span>'
                    : (st <= threshold
                        ? '<span class="px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-800 font-bold text-[10px]">MINIMUM</span>'
                        : '<span class="px-1.5 py-0.5 rounded-sm bg-emerald-100 text-emerald-800 font-bold text-[10px]">AMAN</span>');
                return `<tr>
                    <td class="text-center font-mono">${idx + 1}</td>
                    <td class="font-mono font-bold text-[#133b22]">${esc(it.code)}</td>
                    <td>${esc(it.name)}</td>
                    <td>${esc(it.category || '-')}</td>
                    <td class="text-center font-mono">${esc(it.unit || 'PCS')}</td>
                    <td class="text-right font-mono font-bold ${st <= 0 ? 'text-rose-700' : (st <= threshold ? 'text-amber-700' : 'text-[#133b22]')}">${fmtNum(st)}</td>
                    <td class="text-right font-mono">${fmtRp(it.cost || 0)}</td>
                    <td class="text-right font-mono font-semibold">${fmtRp(val)}</td>
                    <td class="text-center">${statusBadge}</td>
                    <td class="text-center">
                        <button type="button" class="ipos5-prs-btn px-2 py-0.5" data-prs-act="open-ks" data-code="${esc(it.code)}" title="Lihat Kartu Stok">Kartu Stok</button>
                    </td>
                </tr>`;
            }).join('')
            : '<tr><td colspan="10" class="text-center py-8 text-slate-500">Tidak ada barang yang cocok dengan filter Stok Minimum.</td></tr>';

        return `
            <div class="ipos5-prs-toolbar">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="ipos5-prs-title">Daftar Stok Minimum & Nilai Persediaan</span>
                    <button type="button" class="ipos5-prs-btn ipos5-prs-btn-primary" data-prs-act="print-min-stock">
                        <i class="fas fa-print"></i><span>Cetak Daftar</span>
                    </button>
                    <button type="button" class="ipos5-prs-btn" onclick="openGlobalViewTab('pembelian', 'po')">
                        <i class="fas fa-file-invoice text-[#133b22]"></i><span>Buat PO Pembelian</span>
                    </button>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <label class="text-[11px] font-semibold">Batas Min:</label>
                    <input type="number" id="prs-min-th" min="0" value="${threshold}" class="ipos5-prs-ctrl w-14 text-right font-mono">
                    <label class="inline-flex items-center gap-1 text-[11px] cursor-pointer px-1.5">
                        <input type="checkbox" id="prs-min-only" ${uiState.minOnlyAlert ? 'checked' : ''} class="accent-[#133b22]">
                        <span>Hanya &le; Batas</span>
                    </label>
                    <select id="prs-min-cat" class="ipos5-prs-ctrl">
                        <option value="ALL">Semua Kategori</option>
                        ${cats.map(c => `<option value="${esc(c)}" ${uiState.minCategory === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                    </select>
                    <input type="text" id="prs-flt-q" value="${esc(uiState.searchQuery)}" placeholder="Cari Kode / Nama..." class="ipos5-prs-ctrl w-40">
                </div>
            </div>

            <div class="ipos5-prs-grid-box overflow-x-auto">
                <table class="ipos5-prs-table">
                    <thead>
                        <tr>
                            <th class="w-8 text-center">No</th>
                            <th>Kode Item</th>
                            <th>Nama Item</th>
                            <th>Kategori</th>
                            <th class="text-center">Satuan</th>
                            <th class="text-right">Stok</th>
                            <th class="text-right">Harga Pokok</th>
                            <th class="text-right">Nilai Persediaan</th>
                            <th class="text-center">Status</th>
                            <th class="text-center">Aksi</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>

            <div class="ipos5-prs-footer">
                <div class="flex flex-wrap items-center gap-4">
                    <span>Item Ditampilkan: <b class="font-mono">${fmtNum(filtered.length)}</b></span>
                    <span>Stok Habis (&le;0): <b class="font-mono text-rose-700">${fmtNum(emptyCount)}</b></span>
                    <span>Stok Minimum (&le;${threshold}): <b class="font-mono text-amber-700">${fmtNum(lowCount)}</b></span>
                    <span>Total Qty: <b class="font-mono">${fmtNum(totalQty)}</b></span>
                    <span>Total Nilai Aset: <b class="font-mono text-[#133b22]">Rp ${fmtRp(totalAsset)}</b></span>
                </div>
                <button type="button" class="ipos5-prs-btn" onclick="closeActiveTab()">
                    <i class="ipos-close-icon" aria-hidden="true"></i><span>Tutup</span>
                </button>
            </div>
        `;
    }

    function renderGudangScreen() {
        const warehouses = global.PersediaanStore ? global.PersediaanStore.getWarehouses() : [];
        const wf = uiState.whForm;
        const rowsHtml = warehouses.map((w, i) => `
            <tr>
                <td class="text-center font-mono w-8">${i + 1}</td>
                <td class="font-mono font-bold text-[#133b22]">${esc(w.code)}</td>
                <td class="font-semibold">${esc(w.name)}</td>
                <td>${esc(w.address || '-')}</td>
                <td>${esc(w.note || '-')}</td>
                <td class="text-center">${w.code === 'UTM' ? '<span class="px-1.5 py-0.5 rounded-sm bg-emerald-100 text-emerald-900 font-bold text-[10px]">UTAMA</span>' : '<span class="px-1.5 py-0.5 rounded-sm bg-slate-100 text-slate-700 text-[10px]">CABANG</span>'}</td>
                <td class="text-center whitespace-nowrap">
                    <button type="button" class="ipos5-prs-btn px-2 py-0.5" data-prs-act="edit-wh" data-code="${esc(w.code)}" ${!canManage() ? 'disabled' : ''}>Edit</button>
                    <button type="button" class="ipos5-prs-btn ipos5-prs-btn-danger px-2 py-0.5" data-prs-act="del-wh" data-code="${esc(w.code)}" ${(w.code === 'UTM' || !canManage()) ? 'disabled' : ''}>Hapus</button>
                </td>
            </tr>
        `).join('');

        return `
            <div class="ipos5-prs-toolbar">
                <span class="ipos5-prs-title">Daftar Gudang / Lokasi Persediaan</span>
                <button type="button" class="ipos5-prs-btn" onclick="closeActiveTab()">
                    <i class="ipos-close-icon" aria-hidden="true"></i><span>Tutup</span>
                </button>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
                <div class="ipos5-prs-card space-y-2">
                    <div class="font-bold text-[#133b22] text-xs border-b border-[#D1E2D8] pb-1">
                        ${uiState.whEditCode ? `Edit Gudang (${esc(uiState.whEditCode)})` : 'Tambah Gudang Baru'}
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold mb-0.5">Kode Gudang</label>
                        <input type="text" id="prs-wh-code" value="${esc(wf.code)}" ${uiState.whEditCode === 'UTM' ? 'readonly' : ''} placeholder="Misal: GDG2, CAB1" class="ipos5-prs-ctrl w-full font-mono uppercase">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold mb-0.5">Nama Gudang</label>
                        <input type="text" id="prs-wh-name" value="${esc(wf.name)}" placeholder="Gudang Cabang / Rak Toko" class="ipos5-prs-ctrl w-full">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold mb-0.5">Alamat / Lokasi</label>
                        <input type="text" id="prs-wh-addr" value="${esc(wf.address)}" placeholder="Opsional" class="ipos5-prs-ctrl w-full">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold mb-0.5">Keterangan</label>
                        <input type="text" id="prs-wh-note" value="${esc(wf.note)}" placeholder="Opsional" class="ipos5-prs-ctrl w-full">
                    </div>
                    <div class="flex items-center gap-2 pt-1">
                        <button type="button" class="ipos5-prs-btn ipos5-prs-btn-primary" data-prs-act="save-wh" ${!canManage() ? 'disabled' : ''}>
                            <i class="fas fa-save"></i><span>${uiState.whEditCode ? 'Update' : 'Simpan'}</span>
                        </button>
                        ${uiState.whEditCode ? '<button type="button" class="ipos5-prs-btn" data-prs-act="cancel-wh">Batal</button>' : ''}
                    </div>
                </div>

                <div class="lg:col-span-2 ipos5-prs-grid-box overflow-x-auto">
                    <table class="ipos5-prs-table">
                        <thead>
                            <tr>
                                <th class="text-center">No</th>
                                <th>Kode</th>
                                <th>Nama Gudang</th>
                                <th>Alamat</th>
                                <th>Keterangan</th>
                                <th class="text-center">Tipe</th>
                                <th class="text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function attachLineAutocomplete(host) {
        if (!host || typeof global.attachItemCodeLiveSearch !== 'function') return;
        host.querySelectorAll('.prs-line-code-inp').forEach(inp => {
            const lineIdx = parseInt(inp.dataset.prsLine, 10);
            if (isNaN(lineIdx)) return;
            global.attachItemCodeLiveSearch(inp, {
                onSelect: (it) => {
                    if (!it || !uiState.formDoc.lines[lineIdx]) return;
                    const ln = uiState.formDoc.lines[lineIdx];
                    ln.code = it.code;
                    ln.name = it.name || '';
                    ln.unit = it.unit || 'PCS';
                    ln.cost = Number(it.cost) || 0;
                    if (!ln.qty || ln.qty <= 0) ln.qty = 1;
                    render(activeTab);
                }
            });
        });
    }

    function syncFormTotalsOnly() {
        const d = uiState.formDoc;
        const totQty = (d.lines || []).reduce((s, l) => s + (Math.max(0, Number(l.qty) || 0)), 0);
        const totVal = (d.lines || []).reduce((s, l) => s + (Math.max(0, Number(l.qty) || 0) * Math.max(0, Number(l.cost) || 0)), 0);
        const qEl = document.getElementById('prs-frm-totqty');
        const vEl = document.getElementById('prs-frm-totval');
        if (qEl) qEl.textContent = fmtNum(totQty);
        if (vEl) vEl.textContent = `Rp ${fmtRp(totVal)}`;
    }

    function bindEvents(host, sub) {
        host.querySelectorAll('[data-prs-nav]').forEach(btn => {
            btn.addEventListener('click', () => openSubTab(btn.dataset.prsNav));
        });

        host.querySelectorAll('[data-prs-act]').forEach(el => {
            const act = el.dataset.prsAct;
            if (act === 'select-row') {
                el.addEventListener('click', () => {
                    uiState.selectedRowIdx = parseInt(el.dataset.idx, 10);
                    render(sub);
                });
                el.addEventListener('dblclick', () => {
                    openEditDoc(sub, parseInt(el.dataset.idx, 10));
                });
                return;
            }
            el.addEventListener('click', async () => {
                if (act === 'new-doc') return startNewDoc(sub);
                if (act === 'edit-selected') {
                    if (uiState.selectedRowIdx >= 0) openEditDoc(sub, uiState.selectedRowIdx);
                    return;
                }
                if (act === 'print-selected') {
                    const col = getCollectionKey(sub);
                    const doc = global.appState?.[col]?.[uiState.selectedRowIdx];
                    if (doc) printDocSlip(sub, doc);
                    return;
                }
                if (act === 'delete-selected') {
                    if (!canManage() || uiState.selectedRowIdx < 0) return;
                    const col = getCollectionKey(sub);
                    const doc = global.appState?.[col]?.[uiState.selectedRowIdx];
                    if (!doc) return;
                    const msgDel = `Hapus transaksi ${doc.id}?\nStok barang akan disesuaikan kembali.`;
                    const okDel = typeof global.showIposConfirmDialog === 'function'
                        ? (await global.showIposConfirmDialog({ type: 'confirm', buttons: 'yesno', message: msgDel })) === 'yes'
                        : confirm(msgDel);
                    if (!okDel) return;
                    let res = { ok: false };
                    if (sub === 'item_masuk') res = await global.PersediaanStore.deleteStockIn(uiState.selectedRowIdx);
                    else if (sub === 'item_keluar') res = await global.PersediaanStore.deleteStockOut(uiState.selectedRowIdx);
                    else res = await global.PersediaanStore.deleteStockTransfer(uiState.selectedRowIdx);
                    if (res.ok) {
                        uiState.selectedRowIdx = -1;
                        toast(`Transaksi ${doc.id} dihapus.`, 'success');
                        render(sub);
                    } else {
                        toast(res.error || 'Gagal menghapus transaksi.', 'error');
                    }
                    return;
                }
                if (act === 'reset-filter') {
                    uiState.searchQuery = '';
                    uiState.dateFrom = '';
                    uiState.dateTo = '';
                    uiState.warehouseFilter = 'ALL';
                    render(sub);
                    return;
                }
                if (act === 'add-line') {
                    uiState.formDoc.lines.push(...createBlankLines(1));
                    uiState.selectedLineIdx = uiState.formDoc.lines.length - 1;
                    render(sub);
                    return;
                }
                if (act === 'remove-line') {
                    const parsed = parseInt(el.dataset.line, 10);
                    const idx = Number.isInteger(parsed) ? parsed : (uiState.selectedLineIdx ?? 0);
                    if (uiState.formDoc.lines.length > 1) uiState.formDoc.lines.splice(Math.max(0, Math.min(idx, uiState.formDoc.lines.length - 1)), 1);
                    else uiState.formDoc.lines = createBlankLines(1);
                    uiState.selectedLineIdx = Math.max(0, Math.min(idx, uiState.formDoc.lines.length - 1));
                    render(sub);
                    return;
                }
                if (act === 'pick-item') {
                    uiState.pickerRowIdx = parseInt(el.dataset.line, 10);
                    if (typeof global.openRmiItemPicker === 'function') {
                        global.openRmiItemPicker('prs');
                    }
                    return;
                }
                if (act === 'cancel-form') {
                    uiState.mode = 'list';
                    uiState.editIdx = -1;
                    render(sub);
                    return;
                }
                if (act === 'save-doc') {
                    if (!canManage()) return;
                    const d = uiState.formDoc;
                    const payload = {
                        editIdx: uiState.editIdx,
                        id: document.getElementById('prs-frm-id')?.value || d.id,
                        date: document.getElementById('prs-frm-date')?.value || d.date,
                        warehouse: document.getElementById('prs-frm-wh')?.value || d.warehouse || 'UTM',
                        fromWarehouse: document.getElementById('prs-frm-from-wh')?.value || d.fromWarehouse || 'UTM',
                        toWarehouse: document.getElementById('prs-frm-to-wh')?.value || d.toWarehouse || '',
                        accountCode: document.getElementById('prs-frm-acc')?.value || d.accountCode,
                        reason: document.getElementById('prs-frm-reason')?.value || '',
                        note: document.getElementById('prs-frm-reason')?.value || '',
                        items: d.lines
                    };
                    let res = { ok: false };
                    if (sub === 'item_masuk') res = await global.PersediaanStore.saveStockIn(payload);
                    else if (sub === 'item_keluar') res = await global.PersediaanStore.saveStockOut(payload);
                    else res = await global.PersediaanStore.saveStockTransfer(payload);
                    if (!res.ok) {
                        toast(res.error || 'Gagal menyimpan transaksi.', 'error');
                        return;
                    }
                    toast(`${getDocTitle(sub)} (${res.record.id}) berhasil disimpan.`, 'success');
                    uiState.mode = 'list';
                    uiState.editIdx = -1;
                    render(sub);
                    return;
                }
                if (act === 'open-ks') {
                    const code = el.dataset.code || '';
                    if (typeof global.switchMasterSubTab === 'function') {
                        global.switchMasterSubTab('kartustok');
                        setTimeout(() => {
                            if (typeof global.selectKartuStokItem === 'function') global.selectKartuStokItem(code);
                        }, 40);
                    }
                    return;
                }
                if (act === 'print-min-stock') {
                    const th = Math.max(0, Number(uiState.minThreshold) || 0);
                    const items = (typeof global.getPhysicalStockItems === 'function' ? global.getPhysicalStockItems() : (global.appState?.items || []))
                        .filter(it => (uiState.minCategory === 'ALL' || (it.category || '') === uiState.minCategory) && (!uiState.minOnlyAlert || (Number(it.stock) || 0) <= th))
                        .sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0));
                    const totQty = items.reduce((s, it) => s + (Number(it.stock) || 0), 0);
                    const totVal = items.reduce((s, it) => s + ((Number(it.stock) || 0) * (Number(it.cost) || 0)), 0);
                    const reportData = {
                        title: 'LAPORAN STOK MINIMUM & NILAI PERSEDIAAN',
                        periodText: `Batas Minimum: <= ${th} | Kategori: ${uiState.minCategory}`,
                        sections: [{
                            title: 'Daftar Stok Barang',
                            cols: [
                                { h: 'Kode Item' }, { h: 'Nama Item' }, { h: 'Kategori' }, { h: 'Sat', a: 'center' },
                                { h: 'Stok', a: 'right' }, { h: 'HPP', a: 'right' }, { h: 'Nilai Stok', a: 'right' }
                            ],
                            rows: items.map(it => [it.code, it.name, it.category || '-', it.unit || 'PCS', Number(it.stock) || 0, Number(it.cost) || 0, (Number(it.stock) || 0) * (Number(it.cost) || 0)]),
                            foot: ['', 'TOTAL', '', '', totQty, '', totVal]
                        }]
                    };
                    const sheet = document.getElementById('doc-print-sheet');
                    const titleEl = document.getElementById('doc-preview-title');
                    if (titleEl) titleEl.innerHTML = '<i class="fas fa-print text-emerald-700 mr-1.5"></i> Cetak Daftar Stok Minimum';
                    if (sheet && typeof global.buildCompactReportPrintHtml === 'function') {
                        sheet.innerHTML = global.buildCompactReportPrintHtml(reportData);
                        document.getElementById('doc-preview-modal')?.classList.remove('hidden');
                    }
                    return;
                }
                if (act === 'edit-wh') {
                    const code = el.dataset.code || '';
                    const found = (global.appState?.warehouses || []).find(w => w.code === code);
                    if (found) {
                        uiState.whEditCode = found.code;
                        uiState.whForm = { code: found.code, name: found.name, address: found.address || '', note: found.note || '' };
                        render(sub);
                    }
                    return;
                }
                if (act === 'cancel-wh') {
                    uiState.whEditCode = '';
                    uiState.whForm = { code: '', name: '', address: '', note: '' };
                    render(sub);
                    return;
                }
                if (act === 'del-wh') {
                    const code = el.dataset.code || '';
                    const msgWh = `Hapus gudang ${code}?`;
                    const okWh = typeof global.showIposConfirmDialog === 'function'
                        ? (await global.showIposConfirmDialog({ type: 'confirm', buttons: 'yesno', message: msgWh })) === 'yes'
                        : confirm(msgWh);
                    if (!okWh) return;
                    const res = await global.PersediaanStore.deleteWarehouse(code);
                    if (res.ok) {
                        toast(`Gudang ${code} dihapus.`, 'success');
                        render(sub);
                    } else toast(res.error || 'Gagal menghapus gudang.', 'error');
                    return;
                }
                if (act === 'save-wh') {
                    const res = await global.PersediaanStore.saveWarehouse({
                        editCode: uiState.whEditCode,
                        code: document.getElementById('prs-wh-code')?.value || '',
                        name: document.getElementById('prs-wh-name')?.value || '',
                        address: document.getElementById('prs-wh-addr')?.value || '',
                        note: document.getElementById('prs-wh-note')?.value || ''
                    });
                    if (!res.ok) {
                        toast(res.error || 'Gagal menyimpan gudang.', 'error');
                        return;
                    }
                    toast(`Gudang ${res.record.code} disimpan.`, 'success');
                    uiState.whEditCode = '';
                    uiState.whForm = { code: '', name: '', address: '', note: '' };
                    render(sub);
                }
            });
        });

        // Filters on list / minimum
        document.getElementById('prs-flt-from')?.addEventListener('change', e => { uiState.dateFrom = e.target.value; render(sub); });
        document.getElementById('prs-flt-to')?.addEventListener('change', e => { uiState.dateTo = e.target.value; render(sub); });
        document.getElementById('prs-flt-wh')?.addEventListener('change', e => { uiState.warehouseFilter = e.target.value; render(sub); });
        document.getElementById('prs-flt-q')?.addEventListener('input', e => {
            uiState.searchQuery = e.target.value;
            const pos = e.target.selectionStart;
            render(sub);
            const inp = document.getElementById('prs-flt-q');
            if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (_) {} }
        });
        document.getElementById('prs-min-th')?.addEventListener('change', e => { uiState.minThreshold = Math.max(0, Number(e.target.value) || 0); render(sub); });
        document.getElementById('prs-min-only')?.addEventListener('change', e => { uiState.minOnlyAlert = e.target.checked; render(sub); });
        document.getElementById('prs-min-cat')?.addEventListener('change', e => { uiState.minCategory = e.target.value; render(sub); });

        // Form fields
        document.getElementById('prs-frm-id')?.addEventListener('input', e => { uiState.formDoc.id = e.target.value; });
        document.getElementById('prs-frm-date')?.addEventListener('change', e => { uiState.formDoc.date = e.target.value; });
        document.getElementById('prs-frm-wh')?.addEventListener('change', e => { uiState.formDoc.warehouse = e.target.value; });
        document.getElementById('prs-frm-from-wh')?.addEventListener('change', e => { uiState.formDoc.fromWarehouse = e.target.value; render(sub); });
        document.getElementById('prs-frm-to-wh')?.addEventListener('change', e => { uiState.formDoc.toWarehouse = e.target.value; });
        document.getElementById('prs-frm-acc')?.addEventListener('change', e => { uiState.formDoc.accountCode = e.target.value; });
        document.getElementById('prs-frm-reason')?.addEventListener('input', e => { uiState.formDoc.reason = e.target.value; });

        host.querySelectorAll('[data-prs-line-row]').forEach(tr => {
            const idx = parseInt(tr.dataset.prsLineRow, 10);
            tr.addEventListener('click', () => {
                uiState.selectedLineIdx = idx;
                host.querySelectorAll('[data-prs-line-row]').forEach(r => r.classList.toggle('bg-[#E8F5E9]', parseInt(r.dataset.prsLineRow, 10) === idx));
            });
        });

        host.querySelectorAll('[data-prs-line]').forEach(inp => {
            const idx = parseInt(inp.dataset.prsLine, 10);
            const fld = inp.dataset.field;
            inp.addEventListener('focus', () => {
                uiState.selectedLineIdx = idx;
                host.querySelectorAll('[data-prs-line-row]').forEach(r => r.classList.toggle('bg-[#E8F5E9]', parseInt(r.dataset.prsLineRow, 10) === idx));
            });
            inp.addEventListener('keydown', e => {
                if ((e.ctrlKey && e.key === 'Delete') || (e.key === 'Delete' && !String(inp.value || '').length)) {
                    e.preventDefault();
                    if (uiState.formDoc.lines.length > 1) uiState.formDoc.lines.splice(idx, 1);
                    else uiState.formDoc.lines = createBlankLines(1);
                    uiState.selectedLineIdx = Math.max(0, Math.min(idx, uiState.formDoc.lines.length - 1));
                    render(sub);
                }
            });
            inp.addEventListener('input', () => {
                const ln = uiState.formDoc.lines[idx];
                if (!ln) return;
                if (fld === 'qty' || fld === 'cost') {
                    const parsed = Number(String(inp.value ?? '').replace(/\./g, '').replace(',', '.'));
                    ln[fld] = Math.max(0, isNaN(parsed) ? 0 : (fld === 'qty' ? parsed : Math.round(parsed)));
                    const tr = inp.closest('tr');
                    const subCell = tr?.children?.[6];
                    if (subCell) subCell.textContent = fmtRp((Number(ln.qty) || 0) * (Number(ln.cost) || 0));
                    syncFormTotalsOnly();
                } else {
                    ln[fld] = inp.value;
                }
            });
            if (fld === 'code') {
                inp.addEventListener('keydown', e => {
                    if (e.key === 'F3') {
                        e.preventDefault();
                        uiState.pickerRowIdx = idx;
                        if (typeof global.openRmiItemPicker === 'function') global.openRmiItemPicker('prs');
                    }
                });
            }
        });

        attachLineAutocomplete(host);
    }

    function applyPickedItemCode(code) {
        const idx = uiState.pickerRowIdx;
        if (idx < 0 || !uiState.formDoc.lines[idx]) return;
        const master = global.PersediaanStore?.findMasterItem(code);
        if (!master) return;
        uiState.formDoc.lines[idx] = {
            ...uiState.formDoc.lines[idx],
            code: master.code,
            name: master.name || '',
            unit: master.unit || 'PCS',
            cost: Number(master.cost) || 0,
            qty: uiState.formDoc.lines[idx].qty || 1
        };
        uiState.pickerRowIdx = -1;
        render(activeTab);
    }

    function openDocumentByRef(refId, docType) {
        const upType = String(docType || '').toUpperCase();
        let sub = 'item_masuk';
        let col = 'stockIns';
        if (upType === 'IK' || upType === 'ITEM KELUAR' || String(refId).startsWith('IK-')) {
            sub = 'item_keluar';
            col = 'stockOuts';
        } else if (upType === 'IT' || upType === 'ITEM TRANSFER' || String(refId).startsWith('IT-')) {
            sub = 'item_transfer';
            col = 'stockTransfers';
        }
        const list = global.appState?.[col] || [];
        const idx = list.findIndex(x => String(x?.id || '').toUpperCase() === String(refId || '').toUpperCase());
        if (typeof global.openGlobalViewTab === 'function') {
            global.openGlobalViewTab('persediaan', sub);
        }
        if (idx >= 0) {
            uiState.selectedRowIdx = idx;
            openEditDoc(sub, idx);
        }
    }

    let perbaikanSaldoRunning = false;

    function closePerbaikanSaldoModal() {
        if (perbaikanSaldoRunning) return;
        const modal = document.getElementById('prs-perbaikan-saldo-modal');
        if (modal) modal.remove();
        if (typeof global.renderDesktopRibbon === 'function') global.renderDesktopRibbon();
    }

    function openPerbaikanSaldoModal() {
        injectStyles();
        global.PersediaanStore?.ensurePersediaanState();
        const existing = document.getElementById('prs-perbaikan-saldo-modal');
        if (existing) existing.remove();

        const warehouses = global.PersediaanStore ? global.PersediaanStore.getWarehouses() : [{ code: 'UTM', name: 'Gudang Utama' }];
        const whOpts = warehouses.map(w =>
            `<option value="${esc(w.code)}" ${w.code === 'UTM' ? 'selected' : ''}>${esc(w.code)}</option>`
        ).join('') + (warehouses.length > 1 ? '<option value="ALL">Semua Gudang</option>' : '');

        const backdrop = document.createElement('div');
        backdrop.id = 'prs-perbaikan-saldo-modal';
        backdrop.className = 'ipos5-psaldo-backdrop';
        backdrop.innerHTML = `
            <div class="ipos5-psaldo-win" role="dialog" aria-modal="true" aria-labelledby="prs-psaldo-title">
                <div class="ipos5-psaldo-win-hdr">
                    <div id="prs-psaldo-title" class="ipos5-psaldo-win-title">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#64748b" stroke-width="1.6" aria-hidden="true">
                            <circle cx="9.5" cy="14" r="2.7"/>
                            <path d="M9.5 8.5v1.6M9.5 17.9v1.6M4 14h1.6M13.4 14H15M5.6 10.1l1.1 1.1M12.3 16.8l1.1 1.1M13.4 10.1l-1.1 1.1M6.7 16.8l-1.1 1.1" stroke-linecap="round"/>
                            <circle cx="17.2" cy="7.5" r="2.1"/>
                            <path d="M17.2 3.8v1.1M17.2 10.1v1.1M13.5 7.5h1.1M19.8 7.5h1.1" stroke-linecap="round"/>
                        </svg>
                        <span>Perbaikan Saldo &amp; Hitung Ulang HPP</span>
                    </div>
                    <button type="button" id="prs-psaldo-close-x" class="ipos5-psaldo-close-x" title="Tutup">&times;</button>
                </div>

                <div class="px-6 py-5 text-[12.5px] text-slate-800 space-y-4">
                    <h2 class="text-center text-[18px] font-semibold tracking-wide text-slate-900">PERBAIKAN SALDO &amp; HITUNG ULANG HPP (AKS)</h2>

                    <div class="space-y-2.5 text-[12px] leading-[1.48] text-slate-800 max-w-[440px] mx-auto">
                        <p>Proses ini menggunakan mesin rekalkulasi kronologis <b>Analisa Kesalahan Sistem (AKS)</b> secara offline (FIFO/LIFO/AVG) untuk Dept./Gudang yang dipilih, membaca seluruh dokumen mutasi terbaru tanpa bergantung pada koneksi cloud.</p>
                        <p>Stok awal Master Data (<code>INITIAL_MASTER</code>) bagi barang tanpa riwayat transaksi mutasi akan tetap dipertahankan otomatis agar tidak pernah ter-nol-kan.</p>
                    </div>

                    <div class="flex items-center justify-center gap-2 pt-2">
                        <label for="prs-psaldo-wh" class="text-[12px] text-slate-800 whitespace-nowrap">Dept. / Gudang :</label>
                        <select id="prs-psaldo-wh" class="h-[24px] min-w-[118px] px-2 text-[12px] bg-white border border-slate-400 rounded-[2px] text-slate-900 focus:outline-none focus:border-sky-600">
                            ${whOpts}
                        </select>
                    </div>

                    <div class="flex justify-center pt-1">
                        <button type="button" id="prs-psaldo-run-btn" class="ipos5-psaldo-classic-btn">
                            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                                <circle cx="10" cy="10" r="9" fill="#dc2626"/>
                                <polygon points="8,6 15,10 8,14" fill="#ffffff"/>
                            </svg>
                            <span>Proses</span>
                        </button>
                    </div>

                    <div class="space-y-1.5 pt-1 max-w-[400px] mx-auto">
                        <div id="prs-psaldo-status" class="text-center text-[12px] text-slate-800 min-h-[18px]"></div>
                        <div class="ipos5-psaldo-progress-track">
                            <div id="prs-psaldo-bar" class="ipos5-psaldo-progress-fill"></div>
                        </div>
                        <div id="prs-psaldo-summary" class="text-center text-[11px] text-emerald-800 font-medium min-h-[16px]"></div>
                    </div>

                    <div class="flex justify-end pt-2">
                        <button type="button" id="prs-psaldo-close-btn" class="ipos5-psaldo-classic-btn">
                            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                                <path d="M8 5 3 9.5 8 14v-3h4.5a3.5 3.5 0 0 1 0 7H10" fill="none" stroke="#b91c1c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                            <span>Tutup</span>
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(backdrop);

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) closePerbaikanSaldoModal();
        });
        document.getElementById('prs-psaldo-close-x')?.addEventListener('click', closePerbaikanSaldoModal);
        document.getElementById('prs-psaldo-close-btn')?.addEventListener('click', closePerbaikanSaldoModal);
        document.getElementById('prs-psaldo-run-btn')?.addEventListener('click', runPerbaikanSaldo);

        if (typeof global.renderDesktopRibbon === 'function') global.renderDesktopRibbon();
    }

    async function runPerbaikanSaldo() {
        if (perbaikanSaldoRunning) return;
        if (!canManage()) {
            toast('Akses ditolak: Anda tidak memiliki izin menjalankan Proses Perbaikan Saldo.', 'error');
            return;
        }
        const wh = document.getElementById('prs-psaldo-wh')?.value || 'UTM';
        const runBtn = document.getElementById('prs-psaldo-run-btn');
        const closeBtn = document.getElementById('prs-psaldo-close-btn');
        const statusEl = document.getElementById('prs-psaldo-status');
        const barEl = document.getElementById('prs-psaldo-bar');
        const sumEl = document.getElementById('prs-psaldo-summary');

        perbaikanSaldoRunning = true;
        if (runBtn) runBtn.disabled = true;
        if (closeBtn) closeBtn.disabled = true;
        if (statusEl) statusEl.textContent = 'Menjalankan mesin rekalkulasi kronologis AKS...';
        if (sumEl) {
            sumEl.textContent = '';
            sumEl.className = 'text-center text-[11px] text-emerald-800 font-medium min-h-[16px]';
        }
        if (barEl) barEl.style.width = '10%';

        const onProgress = (pct, msg) => {
            if (barEl && Number.isFinite(pct)) barEl.style.width = `${Math.max(5, Math.min(100, Math.round(pct)))}%`;
            if (statusEl && msg) statusEl.textContent = msg;
        };

        let res = { ok: false, error: 'Modul PersediaanStore tidak tersedia.' };
        if (global.PersediaanStore && typeof global.PersediaanStore.recalculateInventoryBalances === 'function') {
            res = await global.PersediaanStore.recalculateInventoryBalances(wh, { onProgress });
        }

        if (barEl) barEl.style.width = '100%';
        await new Promise(r => setTimeout(r, 120));

        perbaikanSaldoRunning = false;
        if (runBtn) runBtn.disabled = false;
        if (closeBtn) closeBtn.disabled = false;

        if (!res.ok) {
            if (statusEl) statusEl.textContent = res.error || 'Proses gagal.';
            toast(res.error || 'Gagal memproses perbaikan saldo.', 'error');
            return;
        }

        if (typeof global.refreshAllUI === 'function') {
            try { global.refreshAllUI(); } catch (_) {}
        }

        const deficitCount = Array.isArray(res.deficitItems) ? res.deficitItems.length : (Number(res.fifoDeficitEvents) || 0);
        const preservedCount = Number(res.preservedInitialMasterCount) || 0;
        const ordersUpdated = Number(res.ordersUpdated) || 0;
        if (statusEl) statusEl.textContent = 'Proses Selesai (Mesin AKS)';
        if (sumEl) {
            const parts = [
                `${fmtNum(res.checkedItems ?? res.totalItems)} item diperiksa`,
                `${fmtNum(res.fifoRecalculatedPairs || 0)} pasangan (item-gudang)`,
                `${fmtNum(res.adjustedCount || 0)} disesuaikan`
            ];
            if (preservedCount > 0) parts.push(`${fmtNum(preservedCount)} INITIAL_MASTER dipertahankan`);
            if (ordersUpdated > 0) parts.push(`${fmtNum(ordersUpdated)} SO/PO diperbarui`);
            if (deficitCount > 0) parts.push(`${fmtNum(deficitCount)} item minus`);
            parts.push(`Nilai Stok: Rp ${fmtRp(res.totalAssetValue || 0)}`);
            sumEl.className = deficitCount > 0
                ? 'text-center text-[11px] text-amber-800 font-medium min-h-[16px]'
                : 'text-center text-[11px] text-emerald-800 font-medium min-h-[16px]';
            sumEl.textContent = parts.join(' • ');
        }
        toast(`Perbaikan Saldo via AKS (${res.warehouse}) selesai: ${res.checkedItems ?? res.totalItems} item diperiksa, ${res.adjustedCount || 0} disesuaikan${preservedCount > 0 ? `, ${preservedCount} INITIAL_MASTER dipertahankan` : ''}${deficitCount > 0 ? `, ${deficitCount} minus` : ''}.`, deficitCount > 0 ? 'warning' : 'success');
    }

    // =========================================================================
    // SERIAL MANAJEMEN & TRANSFER BEDA LOKASI / EXPORT-IMPORT UTILITAS RIBBON
    // (Terisolasi dari logika FIFO & saldo stok barang)
    // =========================================================================
    function closeSerialManajemenModal() {
        document.getElementById('prs-serial-modal')?.remove();
        if (typeof global.renderDesktopRibbon === 'function') global.renderDesktopRibbon();
    }

    function openSerialManajemenModal() {
        injectStyles();
        const app = global.appState || {};
        if (!Array.isArray(app.itemSerials)) app.itemSerials = [];
        document.getElementById('prs-serial-modal')?.remove();

        const items = (typeof global.getPhysicalStockItems === 'function' ? global.getPhysicalStockItems() : (app.items || []));
        const warehouses = global.PersediaanStore ? global.PersediaanStore.getWarehouses() : [{ code: 'UTM', name: 'Gudang Utama' }];

        const renderRows = () => {
            const q = String(document.getElementById('prs-sn-search')?.value || '').trim().toLowerCase();
            const stFilter = document.getElementById('prs-sn-status-flt')?.value || 'ALL';
            const serviceImeis = (app.serviceTickets || [])
                .filter(t => t && String(t.imei || '').trim())
                .map(t => ({
                    id: t.id || 'SRV',
                    serial: String(t.imei || '').trim(),
                    itemCode: '-',
                    itemName: t.device || 'Unit Service',
                    warehouse: 'SERVICE',
                    status: 'Service',
                    note: t.customerName || t.issue || '',
                    readonly: true
                }));
            const combined = [
                ...app.itemSerials.map((s, idx) => ({ ...s, _idx: idx, readonly: false })),
                ...serviceImeis
            ].filter(r => {
                if (stFilter !== 'ALL' && r.status !== stFilter) return false;
                if (!q) return true;
                return `${r.serial} ${r.itemCode} ${r.itemName} ${r.note || ''}`.toLowerCase().includes(q);
            });
            const tbody = document.getElementById('prs-sn-tbody');
            if (!tbody) return;
            if (!combined.length) {
                tbody.innerHTML = '<tr><td colspan="7" class="text-center py-6 text-slate-500">Belum ada data Serial Number / IMEI yang cocok.</td></tr>';
                return;
            }
            tbody.innerHTML = combined.map((r, i) => `
                <tr>
                    <td class="text-center font-mono">${i + 1}</td>
                    <td class="font-mono font-bold text-[#133b22]">${esc(r.serial)}</td>
                    <td class="font-mono">${esc(r.itemCode || '-')}</td>
                    <td>${esc(r.itemName || '-')}</td>
                    <td class="text-center font-mono">${esc(r.warehouse || 'UTM')}</td>
                    <td class="text-center font-semibold">${esc(r.status || 'Tersedia')}</td>
                    <td class="text-center whitespace-nowrap">
                        ${r.readonly
                            ? '<span class="text-[10px] text-slate-500">Tiket Service</span>'
                            : `<button type="button" data-sn-del="${r._idx}" class="ipos5-prs-btn ipos5-prs-btn-danger !h-[20px] !min-h-[20px] !px-2 !text-[10.5px]">Hapus</button>`}
                    </td>
                </tr>
            `).join('');
            tbody.querySelectorAll('[data-sn-del]').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const idx = parseInt(btn.dataset.snDel, 10);
                    if (isNaN(idx) || !app.itemSerials[idx]) return;
                    app.itemSerials.splice(idx, 1);
                    await global.saveAppState?.();
                    renderRows();
                    toast('Data serial dihapus.', 'info');
                });
            });
        };

        const itemOpts = items.slice(0, 500).map(it => `<option value="${esc(it.code)}">${esc(it.code)} - ${esc(it.name)}</option>`).join('');
        const whOpts = warehouses.map(w => `<option value="${esc(w.code)}">${esc(w.code)} - ${esc(w.name)}</option>`).join('');

        const backdrop = document.createElement('div');
        backdrop.id = 'prs-serial-modal';
        backdrop.className = 'ipos5-psaldo-backdrop';
        backdrop.innerHTML = `
            <div class="ipos5-psaldo-win !max-w-[780px]" role="dialog" aria-modal="true" aria-labelledby="prs-sn-title">
                <div class="ipos5-psaldo-win-hdr">
                    <div id="prs-sn-title" class="ipos5-psaldo-win-title">
                        <span>Serial Manajemen (Nomor Seri / IMEI)</span>
                    </div>
                    <button type="button" id="prs-sn-close-x" class="ipos5-psaldo-close-x" title="Tutup">&times;</button>
                </div>
                <div class="p-4 space-y-3 text-[12px] text-slate-800 bg-[#F4F9F6]">
                    <div class="ipos5-prs-card grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
                        <div class="sm:col-span-2">
                            <label class="block text-[11px] font-semibold mb-1">Barang</label>
                            <select id="prs-sn-item" class="ipos5-prs-ctrl w-full">${itemOpts || '<option value="">-- Tidak ada barang --</option>'}</select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-semibold mb-1">No. Serial / IMEI</label>
                            <input type="text" id="prs-sn-code" placeholder="Contoh: SN-882910" class="ipos5-prs-ctrl w-full font-mono">
                        </div>
                        <div>
                            <label class="block text-[11px] font-semibold mb-1">Gudang &amp; Status</label>
                            <div class="flex gap-1">
                                <select id="prs-sn-wh" class="ipos5-prs-ctrl w-1/2">${whOpts}</select>
                                <select id="prs-sn-status" class="ipos5-prs-ctrl w-1/2">
                                    <option value="Tersedia">Tersedia</option>
                                    <option value="Terjual">Terjual</option>
                                    <option value="Rusak">Rusak</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <button type="button" id="prs-sn-add" class="ipos5-prs-btn ipos5-prs-btn-primary w-full justify-center">
                                <i class="fas fa-plus"></i><span>Catat Serial</span>
                            </button>
                        </div>
                    </div>
                    <div class="ipos5-prs-toolbar">
                        <div class="flex items-center gap-2">
                            <input type="text" id="prs-sn-search" placeholder="Cari Serial / Kode / Nama Barang..." class="ipos5-prs-ctrl w-60">
                            <select id="prs-sn-status-flt" class="ipos5-prs-ctrl">
                                <option value="ALL">Semua Status</option>
                                <option value="Tersedia">Tersedia</option>
                                <option value="Terjual">Terjual</option>
                                <option value="Service">Service</option>
                                <option value="Rusak">Rusak</option>
                            </select>
                        </div>
                        <button type="button" id="prs-sn-close-btn" class="ipos5-prs-btn">Tutup</button>
                    </div>
                    <div class="bg-white border border-[#C2D9CC] max-h-[300px] overflow-auto">
                        <table class="ipos5-prs-table w-full border-collapse">
                            <thead>
                                <tr>
                                    <th class="w-10 text-center">No</th>
                                    <th>Nomor Serial / IMEI</th>
                                    <th>Kode Item</th>
                                    <th>Nama Item</th>
                                    <th class="text-center">Gudang</th>
                                    <th class="text-center">Status</th>
                                    <th class="text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody id="prs-sn-tbody"></tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);
        renderRows();

        backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeSerialManajemenModal(); });
        document.getElementById('prs-sn-close-x')?.addEventListener('click', closeSerialManajemenModal);
        document.getElementById('prs-sn-close-btn')?.addEventListener('click', closeSerialManajemenModal);
        document.getElementById('prs-sn-search')?.addEventListener('input', renderRows);
        document.getElementById('prs-sn-status-flt')?.addEventListener('change', renderRows);
        document.getElementById('prs-sn-add')?.addEventListener('click', async () => {
            if (!canManage()) { toast('Akses ditolak.', 'error'); return; }
            const code = document.getElementById('prs-sn-item')?.value || '';
            const serial = String(document.getElementById('prs-sn-code')?.value || '').trim();
            const wh = document.getElementById('prs-sn-wh')?.value || 'UTM';
            const status = document.getElementById('prs-sn-status')?.value || 'Tersedia';
            if (!serial) { toast('Masukkan Nomor Serial / IMEI terlebih dahulu.', 'error'); return; }
            const master = items.find(i => i.code === code);
            app.itemSerials.unshift({
                serial,
                itemCode: code || '-',
                itemName: master?.name || '-',
                warehouse: wh,
                status,
                createdAt: new Date().toISOString()
            });
            document.getElementById('prs-sn-code').value = '';
            await global.saveAppState?.();
            renderRows();
            toast(`Serial ${serial} dicatat.`, 'success');
        });
        if (typeof global.renderDesktopRibbon === 'function') global.renderDesktopRibbon();
    }

    function exportTransferExcel() {
        if (typeof global.XLSX === 'undefined') {
            toast('Pustaka Excel (XLSX) belum tersedia.', 'error');
            return;
        }
        const transfers = global.appState?.stockTransfers || [];
        const rows = [['No Transfer', 'Tanggal', 'Gudang Asal', 'Gudang Tujuan', 'Kode Item', 'Nama Item', 'Satuan', 'Qty', 'Harga Pokok', 'Subtotal', 'Keterangan']];
        transfers.forEach(tr => {
            (tr.items || []).forEach(it => {
                rows.push([
                    tr.id || '',
                    String(tr.date || '').slice(0, 10),
                    tr.fromWarehouse || 'UTM',
                    tr.toWarehouse || '',
                    it.code || '',
                    it.name || '',
                    it.unit || 'PCS',
                    Number(it.qty) || 0,
                    Number(it.cost) || 0,
                    Number(it.subtotal) || ((Number(it.qty) || 0) * (Number(it.cost) || 0)),
                    tr.reason || tr.note || ''
                ]);
            });
        });
        const wb = global.XLSX.utils.book_new();
        const ws = global.XLSX.utils.aoa_to_sheet(rows);
        global.XLSX.utils.book_append_sheet(wb, ws, 'Transfer_Item');
        global.XLSX.writeFile(wb, `Transfer_Item_${todayIso()}.xlsx`);
        toast(`Berhasil mengekspor ${Math.max(0, rows.length - 1)} baris transfer ke Excel.`, 'success');
    }

    function exportTransferJson(onlyIdx = -1) {
        const list = global.appState?.stockTransfers || [];
        const target = (onlyIdx >= 0 && list[onlyIdx]) ? [list[onlyIdx]] : list;
        if (!target.length) {
            toast('Belum ada data Transfer Item untuk diekspor.', 'error');
            return;
        }
        const payload = JSON.stringify({
            format: 'IPOS5_TRANSFER_BEDA_LOKASI',
            exportedAt: new Date().toISOString(),
            transfers: target
        }, null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Transfer_Beda_Lokasi_${onlyIdx >= 0 && target[0]?.id ? target[0].id : todayIso()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast(`File Transfer Beda Lokasi (${target.length} dokumen) berhasil diunduh.`, 'success');
    }

    function exportPersediaanTransaksiExcel() {
        if (typeof global.XLSX === 'undefined') {
            toast('Pustaka Excel (XLSX) belum tersedia.', 'error');
            return;
        }
        const st = global.appState || {};
        const wb = global.XLSX.utils.book_new();
        const buildRows = (list, isTransfer) => {
            const header = isTransfer
                ? ['No Dokumen', 'Tanggal', 'Dari Gudang', 'Ke Gudang', 'Kode Item', 'Nama Item', 'Satuan', 'Qty', 'Harga Pokok', 'Subtotal', 'Keterangan']
                : ['No Dokumen', 'Tanggal', 'Gudang', 'Kode Item', 'Nama Item', 'Satuan', 'Qty', 'Harga Pokok', 'Subtotal', 'Keterangan'];
            const out = [header];
            (list || []).forEach(doc => {
                (doc.items || []).forEach(it => {
                    const sub = Number(it.subtotal) || ((Number(it.qty) || 0) * (Number(it.cost) || 0));
                    if (isTransfer) {
                        out.push([doc.id || '', String(doc.date || '').slice(0, 10), doc.fromWarehouse || 'UTM', doc.toWarehouse || '', it.code || '', it.name || '', it.unit || 'PCS', Number(it.qty) || 0, Number(it.cost) || 0, sub, doc.reason || doc.note || '']);
                    } else {
                        out.push([doc.id || '', String(doc.date || '').slice(0, 10), doc.warehouse || 'UTM', it.code || '', it.name || '', it.unit || 'PCS', Number(it.qty) || 0, Number(it.cost) || 0, sub, doc.reason || doc.note || '']);
                    }
                });
            });
            return out;
        };
        global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.aoa_to_sheet(buildRows(st.stockIns, false)), 'Item_Masuk');
        global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.aoa_to_sheet(buildRows(st.stockOuts, false)), 'Item_Keluar');
        global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.aoa_to_sheet(buildRows(st.stockTransfers, true)), 'Transfer_Item');
        global.XLSX.writeFile(wb, `Transaksi_Persediaan_${todayIso()}.xlsx`);
        toast('Transaksi Persediaan berhasil diekspor ke Excel.', 'success');
    }

    function openMasterExportImport(mode = 'export', entity = 'barang') {
        if (global.PengaturanModule && typeof global.PengaturanModule.open === 'function') {
            global.PengaturanModule.open(mode === 'import' ? 'import_excel' : 'export_excel', { entity });
        } else {
            toast('Modul Export/Import Pengaturan belum tersedia.', 'error');
        }
    }

    function closeTransferBedaLokasiModal() {
        document.getElementById('prs-tbl-modal')?.remove();
        if (typeof global.renderDesktopRibbon === 'function') global.renderDesktopRibbon();
    }

    function openTransferBedaLokasiModal() {
        injectStyles();
        global.PersediaanStore?.ensurePersediaanState();
        document.getElementById('prs-tbl-modal')?.remove();

        const transfers = global.appState?.stockTransfers || [];
        const rowsHtml = transfers.length
            ? transfers.map((tr, i) => `
                <tr>
                    <td class="font-mono font-bold text-[#133b22]">${esc(tr.id)}</td>
                    <td class="font-mono">${esc(fmtDay(tr.date))}</td>
                    <td class="text-center font-mono">${esc(tr.fromWarehouse || 'UTM')} &rarr; ${esc(tr.toWarehouse || '-')}</td>
                    <td class="text-right font-mono">${fmtNum(tr.totalQty || 0)}</td>
                    <td class="text-right font-mono">${fmtRp(tr.totalValue || 0)}</td>
                    <td class="text-center">
                        <button type="button" data-tbl-json="${i}" class="ipos5-prs-btn !h-[21px] !min-h-[21px] !px-2 !text-[10.5px]">Simpan File (.json)</button>
                    </td>
                </tr>
            `).join('')
            : '<tr><td colspan="6" class="text-center py-6 text-slate-500">Belum ada dokumen Transfer Item. Buat transfer baru terlebih dahulu.</td></tr>';

        const backdrop = document.createElement('div');
        backdrop.id = 'prs-tbl-modal';
        backdrop.className = 'ipos5-psaldo-backdrop';
        backdrop.innerHTML = `
            <div class="ipos5-psaldo-win !max-w-[740px]" role="dialog" aria-modal="true" aria-labelledby="prs-tbl-title">
                <div class="ipos5-psaldo-win-hdr">
                    <div id="prs-tbl-title" class="ipos5-psaldo-win-title">
                        <span>Transfer Item Beda Lokasi</span>
                    </div>
                    <button type="button" id="prs-tbl-close-x" class="ipos5-psaldo-close-x" title="Tutup">&times;</button>
                </div>
                <div class="p-4 space-y-3 text-[12px] text-slate-800 bg-[#F4F9F6]">
                    <div class="text-[11.5px] text-slate-700 bg-white border border-[#C2D9CC] p-2.5 rounded-[2px]">
                        Simpan dokumen <b>Transfer Item</b> ke file paket lokasi (<code>.json</code> / <code>.xlsx</code>) untuk dikirim ke cabang/lokasi toko lain, atau buat dokumen transfer antar gudang baru.
                    </div>
                    <div class="ipos5-prs-toolbar">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" id="prs-tbl-new-btn" class="ipos5-prs-btn ipos5-prs-btn-primary">
                                <i class="fas fa-plus"></i><span>Buka Transfer Item</span>
                            </button>
                            <button type="button" id="prs-tbl-exp-xlsx" class="ipos5-prs-btn">
                                <i class="fas fa-file-excel text-emerald-700"></i><span>Export Semua (.xlsx)</span>
                            </button>
                            <button type="button" id="prs-tbl-exp-json" class="ipos5-prs-btn">
                                <i class="fas fa-save text-sky-700"></i><span>Simpan Semua (.json)</span>
                            </button>
                        </div>
                        <button type="button" id="prs-tbl-close-btn" class="ipos5-prs-btn">Tutup</button>
                    </div>
                    <div class="bg-white border border-[#C2D9CC] max-h-[280px] overflow-auto">
                        <table class="ipos5-prs-table w-full border-collapse">
                            <thead>
                                <tr>
                                    <th>No Transfer</th>
                                    <th>Tanggal</th>
                                    <th class="text-center">Asal &rarr; Tujuan</th>
                                    <th class="text-right">Total Qty</th>
                                    <th class="text-right">Nilai HPP</th>
                                    <th class="text-center">File Lokasi</th>
                                </tr>
                            </thead>
                            <tbody>${rowsHtml}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);

        backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeTransferBedaLokasiModal(); });
        document.getElementById('prs-tbl-close-x')?.addEventListener('click', closeTransferBedaLokasiModal);
        document.getElementById('prs-tbl-close-btn')?.addEventListener('click', closeTransferBedaLokasiModal);
        document.getElementById('prs-tbl-exp-xlsx')?.addEventListener('click', exportTransferExcel);
        document.getElementById('prs-tbl-exp-json')?.addEventListener('click', () => exportTransferJson(-1));
        document.getElementById('prs-tbl-new-btn')?.addEventListener('click', () => {
            closeTransferBedaLokasiModal();
            if (typeof global.switchPersediaanSubTab === 'function') global.switchPersediaanSubTab('item_transfer');
        });
        backdrop.querySelectorAll('[data-tbl-json]').forEach(btn => {
            btn.addEventListener('click', () => exportTransferJson(parseInt(btn.dataset.tblJson, 10)));
        });
        if (typeof global.renderDesktopRibbon === 'function') global.renderDesktopRibbon();
    }

    function render(subOpt, resetMode = false) {
        injectStyles();
        global.PersediaanStore?.ensurePersediaanState();
        const host = document.getElementById('persediaan-ipos5-host');
        if (!host) return;
        const requested = normalizeSub(subOpt || activeTab);
        const sub = requested === 'perbaikan_saldo' ? 'item_masuk' : requested;
        if (sub !== activeTab || resetMode) {
            uiState.mode = 'list';
            uiState.editIdx = -1;
            uiState.selectedRowIdx = -1;
        }
        activeTab = sub;

        const ribbonHtml = global.PersediaanRibbon ? global.PersediaanRibbon.render(requested) : '';
        const bodyHtml = uiState.mode === 'form' ? renderFormScreen(sub) : renderListScreen(sub);

        host.innerHTML = `<div class="ipos5-prs-root p-2 sm:p-3 space-y-2">${ribbonHtml}${bodyHtml}</div>`;
        bindEvents(host, sub);
        if (requested === 'perbaikan_saldo') {
            openPerbaikanSaldoModal();
        }
    }

    global.openPerbaikanSaldoModal = openPerbaikanSaldoModal;

    global.PersediaanModule = {
        normalizeSub,
        getSubMeta,
        openSubTab,
        render,
        applyPickedItemCode,
        openDocumentByRef,
        openPerbaikanSaldoModal,
        closePerbaikanSaldoModal,
        runPerbaikanSaldo,
        openSerialManajemenModal,
        closeSerialManajemenModal,
        openTransferBedaLokasiModal,
        closeTransferBedaLokasiModal,
        exportTransferExcel,
        exportTransferJson,
        exportPersediaanTransaksiExcel,
        openMasterExportImport
    };
})(window);
