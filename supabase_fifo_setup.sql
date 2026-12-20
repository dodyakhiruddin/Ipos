-- ============================================================================
-- TAHAP 1: SKEMA DATABASE & MESIN FIFO KETAT (STANDAR iPOS 5)
-- Kompatibel untuk: Supabase (PostgreSQL Cloud) & PostgreSQL Lokal (Laragon)
-- Aman dijalankan berulang kali (Idempotent)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. TABEL UTAMA INVENTORI FIFO & PERIODE AKUNTANSI
-- ============================================================================

-- 1a. Lapisan Stok Masuk (Stock Layers) — seluruh kuantitas dalam satuan dasar terkecil
CREATE TABLE IF NOT EXISTS stock_layers (
    id BIGSERIAL PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'DEFAULT',
    item_code VARCHAR(100) NOT NULL,
    warehouse_code VARCHAR(50) NOT NULL DEFAULT 'UTM',
    source_type VARCHAR(40) NOT NULL, -- 'SALDO_AWAL', 'PEMBELIAN', 'RETUR_JUAL', 'STOK_MASUK', 'TRANSFER_MASUK', 'OPNAME_PLUS'
    source_doc_no VARCHAR(100) NOT NULL,
    source_detail_id VARCHAR(120) NOT NULL,
    trx_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    qty_in NUMERIC(18, 4) NOT NULL CHECK (qty_in > 0),
    qty_remaining NUMERIC(18, 4) NOT NULL CHECK (qty_remaining >= 0 AND qty_remaining <= qty_in),
    unit_cost NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_layers_fifo_lookup
    ON stock_layers (tenant_id, item_code, warehouse_code, trx_timestamp ASC, id ASC)
    WHERE qty_remaining > 0;

CREATE INDEX IF NOT EXISTS idx_stock_layers_all_chronological
    ON stock_layers (tenant_id, item_code, warehouse_code, trx_timestamp ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_stock_layers_source_doc
    ON stock_layers (tenant_id, source_doc_no);

-- 1b. Rincian Alokasi Pemotongan Layer FIFO (Stock Layer Allocations)
CREATE TABLE IF NOT EXISTS stock_layer_allocations (
    id BIGSERIAL PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'DEFAULT',
    layer_id BIGINT NULL REFERENCES stock_layers(id) ON DELETE RESTRICT,
    item_code VARCHAR(100) NOT NULL,
    warehouse_code VARCHAR(50) NOT NULL DEFAULT 'UTM',
    out_type VARCHAR(40) NOT NULL, -- 'PENJUALAN', 'RETUR_BELI', 'STOK_KELUAR', 'TRANSFER_KELUAR', 'OPNAME_MINUS'
    out_doc_no VARCHAR(100) NOT NULL,
    out_detail_id VARCHAR(120) NOT NULL,
    trx_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    qty_taken NUMERIC(18, 4) NOT NULL CHECK (qty_taken > 0),
    unit_cost NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
    subtotal_hpp NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (subtotal_hpp >= 0),
    is_deficit BOOLEAN NOT NULL DEFAULT FALSE,
    hpp_method VARCHAR(10) NOT NULL DEFAULT 'FIFO',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE stock_layer_allocations
    ADD COLUMN IF NOT EXISTS hpp_method VARCHAR(10) NOT NULL DEFAULT 'FIFO';

CREATE INDEX IF NOT EXISTS idx_stock_layer_alloc_out_doc
    ON stock_layer_allocations (tenant_id, out_doc_no, out_detail_id);

CREATE INDEX IF NOT EXISTS idx_stock_layer_alloc_item_wh
    ON stock_layer_allocations (tenant_id, item_code, warehouse_code, trx_timestamp ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_stock_layer_alloc_deficit
    ON stock_layer_allocations (tenant_id, item_code, warehouse_code)
    WHERE is_deficit = TRUE;

-- 1c. Kunci Periode Tutup Buku Bulanan (Accounting Periods)
CREATE TABLE IF NOT EXISTS accounting_periods (
    id BIGSERIAL PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'DEFAULT',
    period_month SMALLINT NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    period_year SMALLINT NOT NULL CHECK (period_year BETWEEN 2000 AND 2100),
    is_closed BOOLEAN NOT NULL DEFAULT FALSE,
    closed_at TIMESTAMPTZ NULL,
    closed_by TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, period_year, period_month)
);

CREATE INDEX IF NOT EXISTS idx_accounting_periods_lookup
    ON accounting_periods (tenant_id, period_year DESC, period_month DESC);


-- ============================================================================
-- 2. ROW LEVEL SECURITY (RLS)
-- ============================================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        ALTER TABLE stock_layers ENABLE ROW LEVEL SECURITY;
        ALTER TABLE stock_layer_allocations ENABLE ROW LEVEL SECURITY;
        ALTER TABLE accounting_periods ENABLE ROW LEVEL SECURITY;

        DROP POLICY IF EXISTS "stock_layers_all_access" ON stock_layers;
        CREATE POLICY "stock_layers_all_access"
            ON stock_layers FOR ALL TO anon, authenticated
            USING (true) WITH CHECK (true);

        DROP POLICY IF EXISTS "stock_layer_allocations_all_access" ON stock_layer_allocations;
        CREATE POLICY "stock_layer_allocations_all_access"
            ON stock_layer_allocations FOR ALL TO anon, authenticated
            USING (true) WITH CHECK (true);

        DROP POLICY IF EXISTS "accounting_periods_all_access" ON accounting_periods;
        CREATE POLICY "accounting_periods_all_access"
            ON accounting_periods FOR ALL TO anon, authenticated
            USING (true) WITH CHECK (true);
    ELSE
        ALTER TABLE stock_layers DISABLE ROW LEVEL SECURITY;
        ALTER TABLE stock_layer_allocations DISABLE ROW LEVEL SECURITY;
        ALTER TABLE accounting_periods DISABLE ROW LEVEL SECURITY;
    END IF;
END $$;


-- ============================================================================
-- 3. HELPER VALIDASI PERIODE TUTUP BUKU
-- ============================================================================
CREATE OR REPLACE FUNCTION rpc_assert_period_open(
    p_tenant_id TEXT,
    p_trx_timestamp TIMESTAMPTZ
) RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    v_tenant TEXT := COALESCE(NULLIF(BTRIM(p_tenant_id), ''), 'DEFAULT');
    v_ts TIMESTAMPTZ := COALESCE(p_trx_timestamp, NOW());
    v_year SMALLINT := EXTRACT(YEAR FROM v_ts AT TIME ZONE 'Asia/Jakarta')::SMALLINT;
    v_month SMALLINT := EXTRACT(MONTH FROM v_ts AT TIME ZONE 'Asia/Jakarta')::SMALLINT;
    v_closed BOOLEAN := FALSE;
BEGIN
    SELECT ap.is_closed
      INTO v_closed
      FROM accounting_periods ap
     WHERE ap.tenant_id = v_tenant
       AND ap.period_year = v_year
       AND ap.period_month = v_month
     LIMIT 1;

    IF COALESCE(v_closed, FALSE) THEN
        RAISE EXCEPTION 'Periode akuntansi %/% untuk tenant % sudah Tutup Buku dan terkunci.',
            LPAD(v_month::TEXT, 2, '0'), v_year, v_tenant
            USING ERRCODE = 'P0001';
    END IF;
END;
$$;


-- ============================================================================
-- 4. RPC ATOMIK: REKALKULASI FIFO KRONOLOGIS PER BARANG & GUDANG
--    Memperbaiki alokasi layer & HPP jika ada transaksi backdated atau
--    pelunasan porsi stok minus saat stok baru masuk.
-- ============================================================================
CREATE OR REPLACE FUNCTION rpc_recalculate_item_fifo(
    p_tenant_id TEXT,
    p_item_code TEXT,
    p_warehouse_code TEXT DEFAULT 'UTM',
    p_allow_negative BOOLEAN DEFAULT FALSE,
    p_fallback_unit_cost NUMERIC DEFAULT 0,
    p_hpp_method TEXT DEFAULT 'FIFO'
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_tenant TEXT := COALESCE(NULLIF(BTRIM(p_tenant_id), ''), 'DEFAULT');
    v_item TEXT := UPPER(BTRIM(COALESCE(p_item_code, '')));
    v_wh TEXT := COALESCE(NULLIF(UPPER(BTRIM(p_warehouse_code)), ''), 'UTM');
    v_fallback_cost NUMERIC(18, 4) := GREATEST(0, COALESCE(p_fallback_unit_cost, 0));
    v_method TEXT := UPPER(BTRIM(COALESCE(NULLIF(p_hpp_method, ''), 'FIFO')));

    v_out_event RECORD;
    v_layer RECORD;
    v_need NUMERIC(18, 4);
    v_take NUMERIC(18, 4);
    v_sub NUMERIC(18, 4);
    v_avg_cost NUMERIC(18, 4) := 0;
    v_applied_cost NUMERIC(18, 4) := 0;
    v_replayed_events INT := 0;
    v_total_remaining NUMERIC(18, 4) := 0;
    v_deficit_events INT := 0;
    v_total_deficit_qty NUMERIC(18, 4) := 0;
    v_doc_hpp_map JSONB := '{}'::jsonb;
    v_prev_doc_hpp NUMERIC(18, 4);
    v_event_hpp NUMERIC(18, 4);
BEGIN
    IF v_item = '' THEN
        RAISE EXCEPTION 'Kode barang wajib diisi untuk rekalkulasi FIFO.' USING ERRCODE = 'P0001';
    END IF;
    IF v_method = 'AVERAGE' THEN v_method := 'AVG'; END IF;
    IF v_method NOT IN ('FIFO', 'LIFO', 'AVG') THEN v_method := 'FIFO'; END IF;

    -- Kunci seluruh layer & alokasi barang+gudang ini secara atomik
    PERFORM 1 FROM stock_layers sl
     WHERE sl.tenant_id = v_tenant
       AND UPPER(sl.item_code) = v_item
       AND UPPER(sl.warehouse_code) = v_wh
     FOR UPDATE;

    -- Kumpulkan seluruh event keluar unik sebelum menghapus alokasi lama
    CREATE TEMP TABLE IF NOT EXISTS _tmp_fifo_out_events (
        out_type VARCHAR(40),
        out_doc_no VARCHAR(100),
        out_detail_id VARCHAR(120),
        trx_timestamp TIMESTAMPTZ,
        qty_needed NUMERIC(18, 4),
        fallback_cost NUMERIC(18, 4)
    ) ON COMMIT DROP;
    TRUNCATE _tmp_fifo_out_events;

    INSERT INTO _tmp_fifo_out_events (out_type, out_doc_no, out_detail_id, trx_timestamp, qty_needed, fallback_cost)
    SELECT
        a.out_type,
        a.out_doc_no,
        a.out_detail_id,
        MIN(a.trx_timestamp) AS trx_timestamp,
        SUM(a.qty_taken) AS qty_needed,
        COALESCE(MAX(NULLIF(a.unit_cost, 0)), v_fallback_cost) AS fallback_cost
    FROM stock_layer_allocations a
    WHERE a.tenant_id = v_tenant
      AND UPPER(a.item_code) = v_item
      AND UPPER(a.warehouse_code) = v_wh
    GROUP BY a.out_type, a.out_doc_no, a.out_detail_id;

    -- Hapus alokasi lama & reset sisa seluruh layer ke qty_in awal
    DELETE FROM stock_layer_allocations a
     WHERE a.tenant_id = v_tenant
       AND UPPER(a.item_code) = v_item
       AND UPPER(a.warehouse_code) = v_wh;

    UPDATE stock_layers sl
       SET qty_remaining = sl.qty_in
     WHERE sl.tenant_id = v_tenant
       AND UPPER(sl.item_code) = v_item
       AND UPPER(sl.warehouse_code) = v_wh;

    -- Replay seluruh transaksi keluar urut kronologis (presisi detik)
    FOR v_out_event IN
        SELECT * FROM _tmp_fifo_out_events
         ORDER BY date_trunc('second', trx_timestamp) ASC, out_doc_no ASC, out_detail_id ASC
    LOOP
        v_need := v_out_event.qty_needed;
        v_event_hpp := 0;
        v_avg_cost := 0;
        v_replayed_events := v_replayed_events + 1;

        IF v_method = 'AVG' THEN
            SELECT CASE WHEN COALESCE(SUM(sl.qty_remaining), 0) > 0
                        THEN ROUND(SUM(sl.qty_remaining * sl.unit_cost) / SUM(sl.qty_remaining), 4)
                        ELSE 0 END
              INTO v_avg_cost
              FROM stock_layers sl
             WHERE sl.tenant_id = v_tenant
               AND UPPER(sl.item_code) = v_item
               AND UPPER(sl.warehouse_code) = v_wh
               AND sl.qty_remaining > 0
               AND date_trunc('second', sl.trx_timestamp) <= date_trunc('second', v_out_event.trx_timestamp);
        END IF;

        FOR v_layer IN
            SELECT sl.id, sl.qty_remaining, sl.unit_cost
              FROM stock_layers sl
             WHERE sl.tenant_id = v_tenant
               AND UPPER(sl.item_code) = v_item
               AND UPPER(sl.warehouse_code) = v_wh
               AND sl.qty_remaining > 0
               AND date_trunc('second', sl.trx_timestamp) <= date_trunc('second', v_out_event.trx_timestamp)
             ORDER BY
               CASE WHEN v_method = 'LIFO' THEN date_trunc('second', sl.trx_timestamp) END DESC,
               CASE WHEN v_method = 'LIFO' THEN sl.id END DESC,
               CASE WHEN v_method <> 'LIFO' THEN date_trunc('second', sl.trx_timestamp) END ASC,
               CASE WHEN v_method <> 'LIFO' THEN sl.id END ASC
             FOR UPDATE
        LOOP
            EXIT WHEN v_need <= 0;
            v_take := LEAST(v_need, v_layer.qty_remaining);
            v_applied_cost := CASE WHEN v_method = 'AVG' THEN v_avg_cost ELSE v_layer.unit_cost END;
            v_sub := ROUND(v_take * v_applied_cost, 4);

            UPDATE stock_layers
               SET qty_remaining = qty_remaining - v_take
             WHERE id = v_layer.id;

            INSERT INTO stock_layer_allocations (
                tenant_id, layer_id, item_code, warehouse_code,
                out_type, out_doc_no, out_detail_id, trx_timestamp,
                qty_taken, unit_cost, subtotal_hpp, is_deficit, hpp_method
            ) VALUES (
                v_tenant, v_layer.id, v_item, v_wh,
                v_out_event.out_type, v_out_event.out_doc_no, v_out_event.out_detail_id, v_out_event.trx_timestamp,
                v_take, v_applied_cost, v_sub, FALSE, v_method
            );

            v_need := v_need - v_take;
            v_event_hpp := v_event_hpp + v_sub;
        END LOOP;

        -- Jika stok masih kurang setelah layer <= trx_timestamp habis
        IF v_need > 0 THEN
            IF NOT COALESCE(p_allow_negative, FALSE) THEN
                RAISE EXCEPTION 'Stok Tidak Cukup — Rekalkulasi % gagal untuk item % gudang % pada dokumen % (kurang %).',
                    v_method, v_item, v_wh, v_out_event.out_doc_no, v_need
                    USING ERRCODE = 'P0001';
            END IF;

            v_applied_cost := COALESCE(NULLIF(v_fallback_cost, 0), NULLIF(v_out_event.fallback_cost, 0), v_avg_cost, 0);
            v_sub := ROUND(v_need * v_applied_cost, 4);
            INSERT INTO stock_layer_allocations (
                tenant_id, layer_id, item_code, warehouse_code,
                out_type, out_doc_no, out_detail_id, trx_timestamp,
                qty_taken, unit_cost, subtotal_hpp, is_deficit, hpp_method
            ) VALUES (
                v_tenant, NULL, v_item, v_wh,
                v_out_event.out_type, v_out_event.out_doc_no, v_out_event.out_detail_id, v_out_event.trx_timestamp,
                v_need, v_applied_cost, v_sub, TRUE, v_method
            );
            v_deficit_events := v_deficit_events + 1;
            v_total_deficit_qty := v_total_deficit_qty + v_need;
            v_event_hpp := v_event_hpp + v_sub;
        END IF;

        v_prev_doc_hpp := COALESCE((v_doc_hpp_map ->> v_out_event.out_doc_no)::NUMERIC, 0);
        v_doc_hpp_map := jsonb_set(
            v_doc_hpp_map,
            ARRAY[v_out_event.out_doc_no],
            to_jsonb(ROUND(v_prev_doc_hpp + v_event_hpp, 2)),
            TRUE
        );
    END LOOP;

    SELECT COALESCE(SUM(qty_remaining), 0)
      INTO v_total_remaining
      FROM stock_layers
     WHERE tenant_id = v_tenant
       AND UPPER(item_code) = v_item
       AND UPPER(warehouse_code) = v_wh;

    RETURN jsonb_build_object(
        'ok', TRUE,
        'tenant_id', v_tenant,
        'item_code', v_item,
        'warehouse_code', v_wh,
        'hpp_method', v_method,
        'replayed_events', v_replayed_events,
        'deficit_events', v_deficit_events,
        'deficit_qty', v_total_deficit_qty,
        'qty_remaining', v_total_remaining,
        'doc_hpp_map', v_doc_hpp_map
    );
END;
$$;


-- ============================================================================
-- 5. RPC ATOMIK: PEMBENTUKAN LAYER STOK MASUK (PEMBELIAN / SALDO AWAL / RETUR JUAL)
-- ============================================================================
CREATE OR REPLACE FUNCTION rpc_create_stock_layer(
    p_tenant_id TEXT,
    p_item_code TEXT,
    p_warehouse_code TEXT DEFAULT 'UTM',
    p_source_type TEXT DEFAULT 'PEMBELIAN',
    p_source_doc_no TEXT DEFAULT '',
    p_source_detail_id TEXT DEFAULT '',
    p_trx_timestamp TIMESTAMPTZ DEFAULT NOW(),
    p_qty_in NUMERIC DEFAULT 0,
    p_unit_cost NUMERIC DEFAULT 0,
    p_allow_negative BOOLEAN DEFAULT FALSE
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_tenant TEXT := COALESCE(NULLIF(BTRIM(p_tenant_id), ''), 'DEFAULT');
    v_item TEXT := UPPER(BTRIM(COALESCE(p_item_code, '')));
    v_wh TEXT := COALESCE(NULLIF(UPPER(BTRIM(p_warehouse_code)), ''), 'UTM');
    v_src_type TEXT := UPPER(BTRIM(COALESCE(p_source_type, 'PEMBELIAN')));
    v_doc_no TEXT := BTRIM(COALESCE(p_source_doc_no, ''));
    v_detail_id TEXT := COALESCE(NULLIF(BTRIM(p_source_detail_id), ''), v_doc_no || '#' || v_item);
    v_ts TIMESTAMPTZ := COALESCE(p_trx_timestamp, NOW());
    v_qty NUMERIC(18, 4) := COALESCE(p_qty_in, 0);
    v_cost NUMERIC(18, 4) := GREATEST(0, COALESCE(p_unit_cost, 0));
    v_layer_id BIGINT;
    v_need_recalc BOOLEAN := FALSE;
    v_recalc_res JSONB := NULL;
BEGIN
    IF v_item = '' THEN
        RAISE EXCEPTION 'Kode barang wajib diisi.' USING ERRCODE = 'P0001';
    END IF;
    IF v_qty <= 0 THEN
        RAISE EXCEPTION 'Kuantitas masuk FIFO harus lebih besar dari 0.' USING ERRCODE = 'P0001';
    END IF;

    PERFORM rpc_assert_period_open(v_tenant, v_ts);

    INSERT INTO stock_layers (
        tenant_id, item_code, warehouse_code,
        source_type, source_doc_no, source_detail_id,
        trx_timestamp, qty_in, qty_remaining, unit_cost
    ) VALUES (
        v_tenant, v_item, v_wh,
        v_src_type, v_doc_no, v_detail_id,
        v_ts, v_qty, v_qty, v_cost
    )
    RETURNING id INTO v_layer_id;

    -- Cek apakah ada alokasi defisit atau transaksi keluar yang tanggalnya >= layer baru ini (backdated)
    SELECT EXISTS (
        SELECT 1
          FROM stock_layer_allocations a
         WHERE a.tenant_id = v_tenant
           AND UPPER(a.item_code) = v_item
           AND UPPER(a.warehouse_code) = v_wh
           AND (a.is_deficit = TRUE OR a.trx_timestamp >= v_ts)
    ) INTO v_need_recalc;

    IF v_need_recalc THEN
        v_recalc_res := rpc_recalculate_item_fifo(v_tenant, v_item, v_wh, p_allow_negative, v_cost);
    END IF;

    RETURN jsonb_build_object(
        'ok', TRUE,
        'layer_id', v_layer_id,
        'tenant_id', v_tenant,
        'item_code', v_item,
        'warehouse_code', v_wh,
        'qty_in', v_qty,
        'unit_cost', v_cost,
        'recalculated', v_need_recalc,
        'recalculate_result', v_recalc_res
    );
END;
$$;


-- ============================================================================
-- 6. RPC ATOMIK: PEMOTONGAN LAYER FIFO (PENJUALAN / ITEM KELUAR / RETUR BELI)
--    Menggunakan FOR UPDATE row-locking agar aman terhadap concurrency kasir.
-- ============================================================================
CREATE OR REPLACE FUNCTION rpc_consume_fifo(
    p_tenant_id TEXT,
    p_item_code TEXT,
    p_warehouse_code TEXT DEFAULT 'UTM',
    p_out_type TEXT DEFAULT 'PENJUALAN',
    p_out_doc_no TEXT DEFAULT '',
    p_out_detail_id TEXT DEFAULT '',
    p_trx_timestamp TIMESTAMPTZ DEFAULT NOW(),
    p_qty_out NUMERIC DEFAULT 0,
    p_allow_negative BOOLEAN DEFAULT FALSE,
    p_fallback_unit_cost NUMERIC DEFAULT 0,
    p_hpp_method TEXT DEFAULT 'FIFO'
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_tenant TEXT := COALESCE(NULLIF(BTRIM(p_tenant_id), ''), 'DEFAULT');
    v_item TEXT := UPPER(BTRIM(COALESCE(p_item_code, '')));
    v_wh TEXT := COALESCE(NULLIF(UPPER(BTRIM(p_warehouse_code)), ''), 'UTM');
    v_out_type TEXT := UPPER(BTRIM(COALESCE(p_out_type, 'PENJUALAN')));
    v_doc_no TEXT := BTRIM(COALESCE(p_out_doc_no, ''));
    v_detail_id TEXT := COALESCE(NULLIF(BTRIM(p_out_detail_id), ''), v_doc_no || '#' || v_item);
    v_ts TIMESTAMPTZ := COALESCE(p_trx_timestamp, NOW());
    v_qty_req NUMERIC(18, 4) := COALESCE(p_qty_out, 0);
    v_fallback_cost NUMERIC(18, 4) := GREATEST(0, COALESCE(p_fallback_unit_cost, 0));
    v_method TEXT := UPPER(BTRIM(COALESCE(NULLIF(p_hpp_method, ''), 'FIFO')));

    v_total_avail NUMERIC(18, 4) := 0;
    v_need NUMERIC(18, 4);
    v_take NUMERIC(18, 4);
    v_sub NUMERIC(18, 4);
    v_avg_cost NUMERIC(18, 4) := 0;
    v_applied_cost NUMERIC(18, 4) := 0;
    v_total_hpp NUMERIC(18, 4) := 0;
    v_deficit_qty NUMERIC(18, 4) := 0;
    v_alloc_id BIGINT;
    v_allocs JSONB := '[]'::jsonb;
    v_layer RECORD;
    v_has_newer_out BOOLEAN := FALSE;
BEGIN
    IF v_item = '' THEN
        RAISE EXCEPTION 'Kode barang wajib diisi.' USING ERRCODE = 'P0001';
    END IF;
    IF v_qty_req <= 0 THEN
        RAISE EXCEPTION 'Kuantitas keluar FIFO harus lebih besar dari 0.' USING ERRCODE = 'P0001';
    END IF;
    IF v_method = 'AVERAGE' THEN v_method := 'AVG'; END IF;
    IF v_method NOT IN ('FIFO', 'LIFO', 'AVG') THEN v_method := 'FIFO'; END IF;

    PERFORM rpc_assert_period_open(v_tenant, v_ts);

    -- Kunci seluruh layer aktif milik barang & gudang ini terlebih dahulu (presisi detik)
    SELECT COALESCE(SUM(sl.qty_remaining), 0),
           CASE WHEN COALESCE(SUM(sl.qty_remaining), 0) > 0
                THEN ROUND(SUM(sl.qty_remaining * sl.unit_cost) / SUM(sl.qty_remaining), 4)
                ELSE 0 END
      INTO v_total_avail, v_avg_cost
      FROM (
          SELECT qty_remaining, unit_cost
            FROM stock_layers
           WHERE tenant_id = v_tenant
             AND UPPER(item_code) = v_item
             AND UPPER(warehouse_code) = v_wh
             AND qty_remaining > 0
             AND date_trunc('second', trx_timestamp) <= date_trunc('second', v_ts)
           ORDER BY date_trunc('second', trx_timestamp) ASC, id ASC
           FOR UPDATE
      ) sl;

    IF v_total_avail < v_qty_req THEN
        RAISE EXCEPTION 'Stok Tidak Cukup — Kode: %, Gudang: %. Sisa stok tersedia: %, diminta: %.',
            v_item, v_wh, v_total_avail, v_qty_req
            USING ERRCODE = 'P0001';
    END IF;

    v_need := v_qty_req;

    FOR v_layer IN
        SELECT id, qty_remaining, unit_cost, source_doc_no, trx_timestamp
          FROM stock_layers
         WHERE tenant_id = v_tenant
           AND UPPER(item_code) = v_item
           AND UPPER(warehouse_code) = v_wh
           AND qty_remaining > 0
           AND date_trunc('second', trx_timestamp) <= date_trunc('second', v_ts)
         ORDER BY
           CASE WHEN v_method = 'LIFO' THEN date_trunc('second', trx_timestamp) END DESC,
           CASE WHEN v_method = 'LIFO' THEN id END DESC,
           CASE WHEN v_method <> 'LIFO' THEN date_trunc('second', trx_timestamp) END ASC,
           CASE WHEN v_method <> 'LIFO' THEN id END ASC
    LOOP
        EXIT WHEN v_need <= 0;
        v_take := LEAST(v_need, v_layer.qty_remaining);
        v_applied_cost := CASE WHEN v_method = 'AVG' THEN v_avg_cost ELSE v_layer.unit_cost END;
        v_sub := ROUND(v_take * v_applied_cost, 4);

        UPDATE stock_layers
           SET qty_remaining = qty_remaining - v_take
         WHERE id = v_layer.id;

        INSERT INTO stock_layer_allocations (
            tenant_id, layer_id, item_code, warehouse_code,
            out_type, out_doc_no, out_detail_id, trx_timestamp,
            qty_taken, unit_cost, subtotal_hpp, is_deficit, hpp_method
        ) VALUES (
            v_tenant, v_layer.id, v_item, v_wh,
            v_out_type, v_doc_no, v_detail_id, v_ts,
            v_take, v_applied_cost, v_sub, FALSE, v_method
        )
        RETURNING id INTO v_alloc_id;

        v_allocs := v_allocs || jsonb_build_array(jsonb_build_object(
            'allocation_id', v_alloc_id,
            'batch_id', v_layer.id,
            'layer_id', v_layer.id,
            'source_doc_no', v_layer.source_doc_no,
            'qty_taken', v_take,
            'unit_cost', v_applied_cost,
            'subtotal_hpp', v_sub,
            'hpp_method', v_method,
            'is_deficit', FALSE
        ));

        v_total_hpp := v_total_hpp + v_sub;
        v_need := v_need - v_take;
    END LOOP;

    -- Jika transaksi keluar ini disisipkan dengan tanggal mundur sebelum transaksi keluar lain
    SELECT EXISTS (
        SELECT 1
          FROM stock_layer_allocations a
         WHERE a.tenant_id = v_tenant
           AND UPPER(a.item_code) = v_item
           AND UPPER(a.warehouse_code) = v_wh
           AND date_trunc('second', a.trx_timestamp) > date_trunc('second', v_ts)
    ) INTO v_has_newer_out;

    IF v_has_newer_out THEN
        PERFORM rpc_recalculate_item_fifo(v_tenant, v_item, v_wh, FALSE, v_fallback_cost, v_method);
    END IF;

    RETURN jsonb_build_object(
        'ok', TRUE,
        'tenant_id', v_tenant,
        'item_code', v_item,
        'warehouse_code', v_wh,
        'out_doc_no', v_doc_no,
        'out_detail_id', v_detail_id,
        'hpp_method', v_method,
        'total_qty', v_qty_req,
        'total_hpp', ROUND(v_total_hpp, 2),
        'avg_unit_cost', CASE WHEN v_qty_req > 0 THEN ROUND(v_total_hpp / v_qty_req, 4) ELSE 0 END,
        'deficit_qty', v_deficit_qty,
        'allocations', v_allocs
    );
END;
$$;


-- ============================================================================
-- 7. RPC PEMBALIKAN / HAPUS DOKUMEN FIFO (SAAT EDIT / HAPUS FAKTUR)
-- ============================================================================
CREATE OR REPLACE FUNCTION rpc_reverse_fifo_doc(
    p_tenant_id TEXT,
    p_doc_no TEXT,
    p_doc_direction TEXT DEFAULT 'BOTH' -- 'OUT', 'IN', 'BOTH'
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_tenant TEXT := COALESCE(NULLIF(BTRIM(p_tenant_id), ''), 'DEFAULT');
    v_doc_no TEXT := BTRIM(COALESCE(p_doc_no, ''));
    v_dir TEXT := UPPER(BTRIM(COALESCE(p_doc_direction, 'BOTH')));
    v_alloc RECORD;
    v_layer RECORD;
    v_consumed NUMERIC(18, 4);
    v_restored_count INT := 0;
    v_deleted_layers INT := 0;
BEGIN
    IF v_doc_no = '' THEN
        RETURN jsonb_build_object('ok', TRUE, 'restored_allocations', 0, 'deleted_layers', 0);
    END IF;

    IF v_dir IN ('OUT', 'BOTH') THEN
        FOR v_alloc IN
            SELECT id, layer_id, qty_taken, trx_timestamp
              FROM stock_layer_allocations
             WHERE tenant_id = v_tenant
               AND out_doc_no = v_doc_no
             FOR UPDATE
        LOOP
            PERFORM rpc_assert_period_open(v_tenant, v_alloc.trx_timestamp);
            IF v_alloc.layer_id IS NOT NULL THEN
                UPDATE stock_layers
                   SET qty_remaining = LEAST(qty_in, qty_remaining + v_alloc.qty_taken)
                 WHERE id = v_alloc.layer_id;
            END IF;
            DELETE FROM stock_layer_allocations WHERE id = v_alloc.id;
            v_restored_count := v_restored_count + 1;
        END LOOP;
    END IF;

    IF v_dir IN ('IN', 'BOTH') THEN
        FOR v_layer IN
            SELECT id, item_code, warehouse_code, qty_in, qty_remaining, trx_timestamp
              FROM stock_layers
             WHERE tenant_id = v_tenant
               AND source_doc_no = v_doc_no
             FOR UPDATE
        LOOP
            PERFORM rpc_assert_period_open(v_tenant, v_layer.trx_timestamp);
            v_consumed := v_layer.qty_in - v_layer.qty_remaining;
            IF v_consumed > 0 THEN
                RAISE EXCEPTION 'Layer dokumen % untuk barang % sudah terpakai sebanyak % unit oleh transaksi keluar.',
                    v_doc_no, v_layer.item_code, v_consumed
                    USING ERRCODE = 'P0001';
            END IF;
            DELETE FROM stock_layers WHERE id = v_layer.id;
            v_deleted_layers := v_deleted_layers + 1;
        END LOOP;
    END IF;

    RETURN jsonb_build_object(
        'ok', TRUE,
        'restored_allocations', v_restored_count,
        'deleted_layers', v_deleted_layers
    );
END;
$$;


-- ============================================================================
-- 8. RPC MIGRASI STOK AWAL SEKALI JALAN (IDEMPOTENT)
--    Mengubah barang dengan stock > 0 tanpa stock_layers menjadi layer SALDO_AWAL.
-- ============================================================================
CREATE OR REPLACE FUNCTION rpc_migrate_existing_stock_to_fifo(
    p_tenant_id TEXT,
    p_items_json JSONB,
    p_default_timestamp TIMESTAMPTZ DEFAULT NOW()
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_tenant TEXT := COALESCE(NULLIF(BTRIM(p_tenant_id), ''), 'DEFAULT');
    v_ts TIMESTAMPTZ := COALESCE(p_default_timestamp, NOW());
    v_el JSONB;
    v_code TEXT;
    v_wh TEXT;
    v_qty NUMERIC(18, 4);
    v_cost NUMERIC(18, 4);
    v_exists BOOLEAN;
    v_migrated INT := 0;
    v_skipped INT := 0;
BEGIN
    IF p_items_json IS NULL OR jsonb_typeof(p_items_json) <> 'array' THEN
        RETURN jsonb_build_object('ok', TRUE, 'migrated_count', 0, 'skipped_count', 0);
    END IF;

    FOR v_el IN SELECT * FROM jsonb_array_elements(p_items_json)
    LOOP
        v_code := UPPER(BTRIM(COALESCE(v_el ->> 'item_code', v_el ->> 'code', '')));
        v_wh := COALESCE(NULLIF(UPPER(BTRIM(COALESCE(v_el ->> 'warehouse_code', 'UTM'))), ''), 'UTM');
        v_qty := COALESCE((v_el ->> 'qty')::NUMERIC, (v_el ->> 'stock')::NUMERIC, 0);
        v_cost := GREATEST(0, COALESCE((v_el ->> 'unit_cost')::NUMERIC, (v_el ->> 'cost')::NUMERIC, 0));

        IF v_code = '' OR v_qty <= 0 THEN
            v_skipped := v_skipped + 1;
            CONTINUE;
        END IF;

        SELECT EXISTS (
            SELECT 1
              FROM stock_layers sl
             WHERE sl.tenant_id = v_tenant
               AND UPPER(sl.item_code) = v_code
               AND UPPER(sl.warehouse_code) = v_wh
        ) INTO v_exists;

        IF v_exists THEN
            v_skipped := v_skipped + 1;
            CONTINUE;
        END IF;

        INSERT INTO stock_layers (
            tenant_id, item_code, warehouse_code,
            source_type, source_doc_no, source_detail_id,
            trx_timestamp, qty_in, qty_remaining, unit_cost
        ) VALUES (
            v_tenant, v_code, v_wh,
            'SALDO_AWAL', 'MIGRASI-SALDO-AWAL', 'MIGRASI#' || v_wh || '#' || v_code,
            v_ts, v_qty, v_qty, v_cost
        );
        v_migrated := v_migrated + 1;
    END LOOP;

    RETURN jsonb_build_object(
        'ok', TRUE,
        'tenant_id', v_tenant,
        'migrated_count', v_migrated,
        'skipped_count', v_skipped
    );
END;
$$;

COMMIT;
