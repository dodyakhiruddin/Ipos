-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.lokasi_gudang (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  kode_lokasi character varying NOT NULL UNIQUE,
  nama_lokasi character varying NOT NULL,
  alamat text,
  is_pusat boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT lokasi_gudang_pkey PRIMARY KEY (id)
);
CREATE TABLE public.profil_user (
  id uuid NOT NULL,
  nama_lengkap character varying NOT NULL,
  username character varying NOT NULL UNIQUE,
  role character varying NOT NULL CHECK (role::text = ANY (ARRAY['ADMIN'::character varying, 'KASIR'::character varying, 'GUDANG'::character varying]::text[])),
  lokasi_id uuid,
  aktif boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT profil_user_pkey PRIMARY KEY (id),
  CONSTRAINT profil_user_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id),
  CONSTRAINT profil_user_lokasi_id_fkey FOREIGN KEY (lokasi_id) REFERENCES public.lokasi_gudang(id)
);
CREATE TABLE public.kategori_item (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  nama_kategori character varying NOT NULL UNIQUE,
  CONSTRAINT kategori_item_pkey PRIMARY KEY (id)
);
CREATE TABLE public.master_item (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  kode_item character varying NOT NULL UNIQUE,
  nama_item character varying NOT NULL,
  kategori_id uuid,
  merek character varying,
  satuan_dasar character varying NOT NULL,
  harga_pokok_dasar numeric DEFAULT 0,
  stok_minimal numeric DEFAULT 0,
  keterangan text,
  aktif boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  metode_hpp character varying DEFAULT 'FIFO'::character varying CHECK (metode_hpp::text = ANY (ARRAY['FIFO'::character varying, 'LIFO'::character varying]::text[])),
  kena_ppn boolean DEFAULT false,
  CONSTRAINT master_item_pkey PRIMARY KEY (id),
  CONSTRAINT master_item_kategori_id_fkey FOREIGN KEY (kategori_id) REFERENCES public.kategori_item(id)
);
CREATE TABLE public.item_satuan (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  item_id uuid NOT NULL,
  nama_satuan character varying NOT NULL,
  barcode character varying UNIQUE,
  konversi numeric NOT NULL DEFAULT 1,
  harga_jual_ecer numeric NOT NULL DEFAULT 0,
  harga_jual_grosir numeric NOT NULL DEFAULT 0,
  harga_jual_member numeric NOT NULL DEFAULT 0,
  is_satuan_dasar boolean DEFAULT false,
  CONSTRAINT item_satuan_pkey PRIMARY KEY (id),
  CONSTRAINT item_satuan_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.master_item(id)
);
CREATE TABLE public.stok_lokasi (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  item_id uuid NOT NULL,
  lokasi_id uuid NOT NULL,
  qty_dasar numeric NOT NULL DEFAULT 0,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT stok_lokasi_pkey PRIMARY KEY (id),
  CONSTRAINT stok_lokasi_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.master_item(id),
  CONSTRAINT stok_lokasi_lokasi_id_fkey FOREIGN KEY (lokasi_id) REFERENCES public.lokasi_gudang(id)
);
CREATE TABLE public.relasi (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  kode_relasi character varying NOT NULL UNIQUE,
  tipe character varying NOT NULL CHECK (tipe::text = ANY (ARRAY['SUPPLIER'::character varying, 'PELANGGAN'::character varying, 'SALES'::character varying]::text[])),
  nama character varying NOT NULL,
  grup_pelanggan character varying DEFAULT 'ECER'::character varying CHECK (grup_pelanggan::text = ANY (ARRAY['ECER'::character varying, 'GROSIR'::character varying, 'MEMBER'::character varying]::text[])),
  telepon character varying,
  alamat text,
  poin numeric DEFAULT 0,
  saldo_hutang_piutang numeric DEFAULT 0,
  aktif boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  grup_id uuid,
  sales_penanggung_jawab_id uuid,
  wilayah_id uuid,
  status_pajak character varying DEFAULT 'NON_PPN'::character varying,
  CONSTRAINT relasi_pkey PRIMARY KEY (id),
  CONSTRAINT relasi_grup_id_fkey FOREIGN KEY (grup_id) REFERENCES public.grup_pelanggan_ref(id),
  CONSTRAINT relasi_sales_penanggung_jawab_id_fkey FOREIGN KEY (sales_penanggung_jawab_id) REFERENCES public.relasi(id),
  CONSTRAINT relasi_wilayah_id_fkey FOREIGN KEY (wilayah_id) REFERENCES public.master_wilayah(id)
);
CREATE TABLE public.akun_kas (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  kode_akun character varying NOT NULL UNIQUE,
  nama_akun character varying NOT NULL,
  jenis character varying CHECK (jenis::text = ANY (ARRAY['TUNAI'::character varying, 'BANK'::character varying, 'EWALLET'::character varying]::text[])),
  saldo numeric DEFAULT 0,
  aktif boolean DEFAULT true,
  CONSTRAINT akun_kas_pkey PRIMARY KEY (id)
);
CREATE TABLE public.pembelian_header (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  no_faktur character varying NOT NULL UNIQUE,
  tanggal timestamp with time zone NOT NULL DEFAULT now(),
  supplier_id uuid,
  lokasi_id uuid NOT NULL,
  user_id uuid,
  subtotal numeric NOT NULL DEFAULT 0,
  diskon_total numeric NOT NULL DEFAULT 0,
  ppn numeric NOT NULL DEFAULT 0,
  grand_total numeric NOT NULL DEFAULT 0,
  dibayar numeric NOT NULL DEFAULT 0,
  sisa_hutang numeric NOT NULL DEFAULT 0,
  status_bayar character varying DEFAULT 'LUNAS'::character varying CHECK (status_bayar::text = ANY (ARRAY['LUNAS'::character varying, 'TEMPO'::character varying, 'SEBAGIAN'::character varying]::text[])),
  akun_kas_id uuid,
  keterangan text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT pembelian_header_pkey PRIMARY KEY (id),
  CONSTRAINT pembelian_header_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.relasi(id),
  CONSTRAINT pembelian_header_lokasi_id_fkey FOREIGN KEY (lokasi_id) REFERENCES public.lokasi_gudang(id),
  CONSTRAINT pembelian_header_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profil_user(id),
  CONSTRAINT pembelian_header_akun_kas_id_fkey FOREIGN KEY (akun_kas_id) REFERENCES public.akun_kas(id)
);
CREATE TABLE public.pembelian_detail (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  pembelian_id uuid NOT NULL,
  item_id uuid NOT NULL,
  satuan_id uuid NOT NULL,
  qty numeric NOT NULL,
  konversi numeric NOT NULL,
  harga_beli numeric NOT NULL,
  diskon_persen numeric DEFAULT 0,
  subtotal numeric NOT NULL,
  CONSTRAINT pembelian_detail_pkey PRIMARY KEY (id),
  CONSTRAINT pembelian_detail_pembelian_id_fkey FOREIGN KEY (pembelian_id) REFERENCES public.pembelian_header(id),
  CONSTRAINT pembelian_detail_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.master_item(id),
  CONSTRAINT pembelian_detail_satuan_id_fkey FOREIGN KEY (satuan_id) REFERENCES public.item_satuan(id)
);
CREATE TABLE public.penjualan_header (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  no_faktur character varying NOT NULL UNIQUE,
  tanggal timestamp with time zone NOT NULL DEFAULT now(),
  pelanggan_id uuid,
  sales_id uuid,
  lokasi_id uuid NOT NULL,
  user_id uuid,
  tipe_penjualan character varying DEFAULT 'KASIR'::character varying CHECK (tipe_penjualan::text = ANY (ARRAY['KASIR'::character varying, 'GROSIR'::character varying]::text[])),
  subtotal numeric NOT NULL DEFAULT 0,
  diskon_total numeric NOT NULL DEFAULT 0,
  ongkir numeric NOT NULL DEFAULT 0,
  grand_total numeric NOT NULL DEFAULT 0,
  dibayar numeric NOT NULL DEFAULT 0,
  kembalian numeric NOT NULL DEFAULT 0,
  sisa_piutang numeric NOT NULL DEFAULT 0,
  status_bayar character varying DEFAULT 'LUNAS'::character varying CHECK (status_bayar::text = ANY (ARRAY['LUNAS'::character varying, 'TEMPO'::character varying, 'SEBAGIAN'::character varying]::text[])),
  akun_kas_id uuid,
  keterangan text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT penjualan_header_pkey PRIMARY KEY (id),
  CONSTRAINT penjualan_header_pelanggan_id_fkey FOREIGN KEY (pelanggan_id) REFERENCES public.relasi(id),
  CONSTRAINT penjualan_header_sales_id_fkey FOREIGN KEY (sales_id) REFERENCES public.relasi(id),
  CONSTRAINT penjualan_header_lokasi_id_fkey FOREIGN KEY (lokasi_id) REFERENCES public.lokasi_gudang(id),
  CONSTRAINT penjualan_header_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profil_user(id),
  CONSTRAINT penjualan_header_akun_kas_id_fkey FOREIGN KEY (akun_kas_id) REFERENCES public.akun_kas(id)
);
CREATE TABLE public.penjualan_detail (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  penjualan_id uuid NOT NULL,
  item_id uuid NOT NULL,
  satuan_id uuid NOT NULL,
  qty numeric NOT NULL,
  konversi numeric NOT NULL,
  harga_jual numeric NOT NULL,
  hpp_saat_jual numeric NOT NULL DEFAULT 0,
  diskon_persen numeric DEFAULT 0,
  subtotal numeric NOT NULL,
  CONSTRAINT penjualan_detail_pkey PRIMARY KEY (id),
  CONSTRAINT penjualan_detail_penjualan_id_fkey FOREIGN KEY (penjualan_id) REFERENCES public.penjualan_header(id),
  CONSTRAINT penjualan_detail_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.master_item(id),
  CONSTRAINT penjualan_detail_satuan_id_fkey FOREIGN KEY (satuan_id) REFERENCES public.item_satuan(id)
);
CREATE TABLE public.kartu_stok (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  tanggal timestamp with time zone NOT NULL DEFAULT now(),
  item_id uuid NOT NULL,
  lokasi_id uuid NOT NULL,
  no_referensi character varying NOT NULL,
  jenis_transaksi character varying NOT NULL,
  qty_masuk_dasar numeric DEFAULT 0,
  qty_keluar_dasar numeric DEFAULT 0,
  saldo_akhir_dasar numeric NOT NULL,
  keterangan text,
  CONSTRAINT kartu_stok_pkey PRIMARY KEY (id),
  CONSTRAINT kartu_stok_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.master_item(id),
  CONSTRAINT kartu_stok_lokasi_id_fkey FOREIGN KEY (lokasi_id) REFERENCES public.lokasi_gudang(id)
);
CREATE TABLE public.arus_kas (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  tanggal timestamp with time zone NOT NULL DEFAULT now(),
  akun_kas_id uuid NOT NULL,
  no_referensi character varying,
  jenis character varying NOT NULL CHECK (jenis::text = ANY (ARRAY['MASUK'::character varying, 'KELUAR'::character varying]::text[])),
  kategori character varying NOT NULL,
  nominal numeric NOT NULL,
  keterangan text,
  user_id uuid,
  CONSTRAINT arus_kas_pkey PRIMARY KEY (id),
  CONSTRAINT arus_kas_akun_kas_id_fkey FOREIGN KEY (akun_kas_id) REFERENCES public.akun_kas(id),
  CONSTRAINT arus_kas_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profil_user(id)
);
CREATE TABLE public.stok_layer_hpp (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  item_id uuid NOT NULL,
  lokasi_id uuid NOT NULL,
  no_faktur_beli character varying NOT NULL,
  tanggal_masuk timestamp with time zone NOT NULL DEFAULT now(),
  qty_awal_dasar numeric NOT NULL,
  qty_sisa_dasar numeric NOT NULL,
  hpp_per_satuan_dasar numeric NOT NULL,
  CONSTRAINT stok_layer_hpp_pkey PRIMARY KEY (id),
  CONSTRAINT stok_layer_hpp_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.master_item(id),
  CONSTRAINT stok_layer_hpp_lokasi_id_fkey FOREIGN KEY (lokasi_id) REFERENCES public.lokasi_gudang(id)
);
CREATE TABLE public.master_wilayah (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  kode_wilayah character varying NOT NULL UNIQUE,
  nama_wilayah character varying NOT NULL,
  ongkir_default numeric DEFAULT 0,
  CONSTRAINT master_wilayah_pkey PRIMARY KEY (id)
);
CREATE TABLE public.grup_pelanggan_ref (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  kode_grup character varying NOT NULL UNIQUE,
  nama_grup character varying NOT NULL,
  level_harga character varying DEFAULT 'ECER'::character varying CHECK (level_harga::text = ANY (ARRAY['ECER'::character varying, 'GROSIR'::character varying, 'MEMBER'::character varying]::text[])),
  diskon_persen numeric DEFAULT 0,
  CONSTRAINT grup_pelanggan_ref_pkey PRIMARY KEY (id)
);
CREATE TABLE public.pengaturan_pajak (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  target_tipe character varying NOT NULL CHECK (target_tipe::text = ANY (ARRAY['SUPPLIER'::character varying, 'ITEM'::character varying, 'GUDANG'::character varying]::text[])),
  target_id uuid NOT NULL,
  status_pajak character varying NOT NULL CHECK (status_pajak::text = ANY (ARRAY['NON_PPN'::character varying, 'INCLUDE_PPN'::character varying, 'EXCLUDE_PPN'::character varying]::text[])),
  tarif_persen numeric DEFAULT 11.00,
  CONSTRAINT pengaturan_pajak_pkey PRIMARY KEY (id)
);
CREATE TABLE public.donet_cell_state (
  id text NOT NULL,
  db_name text NOT NULL DEFAULT 'GROSIRDONET'::text,
  payload jsonb NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1,
  CONSTRAINT donet_cell_state_pkey PRIMARY KEY (id)
);
CREATE TABLE public.donet_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  db_name text NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  category text,
  unit text DEFAULT 'PCS'::text,
  stock numeric DEFAULT 0,
  cost numeric DEFAULT 0,
  price numeric DEFAULT 0,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT donet_items_pkey PRIMARY KEY (id)
);
CREATE TABLE public.donet_transactions (
  id text NOT NULL,
  db_name text NOT NULL,
  trx_date timestamp with time zone NOT NULL,
  module text NOT NULL,
  sub_category text,
  description text,
  customer text,
  provider text,
  target_no text,
  nominal numeric DEFAULT 0,
  modal numeric DEFAULT 0,
  admin_margin numeric DEFAULT 0,
  total numeric DEFAULT 0,
  profit numeric DEFAULT 0,
  source_wallet text,
  dest_wallet text,
  payment_method text,
  items jsonb,
  created_by text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT donet_transactions_pkey PRIMARY KEY (id)
);
CREATE TABLE public.donet_purchases (
  id text NOT NULL,
  db_name text NOT NULL,
  purchase_date timestamp with time zone NOT NULL,
  dept text DEFAULT 'UTM'::text,
  supplier text,
  source_wallet text,
  sub_total numeric DEFAULT 0,
  discount numeric DEFAULT 0,
  tax numeric DEFAULT 0,
  other_cost numeric DEFAULT 0,
  total numeric DEFAULT 0,
  paid numeric DEFAULT 0,
  credit numeric DEFAULT 0,
  items jsonb,
  created_by text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT donet_purchases_pkey PRIMARY KEY (id)
);
CREATE TABLE public.donet_wallets (
  db_name text NOT NULL,
  kas_toko numeric DEFAULT 0,
  saldo_brilink numeric DEFAULT 0,
  saldo_pulsa numeric DEFAULT 0,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT donet_wallets_pkey PRIMARY KEY (db_name)
);