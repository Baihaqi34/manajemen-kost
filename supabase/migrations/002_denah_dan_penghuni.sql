-- Fasilitas dan denah per tipe kamar, denah lahan, dan data penghuni.
-- Jalankan sekali, setelah 001_awal.sql. Tidak menghapus data yang sudah ada.

alter table public.room_types
  add column facilities text[] not null default '{}' check (cardinality(facilities) <= 30),
  -- Daftar benda di denah, dalam sentimeter. Null berarti memakai letak bawaan.
  add column layout jsonb check (case when jsonb_typeof(layout) = 'array' then jsonb_array_length(layout) <= 60 else layout is null end);

-- Denah lahan: { w, h, items }. Null berarti belum dibuat dan tidak tampil di landing page.
alter table public.kos add column site jsonb check (site is null or jsonb_typeof(site) = 'object');

-- Gedung dan lantai yang masih berisi tidak boleh terhapus bersama isinya.
alter table public.floors drop constraint floors_building_id_fkey,
  add constraint floors_building_id_fkey foreign key (building_id) references public.buildings (id);
alter table public.rooms drop constraint rooms_floor_id_fkey,
  add constraint rooms_floor_id_fkey foreign key (floor_id) references public.floors (id);

-- Penghuni -----------------------------------------------------------------

create table public.tenants (
  id bigint generated always as identity primary key,
  room_id bigint not null references public.rooms (id),
  name text not null check (char_length(name) between 3 and 100),
  phone text not null check (phone ~ '^628[0-9]{7,11}$'),
  start_date date not null,
  months int not null check (months between 1 and 60),
  note text not null default '' check (char_length(note) <= 500),
  -- Null berarti masih tinggal
  left_on date,
  created_at timestamptz not null default now()
);
create index on public.tenants (room_id) where left_on is null;

revoke all on public.tenants from anon, authenticated;
grant select, insert, update, delete on public.tenants to authenticated;
alter table public.tenants enable row level security;
create policy "hanya admin" on public.tenants for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Status kamar mengikuti penghuninya.
create function private.sync_room() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op <> 'INSERT' and old.left_on is null
     and not exists (select 1 from public.tenants where room_id = old.room_id and left_on is null) then
    update public.rooms set vacant = true where id = old.room_id;
  end if;
  if tg_op <> 'DELETE' and new.left_on is null then
    update public.rooms set vacant = false where id = new.room_id and vacant;
  end if;
  return null;
end $$;
create trigger sync_room after insert or update or delete on public.tenants
  for each row execute function private.sync_room();

create function private.guard_vacant() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.vacant and not old.vacant
     and exists (select 1 from public.tenants where room_id = new.id and left_on is null) then
    raise exception 'Kamar % masih ada penghuninya. Catat dulu penghuninya keluar.', new.number;
  end if;
  return new;
end $$;
create trigger guard_vacant before update of vacant on public.rooms
  for each row execute function private.guard_vacant();

revoke all on function private.sync_room() from public;
revoke all on function private.guard_vacant() from public;

create function public.check_out_tenant(p_id bigint) returns void
language plpgsql set search_path = ''
as $$
begin
  update public.tenants set left_on = (now() at time zone 'Asia/Jakarta')::date where id = p_id and left_on is null;
  if not found then raise exception 'Penghuni ini sudah tercatat keluar.'; end if;
end $$;

-- Menyetujui booking juga mencatat penghuninya.
create or replace function public.answer_booking(p_id bigint, p_approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare b public.bookings;
begin
  if not private.is_admin() then raise exception 'Hanya admin yang boleh menjawab booking.' using errcode = '42501'; end if;
  if p_approve is null then raise exception 'Jawaban booking tidak valid.'; end if;

  update public.bookings set status = case when p_approve then 'disetujui' else 'ditolak' end
  where id = p_id and status = 'baru' returning * into b;
  if b.id is null then raise exception 'Booking ini sudah dijawab.'; end if;

  if p_approve then
    update public.rooms set vacant = false where id = b.room_id and vacant;
    if not found then raise exception 'Kamar ini sudah terisi, jadi booking tidak bisa disetujui.'; end if;
    insert into public.tenants (room_id, name, phone, start_date, months)
    values (b.room_id, b.name, b.phone, b.start_date, b.months);
  end if;
end $$;

-- Lantai baru sekaligus kamarnya: lantai 4 dengan awalan B menjadi B401, B402, dan seterusnya.
create function public.add_floor(p_building_id bigint, p_level int, p_count int, p_type_id bigint, p_prefix text)
returns void
language plpgsql set search_path = ''
as $$
declare v_floor bigint;
begin
  if p_level is null or p_level not between 1 and 50 then raise exception 'Nomor lantai harus 1 sampai 50.'; end if;
  if p_count is null or p_count not between 0 and 50 then raise exception 'Jumlah kamar harus 0 sampai 50.'; end if;
  if exists (select 1 from public.floors where building_id = p_building_id and level = p_level) then
    raise exception 'Lantai % sudah ada di gedung ini.', p_level;
  end if;
  insert into public.floors (building_id, level) values (p_building_id, p_level) returning id into v_floor;
  insert into public.rooms (floor_id, room_type_id, number, position)
  select v_floor, p_type_id, coalesce(p_prefix, '') || (p_level * 100 + n), n from generate_series(1, p_count) n;
end $$;

revoke all on function public.check_out_tenant(bigint) from public, anon, authenticated;
revoke all on function public.add_floor(bigint, int, int, bigint, text) from public, anon, authenticated;
grant execute on function public.check_out_tenant(bigint) to authenticated;
grant execute on function public.add_floor(bigint, int, int, bigint, text) to authenticated;
