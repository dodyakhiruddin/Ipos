/**
 * active-db-badge.js
 * 1. Memaksa user memilih database di /databases jika belum ada database aktif (ala iPOS 5).
 * 2. Menyimpan database aktif per-tab/jendela & menyisipkan header 'x-db-name' di setiap fetch().
 * 3. Menampilkan badge info nama database aktif di pojok kanan bawah.
 */
(function () {
  // 1. Ambil nama database dari URL (?db=...) atau sessionStorage jendela ini
  const params = new URLSearchParams(window.location.search);
  const urlDb = params.get('db');

  if (urlDb) {
    sessionStorage.setItem('erapos_active_db', urlDb);
  }

  const activeDb = sessionStorage.getItem('erapos_active_db') || '';

  // 2. Jika belum ada database yang dipilih & bukan di halaman /databases atau /wizard,
  //    otomatis arahkan ke halaman pilih database (seperti iPOS 5)
  const currentPath = window.location.pathname;
  const isSetupPage = currentPath.startsWith('/databases') || currentPath.startsWith('/wizard');
  if (!activeDb && !isSetupPage) {
    window.location.replace('/databases');
    return;
  }

  // 3. Intercept fetch() agar setiap API request otomatis membawa header 'x-db-name'
  if (activeDb && typeof window.fetch === 'function') {
    const originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init = {}) {
      const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
      if (!headers.has('x-db-name')) {
        headers.set('x-db-name', activeDb);
      }
      return originalFetch(input, { ...init, headers });
    };
  }

  // 4. Tampilkan badge nama database aktif di pojok kanan bawah (tanpa tombol ganti langsung)
  function mountBadge() {
    if (!activeDb || document.getElementById('erapos-active-db-badge')) return;

    const badge = document.createElement('div');
    badge.id = 'erapos-active-db-badge';
    badge.style.cssText = [
      'position:fixed',
      'bottom:6px',
      'right:10px',
      'z-index:99999',
      'display:flex',
      'align-items:center',
      'gap:8px',
      'padding:3px 10px',
      'border-radius:999px',
      'background:#0f172a',
      'color:#f8fafc',
      'font-family:Inter,system-ui,sans-serif',
      'font-size:11px',
      'font-weight:600',
      'box-shadow:0 2px 8px rgba(0,0,0,0.25)',
      'border:1px solid #334155',
      'pointer-events:none'
    ].join(';');

    const dot = document.createElement('span');
    dot.style.cssText = 'width:7px;height:7px;border-radius:50%;background:#10b981;display:inline-block;';

    const label = document.createElement('span');
    label.textContent = `DB: ${activeDb}`;

    badge.appendChild(dot);
    badge.appendChild(label);
    document.body.appendChild(badge);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountBadge);
  } else {
    mountBadge();
  }
})();