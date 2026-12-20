import { checkLicenseStatus } from './licenseManager.js';
import dbModule from './db.js';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getFifoState,
  createStockLayer,
  consumeFifo,
  recalculateItemFifo,
  recalculateAllFifo,
  reverseFifoDoc,
  reconcileInDocLayers,
  reconcileOpeningLayers,
  deduplicateOpeningLayers,
  migrateExistingStockToFifo,
  setAccountingPeriodStatus,
  syncFifoToSupabase,
  listAllTenantIds,
  createFifoSnapshot,
  restoreFifoSnapshot,
  discardFifoSnapshot,
  repairInconsistentFifoLayers,
  resetOpeningLayers,
  hydrateFifoStore,
  rebuildPairsFromDocuments,
  renameItemCode
} from './src/server/fifoEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3010;
const HOST = '0.0.0.0';

const BASE_DATA_DIR = process.env.ERAPOS_DATA_DIR || process.env.USER_DATA_PATH || path.resolve(__dirname, '.data');
const DATA_DIR = path.join(BASE_DATA_DIR, 'tenants');
fs.mkdirSync(DATA_DIR, { recursive: true });

const SERVER_BOOT_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const tenantCache = new Map();
const sseSubscribers = new Map();
let serverActiveDatabase = null;

function sanitizeTenantId(raw) {
  const tid = String(raw || '').trim();
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(tid)) return null;
  return tid;
}

function normalizeTenantDbName(raw) {
  let s = String(raw || '').trim();
  if (!s) return null;
  if (s.toLowerCase().startsWith('tenant_')) s = s.slice(7);
  s = s.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{1,64}$/.test(s)) return null;
  return s;
}

function setServerActiveDatabase(rawOrTid) {
  const clean = normalizeTenantDbName(rawOrTid);
  if (clean) serverActiveDatabase = clean;
  return clean;
}

function resolveServerActiveDatabase(databases) {
  if (!Array.isArray(databases) || databases.length === 0) return serverActiveDatabase || null;
  if (serverActiveDatabase && databases.some(d => d.name === serverActiveDatabase)) {
    return serverActiveDatabase;
  }
  const sortedByRecent = [...databases].sort((a, b) => {
    const aHas = (a.size || 0) > 2 ? 1 : 0;
    const bHas = (b.size || 0) > 2 ? 1 : 0;
    if (aHas !== bHas) return bHas - aHas;
    return (b.mtimeMs || 0) - (a.mtimeMs || 0);
  });
  return sortedByRecent[0]?.name || databases[0]?.name || null;
}

function getTenantFilePath(tid) {
  const filePath = path.resolve(DATA_DIR, `${tid}.json`);
  if (!filePath.startsWith(DATA_DIR + path.sep)) return null;
  return filePath;
}

function readTenantRecord(tid) {
  if (tenantCache.has(tid)) return tenantCache.get(tid);
  const filePath = getTenantFilePath(tid);
  if (!filePath || !fs.existsSync(filePath)) {
    const empty = { version: 0, updatedAt: null, payload: null };
    tenantCache.set(tid, empty);
    return empty;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const rec = {
      version: Number.isInteger(parsed?.version) && parsed.version >= 0 ? parsed.version : 0,
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : null,
      payload: parsed?.payload && typeof parsed.payload === 'object' ? parsed.payload : null
    };
    tenantCache.set(tid, rec);
    return rec;
  } catch (e) {
    console.warn(`Failed reading tenant ${tid}:`, e);
    return { version: 0, updatedAt: null, payload: null };
  }
}

function writeTenantRecord(tid, rec) {
  const filePath = getTenantFilePath(tid);
  if (!filePath) throw new Error('Invalid tenant path');
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(rec), 'utf8');
  fs.renameSync(tmpPath, filePath);
  tenantCache.set(tid, rec);
}

function sanitizePayloadForServer(payload) {
  const clean = JSON.parse(JSON.stringify(payload));
  if (clean && clean.settings && typeof clean.settings === 'object') {
    delete clean.settings.supabaseKey;
    delete clean.settings.supabaseUrl;
  }
  return clean;
}

function broadcastTenantUpdate(tid, rec) {
  const subs = sseSubscribers.get(tid);
  if (!subs || subs.size === 0) return;
  const bookEpoch = Number(rec?.payload?.settings?.bookEpoch) || 0;
  const msg = `event: update\ndata: ${JSON.stringify({ version: rec.version, bookEpoch, updatedAt: rec.updatedAt, serverBootId: SERVER_BOOT_ID })}\n\n`;
  for (const res of subs) {
    try {
      res.write(msg);
    } catch (_) {
      subs.delete(res);
    }
  }
}

app.use(express.json({ limit: '25mb' }));

const ALLOWED_EXTRA_ORIGINS = new Set(
  String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
);

function isAllowedCorsOrigin(origin, reqHost) {
  if (!origin || origin === 'null') return false;
  if (ALLOWED_EXTRA_ORIGINS.has(origin)) return true;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (reqHost && parsed.host.toLowerCase() === String(reqHost).toLowerCase()) return true;
    const isLoopback = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (isLoopback && (!parsed.port || Number(parsed.port) === PORT)) return true;
  } catch (_) {
    return false;
  }
  return false;
}

function timingSafeTextEqual(a, b) {
  const bufA = Buffer.from(String(a ?? ''), 'utf8');
  const bufB = Buffer.from(String(b ?? ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyStoredPassword(stored, plain) {
  const s = String(stored ?? '');
  const p = String(plain ?? '');
  if (!s || !p) return false;
  if (s.startsWith('pbkdf2$')) {
    const parts = s.split('$');
    if (parts.length !== 4) return false;
    const iter = parseInt(parts[1], 10);
    if (!(iter > 0) || iter > 10000000) return false;
    try {
      const salt = Buffer.from(parts[2], 'hex');
      const expected = Buffer.from(parts[3], 'hex');
      if (!salt.length || !expected.length) return false;
      const derived = crypto.pbkdf2Sync(p, salt, iter, expected.length, 'sha256');
      return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    } catch (_) {
      return false;
    }
  }
  return timingSafeTextEqual(s, p);
}

function findTenantIdForDb(dbName) {
  const clean = normalizeTenantDbName(dbName);
  if (!clean) return null;
  const candidates = [`tenant_${clean}`, clean];
  for (const cand of candidates) {
    const safe = sanitizeTenantId(cand);
    if (!safe) continue;
    const fp = getTenantFilePath(safe);
    if (fp && fs.existsSync(fp)) return safe;
  }
  return null;
}

function deleteTenantFile(tid) {
  const safe = sanitizeTenantId(tid);
  if (!safe) return false;
  const fp = getTenantFilePath(safe);
  tenantCache.delete(safe);
  if (fp && fs.existsSync(fp)) {
    fs.unlinkSync(fp);
    return true;
  }
  return false;
}

// Batasi CORS hanya ke origin same-host, loopback lokal, atau daftar ALLOWED_ORIGINS
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  const allowed = isAllowedCorsOrigin(origin, req.headers.host);
  if (origin) {
    res.setHeader('Vary', 'Origin');
    if (allowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-db-name, X-Database-Name, Authorization');
    } else if (req.method === 'OPTIONS') {
      return res.status(403).json({ ok: false, error: 'Origin tidak diizinkan oleh kebijakan CORS.' });
    }
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

function getRequestedDbFromHeaders(req) {
  const raw = req?.headers?.['x-database-name'] || req?.headers?.['x-db-name'] || '';
  return normalizeTenantDbName(raw);
}

function listCombinedDatabases() {
  const seen = new Set();
  const list = [];

  // 1. Dari file SQLite (.db) di folder data
  try {
    const sqliteDbs = dbModule.listDatabases();
    for (const raw of sqliteDbs) {
      const clean = normalizeTenantDbName(raw);
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      list.push({ name: clean, source: 'sqlite' });
    }
  } catch (err) {
    console.warn('Gagal membaca daftar database SQLite:', err?.message || err);
  }

  // 2. Dari file tenant JSON (.data/tenants) bila ada
  try {
    const files = fs.existsSync(DATA_DIR) ? fs.readdirSync(DATA_DIR) : [];
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const stem = file.slice(0, -5);
      const clean = normalizeTenantDbName(stem);
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      list.push({ name: clean, source: 'tenant' });
    }
  } catch (err) {
    console.warn('Gagal membaca daftar tenant JSON:', err?.message || err);
  }

  list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

// Endpoint kompatibel: daftar database aktif
app.get('/api/databases', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const items = listCombinedDatabases();
    const headerDb = getRequestedDbFromHeaders(req);
    const activeDatabase = headerDb || resolveServerActiveDatabase(items);
    res.json({
      ok: true,
      serverBootId: SERVER_BOOT_ID,
      activeDatabase,
      databases: items.map((d) => d.name)
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err?.message || 'Gagal membaca daftar database.' });
  }
});

// Endpoint kompatibel: ambil database yang sedang aktif
app.get('/api/databases/active', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const items = listCombinedDatabases();
  const headerDb = getRequestedDbFromHeaders(req);
  const activeDatabase = headerDb || resolveServerActiveDatabase(items);
  res.json({
    ok: true,
    activeDatabase,
    serverBootId: SERVER_BOOT_ID
  });
});

// Endpoint kompatibel: pilih / aktifkan database
app.post('/api/databases/select', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const raw = req.body?.name || req.body?.dbName || req.body?.database || req.body?.tenantId || req.headers?.['x-database-name'] || req.headers?.['x-db-name'];
  const clean = normalizeTenantDbName(raw);
  if (!clean) {
    return res.status(400).json({ ok: false, error: 'Nama database tidak valid.' });
  }
  try {
    // Jika file SQLite ada, buka/validasi tanpa mengubah skema
    const dbPath = path.resolve(dbModule.getDataDir(), `${clean}.db`);
    if (dbPath.startsWith(path.resolve(dbModule.getDataDir()) + path.sep) && fs.existsSync(dbPath)) {
      dbModule.getDatabase(clean);
    }
    setServerActiveDatabase(clean);
    return res.json({ ok: true, activeDatabase: clean, database: clean, serverBootId: SERVER_BOOT_ID });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Gagal memilih database.' });
  }
});

// Endpoint buat database tenant baru secara aman
app.post('/api/databases', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const raw = req.body?.name || req.body?.dbName || req.body?.database || '';
  const clean = normalizeTenantDbName(raw);
  if (!clean) {
    return res.status(400).json({ ok: false, error: 'Nama database tidak valid (gunakan huruf, angka, garis bawah, atau tanda hubung).' });
  }
  try {
    const existingTid = findTenantIdForDb(clean);
    const dbDir = path.resolve(dbModule.getDataDir());
    const sqlitePath = path.resolve(dbDir, `${clean}.db`);
    const sqliteExists = sqlitePath.startsWith(dbDir + path.sep) && fs.existsSync(sqlitePath);
    if (existingTid || sqliteExists) {
      return res.status(409).json({ ok: false, error: `Database "${clean}" sudah ada.` });
    }
    const tid = sanitizeTenantId(`tenant_${clean}`);
    if (!tid) {
      return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid.' });
    }
    const nextRec = {
      version: 1,
      updatedAt: new Date().toISOString(),
      payload: {
        settings: {
          storeName: clean,
          bookEpoch: Date.now()
        },
        users: [],
        items: [],
        transactions: []
      }
    };
    writeTenantRecord(tid, nextRec);
    return res.status(201).json({ ok: true, name: clean, tenantId: tid, serverBootId: SERVER_BOOT_ID });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Gagal membuat database baru.' });
  }
});

// Endpoint hapus database (tenant JSON dan/atau file SQLite .db) secara aman
app.delete('/api/databases/:name', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const clean = normalizeTenantDbName(req.params.name);
  if (!clean) {
    return res.status(400).json({ ok: false, error: 'Nama database tidak valid.' });
  }
  const activeHeaderDb = getRequestedDbFromHeaders(req);
  if (activeHeaderDb && activeHeaderDb === clean) {
    return res.status(409).json({ ok: false, error: `Database "${clean}" sedang aktif digunakan.` });
  }
  try {
    let removed = false;
    const tid = findTenantIdForDb(clean);
    if (tid) {
      removed = deleteTenantFile(tid) || removed;
    }
    // Hapus file SQLite bila ada (dengan batas path ketat)
    const safeSqlite = dbModule.sanitizeDbName(clean);
    const dbDir = path.resolve(dbModule.getDataDir());
    const dbPath = path.resolve(dbDir, `${safeSqlite}.db`);
    if (dbPath.startsWith(dbDir + path.sep) && fs.existsSync(dbPath)) {
      dbModule.closeAllDatabases();
      fs.unlinkSync(dbPath);
      if (fs.existsSync(`${dbPath}-wal`)) fs.unlinkSync(`${dbPath}-wal`);
      if (fs.existsSync(`${dbPath}-shm`)) fs.unlinkSync(`${dbPath}-shm`);
      removed = true;
    }
    if (!removed) {
      return res.status(404).json({ ok: false, error: `Database "${clean}" tidak ditemukan di server.` });
    }
    if (serverActiveDatabase === clean) {
      serverActiveDatabase = null;
    }
    return res.json({ ok: true, deleted: clean, serverBootId: SERVER_BOOT_ID });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Gagal menghapus database.' });
  }
});

// Endpoint untuk menyimpan hasil Wizard 3 Langkah
app.post('/api/wizard/save', (req, res) => {
  const result = dbModule.saveWizardConfig(req.body);
  if (result.ok) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

// Endpoint untuk melihat daftar database (.db) yang sudah dibuat
app.get('/api/wizard/databases', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, databases: dbModule.listDatabases() });
});

// Endpoint untuk verifikasi Login sebelum membuka database (Multi-Database)
app.post('/api/auth/login', (req, res) => {
  const { dbName, username, password } = req.body || {};
  const cleanDb = normalizeTenantDbName(dbName);
  const cleanUser = String(username || '').trim();
  const rawPass = String(password ?? '');
  if (!cleanDb || !cleanUser || !rawPass) {
    return res.status(400).json({ ok: false, error: 'Database, User, dan Password wajib diisi.' });
  }
  try {
    // Pastikan koneksi database SQLite tersedia bila file .db ada
    const dbDir = path.resolve(dbModule.getDataDir());
    const dbPath = path.resolve(dbDir, `${cleanDb}.db`);
    if (dbPath.startsWith(dbDir + path.sep) && fs.existsSync(dbPath)) {
      dbModule.getDatabase(cleanDb);
    }

    // 1. Verifikasi terhadap env ADMIN_DEFAULT_PASSWORD bila dikonfigurasi operator server
    const envAdminPass = String(process.env.ADMIN_DEFAULT_PASSWORD || '');
    if (envAdminPass && cleanUser.toLowerCase() === 'admin' && timingSafeTextEqual(rawPass, envAdminPass)) {
      return res.json({ ok: true, dbName: cleanDb, user: { username: 'admin', role: 'ADMIN' } });
    }

    // 2. Verifikasi terhadap daftar users di record tenant JSON
    const tid = findTenantIdForDb(cleanDb);
    const rec = tid ? readTenantRecord(tid) : null;
    const users = Array.isArray(rec?.payload?.users) ? rec.payload.users : [];
    if (users.length === 0) {
      return res.status(401).json({
        ok: false,
        error: 'Belum ada akun pengguna terdaftar pada database ini. Konfigurasi akun admin atau variabel ADMIN_DEFAULT_PASSWORD di server.'
      });
    }

    const matchedUser = users.find(
      u => u && String(u.username || '').trim().toLowerCase() === cleanUser.toLowerCase()
    );
    if (!matchedUser || !verifyStoredPassword(matchedUser.password, rawPass)) {
      return res.status(401).json({ ok: false, error: 'User atau Password salah!' });
    }

    return res.json({
      ok: true,
      dbName: cleanDb,
      user: {
        username: matchedUser.username,
        role: matchedUser.role || 'KASIR',
        location: matchedUser.location || ''
      }
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Endpoint untuk Backup file database (.db)
app.post('/api/wizard/backup', (req, res) => {
  const { dbName } = req.body || {};
  if (!dbName) return res.status(400).json({ ok: false, error: 'Nama database wajib diisi.' });
  try {
    const result = dbModule.backupDatabase(dbName);
    return res.json({ ok: true, backupPath: result.backupPath || result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Endpoint untuk Hapus file database (.db) secara aman
app.delete('/api/wizard/databases/:name', (req, res) => {
  const rawName = req.params.name;
  if (!rawName) return res.status(400).json({ ok: false, error: 'Nama database tidak valid.' });
  try {
    const safeName = dbModule.sanitizeDbName(rawName);
    const dbPath = path.join(dbModule.getDataDir(), `${safeName}.db`);
    if (!fs.existsSync(dbPath)) {
      return res.status(404).json({ ok: false, error: 'Database tidak ditemukan.' });
    }
    // Tutup semua koneksi di pool agar file tidak terkunci Windows
    dbModule.closeAllDatabases();
    fs.unlinkSync(dbPath);
    if (fs.existsSync(`${dbPath}-wal`)) fs.unlinkSync(`${dbPath}-wal`);
    if (fs.existsSync(`${dbPath}-shm`)) fs.unlinkSync(`${dbPath}-shm`);
    return res.json({ ok: true, deleted: safeName });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Route untuk membuka halaman Wizard Database Baru
app.get('/wizard', (req, res) => {
  res.sendFile(path.join(__dirname, 'wizard-db.html'));
});

// Route untuk membuka halaman Koneksi Database (Gaya iPOS 5)
app.get('/databases', (req, res) => {
  res.sendFile(path.join(__dirname, 'databases.html'));
});

const PUBLIC_DIR = path.resolve(__dirname, 'public');
const SRC_COMPONENTS_DIR = path.resolve(__dirname, 'src', 'components');
const SRC_ASSETS_DIR = path.resolve(__dirname, 'src', 'assets');

const ALLOWED_ROOT_FILES = new Set([
  '/index.html',
  '/databases.html',
  '/wizard-db.html',
  '/activation.html',
  '/license-server.html',
  '/active-db-badge.js',
  '/sw.js',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/favicon.ico'
]);

const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico']);

function setNoCacheForCode(res, filePath) {
  if (filePath.endsWith('sw.js') || filePath.endsWith('.html') || filePath.endsWith('.js') || filePath.endsWith('.webmanifest')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
}

// Blokir akses publik ke folder upload/snapshot public/assets/aistudio
app.use('/assets/aistudio', (_req, res) => {
  return res.status(404).end();
});
app.use('/public/assets/aistudio', (_req, res) => {
  return res.status(404).end();
});

// Layani aset publik terkendali dari folder public/ (selain aistudio)
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const reqPath = req.path || '/';
  if (reqPath === '/api' || reqPath.startsWith('/api/')) return next();

  let decoded = reqPath;
  try {
    decoded = decodeURIComponent(reqPath);
  } catch (_) {
    return res.status(400).end();
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return res.status(400).end();
  const normalized = path.posix.normalize(decoded);

  // Blokir tegas path sensitif & dotfiles (.data, .env, .git, backup JSON, server/lisensi/keygen)
  if (
    normalized.split('/').some(seg => seg.startsWith('.') && seg.length > 0) ||
    normalized.startsWith('/src/server') ||
    normalized.startsWith('/assets/aistudio') ||
    normalized.startsWith('/public/assets/aistudio')
  ) {
    return res.status(404).end();
  }

  // 1. Izinkan file root eksplisit saja
  if (ALLOWED_ROOT_FILES.has(normalized)) {
    const filePath = path.resolve(__dirname, normalized.slice(1));
    if (filePath.startsWith(__dirname + path.sep) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      setNoCacheForCode(res, filePath);
      return res.sendFile(filePath);
    }
    return next();
  }

  // 2. Izinkan JS komponen frontend di bawah /src/components/
  if (normalized.startsWith('/src/components/') && normalized.endsWith('.js')) {
    const filePath = path.resolve(__dirname, normalized.slice(1));
    if (filePath.startsWith(SRC_COMPONENTS_DIR + path.sep) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      setNoCacheForCode(res, filePath);
      return res.sendFile(filePath);
    }
    return res.status(404).end();
  }

  // 3. Izinkan gambar statis di bawah /src/assets/
  if (normalized.startsWith('/src/assets/')) {
    const ext = path.extname(normalized).toLowerCase();
    if (!ALLOWED_IMAGE_EXTS.has(ext)) return res.status(404).end();
    const filePath = path.resolve(__dirname, normalized.slice(1));
    if (filePath.startsWith(SRC_ASSETS_DIR + path.sep) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return res.sendFile(filePath);
    }
    return res.status(404).end();
  }

  // 4. Izinkan aset publik di bawah /public/ (mis. /assets/lucide.min.js) kecuali aistudio
  const pubCandidate = path.resolve(PUBLIC_DIR, normalized.replace(/^\/+/, ''));
  if (pubCandidate.startsWith(PUBLIC_DIR + path.sep) && !pubCandidate.startsWith(path.join(PUBLIC_DIR, 'assets', 'aistudio'))) {
    if (fs.existsSync(pubCandidate) && fs.statSync(pubCandidate).isFile()) {
      setNoCacheForCode(res, pubCandidate);
      return res.sendFile(pubCandidate);
    }
  }

  // Blokir langsung file kode/data sensitif agar tidak jatuh ke fallback SPA
  const lower = normalized.toLowerCase();
  if (
    lower.endsWith('.json') ||
    lower.endsWith('.sql') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.db') ||
    lower.endsWith('.env') ||
    lower.endsWith('.js')
  ) {
    return res.status(404).end();
  }

  return next();
});

app.get('/api/tenants', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const files = fs.existsSync(DATA_DIR) ? fs.readdirSync(DATA_DIR) : [];
    const seen = new Set();
    const databases = [];
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const stem = file.slice(0, -5);
      const dbName = stem.startsWith('tenant_') ? stem.slice(7) : stem;
      const clean = dbName.trim().toUpperCase();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      const filePath = path.join(DATA_DIR, file);
      let stat = null;
      try { stat = fs.statSync(filePath); } catch (_) {}
      databases.push({
        name: clean,
        tenantId: stem,
        updatedAt: stat ? stat.mtime.toISOString() : null,
        mtimeMs: stat ? stat.mtimeMs : 0,
        size: stat ? stat.size : 0
      });
    }
    // Gabungkan database SQLite (.db) agar database seperti ERA_POS ikut terbaca valid oleh frontend
    try {
      const combined = listCombinedDatabases();
      for (const item of combined) {
        if (!item?.name || seen.has(item.name)) continue;
        seen.add(item.name);
        let stat = null;
        if (item.source === 'sqlite') {
          try {
            const dbPath = path.join(dbModule.getDataDir(), `${item.name}.db`);
            if (fs.existsSync(dbPath)) stat = fs.statSync(dbPath);
          } catch (_) {}
        }
        databases.push({
          name: item.name,
          tenantId: `tenant_${item.name}`,
          source: item.source,
          updatedAt: stat ? stat.mtime.toISOString() : null,
          mtimeMs: stat ? stat.mtimeMs : 0,
          size: stat ? stat.size : 0
        });
      }
    } catch (_) {}
    const headerDb = getRequestedDbFromHeaders(req);
    const activeDatabase = headerDb || resolveServerActiveDatabase(databases);
    databases.sort((a, b) => a.name.localeCompare(b.name));
    res.json({
      ok: true,
      serverBootId: SERVER_BOOT_ID,
      activeDatabase,
      databases: databases.map(({ mtimeMs, ...rest }) => rest)
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err?.message || 'Gagal membaca daftar database' });
  }
});

app.post('/api/tenants/active', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const raw = req.body?.database || req.body?.tenantId || req.body?.name || req.body?.dbName || req.headers?.['x-database-name'] || req.headers?.['x-db-name'];
  const clean = setServerActiveDatabase(raw);
  if (!clean) {
    return res.status(400).json({ ok: false, error: 'Nama database tidak valid' });
  }
  res.json({ ok: true, activeDatabase: clean, serverBootId: SERVER_BOOT_ID });
});

app.get('/api/sync/:tenantId/events', (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  if (!serverActiveDatabase) {
    const recCheck = readTenantRecord(tid);
    if (recCheck && recCheck.payload) setServerActiveDatabase(tid);
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const rec = readTenantRecord(tid);
  const bookEpoch = Number(rec?.payload?.settings?.bookEpoch) || 0;
  res.write(`event: hello\ndata: ${JSON.stringify({ version: rec.version, bookEpoch, updatedAt: rec.updatedAt, serverBootId: SERVER_BOOT_ID })}\n\n`);

  let subs = sseSubscribers.get(tid);
  if (!subs) {
    subs = new Set();
    sseSubscribers.set(tid, subs);
  }
  subs.add(res);

  const keepalive = setInterval(() => {
    try { res.write(': ping\n\n'); } catch (_) {}
  }, 25000);

  req.on('close', () => {
    clearInterval(keepalive);
    subs.delete(res);
  });
});

app.get('/api/sync/:tenantId', (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  res.setHeader('Cache-Control', 'no-store');
  const rec = readTenantRecord(tid);
  if (!serverActiveDatabase && rec && rec.payload) {
    setServerActiveDatabase(tid);
  }
  res.json({ ok: true, version: rec.version, updatedAt: rec.updatedAt, serverBootId: SERVER_BOOT_ID, payload: rec.payload });
});

app.put('/api/sync/:tenantId', (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });

  const body = req.body;
  if (!body || typeof body !== 'object' || !body.payload || typeof body.payload !== 'object' || Array.isArray(body.payload)) {
    return res.status(400).json({ ok: false, error: 'Payload sync tidak valid' });
  }
  const baseVersion = Number(body.baseVersion);
  if (!Number.isInteger(baseVersion) || baseVersion < 0) {
    return res.status(400).json({ ok: false, error: 'baseVersion tidak valid' });
  }

  const current = readTenantRecord(tid);
  if (baseVersion !== current.version) {
    return res.status(409).json({
      ok: false,
      conflict: true,
      version: current.version,
      updatedAt: current.updatedAt,
      serverBootId: SERVER_BOOT_ID,
      payload: current.payload
    });
  }

  const nextRec = {
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
    payload: sanitizePayloadForServer(body.payload)
  };
  writeTenantRecord(tid, nextRec);
  setServerActiveDatabase(tid);
  broadcastTenantUpdate(tid, nextRec);

  function resolveSyncFifoTenantId(rawTid, payloadFifo) {
    const stripped = String(rawTid || '').toLowerCase().startsWith('tenant_')
      ? String(rawTid || '').slice(7)
      : String(rawTid || '');
    const direct = sanitizeTenantId(stripped);
    if (direct) return direct;
    if (payloadFifo && typeof payloadFifo === 'object') {
      const collections = [
        payloadFifo.stockLayers,
        payloadFifo.stockLayerAllocations,
        payloadFifo.accountingPeriods
      ];
      for (const arr of collections) {
        if (!Array.isArray(arr)) continue;
        for (const row of arr) {
          const candidate = sanitizeTenantId(row?.tenant_id);
          if (candidate) return candidate;
        }
      }
    }
    return sanitizeTenantId(serverActiveDatabase) || 'DEFAULT';
  }

  const allowNegative = Boolean(nextRec.payload?.settings?.allowNegativeStock);
  const runRecalc = Boolean(body.runFifoRecalc);
  const fifoPayload = nextRec.payload?.fifo;
  setImmediate(async () => {
    try {
      const fifoTid = resolveSyncFifoTenantId(tid, fifoPayload);
      if (fifoPayload && ((Array.isArray(fifoPayload.stockLayers) && fifoPayload.stockLayers.length > 0) || (Array.isArray(fifoPayload.stockLayerAllocations) && fifoPayload.stockLayerAllocations.length > 0))) {
        await hydrateFifoStore(fifoTid, {
          stock_layers: fifoPayload.stockLayers || [],
          stock_layer_allocations: fifoPayload.stockLayerAllocations || [],
          accounting_periods: fifoPayload.accountingPeriods || []
        });
      }
      if (runRecalc) {
        await recalculateAllFifo(fifoTid, { allowNegative });
      }
      if (process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)) {
        await syncFifoToSupabase(fifoTid, { allowNegative, forceRecalcAll: runRecalc });
      }
    } catch (err) {
      console.warn(`Auto FIFO sync error (${tid}):`, err?.message || err);
    }
  });

  res.json({ ok: true, version: nextRec.version, updatedAt: nextRec.updatedAt, serverBootId: SERVER_BOOT_ID });
});

function sendFifoError(res, err) {
  const code = String(err?.code || '').trim().toUpperCase();
  const status = err?.isFifoRuleError || code === 'P0001' ? 422 : (code === '400' ? 400 : 500);
  return res.status(status).json({
    ok: false,
    code: code || (status === 422 ? 'P0001' : 'ERROR'),
    error: err?.message || 'Operasi FIFO gagal'
  });
}

app.get('/api/fifo/:tenantId/state', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(await getFifoState(tid));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/layer', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await createStockLayer(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/consume', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await consumeFifo(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/recalculate', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await recalculateItemFifo(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/reverse-doc', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await reverseFifoDoc(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/reconcile-in', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await reconcileInDocLayers(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/reconcile-opening', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await reconcileOpeningLayers(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/deduplicate-opening', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await deduplicateOpeningLayers(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/migrate', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await migrateExistingStockToFifo(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/period', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await setAccountingPeriodStatus(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/recalculate-all', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    const result = await recalculateAllFifo(tid, req.body || {});
    return res.json(result);
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/snapshot', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await createFifoSnapshot(tid));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/restore-snapshot', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await restoreFifoSnapshot(tid, req.body?.snapshot_id));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/discard-snapshot', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await discardFifoSnapshot(tid, req.body?.snapshot_id));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/repair-inconsistent', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await repairInconsistentFifoLayers(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/reset-opening', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await resetOpeningLayers(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/hydrate', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await hydrateFifoStore(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/rebuild-pairs', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await rebuildPairsFromDocuments(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/api/fifo/:tenantId/rename-item', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    return res.json(await renameItemCode(tid, req.body || {}));
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.get('/api/fifo/:tenantId/supabase-status', (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  const configured = Boolean(
    process.env.SUPABASE_URL &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)
  );
  return res.json({ ok: true, configured });
});

app.post('/api/fifo/:tenantId/sync-supabase', async (req, res) => {
  const tid = sanitizeTenantId(req.params.tenantId);
  if (!tid) return res.status(400).json({ ok: false, error: 'Tenant ID tidak valid' });
  try {
    const body = req.body || {};
    const result = await syncFifoToSupabase(tid, {
      supabaseUrl: process.env.SUPABASE_URL || body.supabaseUrl,
      supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || body.supabaseKey,
      allowNegative: Boolean(body.allowNegative ?? body.allow_negative),
      forceRecalcAll: Boolean(body.forceRecalcAll)
    });
    return res.json(result);
  } catch (err) {
    return sendFifoError(res, err);
  }
});

app.post('/share-target', (_req, res) => {
  res.redirect(303, '/?share-target=1');
});

app.get('/api/license-status', (req, res) => {
  const userDataPath = process.env.USER_DATA_PATH || process.cwd();
  const info = checkLicenseStatus(userDataPath);
  res.json(info);
});

app.get('*', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
  if (process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)) {
    const flushAll = async () => {
      for (const tid of listAllTenantIds()) {
        try {
          const rec = readTenantRecord(tid);
          const allowNegative = Boolean(rec?.payload?.settings?.allowNegativeStock);
          await syncFifoToSupabase(tid, { allowNegative });
        } catch (err) {
          console.warn(`Background FIFO Supabase sync failed (${tid}):`, err?.message || err);
        }
      }
    };
    setTimeout(flushAll, 5000);
    setInterval(flushAll, 120000);
  }
});
