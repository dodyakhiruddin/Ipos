/**
 * MasterDataModals - Pengelola dialog CRUD & view untuk seluruh sub-menu Ribbon Master Data IPOS 5:
 * Datasheet, Disk. Periode, Periode Promosi, Daftar Sales, Grup Pelanggan, Point Pelanggan,
 * Wilayah, Satuan, Bank, Dept/Gudang, Merek, Ongkir, dan E-Money.
 */
(function (global) {
    'use strict';

    const MODAL_ID = 'masterdata-manager-modal';
    let _activeKey = null;
    let _editIdx = -1;
    let _searchQuery = '';
    let _filterOpt = '';

    const escFn = (v) => (typeof global.esc === 'function' ? global.esc(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const rpFn = (n) => (typeof global.formatRp === 'function' ? global.formatRp(n) : Number(n || 0).toLocaleString('id-ID'));
    const toastFn = (msg, type = 'info') => {
        if (typeof global.showToast === 'function') global.showToast(msg, type);
    };

    function getState() {
        return global.appState || {};
    }

    function ensureCollections() {
        const st = getState();
        if (!Array.isArray(st.units) || !st.units.length) {
            st.units = [
                { code: 'PCS', name: 'Pieces / Satuan', note: 'Pieces / Satuan' },
                { code: 'DUS', name: 'Dus / Karton', note: 'Dus / Karton' },
                { code: 'PAK', name: 'Pak', note: 'Pak' },
                { code: 'BAL', name: 'Bal', note: 'Bal' }
            ];
        }
        if (!Array.isArray(st.brands) || !st.brands.length) {
            st.brands = [
                { code: 'MH', name: 'Merek Hebat', note: 'Merek Hebat' },
                { code: 'IDM', name: 'Indomie', note: 'Indomie' },
                { code: 'UMM', name: 'Umum / Tanpa Merek', note: 'Umum / Tanpa Merek' }
            ];
        }
        if (!Array.isArray(st.salesmen)) {
            st.salesmen = [
                { code: 'SLS-01', name: 'Sales Counter / Toko', phone: '-', area: 'Pusat', commission: 0, status: 'AKTIF' }
            ];
        }
        if (!Array.isArray(st.customerGroups) || !st.customerGroups.length) {
            st.customerGroups = [
                { code: 'UMUM', name: 'Pelanggan Umum / Retail', priceLevel: 'Umum', discount: 0, note: 'Harga jual eceran standar' },
                { code: 'RESELLER', name: 'Reseller / Konter', priceLevel: 'Grosir', discount: 0, note: 'Harga khusus reseller & agen' },
                { code: 'VIP', name: 'Pelanggan VIP', priceLevel: 'Grosir', discount: 2, note: 'Pelanggan prioritas' }
            ];
        }
        if (!Array.isArray(st.customerPoints)) st.customerPoints = [];
        if (!st.customerPointConfig || typeof st.customerPointConfig !== 'object') {
            st.customerPointConfig = { nominalPerPoint: 10000, pointValueRp: 100, minRedeem: 10 };
        }
        if (!Array.isArray(st.regions) || !st.regions.length) {
            st.regions = [
                { code: 'WIL-01', province: 'DKI Jakarta', city: 'Jakarta Pusat', district: 'Gambir', postalCode: '10110' },
                { code: 'WIL-02', province: 'Jawa Barat', city: 'Bandung', district: 'Coblong', postalCode: '40132' }
            ];
        }
        if (!Array.isArray(st.banks) || !st.banks.length) {
            st.banks = [
                { code: 'BRI', name: 'Bank BRI', accountNo: '-', holder: 'Toko', branch: 'Pusat', note: 'Rekening operasional' },
                { code: 'BCA', name: 'Bank BCA', accountNo: '-', holder: 'Toko', branch: 'Pusat', note: 'Transfer pelanggan' }
            ];
        }
        if (!Array.isArray(st.warehouses) || !st.warehouses.length) {
            st.warehouses = [{ code: 'UTM', name: 'Gudang Utama (Pusat)', address: '', note: 'Gudang default toko', isDefault: true }];
        }
        if (!Array.isArray(st.shippingRates)) st.shippingRates = [];
        if (!Array.isArray(st.emoneyAccounts) || !st.emoneyAccounts.length) {
            st.emoneyAccounts = [
                { code: 'EMN-QRIS', provider: 'QRIS Toko', accountId: '-', holder: 'Merchant', adminFee: 0, balance: 0, note: 'Pembayaran QRIS' },
                { code: 'EMN-DANA', provider: 'DANA', accountId: '-', holder: 'Akun Toko', adminFee: 0, balance: 0, note: 'Dompet digital DANA' }
            ];
        }
        if (!Array.isArray(st.periodDiscounts)) st.periodDiscounts = [];
        if (!Array.isArray(st.promoPeriods)) st.promoPeriods = [];
        return st;
    }

    const MODULE_SCHEMAS = {
        datasheet: {
            title: 'Datasheet Item Barang',
            subtitle: 'Ringkasan spesifikasi, kode, barcode, kategori, merek, satuan, stok & harga item',
            iconKey: 'datasheet',
            readOnly: true
        },
        disk_periode: {
            title: 'Diskon Periode Item',
            subtitle: 'Atur potongan harga atau persentase diskon berjangka waktu tertentu',
            iconKey: 'disk_periode',
            stateKey: 'periodDiscounts',
            fields: [
                { key: 'name', label: 'Nama Diskon', type: 'text', required: true, placeholder: 'Diskon Akhir Bulan' },
                { key: 'target', label: 'Target Item / Kategori', type: 'text', required: true, placeholder: 'Semua / Voucher Fisik / Kode Item' },
                { key: 'discountPct', label: 'Diskon (%)', type: 'number', required: true, placeholder: '5' },
                { key: 'startDate', label: 'Tanggal Mulai', type: 'date', required: true },
                { key: 'endDate', label: 'Tanggal Selesai', type: 'date', required: true },
                { key: 'active', label: 'Status', type: 'select', options: ['AKTIF', 'NONAKTIF'] }
            ],
            columns: [
                { key: 'name', label: 'Nama Diskon' },
                { key: 'target', label: 'Target' },
                { key: 'discountPct', label: 'Diskon (%)', align: 'right', fmt: v => `${Number(v || 0)}%` },
                { key: 'startDate', label: 'Mulai' },
                { key: 'endDate', label: 'Selesai' },
                { key: 'active', label: 'Status' }
            ]
        },
        periode_promosi: {
            title: 'Periode Promosi',
            subtitle: 'Kelola program promo berkala, minimal belanja, dan benefit promo',
            iconKey: 'periode_promosi',
            stateKey: 'promoPeriods',
            fields: [
                { key: 'code', label: 'Kode Promo', type: 'text', required: true, placeholder: 'PRM-001', upper: true },
                { key: 'title', label: 'Nama Program Promo', type: 'text', required: true, placeholder: 'Promo Bundling Aksesoris' },
                { key: 'promoType', label: 'Jenis Promo', type: 'select', options: ['Potongan Harga', 'Cashback', 'Bonus Point', 'Gratis Ongkir'] },
                { key: 'minSpend', label: 'Min. Belanja (Rp)', type: 'number', placeholder: '50000' },
                { key: 'startDate', label: 'Tanggal Mulai', type: 'date', required: true },
                { key: 'endDate', label: 'Tanggal Akhir', type: 'date', required: true },
                { key: 'benefit', label: 'Keterangan Benefit', type: 'text', placeholder: 'Potongan Rp 5.000 / Bonus Kabel' }
            ],
            columns: [
                { key: 'code', label: 'Kode' },
                { key: 'title', label: 'Program Promo' },
                { key: 'promoType', label: 'Jenis' },
                { key: 'minSpend', label: 'Min. Belanja', align: 'right', fmt: v => `Rp ${rpFn(v)}` },
                { key: 'startDate', label: 'Mulai' },
                { key: 'endDate', label: 'Akhir' },
                { key: 'benefit', label: 'Benefit' }
            ]
        },
        daftar_sales: {
            title: 'Daftar Sales',
            subtitle: 'Kelola data tenaga penjual / sales lapangan dan persentase komisi',
            iconKey: 'daftar_sales',
            stateKey: 'salesmen',
            fields: [
                { key: 'code', label: 'Kode Sales', type: 'text', required: true, placeholder: 'SLS-02', upper: true },
                { key: 'name', label: 'Nama Sales', type: 'text', required: true, placeholder: 'Andi Saputra' },
                { key: 'phone', label: 'No. HP / WA', type: 'text', placeholder: '0812-xxxx-xxxx' },
                { key: 'area', label: 'Area / Rute', type: 'text', placeholder: 'Kota / Timur' },
                { key: 'commission', label: 'Komisi (%)', type: 'number', placeholder: '1.5' },
                { key: 'status', label: 'Status', type: 'select', options: ['AKTIF', 'NONAKTIF'] }
            ],
            columns: [
                { key: 'code', label: 'Kode' },
                { key: 'name', label: 'Nama Sales' },
                { key: 'phone', label: 'Telepon' },
                { key: 'area', label: 'Area' },
                { key: 'commission', label: 'Komisi', align: 'right', fmt: v => `${Number(v || 0)}%` },
                { key: 'status', label: 'Status' }
            ]
        },
        grup_pelanggan: {
            title: 'Grup Pelanggan',
            subtitle: 'Kelola tingkatan grup pelanggan, level harga default, dan diskon grup',
            iconKey: 'grup_pelanggan',
            stateKey: 'customerGroups',
            fields: [
                { key: 'code', label: 'Kode Grup', type: 'text', required: true, placeholder: 'AGEN', upper: true },
                { key: 'name', label: 'Nama Grup', type: 'text', required: true, placeholder: 'Agen Grosir' },
                { key: 'priceLevel', label: 'Level Harga', type: 'select', options: ['Umum', 'Grosir'] },
                { key: 'discount', label: 'Diskon (%)', type: 'number', placeholder: '0' },
                { key: 'note', label: 'Keterangan', type: 'text', placeholder: 'Catatan grup pelanggan' }
            ],
            columns: [
                { key: 'code', label: 'Kode Grup' },
                { key: 'name', label: 'Nama Grup' },
                { key: 'priceLevel', label: 'Level Harga' },
                { key: 'discount', label: 'Diskon', align: 'right', fmt: v => `${Number(v || 0)}%` },
                { key: 'note', label: 'Keterangan' }
            ]
        },
        point_pelanggan: {
            title: 'Point Pelanggan',
            subtitle: 'Atur konversi point transaksi dan catat mutasi point loyalitas pelanggan',
            iconKey: 'point_pelanggan',
            stateKey: 'customerPoints',
            hasPointConfig: true,
            fields: [
                { key: 'customerCode', label: 'Kode / Nama Pelanggan', type: 'text', required: true, placeholder: 'PLG-002 - Berkah Cell' },
                { key: 'points', label: 'Jumlah Point', type: 'number', required: true, placeholder: '50' },
                { key: 'type', label: 'Jenis Mutasi', type: 'select', options: ['TAMBAH', 'TUKAR', 'PENYESUAIAN'] },
                { key: 'date', label: 'Tanggal', type: 'date', required: true },
                { key: 'note', label: 'Keterangan', type: 'text', placeholder: 'Bonus transaksi / Tukar voucher' }
            ],
            columns: [
                { key: 'date', label: 'Tanggal' },
                { key: 'customerCode', label: 'Pelanggan' },
                { key: 'type', label: 'Mutasi' },
                { key: 'points', label: 'Point', align: 'right', fmt: v => rpFn(v) },
                { key: 'note', label: 'Keterangan' }
            ]
        },
        wilayah: {
            title: 'Master Wilayah',
            subtitle: 'Kelola daftar wilayah provinsi, kota/kabupaten, kecamatan & kode pos',
            iconKey: 'wilayah',
            stateKey: 'regions',
            fields: [
                { key: 'code', label: 'Kode Wilayah', type: 'text', required: true, placeholder: 'WIL-03', upper: true },
                { key: 'province', label: 'Provinsi', type: 'text', required: true, placeholder: 'Jawa Tengah' },
                { key: 'city', label: 'Kota / Kabupaten', type: 'text', required: true, placeholder: 'Semarang' },
                { key: 'district', label: 'Kecamatan', type: 'text', placeholder: 'Tembalang' },
                { key: 'postalCode', label: 'Kode Pos', type: 'text', placeholder: '50275' }
            ],
            columns: [
                { key: 'code', label: 'Kode' },
                { key: 'province', label: 'Provinsi' },
                { key: 'city', label: 'Kota / Kabupaten' },
                { key: 'district', label: 'Kecamatan' },
                { key: 'postalCode', label: 'Kode Pos' }
            ]
        },
        satuan: {
            title: 'Master Satuan Item',
            subtitle: 'Kelola daftar satuan unit barang (PCS, BOX, PACK, DUS, dll)',
            iconKey: 'satuan',
            stateKey: 'units',
            fields: [
                { key: 'code', label: 'Kode Satuan', type: 'text', required: true, placeholder: 'DUS', upper: true },
                { key: 'name', label: 'Nama Satuan', type: 'text', required: true, placeholder: 'Dus / Karton' },
                { key: 'note', label: 'Keterangan', type: 'text', placeholder: 'Isi 12 atau 24 pcs' }
            ],
            columns: [
                { key: 'code', label: 'Kode Satuan' },
                { key: 'name', label: 'Nama Satuan' },
                { key: 'note', label: 'Keterangan' }
            ]
        },
        bank: {
            title: 'Master Data Bank',
            subtitle: 'Kelola daftar bank dan nomor rekening tujuan transaksi / transfer toko',
            iconKey: 'bank',
            stateKey: 'banks',
            fields: [
                { key: 'code', label: 'Kode Bank', type: 'text', required: true, placeholder: 'MANDIRI', upper: true },
                { key: 'name', label: 'Nama Bank', type: 'text', required: true, placeholder: 'Bank Mandiri' },
                { key: 'accountNo', label: 'No. Rekening', type: 'text', placeholder: '137-00-xxxxxx' },
                { key: 'holder', label: 'Atas Nama', type: 'text', placeholder: 'Nama Pemilik Rekening' },
                { key: 'branch', label: 'Cabang', type: 'text', placeholder: 'KCP Pusat' },
                { key: 'note', label: 'Catatan', type: 'text', placeholder: 'Rekening penerimaan transfer' }
            ],
            columns: [
                { key: 'code', label: 'Kode' },
                { key: 'name', label: 'Nama Bank' },
                { key: 'accountNo', label: 'No. Rekening' },
                { key: 'holder', label: 'Atas Nama' },
                { key: 'branch', label: 'Cabang' }
            ]
        },
        dept_gudang: {
            title: 'Departemen / Gudang',
            subtitle: 'Kelola daftar departemen, cabang toko, dan lokasi gudang persediaan',
            iconKey: 'dept_gudang',
            stateKey: 'warehouses',
            fields: [
                { key: 'code', label: 'Kode Gudang', type: 'text', required: true, placeholder: 'GDG-02', upper: true },
                { key: 'name', label: 'Nama Dept / Gudang', type: 'text', required: true, placeholder: 'Gudang Cabang Barat' },
                { key: 'address', label: 'Alamat / Lokasi', type: 'text', placeholder: 'Jl. Raya Barat No. 8' },
                { key: 'note', label: 'Keterangan', type: 'text', placeholder: 'Gudang display / stok cadangan' }
            ],
            columns: [
                { key: 'code', label: 'Kode' },
                { key: 'name', label: 'Nama Dept / Gudang' },
                { key: 'address', label: 'Alamat' },
                { key: 'note', label: 'Keterangan' },
                { key: 'isDefault', label: 'Default', fmt: v => (v ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">UTAMA</span>' : '-') }
            ]
        },
        merek: {
            title: 'Master Merek (Brand)',
            subtitle: 'Kelola daftar merek produk untuk pengelompokan dan filter barang',
            iconKey: 'merek',
            stateKey: 'brands',
            fields: [
                { key: 'code', label: 'Kode Merek', type: 'text', required: true, placeholder: 'MRK-001', upper: true },
                { key: 'name', label: 'Nama Merek', type: 'text', required: true, placeholder: 'Samsung / Telkomsel / Baseus' },
                { key: 'note', label: 'Keterangan', type: 'text', placeholder: 'Catatan merek' }
            ],
            columns: [
                { key: 'code', label: 'Kode Merek' },
                { key: 'name', label: 'Nama Merek' },
                { key: 'note', label: 'Keterangan' }
            ]
        },
        ongkir: {
            title: 'Master Tarif Ongkir',
            subtitle: 'Kelola tarif ongkos kirim kurir berdasarkan rute asal, tujuan & estimasi',
            iconKey: 'ongkir',
            stateKey: 'shippingRates',
            fields: [
                { key: 'code', label: 'Kode Tarif', type: 'text', required: true, placeholder: 'ONG-01', upper: true },
                { key: 'courier', label: 'Kurir / Ekspedisi', type: 'text', required: true, placeholder: 'JNE Reguler / Kurir Toko' },
                { key: 'origin', label: 'Asal', type: 'text', placeholder: 'Toko Pusat' },
                { key: 'destination', label: 'Tujuan / Wilayah', type: 'text', required: true, placeholder: 'Dalam Kota / Jabodetabek' },
                { key: 'rate', label: 'Tarif (Rp)', type: 'number', required: true, placeholder: '10000' },
                { key: 'eta', label: 'Estimasi', type: 'text', placeholder: '1-2 Hari' }
            ],
            columns: [
                { key: 'code', label: 'Kode' },
                { key: 'courier', label: 'Kurir' },
                { key: 'origin', label: 'Asal' },
                { key: 'destination', label: 'Tujuan' },
                { key: 'rate', label: 'Tarif', align: 'right', fmt: v => `Rp ${rpFn(v)}` },
                { key: 'eta', label: 'Estimasi' }
            ]
        },
        emoney: {
            title: 'Master Akun E-Money',
            subtitle: 'Kelola akun dompet digital / e-money (QRIS, DANA, OVO, GoPay, ShopeePay)',
            iconKey: 'emoney',
            stateKey: 'emoneyAccounts',
            fields: [
                { key: 'code', label: 'Kode Akun', type: 'text', required: true, placeholder: 'EMN-OVO', upper: true },
                { key: 'provider', label: 'Provider E-Money', type: 'text', required: true, placeholder: 'OVO / GoPay / DANA / QRIS' },
                { key: 'accountId', label: 'No. HP / ID Merchant', type: 'text', placeholder: '0812-xxxx-xxxx' },
                { key: 'holder', label: 'Atas Nama', type: 'text', placeholder: 'Nama Akun' },
                { key: 'adminFee', label: 'Biaya Admin (Rp)', type: 'number', placeholder: '0' },
                { key: 'note', label: 'Keterangan', type: 'text', placeholder: 'Catatan akun e-money' }
            ],
            columns: [
                { key: 'code', label: 'Kode' },
                { key: 'provider', label: 'Provider' },
                { key: 'accountId', label: 'ID / Nomor' },
                { key: 'holder', label: 'Atas Nama' },
                { key: 'adminFee', label: 'Biaya Admin', align: 'right', fmt: v => `Rp ${rpFn(v)}` },
                { key: 'note', label: 'Keterangan' }
            ]
        }
    };

    function getModalEl() {
        let modal = document.getElementById(MODAL_ID);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = MODAL_ID;
            modal.className = 'fixed inset-0 bg-slate-900/45 backdrop-blur-[1px] z-[85] hidden flex items-center justify-center p-3';
            modal.addEventListener('click', (e) => {
                if (e.target === modal) close();
            });
            document.body.appendChild(modal);
        }
        return modal;
    }

    function open(key, opts = {}) {
        if ((key === 'satuan' || key === 'merek' || key === 'jenis' || key === 'datasheet') && typeof global.switchMasterSubTab === 'function') {
            global.switchMasterSubTab(key);
            return;
        }
        const schema = MODULE_SCHEMAS[key];
        if (!schema) {
            toastFn(`Modul "${key}" belum terdaftar.`, 'warning');
            return;
        }
        ensureCollections();
        _activeKey = key;
        _editIdx = -1;
        _searchQuery = opts.search ? String(opts.search) : '';
        _filterOpt = opts.filter ? String(opts.filter) : '';
        render();
        getModalEl().classList.remove('hidden');
    }

    function close() {
        const modal = document.getElementById(MODAL_ID);
        if (modal) modal.classList.add('hidden');
        _activeKey = null;
        _editIdx = -1;
    }

    function setSearch(val) {
        _searchQuery = String(val || '');
        renderTableOnly();
    }

    function exportDatasheetCsv() {
        const items = getState().items || [];
        if (!items.length) {
            toastFn('Belum ada data barang untuk diekspor.', 'warning');
            return;
        }
        const headers = ['Kode', 'Barcode', 'Nama Barang', 'Kategori', 'Merek', 'Satuan', 'Stok', 'HPP', 'Harga Umum', 'Harga Grosir'];
        const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const rows = items.map(it => [
            it.code || '',
            it.barcode || '',
            it.name || '',
            it.category || '',
            it.brand || it.merek || '',
            it.unit || 'PCS',
            Number(it.stock || 0),
            Number(it.cost || 0),
            Number(it.price || 0),
            Number(it.wholesalePrice || it.price || 0)
        ].map(csvCell).join(','));
        const csv = [headers.map(csvCell).join(','), ...rows].join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `datasheet-item-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toastFn('Datasheet berhasil diekspor ke CSV.', 'success');
    }

    function renderDatasheetBody() {
        const q = _searchQuery.trim().toLowerCase();
        const items = (getState().items || []).filter(it => {
            if (!q) return true;
            return [it.code, it.barcode, it.name, it.category, it.brand, it.merek, it.unit]
                .some(v => String(v || '').toLowerCase().includes(q));
        });
        const rowsHtml = items.length ? items.map((it, i) => `
            <tr class="hover:bg-emerald-50/70">
                <td class="px-2 py-1.5 text-center font-mono text-slate-500">${i + 1}</td>
                <td class="px-2 py-1.5 font-mono font-semibold text-slate-800 whitespace-nowrap">${escFn(it.code)}</td>
                <td class="px-2 py-1.5 font-mono text-slate-600 whitespace-nowrap">${escFn(it.barcode || '-')}</td>
                <td class="px-2 py-1.5 font-semibold text-slate-900">${escFn(it.name)}</td>
                <td class="px-2 py-1.5 text-slate-700">${escFn(it.category || '-')}</td>
                <td class="px-2 py-1.5 text-slate-700">${escFn(it.brand || it.merek || '-')}</td>
                <td class="px-2 py-1.5 text-center font-mono">${escFn(it.unit || 'PCS')}</td>
                <td class="px-2 py-1.5 text-right font-mono font-bold ${Number(it.stock || 0) <= 0 ? 'text-rose-600' : 'text-emerald-800'}">${rpFn(it.stock || 0)}</td>
                <td class="px-2 py-1.5 text-right font-mono">Rp ${rpFn(it.price || 0)}</td>
                <td class="px-2 py-1.5 text-right font-mono">Rp ${rpFn(it.wholesalePrice || it.price || 0)}</td>
            </tr>
        `).join('') : `<tr><td colspan="10" class="px-3 py-8 text-center text-slate-400 italic">Tidak ada item yang cocok dengan pencarian.</td></tr>`;

        return `
            <div class="p-3.5 space-y-3 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2 flex-1 min-w-[220px]">
                        <input type="text" id="mdm-search-input" value="${escFn(_searchQuery)}" oninput="MasterDataModals.setSearch(this.value)" placeholder="Cari kode, barcode, nama, kategori, merek..." class="w-full max-w-sm bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs">
                        <span class="text-[11px] font-semibold text-slate-600 whitespace-nowrap">${items.length} item</span>
                    </div>
                    <button type="button" onclick="MasterDataModals.exportDatasheetCsv()" class="ipos-btn-success px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5">
                        <i class="fas fa-file-csv"></i> Export CSV
                    </button>
                </div>
                <div class="border border-slate-300 rounded bg-white overflow-auto max-h-[56vh]">
                    <table class="w-full table-grid border-collapse text-[11.5px]">
                        <thead class="sticky top-0 z-10">
                            <tr>
                                <th class="w-9 text-center py-1.5 px-2">#</th>
                                <th class="text-left py-1.5 px-2">Kode</th>
                                <th class="text-left py-1.5 px-2">Barcode</th>
                                <th class="text-left py-1.5 px-2">Nama Barang</th>
                                <th class="text-left py-1.5 px-2">Kategori</th>
                                <th class="text-left py-1.5 px-2">Merek</th>
                                <th class="text-center py-1.5 px-2">Satuan</th>
                                <th class="text-right py-1.5 px-2">Stok</th>
                                <th class="text-right py-1.5 px-2">Harga Umum</th>
                                <th class="text-right py-1.5 px-2">Harga Grosir</th>
                            </tr>
                        </thead>
                        <tbody id="mdm-table-body">${rowsHtml}</tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function buildTableRowsHtml(schema) {
        const list = getState()[schema.stateKey] || [];
        const q = _searchQuery.trim().toLowerCase();
        const filtered = list
            .map((row, idx) => ({ row, idx }))
            .filter(({ row }) => {
                if (!q) return true;
                return Object.values(row || {}).some(v => String(v ?? '').toLowerCase().includes(q));
            });

        if (!filtered.length) {
            return `<tr><td colspan="${schema.columns.length + 2}" class="px-3 py-6 text-center text-slate-400 italic">Belum ada data tersimpan.</td></tr>`;
        }

        return filtered.map(({ row, idx }, rowNo) => {
            const tds = schema.columns.map(col => {
                const rawVal = row?.[col.key];
                const display = typeof col.fmt === 'function' ? col.fmt(rawVal, row) : escFn(rawVal ?? '-');
                const alignCls = col.align === 'right' ? 'text-right font-mono' : (col.align === 'center' ? 'text-center' : 'text-left');
                return `<td class="px-2 py-1.5 ${alignCls}">${display}</td>`;
            }).join('');
            const disableDel = schema.stateKey === 'warehouses' && row?.isDefault;
            return `
                <tr class="hover:bg-emerald-50/70">
                    <td class="px-2 py-1.5 text-center font-mono text-slate-500">${rowNo + 1}</td>
                    ${tds}
                    <td class="px-2 py-1.5 text-center whitespace-nowrap">
                        <button type="button" onclick="MasterDataModals.editRow(${idx})" class="ipos-btn px-2 py-0.5 rounded text-[11px] font-semibold text-sky-700 mr-1"><i class="fas fa-edit"></i> Edit</button>
                        <button type="button" onclick="MasterDataModals.deleteRow(${idx})" ${disableDel ? 'disabled title="Gudang utama default tidak dapat dihapus"' : ''} class="ipos-btn px-2 py-0.5 rounded text-[11px] font-semibold ${disableDel ? 'opacity-40 cursor-not-allowed text-slate-400' : 'text-rose-700'}"><i class="fas fa-trash"></i> Hapus</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderTableOnly() {
        const schema = MODULE_SCHEMAS[_activeKey];
        if (!schema) return;
        if (schema.readOnly) {
            const bodyWrap = document.getElementById('mdm-body-container');
            if (bodyWrap) bodyWrap.innerHTML = renderDatasheetBody();
            const searchEl = document.getElementById('mdm-search-input');
            if (searchEl) {
                searchEl.focus();
                searchEl.setSelectionRange(searchEl.value.length, searchEl.value.length);
            }
            return;
        }
        const tbody = document.getElementById('mdm-table-body');
        if (tbody) tbody.innerHTML = buildTableRowsHtml(schema);
    }

    function render() {
        const schema = MODULE_SCHEMAS[_activeKey];
        if (!schema) return;
        const modal = getModalEl();
        const iconHtml = (global.MasterDataIcons && global.MasterDataIcons.getIconSvg(schema.iconKey)) || '';

        let bodyHtml = '';
        if (schema.readOnly) {
            bodyHtml = renderDatasheetBody();
        } else {
            const st = getState();
            const list = st[schema.stateKey] || [];
            const editingRow = (_editIdx >= 0 && list[_editIdx]) ? list[_editIdx] : null;
            const todayIso = new Date().toISOString().slice(0, 10);

            const fieldsHtml = schema.fields.map(f => {
                let val = editingRow ? (editingRow[f.key] ?? '') : (f.type === 'date' ? todayIso : '');
                if (f.type === 'select') {
                    const opts = (f.options || []).map(o => `<option value="${escFn(o)}" ${String(val) === String(o) ? 'selected' : ''}>${escFn(o)}</option>`).join('');
                    return `
                        <div>
                            <label class="block text-[11px] font-bold text-slate-700 mb-0.5">${escFn(f.label)}${f.required ? ' <span class="text-rose-600">*</span>' : ''}</label>
                            <select id="mdm-field-${f.key}" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs">${opts}</select>
                        </div>
                    `;
                }
                return `
                    <div>
                        <label class="block text-[11px] font-bold text-slate-700 mb-0.5">${escFn(f.label)}${f.required ? ' <span class="text-rose-600">*</span>' : ''}</label>
                        <input type="${f.type === 'number' ? 'number' : (f.type === 'date' ? 'date' : 'text')}" id="mdm-field-${f.key}" value="${escFn(val)}" ${f.required ? 'required' : ''} ${f.type === 'number' ? 'step="any"' : ''} placeholder="${escFn(f.placeholder || '')}" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs ${f.upper ? 'uppercase font-mono' : ''}">
                    </div>
                `;
            }).join('');

            const pointCfg = st.customerPointConfig || { nominalPerPoint: 10000, pointValueRp: 100, minRedeem: 10 };
            const pointConfigHtml = schema.hasPointConfig ? `
                <div class="bg-emerald-50/70 border border-emerald-200 rounded p-2.5 flex flex-wrap items-end gap-2.5">
                    <div>
                        <label class="block text-[10.5px] font-bold text-emerald-900 mb-0.5">Belanja per 1 Point (Rp)</label>
                        <input type="number" id="mdm-pt-nominal" value="${Number(pointCfg.nominalPerPoint || 10000)}" class="w-36 bg-white border border-emerald-300 rounded px-2 py-1 text-xs font-mono">
                    </div>
                    <div>
                        <label class="block text-[10.5px] font-bold text-emerald-900 mb-0.5">Nilai Tukar 1 Point (Rp)</label>
                        <input type="number" id="mdm-pt-value" value="${Number(pointCfg.pointValueRp || 100)}" class="w-32 bg-white border border-emerald-300 rounded px-2 py-1 text-xs font-mono">
                    </div>
                    <div>
                        <label class="block text-[10.5px] font-bold text-emerald-900 mb-0.5">Min. Point Tukar</label>
                        <input type="number" id="mdm-pt-min" value="${Number(pointCfg.minRedeem || 10)}" class="w-28 bg-white border border-emerald-300 rounded px-2 py-1 text-xs font-mono">
                    </div>
                    <button type="button" onclick="MasterDataModals.savePointConfig()" class="ipos-btn-primary px-3 py-1 rounded text-xs font-bold">Simpan Aturan Point</button>
                </div>
            ` : '';

            const filterHintHtml = (_activeKey === 'wilayah' && _filterOpt)
                ? `<span class="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-semibold">Mode Tampilan: ${escFn(_filterOpt === 'kota' ? 'Kota / Kabupaten' : 'Kecamatan')}</span>`
                : '';

            bodyHtml = `
                <div class="p-3.5 space-y-3 text-xs">
                    ${pointConfigHtml}
                    <form onsubmit="MasterDataModals.submitForm(event)" class="bg-white border border-slate-300 rounded p-3 space-y-2.5 shadow-sm">
                        <div class="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                            <span class="font-bold text-[#144718]">${editingRow ? 'Edit Data Terpilih' : 'Tambah Data Baru'}</span>
                            ${editingRow ? `<button type="button" onclick="MasterDataModals.cancelEdit()" class="text-[11px] font-semibold text-slate-600 hover:text-rose-600">Batal Edit</button>` : ''}
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            ${fieldsHtml}
                        </div>
                        <div class="flex justify-end gap-2 pt-1">
                            <button type="submit" class="ipos-btn-primary px-4 py-1.5 rounded text-xs font-bold shadow-sm">
                                <i class="fas fa-save mr-1"></i> ${editingRow ? 'Simpan Perubahan' : 'Simpan Data'}
                            </button>
                        </div>
                    </form>

                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-2 flex-1 min-w-[200px]">
                            <input type="text" id="mdm-search-input" value="${escFn(_searchQuery)}" oninput="MasterDataModals.setSearch(this.value)" placeholder="Cari data..." class="w-full max-w-xs bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs">
                            ${filterHintHtml}
                        </div>
                        <span class="text-[11px] font-semibold text-slate-600">Total: ${list.length} data</span>
                    </div>

                    <div class="border border-slate-300 rounded bg-white overflow-auto max-h-[38vh]">
                        <table class="w-full table-grid border-collapse text-[11.5px]">
                            <thead class="sticky top-0 z-10">
                                <tr>
                                    <th class="w-9 text-center py-1.5 px-2">#</th>
                                    ${schema.columns.map(c => `<th class="py-1.5 px-2 ${c.align === 'right' ? 'text-right' : (c.align === 'center' ? 'text-center' : 'text-left')}">${escFn(c.label)}</th>`).join('')}
                                    <th class="w-32 text-center py-1.5 px-2">Aksi</th>
                                </tr>
                            </thead>
                            <tbody id="mdm-table-body">${buildTableRowsHtml(schema)}</tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        modal.innerHTML = `
            <div class="bg-[#f0f4f9] rounded-md w-full max-w-4xl ipos-win-modal overflow-hidden flex flex-col max-h-[90vh]">
                <div class="bg-[#144718] text-white px-3.5 py-2 border-b border-[#0E3311] flex items-center justify-between gap-2 shrink-0">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <span class="w-6 h-6 rounded bg-white/15 flex items-center justify-center shrink-0">${iconHtml}</span>
                        <div class="min-w-0">
                            <div class="text-[13px] font-bold leading-tight truncate">${escFn(schema.title)}</div>
                            <div class="text-[10.5px] text-emerald-100/85 truncate">${escFn(schema.subtitle)}</div>
                        </div>
                    </div>
                    <button type="button" onclick="MasterDataModals.close()" class="text-white/80 hover:text-amber-300 px-1.5 py-0.5 rounded text-sm shrink-0" aria-label="Tutup">&times;</button>
                </div>
                <div id="mdm-body-container" class="flex-1 overflow-y-auto">
                    ${bodyHtml}
                </div>
                <div class="bg-white border-t border-slate-300 px-3.5 py-2 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
                    <span>Data tersimpan otomatis pada database aktif</span>
                    <button type="button" onclick="MasterDataModals.close()" class="ipos-btn px-3.5 py-1 rounded text-xs font-semibold">Tutup</button>
                </div>
            </div>
        `;
    }

    async function savePointConfig() {
        const st = ensureCollections();
        st.customerPointConfig = {
            nominalPerPoint: Math.max(1, Number(document.getElementById('mdm-pt-nominal')?.value || 10000)),
            pointValueRp: Math.max(0, Number(document.getElementById('mdm-pt-value')?.value || 100)),
            minRedeem: Math.max(1, Number(document.getElementById('mdm-pt-min')?.value || 10))
        };
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        toastFn('Aturan konversi point berhasil disimpan.', 'success');
    }

    async function submitForm(ev) {
        if (ev) ev.preventDefault();
        const schema = MODULE_SCHEMAS[_activeKey];
        if (!schema || schema.readOnly) return;
        const st = ensureCollections();
        const list = st[schema.stateKey];
        const record = _editIdx >= 0 && list[_editIdx] ? { ...list[_editIdx] } : {};

        for (const f of schema.fields) {
            const el = document.getElementById(`mdm-field-${f.key}`);
            let val = el ? el.value : '';
            if (f.type === 'number') {
                val = Number(val || 0);
            } else {
                val = String(val || '').trim();
                if (f.upper) val = val.toUpperCase();
            }
            if (f.required && (val === '' || (f.type === 'number' && Number.isNaN(val)))) {
                toastFn(`Kolom "${f.label}" wajib diisi.`, 'warning');
                el?.focus();
                return;
            }
            record[f.key] = val;
        }

        const hasCodeField = schema.fields.some(f => f.key === 'code');
        if (hasCodeField && record.code !== undefined && String(record.code).trim() !== '') {
            const normCodeVal = String(record.code).trim().toUpperCase();
            const dup = list.findIndex((row, i) =>
                i !== _editIdx && String(row?.code || '').trim().toUpperCase() === normCodeVal
            );
            if (dup >= 0) {
                toastFn(`Kode "${record.code}" sudah terdaftar pada ${schema.title}.`, 'warning');
                document.getElementById('mdm-field-code')?.focus();
                return;
            }
        }

        if (_editIdx >= 0 && list[_editIdx]) {
            list[_editIdx] = record;
            toastFn(`${schema.title}: data berhasil diperbarui.`, 'success');
        } else {
            list.push(record);
            toastFn(`${schema.title}: data baru ditambahkan.`, 'success');
        }
        _editIdx = -1;
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        if (typeof global.refreshAllUI === 'function' && schema.stateKey === 'warehouses') {
            global.refreshAllUI();
        }
        render();
    }

    function editRow(idx) {
        _editIdx = idx;
        render();
    }

    function cancelEdit() {
        _editIdx = -1;
        render();
    }

    async function deleteRow(idx) {
        const schema = MODULE_SCHEMAS[_activeKey];
        if (!schema || schema.readOnly) return;
        const st = ensureCollections();
        const list = st[schema.stateKey];
        const target = list[idx];
        if (!target) return;
        if (schema.stateKey === 'warehouses' && target.isDefault) {
            toastFn('Gudang Utama (default) tidak dapat dihapus.', 'warning');
            return;
        }
        const label = target.name || target.code || `Baris #${idx + 1}`;
        const confirmMsg = `Hapus data "${label}" dari ${schema.title}?`;
        const confirmed = typeof global.showIposConfirmDialog === 'function'
            ? (await global.showIposConfirmDialog({ type: 'confirm', buttons: 'yesno', message: confirmMsg })) === 'yes'
            : false;
        if (!confirmed) return;
        list.splice(idx, 1);
        if (_editIdx === idx) _editIdx = -1;
        else if (_editIdx > idx) _editIdx--;
        if (typeof global.saveAppState === 'function') await global.saveAppState();
        toastFn('Data berhasil dihapus.', 'info');
        render();
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && _activeKey) close();
    });

    global.MasterDataModals = {
        ensureCollections,
        open,
        close,
        setSearch,
        exportDatasheetCsv,
        savePointConfig,
        submitForm,
        editRow,
        cancelEdit,
        deleteRow
    };
})(window);
