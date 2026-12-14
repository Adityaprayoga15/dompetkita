-- ============================================================
-- DompetKita Pro — Setup Supabase
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run
-- ============================================================

-- 1) Tabel kode lisensi (tertutup dari publik)
create table if not exists public.license_keys (
  key text primary key,
  is_used boolean not null default false,
  used_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);

-- 2) Aktifkan Row Level Security: tidak ada akses langsung dari client
alter table public.license_keys enable row level security;

-- 3) Fungsi atomik untuk menukar kode (SATU kode = SATU pemakaian)
create or replace function public.redeem_license(p_key text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  update public.license_keys
     set is_used = true,
         used_at = now()
   where key = trim(p_key)
     and is_used = false;
  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

-- 4) Hanya fungsi ini yang boleh dipanggil pengunjung (anon)
revoke all on function public.redeem_license(text) from public;
grant execute on function public.redeem_license(text) to anon;

-- ============================================================
-- CARA BIKIN KODE LISENSI (setelah pembayaran masuk)
-- Ganti kode di bawah, lalu Run. Setiap kode hanya bisa dipakai 1x.
-- ============================================================
-- insert into public.license_keys (key, note) values
--   ('DK-PRO-2026-0001', 'Pembeli: nama / no. WA'),
--   ('DK-PRO-2026-0002', 'Pembeli: nama / no. WA');

-- Cek status semua kode:
-- select key, is_used, used_at, note from public.license_keys order by created_at desc;
