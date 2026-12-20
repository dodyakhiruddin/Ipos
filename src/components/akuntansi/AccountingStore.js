/**
 * AccountingStore - Pusat State, COA (Daftar Perkiraan), Jurnal Ganda,
 * Buku Besar, Deposit, Setting Perkiraan, dan Tutup Tahun standar Toko iPos 5.0 Ultimate.
 * Terhubung langsung ke appState.wallets & modul Pulsa & Data / PPOB (Single Source of Truth).
 */
(function (global) {
    'use strict';

    const DEFAULT_COA_SEED = [
        { code: '1-0000', name: 'AKTIVA', type: 'AKTIVA', level: 1, isHeader: true, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '1-1000', name: 'Aktiva Lancar', type: 'AKTIVA', level: 2, isHeader: true, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '1-1100', name: 'Kas Tunai Laci Toko', type: 'AKTIVA', level: 3, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0, linkedWalletId: 'KAS_TOKO' },
        { code: '1-1200', name: 'Rekening Agen BRILink', type: 'AKTIVA', level: 3, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0, linkedWalletId: 'SALDO_BRILINK' },
        { code: '1-1400', name: 'Piutang Usaha / Pelanggan', type: 'AKTIVA', level: 3, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '1-1410', name: 'Piutang Lain-Lain (Non-Dagang)', type: 'AKTIVA', level: 3, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '1-1500', name: 'Persediaan Barang Dagang', type: 'AKTIVA', level: 3, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '1-1600', name: 'Deposit Supplier / Agen', type: 'AKTIVA', level: 3, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '1-2000', name: 'Aktiva Tetap', type: 'AKTIVA', level: 2, isHeader: true, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '1-2100', name: 'Peralatan & Perlengkapan Konter', type: 'AKTIVA', level: 3, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '1-2200', name: 'Akumulasi Penyusutan Peralatan', type: 'AKTIVA', level: 3, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },

        { code: '2-0000', name: 'KEWAJIBAN', type: 'KEWAJIBAN', level: 1, isHeader: true, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '2-1000', name: 'Kewajiban Lancar', type: 'KEWAJIBAN', level: 2, isHeader: true, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '2-1100', name: 'Hutang Usaha / Supplier', type: 'KEWAJIBAN', level: 3, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '2-1110', name: 'Hutang Lain-Lain (Non-Dagang)', type: 'KEWAJIBAN', level: 3, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '2-1200', name: 'Deposit Pelanggan / Uang Muka', type: 'KEWAJIBAN', level: 3, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },

        { code: '3-0000', name: 'MODAL / EKUITAS', type: 'MODAL', level: 1, isHeader: true, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '3-1000', name: 'Modal Pemilik Usaha', type: 'MODAL', level: 2, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '3-2000', name: 'Laba Ditahan', type: 'MODAL', level: 2, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '3-3000', name: 'Prive / Penarikan Pemilik', type: 'MODAL', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '3-9000', name: 'Ekuitas Saldo Awal', type: 'MODAL', level: 2, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },

        { code: '4-0000', name: 'PENDAPATAN', type: 'PENDAPATAN', level: 1, isHeader: true, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '4-1000', name: 'Penjualan Barang Dagang (POS)', type: 'PENDAPATAN', level: 2, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '4-1100', name: 'Retur & Potongan Penjualan', type: 'PENDAPATAN', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '4-2000', name: 'Pendapatan Pulsa, Data & PPOB', type: 'PENDAPATAN', level: 2, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '4-3000', name: 'Pendapatan Jasa & Admin BRILink', type: 'PENDAPATAN', level: 2, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '4-4000', name: 'Pendapatan Jasa Service HP', type: 'PENDAPATAN', level: 2, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },
        { code: '4-9000', name: 'Pendapatan Lain-Lain / Selisih Opname', type: 'PENDAPATAN', level: 2, isHeader: false, normalBalance: 'KREDIT', openingBalance: 0 },

        { code: '5-0000', name: 'HARGA POKOK PENJUALAN (HPP)', type: 'HPP', level: 1, isHeader: true, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '5-1000', name: 'HPP Barang Dagang', type: 'HPP', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '5-2000', name: 'Modal Deposit Pulsa & PPOB', type: 'HPP', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '5-3000', name: 'Modal Transaksi BRILink', type: 'HPP', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '5-4000', name: 'Biaya Sparepart & Bahan Service', type: 'HPP', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },

        { code: '6-0000', name: 'BIAYA OPERASIONAL', type: 'BIAYA', level: 1, isHeader: true, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '6-1000', name: 'Biaya Listrik, Air & Internet', type: 'BIAYA', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '6-2000', name: 'Biaya Gaji & Bonus Karyawan', type: 'BIAYA', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '6-3000', name: 'Biaya Sewa Tempat Usaha', type: 'BIAYA', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '6-4000', name: 'Biaya Perlengkapan, ATK & Transportasi', type: 'BIAYA', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '6-5000', name: 'Biaya Administrasi Bank / Transfer', type: 'BIAYA', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 },
        { code: '6-9000', name: 'Biaya Operasional Lain-Lain', type: 'BIAYA', level: 2, isHeader: false, normalBalance: 'DEBIT', openingBalance: 0 }
    ];

    const DEFAULT_ACC_SETTINGS = {
        kasUtama: '1-1100',
        rekBrilink: '1-1200',
        depositPpob: '',
        piutangUsaha: '1-1400',
        piutangNonDagang: '1-1410',
        persediaan: '1-1500',
        depositSupplier: '1-1600',
        hutangUsaha: '2-1100',
        hutangNonDagang: '2-1110',
        depositPelanggan: '2-1200',
        modalPemilik: '3-1000',
        labaDitahan: '3-2000',
        privePemilik: '3-3000',
        ekuitasSaldoAwal: '3-9000',
        penjualanPos: '4-1000',
        returPenjualan: '4-1100',
        pendapatanPpob: '4-2000',
        pendapatanBrilink: '4-3000',
        pendapatanService: '4-4000',
        pendapatanLain: '4-9000',
        hppBarang: '5-1000',
        modalPpob: '5-2000',
        modalBrilink: '5-3000',
        hppService: '5-4000',
        biayaAdminBank: '6-5000',
        biayaLain: '6-9000'
    };

    const LEGACY_WALLET_COA = {
        KAS_TOKO: '1-1100',
        SALDO_BRILINK: '1-1200'
    };

    function todayIso() {
        if (typeof global.getTodayIsoDate === 'function') return global.getTodayIsoDate();
        return new Date().toISOString().slice(0, 10);
    }

    function toIsoDay(d) {
        if (!d) return todayIso();
        if (typeof global.rptLocalDay === 'function') return global.rptLocalDay(d);
        const s = String(d).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        const dt = new Date(s);
        if (!Number.isNaN(dt.getTime())) {
            const pad = n => String(n).padStart(2, '0');
            return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
        }
        return s.slice(0, 10);
    }

    function buildLocalAwareIso(dateStr) {
        const now = new Date();
        const raw = String(dateStr || '').trim();
        if (!raw) return now.toISOString();
        if (raw.length > 10) return raw;
        if (raw === todayIso()) return now.toISOString();
        const parts = raw.split('-').map(Number);
        if (parts.length === 3 && parts.every(Number.isFinite)) {
            const dt = new Date(
                parts[0],
                parts[1] - 1,
                parts[2],
                now.getHours(),
                now.getMinutes(),
                now.getSeconds(),
                now.getMilliseconds()
            );
            if (!Number.isNaN(dt.getTime())) return dt.toISOString();
        }
        return now.toISOString();
    }

    function toChronoTimestampMs(dateVal) {
        if (!dateVal) return 0;
        if (dateVal instanceof Date) {
            const t = dateVal.getTime();
            return Number.isFinite(t) ? t : 0;
        }
        const s = String(dateVal).trim();
        if (!s) return 0;
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
            const [y, m, d] = s.split('-').map(Number);
            return new Date(y, m - 1, d, 0, 0, 0, 0).getTime() || 0;
        }
        const t = Date.parse(s);
        return Number.isFinite(t) ? t : 0;
    }

    function compareChronoEntries(a, b) {
        const dayA = toIsoDay(a?.date || '');
        const dayB = toIsoDay(b?.date || '');
        if (dayA !== dayB) return dayA.localeCompare(dayB);

        const ta = Number.isFinite(Number(a?.ts)) ? Number(a.ts) : toChronoTimestampMs(a?.date);
        const tb = Number.isFinite(Number(b?.ts)) ? Number(b.ts) : toChronoTimestampMs(b?.date);
        if (ta !== tb) return ta - tb;

        const refA = String(a?.sortRef || a?.ref || a?.noTransaksi || a?.id || '');
        const refB = String(b?.sortRef || b?.ref || b?.noTransaksi || b?.id || '');
        const refCmp = refA.localeCompare(refB);
        if (refCmp !== 0) return refCmp;

        const inA = (Number(a?.inn ?? a?.debit) || 0) > 0 ? 1 : 0;
        const inB = (Number(b?.inn ?? b?.debit) || 0) > 0 ? 1 : 0;
        if (inA !== inB) return inB - inA;

        return (Number(a?._idx) || 0) - (Number(b?._idx) || 0);
    }

    function getActiveUser() {
        return (global.currentUser && (global.currentUser.username || global.currentUser.name)) || 'ADMIN';
    }

    function getActiveBranchCode() {
        const raw = typeof global.getActiveLocationCode === 'function'
            ? global.getActiveLocationCode()
            : (global.currentUser?.location || 'UTM');
        return String(raw || 'UTM').trim().toUpperCase() || 'UTM';
    }

    function fmtRp(n) {
        const num = Math.round(Number(n) || 0);
        const abs = Math.abs(num).toLocaleString('id-ID');
        return num < 0 ? `-${abs}` : abs;
    }

    function esc(v) {
        if (typeof global.esc === 'function') return global.esc(v);
        return String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function getWalletIdForCoa(acc) {
        if (!acc) return '';
        const linked = String(acc.linkedWalletId || '').trim();
        if (linked) return linked;
        return String(acc.code || '').trim();
    }

    function isCashBankCoaAccount(acc, cfgOverride) {
        if (!acc || acc.isHeader) return false;
        if (String(acc.type || '').toUpperCase() !== 'AKTIVA') return false;
        if (String(acc.normalBalance || 'DEBIT').toUpperCase() === 'KREDIT') return false;
        const code = String(acc.code || '').trim().toUpperCase();
        if (!code) return false;
        const name = String(acc.name || '').trim();
        const cfg = cfgOverride || (global.appState && global.appState.accountingSettings) || DEFAULT_ACC_SETTINGS;
        const nonCashCodes = new Set(
            [cfg.piutangUsaha, cfg.piutangNonDagang, cfg.persediaan, cfg.depositSupplier]
                .filter(Boolean)
                .map(c => String(c).trim().toUpperCase())
        );
        if (nonCashCodes.has(code)) return false;
        if (/^1-[2-9]/.test(code)) return false;
        if (/piutang|persediaan|stok|inventory|barang dagang|deposit supplier|uang muka beli|peralatan|perlengkapan|penyusutan|akumulasi|aktiva tetap|tanah|gedung|bangunan|kendaraan|mesin|inventaris|dibayar dimuka|beban dibayar/i.test(name)) {
            return false;
        }
        if (/^1-1[456]/.test(code) && !/\b(kas|tunai|bank|rek|brilink|bca|bri|bni|mandiri|bsi|qris|edc|dana|ovo|gopay|shopeepay|linkaja|seabank|jago|server|pulsa|ppob|dompet|wallet|save\s*plus|dflash)\b/i.test(name)) {
            return false;
        }
        return true;
    }

    function inferCashAccountKind(acc, cfgOverride) {
        if (!acc) return 'TUNAI';
        const explicit = String(acc.walletType || '').trim().toUpperCase();
        if (explicit === 'TUNAI' || explicit === 'BANK' || explicit === 'SERVER') return explicit;
        const wid = getWalletIdForCoa(acc).toUpperCase();
        const code = String(acc.code || '').trim().toUpperCase();
        const name = String(acc.name || '').trim();
        const cfg = cfgOverride || (global.appState && global.appState.accountingSettings) || DEFAULT_ACC_SETTINGS;
        if (cfg.depositPpob && String(cfg.depositPpob).toUpperCase() === code) return 'SERVER';
        if (cfg.rekBrilink && String(cfg.rekBrilink).toUpperCase() === code) return 'BANK';
        if (wid === 'SALDO_BRILINK' || /^1-12/i.test(code) || /\b(bank|rek|rekening|brilink|bca|bri|bni|mandiri|bsi|cimb|btn|permata|danamon|seabank|jago|qris|edc)\b/i.test(name)) {
            return 'BANK';
        }
        if (wid === 'SALDO_PULSA' || /^1-13/i.test(code) || /\b(server|pulsa|ppob|deposit\s*server|e-?wallet|dana|ovo|gopay|shopee|linkaja|dflash|save\s*plus|digipos|mitra|agen)\b/i.test(name)) {
            return 'SERVER';
        }
        if (wid === 'KAS_TOKO' || (cfg.kasUtama && String(cfg.kasUtama).toUpperCase() === code) || /^1-11/i.test(code) || /\b(kas|tunai|laci|petty|cash)\b/i.test(name)) {
            return 'TUNAI';
        }
        return 'BANK';
    }

    function inferCashAccountColor(type) {
        if (type === 'TUNAI') return 'emerald';
        if (type === 'SERVER') return 'purple';
        return 'blue';
    }

    function syncCoaWallets(targetApp) {
        const app = targetApp || global.appState;
        if (!app || !Array.isArray(app.accountingCoa)) return [];
        if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};
        const prevMetaById = new Map(
            (Array.isArray(app.walletList) ? app.walletList : [])
                .filter(w => w && w.id)
                .map(w => [String(w.id), w])
        );
        const cfg = app.accountingSettings || DEFAULT_ACC_SETTINGS;
        const cashAccounts = app.accountingCoa
            .filter(a => isCashBankCoaAccount(a, cfg))
            .slice()
            .sort((a, b) => String(a.code).localeCompare(String(b.code)));

        const nextList = cashAccounts.map(acc => {
            const wid = getWalletIdForCoa(acc);
            if (app.wallets[wid] === undefined) {
                app.wallets[wid] = Math.round(Number(acc.openingBalance) || 0);
            }
            const prev = prevMetaById.get(wid);
            const inferredType = inferCashAccountKind(acc, cfg);
            return {
                id: wid,
                code: acc.code,
                name: acc.name || acc.code,
                type: inferredType,
                color: prev?.color || inferCashAccountColor(inferredType),
                desc: prev?.desc || `Akun Kas & Bank (${acc.code}) di Daftar Perkiraan`,
                isCoaAccount: true
            };
        });

        app.walletList = nextList;
        return nextList;
    }

    function ensureAccountingState() {
        const app = global.appState;
        if (!app) return null;

        if (!Array.isArray(app.accountingDeletedCoaCodes)) app.accountingDeletedCoaCodes = [];
        if (!Array.isArray(app.accountingCoa) || app.accountingCoa.length === 0) {
            app.accountingCoa = DEFAULT_COA_SEED.map(x => ({ ...x }));
        } else {
            const existingCodes = new Set(app.accountingCoa.map(a => a.code));
            const deletedSet = new Set(app.accountingDeletedCoaCodes.map(c => String(c || '').toUpperCase()));
            DEFAULT_COA_SEED.forEach(seed => {
                if (!existingCodes.has(seed.code) && !deletedSet.has(seed.code)) {
                    app.accountingCoa.push({ ...seed });
                }
            });
            app.accountingCoa.sort((a, b) => String(a.code).localeCompare(String(b.code)));
        }

        if (!Array.isArray(app.accountingJournals)) app.accountingJournals = [];
        if (!Array.isArray(app.customerDeposits)) app.customerDeposits = [];
        if (!Array.isArray(app.supplierDeposits)) app.supplierDeposits = [];
        if (!Array.isArray(app.yearClosings)) app.yearClosings = [];
        if (!Array.isArray(app.fundOpnames)) app.fundOpnames = [];
        if (!app.accountingSettings || typeof app.accountingSettings !== 'object') {
            app.accountingSettings = { ...DEFAULT_ACC_SETTINGS };
        } else {
            app.accountingSettings = { ...DEFAULT_ACC_SETTINGS, ...app.accountingSettings };
        }
        // Bersihkan rujukan ke akun opsional yang sudah tidak ada di COA
        const coaCodeSet = new Set(app.accountingCoa.map(a => String(a.code || '').toUpperCase()));
        if (app.accountingSettings.depositPpob && !coaCodeSet.has(String(app.accountingSettings.depositPpob).toUpperCase())) {
            app.accountingSettings.depositPpob = '';
        }
        if (app.accountingSettings.rekBrilink && !coaCodeSet.has(String(app.accountingSettings.rekBrilink).toUpperCase())) {
            app.accountingSettings.rekBrilink = '';
        }

        syncCoaWallets(app);
        return app;
    }

    function getCoaList() {
        const app = ensureAccountingState();
        if (!app) return [];
        return app.accountingCoa;
    }

    function getCashBankAccounts() {
        const app = ensureAccountingState();
        if (!app) return [];
        const cfg = app.accountingSettings || DEFAULT_ACC_SETTINGS;
        return app.accountingCoa
            .filter(a => isCashBankCoaAccount(a, cfg))
            .slice()
            .sort((a, b) => String(a.code).localeCompare(String(b.code)));
    }

    function getCashBankWalletList() {
        const app = ensureAccountingState();
        if (!app) return [];
        return syncCoaWallets(app);
    }

    function getAccountByCode(code) {
        return getCoaList().find(a => a.code === code) || null;
    }

    function getAccountName(code) {
        const acc = getAccountByCode(code);
        return acc ? acc.name : code;
    }

    function getAccountingSettings() {
        const app = ensureAccountingState();
        return app ? app.accountingSettings : { ...DEFAULT_ACC_SETTINGS };
    }

    function getFirstCashAccountCode(cfgOverride) {
        const app = ensureAccountingState();
        const cfg = cfgOverride || getAccountingSettings();
        if (cfg.kasUtama && getAccountByCode(cfg.kasUtama)) return cfg.kasUtama;
        const cashList = (app?.accountingCoa || []).filter(a => isCashBankCoaAccount(a, cfg));
        return cashList[0]?.code || cfg.kasUtama || '1-1100';
    }

    function getAccountBalanceByWalletId(walletId) {
        const app = ensureAccountingState();
        if (!app || !walletId) return 0;
        const key = String(walletId).trim();
        const acc = app.accountingCoa.find(a => !a.isHeader && (getWalletIdForCoa(a) === key || a.code === key));
        if (acc) return getAccountCurrentBalance(acc.code);
        return Number(app.wallets?.[key]) || 0;
    }

    function resolveAccountForWallet(walletId) {
        const app = ensureAccountingState();
        const cfg = getAccountingSettings();
        if (!walletId) return getFirstCashAccountCode(cfg);
        if (walletId === 'MODAL_LUAR' || walletId === 'MODAL_OWNER') return cfg.modalPemilik;
        if (walletId === 'PRIVE_OWNER') return cfg.privePemilik;
        if (walletId === 'PIUTANG_TEMPO') return cfg.piutangUsaha;
        if (walletId === 'UTANG_TEMPO') return cfg.hutangUsaha;
        if (walletId === 'POTONG_UTANG') return cfg.hutangUsaha;
        if (walletId === 'POTONG_PIUTANG') return cfg.piutangUsaha;
        const key = String(walletId).trim();
        const keyLower = key.toLowerCase();
        const matched = (app?.accountingCoa || []).find(a =>
            !a.isHeader && (a.linkedWalletId === key || a.code === key || String(a.name || '').trim().toLowerCase() === keyLower)
        );
        if (matched) return matched.code;
        const matchedWallet = (app?.walletList || []).find(w => w && (w.id === key || w.code === key || String(w.name || '').trim().toLowerCase() === keyLower));
        if (matchedWallet) {
            const byWid = (app?.accountingCoa || []).find(a => !a.isHeader && (a.linkedWalletId === matchedWallet.id || a.code === matchedWallet.code));
            if (byWid) return byWid.code;
        }
        if (LEGACY_WALLET_COA[key] && getAccountByCode(LEGACY_WALLET_COA[key])) return LEGACY_WALLET_COA[key];
        return getFirstCashAccountCode(cfg);
    }

    function mapExpenseCategoryToCoa(cat) {
        const s = String(cat || '').toLowerCase();
        if (s.includes('listrik') || s.includes('air') || s.includes('internet') || s.includes('pulsa')) return '6-1000';
        if (s.includes('gaji') || s.includes('karyawan') || s.includes('bonus')) return '6-2000';
        if (s.includes('sewa')) return '6-3000';
        if (s.includes('transport') || s.includes('atk') || s.includes('perlengkapan')) return '6-4000';
        if (s.includes('transfer') || s.includes('admin') || s.includes('bank')) return '6-5000';
        return getAccountingSettings().biayaLain || '6-9000';
    }

    function getPpobSourceAccountCode(cfg, fallback) {
        if (cfg.depositPpob && getAccountByCode(cfg.depositPpob)) return cfg.depositPpob;
        const server = (getCoaList() || []).find(a => !a.isHeader && isCashBankCoaAccount(a, cfg) && inferCashAccountKind(a, cfg) === 'SERVER');
        return server ? server.code : (fallback || getFirstCashAccountCode(cfg));
    }

    function buildAutoProjectedJournals() {
        const app = ensureAccountingState();
        if (!app) return [];
        const cfg = getAccountingSettings();
        const projected = [];
        const savedJournalRefs = new Set(
            (app.accountingJournals || [])
                .map(j => j.sourceRef)
                .filter(Boolean)
        );

        const pushJ = (id, date, category, desc, user, lines, sourceModule, extraProps = null) => {
            const cleanLines = (lines || []).filter(l => (Number(l.debit) || 0) > 0 || (Number(l.kredit) || 0) > 0);
            if (!cleanLines.length) return;
            const totD = cleanLines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
            const totK = cleanLines.reduce((s, l) => s + (Number(l.kredit) || 0), 0);
            const diff = totD - totK;
            const isUnbalanced = Math.abs(diff) > 1;
            const autoDiff = isUnbalanced ? diff : 0;
            if (isUnbalanced) {
                console.warn('[AccountingStore] Jurnal otomatis tidak seimbang (tidak diseimbangkan otomatis ke 3-9000):', id, { totD, totK, diff });
            }
            projected.push({
                id: `AUTO-${id}`,
                noTransaksi: id,
                date: date || todayIso(),
                category,
                description: desc || '-',
                user: user || 'SISTEM',
                isManual: false,
                isAuto: true,
                sourceModule,
                isUnbalanced,
                isAutoBalanced: false,
                autoBalanceDiff: autoDiff,
                ...(extraProps || {}),
                lines: cleanLines.map(l => ({
                    accountCode: l.accountCode,
                    accountName: l.accountName || getAccountName(l.accountCode),
                    debit: Math.round(Number(l.debit) || 0),
                    kredit: Math.round(Number(l.kredit) || 0),
                    memo: l.memo || ''
                }))
            });
        };

        const activeServiceDpById = new Map();
        (app.serviceTickets || []).forEach(st => {
            if (!st || !st.id || st.status === 'BATAL') return;
            const dpAmt = Math.max(0, Number(st.dp) || 0);
            if (dpAmt > 0 && st.dpWallet) {
                activeServiceDpById.set(String(st.id).trim(), st);
                const dpAcc = resolveAccountForWallet(st.dpWallet);
                pushJ(`${st.id}-DP`, st.date, 'PENJUALAN', `DP Service HP ${st.device || ''} - ${st.customer || ''}`.trim(), st.user || 'ADMIN', [
                    { accountCode: dpAcc, debit: dpAmt, kredit: 0, memo: 'Terima DP Service HP' },
                    { accountCode: cfg.depositPelanggan, debit: 0, kredit: dpAmt, memo: 'Uang Muka / DP Service HP' }
                ], 'SERVICE_DP', { sortRef: `${st.id}#0` });
            }
        });

        // 1. Transaksi Penjualan POS, PPOB, BRILink, Service
        (app.transactions || []).forEach(t => {
            if (!t || !t.id) return;
            const mod = String(t.module || 'POS').toUpperCase();
            const total = Math.max(0, Number(t.total) || 0);
            const modal = Math.max(0, Number(t.modal) || 0);
            const fallbackCash = getFirstCashAccountCode(cfg);
            const destAcc = resolveAccountForWallet(t.paymentMethod || fallbackCash);
            const srcAcc = resolveAccountForWallet(t.sourceWallet || (mod === 'BRILINK' ? (cfg.rekBrilink || fallbackCash) : getPpobSourceAccountCode(cfg, fallbackCash)));

            if (mod === 'PPOB' || mod === 'BRILINK' || mod === 'TRANSFER') {
                const revAcc = mod === 'PPOB' ? cfg.pendapatanPpob : cfg.pendapatanBrilink;
                const costAcc = mod === 'PPOB' ? cfg.modalPpob : cfg.modalBrilink;
                const isGrid = Boolean(t.ppob && t.ppob.isGridPpob);
                const bankLabel = t.ppob?.bankName || t.ppob?.fromName || '';
                const ketLabel = t.ppob?.serviceLabel || t.ppob?.provider || 'Jasa PPOB';
                const lines = [];
                if (total > 0) {
                    lines.push({
                        accountCode: destAcc,
                        debit: total,
                        kredit: 0,
                        memo: isGrid ? `Penerimaan Jasa ${ketLabel}${bankLabel ? ' (' + bankLabel + ')' : ''}` : `Penerimaan ${mod}`
                    });
                    lines.push({
                        accountCode: revAcc,
                        debit: 0,
                        kredit: total,
                        memo: isGrid ? `Pendapatan Jasa ${ketLabel}${bankLabel ? ' (' + bankLabel + ')' : ''}` : `Pendapatan ${mod}`
                    });
                }
                if (modal > 0) {
                    lines.push({ accountCode: costAcc, debit: modal, kredit: 0, memo: `Modal ${mod}` });
                    lines.push({ accountCode: srcAcc, debit: 0, kredit: modal, memo: `Potong saldo ${t.sourceWallet || mod}` });
                }
                pushJ(t.id, t.date, 'PPOB_BRILINK', t.description || `${mod} ${t.customer || ''}`, t.cashier || t.user, lines, mod);
            } else if (mod === 'SERVICE') {
                const linkedKey = String(t.serviceTicketId || t.id || '').trim();
                const tkt = activeServiceDpById.get(linkedKey)
                    || activeServiceDpById.get(String(t.id || '').trim())
                    || (app.serviceTickets || []).find(x => x && (x.id === linkedKey || x.id === t.id));
                const dpKey = tkt ? String(tkt.id || '').trim() : linkedKey;
                const dpAmt = Math.max(0, Number(t.dp ?? tkt?.dp) || 0);
                const remAmt = total - dpAmt;
                const lines = [];
                if (remAmt > 0) {
                    lines.push({
                        accountCode: destAcc,
                        debit: remAmt,
                        kredit: 0,
                        memo: t.paymentMethod === 'PIUTANG_TEMPO' ? 'Piutang Pelunasan Service' : 'Penerimaan Pelunasan Service'
                    });
                } else if (remAmt < 0) {
                    lines.push({
                        accountCode: destAcc,
                        debit: 0,
                        kredit: Math.abs(remAmt),
                        memo: 'Pengembalian Kelebihan DP Service'
                    });
                }
                if (dpAmt > 0) {
                    if (activeServiceDpById.has(dpKey)) {
                        lines.push({
                            accountCode: cfg.depositPelanggan,
                            debit: dpAmt,
                            kredit: 0,
                            memo: 'Alokasi DP Service HP'
                        });
                    } else {
                        lines.push({
                            accountCode: destAcc,
                            debit: dpAmt,
                            kredit: 0,
                            memo: 'Penerimaan Jasa Service'
                        });
                    }
                }
                if (total > 0) {
                    lines.push({ accountCode: cfg.pendapatanService, debit: 0, kredit: total, memo: 'Pendapatan Service HP' });
                }
                if (modal > 0) {
                    lines.push({ accountCode: cfg.hppService, debit: modal, kredit: 0, memo: 'Pemakaian Sparepart Service' });
                    lines.push({ accountCode: cfg.persediaan, debit: 0, kredit: modal, memo: 'Pengurangan Stok Sparepart' });
                }
                pushJ(t.id, t.date, 'PENJUALAN', t.description || `Service HP - ${t.customer || ''}`, t.user, lines, 'SERVICE', { sortRef: `${t.id}#1` });
            } else {
                const lines = [];
                if (total > 0) {
                    lines.push({ accountCode: destAcc, debit: total, kredit: 0, memo: t.paymentMethod === 'PIUTANG_TEMPO' ? 'Piutang Penjualan' : 'Penerimaan Penjualan' });
                    lines.push({ accountCode: cfg.penjualanPos, debit: 0, kredit: total, memo: 'Penjualan Barang Dagang' });
                }
                if (modal > 0) {
                    lines.push({ accountCode: cfg.hppBarang, debit: modal, kredit: 0, memo: 'HPP Penjualan Barang' });
                    lines.push({ accountCode: cfg.persediaan, debit: 0, kredit: modal, memo: 'Persediaan Barang Keluar' });
                }
                pushJ(t.id, t.date, 'PENJUALAN', t.description || `Penjualan ${t.customer || 'UMUM'}`, t.cashier || t.user, lines, 'POS');
            }
        });

        // 2. Retur Penjualan -> Penjualan
        (app.salesReturns || []).forEach(r => {
            if (!r || !r.id) return;
            const tot = Math.max(0, Number(r.total) || 0);
            const hpp = Math.max(0, (Number(r.cost) || 0) * (Number(r.qty) || 0));
            const payAcc = resolveAccountForWallet(r.wallet || getFirstCashAccountCode(cfg));
            const lines = [];
            if (tot > 0) {
                lines.push({ accountCode: cfg.returPenjualan, debit: tot, kredit: 0, memo: `Retur Jual ${r.itemName || ''}` });
                lines.push({ accountCode: payAcc, debit: 0, kredit: tot, memo: 'Pengembalian / Potong Piutang' });
            }
            if (hpp > 0) {
                lines.push({ accountCode: cfg.persediaan, debit: hpp, kredit: 0, memo: 'Stok Kembali dari Retur' });
                lines.push({ accountCode: cfg.hppBarang, debit: 0, kredit: hpp, memo: 'Koreksi HPP Retur' });
            }
            pushJ(r.id, r.date, 'PENJUALAN', `Retur Penjualan: ${r.itemName || ''} (${r.customer || 'UMUM'})`, r.user, lines, 'RETUR_JUAL');
        });

        // 3. Pembelian -> Pembelian (mendukung dpPo, deposit, taxAmount, discNota, otherCost)
        (app.purchaseRecords || []).forEach(r => {
            if (!r || !r.id) return;
            const tot = Math.max(0, Number(r.total) || 0);
            const dpPo = Math.max(0, Number(r.dpPo) || 0);
            const deposit = Math.max(0, Number(r.deposit) || 0);
            const rawTax = Math.max(0, Number(r.taxAmount) || 0);
            const discNota = Math.max(0, Number(r.discNota) || 0);
            const otherCost = Math.max(0, Number(r.otherCost) || 0);
            if (tot <= 0 && otherCost <= 0 && dpPo <= 0 && deposit <= 0) return;

            const ppnMode = String(r.ppnMode || 'Include').trim();
            const isNonTax = /^non/i.test(ppnMode);
            const isExcludeTax = ppnMode.toLowerCase() === 'exclude';
            const effectiveTax = isNonTax ? 0 : rawTax;
            const addTax = isExcludeTax ? effectiveTax : 0;

            const creditAcc = r.isTempo ? cfg.hutangUsaha : resolveAccountForWallet(r.sourceWallet || getFirstCashAccountCode(cfg));
            const hasDetails = dpPo > 0 || deposit > 0 || effectiveTax > 0 || discNota > 0 || otherCost > 0;
            const lines = [];

            if (!hasDetails) {
                lines.push({ accountCode: cfg.persediaan, debit: tot, kredit: 0, memo: `Persediaan Masuk (${r.qty || 0} item)` });
                lines.push({ accountCode: creditAcc, debit: 0, kredit: tot, memo: r.isTempo ? `Hutang ke ${r.supplier || '-'}` : `Bayar dari ${r.sourceWallet || '-'}` });
            } else {
                const persediaanAmt = Math.max(0, tot - addTax - otherCost + discNota - (isExcludeTax ? 0 : effectiveTax));
                const ppnAcc = (cfg.ppnMasukan && getAccountByCode(cfg.ppnMasukan)) ? cfg.ppnMasukan : cfg.persediaan;
                const dpAcc = cfg.depositSupplier || '1-1600';
                const biayaLainAcc = cfg.biayaLain || '6-9000';
                const pendapatanLainAcc = cfg.pendapatanLain || '4-9000';
                const netPayable = Math.max(0, tot - dpPo - deposit);

                if (persediaanAmt > 0) {
                    lines.push({ accountCode: cfg.persediaan, debit: persediaanAmt, kredit: 0, memo: `Persediaan Masuk (${r.qty || 0} item)` });
                }
                if (effectiveTax > 0) {
                    lines.push({ accountCode: ppnAcc, debit: effectiveTax, kredit: 0, memo: `PPN Masukan Pembelian (${ppnMode})` });
                }
                if (otherCost > 0) {
                    lines.push({ accountCode: biayaLainAcc, debit: otherCost, kredit: 0, memo: 'Biaya Lain-Lain Pembelian' });
                }
                if (discNota > 0) {
                    lines.push({ accountCode: pendapatanLainAcc, debit: 0, kredit: discNota, memo: 'Potongan Nota Pembelian' });
                }
                if (dpPo > 0) {
                    lines.push({ accountCode: dpAcc, debit: 0, kredit: dpPo, memo: 'Pemakaian DP PO' });
                }
                if (deposit > 0) {
                    lines.push({ accountCode: dpAcc, debit: 0, kredit: deposit, memo: 'Pemakaian Deposit Supplier' });
                }
                if (netPayable > 0) {
                    lines.push({ accountCode: creditAcc, debit: 0, kredit: netPayable, memo: r.isTempo ? `Hutang ke ${r.supplier || '-'}` : `Bayar dari ${r.sourceWallet || '-'}` });
                }
            }
            pushJ(r.id, r.date, 'PEMBELIAN', `Pembelian dari ${r.supplier || '-'}`, r.createdBy || r.user, lines, 'PEMBELIAN');
        });

        // 4. Retur & Cashback Pembelian -> Pembelian
        (app.purchaseReturns || []).forEach(r => {
            if (!r || !r.id) return;
            const tot = Math.max(0, Number(r.total) || 0);
            if (tot <= 0) return;
            const debAcc = resolveAccountForWallet(r.wallet || getFirstCashAccountCode(cfg));
            pushJ(r.id, r.date, 'PEMBELIAN', `Retur Pembelian: ${r.itemName || r.supplier || '-'}`, r.user, [
                { accountCode: debAcc, debit: tot, kredit: 0, memo: 'Pengembalian / Potong Hutang' },
                { accountCode: cfg.persediaan, debit: 0, kredit: tot, memo: 'Pengurangan Stok Retur Beli' }
            ], 'RETUR_BELI');
        });

        (app.purchaseCashbacks || []).forEach(r => {
            if (!r || !r.id) return;
            const amt = Math.max(0, Number(r.amount) || 0);
            if (amt <= 0) return;
            const debAcc = resolveAccountForWallet(r.wallet || getFirstCashAccountCode(cfg));
            pushJ(r.id, r.date, 'PEMBELIAN', `Cashback Pembelian: ${r.supplier || '-'}`, r.user, [
                { accountCode: debAcc, debit: amt, kredit: 0, memo: 'Penerimaan Cashback' },
                { accountCode: cfg.pendapatanLain, debit: 0, kredit: amt, memo: 'Pendapatan Cashback Pembelian' }
            ], 'CASHBACK_BELI');
        });

        // 5. Perakitan Voucher / Perdana -> Perakitan
        (app.voucherProductions || []).forEach(v => {
            if (!v || !v.id) return;
            const totalModal = Math.max(0, Number(v.totalModal) || 0);
            const totalZero = Math.max(0, Number(v.totalZeroCost) || 0);
            const totalInject = Math.max(0, Number(v.totalInject) || 0);
            const srcAcc = resolveAccountForWallet(v.sourceWallet || getPpobSourceAccountCode(cfg, getFirstCashAccountCode(cfg)));
            const lines = [];
            if (totalModal > 0) {
                lines.push({ accountCode: cfg.persediaan, debit: totalModal, kredit: 0, memo: `Hasil Perakitan ${v.assemblyType || 'VOUCHER'} (${v.totalQty || 0} pcs)` });
            }
            if (totalZero > 0) {
                lines.push({ accountCode: cfg.persediaan, debit: 0, kredit: totalZero, memo: `Pemakaian Bahan Baku (${v.zeroCode || '-'})` });
            }
            if (totalInject > 0) {
                lines.push({ accountCode: srcAcc, debit: 0, kredit: totalInject, memo: `Potong Saldo Inject (${v.sourceWallet || '-'})` });
            }
            if (lines.length >= 2) {
                pushJ(v.id, v.date, 'PERAKITAN', `Perakitan ${v.assemblyType || 'VOUCHER'}: ${v.note || v.zeroName || '-'}`, v.user, lines, 'PERAKITAN');
            }
        });

        // 6. Stok Opname -> Persediaan
        (app.stockOpnames || []).forEach(o => {
            if (!o || !o.id) return;
            const val = Number(o.totalValue) || 0;
            if (!val) return;
            const absVal = Math.abs(val);
            const lines = val > 0
                ? [
                    { accountCode: cfg.persediaan, debit: absVal, kredit: 0, memo: 'Penambahan Stok Opname' },
                    { accountCode: cfg.pendapatanLain, debit: 0, kredit: absVal, memo: 'Selisih Lebih Stok Opname' }
                ]
                : [
                    { accountCode: cfg.biayaLain, debit: absVal, kredit: 0, memo: 'Selisih Kurang Stok Opname' },
                    { accountCode: cfg.persediaan, debit: 0, kredit: absVal, memo: 'Pengurangan Stok Opname' }
                ];
            pushJ(o.id, o.date, 'PERSEDIAAN', `Stok Opname (${(o.items || []).length} barang)${o.note ? ' - ' + o.note : ''}`, o.user, lines, 'OPNAME');
        });

        // 6b. Item Masuk & Item Keluar (Modul Persediaan) -> Persediaan
        (app.stockIns || []).forEach(r => {
            if (!r || !r.id) return;
            const val = Math.max(0, Number(r.totalValue) || 0);
            if (!val) return;
            const contraAcc = (r.accountCode && getAccountByCode(r.accountCode)) ? r.accountCode : cfg.pendapatanLain;
            pushJ(r.id, r.date, 'PERSEDIAAN', `Item Masuk (${r.warehouse || 'UTM'}): ${r.reason || '-'}`, r.user, [
                { accountCode: cfg.persediaan, debit: val, kredit: 0, memo: `Item Masuk (${r.totalQty || 0} qty)` },
                { accountCode: contraAcc, debit: 0, kredit: val, memo: r.reason || 'Penyesuaian Item Masuk' }
            ], 'ITEM_MASUK');
        });

        (app.stockOuts || []).forEach(r => {
            if (!r || !r.id) return;
            const val = Math.max(0, Number(r.totalValue) || 0);
            if (!val) return;
            const expAcc = (r.accountCode && getAccountByCode(r.accountCode)) ? r.accountCode : cfg.biayaLain;
            pushJ(r.id, r.date, 'PERSEDIAAN', `Item Keluar (${r.warehouse || 'UTM'}): ${r.reason || '-'}`, r.user, [
                { accountCode: expAcc, debit: val, kredit: 0, memo: r.reason || 'Penyesuaian Item Keluar' },
                { accountCode: cfg.persediaan, debit: 0, kredit: val, memo: `Item Keluar (${r.totalQty || 0} qty)` }
            ], 'ITEM_KELUAR');
        });

        // 7. Biaya Operasional -> Kas
        (app.expenses || []).forEach(x => {
            if (!x || !x.id) return;
            const amt = Math.max(0, Number(x.amount) || 0);
            if (amt <= 0) return;
            const expAcc = mapExpenseCategoryToCoa(x.category);
            const walletAcc = resolveAccountForWallet(x.wallet || getFirstCashAccountCode(cfg));
            pushJ(x.id, x.date, 'KAS', `Biaya ${x.category || 'Operasional'}: ${x.desc || '-'}`, x.user, [
                { accountCode: expAcc, debit: amt, kredit: 0, memo: x.desc || x.category },
                { accountCode: walletAcc, debit: 0, kredit: amt, memo: `Pembayaran via ${x.wallet || '-'}` }
            ], 'BIAYA');
        });

        // 8. Mutasi Dana & PPOB Mutasi Internal -> Kas (jika belum tercatat di accountingJournals)
        (app.fundTransfers || []).forEach((f, fIdx) => {
            if (!f) return;
            const refId = f.id || `MTD-AUTO-${fIdx + 1}`;
            if (savedJournalRefs.has(refId) || (f.id && savedJournalRefs.has(f.id))) return;
            const amt = Math.max(0, Number(f.amount) || 0);
            if (amt <= 0) return;
            const fromAcc = resolveAccountForWallet(f.fromId || f.from);
            const toAcc = resolveAccountForWallet(f.toId || f.to);
            if (fromAcc === toAcc) return;
            pushJ(refId, f.date, 'KAS', `Mutasi Dana: ${f.from || f.fromId} -> ${f.to || f.toId}${f.note ? ' (' + f.note + ')' : ''}`, f.user, [
                { accountCode: toAcc, debit: amt, kredit: 0, memo: `Masuk ke ${f.to || f.toId}` },
                { accountCode: fromAcc, debit: 0, kredit: amt, memo: `Keluar dari ${f.from || f.fromId}` }
            ], 'MUTASI_DANA');
        });

        // 9. Saldo Awal Piutang & Utang -> Posting ke Jurnal & Buku Besar (Lawan: Modal / Ekuitas Saldo Awal)
        //    Serta Pelunasan & Transaksi Baru Utang/Piutang -> Kas
        const openingCutOffDay = getOpeningCutOffDateIso(app);
        (app.debtsReceivables || []).forEach(d => {
            if (!d || !d.id) return;
            const isP = d.type === 'PIUTANG';
            const customAcc = d.accountCode && getAccountByCode(d.accountCode);
            const debtAcc = (customAcc && !customAcc.isHeader)
                ? customAcc.code
                : (d.isNonTrade
                    ? (isP ? cfg.piutangNonDagang : cfg.hutangNonDagang)
                    : (isP ? cfg.piutangUsaha : cfg.hutangUsaha));
            const srvKey = String(d.id).replace(/^PIU/i, 'SRV');
            const hasActiveServiceDp = isP && (activeServiceDpById.has(srvKey) || activeServiceDpById.has(String(d.id)));

            if (d.isOpeningBalance) {
                const amt = Math.max(0, Math.round(Number(d.totalAmount) || 0));
                if (amt > 0) {
                    const eqAcc = cfg.ekuitasSaldoAwal || '3-9000';
                    const invNo = String(d.sourceDocNo || d.id).trim();
                    const jDate = d.openingDate ? toIsoDay(d.openingDate) : openingCutOffDay;
                    const invDateIso = d.date ? toIsoDay(d.date) : jDate;
                    const memoTxt = `${isP ? 'Saldo Awal Piutang' : 'Saldo Awal Utang'} ${d.party || ''} (${invNo}, Tgl ${invDateIso})`.trim();
                    const lines = isP
                        ? [
                            { accountCode: debtAcc, debit: amt, kredit: 0, memo: memoTxt },
                            { accountCode: eqAcc, debit: 0, kredit: amt, memo: memoTxt }
                        ]
                        : [
                            { accountCode: eqAcc, debit: amt, kredit: 0, memo: memoTxt },
                            { accountCode: debtAcc, debit: 0, kredit: amt, memo: memoTxt }
                        ];
                    pushJ(
                        invNo,
                        jDate,
                        'SALDO_AWAL',
                        `${isP ? 'Saldo Awal Piutang' : 'Saldo Awal Utang'} - ${d.party || '-'} (${invNo})`,
                        d.user || 'ADMIN',
                        lines,
                        isP ? 'SALDO_AWAL_PIUTANG' : 'SALDO_AWAL_HUTANG',
                        {
                            isSubLedgerOpening: true,
                            subType: isP ? 'saldo_awal_piutang' : 'saldo_awal_hutang',
                            sortRef: `SA#${invNo}`
                        }
                    );
                }
            } else if (d.manual && d.initWallet && d.initWallet !== 'NONE') {
                const amt = Math.max(0, Number(d.totalAmount) || 0);
                const wAcc = resolveAccountForWallet(d.initWallet);
                if (amt > 0) {
                    const lines = isP
                        ? [
                            { accountCode: debtAcc, debit: amt, kredit: 0, memo: `Piutang ${d.party}` },
                            { accountCode: wAcc, debit: 0, kredit: amt, memo: `Dana keluar ${d.initWallet}` }
                        ]
                        : [
                            { accountCode: wAcc, debit: amt, kredit: 0, memo: `Dana masuk ${d.initWallet}` },
                            { accountCode: debtAcc, debit: 0, kredit: amt, memo: `Hutang ${d.party}` }
                        ];
                    pushJ(d.id, d.date, 'KAS', `${isP ? 'Pencatatan Piutang' : 'Pencatatan Hutang'} - ${d.party}`, d.user, lines, 'HUTANG_PIUTANG');
                }
            }

            (Array.isArray(d.payments) ? d.payments : []).forEach((p, pidx) => {
                if (hasActiveServiceDp && p?.note === 'DP Tanda Terima Service') return;
                const pAmt = Math.max(0, Number(p.amount) || 0);
                const pDisc = Math.max(0, Number(p.discount) || 0);
                const totalSettled = pAmt + pDisc;
                if (totalSettled <= 0 || !p.wallet || p.wallet === 'BG_PENDING') return;
                const wAcc = resolveAccountForWallet(p.accountCode || p.wallet);
                const lines = isP
                    ? [
                        ...(pAmt > 0 ? [{ accountCode: wAcc, debit: pAmt, kredit: 0, memo: `Terima Cicilan Piutang ${d.party}` }] : []),
                        ...(pDisc > 0 ? [{ accountCode: cfg.returPenjualan || cfg.biayaLain || '4-1100', debit: pDisc, kredit: 0, memo: `Potongan Piutang ${d.id}` }] : []),
                        { accountCode: debtAcc, debit: 0, kredit: totalSettled, memo: `Pelunasan Piutang ${d.id}` }
                    ]
                    : [
                        { accountCode: debtAcc, debit: totalSettled, kredit: 0, memo: `Pembayaran Hutang ${d.id}${p.paymentId ? ' (' + p.paymentId + ')' : ''}` },
                        ...(pAmt > 0 ? [{ accountCode: wAcc, debit: 0, kredit: pAmt, memo: `Bayar ke ${d.party}` }] : []),
                        ...(pDisc > 0 ? [{ accountCode: cfg.pendapatanLain || '4-9000', debit: 0, kredit: pDisc, memo: `Potongan Pembelian ${d.id}` }] : [])
                    ];
                const refId = p.paymentId ? `${p.paymentId}-${d.id}-${pidx + 1}` : `${d.id}-BYR${pidx + 1}`;
                pushJ(refId, p.date || d.date, 'KAS', `${isP ? 'Bayar Piutang' : 'Bayar Hutang'} ${d.party}`, p.user || 'ADMIN', lines, 'PEMBAYARAN_HP', {
                    sortRef: `${d.id}#BYR${String(pidx + 1).padStart(4, '0')}`
                });
            });
        });

        // 9b. Saldo Awal Persediaan Barang Dagang -> Debit Persediaan Barang Dagang, Kredit Modal / Ekuitas Saldo Awal
        const saiList = Array.isArray(app.saldoAwalItems) ? app.saldoAwalItems : [];
        if (saiList.length > 0) {
            const openingJournal = (app.accountingJournals || []).find(j => j && j.noTransaksi === '0001/SA/UTM');
            const persCode = cfg.persediaan || '1-1500';
            const hasExplicitPersInOpeningJournal = Boolean(
                openingJournal && (openingJournal.lines || []).some(l =>
                    String(l?.accountCode || '').trim().toUpperCase() === String(persCode).trim().toUpperCase()
                    && ((Number(l.debit) || 0) > 0 || (Number(l.kredit) || 0) > 0)
                )
            );
            if (!hasExplicitPersInOpeningJournal) {
                const totalSaiValue = Math.round(saiList.reduce((sum, r) => {
                    const q = Math.max(0, Number(r?.qty) || 0);
                    const c = Math.max(0, Number(r?.cost) || 0);
                    return sum + (q * c);
                }, 0));
                if (totalSaiValue > 0) {
                    const eqAcc = cfg.ekuitasSaldoAwal || '3-9000';
                    pushJ(
                        'SALDO-AWAL-ITEM',
                        openingCutOffDay,
                        'SALDO_AWAL',
                        `Saldo Awal Persediaan Barang Dagang (${saiList.length} item)`,
                        'ADMIN',
                        [
                            { accountCode: persCode, debit: totalSaiValue, kredit: 0, memo: `Saldo Awal Persediaan (${saiList.length} item)` },
                            { accountCode: eqAcc, debit: 0, kredit: totalSaiValue, memo: 'Ekuitas Saldo Awal Persediaan' }
                        ],
                        'SALDO_AWAL_PERSEDIAAN',
                        {
                            isSubLedgerOpening: true,
                            subType: 'saldo_awal_persediaan',
                            sortRef: 'SA#INV'
                        }
                    );
                }
            }
        }

        return projected;
    }

    function getAllJournals(filters = {}) {
        const app = ensureAccountingState();
        if (!app) return [];
        const saved = (app.accountingJournals || []).map(j => ({
            ...j,
            lines: (j.lines || []).map(l => ({
                ...l,
                accountName: l.accountName || getAccountName(l.accountCode),
                debit: Math.round(Number(l.debit) || 0),
                kredit: Math.round(Number(l.kredit) || 0)
            }))
        }));
        const autoList = buildAutoProjectedJournals();
        let all = [...saved, ...autoList];

        all.sort((a, b) => {
            const ta = Date.parse(a.date) || 0;
            const tb = Date.parse(b.date) || 0;
            if (tb !== ta) return tb - ta;
            return String(b.noTransaksi || b.id).localeCompare(String(a.noTransaksi || a.id));
        });

        if (filters.category && filters.category !== 'SEMUA') {
            all = all.filter(j => {
                if (filters.category === 'MANUAL') return Boolean(j.isManual);
                return j.category === filters.category;
            });
        }
        if (filters.startDate) {
            all = all.filter(j => toIsoDay(j.date) >= filters.startDate);
        }
        if (filters.endDate) {
            all = all.filter(j => toIsoDay(j.date) <= filters.endDate);
        }
        if (filters.keyword) {
            const q = filters.keyword.trim().toLowerCase();
            if (q) {
                all = all.filter(j => {
                    const head = `${j.noTransaksi || ''} ${j.description || ''} ${j.category || ''} ${j.user || ''}`.toLowerCase();
                    if (head.includes(q)) return true;
                    return (j.lines || []).some(l =>
                        `${l.accountCode} ${l.accountName} ${l.memo || ''}`.toLowerCase().includes(q)
                    );
                });
            }
        }
        return all;
    }

    function computeWalletNetMovements(targetApp, wid) {
        const app = targetApp || ensureAccountingState();
        if (!app || !wid) return 0;
        if (app === global.appState && typeof global.collectCashMovements === 'function') {
            try {
                const collected = global.collectCashMovements();
                const mv = Array.isArray(collected?.mv) ? collected.mv : [];
                return Math.round(mv.reduce((sum, m) => {
                    if (!m || m.wid !== wid || m.src === 'OPEN') return sum;
                    return sum + (Number(m.inn) || 0) - (Number(m.out) || 0);
                }, 0));
            } catch (_) {}
        }
        const cfg = app.accountingSettings || DEFAULT_ACC_SETTINGS;
        const acc = (app.accountingCoa || []).find(a => !a.isHeader && getWalletIdForCoa(a) === wid && isCashBankCoaAccount(a, cfg));
        if (!acc) return 0;
        let net = 0;
        getAllJournals().forEach(j => {
            if (!j || j.noTransaksi === '0001/SA/UTM' || (j.category === 'SALDO_AWAL' && !j.isSubLedgerOpening) || j.category === 'TUTUP_TAHUN') return;
            (j.lines || []).forEach(l => {
                if (l.accountCode !== acc.code) return;
                net += (Number(l.debit) || 0) - (Number(l.kredit) || 0);
            });
        });
        return Math.round(net);
    }

    function hasExplicitOpeningBalanceForAccount(acc, targetApp) {
        const app = targetApp || ensureAccountingState();
        if (!app || !acc || acc.isHeader) return false;
        const hasOpeningJournal = (app.accountingJournals || []).some(j => j && (j.noTransaksi === '0001/SA/UTM' || j.category === 'SALDO_AWAL'));
        if (hasOpeningJournal) return true;
        if (Math.round(Number(acc.openingBalance) || 0) !== 0) return true;
        const cfg = app.accountingSettings || DEFAULT_ACC_SETTINGS;
        if (isCashBankCoaAccount(acc, cfg)) {
            const wid = getWalletIdForCoa(acc);
            if (app.openingBalances?.wallets && Object.prototype.hasOwnProperty.call(app.openingBalances.wallets, wid)) {
                return true;
            }
        }
        return false;
    }

    function hasExplicitOpeningBalanceForWallet(walletId) {
        const app = ensureAccountingState();
        if (!app || !walletId) return false;
        const key = String(walletId).trim();
        const cfg = app.accountingSettings || DEFAULT_ACC_SETTINGS;
        const acc = (app.accountingCoa || []).find(a => !a.isHeader && isCashBankCoaAccount(a, cfg) && (getWalletIdForCoa(a) === key || a.code === key));
        if (acc) return hasExplicitOpeningBalanceForAccount(acc, app);
        return Boolean(app.openingBalances?.wallets && Object.prototype.hasOwnProperty.call(app.openingBalances.wallets, key));
    }

    function getAccountOpeningBalance(code) {
        const app = ensureAccountingState();
        const acc = getAccountByCode(code);
        if (!app || !acc || acc.isHeader) return 0;

        const openingJournal = (app.accountingJournals || []).find(j => j && j.noTransaksi === '0001/SA/UTM');
        if (openingJournal) {
            let saBal = 0;
            (openingJournal.lines || []).forEach(l => {
                if (l.accountCode !== acc.code) return;
                const d = Number(l.debit) || 0;
                const k = Number(l.kredit) || 0;
                saBal += acc.normalBalance === 'KREDIT' ? (k - d) : (d - k);
            });
            return Math.round(saBal);
        }

        const rawOb = Math.round(Number(acc.openingBalance) || 0);
        if (rawOb !== 0) return rawOb;

        const cfg = app.accountingSettings || DEFAULT_ACC_SETTINGS;
        if (isCashBankCoaAccount(acc, cfg)) {
            const wid = getWalletIdForCoa(acc);
            if (app.openingBalances?.wallets && Object.prototype.hasOwnProperty.call(app.openingBalances.wallets, wid)) {
                return Math.round(Number(app.openingBalances.wallets[wid]) || 0);
            }
            if (app.wallets && app.wallets[wid] !== undefined) {
                return Math.round((Number(app.wallets[wid]) || 0) - computeWalletNetMovements(app, wid));
            }
        }

        return 0;
    }

    function getAccountOpeningBalanceByWalletId(walletId) {
        const app = ensureAccountingState();
        if (!app || !walletId) return 0;
        const key = String(walletId).trim();
        const cfg = app.accountingSettings || DEFAULT_ACC_SETTINGS;
        const acc = (app.accountingCoa || []).find(a => !a.isHeader && isCashBankCoaAccount(a, cfg) && (getWalletIdForCoa(a) === key || a.code === key));
        if (acc) return getAccountOpeningBalance(acc.code);
        if (app.openingBalances?.wallets && Object.prototype.hasOwnProperty.call(app.openingBalances.wallets, key)) {
            return Math.round(Number(app.openingBalances.wallets[key]) || 0);
        }
        return Math.round((Number(app.wallets?.[key]) || 0) - computeWalletNetMovements(app, key));
    }

    function syncOpeningJournalBalanceForAccount(targetApp, acc, openingVal) {
        const app = targetApp || ensureAccountingState();
        if (!app || !acc || acc.isHeader) return;
        const cfg = app.accountingSettings || DEFAULT_ACC_SETTINGS;
        const cleanVal = Math.round(Number(openingVal) || 0);
        acc.openingBalance = cleanVal;

        if (isCashBankCoaAccount(acc, cfg)) {
            const wid = getWalletIdForCoa(acc);
            if (app.openingBalances?.wallets) {
                app.openingBalances.wallets[wid] = cleanVal;
            }
        }

        if (!Array.isArray(app.accountingJournals)) return;
        const saIdx = app.accountingJournals.findIndex(j => j && j.noTransaksi === '0001/SA/UTM');
        if (saIdx < 0) return;

        const saJrn = app.accountingJournals[saIdx];
        const eqCode = cfg.ekuitasSaldoAwal || '3-9000';
        const filtered = (saJrn.lines || []).filter(l => l && l.accountCode !== acc.code && l.accountCode !== eqCode);
        if (cleanVal > 0) {
            filtered.push({
                accountCode: acc.code,
                accountName: acc.name,
                debit: acc.normalBalance === 'DEBIT' ? cleanVal : 0,
                kredit: acc.normalBalance === 'KREDIT' ? cleanVal : 0,
                memo: 'Saldo Awal Perkiraan'
            });
        } else if (cleanVal < 0) {
            const absV = Math.abs(cleanVal);
            filtered.push({
                accountCode: acc.code,
                accountName: acc.name,
                debit: acc.normalBalance === 'KREDIT' ? absV : 0,
                kredit: acc.normalBalance === 'DEBIT' ? absV : 0,
                memo: 'Saldo Awal Perkiraan (Minus)'
            });
        }
        const eqAcc = getAccountByCode(eqCode);
        const eqOb = Math.round(Number(eqAcc?.openingBalance) || 0);
        if (eqOb !== 0 && eqAcc) {
            filtered.push({
                accountCode: eqCode,
                accountName: eqAcc.name,
                debit: eqOb < 0 ? Math.abs(eqOb) : 0,
                kredit: eqOb > 0 ? eqOb : 0,
                memo: 'Saldo Awal Perkiraan'
            });
        }
        const totD = filtered.reduce((s, l) => s + (Number(l.debit) || 0), 0);
        const totK = filtered.reduce((s, l) => s + (Number(l.kredit) || 0), 0);
        const diff = totD - totK;
        if (diff !== 0) {
            const existingEq = filtered.find(l => l.accountCode === eqCode);
            if (existingEq) {
                if (diff > 0) existingEq.kredit += diff;
                else existingEq.debit += Math.abs(diff);
            } else {
                filtered.push({
                    accountCode: eqCode,
                    accountName: getAccountName(eqCode),
                    debit: diff < 0 ? Math.abs(diff) : 0,
                    kredit: diff > 0 ? diff : 0,
                    memo: 'Penyeimbang Saldo Awal'
                });
            }
        }
        if (filtered.length > 0) {
            saJrn.lines = filtered;
        } else {
            app.accountingJournals.splice(saIdx, 1);
        }
    }

    function getAccountCurrentBalance(code) {
        const app = ensureAccountingState();
        const acc = getAccountByCode(code);
        if (!acc || acc.isHeader) return 0;

        // Single Source of Truth: Akun Kas & Bank membaca langsung dari appState.wallets
        const cfg = getAccountingSettings();
        if (isCashBankCoaAccount(acc, cfg) && app.wallets) {
            const wid = getWalletIdForCoa(acc);
            if (app.wallets[wid] !== undefined) {
                return Number(app.wallets[wid]) || 0;
            }
        }

        const journals = getAllJournals();
        let bal = getAccountOpeningBalance(code);

        journals.forEach(j => {
            if (!j || j.noTransaksi === '0001/SA/UTM' || (j.category === 'SALDO_AWAL' && !j.isSubLedgerOpening)) return;
            (j.lines || []).forEach(l => {
                if (l.accountCode !== code) return;
                const d = Number(l.debit) || 0;
                const k = Number(l.kredit) || 0;
                bal += acc.normalBalance === 'KREDIT' ? (k - d) : (d - k);
            });
        });

        // Jika akun adalah Persediaan dan belum ada jurnal opname/pembelian yang mengisi stok awal fisik, tambahkan stok fisik live bila belum ada jurnal SA
        const hasOpeningJournal = (app.accountingJournals || []).some(j => j && j.noTransaksi === '0001/SA/UTM');
        if (!hasOpeningJournal && code === getAccountingSettings().persediaan) {
            const physicalVal = typeof global.getTotalPhysicalStockAssetValue === 'function'
                ? Number(global.getTotalPhysicalStockAssetValue()) || 0
                : 0;
            if (bal === 0 && physicalVal > 0) return physicalVal;
        }

        return bal;
    }

    function getJournalMovementForAccount(code) {
        const acc = getAccountByCode(code);
        if (!acc) return 0;
        let bal = 0;
        getAllJournals().forEach(j => {
            if (!j || j.noTransaksi === '0001/SA/UTM' || (j.category === 'SALDO_AWAL' && !j.isSubLedgerOpening)) return;
            (j.lines || []).forEach(l => {
                if (l.accountCode !== code) return;
                const d = Number(l.debit) || 0;
                const k = Number(l.kredit) || 0;
                bal += acc.normalBalance === 'KREDIT' ? (k - d) : (d - k);
            });
        });
        return bal;
    }

    function getCashReconciliation() {
        const app = ensureAccountingState();
        if (!app) return [];
        return getCashBankAccounts().map(a => {
            const wid = getWalletIdForCoa(a);
            const walletBalance = Math.round(Number(app.wallets?.[wid]) || 0);
            const openingBal = getAccountOpeningBalance(a.code);
            const journalBalance = Math.round(openingBal + getJournalMovementForAccount(a.code));
            return { code: a.code, name: a.name, walletBalance, journalBalance, diff: walletBalance - journalBalance };
        }).filter(r => r.diff !== 0);
    }

    function getAutoBalancedJournals() {
        return buildAutoProjectedJournals().filter(j => j.isUnbalanced || j.isAutoBalanced || Math.abs(j.autoBalanceDiff || 0) > 1);
    }

    function getDailyCashPosition(accountCode, isoDayInput) {
        const app = ensureAccountingState();
        const acc = getAccountByCode(accountCode);
        if (!app || !acc) return null;
        const day = toIsoDay(isoDayInput || todayIso());
        const journals = getAllJournals();
        const hasSA = journals.some(j => j.noTransaksi === '0001/SA/UTM');
        let opening = hasSA ? 0 : getAccountOpeningBalance(accountCode);
        let masuk = 0, keluar = 0, adjOpname = 0;
        journals.forEach(j => {
            const jd = toIsoDay(j.date);
            const isSA = j.noTransaksi === '0001/SA/UTM' || j.category === 'SALDO_AWAL';
            (j.lines || []).forEach(l => {
                if (l.accountCode !== accountCode) return;
                const d = Number(l.debit) || 0;
                const k = Number(l.kredit) || 0;
                const delta = acc.normalBalance === 'KREDIT' ? (k - d) : (d - k);
                if (isSA) {
                    if (jd <= day) opening += delta;
                    return;
                }
                if (jd < day) { opening += delta; return; }
                if (jd > day) return;
                if (j.isOpnameAdjustment) { adjOpname += delta; return; }
                if (delta >= 0) masuk += delta; else keluar += -delta;
            });
        });
        const key = String(accountCode).toUpperCase();
        const opnamed = (app.fundOpnames || []).some(o => o && toIsoDay(o.dateTime || o.date) === day
            && (o.checkedLines || o.lines || []).some(r => String(r.accountCode || '').toUpperCase() === key));
        const wid = getWalletIdForCoa(acc);
        return {
            code: acc.code,
            name: acc.name,
            day,
            opening: Math.round(opening),
            masuk: Math.round(masuk),
            keluar: Math.round(keluar),
            adjOpname: Math.round(adjOpname),
            closing: Math.round(opening + masuk - keluar + adjOpname),
            opnamed,
            walletBalance: day >= todayIso() ? Math.round(Number(app.wallets?.[wid]) || 0) : null
        };
    }

    function getDailyCashPositions(isoDayInput) {
        return getCashBankAccounts().map(a => getDailyCashPosition(a.code, isoDayInput)).filter(Boolean);
    }

    function getUnopnamedCashAccounts(isoDayInput) {
        return getDailyCashPositions(isoDayInput).filter(r => !r.opnamed);
    }

    function getCashOpnameDailyNet(isoDayInput) {
        const app = ensureAccountingState();
        const day = toIsoDay(isoDayInput || todayIso());
        let income = 0, expense = 0;
        (app?.accountingJournals || []).forEach(j => {
            if (!j || !j.isOpnameAdjustment || toIsoDay(j.date) !== day) return;
            (j.lines || []).forEach(l => {
                const code = String(l.accountCode || '').trim().toUpperCase();
                if (code === '4-9000' || code === '4-900') income += (Number(l.kredit) || 0) - (Number(l.debit) || 0);
                else if (code === '6-9000' || code === '5-900') expense += (Number(l.debit) || 0) - (Number(l.kredit) || 0);
            });
        });
        return { day, income: Math.round(income), expense: Math.round(expense), net: Math.round(income - expense) };
    }

    function getHeaderRollupBalance(headerCode) {
        const prefix = String(headerCode || '').replace(/0+$/, '');
        return getCoaList()
            .filter(a => !a.isHeader && a.code.startsWith(prefix))
            .reduce((sum, a) => {
                const b = getAccountCurrentBalance(a.code);
                const parent = getAccountByCode(headerCode);
                if (parent && a.normalBalance !== parent.normalBalance) return sum - b;
                return sum + b;
            }, 0);
    }

    function getLedgerForAccount(accountCode, startDate = '', endDate = '') {
        const acc = getAccountByCode(accountCode);
        if (!acc) return { account: null, openingBalance: 0, totalDebit: 0, totalKredit: 0, closingBalance: 0, rows: [] };

        const allJournals = getAllJournals();
        const flatItems = [];
        let seq = 0;

        allJournals.forEach(j => {
            if (!j || j.noTransaksi === '0001/SA/UTM' || (j.category === 'SALDO_AWAL' && !j.isSubLedgerOpening)) return;
            (j.lines || []).forEach(l => {
                if (l.accountCode !== accountCode) return;
                const d = Number(l.debit) || 0;
                const k = Number(l.kredit) || 0;
                if (!d && !k) return;
                flatItems.push({
                    j,
                    l,
                    date: j.date,
                    ts: toChronoTimestampMs(j.date),
                    ref: j.noTransaksi || j.id,
                    sortRef: j.sortRef || j.noTransaksi || j.id,
                    debit: d,
                    kredit: k,
                    inn: acc.normalBalance === 'KREDIT' ? k : d,
                    _idx: seq++
                });
            });
        });

        flatItems.sort(compareChronoEntries);

        let running = getAccountOpeningBalance(accountCode);
        const rows = [];
        let openingAtStart = running;
        let totalDebit = 0;
        let totalKredit = 0;
        let capturedStart = !startDate;

        flatItems.forEach(({ j, l, debit: d, kredit: k }) => {
            const day = toIsoDay(j.date);
            const delta = acc.normalBalance === 'KREDIT' ? (k - d) : (d - k);

            if (startDate && day < startDate) {
                running += delta;
                openingAtStart = running;
                return;
            }
            if (!capturedStart) {
                openingAtStart = running;
                capturedStart = true;
            }
            if (endDate && day > endDate) return;

            running += delta;
            totalDebit += d;
            totalKredit += k;
            rows.push({
                date: j.date,
                noTransaksi: j.noTransaksi || j.id,
                category: j.category,
                description: l.memo ? `${j.description} — ${l.memo}` : j.description,
                debit: d,
                kredit: k,
                balance: running
            });
        });

        return {
            account: acc,
            openingBalance: openingAtStart,
            totalDebit,
            totalKredit,
            closingBalance: running,
            rows
        };
    }

    function getPrevIsoDay(isoDay) {
        const clean = toIsoDay(isoDay || todayIso());
        const parts = clean.split('-').map(Number);
        if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return clean;
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        d.setDate(d.getDate() - 1);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function getNeracaSnapshot(cutoffDate = '') {
        const app = ensureAccountingState();
        const cutoffDay = toIsoDay(cutoffDate || todayIso());
        const coa = getCoaList().filter(a => !a.isHeader);
        const coaByCode = new Map(coa.map(a => [String(a.code || '').trim(), a]));

        const allJournals = getAllJournals();
        const hasOpeningJournal = allJournals.some(j => j && j.noTransaksi === '0001/SA/UTM');

        const totalsByCode = new Map();
        const addAmt = (code, debit, kredit) => {
            const key = String(code || '').trim();
            if (!key) return;
            let cur = totalsByCode.get(key);
            if (!cur) {
                cur = { debit: 0, kredit: 0 };
                totalsByCode.set(key, cur);
            }
            cur.debit += Number(debit) || 0;
            cur.kredit += Number(kredit) || 0;
        };

        if (!hasOpeningJournal) {
            coa.forEach(acc => {
                const ob = hasExplicitOpeningBalanceForAccount(acc, app)
                    ? getAccountOpeningBalance(acc.code)
                    : (Number(acc.openingBalance) || 0);
                if (!ob) return;
                if (acc.normalBalance === 'KREDIT') {
                    addAmt(acc.code, ob < 0 ? Math.abs(ob) : 0, ob > 0 ? ob : 0);
                } else {
                    addAmt(acc.code, ob > 0 ? ob : 0, ob < 0 ? Math.abs(ob) : 0);
                }
            });
        }

        allJournals.forEach(j => {
            if (!j) return;
            const day = toIsoDay(j.date);
            if (cutoffDay && day > cutoffDay) return;
            (j.lines || []).forEach(l => {
                addAmt(l.accountCode, l.debit, l.kredit);
            });
        });

        const aktivaRows = coa
            .filter(a => a.type === 'AKTIVA')
            .map(a => {
                const sums = totalsByCode.get(String(a.code || '').trim()) || { debit: 0, kredit: 0 };
                const val = sums.debit - sums.kredit;
                return { code: a.code, name: a.name, normalBalance: a.normalBalance, val };
            });

        const pasivaRows = coa
            .filter(a => a.type === 'KEWAJIBAN' || a.type === 'MODAL')
            .map(a => {
                const sums = totalsByCode.get(String(a.code || '').trim()) || { debit: 0, kredit: 0 };
                const val = sums.kredit - sums.debit;
                return { code: a.code, name: a.name, type: a.type, normalBalance: a.normalBalance, val };
            });

        let pendapatan = 0;
        let hpp = 0;
        let beban = 0;
        totalsByCode.forEach((sums, code) => {
            const acc = coaByCode.get(code);
            let accType = acc ? acc.type : '';
            if (!accType) {
                if (code.startsWith('4-')) accType = 'PENDAPATAN';
                else if (code.startsWith('5-')) accType = 'HPP';
                else if (code.startsWith('6-')) accType = 'BIAYA';
            }
            if (accType === 'PENDAPATAN') {
                pendapatan += (sums.kredit - sums.debit);
            } else if (accType === 'HPP') {
                hpp += (sums.debit - sums.kredit);
            } else if (accType === 'BIAYA') {
                beban += (sums.debit - sums.kredit);
            }
        });
        const labaBerjalan = pendapatan - hpp - beban;

        const totAktiva = aktivaRows.reduce((s, r) => s + r.val, 0);
        const totPasivaBeforeProfit = pasivaRows.reduce((s, r) => s + r.val, 0);
        const totKewajibanDanModal = totPasivaBeforeProfit + labaBerjalan;
        const selisih = totAktiva - totKewajibanDanModal;
        const isBalanced = Math.abs(selisih) < 0.01;

        return {
            cutoffDay,
            aktivaRows,
            pasivaRows,
            pendapatan,
            hpp,
            beban,
            labaBerjalan,
            totAktiva,
            totKewajibanDanModal,
            selisih,
            isBalanced,
            cashMismatches: cutoffDay >= todayIso() ? getCashReconciliation() : []
        };
    }

    async function persistAndSyncModules() {
        const app = ensureAccountingState();
        if (typeof global.bumpAppDataVersion === 'function') global.bumpAppDataVersion();
        if (typeof global.saveAppState === 'function') {
            await global.saveAppState();
        }
        if (typeof global.renderDynamicWalletsUI === 'function') {
            global.renderDynamicWalletsUI();
        }
        if (global.PpobTransferModule && typeof global.PpobTransferModule.refresh === 'function') {
            global.PpobTransferModule.refresh();
        }
        if (app && global.AkuntansiModule && typeof global.AkuntansiModule.render === 'function') {
            global.AkuntansiModule.render();
        }
    }

    async function saveCoaAccount(payload) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State aplikasi tidak siap.' };
        const code = String(payload.code || '').trim().toUpperCase();
        const name = String(payload.name || '').trim();
        const type = String(payload.type || 'AKTIVA').toUpperCase();
        const isHeader = Boolean(payload.isHeader);
        const normalBalance = payload.normalBalance === 'KREDIT' ? 'KREDIT' : 'DEBIT';
        const level = Number(payload.level) || (isHeader ? 2 : 3);
        const hasLinkedProp = Object.prototype.hasOwnProperty.call(payload, 'linkedWalletId');
        const linkedWalletId = hasLinkedProp && payload.linkedWalletId ? String(payload.linkedWalletId).trim() : '';

        if (!code || !name) return { ok: false, error: 'Kode dan Nama Perkiraan wajib diisi.' };

        const existing = app.accountingCoa.find(a => a.code === code);
        if (payload.isEdit) {
            if (!existing) return { ok: false, error: 'Akun tidak ditemukan.' };
            existing.name = name;
            existing.type = type;
            existing.isHeader = isHeader;
            existing.normalBalance = normalBalance;
            existing.level = level;
            if (hasLinkedProp) {
                if (linkedWalletId) existing.linkedWalletId = linkedWalletId;
                else delete existing.linkedWalletId;
            }
            if (isCashBankCoaAccount(existing)) {
                const wid = getWalletIdForCoa(existing);
                if (app.wallets[wid] === undefined) app.wallets[wid] = Math.round(Number(existing.openingBalance) || 0);
            }
        } else {
            if (existing) return { ok: false, error: `Kode perkiraan ${code} sudah digunakan!` };
            const item = { code, name, type, level, isHeader, normalBalance, openingBalance: 0 };
            if (linkedWalletId) item.linkedWalletId = linkedWalletId;
            app.accountingCoa.push(item);
            if (Array.isArray(app.accountingDeletedCoaCodes)) {
                app.accountingDeletedCoaCodes = app.accountingDeletedCoaCodes.filter(c => String(c || '').toUpperCase() !== code);
            }
            if (isCashBankCoaAccount(item)) {
                const wid = getWalletIdForCoa(item);
                if (app.wallets[wid] === undefined) app.wallets[wid] = 0;
            }
        }
        app.accountingCoa.sort((a, b) => String(a.code).localeCompare(String(b.code)));
        syncCoaWallets(app);
        await persistAndSyncModules();
        return { ok: true };
    }

    async function deleteCoaAccount(code) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State aplikasi tidak siap.' };
        const cleanCode = String(code || '').trim().toUpperCase();
        if (!cleanCode) return { ok: false, error: 'Kode perkiraan tidak valid.' };

        const target = app.accountingCoa.find(a => String(a.code || '').toUpperCase() === cleanCode);
        if (!target) return { ok: false, error: 'Perkiraan tidak ditemukan.' };

        if (target.isHeader) {
            const prefix = cleanCode.replace(/0+$/, '');
            const hasChild = app.accountingCoa.some(a => {
                const c = String(a.code || '').toUpperCase();
                return c !== cleanCode && prefix && c.startsWith(prefix);
            });
            if (hasChild) {
                return { ok: false, error: `Akun Header ${cleanCode} masih memiliki sub-perkiraan di bawahnya.` };
            }
        }

        const cfg = getAccountingSettings();
        const isCashTarget = isCashBankCoaAccount(target, cfg);
        const optionalCashSettings = new Set(['kasUtama', 'rekBrilink', 'depositPpob']);
        const usedSetting = Object.entries(cfg).find(([key, val]) =>
            String(val || '').toUpperCase() === cleanCode && (!isCashTarget || !optionalCashSettings.has(key))
        );
        if (usedSetting) {
            return { ok: false, error: `Perkiraan ${cleanCode} sedang digunakan pada Setting Perkiraan Otomatis (${usedSetting[0]}).` };
        }

        if (isCashTarget) {
            const remainingCash = app.accountingCoa.filter(a =>
                String(a.code || '').toUpperCase() !== cleanCode && isCashBankCoaAccount(a, cfg)
            );
            if (remainingCash.length === 0) {
                return { ok: false, error: 'Minimal harus ada 1 akun Kas/Bank aktif di Daftar Perkiraan.' };
            }
        }

        const usedInJournals = getAllJournals().some(j =>
            (j.lines || []).some(l => String(l.accountCode || '').toUpperCase() === cleanCode)
        );
        if (usedInJournals) {
            return { ok: false, error: `Perkiraan ${cleanCode} sudah digunakan dalam jurnal transaksi dan tidak dapat dihapus.` };
        }

        const usedInInventory = [...(app.stockIns || []), ...(app.stockOuts || [])].some(r =>
            String(r?.accountCode || '').toUpperCase() === cleanCode
        );
        if (usedInInventory) {
            return { ok: false, error: `Perkiraan ${cleanCode} sedang digunakan pada transaksi persediaan.` };
        }

        const targetWid = getWalletIdForCoa(target);
        app.accountingCoa = app.accountingCoa.filter(a => String(a.code || '').toUpperCase() !== cleanCode);

        if (isCashTarget && targetWid && app.wallets) {
            delete app.wallets[targetWid];
        }
        if (app.accountingSettings) {
            if (String(app.accountingSettings.depositPpob || '').toUpperCase() === cleanCode) {
                app.accountingSettings.depositPpob = '';
            }
            if (String(app.accountingSettings.rekBrilink || '').toUpperCase() === cleanCode) {
                app.accountingSettings.rekBrilink = '';
            }
            if (String(app.accountingSettings.kasUtama || '').toUpperCase() === cleanCode) {
                const nextCash = app.accountingCoa.find(a => isCashBankCoaAccount(a, app.accountingSettings));
                app.accountingSettings.kasUtama = nextCash ? nextCash.code : '';
            }
        }

        if (DEFAULT_COA_SEED.some(s => s.code.toUpperCase() === cleanCode) || cleanCode === '1-1300') {
            if (!Array.isArray(app.accountingDeletedCoaCodes)) app.accountingDeletedCoaCodes = [];
            if (!app.accountingDeletedCoaCodes.includes(cleanCode)) {
                app.accountingDeletedCoaCodes.push(cleanCode);
            }
        }
        syncCoaWallets(app);
        await persistAndSyncModules();
        return { ok: true };
    }

    async function assertAccountingPeriodOpen(dateIso) {
        if (!dateIso) return;
        if (global.FifoEngine && typeof global.FifoEngine.assertPeriodOpen === 'function') {
            await global.FifoEngine.assertPeriodOpen(dateIso);
        }
    }

    function applyWalletDeltaForJournalLines(app, lines, sign = 1) {
        if (!app || !app.wallets || !Array.isArray(lines)) return;
        const cfg = app.accountingSettings || DEFAULT_ACC_SETTINGS;
        lines.forEach(l => {
            const acc = getAccountByCode(l.accountCode);
            if (!acc || !isCashBankCoaAccount(acc, cfg)) return;
            const wid = getWalletIdForCoa(acc);
            const delta = sign * ((Number(l.debit) || 0) - (Number(l.kredit) || 0));
            if (delta !== 0) {
                app.wallets[wid] = (Number(app.wallets[wid]) || 0) + delta;
            }
        });
    }

    async function saveManualJournal({ editId, noTransaksi, date, description, lines }) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State aplikasi tidak siap.' };

        const validLines = (lines || [])
            .map(l => ({
                accountCode: String(l.accountCode || '').trim(),
                accountName: getAccountName(l.accountCode),
                debit: Math.max(0, Math.round(Number(l.debit) || 0)),
                kredit: Math.max(0, Math.round(Number(l.kredit) || 0)),
                memo: String(l.memo || '').trim()
            }))
            .filter(l => l.accountCode && (l.debit > 0 || l.kredit > 0));

        if (validLines.length < 2) {
            return { ok: false, error: 'Jurnal minimal harus memiliki 2 baris perkiraan (Debit dan Kredit).' };
        }
        const badLine = validLines.find(l => {
            const a = getAccountByCode(l.accountCode);
            return !a || a.isHeader;
        });
        if (badLine) {
            return { ok: false, error: `Perkiraan ${badLine.accountCode} tidak ada di Daftar Perkiraan atau merupakan akun header.` };
        }
        const totalDebit = validLines.reduce((s, l) => s + l.debit, 0);
        const totalKredit = validLines.reduce((s, l) => s + l.kredit, 0);
        if (totalDebit <= 0) {
            return { ok: false, error: 'Nominal Debit/Kredit harus lebih dari 0.' };
        }
        if (totalDebit !== totalKredit) {
            return { ok: false, error: `Jurnal tidak seimbang! Selisih Debit vs Kredit = Rp ${fmtRp(Math.abs(totalDebit - totalKredit))}` };
        }

        const docNo = String(noTransaksi || '').trim() || `JM-${todayIso().slice(2).replace(/-/g, '')}-${String((app.accountingJournals || []).length + 1).padStart(3, '0')}`;
        const isoDate = buildLocalAwareIso(date);

        try {
            await assertAccountingPeriodOpen(isoDate);
            if (editId) {
                const oldRec = (app.accountingJournals || []).find(j => j.id === editId && j.isManual);
                if (oldRec?.date) await assertAccountingPeriodOpen(oldRec.date);
            }
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi sudah Tutup Buku.' };
        }

        if (editId) {
            const idx = app.accountingJournals.findIndex(j => j.id === editId && j.isManual);
            if (idx < 0) return { ok: false, error: 'Jurnal manual tidak ditemukan.' };
            applyWalletDeltaForJournalLines(app, app.accountingJournals[idx].lines || [], -1);
            app.accountingJournals[idx] = {
                ...app.accountingJournals[idx],
                noTransaksi: docNo,
                date: isoDate,
                location: app.accountingJournals[idx].location || getActiveBranchCode(),
                description: String(description || '').trim() || 'Jurnal Manual',
                lines: validLines,
                updatedAt: new Date().toISOString()
            };
            applyWalletDeltaForJournalLines(app, validLines, 1);
        } else {
            app.accountingJournals.unshift({
                id: `MAN-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                noTransaksi: docNo,
                date: isoDate,
                location: getActiveBranchCode(),
                category: 'MANUAL',
                description: String(description || '').trim() || 'Jurnal Manual',
                user: getActiveUser(),
                isManual: true,
                lines: validLines
            });
            applyWalletDeltaForJournalLines(app, validLines, 1);
        }

        await persistAndSyncModules();
        return { ok: true, noTransaksi: docNo };
    }

    async function deleteManualJournal(id) {
        const app = ensureAccountingState();
        const target = (app.accountingJournals || []).find(j => j.id === id && j.isManual);
        if (!target) return { ok: false, error: 'Hanya jurnal Input Manual yang dapat dihapus di sini.' };
        try {
            if (target.date) await assertAccountingPeriodOpen(target.date);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi sudah Tutup Buku.' };
        }
        applyWalletDeltaForJournalLines(app, target.lines || [], -1);
        app.accountingJournals = app.accountingJournals.filter(j => j.id !== id);
        await persistAndSyncModules();
        return { ok: true };
    }

    async function saveSaldoAwalPerkiraan(balanceMap, dateStr) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State tidak tersedia.' };
        const cfg = getAccountingSettings();
        const cleanDateStr = dateStr ? toIsoDay(dateStr) : todayIso();
        const isoDate = `${cleanDateStr}T00:00:00`;
        try {
            await assertAccountingPeriodOpen(isoDate);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi sudah Tutup Buku.' };
        }

        // Hitung mutasi kas non-opening terlebih dahulu sebelum menulis ulang saldo awal agar app.wallets[wid] = opening + netMovements
        const netMovementsByWid = {};
        app.accountingCoa.forEach(acc => {
            if (acc.isHeader || !isCashBankCoaAccount(acc, cfg)) return;
            const wid = getWalletIdForCoa(acc);
            if (wid) netMovementsByWid[wid] = computeWalletNetMovements(app, wid);
        });

        // Hitung total Aktiva vs Kewajiban + Modal untuk validasi keseimbangan (kecuali akun penyeimbang 3-9000)
        let totalAktiva = 0;
        let totalPasivaModal = 0;
        const saLines = [];

        app.accountingCoa.forEach(acc => {
            if (acc.isHeader) return;
            const val = Math.round(Number(balanceMap[acc.code]) || 0);
            acc.openingBalance = val;

            // Sinkronkan saldo akun Kas & Bank ke app.wallets = Saldo Awal + Seluruh Mutasi Setelahnya
            if (isCashBankCoaAccount(acc, cfg) && app.wallets) {
                const wid = getWalletIdForCoa(acc);
                app.wallets[wid] = val + (Number(netMovementsByWid[wid]) || 0);
            }

            if (val === 0) return;

            if (acc.type === 'AKTIVA') {
                totalAktiva += acc.normalBalance === 'KREDIT' ? -val : val;
            } else if (acc.type === 'KEWAJIBAN' || acc.type === 'MODAL') {
                if (acc.code !== cfg.ekuitasSaldoAwal) {
                    totalPasivaModal += acc.normalBalance === 'DEBIT' ? -val : val;
                }
            }

            if (val > 0) {
                saLines.push({
                    accountCode: acc.code,
                    accountName: acc.name,
                    debit: acc.normalBalance === 'DEBIT' ? val : 0,
                    kredit: acc.normalBalance === 'KREDIT' ? val : 0,
                    memo: 'Saldo Awal Perkiraan'
                });
            } else if (val < 0) {
                const absV = Math.abs(val);
                saLines.push({
                    accountCode: acc.code,
                    accountName: acc.name,
                    debit: acc.normalBalance === 'KREDIT' ? absV : 0,
                    kredit: acc.normalBalance === 'DEBIT' ? absV : 0,
                    memo: 'Saldo Awal Perkiraan (Minus)'
                });
            }
        });

        const totD = saLines.reduce((s, l) => s + l.debit, 0);
        const totK = saLines.reduce((s, l) => s + l.kredit, 0);
        const diff = totD - totK;
        if (diff !== 0) {
            const existingEq = saLines.find(l => l.accountCode === cfg.ekuitasSaldoAwal);
            if (existingEq) {
                if (diff > 0) existingEq.kredit += diff;
                else existingEq.debit += Math.abs(diff);
            } else {
                saLines.push({
                    accountCode: cfg.ekuitasSaldoAwal,
                    accountName: getAccountName(cfg.ekuitasSaldoAwal),
                    debit: diff < 0 ? Math.abs(diff) : 0,
                    kredit: diff > 0 ? diff : 0,
                    memo: 'Penyeimbang Saldo Awal'
                });
            }
        }

        // Sinkronkan juga app.openingBalances.wallets agar fitur lama tetap akurat
        const obWallets = {};
        app.accountingCoa.forEach(acc => {
            if (isCashBankCoaAccount(acc, cfg)) {
                obWallets[getWalletIdForCoa(acc)] = Number(acc.openingBalance) || 0;
            }
        });
        app.openingBalances = { date: dateStr || todayIso(), wallets: obWallets };

        // Buat atau perbarui jurnal otomatis 0001/SA/UTM
        app.accountingJournals = app.accountingJournals.filter(j => j.noTransaksi !== '0001/SA/UTM');
        if (saLines.length > 0) {
            app.accountingJournals.unshift({
                id: 'SA-0001',
                noTransaksi: '0001/SA/UTM',
                date: isoDate,
                category: 'SALDO_AWAL',
                description: 'Saldo Awal Perkiraan (Otomatis)',
                user: getActiveUser(),
                isManual: false,
                lines: saLines
            });
        }

        await persistAndSyncModules();
        return { ok: true, totalAktiva, totalPasivaModal, balanced: totalAktiva === totalPasivaModal };
    }

    function getOpeningCutOffDateIso(targetApp = null) {
        const app = targetApp || ensureAccountingState();
        if (!app) return todayIso();
        const tsa = app.settings?.tanggal_saldo_awal;
        if (tsa) return toIsoDay(tsa);
        const obDate = app.openingBalances?.date;
        if (obDate) return toIsoDay(obDate);
        const saJ = (app.accountingJournals || []).find(j => j && j.noTransaksi === '0001/SA/UTM');
        if (saJ?.date) return toIsoDay(saJ.date);
        const periods = Array.isArray(app.accountingPeriods) ? app.accountingPeriods : [];
        const closed = periods.filter(p => p && p.isClosed).sort((a, b) => (b.year * 100 + b.month) - (a.year * 100 + a.month));
        if (closed.length) {
            const top = closed[0];
            const nextMonth = top.month === 12 ? 1 : (top.month + 1);
            const nextYear = top.month === 12 ? (top.year + 1) : top.year;
            return `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
        }
        return todayIso();
    }

    function resolveDefaultOpeningAccountCode(debtType = 'PIUTANG') {
        const cfg = getAccountingSettings();
        if (String(debtType || '').toUpperCase() === 'UTANG') {
            const c21100 = getAccountByCode('2-1100');
            if (c21100 && !c21100.isHeader) return c21100.code;
            return cfg.hutangUsaha || '2-1100';
        }
        const c11220 = getAccountByCode('1-1220');
        if (c11220 && !c11220.isHeader) return c11220.code;
        return cfg.piutangUsaha || '1-1400';
    }

    async function saveOpeningDebtBatch({ type = 'PIUTANG', party = '', partyCode = '', sourceType = '', rows = [], deletedIds = [], forceReversePayments = false } = {}) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };
        const cleanType = String(type || 'PIUTANG').toUpperCase() === 'UTANG' ? 'UTANG' : 'PIUTANG';
        const cleanSourceType = cleanType === 'PIUTANG'
            ? (String(sourceType || '').toLowerCase() === 'konsinyasi_keluar' ? 'konsinyasi_keluar' : 'penjualan')
            : '';
        const cleanParty = String(party || '').trim();
        if (!cleanParty) {
            return { ok: false, error: `Pilih ${cleanType === 'PIUTANG' ? 'Pelanggan' : 'Supplier'} terlebih dahulu.` };
        }

        const cutOffDate = getOpeningCutOffDateIso(app);
        try {
            await assertAccountingPeriodOpen(`${cutOffDate}T00:00:00`);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi saat ini sudah Tutup Buku.' };
        }

        if (!Array.isArray(app.debtsReceivables)) app.debtsReceivables = [];

        const cleanDeletedSet = new Set((deletedIds || []).map(x => String(x || '').trim()).filter(Boolean));
        const usedInBatch = new Set();
        const normalizedRows = [];

        for (let i = 0; i < (rows || []).length; i++) {
            const r = rows[i] || {};
            const noTrx = String(r.noTransaksi || '').trim();
            const origId = String(r.origId || '').trim();
            const amt = Math.max(0, Math.round((Number(r.amount) || 0) * 100) / 100);
            const accCode = String(r.accountCode || '').trim().toUpperCase() || resolveDefaultOpeningAccountCode(cleanType);
            const dateIso = String(r.dateIso || '').trim();
            const dueDateIso = String(r.dueDateIso || '').trim() || dateIso;

            if (!noTrx) {
                return { ok: false, error: `Baris ${i + 1}: No Transaksi wajib diisi.` };
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
                return { ok: false, error: `Baris ${i + 1} (${noTrx}): Format Tanggal tidak valid (gunakan DD/MM/YYYY).` };
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDateIso)) {
                return { ok: false, error: `Baris ${i + 1} (${noTrx}): Format Tanggal JT tidak valid (gunakan DD/MM/YYYY).` };
            }
            const acc = getAccountByCode(accCode);
            if (!acc || acc.isHeader) {
                return { ok: false, error: `Baris ${i + 1} (${noTrx}): Kode Akun ${accCode} tidak ditemukan atau merupakan akun Header.` };
            }
            if (amt <= 0) {
                return { ok: false, error: `Baris ${i + 1} (${noTrx}): Nominal Jumlah harus lebih dari 0.` };
            }

            const batchKey = noTrx.toUpperCase();
            if (usedInBatch.has(batchKey)) {
                return { ok: false, error: `No Transaksi "${noTrx}" duplikat di dalam tabel.` };
            }
            usedInBatch.add(batchKey);

            // Cek konflik No Transaksi di debtsReceivables lain (yang bukan dirinya sendiri dan tidak sedang dihapus)
            const conflict = app.debtsReceivables.find(d => {
                if (!d) return false;
                if (origId && d.id === origId) return false;
                if (cleanDeletedSet.has(d.id)) return false;
                const dIdUp = String(d.id || '').trim().toUpperCase();
                const dSrcUp = String(d.sourceDocNo || '').trim().toUpperCase();
                return dIdUp === batchKey || (dSrcUp && dSrcUp === batchKey);
            });
            if (conflict) {
                return { ok: false, error: `No Transaksi "${noTrx}" sudah digunakan pada transaksi lain (${conflict.party || '-'}).` };
            }

            const existing = origId ? app.debtsReceivables.find(d => d && d.id === origId) : null;
            const paid = Math.max(0, Number(existing?.paidAmount) || 0);
            if (existing && amt < paid) {
                return { ok: false, error: `No Transaksi "${noTrx}" sudah dibayar Rp ${fmtRp(paid)}. Jumlah baru tidak boleh lebih kecil dari nominal yang sudah dibayar.` };
            }

            normalizedRows.push({
                origId,
                existing,
                noTransaksi: noTrx,
                dateIso,
                dueDateIso,
                accountCode: acc.code,
                amount: Math.round(amt)
            });
        }

        // Validasi entri yang dihapus bila sudah ada pembayaran
        const deletedWithPay = [];
        cleanDeletedSet.forEach(delId => {
            const rec = app.debtsReceivables.find(d => d && d.id === delId && d.isOpeningBalance);
            if (rec && ((Number(rec.paidAmount) || 0) > 0 || (Array.isArray(rec.payments) && rec.payments.length > 0))) {
                deletedWithPay.push(rec);
            }
        });
        if (deletedWithPay.length > 0 && !forceReversePayments) {
            return {
                ok: false,
                needsPaymentConfirm: true,
                paidDocs: deletedWithPay.map(x => ({ id: x.sourceDocNo || x.id, paidAmount: Number(x.paidAmount) || 0 })),
                error: `${deletedWithPay.length} transaksi sudah memiliki pembayaran.`
            };
        }

        // Hapus entri yang ditandai dihapus (tidak menyentuh stok/FIFO)
        cleanDeletedSet.forEach(delId => {
            const idx = app.debtsReceivables.findIndex(d => d && d.id === delId && d.isOpeningBalance);
            if (idx < 0) return;
            const rec = app.debtsReceivables[idx];
            if (typeof global.removeLinkedDebt === 'function') {
                global.removeLinkedDebt(delId);
            } else {
                (Array.isArray(rec.payments) ? rec.payments : []).forEach(p => {
                    const pAmt = Number(p.amount) || 0;
                    if (p.wallet && app.wallets && app.wallets[p.wallet] !== undefined) {
                        if (rec.type === 'PIUTANG') app.wallets[p.wallet] -= pAmt;
                        else app.wallets[p.wallet] += pAmt;
                    }
                });
                app.debtsReceivables.splice(idx, 1);
            }
        });

        const defaultLabel = cleanType === 'PIUTANG' ? 'Saldo Awal Piutang' : 'Saldo Awal Utang';
        const nowIso = new Date().toISOString();
        const activeUser = getActiveUser();

        normalizedRows.forEach(r => {
            const recDate = `${r.dateIso}T12:00:00.000Z`;
            if (r.existing) {
                const ex = r.existing;
                const paid = Math.max(0, Number(ex.paidAmount) || 0);
                const hasPay = paid > 0 || (Array.isArray(ex.payments) && ex.payments.length > 0);
                if (!hasPay) {
                    ex.id = r.noTransaksi;
                }
                ex.sourceDocNo = r.noTransaksi;
                ex.type = cleanType;
                if (cleanType === 'PIUTANG') ex.openingSourceType = cleanSourceType;
                ex.party = cleanParty;
                ex.partyCode = partyCode || ex.partyCode || '';
                ex.partyCategory = 'DAGANG';
                ex.isNonTrade = false;
                ex.date = recDate;
                ex.dueDate = r.dueDateIso;
                ex.openingDate = cutOffDate;
                ex.accountCode = r.accountCode;
                ex.totalAmount = r.amount;
                ex.status = paid >= r.amount ? 'LUNAS' : 'BELUM_LUNAS';
                ex.manual = true;
                ex.fromSahp = true;
                ex.isOpeningBalance = true;
                ex.initWallet = 'NONE';
                ex.entryMode = 'SALDO_AWAL';
                ex.contraAccount = 'MODAL_SALDO_AWAL';
                ex.openingNote = ex.openingNote || defaultLabel;
                ex.description = `${defaultLabel} (${r.noTransaksi})`;
                ex.updatedAt = nowIso;
                ex.updatedBy = activeUser;
            } else {
                app.debtsReceivables.unshift({
                    id: r.noTransaksi,
                    sourceDocNo: r.noTransaksi,
                    type: cleanType,
                    ...(cleanType === 'PIUTANG' ? { openingSourceType: cleanSourceType } : {}),
                    partyCategory: 'DAGANG',
                    isNonTrade: false,
                    date: recDate,
                    dueDate: r.dueDateIso,
                    openingDate: cutOffDate,
                    accountCode: r.accountCode,
                    party: cleanParty,
                    partyCode: partyCode || '',
                    openingNote: defaultLabel,
                    description: `${defaultLabel} (${r.noTransaksi})`,
                    totalAmount: r.amount,
                    paidAmount: 0,
                    status: 'BELUM_LUNAS',
                    payments: [],
                    manual: true,
                    fromSahp: true,
                    initWallet: 'NONE',
                    isOpeningBalance: true,
                    entryMode: 'SALDO_AWAL',
                    contraAccount: 'MODAL_SALDO_AWAL',
                    user: activeUser,
                    createdAt: nowIso
                });
            }
        });

        await persistAndSyncModules();
        return { ok: true, savedCount: normalizedRows.length, deletedCount: cleanDeletedSet.size };
    }

    async function deleteOpeningDebtsByParty({ type = 'PIUTANG', party = '', partyCode = '', forceReversePayments = false } = {}) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };
        const cleanType = String(type || 'PIUTANG').toUpperCase() === 'UTANG' ? 'UTANG' : 'PIUTANG';
        const pKey = String(party || '').trim().toLowerCase();
        const cKey = String(partyCode || '').trim().toLowerCase();
        if (!pKey && !cKey) return { ok: false, error: 'Pilih pihak terlebih dahulu.' };

        const cutOffDate = getOpeningCutOffDateIso(app);
        try {
            await assertAccountingPeriodOpen(`${cutOffDate}T00:00:00`);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi saat ini sudah Tutup Buku.' };
        }

        const targets = (app.debtsReceivables || []).filter(d => {
            if (!d || !d.isOpeningBalance || d.isNonTrade || d.type !== cleanType) return false;
            const dParty = String(d.party || '').trim().toLowerCase();
            const dCode = String(d.partyCode || '').trim().toLowerCase();
            return (pKey && dParty === pKey) || (cKey && (dCode === cKey || dParty === cKey));
        });
        if (!targets.length) {
            return { ok: false, error: 'Tidak ada data saldo awal tersimpan untuk pihak ini.' };
        }

        const paidDocs = targets.filter(d => (Number(d.paidAmount) || 0) > 0 || (Array.isArray(d.payments) && d.payments.length > 0));
        if (paidDocs.length > 0 && !forceReversePayments) {
            return {
                ok: false,
                needsPaymentConfirm: true,
                paidDocs: paidDocs.map(x => ({ id: x.sourceDocNo || x.id, paidAmount: Number(x.paidAmount) || 0 })),
                error: `${paidDocs.length} transaksi sudah memiliki cicilan/pelunasan.`
            };
        }

        targets.forEach(rec => {
            if (typeof global.removeLinkedDebt === 'function') {
                global.removeLinkedDebt(rec.id);
            } else {
                (Array.isArray(rec.payments) ? rec.payments : []).forEach(p => {
                    const pAmt = Number(p.amount) || 0;
                    if (p.wallet && app.wallets && app.wallets[p.wallet] !== undefined) {
                        if (rec.type === 'PIUTANG') app.wallets[p.wallet] -= pAmt;
                        else app.wallets[p.wallet] += pAmt;
                    }
                });
                app.debtsReceivables = app.debtsReceivables.filter(x => x && x.id !== rec.id);
            }
        });

        await persistAndSyncModules();
        return { ok: true, deletedCount: targets.length };
    }

    async function importOpeningDebtsBulk({ type = 'PIUTANG', entries = [] } = {}) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State aplikasi tidak tersedia.' };
        const cleanType = String(type || 'PIUTANG').toUpperCase() === 'UTANG' ? 'UTANG' : 'PIUTANG';
        if (!Array.isArray(entries) || !entries.length) {
            return { ok: false, error: 'Tidak ada baris valid untuk diimpor.' };
        }

        const cutOffDate = getOpeningCutOffDateIso(app);
        try {
            await assertAccountingPeriodOpen(`${cutOffDate}T00:00:00`);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi saat ini sudah Tutup Buku.' };
        }

        if (!Array.isArray(app.debtsReceivables)) app.debtsReceivables = [];
        const defaultAcc = resolveDefaultOpeningAccountCode(cleanType);
        const defaultLabel = cleanType === 'PIUTANG' ? 'Saldo Awal Piutang' : 'Saldo Awal Utang';
        const nowIso = new Date().toISOString();
        const activeUser = getActiveUser();

        let added = 0;
        let updated = 0;
        let skipped = 0;

        entries.forEach(item => {
            const noTrx = String(item.noTransaksi || '').trim();
            const party = String(item.party || '').trim();
            const partyCode = String(item.partyCode || '').trim();
            const dateIso = String(item.dateIso || '').trim();
            const dueDateIso = String(item.dueDateIso || '').trim() || dateIso;
            const accCode = String(item.accountCode || '').trim().toUpperCase() || defaultAcc;
            const amt = Math.round(Math.max(0, Number(item.amount) || 0));

            if (!noTrx || !party || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || amt <= 0) {
                skipped++;
                return;
            }
            const acc = getAccountByCode(accCode);
            const finalAcc = (acc && !acc.isHeader) ? acc.code : defaultAcc;
            const recDate = `${dateIso}T12:00:00.000Z`;

            const existing = app.debtsReceivables.find(d =>
                d && (String(d.id || '').trim().toUpperCase() === noTrx.toUpperCase()
                    || String(d.sourceDocNo || '').trim().toUpperCase() === noTrx.toUpperCase())
            );
            if (existing) {
                if (!existing.isOpeningBalance || existing.type !== cleanType) {
                    skipped++;
                    return;
                }
                const paid = Math.max(0, Number(existing.paidAmount) || 0);
                if (amt < paid) {
                    skipped++;
                    return;
                }
                existing.sourceDocNo = noTrx;
                existing.party = party;
                existing.partyCode = partyCode || existing.partyCode || '';
                existing.date = recDate;
                existing.dueDate = dueDateIso;
                existing.openingDate = cutOffDate;
                existing.accountCode = finalAcc;
                existing.totalAmount = amt;
                existing.status = paid >= amt ? 'LUNAS' : 'BELUM_LUNAS';
                existing.updatedAt = nowIso;
                existing.updatedBy = activeUser;
                updated++;
            } else {
                app.debtsReceivables.unshift({
                    id: noTrx,
                    sourceDocNo: noTrx,
                    type: cleanType,
                    partyCategory: 'DAGANG',
                    isNonTrade: false,
                    date: recDate,
                    dueDate: dueDateIso,
                    openingDate: cutOffDate,
                    accountCode: finalAcc,
                    party,
                    partyCode,
                    openingNote: defaultLabel,
                    description: `${defaultLabel} (${noTrx})`,
                    totalAmount: amt,
                    paidAmount: 0,
                    status: 'BELUM_LUNAS',
                    payments: [],
                    manual: true,
                    fromSahp: true,
                    initWallet: 'NONE',
                    isOpeningBalance: true,
                    entryMode: 'SALDO_AWAL',
                    contraAccount: 'MODAL_SALDO_AWAL',
                    user: activeUser,
                    createdAt: nowIso
                });
                added++;
            }
        });

        await persistAndSyncModules();
        return { ok: true, added, updated, skipped };
    }

    function resolveKasJournalMode(j) {
        if (!j || j.isAuto) return '';
        if (j.subType === 'kas_masuk' || j.subType === 'kas_keluar' || j.subType === 'kas_transfer') {
            return j.subType;
        }
        const no = String(j.noTransaksi || '').toUpperCase();
        if (no.startsWith('KM')) return 'kas_masuk';
        if (no.startsWith('KK')) return 'kas_keluar';
        if (no.startsWith('KT') || no.startsWith('MK')) return 'kas_transfer';
        const lines = Array.isArray(j.lines) ? j.lines : [];
        const dLine = lines.find(l => (Number(l.debit) || 0) > 0);
        const kLine = lines.find(l => (Number(l.kredit) || 0) > 0);
        if (dLine && kLine) {
            const cfg = getAccountingSettings();
            const dIsCash = isCashBankCoaAccount(getAccountByCode(dLine.accountCode), cfg);
            const kIsCash = isCashBankCoaAccount(getAccountByCode(kLine.accountCode), cfg);
            if (dIsCash && kIsCash) return 'kas_transfer';
            if (dIsCash) return 'kas_masuk';
            if (kIsCash) return 'kas_keluar';
        }
        return '';
    }

    async function saveKasTransaksi({ editId = '', mode, date, kasAccountCode, contraAccountCode, amount, detailLines = null, note, noTransaksi }) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State tidak tersedia.' };
        const cfg = getAccountingSettings();

        const todayStr = todayIso();
        const inputDay = date ? toIsoDay(date) : todayStr;
        if (inputDay > todayStr) {
            return { ok: false, error: 'Tanggal transaksi maksimal adalah tanggal hari ini (tidak bisa input tanggal masa depan).' };
        }

        const kasAcc = getAccountByCode(kasAccountCode);
        if (!kasAcc || kasAcc.isHeader) return { ok: false, error: 'Pilih perkiraan Kas/Bank utama dengan benar.' };

        const isMultiMode = (mode === 'kas_masuk' || mode === 'kas_keluar') && Array.isArray(detailLines);
        let validatedDetails = null;
        let contraAcc = null;
        let amt = 0;

        if (isMultiMode) {
            const nonEmptyRows = detailLines.filter(r => {
                if (!r) return false;
                const code = String(r.accountCode || '').trim();
                const rowAmt = Math.round(Number(r.amount) || 0);
                const memo = String(r.memo ?? r.note ?? '').trim();
                return Boolean(code || rowAmt > 0 || memo);
            });
            if (nonEmptyRows.length === 0) {
                return { ok: false, error: 'Isi minimal 1 baris rincian akun dan nominal lebih dari 0.' };
            }
            validatedDetails = [];
            for (let i = 0; i < nonEmptyRows.length; i++) {
                const r = nonEmptyRows[i];
                const lineCode = String(r.accountCode || '').trim();
                const lineAcc = getAccountByCode(lineCode);
                if (!lineAcc || lineAcc.isHeader) {
                    return { ok: false, error: `Baris #${i + 1}: Pilih Kode Akun perkiraan detail yang valid.` };
                }
                if (lineAcc.code === kasAcc.code) {
                    return { ok: false, error: `Baris #${i + 1}: Akun rincian (${lineAcc.code}) tidak boleh sama dengan akun Kas/Bank utama.` };
                }
                const lineAmt = Math.round(Number(r.amount) || 0);
                if (lineAmt <= 0) {
                    return { ok: false, error: `Baris #${i + 1} (${lineAcc.code}): Nominal harus lebih dari 0.` };
                }
                validatedDetails.push({
                    account: lineAcc,
                    amount: lineAmt,
                    memo: String(r.memo ?? r.note ?? '').trim()
                });
            }
            amt = validatedDetails.reduce((s, d) => s + d.amount, 0);
            if (amt <= 0) return { ok: false, error: 'Total nominal harus lebih dari 0.' };
        } else {
            amt = Math.round(Number(amount) || 0);
            if (amt <= 0) return { ok: false, error: 'Nominal harus lebih dari 0.' };
            contraAcc = getAccountByCode(contraAccountCode);
            if (!contraAcc || contraAcc.isHeader) return { ok: false, error: 'Pilih perkiraan Kas dan Akun Lawan/Tujuan dengan benar.' };
            if (mode === 'kas_transfer' && kasAcc.code === contraAcc.code) {
                return { ok: false, error: 'Akun Asal dan Akun Tujuan tidak boleh sama.' };
            }
        }

        let oldIdx = -1;
        let oldRecord = null;
        if (editId) {
            oldIdx = (app.accountingJournals || []).findIndex(j => j && j.id === editId && j.category === 'KAS' && !j.isAuto);
            if (oldIdx < 0) {
                return { ok: false, error: 'Transaksi kas yang akan diedit tidak ditemukan.' };
            }
            oldRecord = app.accountingJournals[oldIdx];
        }

        const kasWid = isCashBankCoaAccount(kasAcc, cfg) ? getWalletIdForCoa(kasAcc) : '';
        const contraWid = (contraAcc && isCashBankCoaAccount(contraAcc, cfg)) ? getWalletIdForCoa(contraAcc) : '';

        const isoDate = (oldRecord && inputDay && toIsoDay(oldRecord.date) === inputDay)
            ? oldRecord.date
            : buildLocalAwareIso(inputDay);

        try {
            if (oldRecord?.date) {
                await assertAccountingPeriodOpen(oldRecord.date);
            }
            await assertAccountingPeriodOpen(isoDate);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi sudah Tutup Buku.' };
        }

        if (mode === 'kas_keluar' || mode === 'kas_transfer') {
            if (kasWid && app.wallets && app.wallets[kasWid] !== undefined) {
                let simulatedBal = Number(app.wallets[kasWid]) || 0;
                if (oldRecord) {
                    (oldRecord.lines || []).forEach(l => {
                        const lAcc = getAccountByCode(l.accountCode);
                        if (lAcc && isCashBankCoaAccount(lAcc, cfg) && getWalletIdForCoa(lAcc) === kasWid) {
                            simulatedBal += -((Number(l.debit) || 0) - (Number(l.kredit) || 0));
                        }
                    });
                }
                if (simulatedBal < amt) {
                    if (oldRecord) {
                        const walletLabel = typeof global.getWalletNameById === 'function' ? global.getWalletNameById(kasWid) : kasAcc.name;
                        if (!confirm(`Saldo ${walletLabel} setelah koreksi transaksi lama hanya Rp ${fmtRp(simulatedBal)}, kurang dari Rp ${fmtRp(amt)}.\n\nLanjutkan dan biarkan saldo menjadi minus?`)) {
                            return { ok: false, error: 'Dibatalkan karena saldo tidak mencukupi.' };
                        }
                    } else if (typeof global.confirmIfInsufficient === 'function') {
                        if (!global.confirmIfInsufficient(kasWid, amt)) {
                            return { ok: false, error: 'Dibatalkan karena saldo tidak mencukupi.' };
                        }
                    }
                }
            }
        }

        // Reversal saldo & fundTransfers transaksi lama terlebih dahulu bila mode Edit
        if (oldRecord) {
            applyWalletDeltaForJournalLines(app, oldRecord.lines || [], -1);
            const oldRefKeys = new Set(
                [oldRecord.sourceRef, oldRecord.noTransaksi]
                    .filter(Boolean)
                    .map(x => String(x).trim().toUpperCase())
            );
            if (oldRefKeys.size > 0 && Array.isArray(app.fundTransfers)) {
                app.fundTransfers = app.fundTransfers.filter(
                    f => !f || !oldRefKeys.has(String(f.id || '').trim().toUpperCase())
                );
            }
        }

        const prefix = mode === 'kas_masuk' ? 'KM' : (mode === 'kas_keluar' ? 'KK' : 'KT');
        const rawDocNo = String(noTransaksi || '').trim();
        const explicitDocNo = (rawDocNo && rawDocNo.toLowerCase() !== 'auto') ? rawDocNo : '';
        const docNo = explicitDocNo
            || (oldRecord ? (oldRecord.noTransaksi || oldRecord.sourceRef) : '')
            || (typeof global.generateInvoiceId === 'function' ? global.generateInvoiceId(prefix) : `${prefix}-${Date.now()}`);
        const cleanNote = String(note || '').trim() || (mode === 'kas_masuk' ? 'Kas Masuk' : (mode === 'kas_keluar' ? 'Kas Keluar' : `Transfer ${kasAcc.name} -> ${contraAcc.name}`));

        // Susun baris jurnal ganda
        let lines;
        if (validatedDetails) {
            if (mode === 'kas_masuk') {
                lines = [
                    { accountCode: kasAcc.code, accountName: kasAcc.name, debit: amt, kredit: 0, memo: cleanNote },
                    ...validatedDetails.map(d => ({
                        accountCode: d.account.code,
                        accountName: d.account.name,
                        debit: 0,
                        kredit: d.amount,
                        memo: d.memo || cleanNote
                    }))
                ];
            } else {
                lines = [
                    ...validatedDetails.map(d => ({
                        accountCode: d.account.code,
                        accountName: d.account.name,
                        debit: d.amount,
                        kredit: 0,
                        memo: d.memo || cleanNote
                    })),
                    { accountCode: kasAcc.code, accountName: kasAcc.name, debit: 0, kredit: amt, memo: cleanNote }
                ];
            }
        } else {
            lines = mode === 'kas_masuk'
                ? [
                    { accountCode: kasAcc.code, accountName: kasAcc.name, debit: amt, kredit: 0, memo: cleanNote },
                    { accountCode: contraAcc.code, accountName: contraAcc.name, debit: 0, kredit: amt, memo: cleanNote }
                ]
                : mode === 'kas_keluar'
                    ? [
                        { accountCode: contraAcc.code, accountName: contraAcc.name, debit: amt, kredit: 0, memo: cleanNote },
                        { accountCode: kasAcc.code, accountName: kasAcc.name, debit: 0, kredit: amt, memo: cleanNote }
                    ]
                    : [
                        { accountCode: contraAcc.code, accountName: contraAcc.name, debit: amt, kredit: 0, memo: `Terima dari ${kasAcc.name}` },
                        { accountCode: kasAcc.code, accountName: kasAcc.name, debit: 0, kredit: amt, memo: `Transfer ke ${contraAcc.name}` }
                    ];
        }

        // Terapkan mutasi saldo akun Kas & Bank secara simetris dari baris jurnal (Single Source of Truth)
        applyWalletDeltaForJournalLines(app, lines, 1);

        if (mode === 'kas_transfer') {
            if (!Array.isArray(app.fundTransfers)) app.fundTransfers = [];
            app.fundTransfers.unshift({
                id: docNo,
                date: isoDate,
                fromId: kasWid || kasAcc.code,
                toId: contraWid || contraAcc.code,
                from: kasAcc.name,
                to: contraAcc.name,
                amount: amt,
                adminFee: 0,
                note: cleanNote,
                fromAccounting: true
            });
        }

        let savedId = '';
        if (oldRecord) {
            savedId = oldRecord.id;
            app.accountingJournals[oldIdx] = {
                ...oldRecord,
                noTransaksi: docNo,
                sourceRef: docNo,
                date: isoDate,
                location: oldRecord.location || getActiveBranchCode(),
                currency: oldRecord.currency || 'IDR',
                category: 'KAS',
                subType: mode,
                description: cleanNote,
                lines,
                updatedAt: new Date().toISOString(),
                updatedBy: getActiveUser()
            };
        } else {
            savedId = `KAS-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            app.accountingJournals.unshift({
                id: savedId,
                noTransaksi: docNo,
                sourceRef: docNo,
                date: isoDate,
                location: getActiveBranchCode(),
                currency: 'IDR',
                category: 'KAS',
                subType: mode,
                description: cleanNote,
                user: getActiveUser(),
                isManual: false,
                lines
            });
        }

        await persistAndSyncModules();
        return { ok: true, id: savedId, noTransaksi: docNo, isEdit: Boolean(oldRecord) };
    }

    async function deleteKasTransaksi(id) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State tidak tersedia.' };
        const idx = (app.accountingJournals || []).findIndex(j => j && j.id === id && j.category === 'KAS' && !j.isAuto);
        if (idx < 0) {
            return { ok: false, error: 'Transaksi kas tidak ditemukan atau merupakan jurnal otomatis modul lain.' };
        }
        const target = app.accountingJournals[idx];
        try {
            if (target.date) await assertAccountingPeriodOpen(target.date);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi sudah Tutup Buku.' };
        }

        // Reversal saldo sumber dana dari baris jurnal lama
        applyWalletDeltaForJournalLines(app, target.lines || [], -1);

        // Hapus entri fundTransfers tertaut bila ada (Kas Transfer)
        const refKeys = new Set(
            [target.sourceRef, target.noTransaksi]
                .filter(Boolean)
                .map(x => String(x).trim().toUpperCase())
        );
        if (refKeys.size > 0 && Array.isArray(app.fundTransfers)) {
            app.fundTransfers = app.fundTransfers.filter(
                f => !f || !refKeys.has(String(f.id || '').trim().toUpperCase())
            );
        }

        app.accountingJournals.splice(idx, 1);
        await persistAndSyncModules();
        return { ok: true, deletedNoTransaksi: target.noTransaksi || target.id };
    }

    async function saveDepositMutasi({ kind, partyName, action, date, walletAccountCode, sourceAccountCode, amount, note }) {
        const app = ensureAccountingState();
        const cfg = getAccountingSettings();
        if (!app) return { ok: false, error: 'State tidak tersedia.' };
        const amt = Math.round(Number(amount) || 0);
        if (amt <= 0) return { ok: false, error: 'Nominal deposit harus lebih dari 0.' };

        const isoDate = buildLocalAwareIso(date);
        try {
            await assertAccountingPeriodOpen(isoDate);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi sudah Tutup Buku.' };
        }
        const cleanNote = String(note || '').trim();

        if (kind === 'SALDO_PPOB_BRILINK') {
            const targetAcc = getAccountByCode(walletAccountCode);
            const srcAcc = getAccountByCode(sourceAccountCode);
            if (!targetAcc || !srcAcc) return { ok: false, error: 'Pilih akun tujuan dan sumber dana.' };
            if (targetAcc.code === srcAcc.code) return { ok: false, error: 'Sumber dana dan akun tujuan tidak boleh sama.' };

            const srcWid = isCashBankCoaAccount(srcAcc, cfg) ? getWalletIdForCoa(srcAcc) : '';
            const dstWid = isCashBankCoaAccount(targetAcc, cfg) ? getWalletIdForCoa(targetAcc) : '';

            if (srcWid && typeof global.confirmIfInsufficient === 'function') {
                if (!global.confirmIfInsufficient(srcWid, amt)) {
                    return { ok: false, error: 'Dibatalkan karena saldo sumber tidak mencukupi.' };
                }
            }

            if (srcWid && app.wallets) {
                app.wallets[srcWid] = (Number(app.wallets[srcWid]) || 0) - amt;
            }
            if (dstWid && app.wallets) {
                app.wallets[dstWid] = (Number(app.wallets[dstWid]) || 0) + amt;
            }

            const docNo = typeof global.generateInvoiceId === 'function' ? global.generateInvoiceId('TOP') : `TOP-${Date.now()}`;
            if (!Array.isArray(app.fundTransfers)) app.fundTransfers = [];
            app.fundTransfers.unshift({
                id: docNo,
                date: isoDate,
                fromId: srcWid || srcAcc.code,
                toId: dstWid || targetAcc.code,
                from: srcAcc.name,
                to: targetAcc.name,
                amount: amt,
                adminFee: 0,
                note: cleanNote || `Top-Up Saldo ${targetAcc.name}`,
                fromAccounting: true
            });

            app.accountingJournals.unshift({
                id: `DEP-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                noTransaksi: docNo,
                sourceRef: docNo,
                date: isoDate,
                category: 'DEPOSIT',
                subType: 'TOPUP_SALDO',
                description: cleanNote || `Top-Up ${targetAcc.name} dari ${srcAcc.name}`,
                user: getActiveUser(),
                isManual: false,
                lines: [
                    { accountCode: targetAcc.code, accountName: targetAcc.name, debit: amt, kredit: 0, memo: `Top-Up Saldo ${targetAcc.name}` },
                    { accountCode: srcAcc.code, accountName: srcAcc.name, debit: 0, kredit: amt, memo: `Sumber Dana ${srcAcc.name}` }
                ]
            });

            await persistAndSyncModules();
            return { ok: true, noTransaksi: docNo };
        }

        const wAcc = getAccountByCode(walletAccountCode || getFirstCashAccountCode(cfg));
        if (!wAcc) return { ok: false, error: 'Pilih akun Kas/Bank yang valid.' };
        const wWid = isCashBankCoaAccount(wAcc, cfg) ? getWalletIdForCoa(wAcc) : '';
        const party = String(partyName || '').trim();
        if (!party) return { ok: false, error: `Pilih nama ${kind === 'PELANGGAN' ? 'Pelanggan' : 'Supplier'}.` };

        const isAdd = action !== 'REFUND';
        const docNo = typeof global.generateInvoiceId === 'function'
            ? global.generateInvoiceId(kind === 'PELANGGAN' ? 'DPL' : 'DSP')
            : `${kind === 'PELANGGAN' ? 'DPL' : 'DSP'}-${Date.now()}`;

        if (kind === 'PELANGGAN') {
            if (!isAdd && wWid && typeof global.confirmIfInsufficient === 'function') {
                if (!global.confirmIfInsufficient(wWid, amt)) return { ok: false, error: 'Saldo kas tidak mencukupi.' };
            }
            if (wWid && app.wallets) {
                app.wallets[wWid] = (Number(app.wallets[wWid]) || 0) + (isAdd ? amt : -amt);
            }
            app.customerDeposits.unshift({
                id: docNo,
                date: isoDate,
                party,
                type: isAdd ? 'MASUK' : 'KELUAR',
                amount: amt,
                walletAccountCode: wAcc.code,
                walletName: wAcc.name,
                note: cleanNote || (isAdd ? `Deposit masuk dari ${party}` : `Pengembalian deposit ${party}`),
                user: getActiveUser()
            });
            const depAcc = cfg.depositPelanggan;
            app.accountingJournals.unshift({
                id: `DEP-${Date.now()}`,
                noTransaksi: docNo,
                date: isoDate,
                category: 'DEPOSIT',
                description: `${isAdd ? 'Deposit Pelanggan' : 'Refund Deposit Pelanggan'}: ${party}`,
                user: getActiveUser(),
                isManual: false,
                lines: isAdd
                    ? [
                        { accountCode: wAcc.code, accountName: wAcc.name, debit: amt, kredit: 0, memo: `Terima deposit ${party}` },
                        { accountCode: depAcc, accountName: getAccountName(depAcc), debit: 0, kredit: amt, memo: `Uang muka pelanggan ${party}` }
                    ]
                    : [
                        { accountCode: depAcc, accountName: getAccountName(depAcc), debit: amt, kredit: 0, memo: `Pengurangan deposit ${party}` },
                        { accountCode: wAcc.code, accountName: wAcc.name, debit: 0, kredit: amt, memo: `Pengembalian via ${wAcc.name}` }
                    ]
            });
        } else {
            if (isAdd && wWid && typeof global.confirmIfInsufficient === 'function') {
                if (!global.confirmIfInsufficient(wWid, amt)) return { ok: false, error: 'Saldo kas tidak mencukupi.' };
            }
            if (wWid && app.wallets) {
                app.wallets[wWid] = (Number(app.wallets[wWid]) || 0) + (isAdd ? -amt : amt);
            }
            app.supplierDeposits.unshift({
                id: docNo,
                date: isoDate,
                party,
                type: isAdd ? 'MASUK' : 'KELUAR',
                amount: amt,
                walletAccountCode: wAcc.code,
                walletName: wAcc.name,
                note: cleanNote || (isAdd ? `Setor deposit ke ${party}` : `Penarikan/refund deposit dari ${party}`),
                user: getActiveUser()
            });
            const depAcc = cfg.depositSupplier;
            app.accountingJournals.unshift({
                id: `DEP-${Date.now()}`,
                noTransaksi: docNo,
                date: isoDate,
                category: 'DEPOSIT',
                description: `${isAdd ? 'Deposit Supplier' : 'Refund Deposit Supplier'}: ${party}`,
                user: getActiveUser(),
                isManual: false,
                lines: isAdd
                    ? [
                        { accountCode: depAcc, accountName: getAccountName(depAcc), debit: amt, kredit: 0, memo: `Setor uang muka ke ${party}` },
                        { accountCode: wAcc.code, accountName: wAcc.name, debit: 0, kredit: amt, memo: `Bayar dari ${wAcc.name}` }
                    ]
                    : [
                        { accountCode: wAcc.code, accountName: wAcc.name, debit: amt, kredit: 0, memo: `Terima refund deposit ${party}` },
                        { accountCode: depAcc, accountName: getAccountName(depAcc), debit: 0, kredit: amt, memo: `Pengurangan deposit supplier` }
                    ]
            });
        }

        await persistAndSyncModules();
        return { ok: true, noTransaksi: docNo };
    }

    function getDepositSummary() {
        const app = ensureAccountingState();
        const cfg = getAccountingSettings();
        const calcNet = (arr) => (arr || []).reduce((s, r) => s + (r.type === 'KELUAR' ? -(Number(r.amount) || 0) : (Number(r.amount) || 0)), 0);
        const pelTotal = calcNet(app?.customerDeposits);
        const supTotal = calcNet(app?.supplierDeposits);
        const cashAccounts = getCashBankAccounts().map(a => ({
            code: a.code,
            name: a.name,
            kind: inferCashAccountKind(a, cfg),
            balance: getAccountCurrentBalance(a.code)
        }));
        const kasLaci = cashAccounts.filter(a => a.kind === 'TUNAI').reduce((s, a) => s + a.balance, 0);
        const brilink = cashAccounts.filter(a => a.kind === 'BANK').reduce((s, a) => s + a.balance, 0);
        const ppob = cashAccounts.filter(a => a.kind === 'SERVER').reduce((s, a) => s + a.balance, 0);
        return { pelTotal, supTotal, kasLaci, brilink, ppob, cashAccounts };
    }

    async function saveAccountingSettings(nextSettings) {
        const app = ensureAccountingState();
        app.accountingSettings = { ...DEFAULT_ACC_SETTINGS, ...nextSettings };
        await persistAndSyncModules();
        return { ok: true };
    }

    function previewTutupTahun(yearStr) {
        const app = ensureAccountingState();
        const yr = String(yearStr || new Date().getFullYear());
        const coa = getCoaList().filter(a => !a.isHeader);
        const journals = getAllJournals().filter(j => toIsoDay(j.date).startsWith(yr));

        let pendapatan = 0;
        let hpp = 0;
        let biaya = 0;
        const detailRows = [];

        coa.forEach(acc => {
            if (!['PENDAPATAN', 'HPP', 'BIAYA'].includes(acc.type)) return;
            let amt = 0;
            journals.forEach(j => {
                (j.lines || []).forEach(l => {
                    if (l.accountCode !== acc.code) return;
                    const d = Number(l.debit) || 0;
                    const k = Number(l.kredit) || 0;
                    amt += acc.normalBalance === 'KREDIT' ? (k - d) : (d - k);
                });
            });
            if (amt !== 0) {
                detailRows.push({ code: acc.code, name: acc.name, type: acc.type, amount: amt });
            }
            if (acc.type === 'PENDAPATAN') pendapatan += acc.normalBalance === 'DEBIT' ? -amt : amt;
            else if (acc.type === 'HPP') hpp += amt;
            else if (acc.type === 'BIAYA') biaya += amt;
        });

        const labaBersih = pendapatan - hpp - biaya;
        return { year: yr, pendapatan, hpp, biaya, labaBersih, detailRows, alreadyClosed: (app.yearClosings || []).some(c => String(c.year) === yr) };
    }

    async function executeTutupTahun(yearStr, note = '') {
        const app = ensureAccountingState();
        const cfg = getAccountingSettings();
        const preview = previewTutupTahun(yearStr);
        if (preview.alreadyClosed) {
            return { ok: false, error: `Tahun buku ${preview.year} sudah pernah ditutup sebelumnya.` };
        }
        const closeDate = `${preview.year}-12-31T12:00:00.000Z`;
        const docNo = `TT-${preview.year}/UTM`;
        const lines = [];

        preview.detailRows.forEach(r => {
            const acc = getAccountByCode(r.code);
            if (!acc || r.amount === 0) return;
            const absA = Math.abs(r.amount);
            if (acc.normalBalance === 'KREDIT') {
                // Tutup akun kredit dengan mendebitnya
                lines.push({
                    accountCode: acc.code,
                    accountName: acc.name,
                    debit: r.amount > 0 ? absA : 0,
                    kredit: r.amount < 0 ? absA : 0,
                    memo: `Tutup Tahun ${preview.year}`
                });
            } else {
                // Tutup akun debit dengan mengkreditnya
                lines.push({
                    accountCode: acc.code,
                    accountName: acc.name,
                    debit: r.amount < 0 ? absA : 0,
                    kredit: r.amount > 0 ? absA : 0,
                    memo: `Tutup Tahun ${preview.year}`
                });
            }
        });

        if (preview.labaBersih !== 0) {
            lines.push({
                accountCode: cfg.labaDitahan,
                accountName: getAccountName(cfg.labaDitahan),
                debit: preview.labaBersih < 0 ? Math.abs(preview.labaBersih) : 0,
                kredit: preview.labaBersih > 0 ? preview.labaBersih : 0,
                memo: `${preview.labaBersih >= 0 ? 'Laba Bersih' : 'Rugi Bersih'} Tahun ${preview.year}`
            });
        }

        if (lines.length >= 2) {
            app.accountingJournals.unshift({
                id: `TT-${preview.year}-${Date.now()}`,
                noTransaksi: docNo,
                date: closeDate,
                category: 'TUTUP_TAHUN',
                description: `Proses Tutup Tahun Buku ${preview.year}${note ? ' - ' + note : ''}`,
                user: getActiveUser(),
                isManual: false,
                lines
            });
        }

        app.yearClosings.unshift({
            id: `YC-${preview.year}-${Date.now()}`,
            year: preview.year,
            closedAt: new Date().toISOString(),
            closedBy: getActiveUser(),
            pendapatan: preview.pendapatan,
            hpp: preview.hpp,
            biaya: preview.biaya,
            labaBersih: preview.labaBersih,
            journalNo: docNo,
            note: String(note || '').trim()
        });

        await persistAndSyncModules();
        return { ok: true, docNo, labaBersih: preview.labaBersih };
    }

    function ensureOpnameDifferenceAccounts(targetApp) {
        const app = targetApp || ensureAccountingState();
        if (!app || !Array.isArray(app.accountingCoa)) return;
        let changed = false;
        const requiredAccounts = [
            {
                code: '4-9000',
                name: 'Pendapatan Lain-Lain / Selisih Opname',
                type: 'PENDAPATAN',
                level: 2,
                isHeader: false,
                normalBalance: 'KREDIT',
                openingBalance: 0
            },
            {
                code: '6-9000',
                name: 'Biaya Operasional Lain-Lain',
                type: 'BIAYA',
                level: 2,
                isHeader: false,
                normalBalance: 'DEBIT',
                openingBalance: 0
            }
        ];
        requiredAccounts.forEach(def => {
            const exists = app.accountingCoa.some(a => String(a.code || '').trim().toUpperCase() === def.code);
            if (!exists) {
                app.accountingCoa.push({ ...def });
                changed = true;
            }
            if (Array.isArray(app.accountingDeletedCoaCodes)) {
                app.accountingDeletedCoaCodes = app.accountingDeletedCoaCodes.filter(c => String(c || '').toUpperCase() !== def.code);
            }
        });
        if (changed) {
            app.accountingCoa.sort((a, b) => String(a.code).localeCompare(String(b.code)));
        }
    }

    function getFundOpnameAccounts() {
        const app = ensureAccountingState();
        if (!app) return [];
        const cfg = getAccountingSettings();
        return getCashBankAccounts().map(acc => ({
            code: acc.code,
            name: acc.name || acc.code,
            walletId: getWalletIdForCoa(acc),
            category: inferCashAccountKind(acc, cfg), // 'TUNAI' | 'BANK' | 'SERVER'
            balance: Math.round(Number(getAccountCurrentBalance(acc.code)) || 0)
        }));
    }

    function generateNextFundOpnameRef(dateInput = '') {
        const app = ensureAccountingState();
        const isoDay = toIsoDay(dateInput || todayIso()).replace(/[^0-9]/g, '').slice(0, 8) || todayIso().replace(/-/g, '');
        const prefix = `OPD-${isoDay}-`;
        const existing = (app?.fundOpnames || []).filter(o => String(o?.refNo || o?.id || '').startsWith(prefix));
        let maxSeq = 0;
        existing.forEach(o => {
            const tail = String(o.refNo || o.id || '').slice(prefix.length);
            const num = parseInt(tail, 10);
            if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
        });
        return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
    }

    function getFundOpnameHistory() {
        const app = ensureAccountingState();
        if (!app || !Array.isArray(app.fundOpnames)) return [];
        return app.fundOpnames.slice().sort((a, b) => {
            const ta = Date.parse(b.dateTime || b.createdAt || b.date) || 0;
            const tb = Date.parse(a.dateTime || a.createdAt || a.date) || 0;
            if (ta !== tb) return ta - tb;
            return String(b.refNo || b.id || '').localeCompare(String(a.refNo || a.id || ''));
        });
    }

    function getCashOpnameVarianceTotals(inDateRangeFn = null) {
        const app = ensureAccountingState();
        if (!app) return { income4900: 0, expense5900: 0, netVariance: 0, docCount: 0 };
        const matchDate = typeof inDateRangeFn === 'function' ? inDateRangeFn : () => true;
        let income4900 = 0;
        let expense5900 = 0;
        let docCount = 0;
        (app.accountingJournals || []).forEach(j => {
            if (!j || !matchDate(j.date)) return;
            const isOpname = Boolean(j.isOpnameAdjustment || j.subType === 'OPNAME_SUMBER_DANA');
            let touched = false;
            (j.lines || []).forEach(l => {
                const code = String(l.accountCode || '').trim().toUpperCase();
                const d = Number(l.debit) || 0;
                const k = Number(l.kredit) || 0;
                if (code === '4-900' || (isOpname && code === '4-9000')) {
                    income4900 += (k - d);
                    touched = true;
                } else if (code === '5-900' || (isOpname && code === '6-9000')) {
                    expense5900 += (d - k);
                    touched = true;
                }
            });
            if (touched) docCount++;
        });
        // Beban selisih (6-9000 dan legacy 5-900) sudah masuk di getOperationalExpenseSummary(),
        // sehingga netVariance hanya mengembalikan pendapatan selisih agar tidak terjadi double-subtraction di Laba Rugi.
        return {
            income4900: Math.round(income4900),
            expense5900: Math.round(expense5900),
            netVariance: Math.round(income4900),
            docCount
        };
    }

    function getOperationalExpenseSummary(options = {}) {
        const opts = typeof options === 'function' ? { inDateRange: options } : (options || {});
        const app = ensureAccountingState();
        if (!app) {
            return { total: 0, totalDebit: 0, totalKredit: 0, txCount: 0, accounts: [], byCode: {} };
        }
        const inDateRange = typeof opts.inDateRange === 'function' ? opts.inDateRange : () => true;
        const branchFilter = String(opts.branchFilter || 'ALL').trim().toUpperCase() || 'ALL';
        const activeLoc = getActiveBranchCode();

        const stockOutWhById = new Map();
        (app.stockOuts || []).forEach(r => {
            if (r && r.id) {
                stockOutWhById.set(
                    String(r.id).trim(),
                    String(r.warehouse || r.location || activeLoc).trim().toUpperCase() || activeLoc
                );
            }
        });

        const journals = getAllJournals();
        const uniqueTx = new Set();
        const byCodeMap = new Map();
        let totalDebit = 0;
        let totalKredit = 0;

        journals.forEach(j => {
            if (!j) return;
            const cat = String(j.category || '').trim().toUpperCase();
            const srcMod = String(j.sourceModule || '').trim().toUpperCase();
            if (cat === 'TUTUP_TAHUN' || cat === 'SALDO_AWAL' || j.noTransaksi === '0001/SA/UTM') return;
            if (srcMod === 'OPNAME') return;
            if (!inDateRange(j.date)) return;

            if (branchFilter !== 'ALL') {
                const rawRef = String(j.noTransaksi || '').trim();
                const jWh = String(
                    j.location ||
                    j.warehouse ||
                    (srcMod === 'ITEM_KELUAR' ? stockOutWhById.get(rawRef) : '') ||
                    activeLoc
                ).trim().toUpperCase() || activeLoc;
                if (jWh !== branchFilter) return;
            }

            const lines = Array.isArray(j.lines) ? j.lines : [];
            const txKey = String(j.id || j.noTransaksi || '').trim() || `${j.date}-${j.description || ''}`;
            let journalTouched6 = false;

            lines.forEach(l => {
                if (!l) return;
                const rawCode = String(l.accountCode || '').trim().toUpperCase();
                const isLegacyOpnameLoss = rawCode === '5-900';
                if (!rawCode.startsWith('6-') && !isLegacyOpnameLoss) return;
                const debit = Number(l.debit) || 0;
                const kredit = Number(l.kredit) || 0;
                if (debit === 0 && kredit === 0) return;

                const code = isLegacyOpnameLoss ? '6-9000' : rawCode;
                journalTouched6 = true;
                totalDebit += debit;
                totalKredit += kredit;

                let entry = byCodeMap.get(code);
                if (!entry) {
                    const accObj = getAccountByCode(code);
                    entry = {
                        code,
                        name: accObj?.name || (isLegacyOpnameLoss ? 'Biaya Operasional Lain-Lain' : (l.accountName || code)),
                        debit: 0,
                        kredit: 0,
                        amount: 0,
                        txSet: new Set()
                    };
                    byCodeMap.set(code, entry);
                }
                entry.debit += debit;
                entry.kredit += kredit;
                entry.amount += (debit - kredit);
                entry.txSet.add(txKey);
            });

            if (journalTouched6) {
                uniqueTx.add(txKey);
            }
        });

        const accounts = Array.from(byCodeMap.values())
            .map(e => ({
                code: e.code,
                name: e.name,
                debit: Math.round(e.debit),
                kredit: Math.round(e.kredit),
                amount: Math.round(e.amount),
                txCount: e.txSet.size
            }))
            .filter(e => e.amount !== 0 || e.debit !== 0 || e.kredit !== 0)
            .sort((a, b) => a.code.localeCompare(b.code));

        const byCode = {};
        accounts.forEach(a => { byCode[a.code] = a; });

        return {
            total: Math.round(totalDebit - totalKredit),
            totalDebit: Math.round(totalDebit),
            totalKredit: Math.round(totalKredit),
            txCount: uniqueTx.size,
            accounts,
            byCode
        };
    }

    function formatDefaultOpnameNote(accountName) {
        return `Penyesuaian Opname Harian - ${String(accountName || 'Sumber Dana').trim()}`;
    }

    function findFundOpnameIndex(app, idOrRef) {
        const key = String(idOrRef || '').trim().toUpperCase();
        if (!key || !app || !Array.isArray(app.fundOpnames)) return -1;
        return app.fundOpnames.findIndex(o =>
            String(o?.id || '').trim().toUpperCase() === key ||
            String(o?.refNo || '').trim().toUpperCase() === key
        );
    }

    const NON_JOURNAL_CASH_SRCS = new Set([
        'TRX', 'TRX_MODAL', 'SRV_DP', 'BUY', 'RET_BUY', 'CB_BUY', 'RET_SALE', 'DEBT', 'MUTASI', 'RAKIT', 'BIAYA', 'OPEN'
    ]);

    function isOpnameRecordJournalMatch(j, keys) {
        if (!j || !keys) return false;
        const jSource = String(j.sourceRef || '').trim().toUpperCase();
        const jNo = String(j.noTransaksi || '').trim().toUpperCase();
        const jId = String(j.id || '').trim().toUpperCase();
        const isOpnameJrn = Boolean(
            j.isOpnameAdjustment ||
            j.subType === 'OPNAME_SUMBER_DANA' ||
            (j.category === 'PENYESUAIAN' && (
                (keys.oldRef && jSource === keys.oldRef) ||
                (keys.oldId && jSource === keys.oldId) ||
                (keys.oldJrnRef && jNo === keys.oldJrnRef)
            ))
        );
        if (!isOpnameJrn) return false;
        if (keys.oldRef && (jSource === keys.oldRef || jId === `OPD-${keys.oldRef}`)) return true;
        if (keys.oldId && (jSource === keys.oldId || jId === `OPD-${keys.oldId}`)) return true;
        if (keys.oldJrnRef && (jNo === keys.oldJrnRef || jId === keys.oldJrnRef)) return true;
        if (keys.oldJrnId && jId === keys.oldJrnId) return true;
        return false;
    }

    function buildOpnameJournalKeys(record) {
        const oldId = String(record?.id || '').trim().toUpperCase();
        const oldRef = String(record?.refNo || record?.id || '').trim().toUpperCase();
        const oldJrnRef = String(record?.journalRef || (oldRef ? `JRN-${oldRef}` : '')).trim().toUpperCase();
        const oldJrnId = String(record?.journalId || '').trim().toUpperCase();
        return { oldId, oldRef, oldJrnRef, oldJrnId };
    }

    function getOpnameWalletJournalDeltaMap(app, oldRecord) {
        const deltaByWallet = {};
        if (!app || !oldRecord) return deltaByWallet;
        const keys = buildOpnameJournalKeys(oldRecord);

        let matchedFromJournal = false;
        (app.accountingJournals || []).forEach(j => {
            if (!isOpnameRecordJournalMatch(j, keys)) return;

            matchedFromJournal = true;
            (j.lines || []).forEach(l => {
                const code = String(l?.accountCode || '').trim().toUpperCase();
                if (!code || code === '4-900' || code === '5-900' || code === '4-9000' || code === '6-9000') return;
                const acc = getAccountByCode(code);
                const wid = acc ? getWalletIdForCoa(acc) : '';
                if (!wid) return;
                const net = Math.round((Number(l.debit) || 0) - (Number(l.kredit) || 0));
                if (net !== 0) {
                    deltaByWallet[wid] = (deltaByWallet[wid] || 0) + net;
                }
            });
        });

        if (!matchedFromJournal) {
            (oldRecord.lines || []).forEach(line => {
                const amt = line?.journalAdjustment !== undefined
                    ? Math.round(Number(line.journalAdjustment) || 0)
                    : Math.round(Number(line?.difference) || 0);
                if (!amt) return;
                let wid = line.walletId;
                if (!wid && line.accountCode) {
                    const coaAcc = getAccountByCode(line.accountCode);
                    if (coaAcc) wid = getWalletIdForCoa(coaAcc);
                }
                if (wid) {
                    deltaByWallet[wid] = (deltaByWallet[wid] || 0) + amt;
                }
            });
        }

        return deltaByWallet;
    }

    function reverseOpnameRecordEffects(app, oldRecord) {
        if (!app || !oldRecord) return;
        if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};

        const deltaByWallet = getOpnameWalletJournalDeltaMap(app, oldRecord);
        Object.keys(deltaByWallet).forEach(wid => {
            const delta = Math.round(Number(deltaByWallet[wid]) || 0);
            if (!delta) return;
            app.wallets[wid] = Math.round(Number(app.wallets[wid]) || 0) - delta;
        });

        const keys = buildOpnameJournalKeys(oldRecord);
        app.accountingJournals = (app.accountingJournals || []).filter(j => !isOpnameRecordJournalMatch(j, keys));
    }

    function getOpnameTimestampMs(rec) {
        if (!rec) return 0;
        const raw = rec.dateTime || rec.createdAt || rec.date;
        if (!raw) return 0;
        const s = String(raw).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
            const [y, m, d] = s.split('-').map(Number);
            return new Date(y, m - 1, d, 23, 59, 59, 999).getTime() || 0;
        }
        const t = Date.parse(s);
        return Number.isFinite(t) ? t : 0;
    }

    function isAfterOpnameChronology(dateVal, recTs, recDay) {
        if (!dateVal) return false;
        const s = String(dateVal).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
            return Boolean(recDay && s > recDay);
        }
        const ts = Date.parse(s);
        if (Number.isFinite(ts) && recTs > 0) {
            return ts > recTs;
        }
        const mDay = toIsoDay(s);
        return Boolean(recDay && mDay && mDay > recDay);
    }

    function isMovementOwnedByOpname(m, recRefUpper, recJrnUpper) {
        if (!m || m.src !== 'OPNAME_DANA') return false;
        const mRef = String(m.ref || '').trim().toUpperCase();
        if (!mRef) return false;
        return (recRefUpper && mRef === recRefUpper) || (recJrnUpper && mRef === recJrnUpper);
    }

    function getOpnameChronologyImpact(recordOrId) {
        const app = ensureAccountingState();
        let rec = null;
        if (recordOrId && typeof recordOrId === 'object') {
            rec = recordOrId;
        } else if (recordOrId && app) {
            const idx = findFundOpnameIndex(app, recordOrId);
            if (idx >= 0) rec = app.fundOpnames[idx];
        }
        if (!rec) {
            return {
                hasNewerActivity: false,
                newerOpnameCount: 0,
                newerOpnameRefs: [],
                newerTxCount: 0,
                newerMovementCount: 0,
                recRef: '',
                recDateTime: ''
            };
        }

        const recIdUpper = String(rec.id || '').trim().toUpperCase();
        const recRefUpper = String(rec.refNo || rec.id || '').trim().toUpperCase();
        const recJrnUpper = String(rec.journalRef || (recRefUpper ? `JRN-${recRefUpper}` : '')).trim().toUpperCase();
        const recTs = getOpnameTimestampMs(rec);
        const recDay = toIsoDay(rec.dateTime || rec.date || '');

        const newerOpnames = (app?.fundOpnames || []).filter(o => {
            if (!o) return false;
            const oId = String(o.id || '').trim().toUpperCase();
            const oRef = String(o.refNo || o.id || '').trim().toUpperCase();
            if ((recIdUpper && oId === recIdUpper) || (recRefUpper && oRef === recRefUpper)) return false;
            return getOpnameTimestampMs(o) > recTs;
        });

        let newerMovements = [];
        const uniqueNewerTx = new Set();
        if (typeof global.collectCashMovements === 'function') {
            try {
                const collected = global.collectCashMovements();
                const mv = Array.isArray(collected?.mv) ? collected.mv : [];
                newerMovements = mv.filter(m => {
                    if (!m || m.src === 'OPEN' || m.src === 'OPNAME_DANA') return false;
                    if (isMovementOwnedByOpname(m, recRefUpper, recJrnUpper)) return false;
                    return isAfterOpnameChronology(m.date, recTs, recDay);
                });
                newerMovements.forEach((m, i) => {
                    uniqueNewerTx.add(`${m.src || 'TX'}:${m.ref || i}`);
                });
            } catch (_) {}
        }

        return {
            hasNewerActivity: newerOpnames.length > 0 || uniqueNewerTx.size > 0,
            newerOpnameCount: newerOpnames.length,
            newerOpnameRefs: newerOpnames.slice(0, 3).map(o => o.refNo || o.id),
            newerTxCount: uniqueNewerTx.size,
            newerMovementCount: newerMovements.length,
            recRef: rec.refNo || rec.id || '',
            recDateTime: rec.dateTime || rec.date || ''
        };
    }

    function getLockedOpnameSystemMap(rec, accountsList = null) {
        const accounts = Array.isArray(accountsList) ? accountsList : getFundOpnameAccounts();
        const map = {};
        if (!rec) {
            accounts.forEach(a => {
                const ck = String(a.code || '').trim().toUpperCase();
                if (ck) map[ck] = Math.round(Number(a.balance) || 0);
            });
            return map;
        }

        // 1. Prioritas utama: snapshot saldo_sistem historis yang dikunci saat transaksi opname disimpan
        if (rec.systemSnapshots && typeof rec.systemSnapshots === 'object') {
            Object.keys(rec.systemSnapshots).forEach(k => {
                const ck = String(k || '').trim().toUpperCase();
                const v = Number(rec.systemSnapshots[k]);
                if (ck && Number.isFinite(v)) {
                    map[ck] = Math.round(v);
                }
            });
        }

        // 2. Fallback untuk riwayat lama: gunakan systemBalance yang tersimpan di checkedLines / lines
        const storedRows = []
            .concat(Array.isArray(rec.checkedLines) ? rec.checkedLines : [])
            .concat(Array.isArray(rec.lines) ? rec.lines : []);
        storedRows.forEach(r => {
            const ck = String(r?.accountCode || '').trim().toUpperCase();
            if (!ck || Object.prototype.hasOwnProperty.call(map, ck)) return;
            const v = Number(r?.systemBalance);
            if (Number.isFinite(v)) {
                map[ck] = Math.round(v);
            }
        });

        // 3. Rekonstruksi kronologis hanya untuk akun yang belum punya snapshot pada riwayat lama
        const missingAccounts = accounts.filter(a => {
            const ck = String(a.code || '').trim().toUpperCase();
            return ck && !Object.prototype.hasOwnProperty.call(map, ck);
        });
        if (missingAccounts.length > 0) {
            const recRefUpper = String(rec.refNo || rec.id || '').trim().toUpperCase();
            const recJrnUpper = String(rec.journalRef || (recRefUpper ? `JRN-${recRefUpper}` : '')).trim().toUpperCase();
            const recTs = getOpnameTimestampMs(rec);
            const recDay = toIsoDay(rec.dateTime || rec.date || '');

            const oldDiffByCode = {};
            (rec.lines || []).forEach(l => {
                const ck = String(l?.accountCode || '').trim().toUpperCase();
                if (!ck) return;
                oldDiffByCode[ck] = (oldDiffByCode[ck] || 0) + Math.round(Number(l.difference) || 0);
            });

            const netAfterByWallet = {};
            if (typeof global.collectCashMovements === 'function') {
                try {
                    const collected = global.collectCashMovements();
                    const mv = Array.isArray(collected?.mv) ? collected.mv : [];
                    mv.forEach(m => {
                        if (!m || !m.wid || m.src === 'OPEN') return;
                        if (isMovementOwnedByOpname(m, recRefUpper, recJrnUpper)) return;
                        if (!isAfterOpnameChronology(m.date, recTs, recDay)) return;
                        const net = (Number(m.inn) || 0) - (Number(m.out) || 0);
                        netAfterByWallet[m.wid] = (netAfterByWallet[m.wid] || 0) + net;
                    });
                } catch (_) {}
            }

            missingAccounts.forEach(a => {
                const ck = String(a.code || '').trim().toUpperCase();
                const liveBal = Math.round(Number(a.balance) || 0);
                const oldDiff = oldDiffByCode[ck] || 0;
                const netAfter = Math.round(netAfterByWallet[a.walletId] || 0);
                map[ck] = liveBal - oldDiff - netAfter;
            });
        }

        return map;
    }

    function getLockedOpnameSystemBalance(rec, acc) {
        if (!acc) return 0;
        if (!rec) return Math.round(Number(acc.balance) || 0);
        const ck = String(acc.code || '').trim().toUpperCase();
        const map = getLockedOpnameSystemMap(rec, [acc]);
        return Object.prototype.hasOwnProperty.call(map, ck)
            ? map[ck]
            : Math.round(Number(acc.balance) || 0);
    }

    function toLocalMinuteKey(dateObj) {
        const d = dateObj instanceof Date && !Number.isNaN(dateObj.getTime()) ? dateObj : new Date();
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function resolveEffectiveOpnameIsoDateTime(dateTimeInput, oldRecord = null) {
        const raw = String(dateTimeInput || '').trim();
        if (oldRecord && oldRecord.dateTime) {
            const oldDateObj = new Date(oldRecord.dateTime);
            if (!Number.isNaN(oldDateObj.getTime())) {
                if (!raw || raw === toLocalMinuteKey(oldDateObj)) {
                    return oldDateObj.toISOString();
                }
            }
        }
        if (!raw) return new Date().toISOString();
        if (!oldRecord && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw) && raw === toLocalMinuteKey(new Date())) {
            return new Date().toISOString();
        }
        const dtObj = new Date(raw);
        return Number.isNaN(dtObj.getTime()) ? new Date().toISOString() : dtObj.toISOString();
    }

    function getWalletHistoryBalanceBefore(accOrWalletId, targetDateTime, excludeOpnameRecord = null) {
        const app = ensureAccountingState();
        if (!app) return 0;

        let wid = '';
        if (accOrWalletId && typeof accOrWalletId === 'object') {
            wid = accOrWalletId.walletId || getWalletIdForCoa(accOrWalletId);
        } else {
            const s = String(accOrWalletId || '').trim();
            const coaAcc = getAccountByCode(s);
            wid = coaAcc ? getWalletIdForCoa(coaAcc) : s;
        }
        if (!wid) return 0;

        const liveBal = Math.round(Number(app.wallets?.[wid]) || 0);
        const effectiveIso = resolveEffectiveOpnameIsoDateTime(targetDateTime, excludeOpnameRecord);
        const targetTs = new Date(effectiveIso).getTime();

        const exRefUpper = excludeOpnameRecord
            ? String(excludeOpnameRecord.refNo || excludeOpnameRecord.id || '').trim().toUpperCase()
            : '';
        const exJrnUpper = excludeOpnameRecord
            ? String(excludeOpnameRecord.journalRef || (exRefUpper ? `JRN-${exRefUpper}` : '')).trim().toUpperCase()
            : '';

        if (typeof global.collectCashMovements !== 'function') {
            const oldMap = excludeOpnameRecord ? getOpnameWalletJournalDeltaMap(app, excludeOpnameRecord) : {};
            return liveBal - Math.round(Number(oldMap[wid]) || 0);
        }

        const collected = global.collectCashMovements();
        const allMv = Array.isArray(collected?.mv) ? collected.mv : [];

        let excludedNetOnWallet = 0;
        const list = [];
        allMv.forEach((m, idx) => {
            if (!m || m.src === 'OPEN' || m.wid !== wid) return;
            const inn = Number(m.inn) || 0;
            const out = Number(m.out) || 0;
            if (excludeOpnameRecord && isMovementOwnedByOpname(m, exRefUpper, exJrnUpper)) {
                excludedNetOnWallet += (inn - out);
                return;
            }
            list.push({ ...m, _idx: idx });
        });

        let totalAllIn = 0;
        let totalAllOut = 0;
        list.forEach(m => {
            totalAllIn += Number(m.inn) || 0;
            totalAllOut += Number(m.out) || 0;
        });

        const oldMap = excludeOpnameRecord ? getOpnameWalletJournalDeltaMap(app, excludeOpnameRecord) : {};
        const oldDelta = excludeOpnameRecord
            ? (excludedNetOnWallet !== 0 ? excludedNetOnWallet : Math.round(Number(oldMap[wid]) || 0))
            : 0;
        const curBalWithoutExcluded = liveBal - oldDelta;

        // Gunakan basis Saldo Awal Perkiraan bila tersedia agar identik dengan Buku Besar & Riwayat Sumber Dana
        const baseBal = hasExplicitOpeningBalanceForWallet(wid)
            ? getAccountOpeningBalanceByWalletId(wid)
            : (curBalWithoutExcluded - totalAllIn + totalAllOut);

        // Urutkan persis seperti computeWalletLedgerData & Buku Besar
        list.sort(compareChronoEntries);

        let runningBefore = baseBal;
        for (const m of list) {
            const mTs = Number.isFinite(Number(m.ts)) ? Number(m.ts) : toChronoTimestampMs(m.date);
            if (mTs < targetTs) {
                runningBefore += (Number(m.inn) || 0) - (Number(m.out) || 0);
            } else if (mTs === targetTs && NON_JOURNAL_CASH_SRCS.has(m.src)) {
                runningBefore += (Number(m.inn) || 0) - (Number(m.out) || 0);
            }
        }

        return Math.round(runningBefore);
    }

    async function saveFundOpname({ dateTime, refNo, categoryFilterSnapshot = 'SEMUA', entries = [], editingRecordId = '' }) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State aplikasi tidak siap.' };

        let oldIdx = -1;
        let oldRecord = null;
        if (editingRecordId) {
            oldIdx = findFundOpnameIndex(app, editingRecordId);
            if (oldIdx < 0) {
                return { ok: false, error: 'Sesi opname yang akan diedit tidak ditemukan di riwayat.' };
            }
            oldRecord = app.fundOpnames[oldIdx];
        }

        const cleanRef = oldRecord
            ? (String(oldRecord.refNo || oldRecord.id).trim() || generateNextFundOpnameRef(dateTime))
            : (String(refNo || '').trim() || generateNextFundOpnameRef(dateTime));

        if ((app.fundOpnames || []).some((o, i) => i !== oldIdx && String(o.refNo || o.id).toUpperCase() === cleanRef.toUpperCase())) {
            return { ok: false, error: `Nomor referensi ${cleanRef} sudah pernah digunakan.` };
        }

        const isoDateTime = resolveEffectiveOpnameIsoDateTime(dateTime, oldRecord);
        const isoDay = toIsoDay(isoDateTime);

        try {
            if (oldRecord) {
                await assertAccountingPeriodOpen(oldRecord.dateTime || oldRecord.date);
            }
            await assertAccountingPeriodOpen(isoDateTime);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi untuk tanggal tersebut sudah Tutup Buku.' };
        }

        const liveAccounts = getFundOpnameAccounts();
        const liveByCode = new Map(liveAccounts.map(a => [String(a.code).toUpperCase(), a]));

        // Kunci snapshot saldo_sistem historis:
        // - Dokumen baru: gunakan posisi saldo Riwayat Sumber Dana tepat sebelum waktu opname ini
        // - Mode Edit: WAJIB mempertahankan saldo_sistem historis terkunci milik dokumen tersebut
        const systemSnapshots = oldRecord
            ? getLockedOpnameSystemMap(oldRecord, liveAccounts)
            : (() => {
                const snap = {};
                liveAccounts.forEach(a => {
                    const ck = String(a.code || '').trim().toUpperCase();
                    if (ck) snap[ck] = getWalletHistoryBalanceBefore(a, isoDateTime, null);
                });
                return snap;
            })();

        const checkedRows = [];
        const adjustedRows = [];
        const journalRows = [];

        for (const raw of (entries || [])) {
            const codeKey = String(raw.accountCode || '').trim().toUpperCase();
            const acc = liveByCode.get(codeKey);
            if (!acc) continue;
            if (raw.actualRaw === '' || raw.actualRaw === null || raw.actualRaw === undefined) continue;
            const actualBal = Math.round(Number(raw.actualBalance) || 0);
            const sysBal = Object.prototype.hasOwnProperty.call(systemSnapshots, codeKey)
                ? systemSnapshots[codeKey]
                : Math.round(Number(acc.balance) || 0);
            const diff = actualBal - sysBal;

            // Hitung saldo berjalan tepat sebelum waktu opname di Riwayat Sumber Dana
            // agar (saldoRiwayatSebelumOpname + jurnalPenyesuaianOpname === actualBal)
            const histBefore = getWalletHistoryBalanceBefore(acc, isoDateTime, oldRecord);
            const journalAdj = actualBal - histBefore;

            const rawNote = String(raw.note || '').trim();
            const note = rawNote || ((diff !== 0 || journalAdj !== 0) ? formatDefaultOpnameNote(acc.name) : '');
            const rowObj = {
                accountCode: acc.code,
                accountName: acc.name,
                walletId: acc.walletId,
                category: acc.category,
                systemBalance: sysBal,
                actualBalance: actualBal,
                difference: diff,
                historyBalanceBefore: histBefore,
                journalAdjustment: journalAdj,
                note
            };
            checkedRows.push(rowObj);
            if (diff !== 0 || journalAdj !== 0) {
                adjustedRows.push(rowObj);
            }
            if (journalAdj !== 0) {
                journalRows.push(rowObj);
            }
        }

        if (!oldRecord && adjustedRows.length === 0) {
            return { ok: false, error: 'Tidak ada baris sumber dana yang memiliki selisih untuk disesuaikan.' };
        }
        if (oldRecord && checkedRows.length === 0) {
            return { ok: false, error: 'Isi minimal satu akun Saldo Aktual untuk menyimpan perubahan opname.' };
        }

        // Pastikan akun 4-9000 dan 6-9000 tersedia di Daftar Perkiraan sebelum posting jurnal
        ensureOpnameDifferenceAccounts(app);
        const cfgOpname = getAccountingSettings();
        const lossAcc = cfgOpname.biayaLain || '6-9000';
        const gainAcc = cfgOpname.pendapatanLain || '4-9000';

        const journalLines = [];
        journalRows.forEach(r => {
            const adj = Math.round(Number(r.journalAdjustment) || 0);
            if (!adj) return;
            const absAdj = Math.abs(adj);
            const contraMemo = r.note.startsWith('Penyesuaian Opname Harian - ')
                ? r.note
                : `${r.accountName} (${r.note})`;
            if (adj < 0) {
                // Tekor: Debet 6-9000 Biaya Operasional Lain-Lain (Selisih Opname), Kredit Akun Sumber Dana
                journalLines.push({
                    accountCode: lossAcc,
                    accountName: getAccountName(lossAcc),
                    debit: absAdj,
                    kredit: 0,
                    memo: contraMemo
                });
                journalLines.push({
                    accountCode: r.accountCode,
                    accountName: r.accountName,
                    debit: 0,
                    kredit: absAdj,
                    memo: `Opname ${cleanRef}: ${r.note}`
                });
            } else {
                // Lebih: Debet Akun Sumber Dana, Kredit 4-9000 Pendapatan Lain-Lain / Selisih Opname
                journalLines.push({
                    accountCode: r.accountCode,
                    accountName: r.accountName,
                    debit: absAdj,
                    kredit: 0,
                    memo: `Opname ${cleanRef}: ${r.note}`
                });
                journalLines.push({
                    accountCode: gainAcc,
                    accountName: getAccountName(gainAcc),
                    debit: 0,
                    kredit: absAdj,
                    memo: contraMemo
                });
            }
        });

        if (journalRows.length > 0) {
            const totD = journalLines.reduce((s, l) => s + l.debit, 0);
            const totK = journalLines.reduce((s, l) => s + l.kredit, 0);
            if (totD !== totK || totD <= 0) {
                return { ok: false, error: 'Validasi internal gagal: jurnal penyesuaian tidak seimbang.' };
            }
        }

        // Bila mode Edit, batalkan dampak jurnal penyesuaian opname lama terlebih dahulu
        // lalu terapkan jurnal penyesuaian baru (actualBal - saldoRiwayatSebelumOpname)
        // sehingga Saldo Akhir di Riwayat Sumber Dana tepat pada baris JRN-OPD === Saldo Aktual (faktual)
        if (oldRecord) {
            reverseOpnameRecordEffects(app, oldRecord);
        }

        const journalNo = journalRows.length > 0 ? `JRN-${cleanRef}` : '';
        const detJournalId = oldRecord?.journalId || `OPD-${cleanRef}`;
        const cleanupKeys = {
            oldId: String(oldRecord?.id || cleanRef).trim().toUpperCase(),
            oldRef: cleanRef.toUpperCase(),
            oldJrnRef: `JRN-${cleanRef}`.toUpperCase(),
            oldJrnId: detJournalId.toUpperCase()
        };
        app.accountingJournals = (app.accountingJournals || []).filter(j => !isOpnameRecordJournalMatch(j, cleanupKeys));

        if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};
        journalRows.forEach(r => {
            if (!r.walletId) return;
            app.wallets[r.walletId] = Math.round(Number(app.wallets[r.walletId]) || 0) + r.journalAdjustment;
        });

        const jrnDesc = journalRows.length === 1
            ? `Penyesuaian Opname (${cleanRef}): ${journalRows[0].note}`
            : `Penyesuaian Opname Sumber Dana (${cleanRef}) - ${journalRows.length} akun`;

        if (journalRows.length > 0) {
            app.accountingJournals.unshift({
                id: detJournalId,
                noTransaksi: journalNo,
                sourceRef: cleanRef,
                date: isoDateTime,
                category: 'PENYESUAIAN',
                subType: 'OPNAME_SUMBER_DANA',
                description: jrnDesc,
                user: getActiveUser(),
                isManual: false,
                isOpnameAdjustment: true,
                lines: journalLines
            });
        }

        const totalSystemBalance = checkedRows.reduce((s, r) => s + r.systemBalance, 0);
        const totalActualBalance = checkedRows.reduce((s, r) => s + r.actualBalance, 0);
        const netDifference = totalActualBalance - totalSystemBalance;

        const nowIso = new Date().toISOString();
        const record = {
            id: oldRecord ? (oldRecord.id || cleanRef) : cleanRef,
            refNo: cleanRef,
            dateTime: isoDateTime,
            date: isoDay,
            user: getActiveUser(),
            categoryFilterSnapshot: String(categoryFilterSnapshot || 'SEMUA'),
            systemSnapshots,
            summary: {
                checkedCount: checkedRows.length,
                adjustedCount: adjustedRows.length,
                totalSystemBalance,
                totalActualBalance,
                netDifference
            },
            journalRef: journalNo,
            journalId: journalNo ? detJournalId : '',
            lines: adjustedRows,
            checkedLines: checkedRows,
            locked: true,
            createdAt: oldRecord?.createdAt || nowIso,
            ...(oldRecord ? { updatedAt: nowIso, updatedBy: getActiveUser() } : {})
        };

        if (oldRecord) {
            const targetIdx = findFundOpnameIndex(app, editingRecordId);
            if (targetIdx >= 0) {
                app.fundOpnames[targetIdx] = record;
            } else {
                app.fundOpnames.unshift(record);
            }
        } else {
            app.fundOpnames.unshift(record);
        }
        await persistAndSyncModules();
        return { ok: true, record, journalNo, isEdit: Boolean(oldRecord) };
    }

    async function deleteFundOpname(recordId) {
        const app = ensureAccountingState();
        if (!app) return { ok: false, error: 'State aplikasi tidak siap.' };

        const idx = findFundOpnameIndex(app, recordId);
        if (idx < 0) {
            return { ok: false, error: 'Data riwayat opname sumber dana tidak ditemukan.' };
        }
        const oldRecord = app.fundOpnames[idx];

        try {
            await assertAccountingPeriodOpen(oldRecord.dateTime || oldRecord.date);
        } catch (err) {
            return { ok: false, error: err?.message || 'Periode akuntansi untuk tanggal opname ini sudah Tutup Buku.' };
        }

        reverseOpnameRecordEffects(app, oldRecord);
        app.fundOpnames.splice(idx, 1);
        await persistAndSyncModules();
        return { ok: true, deletedRecord: oldRecord };
    }

    global.AccountingStore = {
        DEFAULT_COA_SEED,
        DEFAULT_ACC_SETTINGS,
        ensureAccountingState,
        ensureOpnameDifferenceAccounts,
        syncCoaWallets,
        getWalletIdForCoa,
        isCashBankCoaAccount,
        inferCashAccountKind,
        getCashBankAccounts,
        getCashBankWalletList,
        getAccountBalanceByWalletId,
        getFirstCashAccountCode,
        getCoaList,
        getAccountByCode,
        getAccountName,
        getAccountingSettings,
        resolveAccountForWallet,
        getAllJournals,
        getJournalMovementForAccount,
        getCashReconciliation,
        getAutoBalancedJournals,
        getDailyCashPosition,
        getDailyCashPositions,
        getUnopnamedCashAccounts,
        getCashOpnameDailyNet,
        getAccountCurrentBalance,
        getHeaderRollupBalance,
        getLedgerForAccount,
        getPrevIsoDay,
        getNeracaSnapshot,
        getFundOpnameAccounts,
        generateNextFundOpnameRef,
        getFundOpnameHistory,
        getOpnameChronologyImpact,
        getLockedOpnameSystemMap,
        getLockedOpnameSystemBalance,
        getWalletHistoryBalanceBefore,
        getCashOpnameVarianceTotals,
        getOperationalExpenseSummary,
        saveFundOpname,
        deleteFundOpname,
        saveCoaAccount,
        deleteCoaAccount,
        saveManualJournal,
        deleteManualJournal,
        saveSaldoAwalPerkiraan,
        resolveKasJournalMode,
        saveKasTransaksi,
        deleteKasTransaksi,
        saveDepositMutasi,
        getDepositSummary,
        saveAccountingSettings,
        previewTutupTahun,
        executeTutupTahun,
        persistAndSyncModules,
        fmtRp,
        esc,
        todayIso,
        toIsoDay,
        toChronoTimestampMs,
        compareChronoEntries,
        computeWalletNetMovements,
        hasExplicitOpeningBalanceForWallet,
        getAccountOpeningBalance,
        getAccountOpeningBalanceByWalletId,
        syncOpeningJournalBalanceForAccount,
        getOpeningCutOffDateIso,
        resolveDefaultOpeningAccountCode,
        saveOpeningDebtBatch,
        deleteOpeningDebtsByParty,
        importOpeningDebtsBulk
    };
})(window);
