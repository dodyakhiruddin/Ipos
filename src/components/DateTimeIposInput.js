/**
 * DateTimeIposInput.js
 * Komponen input & dropdown Tanggal + Jam tunggal bergaya iPOS 5 (format DD/MM/YYYY HH.mm)
 * untuk seluruh form transaksi (PO, SO, Pembelian, Penjualan, Perakitan Voucher/Perdana).
 *
 * Perilaku New vs Edit:
 * - Mode Baru ('new'): jam belum dikunci sebelum Simpan [F11]; selama user tidak mengubah jam
 *   secara manual, tampilan mengikuti jam saat ini dan saat Simpan [F11] ditekan sistem
 *   mengambil jam real-time saat tombol Simpan ditekan.
 * - Mode Edit ('edit'): menampilkan tanggal & jam asli dari database (DD/MM/YYYY HH.mm),
 *   dan bebas diedit manual atau via picker lalu disimpan kembali.
 */
(function (global) {
    'use strict';

    const MONTHS_ID = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

    const WIB_OFFSET_MS = 7 * 60 * 60 * 1000; // Asia/Jakarta (UTC+7, tanpa DST)
    const WIB_OFFSET_STR = '+07:00';

    const pad2 = (n) => String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');

    function getWibParts(dateObj) {
        const base = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
        const shifted = new Date(base.getTime() + WIB_OFFSET_MS);
        const year = shifted.getUTCFullYear();
        const month = shifted.getUTCMonth() + 1;
        const day = shifted.getUTCDate();
        const hours = shifted.getUTCHours();
        const minutes = shifted.getUTCMinutes();
        const seconds = shifted.getUTCSeconds();
        return {
            year,
            month,
            day,
            hours,
            minutes,
            seconds,
            ymd: `${year}-${pad2(month)}-${pad2(day)}`,
            hm: `${pad2(hours)}.${pad2(minutes)}`,
            hms: `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`
        };
    }

    function buildWibIso(ymd, hms) {
        const safeYmd = /^\d{4}-\d{2}-\d{2}$/.test(String(ymd || '')) ? String(ymd) : getTodayYmd();
        const rawTime = String(hms || '00:00:00').trim().replace(/\./g, ':');
        const m = rawTime.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
        const safeHms = m
            ? `${pad2(Math.min(23, Math.max(0, Number(m[1]) || 0)))}:${pad2(Math.min(59, Math.max(0, Number(m[2]) || 0)))}:${pad2(Math.min(59, Math.max(0, Number(m[3]) || 0)))}`
            : '00:00:00';
        return `${safeYmd}T${safeHms}${WIB_OFFSET_STR}`;
    }

    function getTodayYmd() {
        return getWibParts().ymd;
    }

    function getNowHm() {
        return getWibParts().hm;
    }

    function getNowHms() {
        return getWibParts().hms;
    }

    function isValidCalendarDate(year, month, day) {
        if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) return false;
        const d = new Date(year, month - 1, day);
        return d.getFullYear() === year && (d.getMonth() + 1) === month && d.getDate() === day;
    }

    function formatDisplay(ymd, hm) {
        if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return '';
        const [y, m, d] = ymd.split('-');
        const safeHm = /^\d{2}\.\d{2}$/.test(String(hm || '')) ? hm : '00.00';
        return `${d}/${m}/${y} ${safeHm}`;
    }

    function resolveEl(idOrEl) {
        if (!idOrEl) return null;
        if (typeof idOrEl === 'string') return document.getElementById(idOrEl);
        return idOrEl;
    }

    function extractFromIsoOrDate(isoOrDate, fallbackTime) {
        const raw = String(isoOrDate || '').trim();
        let ymd = '';
        let hm = '';
        let hms = '';
        let origIso = '';

        const parseFallbackTime = (ft) => {
            const s = String(ft || '').trim().replace(/\./g, ':');
            const m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
            if (!m) return null;
            const hh = Math.min(23, Math.max(0, Number(m[1]) || 0));
            const mm = Math.min(59, Math.max(0, Number(m[2]) || 0));
            const ss = Math.min(59, Math.max(0, Number(m[3]) || 0));
            return { hm: `${pad2(hh)}.${pad2(mm)}`, hms: `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}` };
        };

        const fb = parseFallbackTime(fallbackTime);

        if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
            ymd = raw;
            if (fb) {
                hm = fb.hm;
                hms = fb.hms;
                origIso = buildWibIso(ymd, hms);
            } else {
                hm = '00.00';
                hms = '00:00:00';
                origIso = buildWibIso(ymd, '00:00:00');
            }
        } else if (raw) {
            const naiveMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/);
            if (naiveMatch) {
                ymd = `${naiveMatch[1]}-${naiveMatch[2]}-${naiveMatch[3]}`;
                hm = `${naiveMatch[4]}.${naiveMatch[5]}`;
                hms = `${naiveMatch[4]}:${naiveMatch[5]}:${naiveMatch[6] || '00'}`;
                origIso = buildWibIso(ymd, hms);
            } else {
                const d = new Date(raw);
                if (!isNaN(d.getTime())) {
                    const p = getWibParts(d);
                    ymd = p.ymd;
                    hm = p.hm;
                    hms = p.hms;
                    origIso = buildWibIso(ymd, hms);
                    if (fb && !raw.includes('T')) {
                        hm = fb.hm;
                        hms = fb.hms;
                        origIso = buildWibIso(ymd, hms);
                    }
                }
            }
        }

        if (!ymd) {
            ymd = getTodayYmd();
            hm = fb ? fb.hm : getNowHm();
            hms = fb ? fb.hms : getNowHms();
        }
        return { ymd, hm, hms, origIso };
    }

    /**
     * Parse input teks user:
     * Mendukung:
     * - DD/MM/YYYY HH.mm atau DD/MM/YYYY HH:mm
     * - DD-MM-YYYY HH.mm / DD-MM-YYYY HH:mm
     * - DD/MM/YYYY (tanpa jam)
     * - YYYY-MM-DD HH.mm / YYYY-MM-DDTHH:mm
     * - DDMMYYYYHHmm atau DDMMYYYY HHmm
     */
    function parseUserInput(rawText) {
        const raw = String(rawText || '').trim();
        if (!raw) return null;

        // 1. DD/MM/YYYY [HH.mm[:ss]] or DD-MM-YYYY
        let m = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{1,2})[.:](\d{1,2})(?:[.:](\d{1,2}))?)?$/);
        if (m) {
            const day = Number(m[1]);
            const month = Number(m[2]);
            const year = Number(m[3]);
            if (!isValidCalendarDate(year, month, day)) return null;
            const ymd = `${year}-${pad2(month)}-${pad2(day)}`;
            if (m[4] !== undefined && m[5] !== undefined) {
                const hh = Number(m[4]);
                const mm = Number(m[5]);
                if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
                return { ymd, hm: `${pad2(hh)}.${pad2(mm)}`, hasTime: true };
            }
            return { ymd, hm: null, hasTime: false };
        }

        // 2. YYYY-MM-DD [HH.mm / HH:mm]
        m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2})[.:](\d{1,2})(?:[.:](\d{1,2}))?)?$/);
        if (m) {
            const year = Number(m[1]);
            const month = Number(m[2]);
            const day = Number(m[3]);
            if (!isValidCalendarDate(year, month, day)) return null;
            const ymd = `${year}-${pad2(month)}-${pad2(day)}`;
            if (m[4] !== undefined && m[5] !== undefined) {
                const hh = Number(m[4]);
                const mm = Number(m[5]);
                if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
                return { ymd, hm: `${pad2(hh)}.${pad2(mm)}`, hasTime: true };
            }
            return { ymd, hm: null, hasTime: false };
        }

        // 3. Compact digits: DDMMYYYY[HHmm]
        const digits = raw.replace(/\s+/g, '');
        m = digits.match(/^(\d{2})(\d{2})(\d{4})(?:(\d{2})(\d{2}))?$/);
        if (m) {
            const day = Number(m[1]);
            const month = Number(m[2]);
            const year = Number(m[3]);
            if (!isValidCalendarDate(year, month, day)) return null;
            const ymd = `${year}-${pad2(month)}-${pad2(day)}`;
            if (m[4] !== undefined && m[5] !== undefined) {
                const hh = Number(m[4]);
                const mm = Number(m[5]);
                if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
                return { ymd, hm: `${pad2(hh)}.${pad2(mm)}`, hasTime: true };
            }
            return { ymd, hm: null, hasTime: false };
        }

        return null;
    }

    function applyParsedToElement(el, parsed, normalizeText) {
        if (!el || !parsed) return false;
        const prevYmd = el.dataset.dtYmd || getTodayYmd();
        const prevHm = el.dataset.dtHm || getNowHm();
        const mode = el.dataset.dtMode || 'new';

        let nextHm = parsed.hasTime ? parsed.hm : (mode === 'new' && el.dataset.dtManualTime !== '1' ? getNowHm() : prevHm);
        if (parsed.hasTime) {
            if (mode === 'new') {
                if (parsed.hm !== prevHm && parsed.hm !== getNowHm()) {
                    el.dataset.dtManualTime = '1';
                }
            } else {
                if (parsed.hm !== (el.dataset.dtOrigHm || prevHm)) {
                    el.dataset.dtManualTime = '1';
                }
            }
        }
        el.dataset.dtYmd = parsed.ymd;
        el.dataset.dtHm = nextHm;
        if (normalizeText) {
            el.value = formatDisplay(parsed.ymd, nextHm);
        }
        return prevYmd !== parsed.ymd || prevHm !== nextHm;
    }

    // ==================== POPOVER PICKER SINGLETON ====================
    let popoverEl = null;
    let activeInput = null;
    let viewYear = getWibParts().year;
    let viewMonth = getWibParts().month - 1; // 0-11

    function ensurePopover() {
        if (popoverEl && document.body.contains(popoverEl)) return popoverEl;
        popoverEl = document.createElement('div');
        popoverEl.id = 'ipos-dt-popover';
        popoverEl.className = 'ipos-dt-popover hidden';
        popoverEl.setAttribute('role', 'dialog');
        popoverEl.setAttribute('aria-label', 'Pilih Tanggal dan Jam');
        popoverEl.innerHTML = `
            <div class="ipos-dt-pop-hdr">
                <button type="button" class="ipos-dt-nav" data-dt-act="prev-month" title="Bulan Sebelumnya"><i class="fas fa-chevron-left"></i></button>
                <div class="ipos-dt-month-title">
                    <select class="ipos-dt-sel-month" data-dt-act="sel-month" aria-label="Bulan"></select>
                    <select class="ipos-dt-sel-year" data-dt-act="sel-year" aria-label="Tahun"></select>
                </div>
                <button type="button" class="ipos-dt-nav" data-dt-act="next-month" title="Bulan Berikutnya"><i class="fas fa-chevron-right"></i></button>
            </div>
            <div class="ipos-dt-weekdays">${DAYS_ID.map(d => `<span>${d}</span>`).join('')}</div>
            <div class="ipos-dt-grid" data-dt-grid></div>
            <div class="ipos-dt-timebar">
                <span class="ipos-dt-time-lbl"><i class="far fa-clock mr-1"></i>Jam :</span>
                <div class="ipos-dt-time-spin">
                    <input type="text" maxlength="2" inputmode="numeric" class="ipos-dt-time-num" data-dt-act="hh" aria-label="Jam">
                    <div class="ipos-dt-spin-btns">
                        <button type="button" data-dt-act="hh-up" tabindex="-1" title="Tambah Jam"><i class="fas fa-caret-up"></i></button>
                        <button type="button" data-dt-act="hh-dn" tabindex="-1" title="Kurangi Jam"><i class="fas fa-caret-down"></i></button>
                    </div>
                </div>
                <span class="ipos-dt-time-sep">.</span>
                <div class="ipos-dt-time-spin">
                    <input type="text" maxlength="2" inputmode="numeric" class="ipos-dt-time-num" data-dt-act="mm" aria-label="Menit">
                    <div class="ipos-dt-spin-btns">
                        <button type="button" data-dt-act="mm-up" tabindex="-1" title="Tambah Menit"><i class="fas fa-caret-up"></i></button>
                        <button type="button" data-dt-act="mm-dn" tabindex="-1" title="Kurangi Menit"><i class="fas fa-caret-down"></i></button>
                    </div>
                </div>
                <span class="ipos-dt-live-badge hidden" data-dt-live-badge title="Jam mengikuti waktu real-time saat Simpan [F11]">Otomatis</span>
            </div>
            <div class="ipos-dt-pop-ftr">
                <button type="button" class="ipos-dt-ftr-btn" data-dt-act="now">Sekarang</button>
                <button type="button" class="ipos-dt-ftr-btn ipos-dt-ftr-ok" data-dt-act="ok">OK</button>
            </div>
        `;
        document.body.appendChild(popoverEl);

        const monthSel = popoverEl.querySelector('[data-dt-act="sel-month"]');
        if (monthSel) {
            monthSel.innerHTML = MONTHS_ID.map((m, idx) => `<option value="${idx}">${m}</option>`).join('');
        }
        const yearSel = popoverEl.querySelector('[data-dt-act="sel-year"]');
        if (yearSel) {
            const curY = new Date().getFullYear();
            let opts = '';
            for (let y = curY - 15; y <= curY + 10; y++) {
                opts += `<option value="${y}">${y}</option>`;
            }
            yearSel.innerHTML = opts;
        }

        popoverEl.addEventListener('mousedown', (e) => {
            // Keep focus inside popover/controls without prematurely blurring target input
            if (e.target.tagName !== 'SELECT' && e.target.tagName !== 'INPUT') {
                e.preventDefault();
            }
        });

        popoverEl.addEventListener('click', (e) => {
            const actEl = e.target.closest('[data-dt-act], [data-dt-ymd]');
            if (!actEl || !activeInput) return;

            if (actEl.dataset.dtYmd) {
                const pickedYmd = actEl.dataset.dtYmd;
                const mode = activeInput.dataset.dtMode || 'new';
                const hm = (mode === 'new' && activeInput.dataset.dtManualTime !== '1')
                    ? getNowHm()
                    : (activeInput.dataset.dtHm || getNowHm());
                const changed = activeInput.dataset.dtYmd !== pickedYmd;
                activeInput.dataset.dtYmd = pickedYmd;
                activeInput.dataset.dtHm = hm;
                activeInput.value = formatDisplay(pickedYmd, hm);
                const [y, m] = pickedYmd.split('-').map(Number);
                viewYear = y;
                viewMonth = m - 1;
                renderCalendar();
                if (changed) notifyChange(activeInput);
                return;
            }

            const act = actEl.dataset.dtAct;
            if (act === 'prev-month') {
                viewMonth--;
                if (viewMonth < 0) { viewMonth = 11; viewYear--; }
                renderCalendar();
            } else if (act === 'next-month') {
                viewMonth++;
                if (viewMonth > 11) { viewMonth = 0; viewYear++; }
                renderCalendar();
            } else if (act === 'hh-up' || act === 'hh-dn' || act === 'mm-up' || act === 'mm-dn') {
                stepTime(act);
            } else if (act === 'now') {
                const ymd = getTodayYmd();
                const hm = getNowHm();
                activeInput.dataset.dtYmd = ymd;
                activeInput.dataset.dtHm = hm;
                if ((activeInput.dataset.dtMode || 'new') === 'new') {
                    activeInput.dataset.dtManualTime = '0';
                } else {
                    activeInput.dataset.dtManualTime = '1';
                }
                activeInput.value = formatDisplay(ymd, hm);
                const nowParts = getWibParts();
                viewYear = nowParts.year;
                viewMonth = nowParts.month - 1;
                renderCalendar();
                notifyChange(activeInput);
            } else if (act === 'ok') {
                const target = activeInput;
                closePopover();
                if (target) target.focus();
            }
        });

        popoverEl.addEventListener('change', (e) => {
            if (!activeInput) return;
            const act = e.target?.dataset?.dtAct;
            if (act === 'sel-month') {
                viewMonth = Math.max(0, Math.min(11, Number(e.target.value) || 0));
                renderCalendar();
            } else if (act === 'sel-year') {
                viewYear = Number(e.target.value) || new Date().getFullYear();
                renderCalendar();
            } else if (act === 'hh' || act === 'mm') {
                commitPopoverTimeInputs();
            }
        });

        popoverEl.addEventListener('input', (e) => {
            if (!activeInput) return;
            const act = e.target?.dataset?.dtAct;
            if (act === 'hh' || act === 'mm') {
                e.target.value = e.target.value.replace(/\D/g, '').slice(0, 2);
                if (e.target.value.length === 2) {
                    commitPopoverTimeInputs(false);
                }
            }
        });

        popoverEl.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                const target = activeInput;
                closePopover();
                if (target) target.focus();
            } else if (e.key === 'Enter' && (e.target?.dataset?.dtAct === 'hh' || e.target?.dataset?.dtAct === 'mm')) {
                e.preventDefault();
                commitPopoverTimeInputs(true);
                const target = activeInput;
                closePopover();
                if (target) target.focus();
            }
        });

        return popoverEl;
    }

    function stepTime(act) {
        if (!activeInput) return;
        const curHm = activeInput.dataset.dtHm || getNowHm();
        const [curH, curM] = curHm.split('.').map(n => Number(n) || 0);
        let hh = curH;
        let mm = curM;
        if (act === 'hh-up') hh = (hh + 1) % 24;
        else if (act === 'hh-dn') hh = (hh + 23) % 24;
        else if (act === 'mm-up') mm = (mm + 1) % 60;
        else if (act === 'mm-dn') mm = (mm + 59) % 60;
        applyTimeChange(hh, mm);
    }

    function commitPopoverTimeInputs(padInput = true) {
        if (!popoverEl || !activeInput) return;
        const hhEl = popoverEl.querySelector('[data-dt-act="hh"]');
        const mmEl = popoverEl.querySelector('[data-dt-act="mm"]');
        const hh = Math.max(0, Math.min(23, parseInt(hhEl?.value || '0', 10) || 0));
        const mm = Math.max(0, Math.min(59, parseInt(mmEl?.value || '0', 10) || 0));
        if (padInput) {
            if (hhEl) hhEl.value = pad2(hh);
            if (mmEl) mmEl.value = pad2(mm);
        }
        applyTimeChange(hh, mm, padInput);
    }

    function applyTimeChange(hh, mm, updateInputs = true) {
        if (!activeInput) return;
        const nextHm = `${pad2(hh)}.${pad2(mm)}`;
        const prevHm = activeInput.dataset.dtHm || '';
        const ymd = activeInput.dataset.dtYmd || getTodayYmd();
        activeInput.dataset.dtHm = nextHm;
        activeInput.dataset.dtManualTime = '1';
        activeInput.value = formatDisplay(ymd, nextHm);
        if (updateInputs && popoverEl) {
            const hhEl = popoverEl.querySelector('[data-dt-act="hh"]');
            const mmEl = popoverEl.querySelector('[data-dt-act="mm"]');
            if (hhEl) hhEl.value = pad2(hh);
            if (mmEl) mmEl.value = pad2(mm);
        }
        syncLiveBadge();
        if (prevHm !== nextHm) notifyChange(activeInput);
    }

    function syncLiveBadge() {
        if (!popoverEl || !activeInput) return;
        const badge = popoverEl.querySelector('[data-dt-live-badge]');
        if (!badge) return;
        const isAuto = (activeInput.dataset.dtMode || 'new') === 'new' && activeInput.dataset.dtManualTime !== '1';
        badge.classList.toggle('hidden', !isAuto);
    }

    function renderCalendar() {
        if (!popoverEl || !activeInput) return;
        const monthSel = popoverEl.querySelector('[data-dt-act="sel-month"]');
        const yearSel = popoverEl.querySelector('[data-dt-act="sel-year"]');
        const gridEl = popoverEl.querySelector('[data-dt-grid]');
        if (!gridEl) return;

        if (monthSel) monthSel.value = String(viewMonth);
        if (yearSel) {
            if (!yearSel.querySelector(`option[value="${viewYear}"]`)) {
                const opt = document.createElement('option');
                opt.value = String(viewYear);
                opt.textContent = String(viewYear);
                yearSel.appendChild(opt);
            }
            yearSel.value = String(viewYear);
        }

        const todayYmd = getTodayYmd();
        const selYmd = activeInput.dataset.dtYmd || todayYmd;
        const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0=Min
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

        const cells = [];
        for (let i = firstDayOfWeek - 1; i >= 0; i--) {
            const day = daysInPrevMonth - i;
            let py = viewYear, pm = viewMonth;
            if (pm === 0) { pm = 12; py--; }
            const ymd = `${py}-${pad2(pm)}-${pad2(day)}`;
            cells.push(`<button type="button" class="ipos-dt-day other${ymd === selYmd ? ' selected' : ''}" data-dt-ymd="${ymd}">${day}</button>`);
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const ymd = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
            const cls = ['ipos-dt-day'];
            if (ymd === todayYmd) cls.push('today');
            if (ymd === selYmd) cls.push('selected');
            cells.push(`<button type="button" class="${cls.join(' ')}" data-dt-ymd="${ymd}">${day}</button>`);
        }
        const rem = (7 - (cells.length % 7)) % 7;
        for (let day = 1; day <= rem; day++) {
            let ny = viewYear, nm = viewMonth + 2;
            if (nm > 12) { nm = 1; ny++; }
            const ymd = `${ny}-${pad2(nm)}-${pad2(day)}`;
            cells.push(`<button type="button" class="ipos-dt-day other${ymd === selYmd ? ' selected' : ''}" data-dt-ymd="${ymd}">${day}</button>`);
        }
        gridEl.innerHTML = cells.join('');

        const hm = activeInput.dataset.dtHm || getNowHm();
        const [hh, mm] = hm.split('.');
        const hhEl = popoverEl.querySelector('[data-dt-act="hh"]');
        const mmEl = popoverEl.querySelector('[data-dt-act="mm"]');
        if (hhEl && document.activeElement !== hhEl) hhEl.value = hh || '00';
        if (mmEl && document.activeElement !== mmEl) mmEl.value = mm || '00';
        syncLiveBadge();
    }

    function positionPopover(inputEl) {
        if (!popoverEl || !inputEl) return;
        const wrap = inputEl.closest('.ipos-dt-wrap') || inputEl;
        const rect = wrap.getBoundingClientRect();
        const popW = 248;
        const popH = popoverEl.offsetHeight || 276;
        const vw = window.innerWidth || document.documentElement.clientWidth;
        const vh = window.innerHeight || document.documentElement.clientHeight;

        let left = rect.left;
        if (left + popW > vw - 8) left = Math.max(8, vw - popW - 8);
        if (left < 8) left = 8;

        let top = rect.bottom + 3;
        if (top + popH > vh - 8 && rect.top - popH - 3 > 8) {
            top = rect.top - popH - 3;
        }
        popoverEl.style.left = `${Math.round(left)}px`;
        popoverEl.style.top = `${Math.round(top)}px`;
    }

    function openPopover(inputEl) {
        if (!inputEl || inputEl.disabled) return;
        const pop = ensurePopover();
        if (activeInput === inputEl && !pop.classList.contains('hidden')) {
            closePopover();
            return;
        }
        const parsed = parseUserInput(inputEl.value);
        if (parsed) applyParsedToElement(inputEl, parsed, true);

        activeInput = inputEl;
        const ymd = inputEl.dataset.dtYmd || getTodayYmd();
        const [y, m] = ymd.split('-').map(Number);
        viewYear = y || new Date().getFullYear();
        viewMonth = (m ? m - 1 : new Date().getMonth());

        pop.classList.remove('hidden');
        renderCalendar();
        positionPopover(inputEl);
    }

    function closePopover() {
        if (popoverEl) popoverEl.classList.add('hidden');
        activeInput = null;
    }

    function notifyChange(inputEl) {
        if (!inputEl) return;
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // ==================== EVENT DELEGATION ====================
    let _delegatedBound = false;
    function bindGlobalEvents() {
        if (_delegatedBound) return;
        _delegatedBound = true;

        document.addEventListener('click', (e) => {
            const btn = e.target.closest('.ipos-dt-btn');
            if (btn) {
                e.preventDefault();
                e.stopPropagation();
                const wrap = btn.closest('.ipos-dt-wrap');
                const input = wrap ? wrap.querySelector('[data-ipos-dt-input]') : null;
                if (input) {
                    input.focus();
                    openPopover(input);
                }
                return;
            }
            if (popoverEl && !popoverEl.classList.contains('hidden')) {
                if (!popoverEl.contains(e.target) && !e.target.closest('.ipos-dt-wrap')) {
                    closePopover();
                }
            }
        });

        document.addEventListener('input', (e) => {
            const el = e.target;
            if (!el || !el.matches || !el.matches('[data-ipos-dt-input]')) return;
            const parsed = parseUserInput(el.value);
            if (parsed) {
                applyParsedToElement(el, parsed, false);
                if (activeInput === el && popoverEl && !popoverEl.classList.contains('hidden')) {
                    const [y, m] = parsed.ymd.split('-').map(Number);
                    viewYear = y;
                    viewMonth = m - 1;
                    renderCalendar();
                }
            }
        });

        document.addEventListener('blur', (e) => {
            const el = e.target;
            if (!el || !el.matches || !el.matches('[data-ipos-dt-input]')) return;
            const parsed = parseUserInput(el.value);
            if (parsed) {
                const changed = applyParsedToElement(el, parsed, true);
                if (changed) notifyChange(el);
            } else if (el.dataset.dtYmd) {
                // Restore last valid value
                el.value = formatDisplay(el.dataset.dtYmd, el.dataset.dtHm || getNowHm());
            }
        }, true);

        document.addEventListener('keydown', (e) => {
            const el = e.target;
            if (!el || !el.matches || !el.matches('[data-ipos-dt-input]')) return;
            if ((e.altKey && e.key === 'ArrowDown') || e.key === 'F4') {
                e.preventDefault();
                e.stopPropagation();
                openPopover(el);
            } else if (e.key === 'Escape' && popoverEl && !popoverEl.classList.contains('hidden')) {
                e.preventDefault();
                e.stopPropagation();
                closePopover();
            } else if (e.key === 'Enter') {
                const parsed = parseUserInput(el.value);
                if (parsed) {
                    const changed = applyParsedToElement(el, parsed, true);
                    if (changed) notifyChange(el);
                }
                if (popoverEl && !popoverEl.classList.contains('hidden')) {
                    e.preventDefault();
                    closePopover();
                }
            }
        });

        window.addEventListener('resize', () => {
            if (activeInput && popoverEl && !popoverEl.classList.contains('hidden')) {
                positionPopover(activeInput);
            }
        });
    }

    bindGlobalEvents();

    // ==================== PUBLIC API ====================
    const DateTimeIposInput = {
        setNew(idOrEl, initialYmd) {
            const el = resolveEl(idOrEl);
            if (!el) return;
            const ymd = (initialYmd && /^\d{4}-\d{2}-\d{2}$/.test(initialYmd)) ? initialYmd : getTodayYmd();
            const hm = getNowHm();
            el.dataset.dtMode = 'new';
            el.dataset.dtManualTime = '0';
            el.dataset.dtYmd = ymd;
            el.dataset.dtHm = hm;
            el.dataset.dtOrigIso = '';
            el.dataset.dtOrigYmd = '';
            el.dataset.dtOrigHm = '';
            el.dataset.dtOrigHms = '';
            el.value = formatDisplay(ymd, hm);
            if (activeInput === el) closePopover();
        },

        setEdit(idOrEl, isoOrDate, fallbackTime) {
            const el = resolveEl(idOrEl);
            if (!el) return;
            const info = extractFromIsoOrDate(isoOrDate, fallbackTime);
            el.dataset.dtMode = 'edit';
            el.dataset.dtManualTime = '0';
            el.dataset.dtYmd = info.ymd;
            el.dataset.dtHm = info.hm;
            el.dataset.dtOrigIso = info.origIso || '';
            el.dataset.dtOrigYmd = info.ymd;
            el.dataset.dtOrigHm = info.hm;
            el.dataset.dtOrigHms = info.hms;
            el.value = formatDisplay(info.ymd, info.hm);
            if (activeInput === el) closePopover();
        },

        /**
         * Resolves final { dateYmd, timeStr ('HH:mm:ss'), hm ('HH.mm'), iso } on Simpan [F11] or Preview.
         */
        resolveSaveData(idOrEl, oldIso) {
            const el = resolveEl(idOrEl);
            if (!el) {
                const nowParts = getWibParts();
                return {
                    dateYmd: nowParts.ymd,
                    timeStr: nowParts.hms,
                    hm: nowParts.hm,
                    iso: oldIso || buildWibIso(nowParts.ymd, nowParts.hms)
                };
            }

            // Commit any unblurred valid text typed by user
            const parsed = parseUserInput(el.value);
            if (parsed) applyParsedToElement(el, parsed, true);

            const mode = el.dataset.dtMode || (oldIso ? 'edit' : 'new');
            const manualTime = el.dataset.dtManualTime === '1';
            const ymd = el.dataset.dtYmd || getTodayYmd();

            if (mode === 'new') {
                if (!manualTime) {
                    const nowParts = getWibParts();
                    const hms = nowParts.hms;
                    const hm = nowParts.hm;
                    const iso = buildWibIso(ymd, hms);
                    el.dataset.dtHm = hm;
                    el.value = formatDisplay(ymd, hm);
                    return { dateYmd: ymd, timeStr: hms, hm, iso };
                } else {
                    const hm = el.dataset.dtHm || getNowHm();
                    const hms = `${hm.replace('.', ':')}:00`;
                    const iso = buildWibIso(ymd, hms);
                    return { dateYmd: ymd, timeStr: hms, hm, iso };
                }
            }

            // Edit mode
            const hm = el.dataset.dtHm || el.dataset.dtOrigHm || getNowHm();
            const origIso = oldIso || el.dataset.dtOrigIso || '';
            const origYmd = el.dataset.dtOrigYmd || (origIso ? extractFromIsoOrDate(origIso).ymd : '');
            const origHm = el.dataset.dtOrigHm || (origIso ? extractFromIsoOrDate(origIso).hm : '');
            const origHms = el.dataset.dtOrigHms || (origIso ? extractFromIsoOrDate(origIso).hms : `${hm.replace('.', ':')}:00`);

            if (origIso && ymd === origYmd && hm === origHm) {
                return { dateYmd: ymd, timeStr: origHms, hm, iso: origIso };
            }
            if (ymd !== origYmd && hm === origHm && origHms) {
                return { dateYmd: ymd, timeStr: origHms, hm, iso: buildWibIso(ymd, origHms) };
            }
            const hms = `${hm.replace('.', ':')}:00`;
            return {
                dateYmd: ymd,
                timeStr: hms,
                hm,
                iso: buildWibIso(ymd, hms)
            };
        },

        resolvePreviewData(idOrEl, oldIso) {
            const el = resolveEl(idOrEl);
            if (!el) {
                const nowParts = getWibParts();
                return { dateYmd: nowParts.ymd, timeStr: nowParts.hms, hm: nowParts.hm, iso: oldIso || buildWibIso(nowParts.ymd, nowParts.hms) };
            }
            const parsed = parseUserInput(el.value);
            if (parsed) applyParsedToElement(el, parsed, false);
            const ymd = el.dataset.dtYmd || getTodayYmd();
            const mode = el.dataset.dtMode || (oldIso ? 'edit' : 'new');
            const hm = (mode === 'new' && el.dataset.dtManualTime !== '1') ? getNowHm() : (el.dataset.dtHm || getNowHm());
            const hms = (mode === 'edit' && oldIso && ymd === el.dataset.dtOrigYmd && hm === el.dataset.dtOrigHm)
                ? (el.dataset.dtOrigHms || `${hm.replace('.', ':')}:00`)
                : `${hm.replace('.', ':')}:00`;
            return {
                dateYmd: ymd,
                timeStr: hms,
                hm,
                iso: buildWibIso(ymd, hms)
            };
        },

        getDateYmd(idOrEl) {
            const el = resolveEl(idOrEl);
            if (!el) return '';
            const parsed = parseUserInput(el.value);
            if (parsed) return parsed.ymd;
            if (el.dataset.dtYmd) return el.dataset.dtYmd;
            if (/^\d{4}-\d{2}-\d{2}$/.test(String(el.value || '').trim())) return el.value.trim();
            return '';
        },

        getFingerprint(el) {
            if (!el) return '';
            const mode = el.dataset.dtMode || 'new';
            const manualTime = el.dataset.dtManualTime === '1';
            const ymd = DateTimeIposInput.getDateYmd(el) || el.value || '';
            if (mode === 'new' && !manualTime) {
                return `new:${ymd}`;
            }
            const hm = el.dataset.dtHm || '';
            return `${mode}:${ymd}:${hm}`;
        },

        getStateSnapshot(idOrEl) {
            const el = resolveEl(idOrEl);
            if (!el) return null;
            return {
                value: el.value,
                dtMode: el.dataset.dtMode || 'new',
                dtManualTime: el.dataset.dtManualTime || '0',
                dtYmd: el.dataset.dtYmd || '',
                dtHm: el.dataset.dtHm || '',
                dtOrigIso: el.dataset.dtOrigIso || '',
                dtOrigYmd: el.dataset.dtOrigYmd || '',
                dtOrigHm: el.dataset.dtOrigHm || '',
                dtOrigHms: el.dataset.dtOrigHms || ''
            };
        },

        restoreStateSnapshot(idOrEl, snap) {
            const el = resolveEl(idOrEl);
            if (!el || !snap || typeof snap !== 'object') return;
            el.dataset.dtMode = snap.dtMode || 'new';
            el.dataset.dtManualTime = snap.dtManualTime || '0';
            el.dataset.dtYmd = snap.dtYmd || '';
            el.dataset.dtHm = snap.dtHm || '';
            el.dataset.dtOrigIso = snap.dtOrigIso || '';
            el.dataset.dtOrigYmd = snap.dtOrigYmd || '';
            el.dataset.dtOrigHm = snap.dtOrigHm || '';
            el.dataset.dtOrigHms = snap.dtOrigHms || '';
            if (el.dataset.dtMode === 'new' && el.dataset.dtManualTime !== '1' && el.dataset.dtYmd) {
                const nowHm = getNowHm();
                el.dataset.dtHm = nowHm;
                el.value = formatDisplay(el.dataset.dtYmd, nowHm);
            } else if (snap.value !== undefined) {
                el.value = snap.value;
            }
        },

        tickLiveInputs() {
            const nowHm = getNowHm();
            document.querySelectorAll('[data-ipos-dt-input]').forEach((el) => {
                if (!el.id) return; // only active tab / non-stashed inputs need visual tick
                if (el.dataset.dtMode !== 'new' || el.dataset.dtManualTime === '1') return;
                if (document.activeElement === el) return;
                if (activeInput === el && popoverEl && !popoverEl.classList.contains('hidden')) return;
                const ymd = el.dataset.dtYmd || getTodayYmd();
                if (el.dataset.dtHm !== nowHm || !el.value) {
                    el.dataset.dtHm = nowHm;
                    el.value = formatDisplay(ymd, nowHm);
                }
            });
        },

        formatDisplayFromIso(isoOrDate) {
            const raw = String(isoOrDate || '').trim();
            if (!raw) return '-';
            if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
                const [y, m, d] = raw.split('-');
                return `${d}/${m}/${y} 00.00`;
            }
            const naiveMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})/);
            if (naiveMatch && !/[Z+\-]\d{2}:?\d{2}$|Z$/i.test(raw)) {
                return `${naiveMatch[3]}/${naiveMatch[2]}/${naiveMatch[1]} ${naiveMatch[4]}.${naiveMatch[5]}`;
            }
            const d = new Date(raw);
            if (!isNaN(d.getTime())) {
                const p = getWibParts(d);
                return `${pad2(p.day)}/${pad2(p.month)}/${p.year} ${p.hm}`;
            }
            return raw;
        },

        closePopover
    };

    global.DateTimeIposInput = DateTimeIposInput;
})(window);
