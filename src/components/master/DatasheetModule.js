/**
 * DatasheetModule - Modul Ribbon Datasheet Edit Massal (Master Data)
 * Gaya desktop iPos 5.0 (#184C22 / #1E5C2A) dengan 4 Level Harga Jual,
 * Dirty Row Tracking (#FEF9C3), Export Excel (.xlsx), dan Import Excel (.xlsx/.csv)
 * dengan pencocokan Kode Item dan preview sebelum simpan.
 */
(function (global) {
    'use strict';

    const PANE_ID = 'mpane-datasheet';
    const IMPORT_MODAL_ID = 'ds-import-modal';
    const CONFIRM_MODAL_ID = 'ds-confirm-modal';
    const PAGE_SIZE = 50;

    const EXPORT_HEADERS = [
        'No.',
        'Kode Item',
        'Barcode',
        'Nama Item',
        'Satuan',
        'Harga Pokok',
        'Harga Jual 1',
        'Harga Jual 2',
        'Harga Jual 3',
        'Harga Jual 4',
        'Stok Min',
        'Rak',
        'Jenis / Kategori',
        'Merek',
        'Status Jual'
    ];

    const EXPORT_COLS = [
        { wch: 5 },
        { wch: 15 },
        { wch: 16 },
        { wch: 36 },
        { wch: 8 },
        { wch: 14 },
        { wch: 14 },
        { wch: 14 },
        { wch: 14 },
        { wch: 14 },
        { wch: 10 },
        { wch: 8 },
        { wch: 18 },
        { wch: 15 },
        { wch: 15 }
    ];

    const EDITABLE_COLS = [
        'code',
        'barcode',
        'name',
        'unit',
        'cost',
        'price1',
        'price2',
        'price3',
        'price4',
        'minStock',
        'rack',
        'category',
        'brand',
        'sellStatus'
    ];

    // Internal staging state
    let _rows = [];
    let _baselineMap = new Map(); // uid -> JSON snapshot string
    let _dirtyIds = new Set();    // uids with unsaved changes (edited or imported)
    let _newIds = new Set();      // uids added via Import Excel (not yet saved)
    let _uidCounter = 1;
    let _loadedVersion = -1;

    // Filter & pagination state
    let _filterKeyword = '';
    let _filterType = 'ALL';
    let _filterCategory = 'ALL';
    let _filterBrand = 'ALL';
    let _page = 1;
    let _activeCell = { uid: null, col: null };
    let _eventsBound = false;
    let _importParsed = []; // [{ action, raw, data, reason }]
    let _importFileName = '';

    // Helpers
    const esc = (v) => (typeof global.esc === 'function'
        ? global.esc(v)
        : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

    const toast = (msg, type = 'info') => {
        if (typeof global.showToast === 'function') global.showToast(msg, type);
    };

    function getState() {
        return global.appState || {};
    }

    function parseNum(v) {
        if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
        let t = String(v ?? '').replace(/rp/ig, '').replace(/[^\d.,-]/g, '').replace(/(?!^)-/g, '');
        if (!t) return 0;
        if (t.includes('.') && t.includes(',')) {
            t = t.replace(/\./g, '').replace(',', '.');
        } else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) {
            t = t.replace(/\./g, '');
        } else if (/^-?\d{1,3}(,\d{3})+$/.test(t)) {
            t = t.replace(/,/g, '');
        } else {
            t = t.replace(',', '.');
        }
        const n = Number(t);
        return Number.isFinite(n) ? n : 0;
    }

    function fmtNum(v) {
        const n = Number(v);
        if (!Number.isFinite(n)) return '0';
        return Math.round(n).toLocaleString('id-ID');
    }

    function parseLevelPrice(it, idx, fallback) {
        if (!it || !Array.isArray(it.levelPrices)) return fallback;
        const lv = it.levelPrices[idx];
        if (!lv) return fallback;
        if (typeof lv === 'number') return lv;
        const parsed = parseNum(lv.harga ?? lv.price ?? lv.value);
        return parsed > 0 ? parsed : fallback;
    }

    function normalizeSellStatus(raw) {
        const s = String(raw ?? '').trim().toLowerCase();
        if (!s) return 'aktif';
        if (s.includes('disc') || s.includes('tidak') || s === 'nonaktif' || s === 'non-aktif' || s === 'inactive' || s === '0') {
            return 'discontinue';
        }
        return 'aktif';
    }

    function sellStatusLabel(st) {
        return st === 'discontinue' ? 'Discontinue' : 'Masih dijual';
    }

    function normalizeItemType(raw) {
        const s = String(raw || 'INV').trim().toUpperCase();
        if (s === 'ASM' || s === 'RAKITAN') return 'ASM';
        if (s === 'NON-INV' || s === 'NONINV' || s === 'NON INVENTORY' || s === 'NON-INVENTORY') return 'NON-INV';
        if (s === 'SRV' || s === 'JASA' || s === 'SERVICE') return 'SRV';
        if (s === 'COST' || s === 'BIAYA') return 'COST';
        return 'INV';
    }

    function rowSnapshot(r) {
        return JSON.stringify({
            code: String(r.code || '').trim().toUpperCase(),
            barcode: String(r.barcode || '').trim(),
            name: String(r.name || '').trim(),
            unit: String(r.unit || 'PCS').trim().toUpperCase(),
            cost: Number(r.cost) || 0,
            price1: Number(r.price1) || 0,
            price2: Number(r.price2) || 0,
            price3: Number(r.price3) || 0,
            price4: Number(r.price4) || 0,
            minStock: Number(r.minStock) || 0,
            rack: String(r.rack || '').trim(),
            category: String(r.category || '').trim(),
            brand: String(r.brand || '').trim(),
            sellStatus: normalizeSellStatus(r.sellStatus)
        });
    }

    function itemToRow(it, srcIndex) {
        const cost = Number(it.cost) || 0;
        const price1 = Number(it.price) || 0;
        const price2 = (it.price2 !== undefined && it.price2 !== null && it.price2 !== '')
            ? Number(it.price2) || 0
            : (it.wholesalePrice !== undefined && it.wholesalePrice !== null && it.wholesalePrice !== '')
                ? Number(it.wholesalePrice) || 0
                : parseLevelPrice(it, 1, price1);
        const price3 = (it.price3 !== undefined && it.price3 !== null && it.price3 !== '')
            ? Number(it.price3) || 0
            : parseLevelPrice(it, 2, price2);
        const price4 = (it.price4 !== undefined && it.price4 !== null && it.price4 !== '')
            ? Number(it.price4) || 0
            : parseLevelPrice(it, 3, price3);

        const rawBarcode = (typeof global.normalizeBarcodeValue === 'function')
            ? (global.normalizeBarcodeValue(it.barcode) || '')
            : String(it.barcode || '');

        return {
            uid: `ds_${_uidCounter++}`,
            srcIndex,
            origCode: String(it.code || '').trim().toUpperCase(),
            itemType: normalizeItemType(it.itemType),
            code: String(it.code || '').trim().toUpperCase(),
            barcode: String(rawBarcode || '').trim(),
            name: String(it.name || '').trim(),
            unit: String(it.unit || 'PCS').trim().toUpperCase(),
            cost,
            price1,
            price2,
            price3,
            price4,
            minStock: it.minStock !== undefined && it.minStock !== null ? (Number(it.minStock) || 0) : 0,
            rack: String(it.rack || '').trim(),
            category: String(it.category || '').trim(),
            brand: String(it.brand || it.merek || '').trim(),
            sellStatus: normalizeSellStatus(it.sellStatus)
        };
    }

    function loadFromAppState(force = false) {
        const curVer = typeof global.appDataVersion === 'number' ? global.appDataVersion : 0;
        if (!force && _dirtyIds.size > 0) {
            return; // Jangan buang perubahan yang belum disimpan
        }
        if (!force && _rows.length > 0 && _loadedVersion === curVer) {
            return;
        }
        const items = Array.isArray(getState().items) ? getState().items : [];
        _rows = [];
        _baselineMap.clear();
        _dirtyIds.clear();
        _newIds.clear();
        items.forEach((it, idx) => {
            if (!it) return;
            const r = itemToRow(it, idx);
            _rows.push(r);
            _baselineMap.set(r.uid, rowSnapshot(r));
        });
        _loadedVersion = curVer;
    }

    function getUnitOptions() {
        const set = new Set(['PCS', 'DUS', 'PAK']);
        const st = getState();
        (st.units || []).forEach(u => {
            const c = String(typeof u === 'string' ? u : (u?.code || u?.name || '')).trim().toUpperCase();
            if (c) set.add(c);
        });
        _rows.forEach(r => {
            const c = String(r.unit || '').trim().toUpperCase();
            if (c) set.add(c);
        });
        return Array.from(set);
    }

    function getCategoryOptions() {
        const seen = new Map();
        const add = (raw) => {
            const v = String(raw || '').trim();
            if (!v) return;
            const k = v.toLowerCase();
            if (!seen.has(k)) seen.set(k, v);
        };
        const st = getState();
        (st.itemTypes || []).forEach(t => add(t?.name || t?.code));
        (st.categories || []).forEach(c => add(typeof c === 'string' ? c : (c?.name || c?.code)));
        (st.items || []).forEach(it => add(it?.category));
        _rows.forEach(r => add(r.category));
        return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'id'));
    }

    function getBrandOptions() {
        const seen = new Map();
        const add = (raw) => {
            const v = String(raw || '').trim();
            if (!v) return;
            const k = v.toLowerCase();
            if (!seen.has(k)) seen.set(k, v);
        };
        const st = getState();
        (st.brands || []).forEach(b => add(b?.name || b?.code));
        (st.items || []).forEach(it => add(it?.brand || it?.merek));
        _rows.forEach(r => add(r.brand));
        return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'id'));
    }

    function getFilteredRows() {
        const q = _filterKeyword.trim().toLowerCase();
        const type = _filterType;
        const cat = _filterCategory;
        const brand = _filterBrand;

        return _rows.filter(r => {
            if (type !== 'ALL' && normalizeItemType(r.itemType) !== type) return false;
            if (cat !== 'ALL' && String(r.category || '').trim().toLowerCase() !== cat.toLowerCase()) return false;
            if (brand !== 'ALL' && String(r.brand || '').trim().toLowerCase() !== brand.toLowerCase()) return false;
            if (q) {
                const hay = [r.code, r.barcode, r.name, r.category, r.brand, r.rack, r.unit]
                    .map(x => String(x || '').toLowerCase())
                    .join(' ');
                const words = q.split(/\s+/).filter(Boolean);
                for (const w of words) {
                    if (!hay.includes(w)) return false;
                }
            }
            return true;
        });
    }

    function buildSelectOptions(list, selectedVal, includeEmpty = false, emptyLabel = '') {
        const cur = String(selectedVal ?? '').trim();
        const hasCur = !cur || list.some(x => String(x).toLowerCase() === cur.toLowerCase());
        let html = includeEmpty ? `<option value="">${esc(emptyLabel)}</option>` : '';
        if (!hasCur && cur) {
            html += `<option value="${esc(cur)}" selected>${esc(cur)}</option>`;
        }
        for (const v of list) {
            const sel = String(v).toLowerCase() === cur.toLowerCase() ? 'selected' : '';
            html += `<option value="${esc(v)}" ${sel}>${esc(v)}</option>`;
        }
        return html;
    }

    function renderPane(forceReload = false) {
        const host = document.getElementById(PANE_ID);
        if (!host) return;
        loadFromAppState(forceReload);
        bindGlobalShortcutsOnce();

        const cats = getCategoryOptions();
        const brands = getBrandOptions();

        const catFilterOpts = `<option value="ALL">Semua Kategori</option>` +
            cats.map(c => `<option value="${esc(c)}" ${_filterCategory.toLowerCase() === c.toLowerCase() ? 'selected' : ''}>${esc(c)}</option>`).join('');
        const brandFilterOpts = `<option value="ALL">Semua Merek</option>` +
            brands.map(b => `<option value="${esc(b)}" ${_filterBrand.toLowerCase() === b.toLowerCase() ? 'selected' : ''}>${esc(b)}</option>`).join('');

        const radioOpt = (val, label) => `
            <label class="ipos5-ds-radio">
                <input type="radio" name="ds-tipe-filter" value="${val}" ${_filterType === val ? 'checked' : ''} onchange="DatasheetModule.setTypeFilter('${val}')">
                <span>${esc(label)}</span>
            </label>
        `;

        host.innerHTML = `
            <!-- PANEL FILTER & TOMBOL AKSI (ATAS) -->
            <div class="ipos5-ds-toolbar">
                <div class="ipos5-ds-filter-zone">
                    <!-- Baris 1 -->
                    <div class="ipos5-ds-frow">
                        <label class="ipos5-ds-flabel" for="ds-keyword-input">Kata Kunci :</label>
                        <div class="ipos5-ds-search-group">
                            <input type="text" id="ds-keyword-input" class="ipos5-ds-input-kw" value="${esc(_filterKeyword)}"
                                placeholder="Cari kode, barcode, nama, rak..." autocomplete="off"
                                oninput="DatasheetModule.setKeyword(this.value)"
                                onkeydown="if(event.key==='Enter'){event.preventDefault();DatasheetModule.applySearch();}">
                            <button type="button" class="ipos5-ds-icobtn" title="Cari Data [F2]" onclick="DatasheetModule.applySearch()">
                                <i class="fas fa-search"></i>
                            </button>
                            <button type="button" class="ipos5-ds-icobtn" title="Refresh & Muat Ulang Data" onclick="DatasheetModule.refresh()">
                                <i class="fas fa-sync-alt"></i>
                            </button>
                        </div>
                        <span class="ipos5-ds-flabel-inline">Tipe Item :</span>
                        <div class="ipos5-ds-radios">
                            ${radioOpt('ALL', 'Semua')}
                            ${radioOpt('INV', 'Barang')}
                            ${radioOpt('ASM', 'Rakitan')}
                            ${radioOpt('NON-INV', 'Non Inventory')}
                            ${radioOpt('SRV', 'Jasa')}
                        </div>
                    </div>
                    <!-- Baris 2 -->
                    <div class="ipos5-ds-frow">
                        <label class="ipos5-ds-flabel" for="ds-cat-filter">Jenis :</label>
                        <select id="ds-cat-filter" class="ipos5-ds-select-filter" onchange="DatasheetModule.setCategoryFilter(this.value)">
                            ${catFilterOpts}
                        </select>
                        <label class="ipos5-ds-flabel-inline" for="ds-brand-filter" style="margin-left:10px;">Merek :</label>
                        <select id="ds-brand-filter" class="ipos5-ds-select-filter" onchange="DatasheetModule.setBrandFilter(this.value)">
                            ${brandFilterOpts}
                        </select>
                        <span id="ds-dirty-pill" class="ipos5-ds-dirty-pill" style="display:none;"></span>
                    </div>
                </div>

                <!-- Zona Kanan: Tombol Aksi -->
                <div class="ipos5-ds-action-zone">
                    <button type="button" class="ipos5-ds-btn-save" id="ds-btn-save" onclick="DatasheetModule.save()" title="Simpan Semua Perubahan [F8]">
                        <i class="fas fa-save"></i>
                        <span>Simpan Perubahan (F8)</span>
                    </button>
                    <button type="button" class="ipos5-ds-btn-cancel" id="ds-btn-cancel" onclick="DatasheetModule.cancel()" title="Batalkan Perubahan Belum Disimpan [Esc]">
                        <i class="fas fa-undo"></i>
                        <span>Batal (Esc)</span>
                    </button>
                    <button type="button" class="ipos5-ds-btn-import" onclick="DatasheetModule.openImportModal()" title="Import Data Item dari Excel / CSV">
                        <i class="fas fa-file-upload"></i>
                        <span>Import Excel</span>
                    </button>
                    <button type="button" class="ipos5-ds-btn-export" onclick="DatasheetModule.exportExcel()" title="Export Data Sesuai Filter ke Excel">
                        <i class="fas fa-file-excel"></i>
                        <span>Export Excel</span>
                    </button>
                    <button type="button" class="ipos5-ds-btn-close" onclick="DatasheetModule.close()" title="Tutup Modul Datasheet">
                        <i class="fas fa-door-open"></i>
                        <span>Tutup</span>
                    </button>
                </div>
            </div>

            <!-- DATAGRID EDIT MASSAL (TENGAH - FULL WIDTH & SCROLLABLE) -->
            <div class="ipos5-ds-grid-wrap" id="ds-grid-wrap">
                <table class="ipos5-ds-grid" id="ds-table">
                    <colgroup>
                        <col style="width:36px;">
                        <col style="width:105px;">
                        <col style="width:115px;">
                        <col style="min-width:220px;">
                        <col style="width:65px;">
                        <col style="width:95px;">
                        <col style="width:95px;">
                        <col style="width:95px;">
                        <col style="width:95px;">
                        <col style="width:95px;">
                        <col style="width:65px;">
                        <col style="width:65px;">
                        <col style="width:115px;">
                        <col style="width:95px;">
                        <col style="width:95px;">
                    </colgroup>
                    <thead>
                        <tr>
                            <th class="center">No.</th>
                            <th class="left">Kode Item</th>
                            <th class="left">Barcode</th>
                            <th class="left">Nama Item</th>
                            <th class="center">Satuan</th>
                            <th class="right">Harga Pokok</th>
                            <th class="right">Harga Jual 1</th>
                            <th class="right">Harga Jual 2</th>
                            <th class="right">Harga Jual 3</th>
                            <th class="right">Harga Jual 4</th>
                            <th class="right">Stok Min</th>
                            <th class="left">Rak</th>
                            <th class="left">Jenis / Kategori</th>
                            <th class="left">Merek</th>
                            <th class="center">Status Jual</th>
                        </tr>
                    </thead>
                    <tbody id="ds-tbody"></tbody>
                </table>
            </div>

            <!-- FOOTER STATUS & PAGINATION (BAWAH - TINGGI 30px) -->
            <div class="ipos5-ds-footer" id="ds-footer">
                <div class="ipos5-ds-footer-left" id="ds-footer-left"></div>
                <div class="ipos5-ds-footer-right">
                    Petunjuk: Tekan Enter untuk pindah baris, [F8] Simpan, [Esc] Batal, [F2] Cari
                </div>
            </div>
        `;

        renderTableAndFooter();
    }

    function renderTableAndFooter() {
        const tbody = document.getElementById('ds-tbody');
        const footerLeft = document.getElementById('ds-footer-left');
        if (!tbody || !footerLeft) return;

        const filtered = getFilteredRows();
        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
        if (_page > totalPages) _page = totalPages;
        if (_page < 1) _page = 1;

        const startIdx = (total === 0) ? 0 : (_page - 1) * PAGE_SIZE;
        const endIdx = Math.min(total, startIdx + PAGE_SIZE);
        const pageRows = filtered.slice(startIdx, endIdx);

        const units = getUnitOptions();
        const cats = getCategoryOptions();
        const brands = getBrandOptions();

        if (!pageRows.length) {
            tbody.innerHTML = `
                <tr class="ds-empty-row">
                    <td colspan="15" style="text-align:center; padding:26px 12px; color:#6B7280; font-style:italic; background:#FFFFFF;">
                        Tidak ada item yang sesuai dengan filter aktif.
                    </td>
                </tr>
            `;
        } else {
            tbody.innerHTML = pageRows.map((r, i) => {
                const rowNo = startIdx + i + 1;
                const isDirty = _dirtyIds.has(r.uid);
                const isNew = _newIds.has(r.uid);
                const trCls = isDirty ? 'ds-dirty' : '';
                const actCls = (col) => (_activeCell.uid === r.uid && _activeCell.col === col) ? 'ds-cell-active' : '';
                const badgeTitle = isNew
                    ? 'Baris baru hasil Import Excel (belum disimpan)'
                    : (isDirty ? 'Baris berubah (belum disimpan)' : '');

                const unitOpts = buildSelectOptions(units, r.unit || 'PCS', false);
                const catOpts = buildSelectOptions(cats, r.category || '', true, '-');
                const brandOpts = buildSelectOptions(brands, r.brand || '', true, '-');

                return `
                    <tr data-uid="${esc(r.uid)}" class="${trCls}" title="${esc(badgeTitle)}">
                        <td class="ds-ro center">${rowNo}${isNew ? '<span class="ds-new-dot" title="Baru">*</span>' : ''}</td>
                        <td class="ds-cell ${actCls('code')}">
                            <input type="text" class="ds-inp left mono uppercase" data-uid="${esc(r.uid)}" data-col="code" value="${esc(r.code)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','code',false)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','code',false)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','code',false)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','code')">
                        </td>
                        <td class="ds-cell ${actCls('barcode')}">
                            <input type="text" class="ds-inp left mono" data-uid="${esc(r.uid)}" data-col="barcode" value="${esc(r.barcode)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','barcode',false)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','barcode',false)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','barcode',false)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','barcode')">
                        </td>
                        <td class="ds-cell ${actCls('name')}">
                            <input type="text" class="ds-inp left" data-uid="${esc(r.uid)}" data-col="name" value="${esc(r.name)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','name',false)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','name',false)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','name',false)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','name')">
                        </td>
                        <td class="ds-cell ${actCls('unit')}">
                            <select class="ds-sel center" data-uid="${esc(r.uid)}" data-col="unit"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','unit',false)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','unit',false)"
                                onchange="DatasheetModule.onCellInput(this,'${esc(r.uid)}','unit',false)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','unit')">${unitOpts}</select>
                        </td>
                        <td class="ds-cell ${actCls('cost')}">
                            <input type="text" inputmode="numeric" class="ds-inp right mono" data-uid="${esc(r.uid)}" data-col="cost" value="${fmtNum(r.cost)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','cost',true)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','cost',true)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','cost',true)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','cost')">
                        </td>
                        <td class="ds-cell ${actCls('price1')}">
                            <input type="text" inputmode="numeric" class="ds-inp right mono" data-uid="${esc(r.uid)}" data-col="price1" value="${fmtNum(r.price1)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','price1',true)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','price1',true)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','price1',true)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','price1')">
                        </td>
                        <td class="ds-cell ${actCls('price2')}">
                            <input type="text" inputmode="numeric" class="ds-inp right mono" data-uid="${esc(r.uid)}" data-col="price2" value="${fmtNum(r.price2)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','price2',true)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','price2',true)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','price2',true)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','price2')">
                        </td>
                        <td class="ds-cell ${actCls('price3')}">
                            <input type="text" inputmode="numeric" class="ds-inp right mono" data-uid="${esc(r.uid)}" data-col="price3" value="${fmtNum(r.price3)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','price3',true)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','price3',true)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','price3',true)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','price3')">
                        </td>
                        <td class="ds-cell ${actCls('price4')}">
                            <input type="text" inputmode="numeric" class="ds-inp right mono" data-uid="${esc(r.uid)}" data-col="price4" value="${fmtNum(r.price4)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','price4',true)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','price4',true)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','price4',true)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','price4')">
                        </td>
                        <td class="ds-cell ${actCls('minStock')}">
                            <input type="text" inputmode="numeric" class="ds-inp right mono" data-uid="${esc(r.uid)}" data-col="minStock" value="${fmtNum(r.minStock)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','minStock',true)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','minStock',true)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','minStock',true)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','minStock')">
                        </td>
                        <td class="ds-cell ${actCls('rack')}">
                            <input type="text" class="ds-inp left" data-uid="${esc(r.uid)}" data-col="rack" value="${esc(r.rack)}"
                                autocomplete="off"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','rack',false)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','rack',false)"
                                oninput="DatasheetModule.onCellInput(this,'${esc(r.uid)}','rack',false)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','rack')">
                        </td>
                        <td class="ds-cell ${actCls('category')}">
                            <select class="ds-sel left" data-uid="${esc(r.uid)}" data-col="category"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','category',false)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','category',false)"
                                onchange="DatasheetModule.onCellInput(this,'${esc(r.uid)}','category',false)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','category')">${catOpts}</select>
                        </td>
                        <td class="ds-cell ${actCls('brand')}">
                            <select class="ds-sel left" data-uid="${esc(r.uid)}" data-col="brand"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','brand',false)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','brand',false)"
                                onchange="DatasheetModule.onCellInput(this,'${esc(r.uid)}','brand',false)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','brand')">${brandOpts}</select>
                        </td>
                        <td class="ds-cell ${actCls('sellStatus')}">
                            <select class="ds-sel center" data-uid="${esc(r.uid)}" data-col="sellStatus"
                                onfocus="DatasheetModule.onCellFocus(this,'${esc(r.uid)}','sellStatus',false)"
                                onblur="DatasheetModule.onCellBlur(this,'${esc(r.uid)}','sellStatus',false)"
                                onchange="DatasheetModule.onCellInput(this,'${esc(r.uid)}','sellStatus',false)"
                                onkeydown="DatasheetModule.onCellKeydown(event,'${esc(r.uid)}','sellStatus')">
                                <option value="aktif" ${r.sellStatus !== 'discontinue' ? 'selected' : ''}>Masih dijual</option>
                                <option value="discontinue" ${r.sellStatus === 'discontinue' ? 'selected' : ''}>Discontinue</option>
                            </select>
                        </td>
                    </tr>
                `;
            }).join('');
        }

        // Pagination buttons (windowed max 7 page numbers)
        let pgBtns = '';
        const makePgBtn = (label, targetPage, disabled, active = false, title = '') =>
            `<button type="button" class="ipos5-ds-pgbtn${active ? ' active' : ''}" ${disabled ? 'disabled' : ''} title="${esc(title)}" onclick="DatasheetModule.goToPage(${targetPage})">${esc(label)}</button>`;

        pgBtns += makePgBtn('<<', 1, _page <= 1, false, 'Halaman Pertama');
        pgBtns += makePgBtn('<', _page - 1, _page <= 1, false, 'Halaman Sebelumnya');

        let pStart = Math.max(1, _page - 2);
        let pEnd = Math.min(totalPages, pStart + 4);
        pStart = Math.max(1, pEnd - 4);
        for (let p = pStart; p <= pEnd; p++) {
            pgBtns += makePgBtn(String(p), p, false, p === _page, `Halaman ${p}`);
        }

        pgBtns += makePgBtn('>', _page + 1, _page >= totalPages, false, 'Halaman Berikutnya');
        pgBtns += makePgBtn('>>', totalPages, _page >= totalPages, false, 'Halaman Terakhir');

        const rangeText = total === 0
            ? 'Menampilkan baris 0'
            : `Menampilkan baris ${startIdx + 1} s/d ${endIdx}`;

        footerLeft.innerHTML = `
            <span>Total Data: <b>${total}</b> Item</span>
            <span class="ipos5-ds-fsep">|</span>
            <span>${rangeText}</span>
            <span class="ipos5-ds-fsep">|</span>
            <span>Halaman <b>${_page}</b> / <b>${totalPages}</b></span>
            <span class="ipos5-ds-pgwrap">${pgBtns}</span>
        `;

        syncDirtyIndicator();
    }

    function syncDirtyIndicator() {
        const pill = document.getElementById('ds-dirty-pill');
        const saveBtn = document.getElementById('ds-btn-save');
        const count = _dirtyIds.size;
        if (pill) {
            if (count > 0) {
                const newCount = _newIds.size;
                pill.style.display = 'inline-flex';
                pill.textContent = newCount > 0
                    ? `${count} baris belum disimpan (${newCount} baru)`
                    : `${count} baris belum disimpan`;
            } else {
                pill.style.display = 'none';
                pill.textContent = '';
            }
        }
        if (saveBtn) {
            saveBtn.classList.toggle('has-dirty', count > 0);
        }
    }

    function findRow(uid) {
        return _rows.find(r => r.uid === uid) || null;
    }

    function updateRowDirtyState(row) {
        if (!row) return;
        const isNew = _newIds.has(row.uid);
        const baseline = _baselineMap.get(row.uid);
        const dirty = isNew || (baseline !== rowSnapshot(row));
        if (dirty) _dirtyIds.add(row.uid);
        else _dirtyIds.delete(row.uid);

        const tr = document.querySelector(`#ds-tbody tr[data-uid="${CSS.escape ? CSS.escape(row.uid) : row.uid}"]`);
        if (tr) {
            tr.classList.toggle('ds-dirty', dirty);
            tr.title = isNew
                ? 'Baris baru hasil Import Excel (belum disimpan)'
                : (dirty ? 'Baris berubah (belum disimpan)' : '');
        }
        syncDirtyIndicator();
    }

    function onCellFocus(el, uid, col, isNumeric) {
        _activeCell = { uid, col };
        document.querySelectorAll('#ds-tbody td.ds-cell-active').forEach(td => td.classList.remove('ds-cell-active'));
        el.closest('td')?.classList.add('ds-cell-active');
        if (isNumeric) {
            const row = findRow(uid);
            const rawNum = row ? (Number(row[col]) || 0) : parseNum(el.value);
            el.value = rawNum === 0 ? '0' : String(rawNum);
            requestAnimationFrame(() => {
                try { el.select(); } catch (_) {}
            });
        }
    }

    function onCellBlur(el, uid, col, isNumeric) {
        el.closest('td')?.classList.remove('ds-cell-active');
        const row = findRow(uid);
        if (!row) return;
        if (isNumeric) {
            const num = Math.max(0, parseNum(el.value));
            row[col] = num;
            el.value = fmtNum(num);
        } else if (col === 'code') {
            const clean = String(el.value || '').trim().toUpperCase();
            row.code = clean;
            el.value = clean;
        } else {
            row[col] = String(el.value ?? '').trim();
        }
        updateRowDirtyState(row);
    }

    function onCellInput(el, uid, col, isNumeric) {
        const row = findRow(uid);
        if (!row) return;
        if (isNumeric) {
            row[col] = Math.max(0, parseNum(el.value));
        } else if (col === 'code') {
            row.code = String(el.value || '').toUpperCase();
        } else {
            row[col] = String(el.value ?? '');
        }
        updateRowDirtyState(row);
    }

    function onCellKeydown(e, uid, col) {
        if (e.key === 'Enter') {
            e.preventDefault();
            const tr = e.target.closest('tr');
            if (!tr) return;
            const nextTr = tr.nextElementSibling;
            if (nextTr && nextTr.dataset && nextTr.dataset.uid) {
                const target = nextTr.querySelector(`[data-col="${col}"]`);
                if (target) {
                    target.focus();
                    return;
                }
            }
            // Jika di baris terakhir halaman dan masih ada halaman berikutnya
            const totalPages = Math.max(1, Math.ceil(getFilteredRows().length / PAGE_SIZE));
            if (_page < totalPages) {
                _page += 1;
                renderTableAndFooter();
                const firstRow = document.querySelector('#ds-tbody tr[data-uid]');
                const target = firstRow?.querySelector(`[data-col="${col}"]`);
                if (target) target.focus();
            }
            return;
        }
        if (e.key === 'ArrowDown' && e.target.tagName === 'INPUT') {
            const nextTr = e.target.closest('tr')?.nextElementSibling;
            const target = nextTr?.querySelector(`[data-col="${col}"]`);
            if (target) {
                e.preventDefault();
                target.focus();
            }
            return;
        }
        if (e.key === 'ArrowUp' && e.target.tagName === 'INPUT') {
            const prevTr = e.target.closest('tr')?.previousElementSibling;
            const target = prevTr?.querySelector(`[data-col="${col}"]`);
            if (target) {
                e.preventDefault();
                target.focus();
            }
        }
    }

    // Filter handlers
    function setKeyword(val) {
        _filterKeyword = String(val || '');
        _page = 1;
        renderTableAndFooter();
    }

    function applySearch() {
        const el = document.getElementById('ds-keyword-input');
        if (el) _filterKeyword = el.value;
        _page = 1;
        renderTableAndFooter();
    }

    function setTypeFilter(val) {
        _filterType = val || 'ALL';
        _page = 1;
        renderTableAndFooter();
    }

    function setCategoryFilter(val) {
        _filterCategory = val || 'ALL';
        _page = 1;
        renderTableAndFooter();
    }

    function setBrandFilter(val) {
        _filterBrand = val || 'ALL';
        _page = 1;
        renderTableAndFooter();
    }

    function goToPage(p) {
        const totalPages = Math.max(1, Math.ceil(getFilteredRows().length / PAGE_SIZE));
        _page = Math.max(1, Math.min(totalPages, Number(p) || 1));
        renderTableAndFooter();
        const wrap = document.getElementById('ds-grid-wrap');
        if (wrap) wrap.scrollTop = 0;
    }

    function refresh() {
        if (_dirtyIds.size > 0) {
            showConfirmModal(
                'Ada Perubahan Belum Disimpan',
                `Terdapat ${_dirtyIds.size} baris berubah/hasil import yang belum disimpan. Muat ulang data akan membuang perubahan tersebut.`,
                [
                    { label: 'Muat Ulang (Buang)', cls: 'ipos5-ds-btn-close', action: () => { _dirtyIds.clear(); _newIds.clear(); renderPane(true); toast('Data Datasheet dimuat ulang.', 'info'); } },
                    { label: 'Batal', cls: 'ipos5-ds-btn-cancel', action: () => {} }
                ]
            );
            return;
        }
        renderPane(true);
        toast('Data Datasheet berhasil diperbarui.', 'info');
    }

    function buildLevelPrices(existingLevels, row) {
        const cost = Number(row.cost) || 0;
        const marginPct = (p) => {
            if (!cost || cost <= 0) return '0,00';
            return (((p - cost) / cost) * 100).toFixed(2).replace('.', ',');
        };
        const fmtIpos = (n) => (typeof global.ipos5FmtNum === 'function')
            ? global.ipos5FmtNum(n)
            : (Number(n) || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        const defaults = [
            { name: 'Level 1 (Umum)', p: row.price1 },
            { name: 'Level 2 (Member)', p: row.price2 },
            { name: 'Level 3 (Grosir)', p: row.price3 },
            { name: 'Level 4 (Partai)', p: row.price4 }
        ];
        const prev = Array.isArray(existingLevels) ? existingLevels : [];
        return defaults.map((d, i) => ({
            name: (prev[i] && prev[i].name) ? prev[i].name : d.name,
            margin: marginPct(d.p),
            harga: fmtIpos(d.p)
        }));
    }

    async function save() {
        if (_dirtyIds.size === 0) {
            toast('Tidak ada perubahan untuk disimpan.', 'info');
            return false;
        }

        // Pastikan input aktif di-commit
        const activeEl = document.activeElement;
        if (activeEl && activeEl.closest('#ds-tbody')) {
            activeEl.blur();
        }

        // Validasi kode kosong & duplikat
        const seenCodes = new Map();
        for (let i = 0; i < _rows.length; i++) {
            const r = _rows[i];
            const code = String(r.code || '').trim().toUpperCase();
            if (!code) {
                toast(`Baris dengan nama "${r.name || '-'}" memiliki Kode Item kosong.`, 'warning');
                focusRow(r.uid, 'code');
                return false;
            }
            if (seenCodes.has(code)) {
                toast(`Kode Item duplikat ditemukan: "${code}". Pastikan setiap Kode Item unik.`, 'warning');
                focusRow(r.uid, 'code');
                return false;
            }
            seenCodes.set(code, r.uid);
        }

        const st = getState();
        if (!Array.isArray(st.items)) st.items = [];

        let updatedCount = 0;
        let addedCount = 0;

        for (const r of _rows) {
            if (!_dirtyIds.has(r.uid)) continue;
            const cleanCode = String(r.code || '').trim().toUpperCase();
            const isNew = _newIds.has(r.uid);

            if (!isNew) {
                let target = null;
                if (typeof r.srcIndex === 'number' && st.items[r.srcIndex]) {
                    const cand = st.items[r.srcIndex];
                    if (String(cand.code || '').trim().toUpperCase() === r.origCode) {
                        target = cand;
                    }
                }
                if (!target) {
                    target = st.items.find(it => it && String(it.code || '').trim().toUpperCase() === r.origCode) || null;
                }
                if (target) {
                    target.code = cleanCode;
                    target.barcode = String(r.barcode || '').trim() || null;
                    target.name = String(r.name || '').trim() || cleanCode;
                    target.unit = String(r.unit || 'PCS').trim().toUpperCase();
                    target.cost = Number(r.cost) || 0;
                    target.price = Number(r.price1) || 0;
                    target.wholesalePrice = Number(r.price2) || 0;
                    target.price2 = Number(r.price2) || 0;
                    target.price3 = Number(r.price3) || 0;
                    target.price4 = Number(r.price4) || 0;
                    target.levelPrices = buildLevelPrices(target.levelPrices, r);
                    target.minStock = Number(r.minStock) || 0;
                    target.rack = String(r.rack || '').trim();
                    target.category = String(r.category || '').trim();
                    target.brand = String(r.brand || '').trim();
                    if ('merek' in target) target.merek = target.brand;
                    target.sellStatus = normalizeSellStatus(r.sellStatus);
                    if (target.itemType) target.itemType = normalizeItemType(r.itemType);
                    updatedCount++;
                    continue;
                }
            }

            // Item baru hasil import (atau tidak ditemukan di state lama)
            st.items.push({
                code: cleanCode,
                barcode: String(r.barcode || '').trim() || null,
                name: String(r.name || '').trim() || cleanCode,
                itemType: normalizeItemType(r.itemType),
                category: String(r.category || '').trim() || 'Umum',
                brand: String(r.brand || '').trim(),
                rack: String(r.rack || '').trim(),
                department: 'UTM',
                hppSystem: 'FIFO',
                taxInclude: 0,
                sellStatus: normalizeSellStatus(r.sellStatus),
                isSerial: false,
                isConsignment: false,
                unit: String(r.unit || 'PCS').trim().toUpperCase(),
                stock: 0,
                cost: Number(r.cost) || 0,
                price: Number(r.price1) || 0,
                wholesalePrice: Number(r.price2) || 0,
                price2: Number(r.price2) || 0,
                price3: Number(r.price3) || 0,
                price4: Number(r.price4) || 0,
                minStock: Number(r.minStock) || 0,
                levelPrices: buildLevelPrices([], r),
                priceMode: 'level',
                unitConversions: [],
                priceTiers: [],
                priceDiscounts: []
            });
            addedCount++;
        }

        // Pastikan kategori, merek, satuan baru ikut terdaftar
        ensureRefEntriesSaved();

        if (typeof global.saveAppState === 'function') {
            await global.saveAppState();
        }
        if (typeof global.populateMasterCategoryRangeFilters === 'function') {
            global.populateMasterCategoryRangeFilters();
        }
        if (typeof global.renderMasterItemsTable === 'function') {
            global.renderMasterItemsTable();
        }
        if (typeof global.renderPriceList === 'function') {
            try { global.renderPriceList(); } catch (_) {}
        }

        _dirtyIds.clear();
        _newIds.clear();
        renderPane(true);

        const parts = [];
        if (updatedCount > 0) parts.push(`${updatedCount} diperbarui`);
        if (addedCount > 0) parts.push(`${addedCount} ditambahkan`);
        toast(`Perubahan Datasheet tersimpan (${parts.join(', ') || 'sukses'}).`, 'success');
        return true;
    }

    function ensureRefEntriesSaved() {
        const st = getState();
        if (!Array.isArray(st.units)) st.units = [];
        if (!Array.isArray(st.brands)) st.brands = [];
        const unitSet = new Set(st.units.map(u => String(typeof u === 'string' ? u : (u?.code || '')).trim().toUpperCase()));
        const brandSet = new Set(st.brands.map(b => String(b?.name || b?.code || '').trim().toLowerCase()));

        _rows.forEach(r => {
            if (!_dirtyIds.has(r.uid)) return;
            const u = String(r.unit || '').trim().toUpperCase();
            if (u && !unitSet.has(u)) {
                st.units.push({ code: u, name: u, note: 'Dari Datasheet' });
                unitSet.add(u);
            }
            const b = String(r.brand || '').trim();
            if (b && !brandSet.has(b.toLowerCase())) {
                const code = b.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'MRK';
                st.brands.push({ code, name: b, note: 'Dari Datasheet' });
                brandSet.add(b.toLowerCase());
            }
        });
    }

    function focusRow(uid, col = 'code') {
        const filtered = getFilteredRows();
        const idx = filtered.findIndex(r => r.uid === uid);
        if (idx >= 0) {
            _page = Math.floor(idx / PAGE_SIZE) + 1;
            renderTableAndFooter();
            requestAnimationFrame(() => {
                const el = document.querySelector(`#ds-tbody [data-uid="${CSS.escape ? CSS.escape(uid) : uid}"][data-col="${col}"]`);
                if (el) {
                    el.focus();
                    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
                }
            });
        }
    }

    function cancel() {
        if (_dirtyIds.size === 0) {
            toast('Tidak ada perubahan yang perlu dibatalkan.', 'info');
            return;
        }
        const n = _dirtyIds.size;
        _dirtyIds.clear();
        _newIds.clear();
        renderPane(true);
        toast(`${n} baris perubahan dibatalkan dan dikembalikan ke data tersimpan.`, 'info');
    }

    function close() {
        if (_dirtyIds.size > 0) {
            showConfirmModal(
                'Perubahan Belum Disimpan',
                `Terdapat ${_dirtyIds.size} baris berubah yang belum disimpan. Pilih tindakan sebelum menutup Datasheet.`,
                [
                    {
                        label: 'Simpan & Tutup',
                        cls: 'ipos5-ds-btn-save',
                        action: async () => {
                            const ok = await save();
                            if (ok && typeof global.masterItemCloseView === 'function') global.masterItemCloseView();
                        }
                    },
                    {
                        label: 'Buang & Tutup',
                        cls: 'ipos5-ds-btn-close',
                        action: () => {
                            _dirtyIds.clear();
                            _newIds.clear();
                            if (typeof global.masterItemCloseView === 'function') global.masterItemCloseView();
                        }
                    },
                    { label: 'Batal', cls: 'ipos5-ds-btn-cancel', action: () => {} }
                ]
            );
            return;
        }
        if (typeof global.masterItemCloseView === 'function') {
            global.masterItemCloseView();
        } else if (typeof global.closeActiveTab === 'function') {
            global.closeActiveTab();
        }
    }

    // ==================== EXPORT EXCEL ====================
    function exportExcel() {
        const list = getFilteredRows();
        if (!list.length) {
            toast('Tidak ada data yang cocok dengan filter untuk diekspor.', 'warning');
            return;
        }
        const dataRows = list.map((r, i) => [
            i + 1,
            r.code || '',
            r.barcode || '',
            r.name || '',
            r.unit || 'PCS',
            Number(r.cost) || 0,
            Number(r.price1) || 0,
            Number(r.price2) || 0,
            Number(r.price3) || 0,
            Number(r.price4) || 0,
            Number(r.minStock) || 0,
            r.rack || '',
            r.category || '',
            r.brand || '',
            sellStatusLabel(r.sellStatus)
        ]);
        const stamp = new Date().toISOString().slice(0, 10);

        if (typeof global.XLSX !== 'undefined') {
            const aoa = [EXPORT_HEADERS, ...dataRows];
            const wb = global.XLSX.utils.book_new();
            const ws = global.XLSX.utils.aoa_to_sheet(aoa);
            ws['!cols'] = EXPORT_COLS;
            global.XLSX.utils.book_append_sheet(wb, ws, 'Datasheet Item');
            global.XLSX.writeFile(wb, `Datasheet_Item_${stamp}.xlsx`);
            toast(`${list.length} item berhasil diekspor ke Excel (.xlsx).`, 'success');
            return;
        }

        // Fallback CSV jika library SheetJS belum termuat
        const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = [EXPORT_HEADERS.map(csvCell).join(','), ...dataRows.map(r => r.map(csvCell).join(','))].join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Datasheet_Item_${stamp}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast(`${list.length} item berhasil diekspor ke CSV.`, 'success');
    }

    function downloadTemplate() {
        const samples = [
            [1, 'BRG-CONTOH-01', '8991002101015', 'Indomie Goreng Spesial 85g', 'PCS', 2800, 3500, 3300, 3150, 3000, 10, 'A1', 'Makanan', 'Indofood', 'Masih dijual'],
            [2, 'VCR-CONTOH-02', '', 'Voucher Telkomsel 3GB 5 Hari', 'PCS', 11500, 14000, 13000, 12500, 12000, 5, 'R2', 'Voucher Fisik', 'Telkomsel', 'Masih dijual']
        ];

        if (typeof global.XLSX !== 'undefined') {
            const aoa = [EXPORT_HEADERS, ...samples];
            const wb = global.XLSX.utils.book_new();
            const ws = global.XLSX.utils.aoa_to_sheet(aoa);
            ws['!cols'] = EXPORT_COLS;
            global.XLSX.utils.book_append_sheet(wb, ws, 'Template Datasheet');
            global.XLSX.writeFile(wb, 'Template_Datasheet_Item_4Harga.xlsx');
            toast('Template Excel (4 level harga) berhasil diunduh.', 'success');
            return;
        }

        const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = [EXPORT_HEADERS.map(csvCell).join(','), ...samples.map(r => r.map(csvCell).join(','))].join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Template_Datasheet_Item_4Harga.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast('Template CSV (4 level harga) berhasil diunduh.', 'success');
    }

    // ==================== IMPORT EXCEL MODAL ====================
    function mapHeaderKey(rawHeader) {
        const k = String(rawHeader ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!k) return null;
        if (k === 'no' || k === 'nomor' || k === 'idx') return null;
        if (['kodeitem', 'kode', 'kodebarang', 'kditem', 'kdbarang', 'code', 'sku', 'plu'].includes(k)) return 'code';
        if (['barcode', 'kodebarcode', 'nobarcode', 'ean', 'ean13', 'upc'].includes(k)) return 'barcode';
        if (['namaitem', 'nama', 'namabarang', 'namaproduk', 'item', 'barang', 'name', 'produk', 'uraian'].includes(k)) return 'name';
        if (['satuan', 'sat', 'unit', 'uom'].includes(k)) return 'unit';
        if (['hargapokok', 'hpp', 'hargabeli', 'hargamodal', 'modal', 'cost'].includes(k)) return 'cost';
        if (['hargajual1', 'hargajual', 'hargaumum', 'hargaeceran', 'hargajualumum', 'hargajualeceran', 'price1', 'price', 'hj1'].includes(k)) return 'price1';
        if (['hargajual2', 'hargagrosir', 'hargajualgrosir', 'hargamember', 'hargareseller', 'wholesale', 'price2', 'hj2'].includes(k)) return 'price2';
        if (['hargajual3', 'hargaagen', 'price3', 'hj3'].includes(k)) return 'price3';
        if (['hargajual4', 'hargapartai', 'hargaspesial', 'price4', 'hj4'].includes(k)) return 'price4';
        if (['stokmin', 'minstock', 'stokminimum', 'minimumstok', 'stockmin'].includes(k)) return 'minStock';
        if (['rak', 'rack', 'lokasi', 'lokasirak'].includes(k)) return 'rack';
        if (['jeniskategori', 'jenis', 'kategori', 'category', 'kategoribarang'].includes(k)) return 'category';
        if (['merek', 'merk', 'brand'].includes(k)) return 'brand';
        if (['statusjual', 'status', 'sellstatus'].includes(k)) return 'sellStatus';
        return null;
    }

    function openImportModal() {
        _importParsed = [];
        _importFileName = '';
        let modal = document.getElementById(IMPORT_MODAL_ID);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = IMPORT_MODAL_ID;
            modal.className = 'ipos5-ds-modal-backdrop hidden';
            modal.addEventListener('click', (e) => {
                if (e.target === modal) closeImportModal();
            });
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="ipos5-ds-modal">
                <div class="ipos5-ds-modal-hdr">
                    <div class="ipos5-ds-modal-title">
                        <i class="fas fa-file-excel"></i>
                        <span>Import Excel / CSV ke Datasheet (4 Level Harga)</span>
                    </div>
                    <button type="button" class="ipos5-ds-modal-x" onclick="DatasheetModule.closeImportModal()" aria-label="Tutup">&times;</button>
                </div>
                <div class="ipos5-ds-modal-body">
                    <div class="ipos5-ds-import-top">
                        <div class="ipos5-ds-dropzone" id="ds-import-dropzone"
                            onclick="document.getElementById('ds-import-file').click()"
                            ondragover="event.preventDefault();this.classList.add('dragover')"
                            ondragleave="this.classList.remove('dragover')"
                            ondrop="DatasheetModule.handleImportDrop(event)">
                            <i class="fas fa-cloud-upload-alt" style="font-size:24px;color:#1E40AF;"></i>
                            <div style="font-weight:700;color:#1F2937;">Pilih file Excel (.xlsx, .xls) atau CSV (.csv)</div>
                            <div id="ds-import-filename" style="font-size:10px;color:#6B7280;">Klik di sini atau tarik & lepas file ke area ini</div>
                            <input type="file" id="ds-import-file" accept=".csv,.xlsx,.xls" style="display:none;" onchange="DatasheetModule.handleImportFile(this.files && this.files[0])">
                        </div>
                        <div class="ipos5-ds-import-side">
                            <div style="font-size:10.5px;color:#374151;line-height:1.45;">
                                <b>Aturan Pencocokan:</b><br>
                                &bull; Dicocokkan berdasarkan <b>Kode Item</b>.<br>
                                &bull; Kode sudah ada &rarr; data &amp; 4 level harga diperbarui.<br>
                                &bull; Kode baru &rarr; ditambahkan sebagai baris baru.<br>
                                &bull; Semua baris hasil import ditandai <span style="background:#FEF9C3;padding:0 4px;border:1px solid #FDE047;">kuning tipis</span> agar dicek sebelum klik <b>Simpan Perubahan (F8)</b>.
                            </div>
                            <button type="button" class="ipos5-ds-btn-export" style="width:100%;height:28px;" onclick="DatasheetModule.downloadTemplate()">
                                <i class="fas fa-download"></i>
                                <span>Download Template Excel</span>
                            </button>
                        </div>
                    </div>

                    <div id="ds-import-summary" class="ipos5-ds-import-summary" style="display:none;"></div>

                    <div class="ipos5-ds-import-preview-wrap" id="ds-import-preview-wrap">
                        <div style="padding:22px;text-align:center;color:#6B7280;font-style:italic;">
                            Belum ada file dipilih. Silakan pilih file Excel/CSV untuk melihat preview data.
                        </div>
                    </div>
                </div>
                <div class="ipos5-ds-modal-ftr">
                    <span style="font-size:10px;color:#6B7280;">Data belum disimpan permanen sebelum Anda menekan Simpan Perubahan (F8)</span>
                    <div style="display:flex;gap:6px;">
                        <button type="button" class="ipos5-ds-btn-import" id="ds-btn-process-import" disabled onclick="DatasheetModule.processImport()">
                            <i class="fas fa-check"></i>
                            <span>Proses Import</span>
                        </button>
                        <button type="button" class="ipos5-ds-btn-cancel" onclick="DatasheetModule.closeImportModal()">
                            <span>Batal</span>
                        </button>
                    </div>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
    }

    function closeImportModal() {
        const modal = document.getElementById(IMPORT_MODAL_ID);
        if (modal) modal.classList.add('hidden');
        _importParsed = [];
    }

    function handleImportDrop(ev) {
        ev.preventDefault();
        ev.currentTarget?.classList.remove('dragover');
        const file = ev.dataTransfer?.files?.[0];
        if (file) handleImportFile(file);
    }

    function parseCsvFallback(text) {
        const rows = [];
        let cur = '';
        let row = [];
        let inQuotes = false;
        const firstLine = text.split(/\r?\n/)[0] || '';
        const delim = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (ch === '"') {
                if (inQuotes && text[i + 1] === '"') {
                    cur += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (ch === delim && !inQuotes) {
                row.push(cur);
                cur = '';
            } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
                if (ch === '\r' && text[i + 1] === '\n') i++;
                row.push(cur);
                cur = '';
                if (row.some(c => String(c).trim() !== '')) rows.push(row);
                row = [];
            } else {
                cur += ch;
            }
        }
        row.push(cur);
        if (row.some(c => String(c).trim() !== '')) rows.push(row);
        return rows;
    }

    function handleImportFile(file) {
        if (!file) return;
        _importFileName = file.name || 'file';
        const fnEl = document.getElementById('ds-import-filename');
        if (fnEl) fnEl.textContent = `File terpilih: ${_importFileName}`;

        const reader = new FileReader();
        const isCsv = /\.csv$/i.test(_importFileName);

        reader.onload = (ev) => {
            try {
                let aoa = [];
                if (typeof global.XLSX !== 'undefined') {
                    const wb = global.XLSX.read(ev.target.result, { type: isCsv ? 'string' : 'array' });
                    const sheetName = wb.SheetNames[0];
                    const ws = wb.Sheets[sheetName];
                    aoa = global.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
                } else if (isCsv) {
                    aoa = parseCsvFallback(String(ev.target.result || ''));
                } else {
                    toast('Library pembaca Excel (SheetJS) belum termuat. Gunakan format CSV.', 'warning');
                    return;
                }
                buildImportPreview(aoa);
            } catch (err) {
                toast(`Gagal membaca file: ${err?.message || 'format tidak dikenali'}`, 'error');
            }
        };

        if (isCsv) reader.readAsText(file, 'utf-8');
        else reader.readAsArrayBuffer(file);
    }

    function buildImportPreview(aoa) {
        const cleanRows = (aoa || []).filter(r => Array.isArray(r) && r.some(c => String(c ?? '').trim() !== ''));
        if (cleanRows.length < 2) {
            toast('File tidak memiliki baris data (minimal 1 header + 1 baris data).', 'warning');
            _importParsed = [];
            renderImportPreviewUI();
            return;
        }

        // Cari baris header (yang memuat minimal 'code' atau 'name')
        let headerRowIdx = 0;
        let colMap = {};
        for (let i = 0; i < Math.min(5, cleanRows.length); i++) {
            const candidate = {};
            cleanRows[i].forEach((cell, cIdx) => {
                const key = mapHeaderKey(cell);
                if (key && !(key in candidate)) candidate[key] = cIdx;
            });
            if ('code' in candidate) {
                headerRowIdx = i;
                colMap = candidate;
                break;
            }
        }

        if (!('code' in colMap)) {
            toast('Kolom "Kode Item" tidak ditemukan pada file. Unduh Template Excel untuk format yang benar.', 'warning');
            _importParsed = [];
            renderImportPreviewUI();
            return;
        }

        const existingMap = new Map();
        _rows.forEach(r => {
            const k = String(r.code || '').trim().toUpperCase();
            if (k) existingMap.set(k, r);
        });

        _importParsed = [];
        for (let i = headerRowIdx + 1; i < cleanRows.length; i++) {
            const arr = cleanRows[i];
            const getCell = (k) => (k in colMap ? arr[colMap[k]] : undefined);
            const rawCode = String(getCell('code') ?? '').trim().toUpperCase();

            if (!rawCode) {
                _importParsed.push({ action: 'SKIP', reason: 'Kode kosong', data: {} });
                continue;
            }

            const fields = {};
            const hasKey = (k) => (k in colMap);
            fields.code = rawCode;
            if (hasKey('barcode')) fields.barcode = String(getCell('barcode') ?? '').trim();
            if (hasKey('name')) fields.name = String(getCell('name') ?? '').trim();
            if (hasKey('unit')) fields.unit = String(getCell('unit') ?? '').trim().toUpperCase();
            if (hasKey('cost') && String(getCell('cost') ?? '').trim() !== '') fields.cost = Math.max(0, parseNum(getCell('cost')));
            if (hasKey('price1') && String(getCell('price1') ?? '').trim() !== '') fields.price1 = Math.max(0, parseNum(getCell('price1')));
            if (hasKey('price2') && String(getCell('price2') ?? '').trim() !== '') fields.price2 = Math.max(0, parseNum(getCell('price2')));
            if (hasKey('price3') && String(getCell('price3') ?? '').trim() !== '') fields.price3 = Math.max(0, parseNum(getCell('price3')));
            if (hasKey('price4') && String(getCell('price4') ?? '').trim() !== '') fields.price4 = Math.max(0, parseNum(getCell('price4')));
            if (hasKey('minStock') && String(getCell('minStock') ?? '').trim() !== '') fields.minStock = Math.max(0, parseNum(getCell('minStock')));
            if (hasKey('rack')) fields.rack = String(getCell('rack') ?? '').trim();
            if (hasKey('category')) fields.category = String(getCell('category') ?? '').trim();
            if (hasKey('brand')) fields.brand = String(getCell('brand') ?? '').trim();
            if (hasKey('sellStatus') && String(getCell('sellStatus') ?? '').trim() !== '') fields.sellStatus = normalizeSellStatus(getCell('sellStatus'));

            const exists = existingMap.has(rawCode);
            _importParsed.push({
                action: exists ? 'UPDATE' : 'NEW',
                reason: '',
                data: fields
            });
        }

        renderImportPreviewUI();
    }

    function renderImportPreviewUI() {
        const sumEl = document.getElementById('ds-import-summary');
        const wrap = document.getElementById('ds-import-preview-wrap');
        const btn = document.getElementById('ds-btn-process-import');
        if (!sumEl || !wrap || !btn) return;

        if (!_importParsed.length) {
            sumEl.style.display = 'none';
            btn.disabled = true;
            wrap.innerHTML = `<div style="padding:22px;text-align:center;color:#6B7280;font-style:italic;">Tidak ada baris valid yang terbaca.</div>`;
            return;
        }

        const countUpdate = _importParsed.filter(x => x.action === 'UPDATE').length;
        const countNew = _importParsed.filter(x => x.action === 'NEW').length;
        const countSkip = _importParsed.filter(x => x.action === 'SKIP').length;
        const actionable = countUpdate + countNew;

        sumEl.style.display = 'flex';
        sumEl.innerHTML = `
            <span>Total Terbaca: <b>${_importParsed.length}</b> baris</span>
            <span class="ds-sum-badge ds-sum-upd">Update: <b>${countUpdate}</b></span>
            <span class="ds-sum-badge ds-sum-new">Baru: <b>${countNew}</b></span>
            ${countSkip > 0 ? `<span class="ds-sum-badge ds-sum-skip">Dilewati: <b>${countSkip}</b></span>` : ''}
        `;

        btn.disabled = actionable === 0;

        const previewRows = _importParsed.slice(0, 50);
        const rowsHtml = previewRows.map((it, idx) => {
            const d = it.data || {};
            const badge = it.action === 'UPDATE'
                ? `<span class="ds-act-upd">UPDATE</span>`
                : it.action === 'NEW'
                    ? `<span class="ds-act-new">BARU</span>`
                    : `<span class="ds-act-skip">LEWATI</span>`;
            return `
                <tr class="${it.action === 'SKIP' ? 'skip' : 'dirty-prev'}">
                    <td style="text-align:center;">${idx + 1}</td>
                    <td style="text-align:center;">${badge}</td>
                    <td style="font-family:monospace;font-weight:700;">${esc(d.code || '-')}</td>
                    <td>${esc(d.name || (it.reason ? `[${it.reason}]` : '-'))}</td>
                    <td style="text-align:center;">${esc(d.unit || '-')}</td>
                    <td style="text-align:right;font-family:monospace;">${d.cost !== undefined ? fmtNum(d.cost) : '-'}</td>
                    <td style="text-align:right;font-family:monospace;">${d.price1 !== undefined ? fmtNum(d.price1) : '-'}</td>
                    <td style="text-align:right;font-family:monospace;">${d.price2 !== undefined ? fmtNum(d.price2) : '-'}</td>
                    <td style="text-align:right;font-family:monospace;">${d.price3 !== undefined ? fmtNum(d.price3) : '-'}</td>
                    <td style="text-align:right;font-family:monospace;">${d.price4 !== undefined ? fmtNum(d.price4) : '-'}</td>
                </tr>
            `;
        }).join('');

        wrap.innerHTML = `
            <table class="ipos5-ds-prev-table">
                <thead>
                    <tr>
                        <th style="width:32px;text-align:center;">#</th>
                        <th style="width:62px;text-align:center;">Status</th>
                        <th style="width:105px;">Kode Item</th>
                        <th>Nama Item</th>
                        <th style="width:52px;text-align:center;">Sat</th>
                        <th style="width:76px;text-align:right;">H. Pokok</th>
                        <th style="width:76px;text-align:right;">H. Jual 1</th>
                        <th style="width:76px;text-align:right;">H. Jual 2</th>
                        <th style="width:76px;text-align:right;">H. Jual 3</th>
                        <th style="width:76px;text-align:right;">H. Jual 4</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            ${_importParsed.length > 50 ? `<div style="padding:5px 8px;font-size:10px;color:#4B5563;background:#F3F4F6;border-top:1px solid #D1D5DB;">Menampilkan 50 baris pertama dari ${_importParsed.length} baris yang terbaca.</div>` : ''}
        `;
    }

    function processImport() {
        const actionable = _importParsed.filter(x => x.action === 'UPDATE' || x.action === 'NEW');
        if (!actionable.length) {
            toast('Tidak ada data valid untuk diimpor.', 'warning');
            return;
        }

        const existingMap = new Map();
        _rows.forEach(r => {
            const k = String(r.code || '').trim().toUpperCase();
            if (k) existingMap.set(k, r);
        });

        let updated = 0;
        let added = 0;
        let firstDirtyUid = null;

        for (const entry of actionable) {
            const d = entry.data;
            const key = String(d.code || '').trim().toUpperCase();
            if (!key) continue;

            if (existingMap.has(key)) {
                const row = existingMap.get(key);
                if (d.barcode !== undefined && d.barcode !== '') row.barcode = d.barcode;
                if (d.name !== undefined && d.name !== '') row.name = d.name;
                if (d.unit !== undefined && d.unit !== '') row.unit = d.unit;
                if (d.cost !== undefined) row.cost = d.cost;
                if (d.price1 !== undefined) row.price1 = d.price1;
                if (d.price2 !== undefined) row.price2 = d.price2;
                if (d.price3 !== undefined) row.price3 = d.price3;
                if (d.price4 !== undefined) row.price4 = d.price4;
                if (d.minStock !== undefined) row.minStock = d.minStock;
                if (d.rack !== undefined && d.rack !== '') row.rack = d.rack;
                if (d.category !== undefined && d.category !== '') row.category = d.category;
                if (d.brand !== undefined && d.brand !== '') row.brand = d.brand;
                if (d.sellStatus !== undefined) row.sellStatus = d.sellStatus;

                // Selalu tandai sebagai baris hasil import kuning tipis #FEF9C3
                _dirtyIds.add(row.uid);
                if (!firstDirtyUid) firstDirtyUid = row.uid;
                updated++;
            } else {
                const uid = `ds_${_uidCounter++}`;
                const p1 = d.price1 !== undefined ? d.price1 : 0;
                const p2 = d.price2 !== undefined ? d.price2 : p1;
                const p3 = d.price3 !== undefined ? d.price3 : p2;
                const p4 = d.price4 !== undefined ? d.price4 : p3;
                const newRow = {
                    uid,
                    srcIndex: -1,
                    origCode: '',
                    itemType: 'INV',
                    code: key,
                    barcode: d.barcode || '',
                    name: d.name || key,
                    unit: d.unit || 'PCS',
                    cost: d.cost !== undefined ? d.cost : 0,
                    price1: p1,
                    price2: p2,
                    price3: p3,
                    price4: p4,
                    minStock: d.minStock !== undefined ? d.minStock : 0,
                    rack: d.rack || '',
                    category: d.category || 'Umum',
                    brand: d.brand || '',
                    sellStatus: d.sellStatus || 'aktif'
                };
                _rows.push(newRow);
                existingMap.set(key, newRow);
                _newIds.add(uid);
                _dirtyIds.add(uid);
                if (!firstDirtyUid) firstDirtyUid = uid;
                added++;
            }
        }

        closeImportModal();

        // Reset filter agar seluruh baris kuning hasil import langsung terlihat untuk diperiksa
        _filterKeyword = '';
        _filterType = 'ALL';
        _filterCategory = 'ALL';
        _filterBrand = 'ALL';

        renderPane(false);

        if (firstDirtyUid) {
            focusRow(firstDirtyUid, 'price1');
        }

        toast(`Import selesai: ${updated} diupdate, ${added} baru (ditandai kuning). Silakan periksa lalu klik Simpan Perubahan (F8).`, 'success');
    }

    // ==================== INLINE CONFIRM MODAL ====================
    function showConfirmModal(title, message, buttons) {
        let modal = document.getElementById(CONFIRM_MODAL_ID);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = CONFIRM_MODAL_ID;
            modal.className = 'ipos5-ds-modal-backdrop hidden';
            document.body.appendChild(modal);
        }
        const actions = buttons || [];
        modal._actions = actions;
        const btnsHtml = actions.map((b, i) => `
            <button type="button" class="${esc(b.cls || 'ipos5-ds-btn-cancel')}" style="width:auto;padding:0 12px;" onclick="DatasheetModule._runConfirmAction(${i})">
                ${esc(b.label)}
            </button>
        `).join('');

        modal.innerHTML = `
            <div class="ipos5-ds-modal" style="max-width:410px;">
                <div class="ipos5-ds-modal-hdr">
                    <div class="ipos5-ds-modal-title"><i class="fas fa-exclamation-triangle"></i><span>${esc(title)}</span></div>
                </div>
                <div class="ipos5-ds-modal-body" style="font-size:11.5px;color:#1F2937;line-height:1.45;">
                    ${esc(message)}
                </div>
                <div class="ipos5-ds-modal-ftr" style="justify-content:flex-end;gap:6px;">
                    ${btnsHtml}
                </div>
            </div>
        `;
        modal.classList.remove('hidden');
    }

    function _runConfirmAction(idx) {
        const modal = document.getElementById(CONFIRM_MODAL_ID);
        if (!modal) return;
        const act = modal._actions?.[idx]?.action;
        modal.classList.add('hidden');
        if (typeof act === 'function') act();
    }

    // ==================== KEYBOARD SHORTCUTS ====================
    function isPaneVisible() {
        const pane = document.getElementById(PANE_ID);
        const view = document.getElementById('view-masterdata');
        return Boolean(pane && !pane.classList.contains('hidden') && view && !view.classList.contains('hidden'));
    }

    function bindGlobalShortcutsOnce() {
        if (_eventsBound) return;
        _eventsBound = true;
        document.addEventListener('keydown', (e) => {
            const importModal = document.getElementById(IMPORT_MODAL_ID);
            const confirmModal = document.getElementById(CONFIRM_MODAL_ID);
            const importOpen = importModal && !importModal.classList.contains('hidden');
            const confirmOpen = confirmModal && !confirmModal.classList.contains('hidden');

            if (e.key === 'Escape') {
                if (confirmOpen) {
                    e.preventDefault();
                    confirmModal.classList.add('hidden');
                    return;
                }
                if (importOpen) {
                    e.preventDefault();
                    closeImportModal();
                    return;
                }
                if (isPaneVisible()) {
                    e.preventDefault();
                    cancel();
                }
                return;
            }

            if (!isPaneVisible() || importOpen || confirmOpen) return;

            if (e.key === 'F8') {
                e.preventDefault();
                save();
                return;
            }
            if (e.key === 'F2') {
                e.preventDefault();
                const kw = document.getElementById('ds-keyword-input');
                if (kw) {
                    kw.focus();
                    kw.select();
                }
            }
        });
    }

    global.DatasheetModule = {
        renderPane,
        setKeyword,
        applySearch,
        setTypeFilter,
        setCategoryFilter,
        setBrandFilter,
        goToPage,
        refresh,
        save,
        cancel,
        close,
        exportExcel,
        downloadTemplate,
        openImportModal,
        closeImportModal,
        handleImportDrop,
        handleImportFile,
        processImport,
        onCellFocus,
        onCellBlur,
        onCellInput,
        onCellKeydown,
        _runConfirmAction
    };
})(window);
