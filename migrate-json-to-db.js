/**
 * migrate-json-to-db.js
 * Memindahkan data dari file .json lama ke file .db (SQLite) di folder .data/
 *
 * Cara pakai di Terminal / CMD:
 *   node migrate-json-to-db.js <path-file-json> <nama-database>
 *
 * Contoh:
 *   node migrate-json-to-db.js backup_lama.json DONETPC
 */

import fs from 'fs';
import path from 'path';
import dbModule from './db.js';

const [, , jsonArg, dbNameArg] = process.argv;

if (!jsonArg || !dbNameArg) {
  console.log('Cara pakai:');
  console.log('  node migrate-json-to-db.js <file.json> <NAMA_DB>');
  console.log('Contoh:');
  console.log('  node migrate-json-to-db.js data-lama.json DONETPC');
  process.exit(1);
}

const jsonPath = path.resolve(jsonArg);
const targetDbName = dbModule.sanitizeDbName(dbNameArg);

if (!fs.existsSync(jsonPath)) {
  console.error(`[ERROR] File JSON tidak ditemukan: ${jsonPath}`);
  process.exit(1);
}

console.log(`[1/4] Membaca file JSON: ${jsonPath}`);
const rawText = fs.readFileSync(jsonPath, 'utf-8');
const parsed = JSON.parse(rawText);

console.log(`[2/4] Membuka database target: ${targetDbName}.db`);
const db = dbModule.getDatabase(targetDbName);

// Buat tabel penyimpanan fleksibel (bisa menampung objek/array JSON apa pun)
db.exec(`
  CREATE TABLE IF NOT EXISTS app_store (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
`);

console.log('[3/4] Memindahkan data ke SQLite dalam 1 transaksi aman...');
const upsert = db.prepare(`
  INSERT INTO app_store (key, value, updated_at)
  VALUES (?, ?, datetime('now', 'localtime'))
  ON CONFLICT(key) DO UPDATE SET
    value = excluded.value,
    updated_at = datetime('now', 'localtime')
`);

let totalKeys = 0;
const runMigration = db.transaction((data) => {
  if (Array.isArray(data)) {
    upsert.run('root_array', JSON.stringify(data));
    totalKeys = 1;
  } else if (data && typeof data === 'object') {
    for (const [key, val] of Object.entries(data)) {
      upsert.run(key, JSON.stringify(val));
      totalKeys++;
    }
  } else {
    upsert.run('root_value', JSON.stringify(data));
    totalKeys = 1;
  }
});

runMigration(parsed);
dbModule.closeAllDatabases();

console.log(`[4/4] SELESAI! ${totalKeys} kategori data berhasil dimigrasi ke .data/${targetDbName}.db`);
console.log('File JSON asli Anda tetap aman dan tidak diubah.');