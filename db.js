import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import initSqlJs from 'sql.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Inisialisasi engine SQLite WebAssembly sekali di awal (tanpa binary C++ .node)
const SQL = await initSqlJs();

// Tentukan folder penyimpanan data:
// - Di Electron (.exe): gunakan folder userData/AppData\Roaming\donet-cell-ipos\.data
// - Di Web/Laragon (Node biasa): gunakan folder .data di dalam direktori proyek
function getDataDir() {
  const baseDir = process.env.ERAPOS_DATA_DIR || path.join(__dirname, '.data');
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  return baseDir;
}

/**
 * Konversi parameter named (@key, :key, $key) atau positional (?) ke format sql.js
 */
function normalizeBindParams(args) {
  if (!args || args.length === 0) return undefined;
  if (args.length === 1 && args[0] !== null && typeof args[0] === 'object' && !Array.isArray(args[0])) {
    const mapped = {};
    for (const [k, v] of Object.entries(args[0])) {
      const val = v === undefined ? null : v;
      if (k.startsWith('@') || k.startsWith(':') || k.startsWith('$')) {
        mapped[k] = val;
      } else {
        mapped[`@${k}`] = val;
        mapped[`:${k}`] = val;
        mapped[`$${k}`] = val;
      }
    }
    return mapped;
  }
  return args.map((v) => (v === undefined ? null : v));
}

/**
 * Wrapper kompatibel 100% dengan API sinkron better-sqlite3
 * agar seluruh query di server.js & db.js berjalan mulus tanpa file .node C++
 */
class SqlJsCompatDatabase {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.inTransaction = false;
    if (fs.existsSync(dbPath)) {
      const fileBuffer = fs.readFileSync(dbPath);
      this.raw = new SQL.Database(fileBuffer);
    } else {
      this.raw = new SQL.Database();
      this.persist();
    }
  }

  persist() {
    if (this.inTransaction || !this.raw) return;
    const data = this.raw.export();
    fs.writeFileSync(this.dbPath, Buffer.from(data));
  }

  pragma(pragmaStr) {
    try {
      this.raw.run(`PRAGMA ${pragmaStr};`);
    } catch {
      // Abaikan pragma khusus WAL yang tidak relevan di WASM
    }
    return [];
  }

  exec(sql) {
    this.raw.run(sql);
    this.persist();
    return this;
  }

  prepare(sql) {
    const self = this;
    return {
      run(...args) {
        const params = normalizeBindParams(args);
        if (params !== undefined) {
          self.raw.run(sql, params);
        } else {
          self.raw.run(sql);
        }
        const changes = self.raw.getRowsModified();
        let lastInsertRowid = 0;
        try {
          const res = self.raw.exec('SELECT last_insert_rowid() AS id');
          if (res[0]?.values?.[0]?.[0] != null) {
            lastInsertRowid = Number(res[0].values[0][0]);
          }
        } catch {
          // Abaikan jika tidak ada rowid
        }
        self.persist();
        return { changes, lastInsertRowid };
      },

      get(...args) {
        const stmt = self.raw.prepare(sql);
        try {
          const params = normalizeBindParams(args);
          if (params !== undefined) stmt.bind(params);
          if (stmt.step()) {
            return stmt.getAsObject();
          }
          return undefined;
        } finally {
          stmt.free();
        }
      },

      all(...args) {
        const stmt = self.raw.prepare(sql);
        const rows = [];
        try {
          const params = normalizeBindParams(args);
          if (params !== undefined) stmt.bind(params);
          while (stmt.step()) {
            rows.push(stmt.getAsObject());
          }
          return rows;
        } finally {
          stmt.free();
        }
      }
    };
  }

  transaction(fn) {
    const self = this;
    return (...args) => {
      self.inTransaction = true;
      self.raw.run('BEGIN TRANSACTION;');
      try {
        const result = fn(...args);
        self.raw.run('COMMIT;');
        self.inTransaction = false;
        self.persist();
        return result;
      } catch (err) {
        try {
          self.raw.run('ROLLBACK;');
        } catch {
          // Abaikan jika sudah rollback
        }
        self.inTransaction = false;
        throw err;
      }
    };
  }

  async backup(destPath) {
    const data = this.raw.export();
    fs.writeFileSync(destPath, Buffer.from(data));
  }

  close() {
    if (this.raw) {
      this.persist();
      this.raw.close();
      this.raw = null;
    }
  }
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
  const db = new SqlJsCompatDatabase(dbPath);
  db.pragma('journal_mode = WAL');
  initSchema(db);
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
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // Abaikan
    }
    dbInstance = null;
    activeDbName = null;
  }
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
 * @returns {SqlJsCompatDatabase} Instance SQLite kompatibel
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
      dbInstance = new SqlJsCompatDatabase(dbPath);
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