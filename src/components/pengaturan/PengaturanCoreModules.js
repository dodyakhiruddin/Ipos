/**
 * PengaturanCoreModules - Renderer interaktif untuk modul konfigurasi & analisa sistem:
 * 1. Setting Nomor (Transaksi & Master TANPA SALES)
 * 2. Periode Transaksi
 * 3. Analisa Kesalahan Sistem (AKS) - Read-Only
 * 4. Daftar Modul Terbuka
 * 6. Pengaturan Umum
 * 7. Customer Display
 * 8. Tema (Theme Customizer)
 * 9. Informasi Sistem
 * 10. Log Aktivitas (Audit Trail)
 * 11. Panduan (User Guide)
 */
(function (global) {
    'use strict';

    const AUTO_CODES = ['', '[BLN]', '[THN]', '[BLNTHN]', '[CNT]', '[DEPT]', '-', '/'];

    function esc(v) {
        if (typeof global.esc === 'function') return global.esc(v);
        return String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function fmtNum(n) {
        return Number(n || 0).toLocaleString('id-ID');
    }

    function toast(msg, type = 'info') {
        if (typeof global.showToast === 'function') global.showToast(msg, type);
    }

    function closeSelf(subKey) {
        if (typeof global.closeGlobalTab === 'function') {
            global.closeGlobalTab('pengaturan-' + subKey);
        }
    }

    function shellWrap(subKey, iconCls, title, subtitle, bodyHtml, footerLeftHtml, footerRightHtml) {
        return `
            <div class="ipos5-pgt-root flex-1 min-h-0 flex flex-col h-full bg-[#F4F9F6] text-xs overflow-hidden">
                <div class="bg-[#144524] border-b border-[#0f341b] text-white px-4 py-2 flex items-center justify-between gap-3 shrink-0">
                    <div class="flex items-center gap-2 min-w-0">
                        <i class="fas ${iconCls} text-[#FACC15] text-sm shrink-0"></i>
                        <div class="min-w-0">
                            <div class="font-bold text-xs sm:text-sm truncate">${esc(title)}</div>
                            ${subtitle ? `<div class="text-[10.5px] text-emerald-100/80 truncate">${esc(subtitle)}</div>` : ''}
                        </div>
                    </div>
                </div>
                <div class="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3">
                    ${bodyHtml}
                </div>
                <div class="sticky bottom-0 z-10 bg-[#EBF3EE] border-t border-[#CBD5E1] px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div class="text-[11px] font-medium text-slate-600">${footerLeftHtml || ''}</div>
                    <div class="flex flex-wrap items-center gap-2">${footerRightHtml || ''}</div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // 1A. MODUL SETTING NOMOR (TRANSAKSI)
    // =========================================================================
    function renderNomorTransaksi() {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig().nomorTransaksi;
        const warehouses = (global.appState?.warehouses && global.appState.warehouses.length)
            ? global.appState.warehouses
            : [{ code: 'UTM', name: 'Gudang Utama' }];
        const curModul = cfg.modul || 'PENJUALAN';
        const modCfg = cfg.formats[curModul] || { segments: ['[DEPT]', 'JUA', '[BLNTHN]', '[CNT]', '', '', ''], digitCnt: 4, lastNo: 0 };
        const segs = Array.isArray(modCfg.segments) ? [...modCfg.segments] : ['', '', '', '', '', '', ''];
        while (segs.length < 7) segs.push('');

        const preview = S.formatNomorPreview(segs, modCfg.digitCnt, modCfg.lastNo, cfg.dept || 'UTM');

        const segInputs = segs.slice(0, 7).map((val, idx) => `
            <div class="flex flex-col gap-1 min-w-[82px] flex-1">
                <span class="text-[10px] font-semibold text-slate-500 text-center">Segmen ${idx + 1}</span>
                <input type="text" id="pgt-nt-seg-${idx}" value="${esc(val)}" oninput="PengaturanCoreModules.refreshNomorTrxPreview()"
                    list="pgt-nt-autocodes" placeholder="Kosong"
                    class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-center font-mono text-xs focus:border-[#144524]">
                <select onchange="document.getElementById('pgt-nt-seg-${idx}').value=this.value; PengaturanCoreModules.refreshNomorTrxPreview();"
                    class="w-full bg-slate-50 border border-slate-200 rounded px-1 py-0.5 text-[10px] text-slate-700">
                    <option value="">-- Kode --</option>
                    ${AUTO_CODES.filter(Boolean).map(c => `<option value="${esc(c)}" ${val === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
            </div>
        `).join('');

        const body = `
            <datalist id="pgt-nt-autocodes">
                <option value="[BLN]"></option>
                <option value="[THN]"></option>
                <option value="[BLNTHN]"></option>
                <option value="[CNT]"></option>
                <option value="[DEPT]"></option>
            </datalist>
            <div class="bg-white border border-slate-300 rounded p-3 sm:p-4 space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Dept / Gudang</label>
                        <select id="pgt-nt-dept" onchange="PengaturanCoreModules.refreshNomorTrxPreview()" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold">
                            ${warehouses.map(w => `<option value="${esc(w.code)}" ${cfg.dept === w.code ? 'selected' : ''}>${esc(w.code)} - ${esc(w.name)}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Modul Transaksi</label>
                        <select id="pgt-nt-modul" onchange="PengaturanCoreModules.onChangeNomorModul(this.value)" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold">
                            ${S.TRANSAKSI_MODULS.map(m => `<option value="${esc(m.id)}" ${curModul === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
                        </select>
                    </div>
                </div>

                <div>
                    <label class="block font-bold text-slate-700 mb-1.5">Format Nomor Transaksi (7 Kotak Segmen)</label>
                    <div class="flex flex-wrap gap-2 bg-slate-50 border border-slate-200 rounded p-2.5">
                        ${segInputs}
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div class="sm:col-span-2">
                        <label class="block font-bold text-slate-700 mb-1">Digit Cnt</label>
                        <input type="number" id="pgt-nt-digit" min="1" max="10" value="${esc(modCfg.digitCnt || 4)}" oninput="PengaturanCoreModules.refreshNomorTrxPreview()"
                            class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-right">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold text-slate-700 mb-1">No Terakhir</label>
                        <input type="number" id="pgt-nt-lastno" min="0" value="${esc(modCfg.lastNo || 0)}" oninput="PengaturanCoreModules.refreshNomorTrxPreview()"
                            class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-right">
                    </div>
                    <div class="sm:col-span-5">
                        <label class="block font-bold text-slate-700 mb-1">Contoh</label>
                        <input type="text" id="pgt-nt-preview" readonly value="${esc(preview)}"
                            class="w-full bg-emerald-50 border border-emerald-300 text-[#144524] font-bold rounded px-2.5 py-1.5 font-mono">
                    </div>
                    <div class="sm:col-span-2">
                        <button type="button" onclick="PengaturanCoreModules.saveNomorTransaksi()"
                            class="w-full bg-[#144524] hover:bg-[#0d3018] text-white border border-[#0f341b] rounded px-3 py-1.5 font-bold flex items-center justify-center gap-1.5">
                            <i class="fas fa-save text-[#FACC15]"></i> Simpan
                        </button>
                    </div>
                </div>

                <div class="border-t border-slate-200 pt-3 space-y-2">
                    <div class="font-bold text-slate-700">Auto Reset Nomor Transaksi</div>
                    <div class="flex flex-wrap gap-4">
                        <label class="inline-flex items-center gap-2 cursor-pointer">
                            <input type="radio" name="pgt-nt-reset" value="BULAN" ${cfg.autoReset !== 'TAHUN' ? 'checked' : ''}>
                            <span>Reset No Transaksi tiap ganti bulan</span>
                        </label>
                        <label class="inline-flex items-center gap-2 cursor-pointer">
                            <input type="radio" name="pgt-nt-reset" value="TAHUN" ${cfg.autoReset === 'TAHUN' ? 'checked' : ''}>
                            <span>Reset No Transaksi tiap ganti tahun</span>
                        </label>
                    </div>
                </div>

                <div class="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-[11px] text-amber-950">
                    <b>Keterangan Kode Otomatis :</b> [BLN] = Bulan 2 Digit, [THN] = Tahun 2 Digit, [BLNTHN] = Bulan dan Tahun 4 Digit, [CNT] = Count, [DEPT] = Dept./Gudang.
                </div>
            </div>
        `;

        const footerLeft = `<i class="fas fa-hashtag mr-1 text-[#144524]"></i> Penomoran Dokumen Otomatis per Departemen & Modul`;
        const footerRight = `
            <button type="button" onclick="PengaturanCoreModules.resetNomorTerakhir()" class="ipos-btn px-3 py-1.5 rounded font-semibold text-rose-700"><i class="fas fa-undo mr-1"></i> Reset No Terakhir</button>
            <button type="button" onclick="PengaturanCoreModules.buatSettingNomor()" class="ipos-btn px-3 py-1.5 rounded font-semibold text-[#144524]"><i class="fas fa-magic mr-1"></i> Buat Setting</button>
            <button type="button" onclick="PengaturanModule.close('nomor_transaksi')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
        `;
        return shellWrap('nomor_transaksi', 'fa-hashtag', 'Pengaturan Nomor (Transaksi)', 'Konfigurasi segmen format penomoran dokumen transaksi otomatis', body, footerLeft, footerRight);
    }

    function readNomorTrxForm() {
        const segs = [];
        for (let i = 0; i < 7; i++) {
            segs.push((document.getElementById(`pgt-nt-seg-${i}`)?.value || '').trim());
        }
        return {
            dept: document.getElementById('pgt-nt-dept')?.value || 'UTM',
            modul: document.getElementById('pgt-nt-modul')?.value || 'PENJUALAN',
            segments: segs,
            digitCnt: Math.max(1, Math.min(10, parseInt(document.getElementById('pgt-nt-digit')?.value, 10) || 4)),
            lastNo: Math.max(0, parseInt(document.getElementById('pgt-nt-lastno')?.value, 10) || 0),
            autoReset: document.querySelector('input[name="pgt-nt-reset"]:checked')?.value === 'TAHUN' ? 'TAHUN' : 'BULAN'
        };
    }

    function refreshNomorTrxPreview() {
        const f = readNomorTrxForm();
        const prevEl = document.getElementById('pgt-nt-preview');
        if (prevEl) {
            prevEl.value = global.PengaturanStore.formatNomorPreview(f.segments, f.digitCnt, f.lastNo, f.dept);
        }
    }

    function onChangeNomorModul(modulId) {
        const cfg = global.PengaturanStore.ensureConfig().nomorTransaksi;
        cfg.modul = modulId;
        global.PengaturanModule.renderPane('nomor_transaksi');
    }

    async function saveNomorTransaksi() {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig().nomorTransaksi;
        const f = readNomorTrxForm();
        cfg.dept = f.dept;
        cfg.modul = f.modul;
        cfg.autoReset = f.autoReset;
        cfg.formats[f.modul] = {
            segments: f.segments,
            digitCnt: f.digitCnt,
            lastNo: f.lastNo
        };
        S.addActivityLog('Setting Nomor Transaksi', 'Edit', `Menyimpan format nomor modul ${f.modul} (${S.formatNomorPreview(f.segments, f.digitCnt, f.lastNo, f.dept)}).`);
        await S.persist();
        toast(`Format nomor ${f.modul} berhasil disimpan.`, 'success');
    }

    async function resetNomorTerakhir() {
        const lastEl = document.getElementById('pgt-nt-lastno');
        if (lastEl) lastEl.value = '0';
        refreshNomorTrxPreview();
        await saveNomorTransaksi();
        toast('No Terakhir berhasil di-reset ke 0.', 'info');
    }

    function buatSettingNomor() {
        const S = global.PengaturanStore;
        const modul = document.getElementById('pgt-nt-modul')?.value || 'PENJUALAN';
        const def = S.TRANSAKSI_MODULS.find(m => m.id === modul)?.defSegments || ['[DEPT]', 'TRX', '[BLNTHN]', '[CNT]', '', '', ''];
        for (let i = 0; i < 7; i++) {
            const el = document.getElementById(`pgt-nt-seg-${i}`);
            if (el) el.value = def[i] || '';
        }
        const digEl = document.getElementById('pgt-nt-digit');
        if (digEl) digEl.value = '4';
        refreshNomorTrxPreview();
        toast('Template standar nomor transaksi diterapkan. Klik Simpan untuk menyimpan.', 'info');
    }

    // =========================================================================
    // 1B. MODUL SETTING NOMOR MASTER (TANPA SALES - HANYA SUPLIER & PELANGGAN)
    // =========================================================================
    function renderNomorMaster() {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig().nomorMaster;
        const sup = cfg.suplier || { segments: ['SP', '', '[CNT]'], digitCnt: 4, lastNo: 0 };
        const pel = cfg.pelanggan || { segments: ['PL', '', '[CNT]'], digitCnt: 4, lastNo: 0 };

        const renderRow = (prefix, label, data) => {
            const segs = Array.isArray(data.segments) ? [...data.segments] : ['', '', '[CNT]'];
            while (segs.length < 3) segs.push('');
            const prev = S.formatMasterPreview(segs, data.digitCnt, data.lastNo);
            return `
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end bg-slate-50 border border-slate-200 rounded p-3">
                    <div class="lg:col-span-2 font-bold text-slate-800 pb-1.5">${esc(label)}</div>
                    ${[0, 1, 2].map(i => `
                        <div class="lg:col-span-2">
                            <label class="block text-[10px] text-slate-500 mb-0.5">Segmen ${i + 1}</label>
                            <input type="text" id="pgt-nm-${prefix}-seg-${i}" value="${esc(segs[i])}" oninput="PengaturanCoreModules.refreshNomorMasterPreview()"
                                list="pgt-nm-codes" placeholder="Kosong"
                                class="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-center font-mono">
                        </div>
                    `).join('')}
                    <div class="lg:col-span-1">
                        <label class="block text-[10px] text-slate-500 mb-0.5">Digit Cnt</label>
                        <input type="number" id="pgt-nm-${prefix}-digit" min="1" max="10" value="${esc(data.digitCnt || 4)}" oninput="PengaturanCoreModules.refreshNomorMasterPreview()"
                            class="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-right font-mono">
                    </div>
                    <div class="lg:col-span-1">
                        <label class="block text-[10px] text-slate-500 mb-0.5">No Terakhir</label>
                        <input type="number" id="pgt-nm-${prefix}-last" min="0" value="${esc(data.lastNo || 0)}" oninput="PengaturanCoreModules.refreshNomorMasterPreview()"
                            class="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-right font-mono">
                    </div>
                    <div class="lg:col-span-2">
                        <label class="block text-[10px] text-slate-500 mb-0.5">Contoh</label>
                        <input type="text" id="pgt-nm-${prefix}-prev" readonly value="${esc(prev)}"
                            class="w-full bg-emerald-50 border border-emerald-300 text-[#144524] font-bold rounded px-2 py-1.5 font-mono text-center">
                    </div>
                </div>
            `;
        };

        const body = `
            <datalist id="pgt-nm-codes">
                <option value="[CNT]"></option>
            </datalist>
            <div class="bg-white border border-slate-300 rounded p-3 sm:p-4 space-y-3">
                <div class="font-bold text-slate-800 border-b border-slate-200 pb-1.5">Format Penomoran Data Master</div>
                ${renderRow('sup', 'Format No. Suplier :', sup)}
                ${renderRow('pel', 'Format No. Pelanggan :', pel)}
                <div id="pgt-nm-error" class="hidden bg-rose-50 border border-rose-300 text-rose-800 rounded px-3 py-2 text-[11px] font-semibold"></div>
                <div class="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-[11px] text-amber-950">
                    <b>Catatan :</b> Kode Otomatis : [CNT] = Count. Kode Sendiri : Bisa diketik sendiri. Format tidak boleh ada yang sama antara Suplier dan Pelanggan.
                </div>
            </div>
        `;
        const footerLeft = `<i class="fas fa-id-badge mr-1 text-[#144524]"></i> Penomoran Master Suplier &amp; Pelanggan`;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('nomor_master')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanCoreModules.saveNomorMaster()" class="bg-[#144524] hover:bg-[#0d3018] text-white border border-[#0f341b] px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-save text-[#FACC15] mr-1"></i> Simpan</button>
        `;
        return shellWrap('nomor_master', 'fa-id-badge', 'Pengaturan Nomor Master', 'Format kode otomatis untuk Data Suplier dan Data Pelanggan', body, footerLeft, footerRight);
    }

    function readMasterRow(prefix) {
        return {
            segments: [0, 1, 2].map(i => (document.getElementById(`pgt-nm-${prefix}-seg-${i}`)?.value || '').trim()),
            digitCnt: Math.max(1, Math.min(10, parseInt(document.getElementById(`pgt-nm-${prefix}-digit`)?.value, 10) || 4)),
            lastNo: Math.max(0, parseInt(document.getElementById(`pgt-nm-${prefix}-last`)?.value, 10) || 0)
        };
    }

    function refreshNomorMasterPreview() {
        const S = global.PengaturanStore;
        const sup = readMasterRow('sup');
        const pel = readMasterRow('pel');
        const pSup = S.formatMasterPreview(sup.segments, sup.digitCnt, sup.lastNo);
        const pPel = S.formatMasterPreview(pel.segments, pel.digitCnt, pel.lastNo);
        const elSup = document.getElementById('pgt-nm-sup-prev');
        const elPel = document.getElementById('pgt-nm-pel-prev');
        if (elSup) elSup.value = pSup;
        if (elPel) elPel.value = pPel;
        const err = document.getElementById('pgt-nm-error');
        if (err) {
            const same = sup.segments.join('|').toUpperCase() === pel.segments.join('|').toUpperCase() || (pSup && pSup === pPel);
            err.classList.toggle('hidden', !same);
            if (same) err.textContent = 'Format No. Suplier dan Format No. Pelanggan tidak boleh sama!';
        }
    }

    async function saveNomorMaster() {
        const S = global.PengaturanStore;
        const sup = readMasterRow('sup');
        const pel = readMasterRow('pel');
        const pSup = S.formatMasterPreview(sup.segments, sup.digitCnt, sup.lastNo);
        const pPel = S.formatMasterPreview(pel.segments, pel.digitCnt, pel.lastNo);
        if (sup.segments.join('|').toUpperCase() === pel.segments.join('|').toUpperCase() || (pSup && pSup === pPel)) {
            refreshNomorMasterPreview();
            toast('Format tidak boleh sama antara Suplier dan Pelanggan!', 'error');
            return;
        }
        const cfg = S.ensureConfig();
        cfg.nomorMaster.suplier = sup;
        cfg.nomorMaster.pelanggan = pel;
        S.addActivityLog('Setting Nomor Master', 'Edit', `Format Suplier: ${pSup}, Pelanggan: ${pPel}.`);
        await S.persist();
        toast('Pengaturan Nomor Master berhasil disimpan.', 'success');
    }

    // =========================================================================
    // 2. MODUL PERIODE TRANSAKSI
    // =========================================================================
    function renderPeriodeTransaksi() {
        const S = global.PengaturanStore;
        const p = S.ensureConfig().periode;
        const rangeText = S.computePeriodeRangeText(p);

        const monthOpts = (selected) => S.MONTHS_ID.map(m => `<option value="${esc(m)}" ${selected === m ? 'selected' : ''}>${esc(m)}</option>`).join('');

        const body = `
            <div class="bg-white border border-slate-300 rounded p-3 sm:p-4 space-y-3">
                <div class="font-bold text-[#144524] border-b border-slate-200 pb-1.5 text-xs sm:text-sm">Section 1 - Setting Akuntansi</div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Saldo Awal Periode Akuntansi sedang berjalan</label>
                        <select id="pgt-per-saldo-bulan" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            ${monthOpts(p.saldoAwalBulan)}
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Tahun Periode Akuntansi Sedang berjalan</label>
                        <input type="number" id="pgt-per-tahun" value="${esc(p.tahunBerjalan)}" oninput="PengaturanCoreModules.refreshPeriodeRange()"
                            class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Bulan Akhir Periode</label>
                        <select id="pgt-per-akhir" onchange="PengaturanCoreModules.refreshPeriodeRange()" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            ${monthOpts(p.bulanAkhir)}
                        </select>
                    </div>
                </div>
                <div class="bg-emerald-50 border border-emerald-200 rounded px-3 py-2 flex items-center gap-2">
                    <i class="fas fa-calendar-check text-[#144524]"></i>
                    <span>Rentang Periode Aktif Otomatis : <b id="pgt-per-range" class="font-mono text-[#144524]">${esc(rangeText)}</b></span>
                </div>
            </div>

            <div class="bg-white border border-slate-300 rounded p-3 sm:p-4 space-y-3">
                <div class="font-bold text-[#144524] border-b border-slate-200 pb-1.5 text-xs sm:text-sm">Section 2 - Setting Periode mulai menggunakan program</div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Bulan Mulai Akuntansi</label>
                        <select id="pgt-per-mulai-bulan" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            ${monthOpts(p.mulaiBulan)}
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Tahun Mulai Akuntansi</label>
                        <input type="number" id="pgt-per-mulai-tahun" value="${esc(p.mulaiTahun)}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                </div>
            </div>
        `;
        const footerLeft = `<i class="fas fa-calendar-alt mr-1 text-[#144524]"></i> Pengaturan Periode Akuntansi &amp; Transaksi`;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('periode_transaksi')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanCoreModules.savePeriodeTransaksi()" class="bg-[#144524] hover:bg-[#0d3018] text-white border border-[#0f341b] px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-save text-[#FACC15] mr-1"></i> Simpan</button>
        `;
        return shellWrap('periode_transaksi', 'fa-calendar-alt', 'Periode Transaksi (Pengaturan Periode Akuntansi)', 'Mengatur tahun buku aktif dan bulan mulai penggunaan program', body, footerLeft, footerRight);
    }

    function refreshPeriodeRange() {
        const tahunBerjalan = parseInt(document.getElementById('pgt-per-tahun')?.value, 10) || new Date().getFullYear();
        const bulanAkhir = document.getElementById('pgt-per-akhir')?.value || 'Desember';
        const el = document.getElementById('pgt-per-range');
        if (el) el.textContent = global.PengaturanStore.computePeriodeRangeText({ tahunBerjalan, bulanAkhir });
    }

    async function savePeriodeTransaksi() {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig();
        cfg.periode = {
            saldoAwalBulan: document.getElementById('pgt-per-saldo-bulan')?.value || 'Maret',
            tahunBerjalan: parseInt(document.getElementById('pgt-per-tahun')?.value, 10) || 2026,
            bulanAkhir: document.getElementById('pgt-per-akhir')?.value || 'Desember',
            mulaiBulan: document.getElementById('pgt-per-mulai-bulan')?.value || 'Januari',
            mulaiTahun: parseInt(document.getElementById('pgt-per-mulai-tahun')?.value, 10) || 2026
        };
        S.addActivityLog('Periode Transaksi', 'Edit', `Periode aktif: ${S.computePeriodeRangeText(cfg.periode)}.`);
        await S.persist();
        toast('Pengaturan Periode Transaksi berhasil disimpan.', 'success');
    }

    // =========================================================================
    // 3. MODUL ANALISA KESALAHAN SISTEM (AKS - READ ONLY)
    // =========================================================================
    let _aksState = { search: '', selectedCode: '', includeDemo: true, rows: [], isDemoFallback: false };

    function renderAnalisaSistem() {
        const S = global.PengaturanStore;
        const scan = S.scanSystemDiscrepancies(_aksState.includeDemo);
        _aksState.rows = scan.rows;
        _aksState.isDemoFallback = scan.isDemoFallback;

        const q = (_aksState.search || '').trim().toLowerCase();
        const filtered = _aksState.rows.filter(r => !q || String(r.code).toLowerCase().includes(q) || String(r.name).toLowerCase().includes(q));
        if (!_aksState.selectedCode && filtered.length > 0) {
            _aksState.selectedCode = filtered[0].code;
        }
        const selectedItem = filtered.find(r => r.code === _aksState.selectedCode) || filtered[0] || null;
        const historyRows = selectedItem ? (selectedItem.history || []) : [];

        const topRowsHtml = filtered.map(r => {
            const isSel = selectedItem && r.code === selectedItem.code;
            const diff = (Number(r.itemStock) || 0) - (Number(r.systemStock) || 0);
            return `
                <tr onclick="PengaturanCoreModules.selectAksItem('${esc(r.code).replace(/'/g, "\\'")}')" class="cursor-pointer ${isSel ? 'bg-amber-100/80 font-semibold' : ''}">
                    <td class="font-mono font-bold text-[#144524]">${esc(r.code)}</td>
                    <td>${esc(r.name)}</td>
                    <td class="text-center font-mono">${esc(r.office)}</td>
                    <td class="text-right font-mono">${fmtNum(r.itemStock)}</td>
                    <td class="text-right font-mono font-bold ${r.systemStock < 0 || diff !== 0 ? 'text-rose-700' : 'text-slate-800'}">${fmtNum(r.systemStock)}</td>
                </tr>
            `;
        }).join('') || `<tr><td colspan="5" class="text-center py-4 text-slate-500">Tidak ada item selisih yang cocok dengan filter pencarian.</td></tr>`;

        const bottomRowsHtml = historyRows.map(h => `
            <tr>
                <td class="font-mono">${esc(h.noTrx)}</td>
                <td class="font-mono text-center">${esc(h.date)}</td>
                <td class="text-center font-mono">${esc(h.office)}</td>
                <td>${esc(h.type)}</td>
                <td class="text-right font-mono">${fmtNum(h.basePrice)}</td>
                <td class="text-center">${esc(h.unit)}</td>
                <td class="text-right font-mono">${fmtNum(h.inQty)}</td>
                <td class="text-right font-mono">${fmtNum(h.outQty)}</td>
                <td class="text-right font-mono">${fmtNum(h.rIn)}</td>
                <td class="text-right font-mono">${fmtNum(h.rOut)}</td>
                <td class="text-right font-mono">${fmtNum(h.transfer)}</td>
                <td class="text-right font-mono font-bold ${h.sisa < 0 ? 'text-rose-700' : ''}">${fmtNum(h.sisa)}</td>
            </tr>
        `).join('') || `<tr><td colspan="12" class="text-center py-4 text-slate-500">Pilih baris pada tabel atas untuk melihat detail kartu stok / transaksi item.</td></tr>`;

        const body = `
            <div class="bg-white border border-slate-300 rounded p-3 flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                    <label class="font-bold text-slate-700">Kode Item :</label>
                    <input type="text" id="pgt-aks-search" value="${esc(_aksState.search)}" onkeydown="if(event.key==='Enter') PengaturanCoreModules.searchAks()"
                        placeholder="Cari Kode / Nama Item..." class="w-56 bg-white border border-slate-300 rounded px-2.5 py-1 font-mono">
                    <button type="button" onclick="PengaturanCoreModules.searchAks()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-3 py-1 rounded font-bold">
                        <i class="fas fa-search text-[#FACC15] mr-1"></i> Cari
                    </button>
                    ${_aksState.isDemoFallback ? `<span class="text-[11px] text-amber-700 font-medium">(Menampilkan contoh simulasi interaktif karena data aktif bersih)</span>` : ''}
                </div>
                <div class="font-bold text-rose-700 font-mono text-xs">
                    Total yang tidak sama : <span class="text-sm">${filtered.length}</span>
                </div>
            </div>

            <div class="bg-amber-50 border border-amber-300 text-amber-900 rounded px-3 py-2 text-[11px] leading-relaxed">
                <i class="fas fa-tools mr-1"></i>
                <b>Perhatian :</b> Analisa Kesalahan Sistem (AKS) menyusun ulang seluruh mutasi masuk &amp; keluar per <b>(Item, Gudang)</b> secara kronologis hingga presisi detik (<b>YYYY-MM-DD HH:mm:ss</b>), memetakan ulang ikatan batch sesuai metode HPP item (<b>FIFO / LIFO / AVG</b>), menghitung ulang HPP penjualan, serta menyinkronkan <b>Jml Terima</b> pada Pesanan (SO/PO).
            </div>

            <div class="bg-white border border-slate-300 rounded overflow-hidden">
                <div class="bg-[#EBF3EE] border-b border-slate-300 px-3 py-1.5 font-bold text-[#144524]">Daftar Item Selisih</div>
                <div class="max-h-48 overflow-auto">
                    <table class="w-full table-grid border-collapse">
                        <thead>
                            <tr>
                                <th class="text-left">Kode Item</th>
                                <th class="text-left">Nama Item</th>
                                <th class="text-center">Kantor</th>
                                <th class="text-right">Stok Daftar Item</th>
                                <th class="text-right">Stok Sistem</th>
                            </tr>
                        </thead>
                        <tbody>${topRowsHtml}</tbody>
                    </table>
                </div>
            </div>

            <div class="bg-white border border-slate-300 rounded overflow-hidden">
                <div class="bg-[#EBF3EE] border-b border-slate-300 px-3 py-1.5 font-bold text-[#144524] flex items-center justify-between">
                    <span>Detail Kartu Stok / Transaksi Item ${selectedItem ? `— ${esc(selectedItem.code)} (${esc(selectedItem.name)})` : ''}</span>
                    <span class="font-normal text-[11px] text-slate-600">${historyRows.length} baris transaksi</span>
                </div>
                <div class="max-h-56 overflow-auto">
                    <table class="w-full table-grid border-collapse">
                        <thead>
                            <tr>
                                <th class="text-left">No Transaksi</th>
                                <th class="text-center">Tanggal</th>
                                <th class="text-center">Kantor</th>
                                <th class="text-left">Tipe</th>
                                <th class="text-right">Harga Dasar</th>
                                <th class="text-center">Satuan</th>
                                <th class="text-right">Masuk</th>
                                <th class="text-right">Keluar</th>
                                <th class="text-right">R Masuk</th>
                                <th class="text-right">R Keluar</th>
                                <th class="text-right">Transfer</th>
                                <th class="text-right">Sisa</th>
                            </tr>
                        </thead>
                        <tbody>${bottomRowsHtml}</tbody>
                    </table>
                </div>
            </div>
        `;

        const footerLeft = `<i class="fas fa-shield-alt mr-1 text-[#144524]"></i> Mesin FIFO/LIFO/AVG Ketat (Anti-Minus Mutlak Aktif)`;
        const footerRight = `
            <button type="button" onclick="PengaturanCoreModules.openKartuStokFromAks()" class="ipos-btn px-3 py-1.5 rounded font-semibold"><i class="fas fa-clipboard-list mr-1 text-[#144524]"></i> Kartu Stok</button>
            <button type="button" id="pgt-aks-run-btn" onclick="PengaturanCoreModules.runAksAnalisa()" ${_aksRunning ? 'disabled' : ''} class="bg-[#144524] hover:bg-[#0d3018] disabled:opacity-60 text-white px-3 py-1.5 rounded font-bold"><i class="fas ${_aksRunning ? 'fa-spinner fa-spin' : 'fa-sync'} mr-1 text-[#FACC15]"></i> ${_aksRunning ? 'Memproses...' : 'Proses Analisa'}</button>
            <button type="button" onclick="PengaturanModule.open('modul_terbuka')" class="ipos-btn px-3 py-1.5 rounded font-semibold"><i class="fas fa-window-restore mr-1 text-[#144524]"></i> Daftar Modul Terbuka</button>
            <button type="button" onclick="PengaturanModule.close('analisa_sistem')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
        `;
        return shellWrap('analisa_sistem', 'fa-exclamation-triangle', 'Analisa Kesalahan Sistem (AKS)', 'Rekalkulasi kronologis batch FIFO/LIFO/AVG, HPP riil, dan saldo Jml Terima pesanan (SO/PO)', body, footerLeft, footerRight);
    }

    let _aksRunning = false;

    function searchAks() {
        _aksState.search = document.getElementById('pgt-aks-search')?.value || '';
        _aksState.selectedCode = '';
        global.PengaturanModule.renderPane('analisa_sistem');
    }

    function selectAksItem(code) {
        _aksState.selectedCode = code;
        global.PengaturanModule.renderPane('analisa_sistem');
    }

    function recalcOrdersReceivedQtyForAks() {
        const app = global.appState;
        if (!app) return 0;
        let updatedCount = 0;

        const normKey = (v) => String(v || '').trim().toUpperCase();
        const getLineQty = (ln) => Math.max(0, Number(ln?.qty) || 0);

        const poList = Array.isArray(app.purchaseOrders) ? app.purchaseOrders : [];
        const buyList = Array.isArray(app.purchaseRecords) ? app.purchaseRecords : [];
        poList.forEach(po => {
            if (!po || !po.id || normKey(po.status) === 'BATAL') return;
            const poIdUp = normKey(po.id);
            const receivedMap = new Map();
            buyList.forEach(b => {
                if (!b || normKey(b.poRef) !== poIdUp) return;
                (Array.isArray(b.items) ? b.items : []).forEach(ln => {
                    const ck = normKey(ln?.code);
                    if (!ck) return;
                    receivedMap.set(ck, (receivedMap.get(ck) || 0) + getLineQty(ln));
                });
            });
            const lines = Array.isArray(po.items) ? po.items : [];
            let allDone = lines.length > 0;
            let anyDone = false;
            let changed = false;
            lines.forEach(ln => {
                const ck = normKey(ln?.code);
                const ordered = getLineQty(ln);
                const rec = Math.min(ordered || Infinity, receivedMap.get(ck) || 0);
                if (Number(ln.receivedQty) !== rec || Number(ln.qtyTerproses) !== rec) changed = true;
                ln.receivedQty = rec;
                ln.qtyTerproses = rec;
                if (rec > 0) anyDone = true;
                if (ordered > 0 && rec < ordered) allDone = false;
            });
            const nextStatus = allDone ? 'SELESAI' : (anyDone ? 'TERPROSES SEBAGIAN' : 'TERBUKA');
            if (normKey(po.status) !== nextStatus) {
                po.status = nextStatus;
                changed = true;
            }
            if (changed) updatedCount++;
        });

        const soList = Array.isArray(app.salesOrders) ? app.salesOrders : [];
        const trxList = Array.isArray(app.transactions) ? app.transactions : [];
        soList.forEach(so => {
            if (!so || !so.id || normKey(so.status) === 'BATAL') return;
            const soIdUp = normKey(so.id);
            const sentMap = new Map();
            trxList.forEach(t => {
                if (!t || t.module !== 'POS' || normKey(t.soRef) !== soIdUp) return;
                (Array.isArray(t.items) ? t.items : []).forEach(ln => {
                    const ck = normKey(ln?.code);
                    if (!ck) return;
                    sentMap.set(ck, (sentMap.get(ck) || 0) + getLineQty(ln));
                });
            });
            const lines = Array.isArray(so.items) ? so.items : [];
            let allDone = lines.length > 0;
            let anyDone = false;
            let changed = false;
            lines.forEach(ln => {
                const ck = normKey(ln?.code);
                const ordered = getLineQty(ln);
                const rec = Math.min(ordered || Infinity, sentMap.get(ck) || 0);
                if (Number(ln.receivedQty) !== rec || Number(ln.qtyTerproses) !== rec) changed = true;
                ln.receivedQty = rec;
                ln.qtyTerproses = rec;
                if (rec > 0) anyDone = true;
                if (ordered > 0 && rec < ordered) allDone = false;
            });
            const nextStatus = allDone ? 'SELESAI' : (anyDone ? 'TERPROSES SEBAGIAN' : 'TERBUKA');
            if (normKey(so.status) !== nextStatus) {
                so.status = nextStatus;
                changed = true;
            }
            if (changed) updatedCount++;
        });

        return updatedCount;
    }

    function showAksReportModal(summary) {
        const existing = document.getElementById('pgt-aks-report-modal');
        if (existing) existing.remove();

        const deficits = Array.isArray(summary.deficitItems) ? summary.deficitItems : [];
        const deficitTableHtml = deficits.length > 0
            ? `
                <div class="border border-rose-300 rounded overflow-hidden mt-3">
                    <div class="bg-rose-50 px-3 py-1.5 font-bold text-rose-800 border-b border-rose-200 text-xs">
                        Daftar Item yang Masih Minus (${deficits.length})
                    </div>
                    <div class="max-h-52 overflow-auto">
                        <table class="w-full text-xs border-collapse">
                            <thead class="bg-slate-100 sticky top-0">
                                <tr>
                                    <th class="text-left px-2.5 py-1.5 border-b border-slate-200">Kode</th>
                                    <th class="text-left px-2.5 py-1.5 border-b border-slate-200">Nama Item</th>
                                    <th class="text-center px-2.5 py-1.5 border-b border-slate-200">Gudang</th>
                                    <th class="text-center px-2.5 py-1.5 border-b border-slate-200">Metode</th>
                                    <th class="text-right px-2.5 py-1.5 border-b border-slate-200">Qty Minus</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${deficits.map(d => {
                                    const master = (global.appState?.items || []).find(it => String(it?.code || '').trim().toUpperCase() === String(d.item_code || '').trim().toUpperCase());
                                    return `
                                        <tr class="border-b border-slate-100 hover:bg-rose-50/40">
                                            <td class="px-2.5 py-1.5 font-mono font-bold text-[#144524]">${esc(d.item_code)}</td>
                                            <td class="px-2.5 py-1.5">${esc(master?.name || '-')}</td>
                                            <td class="px-2.5 py-1.5 text-center font-mono">${esc(d.warehouse_code)}</td>
                                            <td class="px-2.5 py-1.5 text-center font-mono">${esc(d.hpp_method || 'FIFO')}</td>
                                            <td class="px-2.5 py-1.5 text-right font-mono font-bold text-rose-700">-${fmtNum(d.deficit_qty || 0)}</td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `
            : `
                <div class="mt-3 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded px-3 py-2 text-xs">
                    <i class="fas fa-check-circle mr-1"></i> Tidak ada item bersaldo minus. Seluruh rantai batch FIFO/LIFO/AVG dalam keadaan sehat.
                </div>
            `;

        const overlay = document.createElement('div');
        overlay.id = 'pgt-aks-report-modal';
        overlay.className = 'fixed inset-0 z-[9999] bg-black/45 flex items-center justify-center p-4';
        overlay.innerHTML = `
            <div class="bg-white border border-slate-300 rounded-lg shadow-2xl w-full max-w-2xl overflow-hidden">
                <div class="bg-[#144524] text-white px-4 py-2.5 flex items-center justify-between">
                    <div class="font-bold text-sm flex items-center gap-2">
                        <i class="fas fa-clipboard-check text-[#FACC15]"></i>
                        <span>Laporan Proses — Analisa Kesalahan Sistem (AKS)</span>
                    </div>
                    <button type="button" onclick="document.getElementById('pgt-aks-report-modal')?.remove()" class="text-white/80 hover:text-white text-lg leading-none">&times;</button>
                </div>
                <div class="p-4 text-xs text-slate-800">
                    <div class="bg-[#EBF3EE] border border-[#144524]/30 rounded px-3 py-2 font-bold text-[#144524] mb-3">
                        <i class="fas fa-check-circle mr-1"></i> Analisa Kesalahan Sistem dan rekalkulasi FIFO selesai.
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                        <div class="border border-slate-200 rounded p-2 bg-slate-50">
                            <div class="text-[11px] text-slate-500">Item Diperiksa</div>
                            <div class="text-base font-mono font-bold text-[#144524]">${fmtNum(summary.itemCount || 0)}</div>
                        </div>
                        <div class="border border-slate-200 rounded p-2 bg-slate-50">
                            <div class="text-[11px] text-slate-500">Pasangan (Item, Gudang)</div>
                            <div class="text-base font-mono font-bold text-[#144524]">${fmtNum(summary.recalculatedPairs || 0)}</div>
                        </div>
                        <div class="border border-slate-200 rounded p-2 bg-slate-50">
                            <div class="text-[11px] text-slate-500">Pesanan SO/PO Diperbarui</div>
                            <div class="text-base font-mono font-bold text-[#144524]">${fmtNum(summary.ordersUpdated || 0)}</div>
                        </div>
                        <div class="border border-slate-200 rounded p-2 ${deficits.length > 0 ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'}">
                            <div class="text-[11px] text-slate-500">Item Masih Minus</div>
                            <div class="text-base font-mono font-bold ${deficits.length > 0 ? 'text-rose-700' : 'text-emerald-700'}">${fmtNum(deficits.length)}</div>
                        </div>
                    </div>
                    ${Number(summary.preservedInitialMasterCount) > 0 ? `
                        <div class="mt-2.5 bg-sky-50 border border-sky-200 text-sky-900 rounded px-3 py-1.5 text-[11px]">
                            <i class="fas fa-shield-alt mr-1 text-sky-700"></i>
                            <b>${fmtNum(summary.preservedInitialMasterCount)}</b> stok awal Master Data (<code>INITIAL_MASTER</code>) tanpa dokumen mutasi berhasil dipertahankan dan tidak di-nol-kan.
                        </div>
                    ` : ''}
                    ${deficitTableHtml}
                </div>
                <div class="bg-slate-50 border-t border-slate-200 px-4 py-2.5 flex justify-end gap-2">
                    <button type="button" onclick="document.getElementById('pgt-aks-report-modal')?.remove()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-4 py-1.5 rounded font-bold text-xs">
                        OK / Tutup
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    }

    async function runAksEngine(warehouseCode = 'ALL', opts = {}) {
        const whRaw = String(warehouseCode || 'ALL').trim().toUpperCase();
        const isAll = !whRaw || whRaw === 'ALL' || whRaw === 'SEMUA';
        const effectiveWh = isAll ? 'ALL' : whRaw;
        const onProgress = typeof opts?.onProgress === 'function' ? opts.onProgress : null;
        const skipSave = Boolean(opts?.skipSave);

        let recalcRes = {
            ok: true,
            warehouse: effectiveWh,
            itemCount: 0,
            itemCodes: [],
            recalculatedPairs: 0,
            rebuiltPairs: 0,
            preservedInitialMasterCount: 0,
            deficitEvents: 0,
            deficitItems: []
        };

        if (global.FifoEngine && typeof global.FifoEngine.recalculateAllItemsFifo === 'function') {
            recalcRes = await global.FifoEngine.recalculateAllItemsFifo(effectiveWh, {
                allowDeficitScan: true,
                skipCloudSync: true,
                reconcileDocs: true,
                onProgress
            });
        }

        if (onProgress) onProgress(82, 'Menyinkronkan saldo akhir Master Item...');
        if (typeof global.syncMasterItemsFromFifoMirror === 'function') {
            global.syncMasterItemsFromFifoMirror(null, { warehouseFilter: effectiveWh });
        }

        if (onProgress) onProgress(90, 'Memperbarui status Jml Terima pesanan (SO/PO)...');
        const ordersUpdated = recalcOrdersReceivedQtyForAks();

        if (!skipSave && typeof global.saveAppState === 'function') {
            if (onProgress) onProgress(95, 'Menyimpan hasil rekalkulasi...');
            await global.saveAppState();
        }

        return {
            ...recalcRes,
            warehouse: effectiveWh,
            ordersUpdated
        };
    }

    async function runAksAnalisa() {
        if (_aksRunning) return;
        _aksRunning = true;
        _aksState.selectedCode = '';
        global.PengaturanModule.renderPane('analisa_sistem');
        try {
            const recalcRes = await runAksEngine('ALL');
            const totalItemsChecked = Math.max(
                Number(recalcRes?.itemCount) || 0,
                (global.appState?.items || []).filter(it => !global.FifoEngine?.isExemptItem?.(it)).length
            );
            const summary = {
                itemCount: totalItemsChecked,
                recalculatedPairs: Number(recalcRes?.recalculatedPairs) || 0,
                rebuiltPairs: Number(recalcRes?.rebuiltPairs) || 0,
                preservedInitialMasterCount: Number(recalcRes?.preservedInitialMasterCount) || 0,
                deficitEvents: Number(recalcRes?.deficitEvents) || 0,
                deficitItems: Array.isArray(recalcRes?.deficitItems) ? recalcRes.deficitItems : [],
                ordersUpdated: Number(recalcRes?.ordersUpdated) || 0
            };
            global.PengaturanStore.addActivityLog(
                'Analisa Kesalahan Sistem',
                'Edit',
                `AKS & rekalkulasi FIFO/LIFO/AVG selesai (${summary.itemCount} item, ${summary.recalculatedPairs} pasangan item-gudang, ${summary.preservedInitialMasterCount} INITIAL_MASTER dipertahankan, ${summary.deficitItems.length} minus, ${summary.ordersUpdated} SO/PO diperbarui).`
            );
            _aksRunning = false;
            global.PengaturanModule.renderPane('analisa_sistem');
            if (typeof global.refreshAllUI === 'function') {
                try { global.refreshAllUI(); } catch (_) {}
            }
            showAksReportModal(summary);
            toast('Analisa Kesalahan Sistem dan rekalkulasi FIFO selesai.', 'success');
        } catch (err) {
            _aksRunning = false;
            global.PengaturanModule.renderPane('analisa_sistem');
            toast(`Gagal menjalankan AKS: ${err?.message || err}`, 'error');
        }
    }

    function openKartuStokFromAks() {
        if (typeof global.switchMasterSubTab === 'function') {
            global.switchMasterSubTab('kartustok');
        } else if (typeof global.switchTab === 'function') {
            global.switchTab('masterdata', 'kartustok');
        }
    }

    // =========================================================================
    // 4. MODUL DAFTAR MODUL TERBUKA
    // =========================================================================
    let _selectedOpenModuleId = '';

    function renderModulTerbuka() {
        const S = global.PengaturanStore;
        const rows = S.getOpenModulesList();
        if (!_selectedOpenModuleId && rows.length > 0) _selectedOpenModuleId = rows[0].id;

        const tbody = rows.map(r => {
            const isSel = r.id === _selectedOpenModuleId;
            return `
                <tr onclick="PengaturanCoreModules.selectOpenModuleRow('${esc(r.id).replace(/'/g, "\\'")}')" class="cursor-pointer ${isSel ? 'bg-amber-100/80 font-semibold' : ''}">
                    <td class="font-mono font-semibold text-[#144524]">${esc(r.noTrx)}</td>
                    <td>${esc(r.type)}</td>
                    <td class="font-mono">${esc(r.computer)}</td>
                    <td class="font-mono font-semibold">${esc(r.user)}</td>
                </tr>
            `;
        }).join('') || `<tr><td colspan="4" class="text-center py-6 text-slate-500">Tidak ada transaksi atau modul lain yang sedang terkunci/dibuka.</td></tr>`;

        const body = `
            <div class="bg-white border border-slate-300 rounded p-3 flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 font-bold text-slate-800">
                    <i class="fas fa-info-circle text-[#144524] text-base"></i>
                    <span>Berikut ini Transaksi / Modul yang sedang dibuka :</span>
                </div>
                <button type="button" onclick="PengaturanCoreModules.refreshOpenModules()" class="ipos-btn px-3 py-1 rounded font-semibold flex items-center gap-1.5" title="Refresh Daftar">
                    <i class="fas fa-sync-alt text-[#144524]"></i> Refresh
                </button>
            </div>
            <div class="bg-white border border-slate-300 rounded overflow-hidden">
                <table class="w-full table-grid border-collapse">
                    <thead>
                        <tr>
                            <th class="text-left">No Transaksi</th>
                            <th class="text-left">Tipe</th>
                            <th class="text-left">Komputer Online</th>
                            <th class="text-left">User Online</th>
                        </tr>
                    </thead>
                    <tbody>${tbody}</tbody>
                </table>
            </div>
        `;
        const footerLeft = `<i class="fas fa-lock-open mr-1 text-[#144524]"></i> Total aktif: ${rows.length} modul/transaksi`;
        const footerRight = `
            <button type="button" onclick="PengaturanCoreModules.resetSelectedOpenModule()" class="ipos-btn px-3 py-1.5 rounded font-semibold text-amber-800"><i class="fas fa-unlock mr-1"></i> Reset</button>
            <button type="button" onclick="PengaturanCoreModules.resetAllOpenModulesAction()" class="ipos-btn-danger px-3 py-1.5 rounded font-bold"><i class="fas fa-unlock-alt mr-1"></i> Reset Semua</button>
            <button type="button" onclick="PengaturanModule.close('modul_terbuka')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
        `;
        return shellWrap('modul_terbuka', 'fa-window-restore', 'Daftar Modul Terbuka', 'Memantau dan melepas kunci transaksi yang sedang dibuka pengguna lain', body, footerLeft, footerRight);
    }

    function selectOpenModuleRow(id) {
        _selectedOpenModuleId = id;
        global.PengaturanModule.renderPane('modul_terbuka');
    }

    function refreshOpenModules() {
        global.PengaturanStore.refreshDemoOpenModules();
        global.PengaturanModule.renderPane('modul_terbuka');
        toast('Daftar modul terbuka diperbarui.', 'info');
    }

    function resetSelectedOpenModule() {
        if (!_selectedOpenModuleId) {
            toast('Pilih baris transaksi/modul yang akan di-reset terlebih dahulu.', 'error');
            return;
        }
        const ok = global.PengaturanStore.resetOpenModuleById(_selectedOpenModuleId);
        _selectedOpenModuleId = '';
        global.PengaturanModule.renderPane('modul_terbuka');
        if (ok) toast('Kunci transaksi/modul terpilih berhasil di-reset.', 'success');
    }

    function resetAllOpenModulesAction() {
        global.PengaturanStore.resetAllOpenModules();
        _selectedOpenModuleId = '';
        global.PengaturanModule.renderPane('modul_terbuka');
        toast('Semua kunci transaksi/modul berhasil di-reset.', 'success');
    }

    // =========================================================================
    // 6. MODUL PENGATURAN UMUM
    // =========================================================================
    function renderPengaturanUmum() {
        const u = global.PengaturanStore.ensureConfig().umum;
        const body = `
            <div class="bg-white border border-slate-300 rounded p-3 sm:p-4 space-y-3 max-w-3xl">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Format Mata Uang</label>
                        <select id="pgt-umum-curr" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            <option value="Rp" ${u.currency === 'Rp' ? 'selected' : ''}>Rp (Rupiah Indonesia)</option>
                            <option value="IDR" ${u.currency === 'IDR' ? 'selected' : ''}>IDR (Kode ISO)</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Zona Waktu</label>
                        <select id="pgt-umum-tz" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            <option value="Asia/Jakarta" ${u.timezone === 'Asia/Jakarta' ? 'selected' : ''}>WIB (Asia/Jakarta - UTC+7)</option>
                            <option value="Asia/Makassar" ${u.timezone === 'Asia/Makassar' ? 'selected' : ''}>WITA (Asia/Makassar - UTC+8)</option>
                            <option value="Asia/Jayapura" ${u.timezone === 'Asia/Jayapura' ? 'selected' : ''}>WIT (Asia/Jayapura - UTC+9)</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Format Tanggal</label>
                        <select id="pgt-umum-dfmt" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            <option value="DD/MM/YYYY" ${u.dateFormat === 'DD/MM/YYYY' ? 'selected' : ''}>DD/MM/YYYY (10/12/2026)</option>
                            <option value="YYYY-MM-DD" ${u.dateFormat === 'YYYY-MM-DD' ? 'selected' : ''}>YYYY-MM-DD (2026-12-10)</option>
                            <option value="DD-MMM-YYYY" ${u.dateFormat === 'DD-MMM-YYYY' ? 'selected' : ''}>DD-MMM-YYYY (10-Des-2026)</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Pembulatan Harga Otomatis</label>
                        <select id="pgt-umum-round" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            <option value="NONE" ${u.priceRounding === 'NONE' ? 'selected' : ''}>Tidak Ada Pembulatan</option>
                            <option value="100" ${u.priceRounding === '100' ? 'selected' : ''}>Bulatkan ke Rp 100 Terdekat</option>
                            <option value="500" ${u.priceRounding === '500' ? 'selected' : ''}>Bulatkan ke Rp 500 Terdekat</option>
                            <option value="1000" ${u.priceRounding === '1000' ? 'selected' : ''}>Bulatkan ke Rp 1.000 Terdekat</option>
                        </select>
                    </div>
                </div>
                <div class="border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-2">
                    <label class="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                        <input type="checkbox" id="pgt-umum-sound" ${u.cashierSound ? 'checked' : ''}>
                        <span>Aktifkan Suara Notifikasi Kasir (Scan Barcode &amp; Pembayaran Sukses)</span>
                    </label>
                    <button type="button" onclick="PengaturanCoreModules.testCashierBeep()" class="ipos-btn px-3 py-1 rounded font-semibold">
                        <i class="fas fa-volume-up mr-1 text-[#144524]"></i> Tes Suara
                    </button>
                </div>
                <div class="border-t border-slate-200 pt-3">
                    <div class="bg-[#EBF3EE] border border-[#144524]/30 rounded px-3 py-2 flex items-start gap-2.5">
                        <input type="checkbox" disabled class="mt-0.5 cursor-not-allowed">
                        <div class="text-[11px] leading-relaxed">
                            <div class="font-bold text-[#144524]">Izinkan Stok Minus (Nonaktif &amp; Dikunci Permanen)</div>
                            <div class="text-slate-600">Sesuai standar FIFO ketat iPOS 5.0, validasi anti-minus selalu aktif untuk semua transaksi keluar (kecuali item bertipe Jasa / SRV &amp; NON-INV).</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        const footerLeft = `<i class="fas fa-sliders-h mr-1 text-[#144524]"></i> Preferensi Umum Aplikasi`;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('pengaturan_umum')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanCoreModules.savePengaturanUmum()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-save text-[#FACC15] mr-1"></i> Simpan</button>
        `;
        return shellWrap('pengaturan_umum', 'fa-cogs', 'Pengaturan Umum', 'Format mata uang, zona waktu, format tanggal, pembulatan harga, dan notifikasi kasir', body, footerLeft, footerRight);
    }

    function testCashierBeep() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) { toast('Browser tidak mendukung AudioContext.', 'info'); return; }
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1040, ctx.currentTime);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.14);
            toast('Suara notifikasi kasir berbunyi.', 'info');
        } catch (_) {
            toast('Suara notifikasi diuji.', 'info');
        }
    }

    async function savePengaturanUmum() {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig();
        cfg.umum = {
            currency: document.getElementById('pgt-umum-curr')?.value || 'Rp',
            timezone: document.getElementById('pgt-umum-tz')?.value || 'Asia/Jakarta',
            dateFormat: document.getElementById('pgt-umum-dfmt')?.value || 'DD/MM/YYYY',
            priceRounding: document.getElementById('pgt-umum-round')?.value || 'NONE',
            cashierSound: Boolean(document.getElementById('pgt-umum-sound')?.checked)
        };
        S.addActivityLog('Pengaturan Umum', 'Edit', `Menyimpan pengaturan umum (${cfg.umum.currency}, ${cfg.umum.timezone}, ${cfg.umum.dateFormat}).`);
        await S.persist();
        toast('Pengaturan Umum berhasil disimpan.', 'success');
    }

    // =========================================================================
    // 7. MODUL CUSTOMER DISPLAY
    // =========================================================================
    function renderCustomerDisplay() {
        const cd = global.PengaturanStore.ensureConfig().customerDisplay;
        const storeName = (global.appState?.settings?.storeName || 'NAMA TOKO').trim();
        const body = `
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <div class="bg-white border border-slate-300 rounded p-3 sm:p-4 space-y-3">
                    <label class="flex items-center gap-2.5 font-bold text-slate-800 cursor-pointer">
                        <input type="checkbox" id="pgt-cd-enabled" ${cd.enabled ? 'checked' : ''} onchange="PengaturanCoreModules.refreshCdPreview()">
                        <span>Aktifkan Layar Pelanggan (Customer Display)</span>
                    </label>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Teks Berjalan (Running Text)</label>
                        <textarea id="pgt-cd-text" rows="3" oninput="PengaturanCoreModules.refreshCdPreview()"
                            class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">${esc(cd.runningText)}</textarea>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Unggah Gambar / Banner Promo (Saat Kasir Idle)</label>
                        <div class="flex items-center gap-2">
                            <input type="file" id="pgt-cd-file" accept="image/*" onchange="PengaturanCoreModules.handleCdBannerUpload(event)"
                                class="flex-1 bg-white border border-slate-300 rounded px-2 py-1 text-[11px]">
                            <button type="button" onclick="PengaturanCoreModules.clearCdBanner()" class="ipos-btn px-2.5 py-1 rounded font-semibold text-rose-700">Hapus Banner</button>
                        </div>
                    </div>
                </div>

                <div class="bg-[#0f2e22] text-white border border-[#144524] rounded p-4 space-y-3">
                    <div class="flex items-center justify-between border-b border-white/15 pb-2">
                        <span class="font-bold text-[#FACC15] text-sm">${esc(storeName)}</span>
                        <span id="pgt-cd-badge" class="text-[11px] font-semibold ${cd.enabled ? 'text-emerald-300' : 'text-slate-400'}">${cd.enabled ? 'Layar Aktif' : 'Nonaktif'}</span>
                    </div>
                    <div id="pgt-cd-banner-box" class="h-36 rounded bg-[#144524] border border-white/15 flex items-center justify-center overflow-hidden">
                        ${cd.promoBanner
                            ? `<img src="${esc(cd.promoBanner)}" alt="Banner Promo" class="w-full h-full object-cover">`
                            : `<div class="text-center text-emerald-100/75 px-4"><i class="fas fa-tv text-2xl text-[#FACC15] mb-1"></i><div class="text-xs font-semibold">Area Banner Promo Kasir Idle</div></div>`}
                    </div>
                    <div class="bg-[#144524] border border-[#FACC15]/40 rounded px-3 py-2 text-xs text-[#FACC15] font-semibold overflow-hidden whitespace-nowrap text-ellipsis" id="pgt-cd-preview-text">
                        ${esc(cd.runningText)}
                    </div>
                </div>
            </div>
        `;
        const footerLeft = `<i class="fas fa-tv mr-1 text-[#144524]"></i> Konfigurasi Layar Kedua Pelanggan`;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('customer_display')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanCoreModules.saveCustomerDisplay()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-save text-[#FACC15] mr-1"></i> Simpan</button>
        `;
        return shellWrap('customer_display', 'fa-desktop', 'Customer Display (Layar Pelanggan)', 'Pengaturan layar kedua, running text ucapan, dan banner promo idle', body, footerLeft, footerRight);
    }

    let _pendingCdBanner;
    function refreshCdPreview() {
        const en = Boolean(document.getElementById('pgt-cd-enabled')?.checked);
        const txt = document.getElementById('pgt-cd-text')?.value || '';
        const b = document.getElementById('pgt-cd-badge');
        const pt = document.getElementById('pgt-cd-preview-text');
        if (b) {
            b.textContent = en ? 'Layar Aktif' : 'Nonaktif';
            b.className = `text-[11px] font-semibold ${en ? 'text-emerald-300' : 'text-slate-400'}`;
        }
        if (pt) pt.textContent = txt;
    }

    function handleCdBannerUpload(ev) {
        const file = ev.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            _pendingCdBanner = String(e.target.result || '');
            const box = document.getElementById('pgt-cd-banner-box');
            if (box) box.innerHTML = `<img src="${esc(_pendingCdBanner)}" alt="Banner Promo" class="w-full h-full object-cover">`;
            toast('Banner promo siap. Klik Simpan untuk menerapkan.', 'info');
        };
        reader.readAsDataURL(file);
    }

    function clearCdBanner() {
        _pendingCdBanner = '';
        const box = document.getElementById('pgt-cd-banner-box');
        if (box) box.innerHTML = `<div class="text-center text-emerald-100/75 px-4"><i class="fas fa-tv text-2xl text-[#FACC15] mb-1"></i><div class="text-xs font-semibold">Area Banner Promo Kasir Idle</div></div>`;
    }

    async function saveCustomerDisplay() {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig();
        cfg.customerDisplay.enabled = Boolean(document.getElementById('pgt-cd-enabled')?.checked);
        cfg.customerDisplay.runningText = document.getElementById('pgt-cd-text')?.value || '';
        if (_pendingCdBanner !== undefined) {
            cfg.customerDisplay.promoBanner = _pendingCdBanner;
            _pendingCdBanner = undefined;
        }
        S.addActivityLog('Customer Display', 'Edit', `Customer Display ${cfg.customerDisplay.enabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
        await S.persist();
        toast('Pengaturan Customer Display disimpan.', 'success');
    }

    // =========================================================================
    // 8. MODUL TEMA (THEME CUSTOMIZER)
    // =========================================================================
    function renderTema() {
        const t = global.PengaturanStore.ensureConfig().tema;
        const themes = [
            { id: 'emerald-gold', name: 'Hijau Tua & Emas (Default)', desc: 'Identitas resmi hijau tua (#144524) dengan aksen emas (#FACC15).', sw1: '#144524', sw2: '#FACC15', sw3: '#F4F9F6' },
            { id: 'dark-mode', name: 'Mode Gelap (Dark Mode)', desc: 'Permukaan gelap nyaman di mata untuk ruang kasir minim cahaya.', sw1: '#0f172a', sw2: '#FACC15', sw3: '#1e293b' },
            { id: 'light-sage', name: 'Hijau Sage Terang', desc: 'Nuansa hijau sage cerah dan ringan dengan kontras tinggi.', sw1: '#166534', sw2: '#eab308', sw3: '#ecfdf5' },
            { id: 'classic', name: 'Klasik Desktop', desc: 'Tampilan biru-abu klasik bergaya aplikasi desktop korporat.', sw1: '#1e3a8a', sw2: '#93c5fd', sw3: '#eff6ff' }
        ];
        const fonts = [
            { id: 'small', label: 'Kecil (Padat)' },
            { id: 'normal', label: 'Normal (Standar)' },
            { id: 'large', label: 'Besar (Nyaman Dibaca)' }
        ];

        const body = `
            <div class="bg-white border border-slate-300 rounded p-3 sm:p-4 space-y-4">
                <div>
                    <div class="font-bold text-slate-800 mb-2">Pilihan Skema Warna Antarmuka</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        ${themes.map(th => `
                            <label class="border rounded p-3 cursor-pointer flex flex-col gap-2 transition ${t.preset === th.id ? 'border-[#144524] bg-emerald-50/70 ring-1 ring-[#144524]' : 'border-slate-300 hover:bg-slate-50'}">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="font-bold text-slate-800">${esc(th.name)}</span>
                                    <input type="radio" name="pgt-tema-preset" value="${esc(th.id)}" ${t.preset === th.id ? 'checked' : ''}
                                        onchange="PengaturanCoreModules.previewTemaLive()">
                                </div>
                                <div class="flex items-center gap-1.5">
                                    <span class="w-6 h-4 rounded border border-black/15" style="background:${th.sw1}"></span>
                                    <span class="w-6 h-4 rounded border border-black/15" style="background:${th.sw2}"></span>
                                    <span class="w-6 h-4 rounded border border-black/15" style="background:${th.sw3}"></span>
                                </div>
                                <div class="text-[11px] text-slate-600">${esc(th.desc)}</div>
                            </label>
                        `).join('')}
                    </div>
                </div>

                <div class="border-t border-slate-200 pt-3">
                    <div class="font-bold text-slate-800 mb-2">Pilihan Ukuran Font</div>
                    <div class="flex flex-wrap gap-3">
                        ${fonts.map(fn => `
                            <label class="inline-flex items-center gap-2 border border-slate-300 rounded px-3 py-1.5 cursor-pointer bg-slate-50 hover:bg-emerald-50">
                                <input type="radio" name="pgt-tema-font" value="${esc(fn.id)}" ${t.fontSize === fn.id ? 'checked' : ''}
                                    onchange="PengaturanCoreModules.previewTemaLive()">
                                <span class="font-semibold">${esc(fn.label)}</span>
                            </label>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        const footerLeft = `<i class="fas fa-palette mr-1 text-[#144524]"></i> Tema diterapkan secara langsung`;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('tema')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanCoreModules.saveTema()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-save text-[#FACC15] mr-1"></i> Simpan Tema</button>
        `;
        return shellWrap('tema', 'fa-palette', 'Tema (Theme Customizer)', 'Kustomisasi skema warna antarmuka dan ukuran huruf aplikasi', body, footerLeft, footerRight);
    }

    function previewTemaLive() {
        const preset = document.querySelector('input[name="pgt-tema-preset"]:checked')?.value || 'emerald-gold';
        const fontSize = document.querySelector('input[name="pgt-tema-font"]:checked')?.value || 'normal';
        global.PengaturanStore.applyThemeToDom(preset, fontSize);
    }

    async function saveTema() {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig();
        const preset = document.querySelector('input[name="pgt-tema-preset"]:checked')?.value || 'emerald-gold';
        const fontSize = document.querySelector('input[name="pgt-tema-font"]:checked')?.value || 'normal';
        cfg.tema.preset = preset;
        cfg.tema.fontSize = fontSize;
        S.applyThemeToDom(preset, fontSize);
        S.addActivityLog('Tema', 'Edit', `Mengubah tema ke ${preset} (font: ${fontSize}).`);
        await S.persist();
        toast('Pengaturan Tema berhasil disimpan.', 'success');
    }

    // =========================================================================
    // 8B. MODUL TEMA IKON (NAVBAR & PITA RIBBON)
    // =========================================================================
    function buildIconThemePreviewHtml(theme) {
        const ITM = global.IconThemeManager;
        const renderIco = (name, size, sw) => ITM ? ITM.renderLucide(name, size, sw) : '';
        const navSamples = [
            { label: 'Master', icon: 'FolderOpen', color: '#D97706', bold: '#B45309', soft: 'rgba(217,119,6,0.14)' },
            { label: 'Beli', icon: 'ShoppingCart', color: '#EA580C', bold: '#C2410C', soft: 'rgba(234,88,12,0.14)' },
            { label: 'Jual', icon: 'Banknote', color: '#16A34A', bold: '#15803D', soft: 'rgba(22,163,74,0.14)' },
            { label: 'PPOB', icon: 'Smartphone', color: '#2563EB', bold: '#1D4ED8', soft: 'rgba(37,99,235,0.14)' }
        ];
        const ribbonSamples = [
            { label: 'Service', icon: 'Wrench', color: '#0D9488', bold: '#0F766E', soft: 'rgba(13,148,136,0.14)', active: false },
            { label: 'Persediaan', icon: 'Package', color: '#A16207', bold: '#78350F', soft: 'rgba(161,98,7,0.15)', active: true },
            { label: 'Akuntansi', icon: 'Calculator', color: '#4F46E5', bold: '#4338CA', soft: 'rgba(79,70,229,0.14)', active: false },
            { label: 'Laporan', icon: 'BarChart3', color: '#E11D48', bold: '#BE123C', soft: 'rgba(225,29,72,0.14)', active: false }
        ];

        const isIpos5Hijau = theme.id === 'ipos5-hijau';
        const isMono = theme.id === 'minimalis-monokrom';
        const isSoft = theme.id === 'soft-badge';
        const isBold = theme.id === 'bold-kontras';

        const navBarStyle = isIpos5Hijau
            ? 'background:#144718;border-top:2px solid #E65100;border-bottom:none;'
            : (isMono
                ? 'background:#144718;border-bottom:1px solid #0E3311;'
                : (isSoft ? 'background:#FFFFFF;border-bottom:1px solid #E2E8F0;' : (isBold ? 'background:#FFFFFF;border-bottom:1px solid #94A3B8;' : 'background:#F3F6F4;border-bottom:1px solid #D3DFD8;')));

        const ribBarStyle = isIpos5Hijau
            ? 'background:#1B5E20;'
            : (isMono
                ? 'background:#1B5E20;'
                : (isSoft ? 'background:#F8FAFC;' : (isBold ? 'background:#FFFFFF;' : 'background:#F3F6F4;')));

        const navChips = navSamples.map((s, idx) => {
            const isAct = idx === 0;
            const icoColor = (isMono || isIpos5Hijau) ? (isAct ? '#FFFFFF' : '#FEF08A') : (isBold ? (isAct ? '#FACC15' : s.bold) : s.color);
            const chipBg = isIpos5Hijau
                ? (isAct ? 'background:#2E7D32;border:1px solid #66BB6A;border-radius:3px 3px 0 0;color:#FFFFFF;font-weight:700;' : 'color:#FFFFFF;')
                : (isMono
                    ? (isAct ? 'background:rgba(250,204,21,0.16);border:1px solid #FDE047;color:#FFFFFF;' : 'color:#E2F5E6;')
                    : (isBold
                        ? (isAct ? 'background:#0F172A;color:#FFFFFF;box-shadow:inset 0 -2px 0 #FACC15;' : 'color:#0F172A;font-weight:700;')
                        : (isAct ? 'background:#FFFFFF;color:#0F291A;border:1px solid #CBD5E1;box-shadow:inset 0 -2px 0 ' + theme.previewAccent + ';' : 'color:#334155;')));
            const icoBox = isIpos5Hijau
                ? 'display:none;'
                : (isSoft
                    ? `width:16px;height:16px;border-radius:4px;background:${s.soft};color:${icoColor};display:inline-flex;align-items:center;justify-content:center;`
                    : `color:${icoColor};display:inline-flex;align-items:center;justify-content:center;`);
            return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] text-[10px] leading-none whitespace-nowrap" style="${chipBg}">
                <span style="${icoBox}">${renderIco(s.icon, isSoft ? 10 : 11, theme.strokeWidth)}</span>
                <span>${esc(s.label)}</span>
            </span>`;
        }).join('');

        const ribItems = ribbonSamples.map(s => {
            const icoColor = (isMono || isIpos5Hijau) ? (s.active ? '#FFFFFF' : '#FEF08A') : (isBold ? (s.active ? '#FEF08A' : s.bold) : s.color);
            const btnStyle = isIpos5Hijau
                ? (s.active ? 'background:#2E7D32;border:1px solid #81C784;color:#FFFFFF;' : 'color:#FFFFFF;')
                : (isMono
                    ? (s.active ? 'background:rgba(11,46,16,0.65);border:1px solid rgba(253,224,71,0.5);box-shadow:inset 0 -2px 0 #FEF08A;color:#FEF08A;' : 'color:#F8FAFC;')
                    : (isBold
                        ? (s.active ? 'background:#1D4ED8;border:1px solid #1E3A8A;box-shadow:inset 0 -2px 0 #FACC15;color:#FFFFFF;' : 'color:#0F172A;')
                        : (s.active ? 'background:#FFFFFF;border:1px solid #CBD5E1;box-shadow:inset 0 -2px 0 ' + theme.previewAccent + ';color:#0F291A;' : 'color:#334155;')));
            const icoWrapStyle = isSoft
                ? `width:28px;height:28px;border-radius:7px;background:${s.soft};border:1px solid rgba(15,23,42,0.08);color:${icoColor};display:flex;align-items:center;justify-content:center;`
                : `width:28px;height:28px;color:${icoColor};display:flex;align-items:center;justify-content:center;`;
            return `<div class="flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 px-1 rounded-[3px] gap-1" style="${btnStyle}">
                <span style="${icoWrapStyle}">${renderIco(s.icon, isSoft ? 16 : 19, theme.strokeWidth)}</span>
                <span class="text-[10px] leading-tight truncate max-w-full ${isBold ? 'font-bold' : 'font-medium'}">${esc(s.label)}</span>
            </div>`;
        }).join('');

        return `
            <div class="rounded border border-slate-300/90 overflow-hidden select-none">
                <div class="px-2 py-1 flex items-center gap-1 overflow-hidden" style="${navBarStyle}">
                    ${navChips}
                </div>
                <div class="px-2 py-1.5 flex items-stretch gap-1.5" style="${ribBarStyle}">
                    ${ribItems}
                </div>
            </div>
        `;
    }

    function renderTemaIkon() {
        const ITM = global.IconThemeManager;
        const themes = ITM ? ITM.THEMES : [];
        const activeId = ITM ? ITM.getTheme() : 'ipos5-hijau';

        const cardsHtml = themes.map((th, idx) => {
            const isActive = th.id === activeId;
            const checkSvg = ITM ? ITM.renderLucide('BadgeCheck', 16, 2.2) : '';
            return `
                <button type="button"
                    onclick="PengaturanCoreModules.selectIconTheme('${esc(th.id)}')"
                    data-icon-theme-card="${esc(th.id)}"
                    aria-pressed="${isActive ? 'true' : 'false'}"
                    class="text-left rounded-lg border p-3.5 transition-all flex flex-col gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#144524] ${isActive
                        ? 'bg-emerald-50/70 border-[#144524] ring-1 ring-[#144524]'
                        : 'bg-white border-slate-200 hover:border-slate-400 hover:bg-slate-50/70'}">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <div class="font-bold text-slate-900 text-xs sm:text-[13px] leading-snug">
                                ${idx + 1}. ${esc(th.name)}
                            </div>
                            <div class="text-[11px] font-medium text-slate-500 mt-0.5">
                                ${esc(th.subtitle)}
                            </div>
                        </div>
                        <span class="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold ${isActive ? 'text-[#144524]' : 'text-slate-400'}">
                            ${isActive ? `${checkSvg}<span>Aktif</span>` : '<span>Pilih</span>'}
                        </span>
                    </div>

                    ${buildIconThemePreviewHtml(th)}

                    <p class="text-[11px] leading-relaxed text-slate-600 m-0">
                        ${esc(th.description)}
                    </p>
                </button>
            `;
        }).join('');

        const body = `
            <div class="space-y-3 max-w-5xl">
                <div class="bg-white border border-slate-300 rounded p-3 sm:p-4 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                        <div>
                            <div class="font-bold text-slate-800 text-xs sm:text-sm">Pilih Tema Ikon Menu Utama &amp; Pita Ribbon</div>
                            <div class="text-[11px] text-slate-500 mt-0.5">Klik salah satu kartu preview di bawah untuk langsung mengganti suasana warna dan gaya ikon secara instan.</div>
                        </div>
                        <span class="text-[11px] font-semibold text-[#144524]">
                            Tema aktif: ${esc(ITM ? ITM.getThemeMeta(activeId).name : activeId)}
                        </span>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        ${cardsHtml}
                    </div>
                </div>
            </div>
        `;

        const footerLeft = `<i class="fas fa-swatchbook mr-1 text-[#144524]"></i> Pilihan tersimpan otomatis di browser (erapos_icon_theme)`;
        const footerRight = `
            <button type="button" onclick="PengaturanCoreModules.resetIconTheme()" class="ipos-btn px-3 py-1.5 rounded font-semibold">Reset Default</button>
            <button type="button" onclick="PengaturanModule.close('tema_ikon')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
        `;
        return shellWrap('tema_ikon', 'fa-palette', 'Tema Ikon', 'Sesuaikan gaya warna, badge, dan ketebalan ikon Lucide pada Navbar & Ribbon', body, footerLeft, footerRight);
    }

    async function selectIconTheme(themeId) {
        const ITM = global.IconThemeManager;
        const S = global.PengaturanStore;
        if (!ITM) return;
        const chosen = ITM.setTheme(themeId, { skipPersist: true });
        const meta = ITM.getThemeMeta(chosen);
        if (S) {
            S.addActivityLog('Tema Ikon', 'Edit', `Mengganti tema ikon menu & ribbon ke "${meta.name}".`);
            await S.persist();
        }
        toast(`Tema ikon "${meta.name}" diterapkan.`, 'success');
    }

    async function resetIconTheme() {
        await selectIconTheme(global.IconThemeManager?.DEFAULT_THEME || 'ipos5-hijau');
    }

    // =========================================================================
    // 9. MODUL INFORMASI
    // =========================================================================
    function renderInformasi() {
        const storeName = global.appState?.settings?.storeName || 'EraPOS';
        const dbName = global.activeDatabaseName || 'DEFAULT';
        const ua = navigator.userAgent || '-';
        const screenRes = window.screen ? `${window.screen.width} x ${window.screen.height} px` : '-';
        const cores = navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} Core` : 'Standar';
        const mem = navigator.deviceMemory ? `${navigator.deviceMemory} GB` : 'Tersedia';

        const body = `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="bg-white border border-slate-300 rounded p-4 space-y-2.5">
                    <div class="font-bold text-[#144524] text-sm border-b border-slate-200 pb-1.5">Identitas &amp; Lisensi Aplikasi</div>
                    <table class="w-full text-xs">
                        <tr><td class="py-1 text-slate-500 w-40">Nama Aplikasi</td><td class="py-1 font-bold text-slate-800">EraPOS (Sistem Kasir, Stok FIFO &amp; Akuntansi)</td></tr>
                        <tr><td class="py-1 text-slate-500">Versi Aplikasi Saat Ini</td><td class="py-1 font-mono font-bold text-[#144524]">v5.2.0-RIBBON (Build 2026.12)</td></tr>
                        <tr><td class="py-1 text-slate-500">Status Lisensi / Aktivasi</td><td class="py-1 font-bold text-emerald-700"><i class="fas fa-check-circle mr-1"></i> Aktif (Lisensi Penuh Multi-Gudang)</td></tr>
                        <tr><td class="py-1 text-slate-500">Entitas / Toko Terdaftar</td><td class="py-1 font-semibold">${esc(storeName)}</td></tr>
                        <tr><td class="py-1 text-slate-500">Database Aktif</td><td class="py-1 font-mono font-semibold">${esc(dbName)}</td></tr>
                    </table>
                </div>

                <div class="bg-white border border-slate-300 rounded p-4 space-y-2.5">
                    <div class="font-bold text-[#144524] text-sm border-b border-slate-200 pb-1.5">Spesifikasi Perangkat &amp; Dukungan</div>
                    <table class="w-full text-xs">
                        <tr><td class="py-1 text-slate-500 w-40">Resolusi Layar</td><td class="py-1 font-mono">${esc(screenRes)}</td></tr>
                        <tr><td class="py-1 text-slate-500">Prosesor / Memori</td><td class="py-1 font-mono">${esc(cores)} / ${esc(mem)}</td></tr>
                        <tr><td class="py-1 text-slate-500">Status Jaringan</td><td class="py-1 font-semibold ${navigator.onLine ? 'text-emerald-700' : 'text-amber-700'}">${navigator.onLine ? 'Online (Terhubung)' : 'Offline (Mode Lokal)'}</td></tr>
                        <tr><td class="py-1 text-slate-500 align-top">Platform Browser</td><td class="py-1 font-mono text-[10.5px] break-all text-slate-600">${esc(ua)}</td></tr>
                        <tr><td class="py-1 text-slate-500">Dukungan Teknis</td><td class="py-1 font-semibold text-[#144524]">support@donetcell.id &bull; WA 0812-3456-7890</td></tr>
                    </table>
                </div>
            </div>
        `;
        return shellWrap('informasi', 'fa-info-circle', 'Informasi Sistem & Lisensi', 'Rincian versi aplikasi, status aktivasi, perangkat, dan kontak dukungan', body, '', `<button type="button" onclick="PengaturanModule.close('informasi')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>`);
    }

    // =========================================================================
    // 10. MODUL LOG AKTIVITAS (AUDIT TRAIL)
    // =========================================================================
    let _logFilter = { from: '', to: '', user: 'ALL', action: 'ALL', q: '' };

    function getFilteredActivityLogs(logsInput) {
        const logs = Array.isArray(logsInput)
            ? logsInput
            : (Array.isArray(global.appState?.activityLogs) ? global.appState.activityLogs : []);
        return logs.filter(l => {
            const d = String(l.time || '').slice(0, 10);
            if (_logFilter.from && d < _logFilter.from) return false;
            if (_logFilter.to && d > _logFilter.to) return false;
            if (_logFilter.user !== 'ALL' && l.user !== _logFilter.user) return false;
            if (_logFilter.action !== 'ALL' && l.action !== _logFilter.action) return false;
            if (_logFilter.q) {
                const qq = _logFilter.q.toLowerCase();
                if (!`${l.user} ${l.module} ${l.action} ${l.detail}`.toLowerCase().includes(qq)) return false;
            }
            return true;
        });
    }

    function renderLogAktivitas() {
        const S = global.PengaturanStore;
        S.ensureConfig();
        const logs = Array.isArray(global.appState?.activityLogs) ? global.appState.activityLogs : [];
        const users = [...new Set(logs.map(l => l.user).filter(Boolean))].sort();

        const filtered = getFilteredActivityLogs(logs);

        const tbody = filtered.map(l => {
            const actCls = l.action === 'Hapus' ? 'text-rose-700 font-bold'
                : l.action === 'Tambah' ? 'text-emerald-700 font-bold'
                : l.action === 'Edit' ? 'text-amber-700 font-bold'
                : 'text-sky-700 font-bold';
            return `
                <tr>
                    <td class="font-mono whitespace-nowrap">${esc(l.time)}</td>
                    <td class="font-mono font-semibold">${esc(l.user)}</td>
                    <td>${esc(l.module)}</td>
                    <td class="text-center ${actCls}">${esc(l.action)}</td>
                    <td>${esc(l.detail)}</td>
                </tr>
            `;
        }).join('') || `<tr><td colspan="5" class="text-center py-4 text-slate-500">Tidak ada log aktivitas sesuai filter.</td></tr>`;

        const body = `
            <div class="bg-white border border-slate-300 rounded p-3 flex flex-wrap items-end gap-2.5">
                <div>
                    <label class="block text-[10.5px] font-bold text-slate-600 mb-0.5">Dari Tanggal</label>
                    <input type="date" id="pgt-log-from" value="${esc(_logFilter.from)}" class="bg-white border border-slate-300 rounded px-2 py-1">
                </div>
                <div>
                    <label class="block text-[10.5px] font-bold text-slate-600 mb-0.5">Sampai Tanggal</label>
                    <input type="date" id="pgt-log-to" value="${esc(_logFilter.to)}" class="bg-white border border-slate-300 rounded px-2 py-1">
                </div>
                <div>
                    <label class="block text-[10.5px] font-bold text-slate-600 mb-0.5">Nama User</label>
                    <select id="pgt-log-user" class="bg-white border border-slate-300 rounded px-2 py-1">
                        <option value="ALL">Semua User</option>
                        ${users.map(u => `<option value="${esc(u)}" ${_logFilter.user === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label class="block text-[10.5px] font-bold text-slate-600 mb-0.5">Jenis Aksi</label>
                    <select id="pgt-log-action" class="bg-white border border-slate-300 rounded px-2 py-1">
                        <option value="ALL">Semua Aksi</option>
                        ${['Tambah', 'Edit', 'Hapus', 'Login'].map(a => `<option value="${a}" ${_logFilter.action === a ? 'selected' : ''}>${a}</option>`).join('')}
                    </select>
                </div>
                <div class="flex-1 min-w-[160px]">
                    <label class="block text-[10.5px] font-bold text-slate-600 mb-0.5">Cari Keterangan</label>
                    <input type="text" id="pgt-log-q" value="${esc(_logFilter.q)}" placeholder="Cari modul atau keterangan..." class="w-full bg-white border border-slate-300 rounded px-2 py-1">
                </div>
                <button type="button" onclick="PengaturanCoreModules.applyLogFilter()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-3 py-1 rounded font-bold">
                    <i class="fas fa-filter text-[#FACC15] mr-1"></i> Terapkan
                </button>
            </div>

            <div class="bg-white border border-slate-300 rounded overflow-hidden">
                <div class="max-h-[420px] overflow-auto">
                    <table class="w-full table-grid border-collapse">
                        <thead>
                            <tr>
                                <th class="text-left">Waktu</th>
                                <th class="text-left">Nama User</th>
                                <th class="text-left">Modul / Menu</th>
                                <th class="text-center">Jenis Aksi</th>
                                <th class="text-left">Detail Keterangan</th>
                            </tr>
                        </thead>
                        <tbody>${tbody}</tbody>
                    </table>
                </div>
            </div>
        `;
        const footerLeft = `<i class="fas fa-history mr-1 text-[#144524]"></i> Menampilkan ${filtered.length} dari ${logs.length} aktivitas`;
        const footerRight = `
            <button type="button" onclick="PengaturanCoreModules.exportLogCsv()" class="ipos-btn px-3 py-1.5 rounded font-semibold"><i class="fas fa-file-csv mr-1 text-emerald-700"></i> Export CSV</button>
            <button type="button" onclick="PengaturanModule.close('log_aktivitas')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
        `;
        return shellWrap('log_aktivitas', 'fa-clipboard-list', 'Log Aktivitas (Audit Trail)', 'Riwayat lengkap aktivitas pengguna pada sistem', body, footerLeft, footerRight);
    }

    function applyLogFilter() {
        _logFilter = {
            from: document.getElementById('pgt-log-from')?.value || '',
            to: document.getElementById('pgt-log-to')?.value || '',
            user: document.getElementById('pgt-log-user')?.value || 'ALL',
            action: document.getElementById('pgt-log-action')?.value || 'ALL',
            q: document.getElementById('pgt-log-q')?.value || ''
        };
        global.PengaturanModule.renderPane('log_aktivitas');
    }

    function exportLogCsv() {
        const filtered = getFilteredActivityLogs();
        const rows = [['Waktu', 'Nama User', 'Modul/Menu', 'Jenis Aksi', 'Detail Keterangan']].concat(
            filtered.map(l => [l.time, l.user, l.module, l.action, l.detail])
        );
        const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Log_Aktivitas_${global.activeDatabaseName || 'ERAPOS'}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast(`Log Aktivitas (${filtered.length} baris) berhasil diekspor ke CSV.`, 'success');
    }

    // =========================================================================
    // 11. MODUL PANDUAN (USER GUIDE) - 2 KOLOM (30% / 70%) + SEARCH
    // =========================================================================
    const GUIDE_TOPICS = [
        {
            id: 'mulai',
            title: '1. Memulai & Navigasi Ribbon',
            steps: [
                'Gunakan bilah menu atas untuk berpindah antar modul utama (Master Data, Pembelian, Penjualan, Persediaan, Akuntansi, Laporan, dan Pengaturan).',
                'Setiap klik pada sub-menu akan membuka Tab Halaman MDI di bawah Ribbon agar Anda bisa bekerja pada banyak dokumen sekaligus tanpa kehilangan isian.',
                'Klik tombol Database di pojok kanan atas untuk berpindah cabang atau membuka Pengaturan Database.'
            ]
        },
        {
            id: 'master',
            title: '2. Master Data & Import Excel',
            steps: [
                'Buka Master Data -> Daftar Item untuk menambah barang, barcode, harga eceran, dan harga grosir.',
                'Untuk mengimpor banyak data sekaligus, buka Pengaturan -> Import Dari Excel, unduh Template (.xlsx), isi kolom sesuai template, lalu unggah untuk pratinjau sebelum disimpan.'
            ]
        },
        {
            id: 'setting_nomor',
            title: '3. Setting Nomor Transaksi & Master',
            steps: [
                'Buka Pengaturan -> Setting Nomor -> Pengaturan Nomor Transaksi untuk menyusun format nomor faktur menggunakan 7 kotak segmen.',
                'Gunakan token otomatis seperti [DEPT], [BLN], [THN], [BLNTHN], dan [CNT], lalu tentukan jumlah digit serta opsi auto-reset bulanan atau tahunan.',
                'Buka Setting Nomor -> Pengaturan Nomor Master untuk mengatur format kode otomatis Suplier dan Pelanggan (dipastikan unik dan tidak sama).'
            ]
        },
        {
            id: 'aks_fifo',
            title: '4. Analisa Kesalahan Sistem & FIFO',
            steps: [
                'Aplikasi menggunakan metode stok FIFO (First-In, First-Out) per gudang untuk menghitung HPP dan sisa batch pembelian.',
                'Jika ditemukan stok minus atau perbedaan angka, buka Pengaturan -> Analisa Kesalahan Sistem, lalu klik baris item untuk meninjau riwayat kartu stoknya.',
                'Gunakan tombol Kartu Stok untuk memeriksa mutasi detail barang.'
            ]
        },
        {
            id: 'backup_db',
            title: '5. Backup, Restore & Kosongkan Data',
            steps: [
                'Selalu lakukan Backup Database secara berkala lewat Pengaturan -> Backup & Restore -> Backup Database.',
                'Fitur Kosongkan Data wajib memasukkan Password Admin aktif dan disarankan membuat backup terlebih dahulu sebelum eksekusi.'
            ]
        }
    ];

    let _guideState = { q: '', topicId: 'mulai' };

    function renderPanduan() {
        const q = (_guideState.q || '').trim().toLowerCase();
        const filtered = GUIDE_TOPICS.filter(t => !q || t.title.toLowerCase().includes(q) || t.steps.join(' ').toLowerCase().includes(q));
        const activeTopic = filtered.find(t => t.id === _guideState.topicId) || filtered[0] || null;

        const body = `
            <div class="bg-white border border-slate-300 rounded p-2.5 flex items-center gap-2">
                <i class="fas fa-search text-[#144524] ml-1"></i>
                <input type="text" id="pgt-guide-q" value="${esc(_guideState.q)}" oninput="PengaturanCoreModules.searchGuide(this.value)"
                    placeholder="Pencarian cepat topik atau langkah panduan..." class="flex-1 bg-transparent outline-none text-xs">
            </div>

            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch min-h-[360px]">
                <div class="md:col-span-4 bg-white border border-slate-300 rounded overflow-hidden flex flex-col">
                    <div class="bg-[#EBF3EE] border-b border-slate-300 px-3 py-2 font-bold text-[#144524]">Daftar Topik Panduan</div>
                    <div class="divide-y divide-slate-200 flex-1 overflow-y-auto">
                        ${filtered.map(t => `
                            <button type="button" onclick="PengaturanCoreModules.selectGuide('${esc(t.id)}')"
                                class="w-full text-left px-3 py-2.5 text-xs transition flex items-center justify-between ${activeTopic && activeTopic.id === t.id ? 'bg-[#144524] text-white font-bold' : 'hover:bg-emerald-50 text-slate-800'}">
                                <span>${esc(t.title)}</span>
                                <i class="fas fa-chevron-right text-[10px] ${activeTopic && activeTopic.id === t.id ? 'text-[#FACC15]' : 'text-slate-400'}"></i>
                            </button>
                        `).join('') || `<div class="p-4 text-center text-slate-500">Topik tidak ditemukan.</div>`}
                    </div>
                </div>

                <div class="md:col-span-8 bg-white border border-slate-300 rounded overflow-hidden flex flex-col">
                    <div class="bg-[#EBF3EE] border-b border-slate-300 px-3 py-2 font-bold text-[#144524]">
                        ${activeTopic ? esc(activeTopic.title) : 'Konten Panduan'}
                    </div>
                    <div class="p-4 space-y-3 flex-1 overflow-y-auto leading-relaxed">
                        ${activeTopic ? `
                            <ol class="list-decimal pl-5 space-y-2.5 text-slate-700 text-xs">
                                ${activeTopic.steps.map(s => `<li>${esc(s)}</li>`).join('')}
                            </ol>
                        ` : `<div class="text-slate-500">Pilih topik panduan di sebelah kiri untuk membaca langkah-demi-langkah.</div>`}
                    </div>
                </div>
            </div>
        `;
        return shellWrap('panduan', 'fa-question-circle', 'Panduan Pengguna (User Guide)', 'Dokumentasi langkah-demi-langkah penggunaan fitur EraPOS', body, `<i class="fas fa-book-open mr-1 text-[#144524]"></i> Pusat Bantuan Interaktif`, `<button type="button" onclick="PengaturanModule.close('panduan')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>`);
    }

    function searchGuide(val) {
        _guideState.q = val || '';
        global.PengaturanModule.renderPane('panduan');
        const el = document.getElementById('pgt-guide-q');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    }

    function selectGuide(id) {
        _guideState.topicId = id;
        global.PengaturanModule.renderPane('panduan');
    }

    global.PengaturanCoreModules = {
        shellWrap,
        renderNomorTransaksi,
        refreshNomorTrxPreview,
        onChangeNomorModul,
        saveNomorTransaksi,
        resetNomorTerakhir,
        buatSettingNomor,
        renderNomorMaster,
        refreshNomorMasterPreview,
        saveNomorMaster,
        renderPeriodeTransaksi,
        refreshPeriodeRange,
        savePeriodeTransaksi,
        renderAnalisaSistem,
        searchAks,
        selectAksItem,
        runAksAnalisa,
        runAksEngine,
        recalcOrdersReceivedQtyForAks,
        openKartuStokFromAks,
        renderModulTerbuka,
        selectOpenModuleRow,
        refreshOpenModules,
        resetSelectedOpenModule,
        resetAllOpenModulesAction,
        renderPengaturanUmum,
        testCashierBeep,
        savePengaturanUmum,
        renderCustomerDisplay,
        refreshCdPreview,
        handleCdBannerUpload,
        clearCdBanner,
        saveCustomerDisplay,
        renderTema,
        previewTemaLive,
        saveTema,
        renderTemaIkon,
        selectIconTheme,
        resetIconTheme,
        renderInformasi,
        renderLogAktivitas,
        applyLogFilter,
        exportLogCsv,
        renderPanduan,
        searchGuide,
        selectGuide
    };
})(window);
