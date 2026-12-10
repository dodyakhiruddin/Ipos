/**
 * PpobTransferModule - Modul PPOB Ringkas (2 Sub-Menu)
 * 1. Jasa Transfer & PPOB (Tabel 5 kolom gaya Excel + Aksi, navigasi Enter, sinkron Akuntansi & Laba Rugi)
 * 2. Stock Opname Saldo (Membungkus fitur Opname Sumber Dana yang sudah ada)
 */
(function (global) {
    'use strict';

    const SERVICE_OPTIONS = [
        'Transfer Bank',
        'Tarik Tunai',
        'Topup E-Wallet',
        'Pulsa & Paket Data',
        'PLN (Token / Tagihan)',
        'BPJS / PDAM / Angsuran',
        'Jasa Lainnya'
    ];

    function toLocalIsoDay(val) {
        if (!val) {
            const d = new Date();
            const pad = n => String(n).padStart(2, '0');
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        }
        if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return val.trim();
        const d = new Date(val);
        if (isNaN(d.getTime())) return toLocalIsoDay('');
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }

    const state = {
        activeTab: 'jasa', // 'jasa' | 'opname_saldo'
        filterDate: toLocalIsoDay(''),
        draftRows: [], // [{ key, bankWalletId, serviceLabel, nominal, jasa, ref }]
        editCache: {}, // { [trxId]: { bankWalletId, serviceLabel, nominal, jasa } }
        pendingFocus: null, // { rowKey, col: 'bank'|'ket'|'nominal'|'jasa', selectAll?: boolean }
        deleteConfirmId: '',
        initialized: false
    };

    let draftSeq = 1;
    let isCommitting = false;

    function escHtml(v) {
        if (typeof global.esc === 'function') return global.esc(v);
        return String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function fmtRp(n) {
        const num = Math.round(Number(n) || 0);
        const absStr = Math.abs(num).toLocaleString('id-ID');
        return num < 0 ? `-${absStr}` : absStr;
    }

    function parseNum(val) {
        if (typeof val === 'number') return isFinite(val) ? Math.max(0, Math.round(val)) : 0;
        const digits = String(val ?? '').replace(/[^0-9]/g, '');
        if (!digits) return 0;
        const n = Number(digits);
        return isFinite(n) ? Math.max(0, Math.round(n)) : 0;
    }

    function fmtLiveDigits(val) {
        const digits = String(val ?? '').replace(/[^0-9]/g, '');
        if (!digits) return '';
        const cleaned = digits.replace(/^0+(?=\d)/, '');
        return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }

    function normalizeTabId(mode) {
        const s = String(mode || '').trim();
        if (s === 'opname_saldo' || s === 'opname_dana') return 'opname_saldo';
        return 'jasa';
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

    function getAllCashBankWallets() {
        if (global.AccountingStore && typeof global.AccountingStore.getCashBankWalletList === 'function') {
            return global.AccountingStore.getCashBankWalletList().filter(w => !isPhysicalAssetWallet(w));
        }
        if (typeof global.getSumberDanaWallets === 'function') {
            return global.getSumberDanaWallets().filter(w => !isPhysicalAssetWallet(w));
        }
        const app = global.appState || {};
        return (Array.isArray(app.walletList) ? app.walletList : []).filter(w => !isPhysicalAssetWallet(w));
    }

    function getBankEwalletOptions() {
        const all = getAllCashBankWallets();
        const bankAndServer = all.filter(w => w.type === 'BANK' || w.type === 'SERVER');
        return bankAndServer.length ? bankAndServer : all;
    }

    function getDefaultBankWalletId() {
        const opts = getBankEwalletOptions();
        return opts[0]?.id || '';
    }

    function getWalletLabel(walletId) {
        if (!walletId) return '-';
        const all = getAllCashBankWallets();
        const w = all.find(x => x.id === walletId || x.code === walletId);
        return w ? w.name : walletId;
    }

    function getDefaultKasContext() {
        const S = global.AccountingStore;
        const app = global.appState || {};
        if (S && typeof S.ensureAccountingState === 'function') S.ensureAccountingState();
        const cfg = S ? S.getAccountingSettings() : (app.accountingSettings || {});
        const kasCode = cfg.kasUtama || (S ? S.getFirstCashAccountCode(cfg) : '1-1100');
        const kasAcc = S ? S.getAccountByCode(kasCode) : null;
        let kasWalletId = '';
        if (kasAcc && S && typeof S.getWalletIdForCoa === 'function') {
            kasWalletId = S.getWalletIdForCoa(kasAcc);
        } else if (kasAcc?.linkedWalletId) {
            kasWalletId = kasAcc.linkedWalletId;
        } else {
            const tunai = getAllCashBankWallets().find(w => w.type === 'TUNAI');
            kasWalletId = tunai?.id || 'KAS_TOKO';
        }
        const revCode = cfg.pendapatanPpob || '4-2000';
        const revName = S ? S.getAccountName(revCode) : 'Pendapatan / Laba Jasa PPOB';
        const kasName = kasAcc ? kasAcc.name : 'Kas Tunai Laci Toko';
        return { kasCode, kasName, kasWalletId, revCode, revName };
    }

    function createBlankDraft(seed) {
        return {
            key: `draft-${draftSeq++}`,
            bankWalletId: (seed && seed.bankWalletId) || getDefaultBankWalletId(),
            serviceLabel: (seed && seed.serviceLabel) || SERVICE_OPTIONS[0],
            nominal: Number(seed?.nominal) || 0,
            jasa: Number(seed?.jasa) || 0,
            ref: String(seed?.ref || '')
        };
    }

    function ensureAtLeastOneDraft() {
        if (!Array.isArray(state.draftRows)) state.draftRows = [];
        if (state.draftRows.length === 0) {
            state.draftRows.push(createBlankDraft());
        }
    }

    function buildIsoForFilterDate(dateStr) {
        const day = toLocalIsoDay(dateStr);
        const now = new Date();
        const pad = n => String(n).padStart(2, '0');
        if (day === toLocalIsoDay(now)) return now.toISOString();
        const d = new Date(`${day}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`);
        return isNaN(d.getTime()) ? now.toISOString() : d.toISOString();
    }

    function getSavedRowsForDate(day) {
        const app = global.appState || {};
        const list = Array.isArray(app.transactions) ? app.transactions : [];
        const matched = list.filter(t => {
            if (!t || !t.id) return false;
            if (t.module !== 'PPOB' && t.module !== 'BRILINK') return false;
            if (toLocalIsoDay(t.date) !== day) return false;
            return true;
        });
        // Urutkan kronologis naik per tanggal agar nomor urut 1, 2, 3... stabil dari atas ke bawah
        return matched.slice().sort((a, b) => {
            const ta = Date.parse(a.date) || 0;
            const tb = Date.parse(b.date) || 0;
            if (ta !== tb) return ta - tb;
            return String(a.id).localeCompare(String(b.id));
        });
    }

    function buildRowModel(trx) {
        const isGrid = Boolean(trx.ppob && trx.ppob.isGridPpob);
        const cached = state.editCache[trx.id];
        if (isGrid) {
            const p = trx.ppob || {};
            const base = {
                rowKey: trx.id,
                isSaved: true,
                isLegacy: false,
                trx,
                bankWalletId: p.bankWalletId || trx.sourceWallet || getDefaultBankWalletId(),
                serviceLabel: p.serviceLabel || p.provider || SERVICE_OPTIONS[0],
                nominal: Math.max(0, Math.round(Number(p.nominal) || 0)),
                jasa: Math.max(0, Math.round(Number(p.jasa ?? trx.total) || 0)),
                ref: p.ref || ''
            };
            return cached ? { ...base, ...cached } : base;
        }
        const legNom = Math.max(0, Math.round(Number(trx.ppob?.nominal ?? trx.modal) || 0));
        const legJasa = Math.max(0, Math.round(Number(trx.profit ?? ((Number(trx.total) || 0) - (Number(trx.modal) || 0))) || 0));
        return {
            rowKey: trx.id,
            isSaved: true,
            isLegacy: true,
            trx,
            bankWalletId: trx.sourceWallet || trx.paymentMethod || '',
            serviceLabel: trx.ppob?.tabLabel || trx.ppob?.provider || trx.description || trx.module,
            nominal: legNom,
            jasa: legJasa,
            ref: trx.ppob?.ref || ''
        };
    }

    function getAllDisplayRows() {
        ensureAtLeastOneDraft();
        const savedTrxs = getSavedRowsForDate(state.filterDate);
        const savedModels = savedTrxs.map(buildRowModel);
        const draftModels = state.draftRows.map(d => ({
            rowKey: d.key,
            isSaved: false,
            isLegacy: false,
            draft: d,
            bankWalletId: d.bankWalletId || getDefaultBankWalletId(),
            serviceLabel: d.serviceLabel || SERVICE_OPTIONS[0],
            nominal: Math.max(0, Math.round(Number(d.nominal) || 0)),
            jasa: Math.max(0, Math.round(Number(d.jasa) || 0)),
            ref: d.ref || ''
        }));
        return [...savedModels, ...draftModels];
    }

    function computeTotals(rows) {
        return rows.reduce((acc, r) => {
            acc.nominal += Math.max(0, Math.round(Number(r.nominal) || 0));
            acc.jasa += Math.max(0, Math.round(Number(r.jasa) || 0));
            return acc;
        }, { nominal: 0, jasa: 0 });
    }

    function updateFooterTotalsDom() {
        const rows = getAllDisplayRows();
        const totals = computeTotals(rows);
        const nomEl = document.getElementById('ppob-foot-nominal');
        const jasaEl = document.getElementById('ppob-foot-jasa');
        if (nomEl) nomEl.textContent = `Rp ${fmtRp(totals.nominal)}`;
        if (jasaEl) jasaEl.textContent = `Rp ${fmtRp(totals.jasa)}`;
    }

    function setTab(mode, opts = {}) {
        const norm = normalizeTabId(mode);
        const prev = state.activeTab;
        state.activeTab = norm;
        state.initialized = true;
        if (!opts.skipGlobalSync && typeof global.openGlobalViewTab === 'function' && global.activeSubState?.ppob !== norm) {
            global.openGlobalViewTab('ppob', norm);
            return;
        }
        if (typeof global.activeSubState === 'object' && global.activeSubState) {
            global.activeSubState.ppob = norm;
        }
        if (prev !== norm && typeof global.renderDesktopRibbon === 'function') {
            global.renderDesktopRibbon();
        }
        render();
    }

    function setFilterDate(dateVal) {
        state.filterDate = toLocalIsoDay(dateVal);
        state.editCache = {};
        state.draftRows = [createBlankDraft()];
        render();
    }

    function getRowModelByKey(rowKey) {
        return getAllDisplayRows().find(r => r.rowKey === rowKey) || null;
    }

    function updateRowFieldLocal(rowKey, field, rawVal) {
        const draft = state.draftRows.find(d => d.key === rowKey);
        if (draft) {
            if (field === 'bank') draft.bankWalletId = String(rawVal || '');
            else if (field === 'ket') draft.serviceLabel = String(rawVal || SERVICE_OPTIONS[0]);
            else if (field === 'nominal') draft.nominal = parseNum(rawVal);
            else if (field === 'jasa') draft.jasa = parseNum(rawVal);
            updateFooterTotalsDom();
            return;
        }
        const saved = (global.appState?.transactions || []).find(t => t && t.id === rowKey);
        if (!saved || !saved.ppob?.isGridPpob) return;
        const p = saved.ppob || {};
        if (!state.editCache[rowKey]) {
            state.editCache[rowKey] = {
                bankWalletId: p.bankWalletId || saved.sourceWallet || getDefaultBankWalletId(),
                serviceLabel: p.serviceLabel || SERVICE_OPTIONS[0],
                nominal: Math.round(Number(p.nominal) || 0),
                jasa: Math.round(Number(p.jasa ?? saved.total) || 0)
            };
        }
        const c = state.editCache[rowKey];
        if (field === 'bank') c.bankWalletId = String(rawVal || '');
        else if (field === 'ket') c.serviceLabel = String(rawVal || SERVICE_OPTIONS[0]);
        else if (field === 'nominal') c.nominal = parseNum(rawVal);
        else if (field === 'jasa') c.jasa = parseNum(rawVal);
        updateFooterTotalsDom();
    }

    function onMoneyInput(el, rowKey, field) {
        const formatted = fmtLiveDigits(el.value);
        if (el.value !== formatted) {
            el.value = formatted;
        }
        updateRowFieldLocal(rowKey, field, formatted);
    }

    function onSelectChange(rowKey, field, value) {
        updateRowFieldLocal(rowKey, field, value);
        const saved = (global.appState?.transactions || []).find(t => t && t.id === rowKey);
        if (saved && saved.ppob?.isGridPpob) {
            state.pendingFocus = { rowKey, col: field };
            commitRow(rowKey);
        }
    }

    function assertPeriodOpenForDate(isoDate) {
        if (global.FifoEngine && typeof global.FifoEngine.assertPeriodOpen === 'function') {
            global.FifoEngine.assertPeriodOpen(isoDate, 'Transaksi Jasa PPOB');
        }
    }

    async function commitRow(rowKey, opts = {}) {
        if (isCommitting) return null;
        const model = getRowModelByKey(rowKey);
        if (!model || model.isLegacy) return null;

        const bankWalletId = model.bankWalletId || getDefaultBankWalletId();
        const bankName = getWalletLabel(bankWalletId);
        const serviceLabel = model.serviceLabel || SERVICE_OPTIONS[0];
        const nominal = Math.max(0, Math.round(Number(model.nominal) || 0));
        const jasa = Math.max(0, Math.round(Number(model.jasa) || 0));
        const app = global.appState;
        if (!app) return null;

        // Untuk baris draft baru
        if (!model.isSaved) {
            if (nominal === 0 && jasa === 0) {
                if (opts.appendRowAfter) {
                    const nextDraft = createBlankDraft({ bankWalletId });
                    state.draftRows.push(nextDraft);
                    state.pendingFocus = { rowKey: nextDraft.key, col: 'bank' };
                    render();
                }
                return null;
            }
            if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.transact', 'Mencatat Transaksi Jasa Transfer & PPOB')) {
                return null;
            }
            if (!bankWalletId) {
                if (typeof global.showToast === 'function') global.showToast('Tambahkan akun Bank / E-Wallet terlebih dahulu di Daftar Perkiraan.', 'error');
                return null;
            }
            const dateIso = buildIsoForFilterDate(state.filterDate);
            try {
                assertPeriodOpenForDate(dateIso);
            } catch (err) {
                if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
                return null;
            }

            isCommitting = true;
            try {
                const { kasWalletId } = getDefaultKasContext();
                if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};
                if (app.wallets[kasWalletId] === undefined) app.wallets[kasWalletId] = 0;

                const trxId = typeof global.generateInvoiceId === 'function' ? global.generateInvoiceId('PPB') : `PPB-${Date.now()}`;
                const activeUser = global.currentSessionUser?.username || 'ADMIN';
                const trx = {
                    id: trxId,
                    date: dateIso,
                    module: 'PPOB',
                    description: `${serviceLabel} - ${bankName}`,
                    customer: bankName,
                    modal: 0, // Nominal TIDAK memotong persediaan (1-1500), FIFO, maupun saldo fisik Bank/E-Wallet
                    total: jasa, // Nilai akuntansi & Laba Rugi berdasarkan Jasa (Rp)
                    profit: jasa,
                    paymentMethod: kasWalletId, // Debit Kas Tunai Laci Toko (1-1100)
                    sourceWallet: bankWalletId, // Catatan Bank/E-Wallet sumber layanan saja
                    cashier: activeUser,
                    ppob: {
                        isNewPpob: true,
                        isGridPpob: true,
                        mode: 'jasa',
                        tabLabel: 'JASA TRANSFER & PPOB',
                        bankWalletId,
                        bankName,
                        serviceLabel,
                        provider: serviceLabel,
                        target: bankName,
                        ref: model.ref || '',
                        nominal,
                        jasa,
                        totalAkhir: nominal + jasa
                    },
                    items: [{ name: `${serviceLabel} (${bankName})`, qty: 1, price: jasa }]
                };

                app.wallets[kasWalletId] = (Number(app.wallets[kasWalletId]) || 0) + jasa;
                if (!Array.isArray(app.transactions)) app.transactions = [];
                app.transactions.unshift(trx);

                // Hapus draft yang baru tersimpan; sisakan/tambahkan baris kosong baru jika diminta
                const dIdx = state.draftRows.findIndex(d => d.key === rowKey);
                if (dIdx >= 0) state.draftRows.splice(dIdx, 1);

                if (opts.appendRowAfter) {
                    const newDraft = createBlankDraft({ bankWalletId });
                    state.draftRows.push(newDraft);
                    state.pendingFocus = { rowKey: newDraft.key, col: 'bank' };
                } else if (state.draftRows.length === 0) {
                    const newDraft = createBlankDraft({ bankWalletId });
                    state.draftRows.push(newDraft);
                }

                if (typeof global.saveAppState === 'function') {
                    await global.saveAppState();
                } else {
                    render();
                }
                return trx;
            } finally {
                isCommitting = false;
            }
        }

        // Untuk baris yang sudah tersimpan (edit inline)
        const trx = model.trx;
        const p = trx.ppob || {};
        const oldBankId = p.bankWalletId || trx.sourceWallet || '';
        const oldService = p.serviceLabel || p.provider || '';
        const oldNominal = Math.round(Number(p.nominal) || 0);
        const oldJasa = Math.round(Number(p.jasa ?? trx.total) || 0);
        const changed = (bankWalletId !== oldBankId) || (serviceLabel !== oldService) || (nominal !== oldNominal) || (jasa !== oldJasa);

        if (!changed) {
            delete state.editCache[rowKey];
            if (opts.appendRowAfter) {
                const newDraft = createBlankDraft({ bankWalletId });
                state.draftRows.push(newDraft);
                state.pendingFocus = { rowKey: newDraft.key, col: 'bank' };
                render();
            } else if (opts.nextRowKey) {
                state.pendingFocus = { rowKey: opts.nextRowKey, col: 'bank' };
                render();
            }
            return trx;
        }

        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Mengubah transaksi Jasa Transfer & PPOB')) {
            delete state.editCache[rowKey];
            render();
            return null;
        }

        try {
            assertPeriodOpenForDate(trx.date);
        } catch (err) {
            if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
            delete state.editCache[rowKey];
            render();
            return null;
        }

        isCommitting = true;
        try {
            const { kasWalletId } = getDefaultKasContext();
            const oldKasId = trx.paymentMethod || kasWalletId;
            if (!app.wallets || typeof app.wallets !== 'object') app.wallets = {};
            if (app.wallets[oldKasId] === undefined) app.wallets[oldKasId] = 0;
            if (app.wallets[kasWalletId] === undefined) app.wallets[kasWalletId] = 0;

            // Rollback jasa lama -> terapkan jasa baru ke Kas Tunai Laci Toko
            app.wallets[oldKasId] = (Number(app.wallets[oldKasId]) || 0) - oldJasa;
            app.wallets[kasWalletId] = (Number(app.wallets[kasWalletId]) || 0) + jasa;

            trx.description = `${serviceLabel} - ${bankName}`;
            trx.customer = bankName;
            trx.modal = 0;
            trx.total = jasa;
            trx.profit = jasa;
            trx.paymentMethod = kasWalletId;
            trx.sourceWallet = bankWalletId;
            trx.ppob = {
                ...(trx.ppob || {}),
                isNewPpob: true,
                isGridPpob: true,
                mode: 'jasa',
                tabLabel: 'JASA TRANSFER & PPOB',
                bankWalletId,
                bankName,
                serviceLabel,
                provider: serviceLabel,
                target: bankName,
                nominal,
                jasa,
                totalAkhir: nominal + jasa
            };
            trx.items = [{ name: `${serviceLabel} (${bankName})`, qty: 1, price: jasa }];

            delete state.editCache[rowKey];
            if (opts.appendRowAfter) {
                const newDraft = createBlankDraft({ bankWalletId });
                state.draftRows.push(newDraft);
                state.pendingFocus = { rowKey: newDraft.key, col: 'bank' };
            } else if (opts.nextRowKey) {
                state.pendingFocus = { rowKey: opts.nextRowKey, col: 'bank' };
            }

            if (typeof global.saveAppState === 'function') {
                await global.saveAppState();
            } else {
                render();
            }
            if (typeof global.showToast === 'function') {
                global.showToast(`Baris ${trx.id} diperbarui & jurnal akuntansi disinkronkan.`, 'success');
            }
            return trx;
        } finally {
            isCommitting = false;
        }
    }

    function onRowFocusOut(ev, rowKey) {
        const rowEl = ev.currentTarget;
        if (!rowEl) return;
        const related = ev.relatedTarget;
        if (related && rowEl.contains(related)) return;
        // Jangan commit saat membuka modal hapus atau mengklik tombol Aksi (Cetak/Hapus menangani sendiri)
        if (related && related.closest && related.closest('[data-ppob-action]')) return;

        setTimeout(() => {
            if (isCommitting || state.deleteConfirmId) return;
            const active = document.activeElement;
            const stillRow = document.querySelector(`tr[data-ppob-row="${CSS.escape(rowKey)}"]`);
            if (stillRow && active && stillRow.contains(active)) return;
            const model = getRowModelByKey(rowKey);
            if (!model || model.isLegacy) return;
            if (!model.isSaved && model.nominal === 0 && model.jasa === 0) return;
            if (model.isSaved && !state.editCache[rowKey]) return;
            commitRow(rowKey);
        }, 20);
    }

    function focusCell(rowKey, col, selectAll = false) {
        const selector = `[data-ppob-row="${CSS.escape(rowKey)}"] [data-ppob-col="${col}"]`;
        const el = document.querySelector(selector);
        if (!el) return false;
        try {
            el.focus();
            if (selectAll && typeof el.select === 'function') el.select();
        } catch (_) {}
        return true;
    }

    function handleCellKeyDown(ev, rowKey, col) {
        if (ev.key !== 'Enter') return;
        ev.preventDefault();
        ev.stopPropagation();

        if (col === 'bank') {
            focusCell(rowKey, 'ket');
            return;
        }
        if (col === 'ket') {
            focusCell(rowKey, 'nominal', true);
            return;
        }
        if (col === 'nominal') {
            focusCell(rowKey, 'jasa', true);
            return;
        }
        if (col === 'jasa') {
            const rows = getAllDisplayRows().filter(r => !r.isLegacy);
            const idx = rows.findIndex(r => r.rowKey === rowKey);
            const isLast = idx === rows.length - 1;
            const nextRow = !isLast && idx >= 0 ? rows[idx + 1] : null;
            commitRow(rowKey, {
                appendRowAfter: isLast,
                nextRowKey: nextRow ? nextRow.rowKey : ''
            });
        }
    }

    async function addRow() {
        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.transact', 'Menambah baris Jasa Transfer & PPOB')) {
            return;
        }
        // Jika ada draft terakhir yang sudah terisi tapi belum ter-commit, simpan dulu
        const lastDraft = state.draftRows[state.draftRows.length - 1];
        if (lastDraft && (lastDraft.nominal > 0 || lastDraft.jasa > 0)) {
            await commitRow(lastDraft.key, { appendRowAfter: true });
            return;
        }
        const newDraft = createBlankDraft({ bankWalletId: lastDraft?.bankWalletId });
        state.draftRows.push(newDraft);
        state.pendingFocus = { rowKey: newDraft.key, col: 'bank' };
        render();
    }

    async function printRowReceipt(rowKey) {
        const model = getRowModelByKey(rowKey);
        if (!model) return;
        let trx = model.trx || null;
        if (!model.isSaved) {
            if (model.nominal === 0 && model.jasa === 0) {
                if (typeof global.showToast === 'function') {
                    global.showToast('Isi Nominal atau Jasa terlebih dahulu sebelum mencetak struk.', 'warning');
                }
                focusCell(rowKey, 'nominal', true);
                return;
            }
            trx = await commitRow(rowKey);
        } else if (state.editCache[rowKey]) {
            trx = await commitRow(rowKey);
        }
        if (trx && typeof global.showReceiptModal === 'function') {
            global.showReceiptModal(trx);
        }
    }

    function requestDeleteRow(rowKey) {
        const draftIdx = state.draftRows.findIndex(d => d.key === rowKey);
        if (draftIdx >= 0) {
            if (state.draftRows.length > 1) {
                state.draftRows.splice(draftIdx, 1);
            } else {
                state.draftRows[0] = createBlankDraft({ bankWalletId: state.draftRows[0].bankWalletId });
            }
            render();
            return;
        }
        const trx = (global.appState?.transactions || []).find(t => t && t.id === rowKey);
        if (!trx) return;
        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Menghapus transaksi Jasa Transfer & PPOB')) {
            return;
        }
        state.deleteConfirmId = rowKey;
        render();
    }

    function cancelDeleteRow() {
        state.deleteConfirmId = '';
        render();
    }

    async function confirmDeleteRow() {
        const id = state.deleteConfirmId;
        state.deleteConfirmId = '';
        if (!id) { render(); return; }

        const app = global.appState;
        if (!app || !Array.isArray(app.transactions)) { render(); return; }
        const idx = app.transactions.findIndex(t => t && t.id === id);
        if (idx < 0) { render(); return; }
        const trx = app.transactions[idx];

        try {
            assertPeriodOpenForDate(trx.date);
        } catch (err) {
            if (typeof global.showToast === 'function') global.showToast(err?.message || 'Periode akuntansi tertutup.', 'error');
            render();
            return;
        }

        if (typeof global.requirePermission === 'function' && !global.requirePermission('ppob.delete_edit', 'Menghapus transaksi Jasa Transfer & PPOB')) {
            render();
            return;
        }

        app.transactions.splice(idx, 1);
        delete state.editCache[id];

        if (typeof global.reverseTransactionEffects === 'function') {
            global.reverseTransactionEffects(trx);
        } else {
            const kasId = trx.paymentMethod || getDefaultKasContext().kasWalletId;
            if (app.wallets && kasId) {
                app.wallets[kasId] = (Number(app.wallets[kasId]) || 0) - (Number(trx.total) || 0);
            }
            if ((Number(trx.modal) || 0) !== 0 && trx.sourceWallet && app.wallets) {
                app.wallets[trx.sourceWallet] = (Number(app.wallets[trx.sourceWallet]) || 0) + (Number(trx.modal) || 0);
            }
        }

        if (typeof global.saveAppState === 'function') {
            await global.saveAppState();
        } else {
            render();
        }
        if (typeof global.showToast === 'function') {
            global.showToast(`Transaksi ${id} dihapus; jurnal & saldo kas otomatis disesuaikan.`, 'info');
        }
    }

    function renderDeleteModal() {
        if (!state.deleteConfirmId) return '';
        const trx = (global.appState?.transactions || []).find(t => t && t.id === state.deleteConfirmId);
        if (!trx) return '';
        const p = trx.ppob || {};
        const bankName = p.bankName || getWalletLabel(trx.sourceWallet);
        const ket = p.serviceLabel || trx.description || '-';
        const nom = p.nominal !== undefined ? Number(p.nominal) : (Number(trx.modal) || 0);
        const jasa = p.jasa !== undefined ? Number(p.jasa) : (Number(trx.total) || 0);

        return `
            <div class="fixed inset-0 z-[9995] bg-black/50 flex items-center justify-center p-4" onclick="if(event.target===this) PpobTransferModule.cancelDeleteRow()">
                <div class="bg-white border border-slate-300 rounded shadow-2xl w-full max-w-md overflow-hidden text-xs">
                    <div class="bg-[#18492b] text-white px-3.5 py-2.5 flex items-center justify-between">
                        <span class="font-bold flex items-center gap-2"><i class="fas fa-trash-alt text-amber-300"></i>Hapus Baris Transaksi PPOB</span>
                        <button type="button" onclick="PpobTransferModule.cancelDeleteRow()" class="text-white/80 hover:text-white font-bold text-base leading-none">&times;</button>
                    </div>
                    <div class="p-4 space-y-2.5 text-slate-700">
                        <p>Hapus transaksi <b>${escHtml(trx.id)}</b>? Jurnal akuntansi dan saldo Kas pada Laporan Laba Rugi &amp; Neraca akan otomatis dihapus/disesuaikan.</p>
                        <div class="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-1 text-[11px]">
                            <div class="flex justify-between"><span>Bank / E-Wallet:</span><b>${escHtml(bankName)}</b></div>
                            <div class="flex justify-between"><span>Keterangan:</span><b>${escHtml(ket)}</b></div>
                            <div class="flex justify-between"><span>Nominal:</span><span class="font-mono">Rp ${fmtRp(nom)}</span></div>
                            <div class="flex justify-between"><span>Jasa:</span><b class="font-mono text-emerald-700">Rp ${fmtRp(jasa)}</b></div>
                        </div>
                        <div class="flex justify-end gap-2 pt-2">
                            <button type="button" onclick="PpobTransferModule.cancelDeleteRow()" class="ipos-btn px-3 py-1.5 rounded font-semibold text-slate-700">Batal</button>
                            <button type="button" onclick="PpobTransferModule.confirmDeleteRow()" class="px-3.5 py-1.5 rounded font-bold bg-red-600 hover:bg-red-700 text-white">Ya, Hapus</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderMobileSwitcher() {
        const isJasa = state.activeTab === 'jasa';
        return `
            <div class="sm:hidden grid grid-cols-2 gap-1.5 mb-2 bg-[#18492b] p-1.5 rounded border border-[#133b22]">
                <button type="button" onclick="PpobTransferModule.setTab('jasa')"
                    class="px-2 py-2 rounded text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${isJasa ? 'bg-[#dcfce7] text-[#14532d]' : 'text-white/90 hover:bg-white/10'}">
                    <i class="fas fa-exchange-alt"></i>
                    <span>Jasa Transfer &amp; PPOB</span>
                </button>
                <button type="button" onclick="PpobTransferModule.setTab('opname_saldo')"
                    class="px-2 py-2 rounded text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${!isJasa ? 'bg-[#dcfce7] text-[#14532d]' : 'text-white/90 hover:bg-white/10'}">
                    <i class="fas fa-clipboard-check"></i>
                    <span>Stock Opname Saldo</span>
                </button>
            </div>
        `;
    }

    function renderJasaPage() {
        const wallets = getBankEwalletOptions();
        const allWallets = getAllCashBankWallets();
        const rows = getAllDisplayRows();
        const totals = computeTotals(rows);
        const kasCtx = getDefaultKasContext();
        const todayIso = toLocalIsoDay('');
        const isToday = state.filterDate === todayIso;

        const bodyHtml = rows.map((r, idx) => {
            const no = idx + 1;
            const safeKey = escHtml(r.rowKey);

            if (r.isLegacy) {
                return `
                    <tr data-ppob-row="${safeKey}" class="bg-amber-50/50 hover:bg-amber-50 text-[11.5px] border-b border-slate-200">
                        <td class="px-2 py-1.5 text-center font-mono text-slate-500 border-r border-slate-200">${no}</td>
                        <td class="px-2 py-1.5 text-slate-700 border-r border-slate-200">${escHtml(getWalletLabel(r.bankWalletId))} <span class="text-[10px] text-amber-700 font-semibold">(Riwayat Lama)</span></td>
                        <td class="px-2 py-1.5 text-slate-700 border-r border-slate-200">${escHtml(r.serviceLabel)}</td>
                        <td class="px-2 py-1.5 text-right font-mono tabular-nums text-slate-700 border-r border-slate-200">${fmtRp(r.nominal)}</td>
                        <td class="px-2 py-1.5 text-right font-mono tabular-nums font-bold text-emerald-700 border-r border-slate-200">${fmtRp(r.jasa)}</td>
                        <td class="px-1.5 py-1 text-center whitespace-nowrap">
                            <div class="inline-flex items-center gap-1">
                                <button type="button" data-ppob-action="print" onclick="PpobTransferModule.printRowReceipt('${safeKey}')" title="Cetak Struk"
                                    class="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-emerald-50 text-[#18492b]"><i class="fas fa-print"></i></button>
                                <button type="button" data-ppob-action="delete" onclick="PpobTransferModule.requestDeleteRow('${safeKey}')" title="Hapus Baris"
                                    class="px-2 py-1 rounded border border-red-200 bg-white hover:bg-red-50 text-red-600"><i class="fas fa-trash-alt"></i></button>
                            </div>
                        </td>
                    </tr>
                `;
            }

            // Pastikan opsi Bank/E-Wallet mencakup nilai tersimpan walau akun pernah diganti tipe
            const rowWallets = wallets.slice();
            if (r.bankWalletId && !rowWallets.some(w => w.id === r.bankWalletId)) {
                const extra = allWallets.find(w => w.id === r.bankWalletId);
                if (extra) rowWallets.push(extra);
                else rowWallets.push({ id: r.bankWalletId, code: '', name: r.trx?.ppob?.bankName || r.bankWalletId });
            }

            const bankOptionsHtml = rowWallets.length
                ? rowWallets.map(w => {
                    const label = w.code ? `${w.code} - ${w.name}` : w.name;
                    return `<option value="${escHtml(w.id)}" ${w.id === r.bankWalletId ? 'selected' : ''}>${escHtml(label)}</option>`;
                }).join('')
                : `<option value="">-- Belum ada akun Bank / E-Wallet --</option>`;

            const ketOptions = SERVICE_OPTIONS.includes(r.serviceLabel)
                ? SERVICE_OPTIONS
                : [r.serviceLabel, ...SERVICE_OPTIONS];
            const ketOptionsHtml = ketOptions.map(opt =>
                `<option value="${escHtml(opt)}" ${opt === r.serviceLabel ? 'selected' : ''}>${escHtml(opt)}</option>`
            ).join('');

            const nomText = r.nominal > 0 ? fmtLiveDigits(String(r.nominal)) : '';
            const jasaText = r.jasa > 0 ? fmtLiveDigits(String(r.jasa)) : '';
            const rowBg = r.isSaved ? 'bg-white hover:bg-emerald-50/40' : 'bg-sky-50/40 hover:bg-sky-50/70';

            return `
                <tr data-ppob-row="${safeKey}" onfocusout="PpobTransferModule.onRowFocusOut(event, '${safeKey}')"
                    class="${rowBg} border-b border-slate-200 transition-colors">
                    <td class="px-2 py-1 text-center font-mono text-[11px] font-semibold text-slate-600 border-r border-slate-200 select-none">
                        ${no}
                    </td>
                    <td class="p-0.5 border-r border-slate-200">
                        <select data-ppob-col="bank"
                            onchange="PpobTransferModule.onSelectChange('${safeKey}', 'bank', this.value)"
                            onkeydown="PpobTransferModule.handleCellKeyDown(event, '${safeKey}', 'bank')"
                            class="w-full h-8 px-2 text-[11.5px] bg-transparent border border-transparent focus:border-[#18492b] focus:bg-white rounded outline-none text-slate-800">
                            ${bankOptionsHtml}
                        </select>
                    </td>
                    <td class="p-0.5 border-r border-slate-200">
                        <select data-ppob-col="ket"
                            onchange="PpobTransferModule.onSelectChange('${safeKey}', 'ket', this.value)"
                            onkeydown="PpobTransferModule.handleCellKeyDown(event, '${safeKey}', 'ket')"
                            class="w-full h-8 px-2 text-[11.5px] bg-transparent border border-transparent focus:border-[#18492b] focus:bg-white rounded outline-none text-slate-800">
                            ${ketOptionsHtml}
                        </select>
                    </td>
                    <td class="p-0.5 border-r border-slate-200">
                        <input type="text" inputmode="numeric" data-ppob-col="nominal"
                            value="${escHtml(nomText)}" placeholder="0"
                            oninput="PpobTransferModule.onMoneyInput(this, '${safeKey}', 'nominal')"
                            onkeydown="PpobTransferModule.handleCellKeyDown(event, '${safeKey}', 'nominal')"
                            onfocus="this.select()"
                            class="w-full h-8 px-2.5 text-right font-mono tabular-nums text-[12px] bg-transparent border border-transparent focus:border-[#18492b] focus:bg-white rounded outline-none text-slate-800">
                    </td>
                    <td class="p-0.5 border-r border-slate-200">
                        <input type="text" inputmode="numeric" data-ppob-col="jasa"
                            value="${escHtml(jasaText)}" placeholder="0"
                            oninput="PpobTransferModule.onMoneyInput(this, '${safeKey}', 'jasa')"
                            onkeydown="PpobTransferModule.handleCellKeyDown(event, '${safeKey}', 'jasa')"
                            onfocus="this.select()"
                            class="w-full h-8 px-2.5 text-right font-mono tabular-nums text-[12px] font-bold bg-transparent border border-transparent focus:border-[#18492b] focus:bg-white rounded outline-none text-[#14532d]">
                    </td>
                    <td class="px-1.5 py-1 text-center whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                            <button type="button" data-ppob-action="print"
                                onclick="PpobTransferModule.printRowReceipt('${safeKey}')"
                                title="Cetak Struk 58mm"
                                class="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-emerald-50 text-[#18492b] text-[11px]">
                                <i class="fas fa-print"></i>
                            </button>
                            <button type="button" data-ppob-action="delete"
                                onclick="PpobTransferModule.requestDeleteRow('${safeKey}')"
                                title="Hapus Baris"
                                class="px-2 py-1 rounded border border-red-200 bg-white hover:bg-red-50 text-red-600 text-[11px]">
                                <i class="fas fa-trash-alt"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div class="bg-white border border-slate-300 rounded shadow-sm overflow-hidden">
                <!-- Toolbar Header -->
                <div class="bg-[#18492b] text-white px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                        <i class="fas fa-table text-amber-300"></i>
                        <div>
                            <h2 class="font-bold text-[13px] leading-tight">Jasa Transfer &amp; PPOB</h2>
                            <p class="text-[10.5px] text-emerald-100/90">
                                Jurnal Otomatis Jasa: Debit <b class="font-mono text-amber-200">${escHtml(kasCtx.kasCode)}</b> (${escHtml(kasCtx.kasName)}) &rarr; Kredit <b class="font-mono text-amber-200">${escHtml(kasCtx.revCode)}</b> (${escHtml(kasCtx.revName)})
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 text-[11.5px]">
                        <label class="flex items-center gap-1.5 bg-[#133b22] border border-emerald-700/60 rounded px-2 py-1">
                            <span class="text-emerald-100 font-semibold">Tanggal:</span>
                            <input type="date" id="ppob-filter-date" value="${escHtml(state.filterDate)}"
                                onchange="PpobTransferModule.setFilterDate(this.value)"
                                class="bg-white text-slate-900 rounded px-1.5 py-0.5 text-[11px] font-semibold outline-none">
                        </label>
                        ${!isToday ? `
                            <button type="button" onclick="PpobTransferModule.setFilterDate('${todayIso}')"
                                class="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white font-semibold border border-white/20">
                                Hari Ini
                            </button>
                        ` : ''}
                        <button type="button" onclick="PpobTransferModule.addRow()"
                            class="px-3 py-1.5 rounded bg-[#fbbf24] hover:bg-[#f59e0b] text-[#14532d] font-bold flex items-center gap-1.5 shadow-sm">
                            <i class="fas fa-plus"></i>
                            <span>Tambah Baris</span>
                        </button>
                    </div>
                </div>

                <!-- Tabel 5 Kolom Input + Aksi Gaya Excel -->
                <div class="overflow-x-auto">
                    <table class="w-full border-collapse min-w-[720px] text-left">
                        <thead>
                            <tr class="bg-[#e8f0eb] text-[#14532d] border-b border-slate-300 text-[11.5px] font-bold">
                                <th class="px-2 py-2 text-center w-12 border-r border-slate-300">No</th>
                                <th class="px-2.5 py-2 min-w-[200px] border-r border-slate-300">Bank / E-Wallet</th>
                                <th class="px-2.5 py-2 min-w-[180px] border-r border-slate-300">Keterangan</th>
                                <th class="px-2.5 py-2 text-right w-40 border-r border-slate-300">Nominal (Rp)</th>
                                <th class="px-2.5 py-2 text-right w-36 border-r border-slate-300">Jasa (Rp)</th>
                                <th class="px-2 py-2 text-center w-24">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bodyHtml}
                        </tbody>
                        <tfoot>
                            <tr class="bg-[#f1f5f9] border-t-2 border-slate-300 font-bold text-[12px] text-slate-900">
                                <td colspan="3" class="px-3 py-2 text-right border-r border-slate-300 uppercase tracking-wide text-[11px] text-slate-600">
                                    Total Transaksi (${escHtml(state.filterDate)})
                                </td>
                                <td id="ppob-foot-nominal" class="px-2.5 py-2 text-right font-mono tabular-nums border-r border-slate-300 text-slate-800">
                                    Rp ${fmtRp(totals.nominal)}
                                </td>
                                <td id="ppob-foot-jasa" class="px-2.5 py-2 text-right font-mono tabular-nums border-r border-slate-300 text-[#14532d]">
                                    Rp ${fmtRp(totals.jasa)}
                                </td>
                                <td class="px-2 py-2 text-center text-[10.5px] text-slate-500 font-normal">
                                    <span title="Tekan Enter untuk berpindah kolom">Enter &rarr;</span>
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                <div class="bg-slate-50 border-t border-slate-200 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-600">
                    <span><i class="fas fa-keyboard mr-1 text-[#18492b]"></i>Navigasi cepat: tekan <b>Enter</b> (Bank / E-Wallet &rarr; Keterangan &rarr; Nominal &rarr; Jasa &rarr; tambah baris baru otomatis).</span>
                    <span>Nominal hanya untuk catatan/struk; kontrol saldo fisik Bank/E-Wallet dikelola di <b>Stock Opname Saldo</b>.</span>
                </div>
            </div>
            ${renderDeleteModal()}
        `;
    }

    function renderOpnameSaldoPage() {
        if (global.AkuntansiModule && typeof global.AkuntansiModule.injectStyles === 'function') {
            global.AkuntansiModule.injectStyles();
        }
        if (global.AccountingStore && typeof global.AccountingStore.ensureAccountingState === 'function') {
            global.AccountingStore.ensureAccountingState();
        }
        if (global.AkuntansiOpnameDana && typeof global.AkuntansiOpnameDana.render === 'function') {
            return `<div class="ipos5-acc-root rounded border border-slate-300 overflow-hidden">${global.AkuntansiOpnameDana.render()}</div>`;
        }
        return `<div class="bg-white border border-slate-300 rounded p-4 text-xs text-red-700">Modul Stock Opname Saldo belum termuat.</div>`;
    }

    function render() {
        const root = document.getElementById('view-ppob');
        if (!root) return;
        state.initialized = true;

        if (state.activeTab === 'opname_saldo') {
            root.innerHTML = renderMobileSwitcher() + renderOpnameSaldoPage();
            return;
        }

        root.innerHTML = renderMobileSwitcher() + renderJasaPage();

        if (state.pendingFocus && state.pendingFocus.rowKey) {
            const pf = state.pendingFocus;
            state.pendingFocus = null;
            focusCell(pf.rowKey, pf.col || 'bank', pf.col === 'nominal' || pf.col === 'jasa');
        }
    }

    function refresh() {
        if (state.activeTab === 'opname_saldo') {
            render();
            return;
        }
        const root = document.getElementById('view-ppob');
        const activeEl = document.activeElement;
        let activeRowKey = '';
        let activeCol = '';
        let selStart = null;
        let selEnd = null;
        if (!state.pendingFocus && root && activeEl && root.contains(activeEl)) {
            const tr = activeEl.closest('tr[data-ppob-row]');
            if (tr) activeRowKey = tr.getAttribute('data-ppob-row') || '';
            activeCol = activeEl.getAttribute('data-ppob-col') || '';
            try {
                if (typeof activeEl.selectionStart === 'number') {
                    selStart = activeEl.selectionStart;
                    selEnd = activeEl.selectionEnd;
                }
            } catch (_) {}
        }
        render();
        if (activeRowKey && activeCol) {
            const restored = document.querySelector(`[data-ppob-row="${CSS.escape(activeRowKey)}"] [data-ppob-col="${activeCol}"]`);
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

    function buildThermalReceiptHtml(trx) {
        const st = global.appState?.settings || {};
        const p = trx.ppob || {};
        if (p.isGridPpob) {
            const serviceLabel = p.serviceLabel || trx.description || 'JASA TRANSFER & PPOB';
            const bankName = p.bankName || getWalletLabel(trx.sourceWallet);
            const nominal = Math.max(0, Number(p.nominal) || 0);
            const jasa = Math.max(0, Number(p.jasa ?? trx.total) || 0);
            const totalAkhir = nominal + jasa;
            return `
                <div style="width:58mm;max-width:100%;margin:0 auto;font-family:'Courier New',Courier,monospace;font-size:11px;line-height:1.35;color:#000;">
                    <div class="text-center border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                        <div class="font-bold text-xs uppercase">${escHtml(st.storeName || 'ERAPOS')}</div>
                        ${st.storeAddress ? `<div class="text-[10px]">${escHtml(st.storeAddress)}</div>` : ''}
                        ${st.storePhone ? `<div class="text-[10px]">Telp: ${escHtml(st.storePhone)}</div>` : ''}
                    </div>
                    <div class="text-center font-bold text-[11px] tracking-wide border-b border-dashed border-slate-500 pb-1 mb-1.5 uppercase">
                        ${escHtml(serviceLabel)}
                    </div>
                    <div class="text-[10px] space-y-0.5 border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                        <div class="flex justify-between gap-2"><span>No</span><span class="font-bold">${escHtml(trx.id)}</span></div>
                        <div class="flex justify-between gap-2"><span>Tgl</span><span>${new Date(trx.date).toLocaleString('id-ID')}</span></div>
                        <div class="flex justify-between gap-2"><span>Sumber</span><span class="font-bold text-right">${escHtml(bankName)}</span></div>
                        ${p.ref ? `<div class="flex justify-between gap-2"><span>Ref/SN</span><span class="font-bold">${escHtml(p.ref)}</span></div>` : ''}
                    </div>
                    <div class="text-[11px] space-y-1 border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                        <div class="flex justify-between gap-2">
                            <span>Nominal</span>
                            <span class="font-bold">Rp ${fmtRp(nominal)}</span>
                        </div>
                        <div class="flex justify-between gap-2">
                            <span>Biaya Jasa</span>
                            <span>Rp ${fmtRp(jasa)}</span>
                        </div>
                    </div>
                    <div class="flex justify-between gap-2 font-bold text-xs border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                        <span>TOTAL BAYAR</span>
                        <span>Rp ${fmtRp(totalAkhir)}</span>
                    </div>
                    ${st.storeFooter ? `<div class="text-center text-[10px] text-slate-700">${escHtml(st.storeFooter)}</div>` : ''}
                </div>
            `;
        }

        const tabName = p.tabLabel || (trx.module === 'BRILINK' ? 'BRILINK' : 'PPOB');
        const target = p.target || trx.description || '-';
        const nominal = p.nominal !== undefined ? Number(p.nominal) : (Number(trx.modal) || Number(trx.total) || 0);
        const admin = p.admin !== undefined ? Number(p.admin) : ((Number(trx.total) || 0) - nominal);
        const totalAkhir = p.totalAkhir !== undefined ? Number(p.totalAkhir) : (nominal + admin);

        return `
            <div style="width:58mm;max-width:100%;margin:0 auto;font-family:'Courier New',Courier,monospace;font-size:11px;line-height:1.35;color:#000;">
                <div class="text-center border-b border-dashed border-slate-500 pb-1.5 mb-1.5">
                    <div class="font-bold text-xs uppercase">${escHtml(st.storeName || 'ERAPOS')}</div>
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
        const L = [];
        const dash = { t: '-'.repeat(cols) };
        const wrap = typeof global.btWrap === 'function' ? global.btWrap : (txt) => [String(txt || '')];
        const twoCol = typeof global.btTwoCol === 'function' ? global.btTwoCol : (l, r) => [`${l} ${r}`];
        const push = (txt, o = {}) => wrap(txt, cols).forEach(t => L.push({ t, ...o }));

        if (p.isGridPpob) {
            const serviceLabel = p.serviceLabel || trx.description || 'JASA TRANSFER & PPOB';
            const bankName = p.bankName || getWalletLabel(trx.sourceWallet);
            const nominal = Math.max(0, Number(p.nominal) || 0);
            const jasa = Math.max(0, Number(p.jasa ?? trx.total) || 0);
            const totalAkhir = nominal + jasa;

            push(st.storeName || 'ERAPOS', { a: 'c', b: true });
            if (st.storeAddress) push(st.storeAddress, { a: 'c' });
            if (st.storePhone) push('Telp: ' + st.storePhone, { a: 'c' });
            L.push(dash);
            push(String(serviceLabel).toUpperCase(), { a: 'c', b: true });
            L.push(dash);
            push('No    : ' + trx.id);
            push('Tgl   : ' + new Date(trx.date).toLocaleString('id-ID'));
            push('Sumber: ' + bankName);
            if (p.ref) push('Ref/SN: ' + p.ref);
            L.push(dash);
            twoCol('Nominal', 'Rp ' + fmtRp(nominal), cols).forEach(t => L.push({ t }));
            twoCol('Biaya Jasa', 'Rp ' + fmtRp(jasa), cols).forEach(t => L.push({ t }));
            L.push(dash);
            twoCol('TOTAL BAYAR', 'Rp ' + fmtRp(totalAkhir), cols).forEach(t => L.push({ t, b: true }));
            L.push(dash);
            if (st.storeFooter) push(st.storeFooter, { a: 'c' });
            return L;
        }

        const tabName = p.tabLabel || (trx.module === 'BRILINK' ? 'BRILINK' : 'PPOB');
        const target = p.target || trx.description || '-';
        const nominal = p.nominal !== undefined ? Number(p.nominal) : (Number(trx.modal) || Number(trx.total) || 0);
        const admin = p.admin !== undefined ? Number(p.admin) : ((Number(trx.total) || 0) - nominal);
        const totalAkhir = p.totalAkhir !== undefined ? Number(p.totalAkhir) : (nominal + admin);

        push(st.storeName || 'ERAPOS', { a: 'c', b: true });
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

    function mapOcrServiceLabel(provider, desc) {
        const s = `${provider || ''} ${desc || ''}`.toLowerCase();
        if (s.includes('pln') || s.includes('token') || s.includes('listrik')) return 'PLN (Token / Tagihan)';
        if (s.includes('tarik')) return 'Tarik Tunai';
        if (s.includes('dana') || s.includes('ovo') || s.includes('gopay') || s.includes('shopee') || s.includes('linkaja') || s.includes('e-wallet')) return 'Topup E-Wallet';
        if (s.includes('bpjs') || s.includes('pdam') || s.includes('angsuran') || s.includes('cicilan')) return 'BPJS / PDAM / Angsuran';
        if (s.includes('pulsa') || s.includes('kuota') || s.includes('data') || s.includes('telkomsel') || s.includes('indosat') || s.includes('xl') || s.includes('axis') || s.includes('tri') || s.includes('smartfren')) return 'Pulsa & Paket Data';
        if (s.includes('transfer') || s.includes('bri') || s.includes('bca') || s.includes('bni') || s.includes('mandiri')) return 'Transfer Bank';
        return 'Jasa Lainnya';
    }

    function applyOcr({ target, desc, provider, ref, amount, margin }) {
        state.activeTab = 'jasa';
        ensureAtLeastOneDraft();
        let draft = state.draftRows.find(d => d.nominal === 0 && d.jasa === 0);
        if (!draft) {
            draft = createBlankDraft();
            state.draftRows.push(draft);
        }
        draft.serviceLabel = mapOcrServiceLabel(provider, desc);
        draft.nominal = Math.max(0, Math.round(Number(amount) || 0));
        draft.jasa = Math.max(0, Math.round(Number(margin) || 0));
        draft.ref = [ref, target].filter(Boolean).join(' - ');
        state.pendingFocus = { rowKey: draft.key, col: 'jasa', selectAll: true };
        render();
    }

    function getStateSnapshot() {
        return {
            initialized: true,
            activeTab: state.activeTab,
            filterDate: state.filterDate,
            draftRows: state.draftRows.map(d => ({ ...d }))
        };
    }

    function restoreStateSnapshot(snap) {
        if (!snap || !snap.initialized) return false;
        state.activeTab = normalizeTabId(snap.activeTab);
        state.filterDate = snap.filterDate ? toLocalIsoDay(snap.filterDate) : toLocalIsoDay('');
        state.draftRows = Array.isArray(snap.draftRows) && snap.draftRows.length
            ? snap.draftRows.map(d => ({ ...d }))
            : [createBlankDraft()];
        state.initialized = true;
        render();
        return true;
    }

    global.PpobTransferModule = {
        SERVICE_OPTIONS,
        render,
        refresh,
        setTab,
        setFilterDate,
        onMoneyInput,
        onSelectChange,
        onRowFocusOut,
        handleCellKeyDown,
        addRow,
        printRowReceipt,
        requestDeleteRow,
        cancelDeleteRow,
        confirmDeleteRow,
        applyOcr,
        getStateSnapshot,
        restoreStateSnapshot,
        buildThermalReceiptHtml,
        buildThermalReceiptLines
    };
})(window);
