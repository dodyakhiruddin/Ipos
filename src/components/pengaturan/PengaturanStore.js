/**
 * PengaturanStore - Pengelola state & logika data untuk seluruh sub-modul Pengaturan.
 * ATURAN MUTLAK: Tidak mengubah perhitungan stok/kartu stok/HPP FIFO yang ada.
 * Operasi pada stok & kartu stok (Analisa Kesalahan Sistem) bersifat READ-ONLY.
 */
(function (global) {
    'use strict';

    const MONTHS_ID = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    const TRANSAKSI_MODULS = [
        { id: 'PENJUALAN', label: 'Penjualan (JUA)', defSegments: ['[DEPT]', 'JUA', '[BLNTHN]', '[CNT]', '', '', ''] },
        { id: 'PEMBELIAN', label: 'Pembelian (BLI)', defSegments: ['[DEPT]', 'BLI', '[BLNTHN]', '[CNT]', '', '', ''] },
        { id: 'PESANAN_JUAL', label: 'Pesanan Penjualan (SO)', defSegments: ['[DEPT]', 'SO', '[BLNTHN]', '[CNT]', '', '', ''] },
        { id: 'PESANAN_BELI', label: 'Pesanan Pembelian (PO)', defSegments: ['[DEPT]', 'PO', '[BLNTHN]', '[CNT]', '', '', ''] },
        { id: 'RETUR_JUAL', label: 'Retur Penjualan (RJ)', defSegments: ['[DEPT]', 'RJ', '[BLNTHN]', '[CNT]', '', '', ''] },
        { id: 'RETUR_BELI', label: 'Retur Pembelian (RB)', defSegments: ['[DEPT]', 'RB', '[BLNTHN]', '[CNT]', '', '', ''] },
        { id: 'KAS_MASUK', label: 'Kas Masuk (KM)', defSegments: ['KM', '[BLN]', '[THN]', '[CNT]', '', '', ''] },
        { id: 'KAS_KELUAR', label: 'Kas Keluar (KK)', defSegments: ['KK', '[BLN]', '[THN]', '[CNT]', '', '', ''] },
        { id: 'TRANSFER_GUDANG', label: 'Transfer Gudang (TRF)', defSegments: ['[DEPT]', 'TRF', '[BLNTHN]', '[CNT]', '', '', ''] },
        { id: 'SERVICE', label: 'Service HP (SRV)', defSegments: ['SRV', '[BLN]', '[THN]', '[CNT]', '', '', ''] },
        { id: 'PERAKITAN', label: 'Perakitan Voucher (PKT)', defSegments: ['PKT', '[BLN]', '[THN]', '[CNT]', '', '', ''] }
    ];

    const DEMO_AKS_ITEMS = [
        {
            code: 'VCR-TEL-10GB',
            name: 'Voucher Telkomsel 10GB Nasional',
            office: 'UTM',
            itemStock: 24,
            systemStock: 21,
            history: [
                { noTrx: 'BLI-20261201-001AA', date: '01/12/2026', office: 'UTM', type: 'Pembelian', basePrice: 28500, unit: 'PCS', inQty: 30, outQty: 0, rIn: 0, rOut: 0, transfer: 0, sisa: 30 },
                { noTrx: 'JUA-20261204-014AA', date: '04/12/2026', office: 'UTM', type: 'Penjualan', basePrice: 28500, unit: 'PCS', inQty: 0, outQty: 6, rIn: 0, rOut: 0, transfer: 0, sisa: 24 },
                { noTrx: 'TRF-20261207-002AA', date: '07/12/2026', office: 'UTM', type: 'Transfer Keluar', basePrice: 28500, unit: 'PCS', inQty: 0, outQty: 0, rIn: 0, rOut: 0, transfer: -3, sisa: 21 }
            ]
        },
        {
            code: 'KBL-TYPEC-1M',
            name: 'Kabel Data Type-C Fast Charging 1M',
            office: 'UTM',
            itemStock: 8,
            systemStock: -2,
            history: [
                { noTrx: 'SA-20261201-000', date: '01/12/2026', office: 'UTM', type: 'Saldo Awal', basePrice: 14000, unit: 'PCS', inQty: 5, outQty: 0, rIn: 0, rOut: 0, transfer: 0, sisa: 5 },
                { noTrx: 'JUA-20261205-009AA', date: '05/12/2026', office: 'UTM', type: 'Penjualan', basePrice: 14000, unit: 'PCS', inQty: 0, outQty: 7, rIn: 0, rOut: 0, transfer: 0, sisa: -2 }
            ]
        },
        {
            code: 'LCD-SAM-A15',
            name: 'LCD Samsung Galaxy A15 Original',
            office: 'CBG1',
            itemStock: 4,
            systemStock: 6,
            history: [
                { noTrx: 'BLI-20261202-004BB', date: '02/12/2026', office: 'CBG1', type: 'Pembelian', basePrice: 315000, unit: 'PCS', inQty: 5, outQty: 0, rIn: 0, rOut: 0, transfer: 0, sisa: 5 },
                { noTrx: 'RJ-20261206-003BB', date: '06/12/2026', office: 'CBG1', type: 'Retur Jual', basePrice: 315000, unit: 'PCS', inQty: 0, outQty: 0, rIn: 1, rOut: 0, transfer: 0, sisa: 6 }
            ]
        }
    ];

    const DEMO_OPEN_MODULES = [
        { noTrx: 'JUA-20261210-008AB', type: 'Penjualan Kasir', computer: 'KASIR-02-PC', user: 'KASIR1', source: 'demo' },
        { noTrx: 'BLI-20261210-003AC', type: 'Faktur Pembelian', computer: 'GUDANG-01-PC', user: 'GUDANG', source: 'demo' },
        { noTrx: 'SRV-20261210-005AD', type: 'Detail Pekerjaan Service', computer: 'TEKNISI-PC', user: 'SUPERVISOR', source: 'demo' }
    ];

    const DEMO_ACTIVITY_LOGS = [
        { id: 'LOG-1', time: '2026-12-10 08:05:12', user: 'ADMIN', module: 'Login Sistem', action: 'Login', detail: 'Berhasil login ke database aktif dari perangkat desktop.' },
        { id: 'LOG-2', time: '2026-12-10 08:18:40', user: 'ADMIN', module: 'Master Barang', action: 'Tambah', detail: 'Menambahkan item baru VCR-TEL-10GB (Voucher Telkomsel 10GB).' },
        { id: 'LOG-3', time: '2026-12-10 09:02:15', user: 'KASIR1', module: 'Penjualan', action: 'Tambah', detail: 'Menyimpan transaksi penjualan JUA-20261210-001AB senilai Rp 145.000.' },
        { id: 'LOG-4', time: '2026-12-10 09:44:03', user: 'SUPERVISOR', module: 'Master Pelanggan', action: 'Edit', detail: 'Memperbarui nomor WhatsApp pelanggan PL0004 (Toko Berkah).' },
        { id: 'LOG-5', time: '2026-12-10 10:12:51', user: 'GUDANG', module: 'Persediaan', action: 'Edit', detail: 'Penyesuaian transfer gudang UTM ke CBG1 (TRF-20261210-002).' },
        { id: 'LOG-6', time: '2026-12-10 10:35:09', user: 'ADMIN', module: 'Daftar Harga', action: 'Hapus', detail: 'Menghapus promo kadaluarsa pada kategori Aksesoris Kabel.' }
    ];

    let _demoOpenModulesState = DEMO_OPEN_MODULES.map(x => ({ ...x }));

    function getState() {
        return global.appState || {};
    }

    function ensureConfig() {
        const st = getState();
        if (!st.settings || typeof st.settings !== 'object') st.settings = {};
        if (!st.settings.pengaturanConfig || typeof st.settings.pengaturanConfig !== 'object') {
            st.settings.pengaturanConfig = {};
        }
        const cfg = st.settings.pengaturanConfig;
        const now = new Date();
        const curYear = now.getFullYear();
        const curMonthName = MONTHS_ID[now.getMonth()] || 'Maret';

        if (!cfg.umum) {
            cfg.umum = {
                currency: 'Rp',
                timezone: 'Asia/Jakarta',
                dateFormat: 'DD/MM/YYYY',
                priceRounding: 'NONE',
                cashierSound: true
            };
        }
        if (!cfg.nomorTransaksi) {
            cfg.nomorTransaksi = {
                dept: 'UTM',
                modul: 'PENJUALAN',
                autoReset: 'BULAN',
                formats: {}
            };
        }
        if (!cfg.nomorTransaksi.formats || typeof cfg.nomorTransaksi.formats !== 'object') {
            cfg.nomorTransaksi.formats = {};
        }
        TRANSAKSI_MODULS.forEach(m => {
            if (!cfg.nomorTransaksi.formats[m.id]) {
                cfg.nomorTransaksi.formats[m.id] = {
                    segments: [...m.defSegments],
                    digitCnt: 4,
                    lastNo: 0
                };
            }
        });
        if (!cfg.nomorMaster) {
            cfg.nomorMaster = {
                suplier: { segments: ['SP', '', '[CNT]'], digitCnt: 4, lastNo: 0 },
                pelanggan: { segments: ['PL', '', '[CNT]'], digitCnt: 4, lastNo: 0 }
            };
        }
        if (!cfg.periode) {
            cfg.periode = {
                saldoAwalBulan: curMonthName,
                tahunBerjalan: curYear,
                bulanAkhir: 'Desember',
                mulaiBulan: 'Januari',
                mulaiTahun: curYear
            };
        }
        if (!cfg.customerDisplay) {
            cfg.customerDisplay = {
                enabled: false,
                runningText: 'Selamat Datang di Toko Kami • Terima Kasih Telah Berbelanja!',
                promoBanner: ''
            };
        }
        if (!cfg.tema) {
            cfg.tema = {
                preset: 'emerald-gold',
                fontSize: 'normal',
                legacyMode: false,
                iconTheme: 'klasik-warna'
            };
        }
        if (!cfg.tema.iconTheme) {
            cfg.tema.iconTheme = 'klasik-warna';
        }
        if (!cfg.autoBackup) {
            cfg.autoBackup = {
                enabled: false,
                interval: 'DAILY',
                time: '21:00',
                folderPath: 'Folder Unduhan Standar / Backup Lokal'
            };
        }
        if (!cfg.databaseManager) {
            const dynamicHost = (typeof window !== 'undefined' && window.location && window.location.host) ? window.location.host : '';
            cfg.databaseManager = {
                serverHost: dynamicHost,
                lastMaintenance: '-'
            };
        }
        if (!Array.isArray(st.activityLogs) || st.activityLogs.length === 0) {
            st.activityLogs = DEMO_ACTIVITY_LOGS.map(x => ({ ...x }));
        }
        return cfg;
    }

    async function persist() {
        if (typeof global.saveAppState === 'function') {
            await global.saveAppState();
        }
    }

    function addActivityLog(moduleName, actionType, detail) {
        try {
            ensureConfig();
            const st = getState();
            const user = (global.currentUser && global.currentUser.username) || 'ADMIN';
            const now = new Date();
            const pad = n => String(n).padStart(2, '0');
            const ts = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
            st.activityLogs.unshift({
                id: 'LOG-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
                time: ts,
                user,
                module: moduleName,
                action: actionType,
                detail
            });
            if (st.activityLogs.length > 300) st.activityLogs.length = 300;
        } catch (_) {}
    }

    function formatNomorPreview(segments, digitCnt, lastNo, dept = 'UTM') {
        const now = new Date();
        const bln = String(now.getMonth() + 1).padStart(2, '0');
        const thn = String(now.getFullYear()).slice(-2);
        const blnthn = bln + thn;
        const dCnt = Math.max(1, Math.min(10, parseInt(digitCnt, 10) || 4));
        const nextCnt = String((parseInt(lastNo, 10) || 0) + 1).padStart(dCnt, '0');
        const parts = (segments || []).map(raw => {
            const s = String(raw || '').trim();
            if (!s) return '';
            if (s === '[BLN]') return bln;
            if (s === '[THN]') return thn;
            if (s === '[BLNTHN]') return blnthn;
            if (s === '[CNT]') return nextCnt;
            if (s === '[DEPT]') return String(dept || 'UTM').trim().toUpperCase();
            return s;
        }).filter(Boolean);
        return parts.join('/');
    }

    function formatMasterPreview(segments, digitCnt, lastNo) {
        const dCnt = Math.max(1, Math.min(10, parseInt(digitCnt, 10) || 4));
        const nextCnt = String((parseInt(lastNo, 10) || 0) + 1).padStart(dCnt, '0');
        const parts = (segments || []).map(raw => {
            const s = String(raw || '').trim();
            if (!s) return '';
            if (s === '[CNT]') return nextCnt;
            return s;
        }).filter(Boolean);
        return parts.join('');
    }

    function computePeriodeRangeText(periode) {
        const yr = parseInt(periode?.tahunBerjalan, 10) || new Date().getFullYear();
        const endIdx = Math.max(0, MONTHS_ID.indexOf(periode?.bulanAkhir || 'Desember'));
        const endMonthNum = endIdx + 1;
        const lastDay = new Date(yr, endMonthNum, 0).getDate();
        return `01/01/${yr} s/d ${String(lastDay).padStart(2, '0')}/${String(endMonthNum).padStart(2, '0')}/${yr}`;
    }

    /**
     * Pemindaian READ-ONLY untuk Analisa Kesalahan Sistem.
     * Sama sekali tidak memodifikasi stok, kartu stok, atau layer FIFO.
     */
    function scanSystemDiscrepancies(includeDemoFallback = true) {
        const st = getState();
        const items = Array.isArray(st.items) ? st.items : [];
        const layers = Array.isArray(st.fifo?.stockLayers)
            ? st.fifo.stockLayers
            : (Array.isArray(st.stockLayers) ? st.stockLayers : []);
        const ledger = Array.isArray(st.stockLedger) ? st.stockLedger : [];
        const findings = [];

        items.forEach(it => {
            if (!it || !it.code) return;
            const codeKey = String(it.code).trim().toUpperCase();
            const itemStock = Number(it.stock) || 0;
            const itemLayers = layers.filter(l => l && String(l.item_code || '').trim().toUpperCase() === codeKey);
            let sysStock = itemStock;
            if (itemLayers.length > 0) {
                sysStock = itemLayers.reduce((acc, l) => acc + (Number(l.qty_remaining ?? l.remaining_qty ?? 0) || 0), 0);
            }
            const hasNegative = itemStock < 0 || sysStock < 0;
            const hasDiff = Math.abs(itemStock - sysStock) > 0.0001;
            if (hasDiff || hasNegative) {
                const itemLedger = ledger.filter(r => r && String(r.code || '').trim().toUpperCase() === codeKey);
                let runBal = 0;
                const hist = itemLedger.slice().reverse().map(r => {
                    const inQ = Number(r.inQty) || 0;
                    const outQ = Number(r.outQty) || 0;
                    runBal = r.balance !== undefined ? Number(r.balance) : (runBal + inQ - outQ);
                    return {
                        noTrx: r.ref || '-',
                        date: String(r.date || '').slice(0, 10),
                        office: r.warehouse || r.location || 'UTM',
                        type: r.type || '-',
                        basePrice: Number(it.cost) || 0,
                        unit: it.unit || 'PCS',
                        inQty: inQ,
                        outQty: outQ,
                        rIn: r.type === 'RETUR_JUAL' ? inQ : 0,
                        rOut: r.type === 'RETUR_BELI' ? outQ : 0,
                        transfer: r.type === 'TRANSFER' ? (inQ - outQ) : 0,
                        sisa: runBal
                    };
                });
                findings.push({
                    code: it.code,
                    name: it.name || '-',
                    office: (it.stockByLoc && Object.keys(it.stockByLoc)[0]) || 'UTM',
                    itemStock,
                    systemStock: sysStock,
                    source: 'live',
                    history: hist
                });
            }
        });

        if (findings.length === 0 && includeDemoFallback) {
            return {
                rows: DEMO_AKS_ITEMS.map(x => ({ ...x, source: 'demo' })),
                isDemoFallback: true
            };
        }
        return { rows: findings, isDemoFallback: false };
    }

    function getOpenModulesList() {
        const realTabs = Array.isArray(global.globalTabs) ? global.globalTabs : [];
        const curUser = (global.currentUser && global.currentUser.username) || 'ADMIN';
        const rows = [];
        realTabs.forEach(t => {
            if (!t || t.id === 'dashboard') return;
            rows.push({
                id: 'tab:' + t.id,
                noTrx: t.title || t.id,
                type: t.kind === 'form' ? 'Form Transaksi / Setting' : 'Modul Halaman',
                computer: 'PERANGKAT-INI',
                user: curUser,
                source: 'live',
                tabId: t.id
            });
        });
        _demoOpenModulesState.forEach((d, idx) => {
            rows.push({
                id: 'demo:' + idx + ':' + d.noTrx,
                noTrx: d.noTrx,
                type: d.type,
                computer: d.computer,
                user: d.user,
                source: 'demo'
            });
        });
        return rows;
    }

    function resetOpenModuleById(rowId) {
        if (String(rowId).startsWith('tab:')) {
            const tid = String(rowId).slice(4);
            if (typeof global.closeGlobalTab === 'function') {
                global.closeGlobalTab(tid, { force: true });
            }
            addActivityLog('Daftar Modul Terbuka', 'Hapus', `Melepas kunci modul tab (${tid}).`);
            return true;
        }
        const idx = _demoOpenModulesState.findIndex((d, i) => ('demo:' + i + ':' + d.noTrx) === rowId);
        if (idx >= 0) {
            const removed = _demoOpenModulesState.splice(idx, 1)[0];
            addActivityLog('Daftar Modul Terbuka', 'Hapus', `Melepas kunci transaksi ${removed.noTrx} (${removed.user}).`);
            return true;
        }
        return false;
    }

    function resetAllOpenModules() {
        const curId = global.activeTabId;
        const realTabs = Array.isArray(global.globalTabs) ? [...global.globalTabs] : [];
        realTabs.forEach(t => {
            if (t && t.closable !== false && t.id !== curId && t.id !== 'pengaturan-modul_terbuka') {
                if (typeof global.closeGlobalTab === 'function') {
                    global.closeGlobalTab(t.id, { force: true });
                }
            }
        });
        _demoOpenModulesState = [];
        addActivityLog('Daftar Modul Terbuka', 'Hapus', 'Mereset semua kunci modul/transaksi terbuka.');
    }

    function refreshDemoOpenModules() {
        if (_demoOpenModulesState.length === 0) {
            _demoOpenModulesState = DEMO_OPEN_MODULES.map(x => ({ ...x }));
        }
    }

    async function verifyAdminPassword(plainPw) {
        const pw = String(plainPw ?? '');
        if (!pw) return { ok: false, reason: 'Password Admin wajib diisi.' };
        const st = getState();
        const users = Array.isArray(st.users) ? st.users : [];
        const admins = users.filter(u => u && String(u.role || '').toUpperCase() === 'ADMIN');
        if (admins.length === 0) {
            return { ok: false, reason: 'Tidak ada akun ADMIN aktif yang terdaftar. Daftarkan akun ADMIN terlebih dahulu.' };
        }
        for (const adm of admins) {
            if (typeof global.verifyPassword === 'function') {
                const matched = await global.verifyPassword(adm.password, pw);
                if (matched) return { ok: true, username: adm.username };
            } else if (adm.password === pw) {
                return { ok: true, username: adm.username };
            }
        }
        return { ok: false, reason: 'Password Admin salah. Pastikan Anda memasukkan password akun ADMIN.' };
    }

    function applyThemeToDom(preset, fontSize) {
        const root = document.documentElement;
        const body = document.body;
        const validThemes = ['emerald-gold', 'dark-mode', 'light-sage', 'classic'];
        const chosen = validThemes.includes(preset) ? preset : 'emerald-gold';
        const chosenFont = ['small', 'normal', 'large'].includes(fontSize) ? fontSize : 'normal';

        validThemes.forEach(t => {
            root.classList.remove('pgt-theme-' + t);
            body.classList.remove('pgt-theme-' + t);
        });
        root.classList.add('pgt-theme-' + chosen);
        body.classList.add('pgt-theme-' + chosen);

        ['small', 'normal', 'large'].forEach(f => body.classList.remove('pgt-font-' + f));
        body.classList.add('pgt-font-' + chosenFont);

        try {
            localStorage.setItem('erapos_theme_preset', chosen);
            localStorage.setItem('erapos_font_size', chosenFont);
        } catch (_) {}
    }

    function applyLegacyModeToDom(enabled) {
        document.body.classList.toggle('pgt-legacy-mode', Boolean(enabled));
        try {
            localStorage.setItem('erapos_legacy_mode', enabled ? '1' : '0');
        } catch (_) {}
    }

    global.PengaturanStore = {
        MONTHS_ID,
        TRANSAKSI_MODULS,
        ensureConfig,
        persist,
        addActivityLog,
        formatNomorPreview,
        formatMasterPreview,
        computePeriodeRangeText,
        scanSystemDiscrepancies,
        getOpenModulesList,
        resetOpenModuleById,
        resetAllOpenModules,
        refreshDemoOpenModules,
        verifyAdminPassword,
        applyThemeToDom,
        applyLegacyModeToDom
    };
})(window);
