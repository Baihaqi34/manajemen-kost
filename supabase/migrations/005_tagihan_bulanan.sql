-- Tagihan bulanan penghuni. Jatuh tempo mengikuti tanggal masuk setiap bulan.
-- Tagihannya dihitung dari data penghuni, jadi yang disimpan hanya pembayarannya.
-- Jalankan sekali, setelah 004. Tidak menghapus data yang sudah ada.

alter table public.tenants
  -- Harga per bulan yang disepakati, supaya tidak ikut berubah ketika harga tipe kamar naik
  add column rent int check (rent between 1 and 100000000),
  -- DP memotong tagihan pertama, sisanya memotong tagihan berikutnya
  add column dp int not null default 0 check (dp between 0 and 100000000);

update public.tenants t set rent = y.rent
from public.rooms r join public.room_types y on y.id = r.room_type_id
where r.id = t.room_id;
alter table public.tenants alter column rent set not null;

-- Penghuni yang dicatat manual memakai harga tipe kamarnya
create function private.fill_rent() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.rent is null then
    select y.rent into new.rent from public.rooms r join public.room_types y on y.id = r.room_type_id where r.id = new.room_id;
  end if;
  return new;
end $$;
create trigger fill_rent before insert on public.tenants for each row execute function private.fill_rent();
revoke all on function private.fill_rent() from public;

create table public.payments (
  id bigint generated always as identity primary key,
  tenant_id bigint not null references public.tenants (id) on delete cascade,
  -- Bulan ke berapa sejak tanggal masuk, mulai dari 1
  period int not null check (period between 1 and 60),
  amount int not null check (amount >= 0),
  paid_on date not null default (now() at time zone 'Asia/Jakarta')::date,
  unique (tenant_id, period)
);
revoke all on public.payments from anon, authenticated;
grant select, delete on public.payments to authenticated;
alter table public.payments enable row level security;
create policy "hanya admin" on public.payments for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Satu-satunya jalan mencatat pembayaran. Nominalnya dihitung database, bukan browser.
create function public.pay_bill(p_tenant_id bigint, p_period int) returns void
language plpgsql security definer set search_path = ''
as $$
declare t public.tenants;
begin
  if not private.is_admin() then raise exception 'Hanya admin yang boleh mencatat pembayaran.' using errcode = '42501'; end if;
  select * into t from public.tenants where id = p_tenant_id;
  if t.id is null or p_period is null or p_period not between 1 and t.months then raise exception 'Tagihan ini tidak ada.'; end if;
  insert into public.payments (tenant_id, period, amount)
  values (t.id, p_period, t.rent - least(t.rent::bigint, greatest(t.dp - t.rent::bigint * (p_period - 1), 0))::int)
  on conflict (tenant_id, period) do nothing;
  if not found then raise exception 'Tagihan ini sudah lunas.'; end if;
end $$;
revoke all on function public.pay_bill(bigint, int) from public, anon, authenticated;
grant execute on function public.pay_bill(bigint, int) to authenticated;

-- Sama seperti sebelumnya, ditambah harga dan DP yang ikut dicatat pada penghuninya.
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
    if b.dp_amount is null then raise exception 'DP belum diterima, jadi booking belum bisa disetujui.'; end if;
    -- Kunci kamarnya supaya dua booking tidak disetujui bersamaan
    perform 1 from public.rooms where id = b.room_id and vacant for update;
    if not found then raise exception 'Kamar ini sudah terisi, jadi booking tidak bisa disetujui.'; end if;
    insert into public.tenants (room_id, name, phone, start_date, months, rent, dp)
    values (b.room_id, b.name, b.phone, b.start_date, b.months, b.rent, b.dp_amount);
  end if;
end $$;
