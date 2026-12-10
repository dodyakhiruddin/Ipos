/**
 * PpobTransferModule - Modul Transaksi PPOB & Transfer (Gaya Desktop iPOS 5 Hijau Tua + Navy & Responsif HP)
 * Mendukung 5 tab: Transfer, Tarik Tunai, Pulsa, PLN (Token & Tagihan), Mutasi
 * Serta cetak Struk Thermal 58mm.
 */
(function (global) {
    'use strict';

    const TABS = [
        { id: 'transfer', label: 'Transfer', shortLabel: 'Transfer', receiptTitle: 'TRANSFER' },
        { id: 'tarik', label: 'Tarik Tunai', shortLabel: 'Tarik', receiptTitle: 'TARIK TUNAI' },
        { id: 'pulsa', label: 'Pulsa', shortLabel: 'Pulsa', receiptTitle: 'PULSA' },
        { id: 'pln', label: 'PLN (Token & Tagihan)', shortLabel: 'PLN', receiptTitle: 'PLN (TOKEN & TAGIHAN)' },
        { id: 'mutasi', label: 'Mutasi', shortLabel: 'Mutasi', receiptTitle: 'MUTASI SALDO' }
    ];

    const QUICK_NOMINALS = [
        { label: '50rb', value: 50000 },
        { label: '100rb', value: 100000 },
        { label: '200rb', value: 200000 },
        { label: '500rb', value: 500000 },
        { label: '1jt', value: 1000000 }
    ];

    const state = {
        activeTab: 'transfer',
        fromWalletId: '',
        toWalletId: '',
        targetText: '',
        nominalRaw: '',
        adminRaw: '0',
        totalRaw: '',
        searchOpen: false,
        searchQuery: '',
        recentFilter: 'ALL',
        initialized: false
    };

    function escHtml(v) {
        if (typeof global.esc === 'function') return global.esc(v);
        return String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function fmtRp(n) {
        const num = Math.round(Number(n) || 0);
        const absStr = Math.abs(num).toLocaleString('id-ID');
        return num < 0 ? `-${absStr}` : absStr;
    }

    function parseSignedNumber(val) {
        if (typeof val === 'number') return isFinite(val) ? val : 0;
        let s = String(val ?? '').trim();
        if (!s || s === '-' || s === '+') return 0;
        const isNeg = s.startsWith('-');
        s = s.replace(/[^0-9,]/g, '').replace(',', '.');
        const n = Number(s);
        if (!isFinite(n)) return 0;
        return isNeg ? -Math.abs(n) : n;
    }

    function formatSignedLive(raw, allowNegative) {
        let s = String(raw ?? '');
        const hasMinus = allowNegative && s.trim().startsWith('-');
        const digits = s.replace(/[^0-9]/g, '');
        if (!digits) return hasMinus ? '-' : '';
        const cleaned = digits.replace(/^0+(?=\d)/, '');
        const grouped = cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return (hasMinus ? '-' : '') + grouped;
    }

    function normalizeTabId(mode) {
        if (mode === 'ewallet') return 'pln';
        return TABS.some(t => t.id === mode) ? mode : 'transfer';
    }

    function isPhysicalAssetWallet(w) {
        if (!w || !w.id) return true;
        const t = String(w.type || '').trim().toUpperCase();
        const id = String(w.id || '').trim().toUpperCase();
        const name = String(w.name || '').trim().toUpperCase();
        return t === 'ASET FISIK' || t === 'ASET_FISIK' || t === 'ASSET_FISIK'
            || id === 'ASET_BARANG_FISIK' || id === 'ASET_VOUCHER'
            || name.includes('NILAI STOK BARANG FISIK');
    }

    function getWallets() {
        if (global.AccountingStore && typeof global.AccountingStore.getCashBankWalletList === 'function') {
            return global.AccountingStore.getCashBankWalletList().filter(w => !isPhysicalAssetWallet(w));
        }
        if (typeof global.getSumberDanaWallets === 'function') {
            return global.getSumberDanaWallets().filter(w => !isPhysicalAssetWallet(w));
        }
        const app = global.appState || {};
        const list = Array.isArray(app.walletList) ? app.walletList : [];
        return list.filter(w => !isPhysicalAssetWallet(w));
    }

    function getWalletBalance(id) {
        if (!id) return 0;
        if (global.AccountingStore && typeof global.AccountingStore.getAccountBalanceByWalletId === 'function') {
            return global.AccountingStore.getAccountBalanceByWalletId(id);
        }
        if (typeof global.getSumberDanaBalance === 'function') {
            return global.getSumberDanaBalance(id);
        }
        const app = global.appState || {};
        if (!app.wallets) return 0;
        return Number(app.wallets[id]) || 0;
    }

    function getWalletMeta(id) {
        const list = getWallets();
        return list.find(w => w.id === id) || null;
    }

    function getWalletSubLabel(w) {
        if (!w) return 'Belum ada Akun Kas/Bank di Daftar Perkiraan';
        const codeTag = w.code ? `COA ${w.code} • ` : '';
        if (w.type === 'TUNAI') return `${codeTag}Aktiva / Kas Tunai`;
        if (w.type === 'BANK') return `${codeTag}Aktiva / Bank`;
        if (w.type === 'SERVER') return `${codeTag}Aktiva / Deposit PPOB`;
        return `${codeTag}Aktiva / ${w.type || 'Kas & Bank'}`;
    }

    function findWalletByRole(role, excludeId = '') {
        const list = getWallets();
        if (!list.length) return '';
        let match = null;
        if (role === 'TUNAI') {
            match = list.find(w => w.id !== excludeId && (w.type === 'TUNAI' || /\b(kas|laci|tunai|cash)\b/i.test(w.name)));
        } else if (role === 'BANK') {
            match = list.find(w => w.id !== excludeId && (w.type === 'BANK' || /\b(bri|bank|rek|rekening|bca|bni|mandiri|bsi|qris)\b/i.test(w.name)));
            if (!match) match = list.find(w => w.id !== excludeId && w.type !== 'TUNAI');
        } else if (role === 'SERVER') {
            match = list.find(w => w.id !== excludeId && (w.type === 'SERVER' || /\b(server|pulsa|ppob|deposit|dflash|save\s*plus)\b/i.test(w.name)));
            if (!match) match = list.find(w => w.id !== excludeId && w.type === 'BANK');
            if (!match) match = list.find(w => w.id !== excludeId && w.type !== 'TUNAI');
        }
        return (match || list.find(w => w.id !== excludeId) || list[0]).id;
    }

    function applyDefaultWalletsForTab(tabId) {
        const list = getWallets();
        if (!list.length) {
            state.fromWalletId = '';
            state.toWalletId = '';
            return;
        }
        if (tabId === 'tarik') {
            state.fromWalletId = findWalletByRole('TUNAI');
            state.toWalletId = findWalletByRole('BANK', state.fromWalletId);
        } else if (tabId === 'transfer') {
            state.fromWalletId = findWalletByRole('BANK');
            state.toWalletId = findWalletByRole('TUNAI', state.fromWalletId);
        } else if (tabId === 'pulsa' || tabId === 'pln') {
            state.fromWalletId = findWalletByRole('SERVER');
            state.toWalletId = findWalletByRole('TUNAI', state.fromWalletId);
        } else if (tabId === 'mutasi') {
            const existsFrom = list.some(w => w.id === state.fromWalletId);
            const existsTo = list.some(w => w.id === state.toWalletId);
            if (!existsFrom) state.fromWalletId = list[0].id;
            if (!existsTo || state.toWalletId === state.fromWalletId) {
                state.toWalletId = (list.find(w => w.id !== state.fromWalletId) || list[0]).id;
            }
        }
    }

    function getComputedValues() {
        const nominal = Math.max(0, parseSignedNumber(state.nominalRaw));
        const admin = parseSignedNumber(state.adminRaw);
        const totalAkhir = nominal + admin;
        let laba = admin;
        if (state.activeTab === 'tarik') laba = Math.abs(admin);
        else if (state.activeTab === 'mutasi') laba = 0;
        return { nominal, admin, totalAkhir, laba };
    }

    function syncTotalFromNominalAdmin() {
        const hasNom = String(state.nominalRaw || '').replace(/[^0-9]/g, '').length > 0;
        const adm = parseSignedNumber(state.adminRaw);
        if (!hasNom && adm === 0) {
            state.totalRaw = '';
        } else {
            const nom = Math.max(0, parseSignedNumber(state.nominalRaw));
            state.totalRaw = formatSignedLive(String(Math.round(nom + adm)), true);
        }
    }

    function getTabMeta(tabId) {
        return TABS.find(t => t.id === tabId) || TABS[0];
    }

    function render() {
        const root = document.getElementById('view-ppob');
        if (!root) return;

        const wallets = getWallets();
        if (!wallets.length) {
            state.fromWalletId = '';
            state.toWalletId = '';
        } else if (!state.initialized || !wallets.some(w => w.id === state.fromWalletId) || !wallets.some(w => w.id === state.toWalletId)) {
            applyDefaultWalletsForTab(state.activeTab);
            state.initialized = true;
        }

        const fromW = getWalletMeta(state.fromWalletId);
        const toW = getWalletMeta(state.toWalletId);
        const fromBal = getWalletBalance(state.fromWalletId);
        const toBal = getWalletBalance(state.toWalletId);
        const { nominal, admin, totalAkhir, laba } = getComputedValues();

        const walletOpts = (selectedId) => {
            if (!wallets.length) {
                return '<option value="">-- Belum ada Akun Kas/Bank di Daftar Perkiraan --</option>';
            }
            return wallets.map(w => {
                const codePrefix = w.code ? `[${escHtml(w.code)}] ` : '';
                return `<option value="${escHtml(w.id)}" ${w.id === selectedId ? 'selected' : ''}>${codePrefix}${escHtml(w.name.toUpperCase())} (Rp ${fmtRp(getWalletBalance(w.id))})</option>`;
            }).join('');
        };

        const tabMeta = getTabMeta(state.activeTab);
        const recentHtml = buildRecentRowsHtml();

        root.innerHTML = `
            <div class="w-full">
                <!-- ==================== DESKTOP VIEW (SOFT SAGE GREEN + DARK FOREST HEADER) ==================== -->
                <div class="hidden md:block bg-[#FAFCFB] border border-[#C2D9CC] rounded-lg shadow-sm overflow-hidden">
                    <!-- 1. Header Modul -->
                    <div class="bg-[#1B4332] text-white px-4 py-1.5 flex items-center justify-between">
                        <h2 class="font-bold text-sm tracking-tight text-white">PPOB &amp; Transfer</h2>
                        <span class="text-[11px] font-medium text-emerald-50">BRILink / Transfer / Topup E-Wallet / Mutasi</span>
                    </div>

                    <!-- 2. 5 Tab Mode Segmented (Full-Width Bar) -->
                    <div class="px-3 pt-2 pb-1.5 bg-[#DCECE3] border-b border-[#D1E2D8]">
                        <div class="grid grid-cols-5 gap-1.5">
                            ${TABS.map(t => {
                                const isActive = state.activeTab === t.id;
                                return `
                                    <button type="button"
                                        data-ppob-tab="${t.id}"
                                        onclick="PpobTransferModule.setTab('${t.id}')"
                                        class="px-2.5 py-1.5 rounded-md text-xs transition text-center truncate ${
                                            isActive
                                                ? 'bg-[#1B4332] text-white font-bold shadow-xs'
                                                : 'bg-[#FAFCFB] text-[#1E2923] border border-[#C2D9CC] hover:bg-[#CBE6D6] font-semibold'
                                        }">
                                        ${escHtml(t.label)}
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    </div>

                    <!-- Workspace Body -->
                    <div class="px-4 py-2.5 bg-[#F4F9F6] space-y-2.5">
                        <!-- 3. Kartu Perpindahan Saldo (Center-Aligned) -->
                        <div class="max-w-3xl mx-auto flex items-stretch justify-center gap-3">
                            <!-- Kartu Kiri: DARI -->
                            <div class="flex-1 min-w-0 bg-[#E6F2EB] border border-[#C2D9CC] rounded-xl shadow-sm overflow-hidden flex flex-col">
                                <div class="bg-[#1B4332] text-white text-center text-[10.5px] font-bold tracking-wider py-1 uppercase">
                                    DARI
                                </div>
                                <div class="px-3.5 py-2.5 flex-1 flex flex-col justify-between gap-1.5">
                                    <div class="flex items-start justify-between gap-2">
                                        <div class="min-w-0 flex-1">
                                            <div class="relative inline-flex items-center max-w-full">
                                                <select id="ppob-desk-from"
                                                    onchange="PpobTransferModule.setWallet('from', this.value)"
                                                    class="appearance-none bg-transparent pr-5 text-[13px] font-extrabold text-[#1E2923] uppercase tracking-tight focus:outline-none cursor-pointer truncate max-w-full">
                                                    ${walletOpts(state.fromWalletId)}
                                                </select>
                                                <i class="fas fa-chevron-down text-[10px] text-[#4A6355] pointer-events-none -ml-4"></i>
                                            </div>
                                            <div class="text-[10.5px] text-[#4A6355] truncate">${escHtml(getWalletSubLabel(fromW))}</div>
                                        </div>
                                        <i class="fas fa-wallet text-[#1B4332] text-base shrink-0 mt-0.5"></i>
                                    </div>
                                    <div class="flex items-end justify-between gap-2">
                                        <div>
                                            <div class="text-[10px] text-[#4A6355] font-medium leading-none">Balance</div>
                                            <div id="ppob-desk-from-bal" class="text-xl font-extrabold font-mono text-[#1E2923] tracking-tight leading-tight mt-0.5">
                                                Rp ${fmtRp(fromBal)}
                                            </div>
                                        </div>
                                        <div class="flex items-center -space-x-1.5 shrink-0 pb-0.5" aria-hidden="true">
                                            <span class="w-3.5 h-3.5 rounded-full bg-[#EB001B]/90 inline-block"></span>
                                            <span class="w-3.5 h-3.5 rounded-full bg-[#F79E1B]/90 inline-block"></span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Panah Hijau Tua Tengah -->
                            <div class="flex items-center justify-center shrink-0">
                                <button type="button" onclick="PpobTransferModule.swapWallets()" title="Tukar Dompet Dari ↔ Ke"
                                    class="w-8 h-8 rounded-full bg-[#FAFCFB] border border-[#C2D9CC] hover:bg-[#CBE6D6] flex items-center justify-center text-[#1B4332] text-lg transition">
                                    <i class="fas fa-arrow-right"></i>
                                </button>
                            </div>

                            <!-- Kartu Kanan: KE -->
                            <div class="flex-1 min-w-0 bg-[#FAFCFB] border border-[#C2D9CC] rounded-xl shadow-sm overflow-hidden flex flex-col">
                                <div class="bg-[#1B4332] text-white text-center text-[10.5px] font-bold tracking-wider py-1 uppercase">
                                    KE
                                </div>
                                <div class="px-3.5 py-2.5 flex-1 flex flex-col justify-between gap-1.5">
                                    <div class="flex items-start justify-between gap-2">
                                        <div class="min-w-0 flex-1">
                                            <div class="relative inline-flex items-center max-w-full">
                                                <select id="ppob-desk-to"
                                                    onchange="PpobTransferModule.setWallet('to', this.value)"
                                                    class="appearance-none bg-transparent pr-5 text-[13px] font-extrabold text-[#1E2923] uppercase tracking-tight focus:outline-none cursor-pointer truncate max-w-full">
                                                    ${walletOpts(state.toWalletId)}
                                                </select>
                                                <i class="fas fa-chevron-down text-[10px] text-[#4A6355] pointer-events-none -ml-4"></i>
                                            </div>
                                            <div class="text-[10.5px] text-[#4A6355] truncate">${escHtml(getWalletSubLabel(toW))}</div>
                                        </div>
                                        <i class="far fa-credit-card text-[#1B4332] text-base shrink-0 mt-0.5"></i>
                                    </div>
                                    <div class="flex items-end justify-between gap-2">
                                        <div>
                                            <div class="text-[10px] text-[#4A6355] font-medium leading-none">Balance</div>
                                            <div id="ppob-desk-to-bal" class="text-xl font-extrabold font-mono text-[#1E2923] tracking-tight leading-tight mt-0.5">
                                                Rp ${fmtRp(toBal)}
                                            </div>
                                        </div>
                                        <div class="flex items-center -space-x-1.5 shrink-0 pb-0.5" aria-hidden="true">
                                            <span class="w-3.5 h-3.5 rounded-full bg-[#EB001B]/90 inline-block"></span>
                                            <span class="w-3.5 h-3.5 rounded-full bg-[#F79E1B]/90 inline-block"></span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- 4. Panel Kotak Input Statis (Sama di Semua 5 Tab) -->
                        <div class="max-w-3xl mx-auto bg-[#FAFCFB] border border-[#C2D9CC] rounded-xl px-3.5 py-2.5 shadow-sm space-y-2 relative">
                            <!-- Baris Atas: Nomor Tujuan / Keterangan + Tombol Cari -->
                            <div class="flex items-center gap-2">
                                <input type="text"
                                    id="ppob-desk-target"
                                    value="${escHtml(state.targetText)}"
                                    oninput="PpobTransferModule.onTargetInput(this.value, 'desk')"
                                    onkeydown="if(event.key==='Enter'){event.preventDefault();document.getElementById('ppob-desk-nominal')?.focus();}"
                                    placeholder="Nomor Tujuan / Keterangan"
                                    autocomplete="off"
                                    class="flex-1 bg-[#FAFCFB] border border-[#C2D9CC] rounded-lg px-3 py-1.5 text-sm text-[#1E2923] placeholder:text-[#4A6355]/70 focus:outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20">
                                <button type="button"
                                    onclick="PpobTransferModule.toggleSearch()"
                                    class="bg-[#1B4332] hover:bg-[#143a2b] text-white font-bold px-5 py-1.5 rounded-lg text-sm shadow-xs transition shrink-0">
                                    Cari
                                </button>
                            </div>

                            ${state.searchOpen ? buildLookupPanelHtml() : ''}

                            <!-- Baris Bawah: 3 Kolom Sejajar (Nominal Transaksi, Biaya Admin, Total Akhir) -->
                            <div class="grid grid-cols-3 gap-3 items-end">
                                <div>
                                    <label for="ppob-desk-nominal" class="block text-[11px] font-semibold text-[#1E2923] mb-0.5">Nominal Transaksi</label>
                                    <div class="flex items-center border border-[#C2D9CC] rounded-lg bg-[#FAFCFB] px-2.5 py-1.5 focus-within:border-[#1B4332] focus-within:ring-2 focus-within:ring-[#1B4332]/20">
                                        <span class="text-xs font-semibold text-[#4A6355] mr-1.5 select-none">Rp</span>
                                        <input type="text"
                                            inputmode="numeric"
                                            id="ppob-desk-nominal"
                                            value="${escHtml(state.nominalRaw)}"
                                            oninput="PpobTransferModule.onNominalInput(this, 'desk')"
                                            onkeydown="if(event.key==='Enter'){event.preventDefault();document.getElementById('ppob-desk-admin')?.focus();}"
                                            placeholder="0"
                                            autocomplete="off"
                                            class="w-full text-sm font-mono font-bold text-[#1E2923] bg-transparent focus:outline-none">
                                    </div>
                                </div>

                                <div>
                                    <label for="ppob-desk-admin" class="block text-[11px] font-semibold text-[#1E2923] mb-0.5">Biaya Admin (+ / -)</label>
                                    <div class="flex items-center border border-[#C2D9CC] rounded-lg bg-[#FAFCFB] pl-2.5 pr-1.5 py-1.5 focus-within:border-[#1B4332] focus-within:ring-2 focus-within:ring-[#1B4332]/20">
                                        <span class="text-xs font-semibold text-[#4A6355] mr-1.5 select-none">Rp</span>
                                        <input type="text"
                                            inputmode="text"
                                            id="ppob-desk-admin"
                                            value="${escHtml(state.adminRaw)}"
                                            oninput="PpobTransferModule.onAdminInput(this, 'desk')"
                                            onkeydown="if(event.key==='Enter'){event.preventDefault();PpobTransferModule.submit(true);}"
                                            placeholder="0"
                                            autocomplete="off"
                                            class="w-full text-sm font-mono font-bold ${admin < 0 ? 'text-red-600' : 'text-[#1E2923]'} bg-transparent focus:outline-none">
                                        <button type="button"
                                            onclick="PpobTransferModule.flipAdminSign()"
                                            title="Ubah tanda + / -"
                                            class="ml-1 px-1.5 py-0.5 rounded bg-[#E6F2EB] hover:bg-[#CBE6D6] text-[10px] font-bold text-[#1E2923] border border-[#C2D9CC] shrink-0">
                                            +/&minus;
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label for="ppob-desk-total" class="block text-[11px] font-semibold text-[#1E2923] mb-0.5">Total Akhir</label>
                                    <div class="flex items-center border border-[#C2D9CC] rounded-lg bg-[#FAFCFB] px-2.5 py-1.5 focus-within:border-[#1B4332] focus-within:ring-2 focus-within:ring-[#1B4332]/20">
                                        <span class="text-xs font-semibold text-[#4A6355] mr-1.5 select-none">Rp</span>
                                        <input type="text"
                                            inputmode="text"
                                            id="ppob-desk-total"
                                            value="${escHtml(state.totalRaw)}"
                                            oninput="PpobTransferModule.onTotalInput(this, 'desk')"
                                            onkeydown="if(event.key==='Enter'){event.preventDefault();PpobTransferModule.submit(true);}"
                                            placeholder="0"
                                            autocomplete="off"
                                            class="w-full text-sm font-mono font-extrabold ${totalAkhir < 0 ? 'text-red-600' : 'text-[#1E2923]'} bg-transparent focus:outline-none">
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- 5. Bar Tombol Aksi Kanan Bawah -->
                        <div class="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2">
                            <div id="ppob-desk-hint" class="text-[11px] text-[#4A6355]">
                                ${buildAccountingHintHtml(nominal, admin, laba)}
                            </div>
                            <div class="flex items-center gap-2 ml-auto">
                                <button type="button"
                                    onclick="PpobTransferModule.submit(true)"
                                    class="bg-[#1B4332] hover:bg-[#143a2b] text-white font-bold px-4 py-1.5 rounded-lg text-xs sm:text-sm shadow-sm transition">
                                    Simpan &amp; Cetak Struk (F12)
                                </button>
                                <button type="button"
                                    onclick="PpobTransferModule.submit(false)"
                                    class="bg-[#FAFCFB] hover:bg-[#E6F2EB] border border-[#C2D9CC] text-[#1E2923] font-semibold px-3.5 py-1.5 rounded-lg text-xs sm:text-sm transition">
                                    Catat Saja
                                </button>
                                <button type="button"
                                    onclick="PpobTransferModule.resetForm()"
                                    class="bg-[#FAFCFB] hover:bg-[#E6F2EB] border border-[#C2D9CC] text-[#1E2923] font-semibold px-3.5 py-1.5 rounded-lg text-xs sm:text-sm transition">
                                    Batal (Esc)
                                </button>
                            </div>
                        </div>

                        <!-- Riwayat Transaksi Loket Terakhir (Ringkas) -->
                        <div class="max-w-3xl mx-auto pt-1">
                            <div class="bg-[#FAFCFB] border border-[#C2D9CC] rounded-xl overflow-hidden shadow-2xs">
                                <div class="px-3.5 py-1.5 bg-[#DCECE3] border-b border-[#D1E2D8] flex items-center justify-between">
                                    <span class="text-xs font-bold text-[#1E2923]"><i class="fas fa-history mr-1.5 text-[#1B4332]"></i>Riwayat PPOB, Transfer &amp; Mutasi Terakhir</span>
                                    <button type="button" onclick="if(typeof openOcrScannerModal==='function') openOcrScannerModal('ppob')" class="text-[11px] font-bold text-[#1B4332] hover:underline">
                                        <i class="fas fa-camera mr-1"></i>Scan Bukti (F4)
                                    </button>
                                </div>
                                <div id="ppob-recent-list" class="divide-y divide-[#D1E2D8] max-h-44 overflow-y-auto text-xs bg-[#F4F9F6]">
                                    ${recentHtml}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- ==================== MOBILE VIEW (md:hidden) ==================== -->
                <div class="md:hidden flex flex-col gap-2.5 pb-20">
                    <!-- Header Ringkas Hijau Tua -->
                    <div class="bg-[#1B4332] text-white px-3.5 py-2 rounded-lg flex items-center justify-between shadow-xs">
                        <span class="font-bold text-sm text-white">PPOB &amp; Transfer</span>
                        <button type="button" onclick="if(typeof openOcrScannerModal==='function') openOcrScannerModal('ppob')" class="text-[11px] bg-white/20 px-2 py-0.5 rounded font-semibold text-white">
                            <i class="fas fa-camera mr-1"></i>Scan
                        </button>
                    </div>

                    <!-- Strip Saldo Horizontal Atas -->
                    <div class="flex gap-2 overflow-x-auto pb-1">
                        ${wallets.length ? wallets.map(w => `
                            <div class="min-w-[136px] shrink-0 bg-[#FAFCFB] border border-[#C2D9CC] rounded-lg px-2.5 py-1.5 shadow-2xs">
                                <div class="text-[10px] font-bold text-[#4A6355] truncate uppercase">${w.code ? `[${escHtml(w.code)}] ` : ''}${escHtml(w.name)}</div>
                                <div class="text-xs font-extrabold font-mono text-[#1E2923] mt-0.5">Rp ${fmtRp(getWalletBalance(w.id))}</div>
                            </div>
                        `).join('') : `
                            <div class="text-[11px] text-[#4A6355] italic px-2 py-1">Tambahkan akun Kas &amp; Bank di Daftar Perkiraan terlebih dahulu.</div>
                        `}
                    </div>

                    <!-- 5 Tab Ringkas -->
                    <div class="grid grid-cols-5 gap-1 bg-[#DCECE3] border border-[#D1E2D8] rounded-lg p-1 shadow-2xs">
                        ${TABS.map(t => {
                            const isActive = state.activeTab === t.id;
                            return `
                                <button type="button"
                                    onclick="PpobTransferModule.setTab('${t.id}')"
                                    class="py-1.5 px-1 rounded text-[11px] text-center truncate transition ${
                                        isActive
                                            ? 'bg-[#1B4332] text-white font-bold'
                                            : 'bg-[#FAFCFB] text-[#1E2923] font-semibold hover:bg-[#CBE6D6]'
                                    }">
                                    ${escHtml(t.shortLabel)}
                                </button>
                            `;
                        }).join('')}
                    </div>

                    <!-- Kartu Dari -> Ke Kompak -->
                    <div class="grid grid-cols-[1fr_auto_1fr] items-stretch gap-1.5">
                        <div class="bg-[#E6F2EB] border border-[#C2D9CC] rounded-lg overflow-hidden flex flex-col">
                            <div class="bg-[#1B4332] text-white text-[10px] font-bold text-center py-0.5">DARI</div>
                            <div class="p-2 space-y-1">
                                <select id="ppob-mob-from"
                                    onchange="PpobTransferModule.setWallet('from', this.value)"
                                    class="w-full bg-[#FAFCFB] border border-[#C2D9CC] rounded px-1.5 py-1 text-[11px] font-bold text-[#1E2923] truncate">
                                    ${walletOpts(state.fromWalletId)}
                                </select>
                                <div id="ppob-mob-from-bal" class="text-[11px] font-mono font-extrabold text-[#1E2923]">Rp ${fmtRp(fromBal)}</div>
                            </div>
                        </div>

                        <button type="button" onclick="PpobTransferModule.swapWallets()" class="self-center text-[#1B4332] px-1 text-sm" title="Tukar">
                            <i class="fas fa-arrow-right"></i>
                        </button>

                        <div class="bg-[#FAFCFB] border border-[#C2D9CC] rounded-lg overflow-hidden flex flex-col">
                            <div class="bg-[#1B4332] text-white text-[10px] font-bold text-center py-0.5">KE</div>
                            <div class="p-2 space-y-1">
                                <select id="ppob-mob-to"
                                    onchange="PpobTransferModule.setWallet('to', this.value)"
                                    class="w-full bg-[#FAFCFB] border border-[#C2D9CC] rounded px-1.5 py-1 text-[11px] font-bold text-[#1E2923] truncate">
                                    ${walletOpts(state.toWalletId)}
                                </select>
                                <div id="ppob-mob-to-bal" class="text-[11px] font-mono font-extrabold text-[#1E2923]">Rp ${fmtRp(toBal)}</div>
                            </div>
                        </div>
                    </div>

                    <!-- Chip Nominal Cepat -->
                    <div class="flex flex-wrap gap-1.5">
                        ${QUICK_NOMINALS.map(c => `
                            <button type="button"
                                onclick="PpobTransferModule.setQuickNominal(${c.value})"
                                class="flex-1 min-w-[54px] py-1.5 px-2 rounded-full border text-[11px] font-bold transition ${
                                    nominal === c.value
                                        ? 'bg-[#1B4332] border-[#1B4332] text-white'
                                        : 'bg-[#FAFCFB] border-[#C2D9CC] text-[#1E2923] hover:border-[#1B4332] hover:bg-[#E6F2EB]'
                                }">
                                ${escHtml(c.label)}
                            </button>
                        `).join('')}
                    </div>

                    <!-- Input Statis Mobile -->
                    <div class="bg-[#FAFCFB] border border-[#C2D9CC] rounded-xl p-3 space-y-2.5 shadow-2xs">
                        <div class="flex items-center gap-1.5">
                            <input type="text"
                                id="ppob-mob-target"
                                value="${escHtml(state.targetText)}"
                                oninput="PpobTransferModule.onTargetInput(this.value, 'mob')"
                                placeholder="Nomor Tujuan / Keterangan"
                                autocomplete="off"
                                class="flex-1 bg-[#FAFCFB] border border-[#C2D9CC] rounded-lg px-2.5 py-2 text-xs text-[#1E2923] focus:outline-none focus:border-[#1B4332]">
                            <button type="button"
                                onclick="PpobTransferModule.toggleSearch()"
                                class="bg-[#1B4332] hover:bg-[#143a2b] text-white font-bold px-3.5 py-2 rounded-lg text-xs shrink-0">
                                Cari
                            </button>
                        </div>

                        ${state.searchOpen ? buildLookupPanelHtml() : ''}

                        <div class="grid grid-cols-2 gap-2">
                            <div>
                                <label for="ppob-mob-nominal" class="block text-[11px] font-semibold text-[#1E2923] mb-1">Nominal Transaksi</label>
                                <div class="flex items-center border border-[#C2D9CC] rounded-lg px-2 py-1.5 bg-[#FAFCFB] focus-within:border-[#1B4332]">
                                    <span class="text-xs font-semibold text-[#4A6355] mr-1">Rp</span>
                                    <input type="text"
                                        inputmode="numeric"
                                        id="ppob-mob-nominal"
                                        value="${escHtml(state.nominalRaw)}"
                                        oninput="PpobTransferModule.onNominalInput(this, 'mob')"
                                        placeholder="0"
                                        autocomplete="off"
                                        class="w-full text-xs font-mono font-bold text-[#1E2923] bg-transparent focus:outline-none">
                                </div>
                            </div>

                            <div>
                                <label for="ppob-mob-admin" class="block text-[11px] font-semibold text-[#1E2923] mb-1">Biaya Admin (+/-)</label>
                                <div class="flex items-center border border-[#C2D9CC] rounded-lg pl-2 pr-1 py-1.5 bg-[#FAFCFB] focus-within:border-[#1B4332]">
                                    <span class="text-xs font-semibold text-[#4A6355] mr-1">Rp</span>
                                    <input type="text"
                                        inputmode="text"
                                        id="ppob-mob-admin"
                                        value="${escHtml(state.adminRaw)}"
                                        oninput="PpobTransferModule.onAdminInput(this, 'mob')"
                                        placeholder="0"
                                        autocomplete="off"
                                        class="w-full text-xs font-mono font-bold ${admin < 0 ? 'text-red-600' : 'text-[#1E2923]'} bg-transparent focus:outline-none">
                                    <button type="button" onclick="PpobTransferModule.flipAdminSign()" class="px-1.5 py-0.5 rounded bg-[#E6F2EB] text-[10px] font-bold text-[#1E2923] border border-[#C2D9CC] shrink-0">+/-</button>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label for="ppob-mob-total" class="block text-[11px] font-semibold text-[#1E2923] mb-1">Total Akhir</label>
                            <div class="flex items-center border border-[#C2D9CC] rounded-lg px-2 py-1.5 bg-[#FAFCFB] focus-within:border-[#1B4332]">
                                <span class="text-xs font-semibold text-[#4A6355] mr-1">Rp</span>
                                <input type="text"
                                    inputmode="text"
                                    id="ppob-mob-total"
                                    value="${escHtml(state.totalRaw)}"
                                    oninput="PpobTransferModule.onTotalInput(this, 'mob')"
                                    placeholder="0"
                                    autocomplete="off"
                                    class="w-full text-xs font-mono font-extrabold ${totalAkhir < 0 ? 'text-red-600' : 'text-[#1E2923]'} bg-transparent focus:outline-none">
                            </div>
                        </div>

                        <div id="ppob-mob-hint" class="text-[10.5px] text-[#4A6355]">
                            ${buildAccountingHintHtml(nominal, admin, laba)}
                        </div>
                    </div>

                    <!-- Riwayat Singkat Mobile -->
                    <div class="bg-[#FAFCFB] border border-[#C2D9CC] rounded-xl overflow-hidden">
                        <div class="px-3 py-1.5 bg-[#DCECE3] border-b border-[#D1E2D8] text-[11px] font-bold text-[#1E2923]">
                            Transaksi Terakhir (${escHtml(tabMeta.shortLabel)})
                        </div>
                        <div class="divide-y divide-[#D1E2D8] max-h-44 overflow-y-auto text-[11px] bg-[#F4F9F6]">
                            ${recentHtml}
                        </div>
                    </div>

                    <!-- Sticky Bottom Bar Mobile -->
                    <div class="sticky bottom-0 z-30 -mx-2 px-3 py-2.5 bg-[#FAFCFB] border-t border-[#D1E2D8] shadow-[0_-4px_12px_rgba(27,67,50,0.08)] flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="text-[10px] font-semibold text-[#4A6355]">Total Akhir</div>
                            <div id="ppob-mob-total-display" class="text-base font-extrabold font-mono text-[#1E2923] truncate">Rp ${fmtRp(totalAkhir)}</div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button type="button"
                                onclick="PpobTransferModule.submit(false)"
                                class="bg-[#FAFCFB] border border-[#C2D9CC] text-[#1E2923] font-bold px-3.5 py-2 rounded-lg text-xs">
                                Catat
                            </button>
                            <button type="button"
                                onclick="PpobTransferModule.submit(true)"
                                class="bg-[#1B4332] hover:bg-[#143a2b] text-white font-bold px-4 py-2 rounded-lg text-xs shadow-sm">
                                Struk
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function buildAccountingHintHtml(nominal, admin, laba) {
        const fromName = getWalletMeta(state.fromWalletId)?.name || '-';
        const toName = getWalletMeta(state.toWalletId)?.name || '-';
        if (state.activeTab === 'tarik') {
            return `<i class="fas fa-info-circle text-[#1B4332] mr-1"></i><b>${escHtml(fromName)}</b> -Rp ${fmtRp(nominal + admin)} &rarr; <b>${escHtml(toName)}</b> +Rp ${fmtRp(nominal)} &bull; Laba: <b>Rp ${fmtRp(laba)}</b>`;
        }
        if (state.activeTab === 'mutasi') {
            const fee = Math.max(0, admin);
            return `<i class="fas fa-exchange-alt text-[#1B4332] mr-1"></i><b>${escHtml(fromName)}</b> -Rp ${fmtRp(nominal + fee)} &rarr; <b>${escHtml(toName)}</b> +Rp ${fmtRp(nominal)}${fee > 0 ? ` &bull; Biaya Internal: Rp ${fmtRp(fee)}` : ''} &bull; Laba: Rp 0`;
        }
        return `<i class="fas fa-info-circle text-[#1B4332] mr-1"></i><b>${escHtml(fromName)}</b> -Rp ${fmtRp(nominal)} &rarr; <b>${escHtml(toName)}</b> +Rp ${fmtRp(nominal + admin)} &bull; Laba: <b class="${laba < 0 ? 'text-red-600' : 'text-[#1B4332]'}">Rp ${fmtRp(laba)}</b>`;
    }

    function buildLookupResultsHtml() {
        const app = global.appState || {};
        const q = state.searchQuery.trim().toLowerCase();
        const recent = (app.transactions || [])
            .filter(t => t && (t.module === 'PPOB' || t.module === 'BRILINK'))
            .filter(t => !q || String(t.ppob?.target || t.description || '').toLowerCase().includes(q) || String(t.customer || '').toLowerCase().includes(q))
            .slice(0, 6);
        const custs = (app.customers || [])
            .filter(c => c && c.phone && c.phone !== '-')
            .filter(c => !q || String(c.name || '').toLowerCase().includes(q) || String(c.phone || '').toLowerCase().includes(q))
            .slice(0, 4);

        return `
            ${recent.map(t => `
                <button type="button" onclick="PpobTransferModule.pickLookupTrx('${escHtml(t.id)}')"
                    class="text-left bg-[#FAFCFB] hover:bg-[#CBE6D6] border border-[#C2D9CC] rounded px-2.5 py-1.5 transition">
                    <div class="font-bold text-[#1E2923] truncate">${escHtml(t.ppob?.target || t.description)}</div>
                    <div class="text-[10px] text-[#4A6355] font-mono">Rp ${fmtRp(t.ppob?.nominal || t.modal || t.total)} &bull; ${escHtml(t.ppob?.tabLabel || t.module)}</div>
                </button>
            `).join('')}
            ${custs.map(c => `
                <button type="button" onclick="PpobTransferModule.pickLookupText('${escHtml(c.phone + ' - ' + c.name)}')"
                    class="text-left bg-[#FAFCFB] hover:bg-[#CBE6D6] border border-[#C2D9CC] rounded px-2.5 py-1.5 transition">
                    <div class="font-bold text-[#1E2923] truncate">${escHtml(c.name)}</div>
                    <div class="text-[10px] text-[#4A6355] font-mono">${escHtml(c.phone)}</div>
                </button>
            `).join('')}
            ${!recent.length && !custs.length ? '<div class="col-span-2 text-[#4A6355] italic py-1">Tidak ada data cocok. Ketik langsung nomor tujuan atau gunakan Scan OCR.</div>' : ''}
        `;
    }

    function buildLookupPanelHtml() {
        return `
            <div class="border border-[#C2D9CC] bg-[#E6F2EB] rounded-lg p-3 space-y-2 text-xs">
                <div class="flex items-center justify-between gap-2">
                    <input type="text"
                        value="${escHtml(state.searchQuery)}"
                        oninput="PpobTransferModule.onSearchFilter(this.value)"
                        placeholder="Filter no. HP, rekening, ID PLN, atau nama pelanggan..."
                        autocomplete="off"
                        class="flex-1 bg-[#FAFCFB] border border-[#C2D9CC] rounded px-2.5 py-1 text-xs text-[#1E2923] focus:outline-none focus:border-[#1B4332]">
                    <button type="button" onclick="if(typeof openOcrScannerModal==='function'){PpobTransferModule.toggleSearch(false);openOcrScannerModal('ppob');}"
                        class="bg-[#1B4332] hover:bg-[#143a2b] text-white px-2.5 py-1 rounded font-semibold text-[11px] shrink-0">
                        <i class="fas fa-camera mr-1"></i>Scan OCR
                    </button>
                    <button type="button" onclick="PpobTransferModule.toggleSearch(false)" class="text-[#4A6355] hover:text-red-600 px-1.5 font-bold">&times;</button>
                </div>
                <div data-ppob-lookup-results class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                    ${buildLookupResultsHtml()}
                </div>
            </div>
        `;
    }

    function buildRecentRowsHtml() {
        const app = global.appState || {};
        const trxList = (app.transactions || [])
            .filter(t => t && (t.module === 'PPOB' || t.module === 'BRILINK'))
            .slice(0, 15)
            .map(t => ({
                kind: 'trx',
                id: t.id,
                date: t.date,
                title: t.ppob?.target || t.description || '-',
                badge: t.ppob?.tabLabel || t.module,
                total: t.ppob?.totalAkhir !== undefined ? t.ppob.totalAkhir : t.total,
                laba: t.profit
            }));
        const mutList = (app.fundTransfers || [])
            .filter(f => f && f.isPpobMutasi)
            .slice(0, 8)
            .map(f => ({
                kind: 'mutasi',
                id: f.id || '',
                date: f.date,
                title: `${f.from} -> ${f.to}${f.note ? ' (' + f.note + ')' : ''}`,
                badge: 'MUTASI',
                total: (Number(f.amount) || 0) + (Number(f.adminFee) || 0),
                laba: 0,
                raw: f
            }));
        const merged = [...trxList, ...mutList]
            .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
            .slice(0, 15);

        if (!merged.length) {
            return '<div class="p-3 text-[#4A6355] italic text-center">Belum ada riwayat transaksi PPOB/Mutasi.</div>';
        }
        return merged.map((item, idx) => `
            <div class="px-3 py-2 flex items-center justify-between gap-2 ${idx % 2 === 0 ? 'bg-[#F4F9F6]' : 'bg-[#E6F2EB]'} hover:bg-[#CBE6D6] transition-colors">
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5">
                        <span class="px-1.5 py-0.5 rounded bg-[#DCECE3] border border-[#C2D9CC] text-[#1E2923] font-bold text-[9.5px] uppercase shrink-0">${escHtml(item.badge)}</span>
                        <span class="font-semibold text-[#1E2923] truncate">${escHtml(item.title)}</span>
                    </div>
                    <div class="text-[10px] text-[#4A6355] font-mono mt-0.5">${escHtml(item.id || '-')} &bull; ${new Date(item.date).toLocaleString('id-ID')}</div>
                </div>
                <div class="text-right shrink-0">
                    <div class="font-mono font-bold text-[#1E2923]">Rp ${fmtRp(item.total)}</div>
                    <div class="text-[10px] font-mono ${item.laba < 0 ? 'text-red-600' : 'text-[#1B4332]'}">Laba: Rp ${fmtRp(item.laba)}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    ${item.kind === 'trx' ? `
                        <button type="button" onclick="reprintTransactionById('${escHtml(item.id)}')" class="ipos-btn px-2 py-1 rounded" title="Cetak Struk 58mm"><i class="fas fa-print text-[#1B4332]"></i></button>
                        <button type="button" onclick="openDeleteTransactionModal('${escHtml(item.id)}')" class="ipos-btn px-2 py-1 rounded" title="Hapus"><i class="fas fa-trash text-red-600"></i></button>
                    ` : `
                        <button type="button" onclick="PpobTransferModule.reprintMutasi('${escHtml(item.id)}')" class="ipos-btn px-2 py-1 rounded" title="Cetak Struk 58mm"><i class="fas fa-print text-[#1B4332]"></i></button>
                    `}
                </div>
            </div>
        `).join('');
    }

    function updateLiveOutputsOnly(source, activeField) {
        const { nominal, admin, totalAkhir, laba } = getComputedValues();
        const mTotDisp = document.getElementById('ppob-mob-total-display');
        if (mTotDisp) mTotDisp.textContent = `Rp ${fmtRp(totalAkhir)}`;

        const hintHtml = buildAccountingHintHtml(nominal, admin, laba);
        const dHint = document.getElementById('ppob-desk-hint');
        const mHint = document.getElementById('ppob-mob-hint');
        if (dHint) dHint.innerHTML = hintHtml;
        if (mHint) mHint.innerHTML = hintHtml;

        const dAdm = document.getElementById('ppob-desk-admin');
        const mAdm = document.getElementById('ppob-mob-admin');
        [dAdm, mAdm].forEach(el => {
            if (!el) return;
            el.classList.toggle('text-red-600', admin < 0);
            el.classList.toggle('text-[#1E2923]', admin >= 0);
        });

        const dTot = document.getElementById('ppob-desk-total');
        const mTot = document.getElementById('ppob-mob-total');
        [dTot, mTot].forEach(el => {
            if (!el) return;
            const isEditingThis = (activeField === 'total') && ((el === dTot && source === 'desk') || (el === mTot && source === 'mob'));
            if (!isEditingThis && el.value !== state.totalRaw) el.value = state.totalRaw;
            el.classList.toggle('text-red-600', totalAkhir < 0);
            el.classList.toggle('text-[#1E2923]', totalAkhir >= 0);
        });
    }

    function syncPeerInputs(source, activeField) {
        const setVal = (id, val, skip) => {
            if (skip) return;
            const el = document.getElementById(id);
            if (el && el.value !== val) el.value = val;
        };
        setVal('ppob-desk-target', state.targetText, source === 'desk' && activeField === 'target');
        setVal('ppob-mob-target', state.targetText, source === 'mob' && activeField === 'target');
        setVal('ppob-desk-nominal', state.nominalRaw, source === 'desk' && activeField === 'nominal');
        setVal('ppob-mob-nominal', state.nominalRaw, source === 'mob' && activeField === 'nominal');
        setVal('ppob-desk-admin', state.adminRaw, source === 'desk' && activeField === 'admin');
        setVal('ppob-mob-admin', state.adminRaw, source === 'mob' && activeField === 'admin');
        setVal('ppob-desk-total', state.totalRaw, source === 'desk' && activeField === 'total');
        setVal('ppob-mob-total', state.totalRaw, source === 'mob' && activeField === 'total');
        updateLiveOutputsOnly(source, activeField);
    }

    function setTab(mode, options = {}) {
        const nextTab = normalizeTabId(mode);
        state.activeTab = nextTab;
        state.initialized = true;
        if (typeof global.activeSubState === 'object' && global.activeSubState) {
            global.activeSubState.ppob = nextTab;
        }
        if (!options.preserveWallets) {
            applyDefaultWalletsForTab(nextTab);
        }
        state.searchOpen = false;
        render();

        if (!options.skipGlobalSync) {
            const cur = typeof global.getActiveGlobalTab === 'function' ? global.getActiveGlobalTab() : null;
            if (cur && cur.viewId === 'ppob') {
                cur.subOpt = nextTab;
                if (typeof global.renderDesktopRibbon === 'function') global.renderDesktopRibbon();
            } else if (typeof global.openGlobalViewTab === 'function') {
                global.openGlobalViewTab('ppob', nextTab);
            }
        }
    }

    function setWallet(side, walletId) {
        if (side === 'from') state.fromWalletId = walletId;
        else state.toWalletId = walletId;
        const bal = getWalletBalance(walletId);
        const balText = `Rp ${fmtRp(bal)}`;
        if (side === 'from') {
            const dEl = document.getElementById('ppob-desk-from-bal');
            const mEl = document.getElementById('ppob-mob-from-bal');
            const dSel = document.getElementById('ppob-desk-from');
            const mSel = document.getElementById('ppob-mob-from');
            if (dEl) dEl.textContent = balText;
            if (mEl) mEl.textContent = balText;
            if (dSel && dSel.value !== walletId) dSel.value = walletId;
            if (mSel && mSel.value !== walletId) mSel.value = walletId;
        } else {
            const dEl = document.getElementById('ppob-desk-to-bal');
            const mEl = document.getElementById('ppob-mob-to-bal');
            const dSel = document.getElementById('ppob-desk-to');
            const mSel = document.getElementById('ppob-mob-to');
            if (dEl) dEl.textContent = balText;
            if (mEl) mEl.textContent = balText;
            if (dSel && dSel.value !== walletId) dSel.value = walletId;
            if (mSel && mSel.value !== walletId) mSel.value = walletId;
        }
        updateLiveOutputsOnly();
    }

    function swapWallets() {
        const tmp = state.fromWalletId;
        state.fromWalletId = state.toWalletId;
        state.toWalletId = tmp;
        render();
    }

    function onTargetInput(val, source) {
        state.targetText = val;
        syncPeerInputs(source, 'target');
    }

    function onNominalInput(el, source) {
        const formatted = formatSignedLive(el.value, false);
        if (el.value !== formatted) el.value = formatted;
        state.nominalRaw = formatted;
        syncTotalFromNominalAdmin();
        syncPeerInputs(source, 'nominal');
    }

    function onAdminInput(el, source) {
        const formatted = formatSignedLive(el.value, true);
        if (el.value !== formatted) el.value = formatted;
        state.adminRaw = formatted;
        syncTotalFromNominalAdmin();
        syncPeerInputs(source, 'admin');
    }

    function onTotalInput(el, source) {
        const formatted = formatSignedLive(el.value, true);
        if (el.value !== formatted) el.value = formatted;
        state.totalRaw = formatted;
        const totalVal = parseSignedNumber(formatted);
        const nominal = Math.max(0, parseSignedNumber(state.nominalRaw));
        const nextAdmin = Math.round(totalVal - nominal);
        state.adminRaw = nextAdmin === 0 ? '0' : formatSignedLive(String(nextAdmin), true);
        syncPeerInputs(source, 'total');
    }

    function flipAdminSign() {
        const current = parseSignedNumber(state.adminRaw);
        if (current === 0) {
            state.adminRaw = state.adminRaw.startsWith('-') ? '0' : '-';
        } else {
            state.adminRaw = formatSignedLive(String(-current), true);
        }
        syncTotalFromNominalAdmin();
        syncPeerInputs('none', 'flip');
    }

    function setQuickNominal(val) {
        state.nominalRaw = formatSignedLive(String(val), false);
        syncTotalFromNominalAdmin();
        render();
    }

    function toggleSearch(force) {
        state.searchOpen = typeof force === 'boolean' ? force : !state.searchOpen;
        render();
    }

    function onSearchFilter(q) {
        state.searchQuery = q;
        const html = buildLookupResultsHtml();
        document.querySelectorAll('[data-ppob-lookup-results]').forEach(el => {
            el.innerHTML = html;
        });
    }

    function pickLookupText(text) {
        state.targetText = text;
        state.searchOpen = false;
        render();
    }

    function pickLookupTrx(trxId) {
        const app = global.appState || {};
        const trx = (app.transactions || []).find(t => t && t.id === trxId);
        if (trx) {
            state.targetText = trx.ppob?.target || trx.description || '';
            const nom = trx.ppob?.nominal ?? trx.modal ?? trx.total ?? 0;
            const adm = trx.ppob?.admin ?? (Number(trx.total || 0) - Number(trx.modal || 0));
            if (nom > 0) state.nominalRaw = formatSignedLive(String(Math.round(nom)), false);
            state.adminRaw = formatSignedLive(String(Math.round(adm)), true);
            syncTotalFromNominalAdmin();
        }
        state.searchOpen = false;
        render();
    }

    function resetForm() {
        state.targetText = '';
        state.nominalRaw = '';
        state.adminRaw = '0';
        state.totalRaw = '';
        state.searchOpen = false;
        applyDefaultWalletsForTab(state.activeTab);
        render();
        if (typeof global.showToast === 'function') {
            global.showToast('Form PPOB & Transfer direset.', 'info');
        }
    }

    async function submit(shouldPrint) {
        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.transact', 'Transaksi PPOB & BRILink')) return;
        const app = global.appState;
        if (!app || !app.wallets) return;

        const { nominal, admin, totalAkhir } = getComputedValues();
        const fromId = state.fromWalletId;
        const toId = state.toWalletId;
        const target = state.targetText.trim() || '-';
        const tabMeta = getTabMeta(state.activeTab);

        if (nominal <= 0) {
            if (typeof global.showToast === 'function') global.showToast('Nominal Transaksi harus lebih dari 0!', 'error');
            document.getElementById('ppob-desk-nominal')?.focus();
            return;
        }
        if (global.AccountingStore && typeof global.AccountingStore.syncCoaWallets === 'function') {
            global.AccountingStore.ensureAccountingState();
        }
        const wallets = getWallets();
        if (!fromId || !toId || !wallets.some(w => w.id === fromId) || !wallets.some(w => w.id === toId)) {
            if (typeof global.showToast === 'function') global.showToast('Pilih akun Kas/Bank DARI dan KE terlebih dahulu!', 'error');
            return;
        }
        if (app.wallets[fromId] === undefined) app.wallets[fromId] = getWalletBalance(fromId);
        if (app.wallets[toId] === undefined) app.wallets[toId] = getWalletBalance(toId);
        if (state.activeTab === 'mutasi' && fromId === toId) {
            if (typeof global.showToast === 'function') global.showToast('Akun DARI dan KE harus berbeda untuk Mutasi internal!', 'error');
            return;
        }

        let fromDeduct = 0;
        let toAdd = 0;
        let laba = 0;

        if (state.activeTab === 'tarik') {
            // Tarik Tunai: Dompet DARI berkurang (Nominal + Admin), Dompet KE bertambah (Nominal), Laba = Math.abs(Admin)
            fromDeduct = nominal + admin;
            toAdd = nominal;
            laba = Math.abs(admin);
        } else if (state.activeTab === 'mutasi') {
            // Mutasi: Dompet DARI berkurang (Nominal + Math.max(0, Admin)), Dompet KE bertambah (Nominal), Laba = 0
            const transferFee = Math.max(0, admin);
            fromDeduct = nominal + transferFee;
            toAdd = nominal;
            laba = 0;
        } else {
            // Transfer / Pulsa / PLN: Dompet DARI berkurang (Nominal), Dompet KE bertambah (Nominal + Admin), Laba = Admin
            fromDeduct = nominal;
            toAdd = nominal + admin;
            laba = admin;
        }

        if (global.FifoEngine && typeof global.FifoEngine.assertPeriodOpen === 'function') {
            try {
                await global.FifoEngine.assertPeriodOpen(new Date().toISOString());
            } catch (err) {
                if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi sudah Tutup Buku.', 'error');
                return;
            }
        }

        if (typeof global.applySumberDanaMutasiSaldo === 'function') {
            if (!global.applySumberDanaMutasiSaldo(fromId, toId, fromDeduct, toAdd)) return;
        } else {
            if (fromDeduct > 0 && typeof global.confirmIfInsufficient === 'function') {
                if (!global.confirmIfInsufficient(fromId, fromDeduct)) return;
            }
            app.wallets[fromId] = (Number(app.wallets[fromId]) || 0) - fromDeduct;
            app.wallets[toId] = (Number(app.wallets[toId]) || 0) + toAdd;
        }

        const nowIso = new Date().toISOString();
        const fromName = getWalletMeta(fromId)?.name || fromId;
        const toName = getWalletMeta(toId)?.name || toId;
        let receiptTrx = null;

        if (state.activeTab === 'mutasi') {
            const mutId = typeof global.generateInvoiceId === 'function' ? global.generateInvoiceId('MTS') : `MTS-${Date.now()}`;
            const transferFee = Math.max(0, admin);
            if (!Array.isArray(app.fundTransfers)) app.fundTransfers = [];
            app.fundTransfers.unshift({
                id: mutId,
                date: nowIso,
                fromId,
                toId,
                from: fromName,
                to: toName,
                amount: nominal,
                adminFee: transferFee,
                note: target === '-' ? 'Mutasi Saldo Internal' : target,
                isPpobMutasi: true
            });
            if (transferFee > 0) {
                if (!Array.isArray(app.expenses)) app.expenses = [];
                app.expenses.unshift({
                    id: `${mutId}-FEE`,
                    date: nowIso,
                    category: 'Biaya Transfer Internal',
                    desc: `Biaya transfer mutasi ${fromName} -> ${toName}${target !== '-' ? ' (' + target + ')' : ''}`,
                    amount: transferFee,
                    wallet: fromId
                });
            }
            receiptTrx = {
                id: mutId,
                date: nowIso,
                module: 'MUTASI',
                description: `Mutasi ${fromName} -> ${toName} (${target})`,
                customer: target,
                modal: fromDeduct,
                total: totalAkhir,
                profit: 0,
                sourceWallet: fromId,
                paymentMethod: toId,
                ppob: {
                    isNewPpob: true,
                    mode: 'mutasi',
                    tabLabel: tabMeta.receiptTitle,
                    target,
                    nominal,
                    admin: transferFee,
                    totalAkhir: nominal + transferFee,
                    fromName,
                    toName
                },
                items: [{ name: `Mutasi (${fromName} -> ${toName})`, qty: 1, price: nominal }]
            };
        } else {
            const prefix = (state.activeTab === 'transfer' || state.activeTab === 'tarik') ? 'BRI' : 'PPB';
            const trxId = typeof global.generateInvoiceId === 'function' ? global.generateInvoiceId(prefix) : `${prefix}-${Date.now()}`;
            const trx = {
                id: trxId,
                date: nowIso,
                module: (state.activeTab === 'transfer' || state.activeTab === 'tarik') ? 'BRILINK' : 'PPOB',
                description: `${tabMeta.label} - ${target}`,
                customer: target !== '-' ? target : 'Pelanggan Umum',
                modal: fromDeduct,
                total: toAdd,
                profit: laba,
                paymentMethod: toId,
                sourceWallet: fromId,
                ppob: {
                    isNewPpob: true,
                    mode: state.activeTab,
                    tabLabel: tabMeta.receiptTitle,
                    provider: tabMeta.label,
                    target,
                    prodDesc: tabMeta.label,
                    nominal,
                    admin,
                    totalAkhir,
                    fromName,
                    toName
                },
                items: [{ name: `${tabMeta.label} (${target})`, qty: 1, price: totalAkhir }]
            };
            if (!Array.isArray(app.transactions)) app.transactions = [];
            app.transactions.unshift(trx);
            receiptTrx = trx;
        }

        state.targetText = '';
        state.nominalRaw = '';
        state.adminRaw = '0';
        state.totalRaw = '';
        state.searchOpen = false;

        if (typeof global.saveAppState === 'function') {
            await global.saveAppState();
        }
        render();

        if (shouldPrint && receiptTrx && typeof global.showReceiptModal === 'function') {
            global.showReceiptModal(receiptTrx);
        }
        if (typeof global.showToast === 'function') {
            global.showToast(`${tabMeta.label} (${receiptTrx.id}) berhasil disimpan!`, 'success');
        }
    }

    function reprintMutasi(mutId) {
        const app = global.appState || {};
        const f = (app.fundTransfers || []).find(x => x && x.id === mutId);
        if (!f || typeof global.showReceiptModal !== 'function') return;
        const nom = Number(f.amount) || 0;
        const adm = Number(f.adminFee) || 0;
        global.showReceiptModal({
            id: f.id,
            date: f.date,
            module: 'MUTASI',
            customer: f.note || '-',
            total: nom + adm,
            ppob: {
                isNewPpob: true,
                mode: 'mutasi',
                tabLabel: 'MUTASI SALDO',
                target: `${f.from} -> ${f.to}${f.note ? ' (' + f.note + ')' : ''}`,
                nominal: nom,
                admin: adm,
                totalAkhir: nom + adm
            }
        });
    }

    function buildThermalReceiptHtml(trx) {
        const st = global.appState?.settings || {};
        const p = trx.ppob || {};
        const tabName = p.tabLabel || (trx.module === 'BRILINK' ? 'BRILINK' : 'PPOB');
        const target = p.target || trx.description || '-';
        const nominal = p.nominal !== undefined ? Number(p.nominal) : (Number(trx.modal) || Number(trx.total) || 0);
        const admin = p.admin !== undefined ? Number(p.admin) : ((Number(trx.total) || 0) - nominal);
        const totalAkhir = p.totalAkhir !== undefined ? Number(p.totalAkhir) : (nominal + admin);

        return `
            <div style="width:58mm;max-width:100%;margin:0 auto;font-family:'Courier New',Courier,monospace;font-size:11px;line-height:1.35;color:#000;">
                <div class="text-center border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                    <div class="font-bold text-xs uppercase">${escHtml(st.storeName || 'DONET CELL')}</div>
                    ${st.storeAddress ? `<div class="text-[10px]">${escHtml(st.storeAddress)}</div>` : ''}
                    ${st.storePhone ? `<div class="text-[10px]">Telp: ${escHtml(st.storePhone)}</div>` : ''}
                </div>
                <div class="text-center font-bold text-[11px] tracking-wide border-b border-dashed border-slate-500 pb-1 mb-1.5 uppercase">
                    ${escHtml(tabName)}
                </div>
                <div class="text-[10px] space-y-0.5 border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                    <div class="flex justify-between gap-2"><span>No</span><span class="font-bold">${escHtml(trx.id)}</span></div>
                    <div class="flex justify-between gap-2"><span>Tgl</span><span>${new Date(trx.date).toLocaleString('id-ID')}</span></div>
                    <div>
                        <div class="text-slate-600">Tujuan / Ket:</div>
                        <div class="font-bold break-words">${escHtml(target)}</div>
                    </div>
                    ${p.ref ? `<div>Ref/SN: <b>${escHtml(p.ref)}</b></div>` : ''}
                </div>
                <div class="text-[11px] space-y-1 border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                    <div class="flex justify-between gap-2">
                        <span>Nominal</span>
                        <span class="font-bold">Rp ${fmtRp(nominal)}</span>
                    </div>
                    <div class="flex justify-between gap-2">
                        <span>Biaya Admin</span>
                        <span>Rp ${fmtRp(admin)}</span>
                    </div>
                </div>
                <div class="flex justify-between gap-2 font-bold text-xs border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                    <span>TOTAL AKHIR</span>
                    <span>Rp ${fmtRp(totalAkhir)}</span>
                </div>
                ${st.storeFooter ? `<div class="text-center text-[10px] text-slate-700">${escHtml(st.storeFooter)}</div>` : ''}
            </div>
        `;
    }

    function buildThermalReceiptLines(trx, cols = 32) {
        const st = global.appState?.settings || {};
        const p = trx.ppob || {};
        const tabName = p.tabLabel || (trx.module === 'BRILINK' ? 'BRILINK' : 'PPOB');
        const target = p.target || trx.description || '-';
        const nominal = p.nominal !== undefined ? Number(p.nominal) : (Number(trx.modal) || Number(trx.total) || 0);
        const admin = p.admin !== undefined ? Number(p.admin) : ((Number(trx.total) || 0) - nominal);
        const totalAkhir = p.totalAkhir !== undefined ? Number(p.totalAkhir) : (nominal + admin);
        const L = [];
        const dash = { t: '-'.repeat(cols) };
        const wrap = typeof global.btWrap === 'function' ? global.btWrap : (txt) => [String(txt || '')];
        const twoCol = typeof global.btTwoCol === 'function' ? global.btTwoCol : (l, r) => [`${l} ${r}`];
        const push = (txt, o = {}) => wrap(txt, cols).forEach(t => L.push({ t, ...o }));

        push(st.storeName || 'DONET CELL', { a: 'c', b: true });
        if (st.storeAddress) push(st.storeAddress, { a: 'c' });
        if (st.storePhone) push('Telp: ' + st.storePhone, { a: 'c' });
        L.push(dash);
        push(String(tabName).toUpperCase(), { a: 'c', b: true });
        L.push(dash);
        push('No : ' + trx.id);
        push('Tgl: ' + new Date(trx.date).toLocaleString('id-ID'));
        push('Tujuan/Ket: ' + target);
        if (p.ref) push('Ref/SN: ' + p.ref);
        L.push(dash);
        twoCol('Nominal', 'Rp ' + fmtRp(nominal), cols).forEach(t => L.push({ t }));
        twoCol('Biaya Admin', 'Rp ' + fmtRp(admin), cols).forEach(t => L.push({ t }));
        L.push(dash);
        twoCol('TOTAL AKHIR', 'Rp ' + fmtRp(totalAkhir), cols).forEach(t => L.push({ t, b: true }));
        L.push(dash);
        if (st.storeFooter) push(st.storeFooter, { a: 'c' });
        return L;
    }

    function applyOcr({ target, desc, provider, ref, amount, margin }) {
        const txtParts = [provider, target, desc, ref ? `Ref:${ref}` : ''].filter(Boolean);
        state.targetText = txtParts.join(' - ');
        if (Number(amount) > 0) state.nominalRaw = formatSignedLive(String(Math.round(Number(amount))), false);
        if (margin !== undefined && margin !== null) state.adminRaw = formatSignedLive(String(Math.round(Number(margin))), true);
        syncTotalFromNominalAdmin();
        render();
    }

    function getStateSnapshot() {
        return {
            initialized: true,
            activeTab: state.activeTab,
            fromWalletId: state.fromWalletId,
            toWalletId: state.toWalletId,
            targetText: state.targetText,
            nominalRaw: state.nominalRaw,
            adminRaw: state.adminRaw,
            totalRaw: state.totalRaw
        };
    }

    function restoreStateSnapshot(snap) {
        if (!snap || !snap.initialized) return false;
        state.activeTab = normalizeTabId(snap.activeTab);
        state.fromWalletId = snap.fromWalletId || state.fromWalletId;
        state.toWalletId = snap.toWalletId || state.toWalletId;
        state.targetText = snap.targetText || '';
        state.nominalRaw = snap.nominalRaw || '';
        state.adminRaw = snap.adminRaw ?? '0';
        if (snap.totalRaw !== undefined) {
            state.totalRaw = snap.totalRaw;
        } else {
            syncTotalFromNominalAdmin();
        }
        state.initialized = true;
        render();
        return true;
    }

    function isPpobViewActive() {
        const sec = document.getElementById('view-ppob');
        if (!sec || sec.classList.contains('hidden')) return false;
        const anyOpenModal = document.querySelector('#receipt-modal:not(.hidden), #print-choice-modal:not(.hidden), #ocr-scanner-modal:not(.hidden), #ipos-dialog-overlay:not(.hidden)');
        return !anyOpenModal;
    }

    document.addEventListener('keydown', (e) => {
        if (!global.isLoggedIn || !isPpobViewActive()) return;
        if (e.key === 'F12') {
            e.preventDefault();
            submit(true);
        } else if (e.key === 'Escape') {
            if (state.searchOpen) {
                e.preventDefault();
                toggleSearch(false);
            } else {
                e.preventDefault();
                resetForm();
            }
        }
    });

    function refresh() {
        const root = document.getElementById('view-ppob');
        const activeEl = document.activeElement;
        let focusId = '';
        let selStart = null;
        let selEnd = null;
        if (root && activeEl && root.contains(activeEl) && activeEl.id) {
            focusId = activeEl.id;
            try {
                if (typeof activeEl.selectionStart === 'number') {
                    selStart = activeEl.selectionStart;
                    selEnd = activeEl.selectionEnd;
                }
            } catch (_) {}
        }
        render();
        if (focusId) {
            const restored = document.getElementById(focusId);
            if (restored) {
                try {
                    restored.focus();
                    if (selStart !== null && typeof restored.setSelectionRange === 'function') {
                        restored.setSelectionRange(selStart, selEnd ?? selStart);
                    }
                } catch (_) {}
            }
        }
    }

    global.PpobTransferModule = {
        render,
        refresh,
        setTab,
        setWallet,
        swapWallets,
        onTargetInput,
        onNominalInput,
        onAdminInput,
        onTotalInput,
        flipAdminSign,
        setQuickNominal,
        toggleSearch,
        onSearchFilter,
        pickLookupText,
        pickLookupTrx,
        resetForm,
        submit,
        reprintMutasi,
        applyOcr,
        getStateSnapshot,
        restoreStateSnapshot,
        buildThermalReceiptHtml,
        buildThermalReceiptLines
    };
})(window);
