-- ============================================================
-- DompetKita Pro — Setup Supabase
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run
-- ============================================================

-- 1) Tabel kode lisensi (tertutup dari publik)
create table if not exists public.license_keys (
  key text primary key,
  is_used boolean not null default false,
  used_at timestamptz,
  email text,
  note text,
  created_at timestamptz not null default now()
);

-- 1b) Kalau tabel sudah ada dari versi lama, tambah kolom email
alter table public.license_keys add column if not exists email text;

-- 2) Aktifkan Row Level Security: tidak ada akses langsung dari client
alter table public.license_keys enable row level security;

-- 3) Fungsi atomik untuk menukar kode (SATU kode = SATU pemakaian)
--    Sekaligus simpan email pembeli yang verifikasi.
drop function if exists public.redeem_license(text);

create or replace function public.redeem_license(p_key text, p_email text default null)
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
         used_at = now(),
         email = nullif(trim(p_email), '')
   where key = trim(p_key)
     and is_used = false;
  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

-- 4) Hanya fungsi ini yang boleh dipanggil pengunjung (anon)
revoke all on function public.redeem_license(text, text) from public;
grant execute on function public.redeem_license(text, text) to anon;

-- 5) Fungsi generate kode unik untuk admin (format DK-PRO-YY-NNNN)
create or replace function public.generate_license_key(p_note text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
  v_count int;
  v_attempts int := 0;
  v_max_attempts int := 100;
begin
  loop
    v_key := 'DK-PRO-' || to_char(current_date, 'YY') || '-' || lpad((random() * 9999)::int::text, 4, '0');
    select count(*) into v_count from public.license_keys where key = v_key;
    if v_count = 0 then
      exit;
    end if;
    v_attempts := v_attempts + 1;
    if v_attempts >= v_max_attempts then
      raise exception 'Could not generate unique key after % attempts', v_max_attempts;
    end if;
  end loop;
  insert into public.license_keys (key, note) values (v_key, p_note);
  return v_key;
end;
$$;

-- 6) Hanya fungsi generate yang boleh dipanggil admin (anon)
revoke all on function public.generate_license_key(text) from public;
grant execute on function public.generate_license_key(text) to anon;

-- ============================================================
-- CARA BIKIN KODE LISENSI (setelah pembayaran masuk)
-- Ganti kode di bawah, lalu Run. Setiap kode hanya bisa dipakai 1x.
-- ============================================================
-- insert into public.license_keys (key, note) values
--   ('DK-PRO-2026-0001', 'Pembeli: nama / no. WA'),
--   ('DK-PRO-2026-0002', 'Pembeli: nama / no. WA');

-- ATAU generate otomatis (dari halaman admin.html):
-- select public.generate_license_key('Pembeli: nama / no. WA');

-- Cek status semua kode:
-- select key, is_used, used_at, note from public.license_keys order by created_at desc;
