-- ============================================================================
-- MIGRASI AMAN: TAMBAH KOLOM BARCODE OPSIONAL PADA TABEL BARANG
-- Aman dijalankan berulang kali (idempotent) pada database existing TANPA
-- menghapus data barang lama.
-- Kompatibel: PostgreSQL / Supabase / PostgreSQL Lokal (Laragon)
-- ============================================================================

BEGIN;

-- 1. Pastikan tabel barang tersedia jika belum dibuat sebelumnya
CREATE TABLE IF NOT EXISTS barang (
    id BIGSERIAL PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'DEFAULT',
    code VARCHAR(100) NOT NULL,
    barcode VARCHAR(100) NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    unit VARCHAR(50) NOT NULL DEFAULT 'PCS',
    stock NUMERIC(18, 4) NOT NULL DEFAULT 0,
    cost NUMERIC(18, 2) NOT NULL DEFAULT 0,
    price NUMERIC(18, 2) NOT NULL DEFAULT 0,
    wholesale_price NUMERIC(18, 2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tambahkan kolom barcode pada tabel barang existing (nullable / boleh kosong)
ALTER TABLE barang
    ADD COLUMN IF NOT EXISTS barcode VARCHAR(100) NULL;

-- 3. Normalisasi nilai string kosong "" menjadi NULL agar tidak bentrok constraint UNIQUE
UPDATE barang
SET barcode = NULL
WHERE barcode IS NOT NULL AND BTRIM(barcode) = '';

-- 4. Index pencarian cepat kode barang per tenant
CREATE INDEX IF NOT EXISTS idx_barang_code
    ON barang (code);

-- 5. Partial UNIQUE INDEX: barcode boleh NULL sebanyak apa pun, namun jika terisi wajib unik
CREATE UNIQUE INDEX IF NOT EXISTS idx_barang_barcode_unique
    ON barang (barcode)
    WHERE barcode IS NOT NULL;

-- 6. Pastikan Row Level Security selaras dengan tabel lain di Supabase
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        ALTER TABLE barang ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "barang_all_access" ON barang;
        CREATE POLICY "barang_all_access"
            ON barang FOR ALL TO anon, authenticated
            USING (true) WITH CHECK (true);
    ELSE
        ALTER TABLE barang DISABLE ROW LEVEL SECURITY;
    END IF;
END $$;

COMMIT;
