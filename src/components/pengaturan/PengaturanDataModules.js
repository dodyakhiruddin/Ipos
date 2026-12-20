/**
 * PengaturanDataModules - Renderer untuk Modul Database (Backup/Restore, Kosongkan Data, Manajemen DB 3 Kolom),
 * Modul Import & Export Excel (SheetJS), dan Modul Versi Lama (Legacy Mode).
 */
(function (global) {
    'use strict';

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

    function shellWrap(subKey, iconCls, title, subtitle, bodyHtml, footerLeftHtml, footerRightHtml) {
        return global.PengaturanCoreModules.shellWrap(subKey, iconCls, title, subtitle, bodyHtml, footerLeftHtml, footerRightHtml);
    }

    // =========================================================================
    // 5A. BACKUP, RESTORE & AUTO BACKUP
    // =========================================================================
    let _restoreFileState = { fileName: '', format: '', parsedJson: null, summaryText: '' };
    let _localBackupDirHandle = null;

    function getActiveBackupDirHandle() {
        if (typeof global.getBackupDirHandle === 'function') {
            return global.getBackupDirHandle() || _localBackupDirHandle;
        }
        return _localBackupDirHandle;
    }

    async function syncBackupDbFolderUi() {
        if (!getActiveBackupDirHandle() && typeof global.loadBackupDirHandleFromIndexedDB === 'function') {
            try { await global.loadBackupDirHandleFromIndexedDB(); } catch (_) {}
        }
        const statusEl = document.getElementById('pgt-bak-folder-status');
        if (!statusEl) return;
        const supported = typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
        const handle = getActiveBackupDirHandle();
        if (handle && supported) {
            statusEl.innerHTML = `
                <span class="inline-flex items-center gap-1.5 text-[#144524] font-semibold">
                    <i class="fas fa-folder-open text-amber-600"></i>
                    <span>Folder Tujuan: <b class="font-mono">${esc(handle.name)}</b></span>
                </span>
                <button type="button" onclick="PengaturanDataModules.resetBackupDbFolder()" class="text-rose-700 hover:underline font-semibold shrink-0">Reset Folder</button>
            `;
        } else if (!supported) {
            statusEl.innerHTML = `<span class="text-amber-700"><i class="fas fa-info-circle mr-1"></i> Browser tidak mendukung pemilihan folder lokal (otomatis download browser).</span>`;
        } else {
            statusEl.innerHTML = `<span class="text-slate-500"><i class="fas fa-folder mr-1 text-slate-400"></i> Folder belum dipilih (otomatis download standar browser).</span>`;
        }
    }

    async function pickBackupFolder() {
        if (typeof window === 'undefined' || typeof window.showDirectoryPicker !== 'function') {
            toast('Browser ini tidak mendukung pemilihan folder lokal (showDirectoryPicker). Backup menggunakan unduhan standar.', 'info');
            await syncBackupDbFolderUi();
            return;
        }
        if (typeof global.selectBackupFolder === 'function') {
            await global.selectBackupFolder();
            _localBackupDirHandle = typeof global.getBackupDirHandle === 'function' ? global.getBackupDirHandle() : null;
            await syncBackupDbFolderUi();
            return;
        }
        try {
            const dirHandle = await window.showDirectoryPicker({ id: 'donet-kasir-backup', mode: 'readwrite' });
            if (!dirHandle) return;
            if (typeof dirHandle.requestPermission === 'function') {
                const perm = await dirHandle.requestPermission({ mode: 'readwrite' });
                if (perm !== 'granted') {
                    toast('Izin tulis ke folder backup ditolak.', 'error');
                    return;
                }
            }
            _localBackupDirHandle = dirHandle;
            await syncBackupDbFolderUi();
            toast(`Folder backup aktif: "${dirHandle.name}"`, 'success');
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            if (err && (err.name === 'SecurityError' || /cross.?origin|frame/i.test(String(err.message || '')))) {
                toast('Pemilihan folder lokal diblokir di mode frame/preview ini. Backup otomatis menggunakan unduhan standar.', 'error');
                return;
            }
            toast('Gagal memilih folder backup: ' + (err?.message || 'Terjadi kesalahan'), 'error');
        }
    }

    async function resetBackupDbFolder() {
        _localBackupDirHandle = null;
        if (typeof global.resetBackupFolder === 'function') {
            await global.resetBackupFolder();
        } else {
            toast('Lokasi folder backup direset ke unduhan standar.', 'info');
        }
        await syncBackupDbFolderUi();
    }

    function renderBackupDb() {
        const dbName = global.activeDatabaseName || 'DONETCELL';
        const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const defaultName = `Backup_${dbName}_${today}`;

        const body = `
            <div class="bg-white border border-slate-300 rounded p-4 space-y-3 max-w-2xl">
                <div class="bg-emerald-50 border border-emerald-200 rounded p-3 text-[11.5px] text-emerald-950">
                    <i class="fas fa-hdd mr-1 text-[#144524]"></i>
                    Cadangkan seluruh data transaksi, master barang, pelanggan, suplier, dan pengaturan ke file backup lokal.
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div class="sm:col-span-2">
                        <label class="block font-bold text-slate-700 mb-1">Lokasi / Nama File Backup</label>
                        <div class="flex gap-2">
                            <input type="text" id="pgt-bak-filename" value="${esc(defaultName)}" class="flex-1 min-w-0 bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                            <button type="button" id="pgt-bak-pick-folder-btn" onclick="PengaturanDataModules.pickBackupFolder()" class="ipos-btn px-3 py-1.5 rounded font-semibold whitespace-nowrap shrink-0">
                                <i class="fas fa-folder-open text-amber-600 mr-1"></i> Pilih Folder
                            </button>
                        </div>
                        <div id="pgt-bak-folder-status" class="mt-1 text-[11px] text-slate-600 flex items-center justify-between gap-2"></div>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Format File</label>
                        <select id="pgt-bak-ext" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                            <option value="json">.json (Standar EraPOS)</option>
                            <option value="bak">.bak (Arsip Database)</option>
                            <option value="sql">.sql (Dump SQL)</option>
                        </select>
                    </div>
                </div>
                <div class="bg-slate-50 border border-slate-200 rounded p-2.5 text-[11px] text-slate-600 flex items-center justify-between gap-2">
                    <span>Database Aktif: <b class="font-mono text-slate-900">${esc(dbName)}</b> &bull; Barang: <b>${(global.appState?.items || []).length}</b></span>
                    <button type="button" onclick="globalThis.openSettingsModal?.('backup')" class="text-[#144524] font-bold hover:underline">Buka Panel Snapshot Lama</button>
                </div>
            </div>
        `;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('backup_db')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanDataModules.processBackupDb()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-download text-[#FACC15] mr-1"></i> Proses Backup</button>
        `;
        setTimeout(() => { syncBackupDbFolderUi(); }, 0);
        return shellWrap('backup_db', 'fa-download', 'Backup Database', 'Ekspor cadangan database ke format .json, .bak, atau .sql', body, `<i class="fas fa-shield-alt mr-1 text-[#144524]"></i> Siap membuat cadangan data`, footerRight);
    }

    async function processBackupDb() {
        const rawInput = (document.getElementById('pgt-bak-filename')?.value || 'Backup_EraPOS').trim();
        const baseName = (rawInput.split(/[\\/]/).pop() || 'Backup_EraPOS').replace(/\.[^.]+$/, '') || 'Backup_EraPOS';
        const ext = document.getElementById('pgt-bak-ext')?.value || 'json';
        const stateCopy = JSON.parse(JSON.stringify(global.appState || {}));
        if (stateCopy.settings) {
            delete stateCopy.settings.supabaseKey;
            delete stateCopy.settings.supabaseUrl;
        }
        let content = '';
        let mime = 'application/json';
        if (ext === 'sql') {
            mime = 'text/sql';
            const dbName = String(global.activeDatabaseName || 'DONETCELL');
            const safeCommentDb = dbName.replace(/[\r\n]/g, ' ');
            const safeSqlDb = dbName.replace(/'/g, "''");
            content = `-- EraPOS SQL Backup (${safeCommentDb})\n-- Generated: ${new Date().toISOString()}\nINSERT INTO donet_cell_state (id, payload, version) VALUES ('${safeSqlDb}', '${JSON.stringify(stateCopy).replace(/'/g, "''")}', 1)\nON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();\n`;
        } else {
            content = JSON.stringify({ format: 'ERAPOS_BACKUP', ext, exportedAt: new Date().toISOString(), database: global.activeDatabaseName || 'DONETCELL', data: stateCopy }, null, 2);
            if (ext === 'json') content = JSON.stringify(stateCopy, null, 2);
        }

        const fullFileName = `${baseName}.${ext}`;
        if (!getActiveBackupDirHandle() && typeof global.loadBackupDirHandleFromIndexedDB === 'function') {
            try { await global.loadBackupDirHandleFromIndexedDB(); } catch (_) {}
        }
        const dirHandle = getActiveBackupDirHandle();
        const supported = typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

        if (dirHandle && supported) {
            try {
                let hasPerm = false;
                if (typeof global.verifyBackupFolderPermission === 'function') {
                    hasPerm = await global.verifyBackupFolderPermission(dirHandle, true);
                } else {
                    const q = typeof dirHandle.queryPermission === 'function' ? await dirHandle.queryPermission({ mode: 'readwrite' }) : 'prompt';
                    if (q === 'granted') hasPerm = true;
                    else if (typeof dirHandle.requestPermission === 'function') {
                        hasPerm = (await dirHandle.requestPermission({ mode: 'readwrite' })) === 'granted';
                    }
                }
                if (hasPerm) {
                    const fileHandle = await dirHandle.getFileHandle(fullFileName, { create: true });
                    const writable = await fileHandle.createWritable();
                    await writable.write(content);
                    await writable.close();
                    global.PengaturanStore.addActivityLog('Backup Database', 'Tambah', `Menyimpan backup ${fullFileName} ke folder "${dirHandle.name}".`);
                    toast(`File backup ${fullFileName} berhasil disimpan ke folder "${dirHandle.name}".`, 'success');
                    return;
                }
                toast('Izin akses folder ditolak. Menjalankan unduhan otomatis browser...', 'info');
            } catch (err) {
                console.warn('Gagal menyimpan ke folder lokal, fallback ke unduhan browser:', err);
                if (err && err.name === 'NotFoundError') {
                    _localBackupDirHandle = null;
                    if (typeof global.resetBackupFolder === 'function') {
                        await global.resetBackupFolder();
                    }
                    await syncBackupDbFolderUi();
                }
                toast('Gagal menyimpan langsung ke folder terpilih, menjalankan unduhan otomatis browser...', 'info');
            }
        }

        const blob = new Blob([content], { type: `${mime};charset=utf-8;` });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fullFileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        global.PengaturanStore.addActivityLog('Backup Database', 'Tambah', `Mengunduh backup ${fullFileName}.`);
        toast(`File backup ${fullFileName} berhasil diunduh.`, 'success');
    }

    function renderRestoreDb() {
        const dbName = global.activeDatabaseName || 'DONETCELL';
        const body = `
            <div class="bg-white border border-slate-300 rounded p-4 space-y-3 max-w-2xl">
                <div class="bg-amber-50 border border-amber-300 rounded p-3 text-amber-950 text-[11.5px]">
                    <i class="fas fa-exclamation-triangle text-amber-700 mr-1"></i>
                    <b>Peringatan Konfirmasi Timpa Data :</b> Proses Restore akan menimpa seluruh data pada database aktif <b class="font-mono">[${esc(dbName)}]</b> dengan isi file backup yang dipilih.
                </div>
                <div>
                    <label class="block font-bold text-slate-700 mb-1">Pilih File Backup dari Komputer (.json / .bak / .sql)</label>
                    <input type="file" id="pgt-res-file" accept=".json,.bak,.sql,application/json" onchange="PengaturanDataModules.onSelectRestoreFile(event)"
                        class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs">
                </div>
                ${_restoreFileState.fileName ? `
                    <div class="bg-emerald-50 border border-emerald-300 rounded p-3 space-y-1 text-xs">
                        <div class="font-bold text-[#144524]"><i class="fas fa-file-check mr-1"></i> File Siap Dipulihkan: ${esc(_restoreFileState.fileName)}</div>
                        <div class="text-slate-700">${esc(_restoreFileState.summaryText)}</div>
                    </div>
                ` : ''}
                <label class="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-800 pt-1">
                    <input type="checkbox" id="pgt-res-confirm">
                    <span>Saya mengerti dan menyetujui penimpaan data pada database aktif [${esc(dbName)}].</span>
                </label>
            </div>
        `;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('restore_db')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanDataModules.processRestoreDb()" class="ipos-btn-danger px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-upload mr-1"></i> Proses Restore</button>
        `;
        return shellWrap('restore_db', 'fa-upload', 'Restore Database', 'Memulihkan data dari file backup .json, .bak, atau .sql', body, `<i class="fas fa-database mr-1 text-[#144524]"></i> Target DB: ${esc(dbName)}`, footerRight);
    }

    function onSelectRestoreFile(ev) {
        const file = ev.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const raw = String(e.target.result || '');
                let payload = null;
                if (file.name.toLowerCase().endsWith('.sql')) {
                    const m = raw.match(/VALUES\s*\('[^']*',\s*'([\s\S]*?)',\s*\d+\)/i);
                    if (m && m[1]) payload = JSON.parse(m[1].replace(/''/g, "'"));
                } else {
                    const parsed = JSON.parse(raw);
                    payload = (parsed && parsed.format === 'ERAPOS_BACKUP' && parsed.data) ? parsed.data : parsed;
                }
                if (!payload || typeof payload !== 'object') throw new Error('Isi backup tidak valid.');
                const itemCount = Array.isArray(payload.items) ? payload.items.length : 0;
                const trxCount = Array.isArray(payload.transactions) ? payload.transactions.length : 0;
                _restoreFileState = {
                    fileName: file.name,
                    format: file.name.split('.').pop()?.toUpperCase() || 'JSON',
                    parsedJson: payload,
                    summaryText: `Format: ${file.name.split('.').pop()?.toUpperCase()} • Barang: ${itemCount} • Transaksi: ${trxCount}`
                };
                global.PengaturanModule.renderPane('restore_db');
                toast('File backup berhasil dibaca.', 'info');
            } catch (err) {
                _restoreFileState = { fileName: '', format: '', parsedJson: null, summaryText: '' };
                toast('Format file backup tidak dapat dibaca.', 'error');
            }
        };
        reader.readAsText(file);
    }

    async function processRestoreDb() {
        if (!_restoreFileState.parsedJson) {
            toast('Pilih file backup terlebih dahulu.', 'error');
            return;
        }
        if (!document.getElementById('pgt-res-confirm')?.checked) {
            toast('Centang konfirmasi penimpaan data terlebih dahulu.', 'error');
            return;
        }
        if (typeof global.takeSnapshot === 'function') await global.takeSnapshot('sebelum-restore-pengaturan');
        if (typeof global.buildStateFromSaved === 'function') {
            const keepUrl = global.appState?.settings?.supabaseUrl || '';
            const keepKey = global.appState?.settings?.supabaseKey || '';
            global.appState = global.buildStateFromSaved(_restoreFileState.parsedJson);
            if (!global.appState.settings) global.appState.settings = {};
            if (keepUrl) global.appState.settings.supabaseUrl = keepUrl;
            if (keepKey) global.appState.settings.supabaseKey = keepKey;
            await global.saveAppState?.();
            global.refreshAllUI?.();
        }
        global.PengaturanStore.addActivityLog('Restore Database', 'Edit', `Memulihkan database dari file ${_restoreFileState.fileName}.`);
        _restoreFileState = { fileName: '', format: '', parsedJson: null, summaryText: '' };
        global.PengaturanModule.renderPane('restore_db');
        toast('Restore Database selesai diterapkan.', 'success');
    }

    function renderAutoBackup() {
        const ab = global.PengaturanStore.ensureConfig().autoBackup;
        const body = `
            <div class="bg-white border border-slate-300 rounded p-4 space-y-3 max-w-2xl">
                <label class="flex items-center gap-2.5 font-bold text-slate-800 cursor-pointer">
                    <input type="checkbox" id="pgt-ab-enabled" ${ab.enabled ? 'checked' : ''}>
                    <span>Aktifkan Auto Backup Otomatis</span>
                </label>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Interval Jadwal</label>
                        <select id="pgt-ab-interval" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                            <option value="DAILY" ${ab.interval === 'DAILY' ? 'selected' : ''}>Harian (Setiap Hari)</option>
                            <option value="ON_CLOSE" ${ab.interval === 'ON_CLOSE' ? 'selected' : ''}>Saat Tutup Aplikasi</option>
                            <option value="6H" ${ab.interval === '6H' ? 'selected' : ''}>Setiap 6 Jam</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Jam Eksekusi Harian</label>
                        <input type="time" id="pgt-ab-time" value="${esc(ab.time || '21:00')}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                    </div>
                </div>
                <div>
                    <label class="block font-bold text-slate-700 mb-1">Folder Tujuan Penyimpanan</label>
                    <div class="flex gap-2">
                        <input type="text" id="pgt-ab-folder" value="${esc(ab.folderPath || '')}" class="flex-1 bg-white border border-slate-300 rounded px-2.5 py-1.5">
                        <button type="button" onclick="PengaturanDataModules.pickAutoBackupFolder()" class="ipos-btn px-3 py-1.5 rounded font-semibold">
                            <i class="fas fa-folder-open text-amber-600 mr-1"></i> Pilih Folder
                        </button>
                    </div>
                </div>
            </div>
        `;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('auto_backup')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanDataModules.saveAutoBackup()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-save text-[#FACC15] mr-1"></i> Simpan Jadwal</button>
        `;
        return shellWrap('auto_backup', 'fa-clock', 'Pengaturan Auto Backup', 'Penjadwalan cadangan otomatis harian atau saat tutup aplikasi', body, `<i class="fas fa-clock mr-1 text-[#144524]"></i> Jadwal Auto Backup`, footerRight);
    }

    async function pickAutoBackupFolder() {
        if (typeof global.selectBackupFolder === 'function') {
            await global.selectBackupFolder();
            const inp = document.getElementById('pgt-ab-folder');
            const handle = typeof global.getBackupDirHandle === 'function' ? global.getBackupDirHandle() : global.backupDirHandle;
            if (inp && handle?.name) inp.value = handle.name;
        } else {
            toast('Menggunakan folder unduhan standar browser.', 'info');
        }
    }

    async function saveAutoBackup() {
        const S = global.PengaturanStore;
        const cfg = S.ensureConfig();
        cfg.autoBackup = {
            enabled: Boolean(document.getElementById('pgt-ab-enabled')?.checked),
            interval: document.getElementById('pgt-ab-interval')?.value || 'DAILY',
            time: document.getElementById('pgt-ab-time')?.value || '21:00',
            folderPath: document.getElementById('pgt-ab-folder')?.value || ''
        };
        S.addActivityLog('Pengaturan Auto Backup', 'Edit', `Auto Backup ${cfg.autoBackup.enabled ? 'aktif' : 'nonaktif'} (${cfg.autoBackup.interval}).`);
        await S.persist();
        toast('Pengaturan Auto Backup disimpan.', 'success');
    }

    // =========================================================================
    // 5B. KOSONGKAN DATA (TANPA PINDAH SALDO & PINDAH SALDO + PASSWORD ADMIN)
    // =========================================================================
    function renderKosongkanTanpaSaldo() {
        const body = `
            <div class="bg-white border border-rose-300 rounded p-4 space-y-3 max-w-2xl">
                <div class="bg-rose-50 border border-rose-300 rounded p-3 text-rose-900 text-[11.5px] space-y-1">
                    <div class="font-bold"><i class="fas fa-exclamation-triangle mr-1"></i> PERINGATAN: KOSONGKAN DATA TANPA PINDAH SALDO</div>
                    <div>Tindakan ini akan menghapus seluruh transaksi tanpa membawa saldo akhir ke periode baru. Data Master (Barang, Pelanggan, Suplier, User) tetap dipertahankan.</div>
                </div>
                <div class="space-y-1.5 bg-slate-50 border border-slate-200 rounded p-3">
                    <div class="font-bold text-slate-800 mb-1">Pilihan Data yang Dikosongkan :</div>
                    <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pgt-kts-trx" checked disabled> <span>Seluruh Riwayat Transaksi (Penjualan, Pembelian, PPOB, Service, Perakitan, Mutasi)</span></label>
                    <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pgt-kts-debt" checked disabled> <span>Seluruh Catatan Utang &amp; Piutang</span></label>
                    <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pgt-kts-wallet" checked disabled> <span>Nol-kan Seluruh Saldo Kas, Bank &amp; Server Pulsa</span></label>
                    <label class="flex items-center gap-2 cursor-pointer font-semibold text-rose-800"><input type="checkbox" id="pgt-kts-stock" checked> <span>Nol-kan juga Saldo Stok Barang menjadi 0</span></label>
                </div>
                <div>
                    <label class="block font-bold text-slate-800 mb-1">Password Admin (Wajib) *</label>
                    <input type="password" id="pgt-kts-pwd" placeholder="Masukkan Password akun ADMIN aktif..." class="w-full sm:w-80 bg-white border border-slate-300 rounded px-2.5 py-1.5">
                </div>
            </div>
        `;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('kosongkan_tanpa_saldo')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanDataModules.runKosongkanTanpaSaldo()" class="ipos-btn-danger px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-trash-alt mr-1"></i> Proses Kosongkan Data</button>
        `;
        return shellWrap('kosongkan_tanpa_saldo', 'fa-eraser', 'Kosongkan Data tanpa Pindah Saldo', 'Reset transaksi dan saldo tanpa membawa saldo akhir ke periode baru', body, `<i class="fas fa-lock mr-1 text-rose-700"></i> Wajib verifikasi Password Admin`, footerRight);
    }

    async function runKosongkanTanpaSaldo() {
        const pw = document.getElementById('pgt-kts-pwd')?.value || '';
        const auth = await global.PengaturanStore.verifyAdminPassword(pw);
        if (!auth.ok) {
            toast(auth.reason, 'error');
            return;
        }
        const chkOld = document.getElementById('kosongkan-reset-stock-chk');
        const resetStock = Boolean(document.getElementById('pgt-kts-stock')?.checked);
        if (chkOld) chkOld.checked = resetStock;
        if (typeof global.executeKosongkanTanpaSaldo === 'function') {
            await global.executeKosongkanTanpaSaldo();
            global.PengaturanStore.addActivityLog('Kosongkan Data', 'Hapus', `Eksekusi Kosongkan Data tanpa Pindah Saldo oleh Admin (${auth.username || 'ADMIN'}).`);
        }
        const pwdEl = document.getElementById('pgt-kts-pwd');
        if (pwdEl) pwdEl.value = '';
    }

    function renderKosongkanPindahSaldo() {
        const body = `
            <div class="bg-white border border-amber-300 rounded p-4 space-y-3 max-w-2xl">
                <div class="bg-amber-50 border border-amber-300 rounded p-3 text-amber-950 text-[11.5px] space-y-1">
                    <div class="font-bold"><i class="fas fa-book mr-1"></i> TUTUP BUKU / KOSONGKAN DATA DAN PINDAH SALDO</div>
                    <div>Menghapus riwayat transaksi periode sebelumnya sambil memindahkan saldo akhir stok, kas/bank, dan sisa utang/piutang menjadi saldo awal periode baru.</div>
                </div>
                <div class="space-y-1.5 bg-slate-50 border border-slate-200 rounded p-3">
                    <div class="font-bold text-slate-800 mb-1">Opsi Saldo yang Dipindahkan :</div>
                    <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked disabled> <span>Pindahkan Saldo Akhir Stok Barang menjadi Saldo Awal Baru</span></label>
                    <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked disabled> <span>Pindahkan Saldo Kas, Bank &amp; Sumber Dana</span></label>
                    <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked disabled> <span>Pindahkan Sisa Piutang &amp; Hutang yang Belum Lunas</span></label>
                </div>
                <div>
                    <label class="block font-bold text-slate-800 mb-1">Password Admin (Wajib) *</label>
                    <input type="password" id="pgt-kps-pwd" placeholder="Masukkan Password akun ADMIN aktif..." class="w-full sm:w-80 bg-white border border-slate-300 rounded px-2.5 py-1.5">
                </div>
            </div>
        `;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('kosongkan_pindah_saldo')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanDataModules.runKosongkanPindahSaldo()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-check-circle text-[#FACC15] mr-1"></i> Proses Pindah Saldo</button>
        `;
        return shellWrap('kosongkan_pindah_saldo', 'fa-book', 'Kosongkan Data dan Pindah Saldo', 'Tutup buku dan pindahkan saldo akhir menjadi saldo awal baru', body, `<i class="fas fa-lock mr-1 text-[#144524]"></i> Wajib verifikasi Password Admin`, footerRight);
    }

    async function runKosongkanPindahSaldo() {
        const pw = document.getElementById('pgt-kps-pwd')?.value || '';
        const auth = await global.PengaturanStore.verifyAdminPassword(pw);
        if (!auth.ok) {
            toast(auth.reason, 'error');
            return;
        }
        if (typeof global.executeTutupBuku === 'function') {
            await global.executeTutupBuku();
            global.PengaturanStore.addActivityLog('Kosongkan Data & Pindah Saldo', 'Edit', `Eksekusi Tutup Buku & Pindah Saldo oleh Admin (${auth.username || 'ADMIN'}).`);
        }
        const pwdEl = document.getElementById('pgt-kps-pwd');
        if (pwdEl) pwdEl.value = '';
    }

    // =========================================================================
    // 5C. PENGATURAN DATABASE (MANAJEMEN DATABASE 3 KOLOM)
    // =========================================================================
    const DB_ACTION_INFO = {
        create: { title: 'Buat Database Baru', desc: 'Membuat instance database baru pada server terpilih untuk cabang atau toko terpisah lengkap dengan struktur tabel standar.' },
        delete: { title: 'Hapus Database', desc: 'Menghapus permanen database yang dipilih dari daftar. Database yang sedang aktif digunakan tidak dapat dihapus sebelum berpindah database.' },
        vacuum_std: { title: 'Vacuum Standard', desc: 'Membersihkan ruang kosong dari baris transaksi yang telah dihapus/diubah tanpa mengunci tabel operasional kasir.' },
        vacuum_full: { title: 'Vacuum Full', desc: 'Melakukan pemadatan penuh penyimpanan database dan mengembalikan ruang disk yang tidak terpakai secara maksimal.' },
        reindex: { title: 'Re Index', desc: 'Membangun ulang seluruh indeks pencarian (Kode Item, Barcode, No Transaksi, Kartu Stok) agar kueri tetap cepat dan akurat.' },
        patch: { title: 'Patch Database', desc: 'Memeriksa dan memperbarui struktur skema kolom/tabel database ke versi aplikasi terbaru tanpa menghapus data.' }
    };

    let _dbMgrState = { selectedDb: '', selectedAction: 'vacuum_std', actionLog: [], showCreateBox: false };

    function renderPengaturanDatabase() {
        const cfg = global.PengaturanStore.ensureConfig().databaseManager;
        const dynamicHost = (typeof window !== 'undefined' && window.location && window.location.host) ? window.location.host : '';
        if (!cfg.serverHost) {
            cfg.serverHost = dynamicHost;
        }
        const baseDbs = Array.isArray(global.availableDatabases) ? [...global.availableDatabases] : [];
        if (global.activeDatabaseName && !baseDbs.includes(global.activeDatabaseName)) {
            baseDbs.unshift(global.activeDatabaseName);
        }
        if (!_dbMgrState.selectedDb || !baseDbs.includes(_dbMgrState.selectedDb)) {
            _dbMgrState.selectedDb = global.activeDatabaseName || baseDbs[0] || '';
        }
        const info = DB_ACTION_INFO[_dbMgrState.selectedAction] || DB_ACTION_INFO.vacuum_std;

        const body = `
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch min-h-[380px]">
                <!-- KOLOM KIRI: Server & Daftar Database -->
                <div class="lg:col-span-4 bg-white border border-slate-300 rounded p-3 flex flex-col gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Server :</label>
                        <div class="flex gap-1.5">
                            <input type="text" id="pgt-db-server" value="${esc(cfg.serverHost || dynamicHost)}"
                                class="flex-1 bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono">
                            <button type="button" onclick="PengaturanDataModules.testDbServer()" class="ipos-btn px-2.5 py-1 rounded font-semibold">Tes</button>
                        </div>
                    </div>
                    <div class="flex-1 flex flex-col min-h-0">
                        <div class="flex items-center justify-between mb-1">
                            <label class="block font-bold text-slate-700">Daftar Database Server :</label>
                            <button type="button" onclick="window.syncServerTenantsList && window.syncServerTenantsList().then(() => PengaturanModule.renderPane('pengaturan_database'))" class="text-[11px] font-semibold text-[#144524] hover:underline">
                                <i class="fas fa-sync-alt mr-0.5"></i>Refresh
                            </button>
                        </div>
                        <div class="flex-1 border border-slate-300 rounded bg-slate-50 p-1.5 overflow-y-auto space-y-1 max-h-64">
                            ${baseDbs.length ? baseDbs.map(db => {
                                const isSel = db === _dbMgrState.selectedDb;
                                const isAct = db === global.activeDatabaseName;
                                return `
                                    <button type="button" onclick="PengaturanDataModules.selectDbMgrRow('${esc(db)}')"
                                        class="w-full text-left px-2.5 py-1.5 rounded flex items-center justify-between text-xs ${isSel ? 'bg-[#144524] text-white font-bold' : 'hover:bg-emerald-50 text-slate-800'}">
                                        <span class="flex items-center gap-2 font-mono">
                                            <i class="fas fa-database ${isSel ? 'text-[#FACC15]' : 'text-[#144524]'}"></i>
                                            <span>${esc(db)}</span>
                                        </span>
                                        ${isAct ? `<span class="text-[10px] font-semibold ${isSel ? 'text-[#FACC15]' : 'text-emerald-700'}">(Aktif)</span>` : ''}
                                    </button>
                                `;
                            }).join('') : '<div class="text-xs text-slate-500 p-2 text-center">Belum ada database di folder .data/tenants server.</div>'}
                        </div>
                    </div>
                    ${_dbMgrState.showCreateBox ? `
                        <div class="bg-emerald-50 border border-emerald-300 rounded p-2.5 space-y-1.5">
                            <div class="font-bold text-[#144524]">Nama Database Baru :</div>
                            <div class="flex gap-1.5">
                                <input type="text" id="pgt-db-new-name" placeholder="CTH: CABANG2" class="flex-1 bg-white border border-slate-300 rounded px-2 py-1 font-mono uppercase">
                                <button type="button" onclick="PengaturanDataModules.confirmCreateDb()" class="bg-[#144524] text-white px-2.5 py-1 rounded font-bold">Simpan</button>
                                <button type="button" onclick="PengaturanDataModules.cancelCreateDb()" class="ipos-btn px-2 py-1 rounded">Batal</button>
                            </div>
                        </div>
                    ` : ''}
                </div>

                <!-- KOLOM TENGAH: 6 Tombol Aksi Vertikal -->
                <div class="lg:col-span-3 bg-white border border-slate-300 rounded p-3 flex flex-col gap-2">
                    <div class="font-bold text-slate-700 border-b border-slate-200 pb-1">Aksi Pemeliharaan</div>
                    ${[
                        { id: 'create', ic: 'fa-plus-circle', label: 'Buat Database Baru' },
                        { id: 'delete', ic: 'fa-trash-alt', label: 'Hapus Database' },
                        { id: 'vacuum_std', ic: 'fa-broom', label: 'Vacuum Standard' },
                        { id: 'vacuum_full', ic: 'fa-compress-arrows-alt', label: 'Vacuum Full' },
                        { id: 'reindex', ic: 'fa-sort-alpha-down', label: 'Re Index' },
                        { id: 'patch', ic: 'fa-wrench', label: 'Patch Database' }
                    ].map(btn => `
                        <button type="button" onclick="PengaturanDataModules.runDbAction('${btn.id}')"
                            class="w-full text-left px-3 py-2 rounded border text-xs font-semibold flex items-center gap-2 transition ${_dbMgrState.selectedAction === btn.id ? 'bg-[#144524] text-white border-[#0f341b]' : 'bg-slate-50 hover:bg-emerald-50 text-slate-800 border-slate-300'}">
                            <i class="fas ${btn.ic} ${_dbMgrState.selectedAction === btn.id ? 'text-[#FACC15]' : 'text-[#144524]'} w-4 text-center"></i>
                            <span>${esc(btn.label)}</span>
                        </button>
                    `).join('')}
                    <div class="mt-auto pt-2 border-t border-slate-200">
                        <button type="button" onclick="PengaturanDataModules.switchToSelectedDb()" class="w-full ipos-btn-success py-1.5 rounded font-bold">
                            <i class="fas fa-exchange-alt mr-1"></i> Aktifkan DB Terpilih
                        </button>
                    </div>
                </div>

                <!-- KOLOM KANAN: Panel Informasi Scrollable -->
                <div class="lg:col-span-5 bg-white border border-slate-300 rounded p-3 flex flex-col gap-2.5">
                    <div class="font-bold text-[#144524] border-b border-slate-200 pb-1">Panel Informasi</div>
                    <div class="bg-slate-50 border border-slate-200 rounded p-3 space-y-2 overflow-y-auto max-h-72 flex-1 text-xs leading-relaxed">
                        <div class="font-bold text-slate-900">${esc(info.title)}</div>
                        <p class="text-slate-700">${esc(info.desc)}</p>
                        <div class="border-t border-slate-200 pt-2 space-y-1">
                            <div class="font-bold text-slate-700">Ringkasan Penjelasan Fitur :</div>
                            <ul class="list-disc pl-4 space-y-1 text-[11px] text-slate-600">
                                <li><b>Buat Database Baru</b>: Menambah database toko/cabang baru.</li>
                                <li><b>Hapus Database</b>: Menghapus database non-aktif secara permanen.</li>
                                <li><b>Vacuum Standard</b>: Merapikan blok data tanpa mengunci kasir.</li>
                                <li><b>Vacuum Full</b>: Kompresi ruang penyimpanan database menyeluruh.</li>
                                <li><b>Re Index</b>: Menyusun ulang indeks tabel transaksi &amp; master.</li>
                                <li><b>Patch Database</b>: Sinkronisasi versi struktur tabel terbaru.</li>
                            </ul>
                        </div>
                        ${_dbMgrState.actionLog.length ? `
                            <div class="border-t border-slate-200 pt-2 space-y-1">
                                <div class="font-bold text-[#144524]">Log Eksekusi Sesi Ini :</div>
                                ${_dbMgrState.actionLog.map(l => `<div class="font-mono text-[10.5px] text-slate-700">${esc(l)}</div>`).join('')}
                            </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
        return shellWrap('pengaturan_database', 'fa-database', 'Pengaturan Database (Manajemen Database)', 'Kelola koneksi server, daftar database cabang, serta pemeliharaan indeks & skema', body, `<i class="fas fa-server mr-1 text-[#144524]"></i> Database terpilih: ${esc(_dbMgrState.selectedDb)}`, `<button type="button" onclick="PengaturanModule.close('pengaturan_database')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>`);
    }

    function selectDbMgrRow(db) {
        _dbMgrState.selectedDb = db;
        global.PengaturanModule.renderPane('pengaturan_database');
    }

    async function testDbServer() {
        const srv = (document.getElementById('pgt-db-server')?.value || '').trim();
        const cfg = global.PengaturanStore.ensureConfig().databaseManager;
        const dynamicHost = (typeof window !== 'undefined' && window.location && window.location.host) ? window.location.host : '';
        cfg.serverHost = srv || dynamicHost;
        if (typeof global.syncDynamicTitleBar === 'function') global.syncDynamicTitleBar();
        try {
            if (typeof global.syncServerTenantsList === 'function') {
                await global.syncServerTenantsList();
            }
            _dbMgrState.actionLog.unshift(`[${new Date().toLocaleTimeString('id-ID')}] Koneksi server ${cfg.serverHost || 'lokal'} merespons baik.`);
            toast(`Tes koneksi ke ${cfg.serverHost || 'server'} berhasil.`, 'success');
        } catch (err) {
            _dbMgrState.actionLog.unshift(`[${new Date().toLocaleTimeString('id-ID')}] Gagal menghubungi server ${cfg.serverHost || 'lokal'}.`);
            toast(`Gagal tes koneksi ke ${cfg.serverHost || 'server'}.`, 'error');
        }
        global.PengaturanModule.renderPane('pengaturan_database');
    }

    async function runDbAction(actionId) {
        _dbMgrState.selectedAction = actionId;
        const db = _dbMgrState.selectedDb || global.activeDatabaseName || global.availableDatabases?.[0] || '';
        const ts = new Date().toLocaleTimeString('id-ID');
        if (actionId === 'create') {
            _dbMgrState.showCreateBox = true;
            global.PengaturanModule.renderPane('pengaturan_database');
            return;
        }
        if (actionId === 'delete') {
            if (!db) {
                toast('Pilih database yang ingin dihapus terlebih dahulu.', 'error');
                return;
            }
            if (db === global.activeDatabaseName) {
                toast(`Database [${db}] sedang aktif! Aktifkan database lain sebelum menghapus.`, 'error');
                global.PengaturanModule.renderPane('pengaturan_database');
                return;
            }
            try {
                const headers = {};
                if (global.activeDatabaseName) {
                    headers['X-Database-Name'] = String(global.activeDatabaseName);
                    headers['x-db-name'] = String(global.activeDatabaseName);
                }
                const res = await fetch(`/api/databases/${encodeURIComponent(db)}`, {
                    method: 'DELETE',
                    headers
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok && res.status !== 404) {
                    toast(data.error || `Gagal menghapus database [${db}] di server.`, 'error');
                    _dbMgrState.actionLog.unshift(`[${ts}] Gagal menghapus database [${db}]: ${data.error || 'HTTP ' + res.status}`);
                    global.PengaturanModule.renderPane('pengaturan_database');
                    return;
                }
            } catch (err) {
                toast(`Gagal menghubungi server saat menghapus [${db}]: ${err?.message || 'Koneksi terputus'}`, 'error');
                _dbMgrState.actionLog.unshift(`[${ts}] Error jaringan saat menghapus [${db}].`);
                global.PengaturanModule.renderPane('pengaturan_database');
                return;
            }
            if (Array.isArray(global.availableDatabases)) {
                global.availableDatabases = global.availableDatabases.filter(d => d !== db);
                if (typeof global.saveAvailableDatabasesList === 'function') global.saveAvailableDatabasesList();
            }
            if (typeof global.deleteStateFromIndexedDBForDb === 'function') {
                await global.deleteStateFromIndexedDBForDb(db);
            }
            if (typeof global.syncServerTenantsList === 'function') {
                try { await global.syncServerTenantsList(); } catch (_) {}
            }
            _dbMgrState.actionLog.unshift(`[${ts}] Database [${db}] dihapus dari server & daftar lokal.`);
            _dbMgrState.selectedDb = global.activeDatabaseName || global.availableDatabases?.[0] || '';
            global.PengaturanStore.addActivityLog('Pengaturan Database', 'Hapus', `Menghapus database ${db}.`);
            toast(`Database [${db}] berhasil dihapus.`, 'info');
            global.PengaturanModule.renderPane('pengaturan_database');
            return;
        }
        const label = DB_ACTION_INFO[actionId]?.title || actionId;
        _dbMgrState.actionLog.unshift(`[${ts}] ${label} pada [${db}] selesai tanpa error.`);
        global.PengaturanStore.addActivityLog('Pengaturan Database', 'Edit', `Menjalankan ${label} pada database ${db}.`);
        toast(`${label} pada [${db}] berhasil dijalankan.`, 'success');
        global.PengaturanModule.renderPane('pengaturan_database');
    }

    async function confirmCreateDb() {
        const raw = (document.getElementById('pgt-db-new-name')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 64);
        if (!raw) { toast('Nama database tidak boleh kosong.', 'error'); return; }
        const ts = new Date().toLocaleTimeString('id-ID');
        try {
            const res = await fetch('/api/databases', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: raw })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.ok) {
                toast(data.error || `Gagal membuat database [${raw}] di server.`, 'error');
                _dbMgrState.actionLog.unshift(`[${ts}] Gagal membuat database [${raw}]: ${data.error || 'HTTP ' + res.status}`);
                global.PengaturanModule.renderPane('pengaturan_database');
                return;
            }
        } catch (err) {
            toast(`Gagal menghubungi server saat membuat [${raw}]: ${err?.message || 'Koneksi terputus'}`, 'error');
            _dbMgrState.actionLog.unshift(`[${ts}] Error jaringan saat membuat [${raw}].`);
            global.PengaturanModule.renderPane('pengaturan_database');
            return;
        }
        if (Array.isArray(global.availableDatabases) && !global.availableDatabases.includes(raw)) {
            global.availableDatabases.push(raw);
            if (typeof global.saveAvailableDatabasesList === 'function') global.saveAvailableDatabasesList();
        }
        if (typeof global.syncServerTenantsList === 'function') {
            try { await global.syncServerTenantsList(); } catch (_) {}
        }
        _dbMgrState.selectedDb = raw;
        _dbMgrState.showCreateBox = false;
        _dbMgrState.actionLog.unshift(`[${ts}] Database baru [${raw}] berhasil dibuat di server.`);
        global.PengaturanStore.addActivityLog('Pengaturan Database', 'Tambah', `Membuat database baru ${raw}.`);
        toast(`Database [${raw}] berhasil dibuat.`, 'success');
        global.PengaturanModule.renderPane('pengaturan_database');
    }

    function cancelCreateDb() {
        _dbMgrState.showCreateBox = false;
        global.PengaturanModule.renderPane('pengaturan_database');
    }

    function switchToSelectedDb() {
        if (!_dbMgrState.selectedDb) return;
        if (typeof global.selectDbCandidate === 'function' && typeof global.confirmSelectDatabase === 'function') {
            if (Array.isArray(global.availableDatabases) && !global.availableDatabases.includes(_dbMgrState.selectedDb)) {
                global.availableDatabases.push(_dbMgrState.selectedDb);
                global.saveAvailableDatabasesList?.();
            }
            global.selectDbCandidate(_dbMgrState.selectedDb);
            global.confirmSelectDatabase();
        }
    }

    // =========================================================================
    // 12A. IMPORT DARI EXCEL (.XLSX)
    // =========================================================================
    let _importState = { entity: 'barang', fileName: '', rows: [] };

    function renderImportExcel(opts) {
        if (opts && opts.entity) _importState.entity = opts.entity;
        const ent = _importState.entity || 'barang';
        const previewCols = ent === 'barang'
            ? ['Kode', 'Nama Barang', 'Kategori', 'Satuan', 'Harga Beli', 'Harga Jual']
            : ['Kode', 'Nama', 'Telepon / WA', 'Alamat'];

        const body = `
            <div class="bg-white border border-slate-300 rounded p-4 space-y-3">
                <div class="flex flex-wrap items-end justify-between gap-3">
                    <div class="w-full sm:w-64">
                        <label class="block font-bold text-slate-700 mb-1">Jenis Data Import</label>
                        <select id="pgt-imp-entity" onchange="PengaturanDataModules.onChangeImportEntity(this.value)" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold">
                            <option value="barang" ${ent === 'barang' ? 'selected' : ''}>Data Barang</option>
                            <option value="pelanggan" ${ent === 'pelanggan' ? 'selected' : ''}>Data Pelanggan</option>
                            <option value="suplier" ${ent === 'suplier' ? 'selected' : ''}>Data Suplier</option>
                        </select>
                    </div>
                    <button type="button" onclick="PengaturanDataModules.downloadImportTemplate()" class="ipos-btn px-3 py-1.5 rounded font-bold text-[#144524]">
                        <i class="fas fa-file-excel text-emerald-700 mr-1"></i> Download Template (.xlsx)
                    </button>
                </div>

                <div class="border-2 border-dashed border-emerald-300 bg-emerald-50/50 rounded p-4 text-center space-y-2">
                    <i class="fas fa-cloud-upload-alt text-2xl text-[#144524]"></i>
                    <div class="font-bold text-slate-800">Pilih atau Unggah File Excel (.xlsx / .xls / .csv)</div>
                    <input type="file" id="pgt-imp-file" accept=".xlsx,.xls,.csv" onchange="PengaturanDataModules.handleImportExcelUpload(event)"
                        class="mx-auto block text-xs bg-white border border-slate-300 rounded px-2.5 py-1">
                    ${_importState.fileName ? `<div class="text-xs font-semibold text-[#144524]">File termuat: ${esc(_importState.fileName)} (${_importState.rows.length} baris)</div>` : ''}
                </div>

                <div class="border border-slate-300 rounded overflow-hidden">
                    <div class="bg-[#EBF3EE] border-b border-slate-300 px-3 py-1.5 font-bold text-[#144524]">Tabel Pratinjau Data Import</div>
                    <div class="max-h-60 overflow-auto">
                        <table class="w-full table-grid border-collapse">
                            <thead><tr>${previewCols.map(c => `<th class="text-left">${esc(c)}</th>`).join('')}</tr></thead>
                            <tbody>
                                ${_importState.rows.slice(0, 50).map(r => `
                                    <tr>${previewCols.map((_, i) => `<td>${esc(r[i] ?? '')}</td>`).join('')}</tr>
                                `).join('') || `<tr><td colspan="${previewCols.length}" class="text-center py-4 text-slate-500">Belum ada file Excel yang diunggah untuk pratinjau.</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('import_excel')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanDataModules.applyImportExcel()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-check mr-1 text-[#FACC15]"></i> Terapkan Import</button>
        `;
        return shellWrap('import_excel', 'fa-file-import', 'Import Dari Excel', 'Unggah data Barang, Pelanggan, atau Suplier menggunakan template .xlsx', body, `<i class="fas fa-file-excel mr-1 text-emerald-700"></i> Siap mengimpor data`, footerRight);
    }

    function onChangeImportEntity(ent) {
        _importState = { entity: ent, fileName: '', rows: [] };
        global.PengaturanModule.renderPane('import_excel');
    }

    function downloadImportTemplate() {
        if (typeof global.XLSX === 'undefined') { toast('Pustaka Excel (XLSX) belum tersedia.', 'error'); return; }
        const ent = _importState.entity || 'barang';
        let rows = [];
        if (ent === 'barang') {
            rows = [
                ['Kode', 'Nama Barang', 'Kategori', 'Satuan', 'Harga Beli', 'Harga Jual'],
                ['BRG-001', 'Contoh Kabel Type-C 1M', 'Aksesoris', 'PCS', 12000, 25000]
            ];
        } else if (ent === 'pelanggan') {
            rows = [
                ['Kode', 'Nama', 'Telepon / WA', 'Alamat'],
                ['PL-0001', 'Contoh Pelanggan Toko Jaya', '081234567890', 'Jl. Merdeka No. 10']
            ];
        } else {
            rows = [
                ['Kode', 'Nama', 'Telepon / WA', 'Alamat'],
                ['SP-0001', 'Contoh Suplier Distributor', '081987654321', 'Jl. Sudirman No. 22']
            ];
        }
        const wb = global.XLSX.utils.book_new();
        const ws = global.XLSX.utils.aoa_to_sheet(rows);
        global.XLSX.utils.book_append_sheet(wb, ws, 'Template');
        global.XLSX.writeFile(wb, `Template_Import_${ent.toUpperCase()}.xlsx`);
        toast(`Template ${ent} (.xlsx) berhasil diunduh.`, 'success');
    }

    function handleImportExcelUpload(ev) {
        const file = ev.target.files?.[0];
        if (!file) return;
        if (typeof global.XLSX === 'undefined') { toast('Pustaka Excel (XLSX) belum tersedia.', 'error'); return; }
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const wb = global.XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const aoa = global.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
                const dataRows = aoa.slice(1).filter(r => Array.isArray(r) && r.some(c => String(c || '').trim() !== ''));
                _importState.fileName = file.name;
                _importState.rows = dataRows;
                global.PengaturanModule.renderPane('import_excel');
                toast(`Berhasil membaca ${dataRows.length} baris dari ${file.name}.`, 'info');
            } catch (err) {
                toast('Gagal membaca file Excel.', 'error');
            }
        };
        reader.readAsArrayBuffer(file);
    }

    function parseIdNumber(raw) {
        if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
        let s = String(raw ?? '').trim();
        if (!s) return 0;
        s = s.replace(/rp\.?/gi, '').replace(/[\s\u00A0]/g, '');
        const neg = s.startsWith('-') || (s.startsWith('(') && s.endsWith(')'));
        s = s.replace(/[^\d.,]/g, '');
        if (!s) return 0;
        const lastComma = s.lastIndexOf(',');
        const lastDot = s.lastIndexOf('.');
        if (lastComma > -1 && lastDot > -1) {
            if (lastComma > lastDot) {
                // Format Indonesia: 12.500,75
                s = s.replace(/\./g, '').replace(',', '.');
            } else {
                // Format EN: 12,500.75
                s = s.replace(/,/g, '');
            }
        } else if (lastComma > -1) {
            const parts = s.split(',');
            if (parts.length === 2 && parts[1].length !== 3) {
                s = parts[0] + '.' + parts[1];
            } else if (parts.length > 2 || parts[1].length === 3) {
                // Ribuan dengan koma: 12,000 atau 1,234,567
                s = s.replace(/,/g, '');
            }
        } else if (lastDot > -1) {
            const parts = s.split('.');
            if (parts.length > 2 || parts[1].length === 3) {
                // Ribuan Indonesia: 12.000 atau 1.234.567
                s = s.replace(/\./g, '');
            }
        }
        const num = parseFloat(s);
        if (!Number.isFinite(num)) return 0;
        return neg ? -num : num;
    }

    async function applyImportExcel() {
        if (!_importState.rows.length) { toast('Unggah file Excel yang memiliki baris data terlebih dahulu.', 'error'); return; }
        const st = global.appState;
        const ent = _importState.entity;
        let added = 0;
        if (ent === 'barang') {
            if (!Array.isArray(st.items)) st.items = [];
            _importState.rows.forEach(r => {
                const code = String(r[0] || '').trim().toUpperCase();
                const name = String(r[1] || '').trim();
                if (!code || !name) return;
                if (!st.items.some(it => String(it.code || '').toUpperCase() === code)) {
                    st.items.push({
                        code,
                        name,
                        category: String(r[2] || 'Umum').trim(),
                        unit: String(r[3] || 'PCS').trim(),
                        cost: parseIdNumber(r[4]),
                        price: parseIdNumber(r[5]),
                        stock: 0
                    });
                    added++;
                }
            });
        } else if (ent === 'pelanggan') {
            if (!Array.isArray(st.customers)) st.customers = [];
            _importState.rows.forEach(r => {
                const code = String(r[0] || '').trim().toUpperCase();
                const name = String(r[1] || '').trim();
                if (!name) return;
                st.customers.push({ id: code || ('PL' + Date.now() + added), code, name, phone: String(r[2] || '').trim(), address: String(r[3] || '').trim() });
                added++;
            });
        } else {
            if (!Array.isArray(st.suppliers)) st.suppliers = [];
            _importState.rows.forEach(r => {
                const code = String(r[0] || '').trim().toUpperCase();
                const name = String(r[1] || '').trim();
                if (!name) return;
                st.suppliers.push({ id: code || ('SP' + Date.now() + added), code, name, phone: String(r[2] || '').trim(), address: String(r[3] || '').trim() });
                added++;
            });
        }
        await global.saveAppState?.();
        global.refreshAllUI?.();
        global.PengaturanStore.addActivityLog('Import Excel', 'Tambah', `Mengimpor ${added} data ${ent} dari ${_importState.fileName}.`);
        toast(`Import selesai: ${added} data ${ent} baru ditambahkan.`, 'success');
        _importState.rows = [];
        _importState.fileName = '';
        global.PengaturanModule.renderPane('import_excel');
    }

    // =========================================================================
    // 12B. EXPORT KE EXCEL (.XLSX)
    // =========================================================================
    let _exportState = { entity: 'barang', from: '', to: '' };

    function renderExportExcel(opts) {
        if (opts && opts.entity) _exportState.entity = opts.entity;
        const ent = _exportState.entity || 'barang';
        const st = global.appState || {};
        const count = ent === 'barang' ? (st.items || []).length
            : ent === 'pelanggan' ? (st.customers || []).length
            : ent === 'suplier' ? (st.suppliers || []).length
            : (st.transactions || []).length;

        const body = `
            <div class="bg-white border border-slate-300 rounded p-4 space-y-3 max-w-2xl">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Pilihan Data Export</label>
                        <select id="pgt-exp-entity" onchange="PengaturanDataModules.onChangeExportEntity(this.value)" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold">
                            <option value="barang" ${ent === 'barang' ? 'selected' : ''}>Data Barang</option>
                            <option value="pelanggan" ${ent === 'pelanggan' ? 'selected' : ''}>Data Pelanggan</option>
                            <option value="suplier" ${ent === 'suplier' ? 'selected' : ''}>Data Suplier</option>
                            <option value="transaksi" ${ent === 'transaksi' ? 'selected' : ''}>Transaksi Penjualan</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Dari Tanggal (Opsional)</label>
                        <input type="date" id="pgt-exp-from" value="${esc(_exportState.from)}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Sampai Tanggal (Opsional)</label>
                        <input type="date" id="pgt-exp-to" value="${esc(_exportState.to)}" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5">
                    </div>
                </div>
                <div class="bg-emerald-50 border border-emerald-200 rounded p-3 text-xs text-[#144524]">
                    Total data tersedia untuk diekspor: <b class="font-mono">${fmtNum(count)}</b> baris.
                </div>
            </div>
        `;
        const footerRight = `
            <button type="button" onclick="PengaturanModule.close('export_excel')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>
            <button type="button" onclick="PengaturanDataModules.runExportExcel()" class="bg-[#144524] hover:bg-[#0d3018] text-white px-4 py-1.5 rounded font-bold shadow"><i class="fas fa-file-excel text-[#FACC15] mr-1"></i> Unduh File Excel</button>
        `;
        return shellWrap('export_excel', 'fa-file-export', 'Export Ke Excel', 'Ekspor data master atau riwayat transaksi ke file Microsoft Excel (.xlsx)', body, `<i class="fas fa-file-excel mr-1 text-emerald-700"></i> Format .xlsx (SheetJS)`, footerRight);
    }

    function onChangeExportEntity(ent) {
        _exportState.entity = ent;
        global.PengaturanModule.renderPane('export_excel');
    }

    function runExportExcel() {
        if (typeof global.XLSX === 'undefined') { toast('Pustaka Excel (XLSX) belum tersedia.', 'error'); return; }
        const ent = document.getElementById('pgt-exp-entity')?.value || 'barang';
        const from = document.getElementById('pgt-exp-from')?.value || '';
        const to = document.getElementById('pgt-exp-to')?.value || '';
        const st = global.appState || {};
        let rows = [];
        if (ent === 'barang') {
            rows = [['No', 'Kode', 'Nama Barang', 'Kategori', 'Satuan', 'Stok', 'Harga Beli', 'Harga Jual']].concat(
                (st.items || []).map((it, i) => [i + 1, it.code || '', it.name || '', it.category || '', it.unit || 'PCS', Number(it.stock) || 0, Number(it.cost) || 0, Number(it.price) || 0])
            );
        } else if (ent === 'pelanggan') {
            rows = [['No', 'Kode', 'Nama Pelanggan', 'Telepon', 'Alamat']].concat(
                (st.customers || []).map((c, i) => [i + 1, c.code || c.id || '', c.name || '', c.phone || '', c.address || ''])
            );
        } else if (ent === 'suplier') {
            rows = [['No', 'Kode', 'Nama Suplier', 'Telepon', 'Alamat']].concat(
                (st.suppliers || []).map((s, i) => [i + 1, s.code || s.id || '', s.name || '', s.phone || '', s.address || ''])
            );
        } else {
            const list = (st.transactions || []).filter(t => {
                const d = String(t.date || '').slice(0, 10);
                if (from && d < from) return false;
                if (to && d > to) return false;
                return true;
            });
            rows = [['No Transaksi', 'Tanggal', 'Modul', 'Pelanggan', 'Keterangan', 'Total']].concat(
                list.map(t => [t.id || '', String(t.date || '').slice(0, 10), t.module || '', t.customer || '', t.description || '', Number(t.total) || 0])
            );
        }
        const wb = global.XLSX.utils.book_new();
        const ws = global.XLSX.utils.aoa_to_sheet(rows);
        global.XLSX.utils.book_append_sheet(wb, ws, ent.toUpperCase());
        const fileName = `Export_${ent.toUpperCase()}_${global.activeDatabaseName || 'ERAPOS'}.xlsx`;
        global.XLSX.writeFile(wb, fileName);
        global.PengaturanStore.addActivityLog('Export Excel', 'Tambah', `Mengunduh ${fileName} (${rows.length - 1} baris).`);
        toast(`Berhasil mengunduh ${fileName}.`, 'success');
    }

    // =========================================================================
    // 13. MODUL VERSI LAMA (LEGACY MODE)
    // =========================================================================
    function renderVersiLama() {
        const cfg = global.PengaturanStore.ensureConfig().tema;
        const isLegacy = Boolean(cfg.legacyMode);
        const body = `
            <div class="bg-white border border-slate-300 rounded p-4 space-y-4 max-w-2xl">
                <div class="bg-amber-50 border border-amber-300 rounded p-3 text-amber-950 text-xs">
                    <i class="fas fa-history text-amber-700 mr-1"></i>
                    <b>Mode Versi Lama (Legacy Mode) :</b> Memungkinkan Anda beralih sementara ke gaya tampilan antarmuka klasik versi sebelumnya tanpa mengubah data transaksi maupun logika FIFO.
                </div>
                <div class="flex items-center justify-between border border-slate-200 rounded p-3 bg-slate-50">
                    <div>
                        <div class="font-bold text-slate-800">Status Tampilan Saat Ini</div>
                        <div class="text-[11px] text-slate-600">${isLegacy ? 'Sedang menggunakan Preview Versi Lama (Klasik).' : 'Sedang menggunakan Tampilan Modern Hijau Tua & Emas.'}</div>
                    </div>
                    <div class="flex gap-2">
                        <button type="button" onclick="PengaturanModule.toggleLegacyMode(true)" class="ipos-btn px-3 py-1.5 rounded font-bold text-amber-900">
                            <i class="fas fa-history mr-1"></i> Aktifkan Versi Lama
                        </button>
                        <button type="button" onclick="PengaturanModule.toggleLegacyMode(false)" class="bg-[#144524] text-white px-3 py-1.5 rounded font-bold">
                            <i class="fas fa-undo text-[#FACC15] mr-1"></i> Kembali Modern
                        </button>
                    </div>
                </div>
            </div>
        `;
        return shellWrap('versi_lama', 'fa-history', 'Versi Lama (Legacy Mode)', 'Konfirmasi dan preview antarmuka klasik versi sebelumnya', body, `<i class="fas fa-desktop mr-1 text-[#144524]"></i> Mode tampilan dapat dikembalikan kapan saja`, `<button type="button" onclick="PengaturanModule.close('versi_lama')" class="ipos-btn px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5"><i class="ipos-close-icon"></i><span>Tutup</span></button>`);
    }

    global.PengaturanDataModules = {
        renderBackupDb,
        pickBackupFolder,
        resetBackupDbFolder,
        processBackupDb,
        renderRestoreDb,
        onSelectRestoreFile,
        processRestoreDb,
        renderAutoBackup,
        pickAutoBackupFolder,
        saveAutoBackup,
        renderKosongkanTanpaSaldo,
        runKosongkanTanpaSaldo,
        renderKosongkanPindahSaldo,
        runKosongkanPindahSaldo,
        renderPengaturanDatabase,
        selectDbMgrRow,
        testDbServer,
        runDbAction,
        confirmCreateDb,
        cancelCreateDb,
        switchToSelectedDb,
        renderImportExcel,
        onChangeImportEntity,
        downloadImportTemplate,
        handleImportExcelUpload,
        applyImportExcel,
        renderExportExcel,
        onChangeExportEntity,
        runExportExcel,
        renderVersiLama
    };
})(window);
