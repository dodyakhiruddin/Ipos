/**
 * TutupBukuBulanan - Manajemen Kunci Periode Bulanan (Accounting Periods)
 * Mengunci permanen (is_closed = true) seluruh input, edit, dan hapus transaksi
 * pada bulan yang sudah ditutup. Pembukaan kembali hanya diizinkan oleh role ADMIN.
 */
(function (global) {
    'use strict';

    const MONTH_NAMES = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    let selectedYear = new Date().getFullYear();
    let confirmPending = null; // { year, month, close: boolean }

    function isAdminUser() {
        const u = global.currentUser;
        if (!u) return false;
        const role = String(u.role || '').trim().toUpperCase();
        if (role === 'ADMIN' || role === 'SUPERADMIN' || role === 'OWNER') return true;
        if (typeof global.hasPermission === 'function' && global.hasPermission('settings.users')) return true;
        return false;
    }

    function getActiveUserLabel() {
        const u = global.currentUser;
        return (u && (u.username || u.rawUsername || u.name)) || 'ADMIN';
    }

    function formatIsoDateTime(iso) {
        if (!iso) return '-';
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return String(iso);
        return d.toLocaleString('id-ID', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function getMonthTransactionStats(year, month) {
        const app = global.appState || {};
        const prefix = `${year}-${String(month).padStart(2, '0')}`;
        const matchesMonth = (raw) => {
            if (!raw) return false;
            const d = typeof global.rptLocalDay === 'function' ? global.rptLocalDay(raw) : String(raw).slice(0, 10);
            return d.startsWith(prefix);
        };
        const beli = (app.purchaseRecords || []).filter(r => r && matchesMonth(r.date)).length;
        const jual = (app.transactions || []).filter(r => r && matchesMonth(r.date)).length;
        const rakit = (app.voucherProductions || []).filter(r => r && matchesMonth(r.date)).length;
        const stok = (app.stockIns || []).filter(r => r && matchesMonth(r.date)).length
            + (app.stockOuts || []).filter(r => r && matchesMonth(r.date)).length
            + (app.stockTransfers || []).filter(r => r && matchesMonth(r.date)).length
            + (app.stockOpnames || []).filter(r => r && matchesMonth(r.date)).length;
        const jurnal = (app.accountingJournals || []).filter(r => r && matchesMonth(r.date)).length;
        return { beli, jual, rakit, stok, jurnal, total: beli + jual + rakit + stok + jurnal };
    }

    function requestTogglePeriod(year, month, nextClosed) {
        if (!nextClosed && !isAdminUser()) {
            if (typeof global.showToast === 'function') {
                global.showToast('Hanya pengguna dengan peran ADMIN yang diizinkan membuka kembali periode Tutup Buku.', 'error');
            }
            return;
        }
        confirmPending = { year: Number(year), month: Number(month), close: Boolean(nextClosed) };
        if (global.AkuntansiModule && typeof global.AkuntansiModule.render === 'function') {
            global.AkuntansiModule.render();
        }
    }

    function cancelConfirm() {
        confirmPending = null;
        if (global.AkuntansiModule && typeof global.AkuntansiModule.render === 'function') {
            global.AkuntansiModule.render();
        }
    }

    async function applyConfirm() {
        if (!confirmPending) return;
        const { year, month, close } = confirmPending;
        if (!close && !isAdminUser()) {
            confirmPending = null;
            if (typeof global.showToast === 'function') {
                global.showToast('Akses ditolak: Hanya ADMIN yang dapat membuka periode tertutup.', 'error');
            }
            if (global.AkuntansiModule) global.AkuntansiModule.render();
            return;
        }

        if (!global.FifoEngine || typeof global.FifoEngine.setAccountingPeriodStatus !== 'function') {
            if (typeof global.showToast === 'function') {
                global.showToast('Mesin FIFO / Accounting Period belum tersedia.', 'error');
            }
            return;
        }

        try {
            await global.FifoEngine.setAccountingPeriodStatus(year, month, close, getActiveUserLabel());
            if (typeof global.bumpAppDataVersion === 'function') global.bumpAppDataVersion();
            if (typeof global.saveAppState === 'function') await global.saveAppState();
            confirmPending = null;
            const mName = MONTH_NAMES[month - 1] || `Bulan ${month}`;
            if (typeof global.showToast === 'function') {
                global.showToast(
                    close
                        ? `Periode ${mName} ${year} berhasil dikunci (Tutup Buku). Seluruh input/edit/hapus pada bulan tersebut dinonaktifkan.`
                        : `Periode ${mName} ${year} dibuka kembali oleh ${getActiveUserLabel()}.`,
                    close ? 'success' : 'info'
                );
            }
        } catch (err) {
            if (typeof global.showToast === 'function') {
                global.showToast(err?.message || 'Gagal memperbarui status Tutup Buku Bulanan.', 'error');
            }
        }
        if (global.AkuntansiModule && typeof global.AkuntansiModule.render === 'function') {
            global.AkuntansiModule.render();
        }
    }

    function setYear(yr) {
        const parsed = parseInt(yr, 10);
        if (parsed >= 2000 && parsed <= 2100) {
            selectedYear = parsed;
            confirmPending = null;
            if (global.AkuntansiModule && typeof global.AkuntansiModule.render === 'function') {
                global.AkuntansiModule.render();
            }
        }
    }

    function renderConfirmBanner(S) {
        if (!confirmPending) return '';
        const { year, month, close } = confirmPending;
        const mName = MONTH_NAMES[month - 1] || `Bulan ${month}`;
        const borderTone = close ? 'border-[#166534] bg-[#f0fdf4]' : 'border-[#b45309] bg-[#fffbeb]';
        const titleTone = close ? 'text-[#14532d]' : 'text-[#92400e]';
        return `
            <div class="border ${borderTone} px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 mb-2 rounded-[2px]">
                <div class="text-[11.5px]">
                    <div class="font-bold ${titleTone}">
                        ${close
                            ? `Konfirmasi Tutup Buku: ${S.esc(mName)} ${year}`
                            : `Konfirmasi Buka Kembali Periode (Admin): ${S.esc(mName)} ${year}`}
                    </div>
                    <div class="text-slate-700 mt-0.5">
                        ${close
                            ? 'Setelah ditutup, seluruh transaksi Pembelian, Penjualan, Perakitan, Persediaan, Opname, Kas, dan Jurnal pada bulan ini akan dikunci dari input, ubah, dan hapus.'
                            : 'Membuka kembali periode tertutup akan mengizinkan perubahan transaksi pada bulan tersebut. Pastikan Anda melakukan Hitung Ulang HPP setelah koreksi darurat selesai.'}
                    </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="AkuntansiTutupBukuBulanan.cancelConfirm()" class="ipos5-btn">Batal</button>
                    <button type="button" onclick="AkuntansiTutupBukuBulanan.applyConfirm()" class="ipos5-btn ${close ? 'ipos5-btn-primary' : '!bg-[#b45309] !border-[#92400e] !text-white'}">
                        ${close ? 'Ya, Kunci Bulan Ini' : 'Ya, Buka Kembali'}
                    </button>
                </div>
            </div>
        `;
    }

    function render() {
        const S = global.AccountingStore;
        const esc = S.esc;
        const now = new Date();
        const curYear = now.getFullYear();
        const curMonth = now.getMonth() + 1;
        const isAdmin = isAdminUser();

        const periods = (global.FifoEngine && typeof global.FifoEngine.getAccountingPeriods === 'function')
            ? global.FifoEngine.getAccountingPeriods()
            : (Array.isArray(global.appState?.accountingPeriods) ? global.appState.accountingPeriods : []);

        const yearSet = new Set([curYear - 2, curYear - 1, curYear, curYear + 1, selectedYear]);
        periods.forEach(p => { if (p && p.year) yearSet.add(Number(p.year)); });
        const years = [...yearSet].sort((a, b) => b - a);

        const periodMap = new Map();
        periods.forEach(p => {
            if (!p) return;
            const y = Number(p.year);
            const m = Number(p.month);
            if (y === selectedYear && m >= 1 && m <= 12) {
                periodMap.set(m, p);
            }
        });

        let closedCount = 0;
        const rowsHtml = MONTH_NAMES.map((mName, idx) => {
            const mNum = idx + 1;
            const rec = periodMap.get(mNum);
            const isClosed = Boolean(rec && rec.is_closed);
            if (isClosed) closedCount++;
            const stats = getMonthTransactionStats(selectedYear, mNum);
            const isCurrent = selectedYear === curYear && mNum === curMonth;

            const statusCell = isClosed
                ? '<span class="font-bold text-rose-700 font-mono">TERKUNCI (TUTUP BUKU)</span>'
                : '<span class="font-semibold text-[#166534] font-mono">TERBUKA</span>';

            let actionBtn = '';
            if (isClosed) {
                actionBtn = isAdmin
                    ? `<button type="button" onclick="AkuntansiTutupBukuBulanan.requestTogglePeriod(${selectedYear}, ${mNum}, false)" class="ipos5-btn text-[#92400e] border-[#d97706]">Buka Kembali (Admin)</button>`
                    : `<button type="button" disabled title="Hanya ADMIN yang dapat membuka kembali periode tutup buku" class="ipos5-btn opacity-45 cursor-not-allowed">Terkunci Permanen</button>`;
            } else {
                actionBtn = `<button type="button" onclick="AkuntansiTutupBukuBulanan.requestTogglePeriod(${selectedYear}, ${mNum}, true)" class="ipos5-btn ipos5-btn-primary">Tutup Buku Bulan</button>`;
            }

            return `
                <tr class="${isCurrent ? 'bg-[#f0fdf4]' : ''}">
                    <td class="text-center font-mono tabular-nums">${String(mNum).padStart(2, '0')}</td>
                    <td class="font-semibold text-slate-900">
                        ${esc(mName)} ${selectedYear}
                        ${isCurrent ? '<span class="ml-1.5 text-[10px] font-mono text-[#166534]">(Bulan Berjalan)</span>' : ''}
                    </td>
                    <td class="text-right font-mono tabular-nums">${stats.beli.toLocaleString('id-ID')}</td>
                    <td class="text-right font-mono tabular-nums">${stats.jual.toLocaleString('id-ID')}</td>
                    <td class="text-right font-mono tabular-nums">${(stats.rakit + stats.stok).toLocaleString('id-ID')}</td>
                    <td class="text-right font-mono tabular-nums">${stats.jurnal.toLocaleString('id-ID')}</td>
                    <td class="text-center">${statusCell}</td>
                    <td class="font-mono text-slate-700">${esc(rec?.closed_by || '-')}</td>
                    <td class="font-mono tabular-nums text-slate-600">${rec?.closed_at ? esc(formatIsoDateTime(rec.closed_at)) : '-'}</td>
                    <td class="text-center whitespace-nowrap">${actionBtn}</td>
                </tr>
            `;
        }).join('');

        return `
            <div class="ipos5-page-wrap">
                <div class="ipos5-toolbar">
                    <div class="ipos5-toolbar-left">
                        <span class="ipos5-page-title"><i class="fas fa-lock mr-1.5"></i>Tutup Buku Bulanan &amp; Kunci Periode Transaksi</span>
                    </div>
                    <div class="ipos5-toolbar-right">
                        <label for="tb-year-select" class="font-bold">Tahun Buku:</label>
                        <select id="tb-year-select" onchange="AkuntansiTutupBukuBulanan.setYear(this.value)" class="ipos5-select font-mono font-bold">
                            ${years.map(y => `<option value="${y}" ${y === selectedYear ? 'selected' : ''}>${y}</option>`).join('')}
                        </select>
                        <span class="font-mono text-[11px] text-slate-700 ml-2">Terkunci: <b class="text-rose-700">${closedCount}/12</b></span>
                    </div>
                </div>

                ${renderConfirmBanner(S)}

                <div class="border border-[#cbd5e1] bg-white px-3 py-2 text-[11px] text-slate-700 mb-2">
                    Aturan Audit Trail iPos 5: Bulan berstatus <b>TERKUNCI</b> menolak seluruh penambahan, pengeditan, maupun penghapusan faktur Pembelian, Penjualan, Perakitan, Stok Masuk/Keluar/Transfer, Opname, dan Jurnal Akuntansi. Pembukaan kembali hanya diizinkan untuk akun <b>ADMIN</b> pada keadaan koreksi darurat.
                </div>

                <div class="ipos5-table-box overflow-x-auto">
                    <table class="ipos5-table">
                        <thead>
                            <tr>
                                <th class="w-12 text-center">Bln</th>
                                <th class="text-left">Periode Bulan</th>
                                <th class="w-20 text-right">Beli</th>
                                <th class="w-20 text-right">Jual</th>
                                <th class="w-24 text-right">Rakit/Stok</th>
                                <th class="w-20 text-right">Jurnal</th>
                                <th class="w-44 text-center">Status Periode</th>
                                <th class="w-28 text-left">Oleh</th>
                                <th class="w-36 text-left">Waktu Kunci</th>
                                <th class="w-40 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            </div>
        `;
    }

    global.AkuntansiTutupBukuBulanan = {
        render,
        setYear,
        requestTogglePeriod,
        cancelConfirm,
        applyConfirm
    };
})(window);
