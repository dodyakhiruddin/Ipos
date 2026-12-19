import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Tentukan folder penyimpanan data:
// - Di Electron (.exe): gunakan folder userData/AppData\Roaming\donet-cell-ipos\.data
// - Di Web/Laragon (Node biasa): gunakan folder .data di dalam direktori proyek
function getDataDir() {
     const baseDir = process.env.ERAPOS_DATA_DIR || (process.env.USER_DATA_PATH ? path.join(process.env.USER_DATA_PATH, '.data') : path.join(__dirname, '.data'));
     if (!fs.existsSync(baseDir)) {
       fs.mkdirSync(baseDir, { recursive: true });
     }
     return baseDir;
   }

// Variabel instance database aktif
let dbInstance = null;
let activeDbName = null;
const dbPool = new Map();

function getDatabase(dbName) {
  const safeName = sanitizeDbName(dbName || activeDbName);
  if (dbPool.has(safeName)) {
    return dbPool.get(safeName);
  }
  const dbPath = path.join(getDataDir(), `${safeName}.db`);
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  dbPool.set(safeName, db);
  return db;
}

function closeAllDatabases() {
  for (const [name, db] of dbPool.entries()) {
    try {
      db.close();
    } catch (err) {
      console.error(`[DB] Gagal menutup database ${name}:`, err.message);
    }
  }
  dbPool.clear();
}

/**
 * Membersihkan nama database agar aman dijadikan nama file (.db)
 * Contoh: "DONET CELL" -> "DONET_CELL"
 */
function sanitizeDbName(name) {
  return String(name || 'ERAPOS_DEFAULT')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '_')
    .replace(/_+/g, '_');
}

/**
 * Membuka atau membuat file database SQLite baru
 * @param {string} dbName - Nama database (misal: DONETPC)
 * @returns {Database} Instance better-sqlite3
 */
function openDatabase(dbName) {
  try {
    const safeName = sanitizeDbName(dbName);
    const dataDir = getDataDir();
    const dbPath = path.join(dataDir, `${safeName}.db`);

    // Tutup koneksi lama jika berpindah database
    if (dbInstance && activeDbName !== safeName) {
      dbInstance.close();
      dbInstance = null;
    }

    if (!dbInstance) {
      dbInstance = new Database(dbPath);
      // Aktifkan WAL mode agar baca/tulis cepat & minim risiko corrupt saat mati lampu
      dbInstance.pragma('journal_mode = WAL');
      dbInstance.pragma('foreign_keys = ON');
      activeDbName = safeName;

      // Inisialisasi tabel dasar jika baru pertama dibuat
      initSchema(dbInstance);
    }

    return dbInstance;
  } catch (err) {
    console.error('[DB] Gagal membuka database SQLite:', err.message);
    throw err;
  }
}

/**
 * Membuat tabel inti jika belum ada di dalam file .db
 */
function initSchema(db) {
  db.exec(`
    -- 1. Tabel Konfigurasi Sistem & Perusahaan (Hasil Wizard 3 Langkah)
    CREATE TABLE IF NOT EXISTS system_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      db_mode TEXT NOT NULL DEFAULT 'local',         -- 'local' atau 'hybrid'
      db_name TEXT NOT NULL DEFAULT 'DONETPC',
      supabase_url TEXT DEFAULT '',
      supabase_anon_key TEXT DEFAULT '',

      -- Langkah 2: Opsi Beda Lokasi / Kantor
      office_type TEXT DEFAULT 'pusat',              -- 'pusat' atau 'cabang'
      office_code TEXT DEFAULT 'UTM',
      office_name TEXT DEFAULT 'ERAPOS PUSAT',

      -- Langkah 3: Data Perusahaan & Periode Keuangan
      company_name TEXT DEFAULT 'DONET CELL',
      company_address TEXT DEFAULT '',
      company_phone TEXT DEFAULT '',
      company_fax TEXT DEFAULT '',
      period_start_month INTEGER DEFAULT 1,
      period_start_year INTEGER DEFAULT 2026,
      period_end_month INTEGER DEFAULT 12,

      wizard_completed INTEGER DEFAULT 0,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- 2. Tabel Master Barang (contoh awal untuk sinkronisasi Hybrid)
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT DEFAULT 'Umum',
      buy_price REAL DEFAULT 0,
      sell_price REAL DEFAULT 0,
      stock REAL DEFAULT 0,
      unit TEXT DEFAULT 'PCS',
      sync_status TEXT DEFAULT 'pending',            -- 'pending' | 'synced'
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- 3. Tabel Transaksi Penjualan (Header)
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_no TEXT UNIQUE NOT NULL,
      office_code TEXT DEFAULT 'UTM',
      total_amount REAL DEFAULT 0,
      paid_amount REAL DEFAULT 0,
      change_amount REAL DEFAULT 0,
      payment_method TEXT DEFAULT 'CASH',
      cashier TEXT DEFAULT 'admin',
      sync_status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

/**
 * Menyimpan hasil Wizard 3 Langkah ke dalam tabel system_config
 * @param {object} configData - Data dari form Wizard 3 Langkah
 */
function saveWizardConfig(configData) {
  try {
    const dbName = sanitizeDbName(configData.db_name);
    const db = openDatabase(dbName);

    const stmt = db.prepare(`
      INSERT INTO system_config (
        id, db_mode, db_name, supabase_url, supabase_anon_key,
        office_type, office_code, office_name,
        company_name, company_address, company_phone, company_fax,
        period_start_month, period_start_year, period_end_month,
        wizard_completed, updated_at
      ) VALUES (
        1, @db_mode, @db_name, @supabase_url, @supabase_anon_key,
        @office_type, @office_code, @office_name,
        @company_name, @company_address, @company_phone, @company_fax,
        @period_start_month, @period_start_year, @period_end_month,
        1, CURRENT_TIMESTAMP
      )
      ON CONFLICT(id) DO UPDATE SET
        db_mode = excluded.db_mode,
        db_name = excluded.db_name,
        supabase_url = excluded.supabase_url,
        supabase_anon_key = excluded.supabase_anon_key,
        office_type = excluded.office_type,
        office_code = excluded.office_code,
        office_name = excluded.office_name,
        company_name = excluded.company_name,
        company_address = excluded.company_address,
        company_phone = excluded.company_phone,
        company_fax = excluded.company_fax,
        period_start_month = excluded.period_start_month,
        period_start_year = excluded.period_start_year,
        period_end_month = excluded.period_end_month,
        wizard_completed = 1,
        updated_at = CURRENT_TIMESTAMP
    `);

    stmt.run({
      db_mode: configData.db_mode === 'hybrid' ? 'hybrid' : 'local',
      db_name: dbName,
      supabase_url: configData.supabase_url || '',
      supabase_anon_key: configData.supabase_anon_key || '',
      office_type: configData.office_type || 'pusat',
      office_code: (configData.office_code || 'UTM').toUpperCase(),
      office_name: configData.office_name || 'ERAPOS PUSAT',
      company_name: configData.company_name || 'DONET CELL',
      company_address: configData.company_address || '',
      company_phone: configData.company_phone || '',
      company_fax: configData.company_fax || '',
      period_start_month: Number(configData.period_start_month) || 1,
      period_start_year: Number(configData.period_start_year) || 2026,
      period_end_month: Number(configData.period_end_month) || 12
    });

    return { ok: true, dbName, mode: configData.db_mode };
  } catch (err) {
    console.error('[DB] Gagal menyimpan konfigurasi wizard:', err.message);
    return { ok: false, error: err.message };
  }
}

/**
 * Mengambil daftar semua file database (.db) yang ada di folder .data
 */
function listDatabases() {
  try {
    const dataDir = getDataDir();
    const files = fs.readdirSync(dataDir);
    return files
      .filter((f) => f.endsWith('.db'))
      .map((f) => f.replace(/\.db$/i, ''));
  } catch (err) {
    console.error('[DB] Gagal membaca daftar database:', err.message);
    return [];
  }
}

/**
 * Membaca konfigurasi dari database aktif
 */
function getConfig(dbName) {
  const db = openDatabase(dbName || activeDbName || 'DONETPC');
  return db.prepare('SELECT * FROM system_config WHERE id = 1').get() || null;
}

/**
 * Membuat cadangan (backup) file .db ke folder tujuan (misal Drive D:)
 */
async function backupDatabase(dbName, targetDir) {
  try {
    const safeName = sanitizeDbName(dbName || activeDbName);
    const db = openDatabase(safeName);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    const timestamp = new Date().toISOString().slice(0, 10);
    const destPath = path.join(targetDir, `${safeName}-backup-${timestamp}.db`);
    await db.backup(destPath);
    return { ok: true, path: destPath };
  } catch (err) {
    console.error('[DB] Gagal backup database:', err.message);
    return { ok: false, error: err.message };
  }
}

export default {
  getDataDir,
  sanitizeDbName,
  openDatabase,
  getDatabase,
  closeAllDatabases,
  saveWizardConfig,
  listDatabases,
  getConfig,
  backupDatabase
};