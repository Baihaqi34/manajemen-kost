-- Kos: tabel dasar, aturan akses, dan fungsi booking.
-- Pengunjung hanya boleh membaca data kos. Booking hanya bisa dibaca admin.

create schema if not exists private;

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.kos (
  id int primary key default 1 check (id = 1),
  name text not null,
  address text not null,
  visit_hours text not null,
  whatsapp text not null default '' check (whatsapp ~ '^(62[0-9]{8,13})?$')
);

create table public.buildings (
  id bigint generated always as identity primary key,
  name text not null,
  position int not null default 0
);

create table public.floors (
  id bigint generated always as identity primary key,
  building_id bigint not null references public.buildings (id) on delete cascade,
  level int not null,
  unique (building_id, level)
);

create table public.room_types (
  id bigint generated always as identity primary key,
  name text not null,
  rent int not null check (rent > 0),
  width_cm int not null check (width_cm between 150 and 2000),
  length_cm int not null check (length_cm between 150 and 2000),
  private_bathroom boolean not null default false,
  cooling text not null default '',
  note text not null default '',
  position int not null default 0
);

create table public.rooms (
  id bigint generated always as identity primary key,
  floor_id bigint not null references public.floors (id) on delete cascade,
  room_type_id bigint not null references public.room_types (id),
  number text not null unique,
  position int not null default 0,
  vacant boolean not null default true
);
create index on public.rooms (floor_id);
create index on public.rooms (room_type_id);

create table public.bookings (
  id bigint generated always as identity primary key,
  room_id bigint not null references public.rooms (id),
  name text not null check (char_length(name) between 3 and 100),
  phone text not null check (phone ~ '^628[0-9]{7,11}$'),
  start_date date not null,
  months int not null check (months in (1, 3, 6, 12)),
  -- Harga saat booking dibuat, supaya tidak ikut berubah ketika tarif naik
  rent int not null check (rent > 0),
  status text not null default 'baru' check (status in ('baru', 'disetujui', 'ditolak')),
  created_at timestamptz not null default now()
);
create index on public.bookings (room_id);
create index on public.bookings (phone) where status = 'baru';

-- Siapa admin --------------------------------------------------------------

create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;

revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- Hak akses ----------------------------------------------------------------

revoke all on public.admins, public.kos, public.buildings, public.floors, public.room_types, public.rooms, public.bookings from anon, authenticated;

grant select on public.kos, public.buildings, public.floors, public.room_types, public.rooms to anon, authenticated;
grant insert, update, delete on public.buildings, public.floors, public.room_types, public.rooms to authenticated;
grant update on public.kos to authenticated;
grant select on public.admins, public.bookings to authenticated;

alter table public.admins enable row level security;
alter table public.kos enable row level security;
alter table public.buildings enable row level security;
alter table public.floors enable row level security;
alter table public.room_types enable row level security;
alter table public.rooms enable row level security;
alter table public.bookings enable row level security;

create policy "lihat status admin sendiri" on public.admins for select to authenticated using (user_id = (select auth.uid()));
create policy "admin membaca booking" on public.bookings for select to authenticated using ((select private.is_admin()));

create policy "publik membaca" on public.kos for select to anon, authenticated using (true);
create policy "admin mengubah" on public.kos for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

do $$
declare t text;
begin
  foreach t in array array['buildings', 'floors', 'room_types', 'rooms'] loop
    execute format('create policy "publik membaca" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "admin menambah" on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy "admin mengubah" on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('create policy "admin menghapus" on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;

-- Booking ------------------------------------------------------------------

-- Satu-satunya jalan pengunjung membuat booking. Harga diambil dari database, bukan dari browser.
create function public.create_booking(p_room_id bigint, p_name text, p_phone text, p_start_date date, p_months int)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_name text := trim(coalesce(p_name, ''));
  v_rent int;
begin
  if left(v_phone, 1) = '0' then v_phone := '62' || substr(v_phone, 2); end if;
  if char_length(v_name) not between 3 and 100 then raise exception 'Isi nama lengkap Anda.'; end if;
  if v_phone !~ '^628[0-9]{7,11}$' then raise exception 'Nomor WhatsApp tidak valid.'; end if;
  if p_months is null or p_months not in (1, 3, 6, 12) then raise exception 'Lama sewa tidak valid.'; end if;
  if p_start_date is null or p_start_date < v_today or p_start_date > v_today + 180 then
    raise exception 'Tanggal masuk harus antara hari ini dan 6 bulan ke depan.';
  end if;

  -- Kunci per nomor supaya kiriman bersamaan tidak melewati batas
  perform pg_advisory_xact_lock(hashtext(v_phone));
  if (select count(*) from public.bookings where phone = v_phone and status = 'baru') >= 3 then
    raise exception 'Nomor ini masih punya 3 booking yang menunggu jawaban.';
  end if;

  select t.rent into v_rent
  from public.rooms r join public.room_types t on t.id = r.room_type_id
  where r.id = p_room_id and r.vacant;
  if v_rent is null then raise exception 'Kamar ini sudah terisi. Pilih kamar lain.'; end if;

  insert into public.bookings (room_id, name, phone, start_date, months, rent)
  values (p_room_id, v_name, v_phone, p_start_date, p_months, v_rent);
end $$;

-- Menyetujui booking sekaligus menandai kamarnya terisi.
create function public.answer_booking(p_id bigint, p_approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_room bigint;
begin
  if not private.is_admin() then raise exception 'Hanya admin yang boleh menjawab booking.' using errcode = '42501'; end if;
  if p_approve is null then raise exception 'Jawaban booking tidak valid.'; end if;

  update public.bookings set status = case when p_approve then 'disetujui' else 'ditolak' end
  where id = p_id and status = 'baru' returning room_id into v_room;
  if v_room is null then raise exception 'Booking ini sudah dijawab.'; end if;

  if p_approve then
    update public.rooms set vacant = false where id = v_room and vacant;
    if not found then raise exception 'Kamar ini sudah terisi, jadi booking tidak bisa disetujui.'; end if;
  end if;
end $$;

revoke all on function public.create_booking(bigint, text, text, date, int) from public, anon, authenticated;
revoke all on function public.answer_booking(bigint, boolean) from public, anon, authenticated;
grant execute on function public.create_booking(bigint, text, text, date, int) to anon, authenticated;
grant execute on function public.answer_booking(bigint, boolean) to authenticated;
