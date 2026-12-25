-- Pembayaran QRIS untuk booking dan tagihan bulanan, dan sewa bulanan tanpa batas waktu.
-- Jalankan sekali, setelah 005. Tidak menghapus data yang sudah ada.

-- Lama sewa boleh kosong: penghuni membayar bulanan sampai tercatat keluar
alter table public.bookings alter column months drop not null;
alter table public.tenants alter column months drop not null;
alter table public.payments drop constraint payments_period_check;
alter table public.payments add constraint payments_period_check check (period between 1 and 600);

-- token adalah alamat halaman pembayaran yang tidak bisa ditebak
alter table public.bookings
  add column token uuid not null unique default gen_random_uuid(),
  add column first_amount int check (first_amount between 1000 and 100000000),
  -- Selama belum lewat, kamarnya ditahan supaya tidak dibayar dua orang
  add column hold_until timestamptz;
alter table public.tenants add column token uuid not null unique default gen_random_uuid();

-- Setiap QRIS yang pernah dibuat
create table public.charges (
  id uuid primary key default gen_random_uuid(),
  booking_id bigint references public.bookings (id) on delete cascade,
  tenant_id bigint references public.tenants (id) on delete cascade,
  period int check (period between 1 and 600),
  amount int not null check (amount between 1 and 100000000),
  service_date date not null,
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'expired', 'failed')),
  provider_id text unique,
  qr text,
  expires_at timestamptz not null,
  paid_on date,
  -- Terisi jika uangnya masuk tetapi harus dikembalikan
  problem text,
  refunded_on date,
  created_at timestamptz not null default now(),
  check ((booking_id is null) <> (tenant_id is null)),
  check ((tenant_id is null) = (period is null))
);
create index on public.charges (booking_id);
create index on public.charges (tenant_id);
revoke all on public.charges from anon, authenticated;
grant select on public.charges to authenticated;
grant update (refunded_on) on public.charges to authenticated;
alter table public.charges enable row level security;
create policy "admin membaca" on public.charges for select to authenticated using ((select private.is_admin()));
create policy "admin mencatat pengembalian" on public.charges for update to authenticated
  using ((select private.is_admin()) and problem is not null) with check ((select private.is_admin()));

alter table public.payments add column charge_id uuid unique references public.charges (id);
-- Pembayaran QRIS tidak bisa dibatalkan dari halaman admin
create policy "qris tidak bisa dibatalkan" on public.payments as restrictive for delete to authenticated using (charge_id is null);

-- Bukti bahwa perintah pembayaran datang dari server situs. Yang disimpan hanya sidik kuncinya.
create table private.server_key (id int primary key default 1 check (id = 1), hash text not null);
revoke all on private.server_key from public, anon, authenticated;

create function private.check_server(p_key text) returns void
language plpgsql set search_path = ''
as $$
begin
  if not exists (select 1 from private.server_key where hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex')) then
    raise exception 'Server ini belum dikenali database.' using errcode = '42501';
  end if;
end $$;

-- Pembayaran pertama paling sedikit: minimal DP, atau sewa sebulan penuh jika minimal DP belum diatur
create function private.first_min(p_rent int) returns int
language sql stable set search_path = ''
as $$ select least(p_rent, case when min_dp = 0 then p_rent else greatest(min_dp, 1000) end) from public.kos $$;

create function private.room_taken(p_room_id bigint, p_except bigint) returns boolean
language sql stable set search_path = ''
as $$
  select not exists (select 1 from public.rooms where id = p_room_id and vacant)
    or exists (select 1 from public.bookings where room_id = p_room_id and id is distinct from p_except and status = 'baru' and (dp_amount is not null or hold_until > now()))
$$;

create function private.bill_amount(t public.tenants, p_period int) returns int
language sql immutable set search_path = ''
as $$ select t.rent - least(t.rent::bigint, greatest(t.dp - t.rent::bigint * (p_period - 1), 0))::int $$;

create function private.charge_json(c public.charges) returns jsonb
language sql stable set search_path = ''
as $$ select case when c.id is null then null else jsonb_build_object('id', c.id, 'period', c.period, 'amount', c.amount, 'status', c.status, 'provider_id', c.provider_id, 'qr', c.qr, 'expires_at', c.expires_at, 'service_date', c.service_date, 'problem', c.problem) end $$;

-- Pengganti create_booking dan record_dp: booking dibuat server, dan DP hanya tercatat dari pembayaran yang masuk
drop function public.create_booking(bigint, text, text, date, int);
drop function public.record_dp(bigint, int);

create function public.start_booking(p_key text, p_room_id bigint, p_name text, p_phone text, p_start_date date, p_full boolean) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_name text := trim(coalesce(p_name, ''));
  v_rent int;
  v_token uuid;
begin
  perform private.check_server(p_key);
  if left(v_phone, 1) = '0' then v_phone := '62' || substr(v_phone, 2); end if;
  if char_length(v_name) not between 3 and 100 then raise exception 'Isi nama lengkap Anda.'; end if;
  if v_phone !~ '^628[0-9]{7,11}$' then raise exception 'Nomor WhatsApp tidak valid.'; end if;
  if p_start_date is null or p_start_date < v_today or p_start_date > v_today + 180 then
    raise exception 'Tanggal masuk harus antara hari ini dan 6 bulan ke depan.';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_phone));
  if (select count(*) from public.bookings where phone = v_phone and status = 'baru' and (dp_amount is not null or hold_until > now())) >= 3 then
    raise exception 'Nomor ini masih punya 3 booking yang berjalan.';
  end if;

  -- Kunci kamarnya supaya dua orang tidak menahannya bersamaan
  perform 1 from public.rooms where id = p_room_id and vacant for update;
  if not found then raise exception 'Kamar ini sudah terisi. Pilih kamar lain.'; end if;
  if private.room_taken(p_room_id, null) then raise exception 'Kamar ini sudah atau sedang dibayar orang lain. Pilih kamar lain, atau coba lagi 15 menit lagi.'; end if;
  select t.rent into v_rent from public.rooms r join public.room_types t on t.id = r.room_type_id where r.id = p_room_id;

  insert into public.bookings (room_id, name, phone, start_date, rent, first_amount, hold_until)
  values (p_room_id, v_name, v_phone, p_start_date, v_rent, case when p_full then v_rent else private.first_min(v_rent) end, now() + interval '15 minutes')
  returning token into v_token;
  return v_token;
end $$;

-- Isi halaman pembayaran
create function public.payment_info(p_key text, p_token uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare b public.bookings; t public.tenants; c public.charges;
begin
  perform private.check_server(p_key);
  select * into b from public.bookings where token = p_token;
  if b.id is not null then
    select * into c from public.charges where booking_id = b.id order by (status = 'succeeded') desc, created_at desc limit 1;
    return jsonb_build_object('kind', 'booking', 'name', b.name, 'phone', b.phone, 'room', (select number from public.rooms where id = b.room_id),
      'start_date', b.start_date, 'rent', b.rent, 'status', b.status, 'paid', b.dp_amount,
      'amount', coalesce(b.first_amount, private.first_min(b.rent)), 'blocked', private.room_taken(b.room_id, b.id), 'charge', private.charge_json(c));
  end if;
  select * into t from public.tenants where token = p_token;
  if t.id is null then return null; end if;
  select * into c from public.charges where tenant_id = t.id order by created_at desc limit 1;
  return jsonb_build_object('kind', 'tagihan', 'name', t.name, 'phone', t.phone, 'room', (select number from public.rooms where id = t.room_id),
    'tenant', jsonb_build_object('id', t.id, 'start_date', t.start_date, 'months', t.months, 'rent', t.rent, 'dp', t.dp, 'left_on', t.left_on),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('tenant_id', tenant_id, 'period', period, 'amount', amount, 'paid_on', paid_on, 'charge_id', charge_id)), '[]') from public.payments where tenant_id = t.id),
    'charge', private.charge_json(c));
end $$;

-- Memakai lagi QRIS yang masih berlaku, atau menyiapkan yang baru. Nominalnya dihitung di sini.
create function public.open_charge(p_key text, p_token uuid, p_period int default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  b public.bookings; t public.tenants; c public.charges; v_amount int;
begin
  perform private.check_server(p_key);
  select * into b from public.bookings where token = p_token for update;
  if b.id is not null then
    if b.status <> 'baru' then raise exception 'Booking ini sudah dijawab pengelola.'; end if;
    if b.dp_amount is not null then raise exception 'Booking ini sudah dibayar.'; end if;
    perform 1 from public.rooms where id = b.room_id for update;
    if private.room_taken(b.room_id, b.id) then raise exception 'Kamar ini sudah atau sedang dibayar orang lain. Silakan booking kamar lain.'; end if;
    select * into c from public.charges where booking_id = b.id and status = 'pending' and expires_at > now() + interval '30 seconds' order by created_at desc limit 1;
    if c.id is null then
      insert into public.charges (booking_id, amount, service_date, expires_at)
      values (b.id, coalesce(b.first_amount, private.first_min(b.rent)), greatest(b.start_date, v_today), now() + interval '15 minutes') returning * into c;
      update public.bookings set hold_until = c.expires_at where id = b.id;
    end if;
    return private.charge_json(c);
  end if;

  select * into t from public.tenants where token = p_token for update;
  if t.id is null or p_period is null or p_period not between 1 and coalesce(t.months, 600) then raise exception 'Tagihan ini tidak ada.'; end if;
  v_amount := private.bill_amount(t, p_period);
  if v_amount = 0 or exists (select 1 from public.payments where tenant_id = t.id and period = p_period) then raise exception 'Tagihan ini sudah lunas.'; end if;
  select * into c from public.charges where tenant_id = t.id and period = p_period and amount = v_amount and status = 'pending' and expires_at > now() + interval '30 seconds' order by created_at desc limit 1;
  if c.id is null then
    insert into public.charges (tenant_id, period, amount, service_date, expires_at)
    values (t.id, p_period, v_amount, v_today, now() + interval '60 minutes') returning * into c;
  end if;
  return private.charge_json(c);
end $$;

create function public.save_charge(p_key text, p_id uuid, p_provider_id text, p_qr text, p_expires_at timestamptz) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_booking bigint;
begin
  perform private.check_server(p_key);
  update public.charges set provider_id = p_provider_id, qr = p_qr, expires_at = p_expires_at where id = p_id returning booking_id into v_booking;
  update public.bookings set hold_until = p_expires_at where id = v_booking and dp_amount is null;
end $$;

-- Mencatat hasil dari penyedia pembayaran. Aman dipanggil berkali-kali untuk pembayaran yang sama.
create function public.settle_charge(p_key text, p_id uuid, p_provider_id text, p_status text, p_amount int, p_paid_on date) returns void
language plpgsql security definer set search_path = ''
as $$
declare c public.charges; b public.bookings; v_problem text;
begin
  perform private.check_server(p_key);
  select * into c from public.charges where id = p_id for update;
  if c.id is null or c.status = 'succeeded' then return; end if;
  if c.provider_id is not null and c.provider_id <> p_provider_id then raise exception 'Nomor transaksi tidak cocok.'; end if;

  -- Pembayaran yang kedaluwarsa atau gagal masih bisa disusul uang masuk, jadi statusnya boleh berubah lagi
  if p_status in ('expired', 'failed', 'canceled') then
    update public.charges set status = case when p_status = 'expired' then 'expired' else 'failed' end, provider_id = p_provider_id where id = c.id;
    return;
  end if;
  if p_status <> 'succeeded' then return; end if;
  if p_amount is distinct from c.amount then raise exception 'Nominal pembayaran tidak cocok.'; end if;

  update public.charges set status = 'succeeded', provider_id = p_provider_id, paid_on = p_paid_on where id = c.id;
  if c.booking_id is not null then
    select * into b from public.bookings where id = c.booking_id for update;
    perform 1 from public.rooms where id = b.room_id for update;
    if b.status <> 'baru' then v_problem := 'Booking sudah dijawab sebelum uangnya masuk.';
    elsif b.dp_amount is not null then v_problem := 'Booking ini dibayar dua kali.';
    elsif not exists (select 1 from public.rooms where id = b.room_id and vacant)
      or exists (select 1 from public.bookings where room_id = b.room_id and id <> b.id and status = 'baru' and dp_amount is not null) then
      v_problem := 'Kamarnya sudah diambil orang lain.';
    else
      update public.bookings set dp_amount = c.amount, dp_date = p_paid_on where id = b.id;
    end if;
  else
    insert into public.payments (tenant_id, period, amount, paid_on, charge_id) values (c.tenant_id, c.period, c.amount, p_paid_on, c.id)
    on conflict (tenant_id, period) do nothing;
    if not found then v_problem := 'Tagihan ini dibayar dua kali.'; end if;
  end if;
  if v_problem is not null then update public.charges set problem = v_problem where id = c.id; end if;
end $$;

-- Sama seperti sebelumnya, untuk lama sewa yang boleh kosong
create or replace function public.pay_bill(p_tenant_id bigint, p_period int) returns void
language plpgsql security definer set search_path = ''
as $$
declare t public.tenants;
begin
  if not private.is_admin() then raise exception 'Hanya admin yang boleh mencatat pembayaran.' using errcode = '42501'; end if;
  select * into t from public.tenants where id = p_tenant_id;
  if t.id is null or p_period is null or p_period not between 1 and coalesce(t.months, 600) then raise exception 'Tagihan ini tidak ada.'; end if;
  insert into public.payments (tenant_id, period, amount) values (t.id, p_period, private.bill_amount(t, p_period))
  on conflict (tenant_id, period) do nothing;
  if not found then raise exception 'Tagihan ini sudah lunas.'; end if;
end $$;

-- Sama seperti sebelumnya. Menolak booking yang sudah dibayar menandai uangnya untuk dikembalikan.
create or replace function public.answer_booking(p_id bigint, p_approve boolean) returns void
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
    if b.dp_amount is null then raise exception 'Booking ini belum dibayar, jadi belum bisa disetujui.'; end if;
    perform 1 from public.rooms where id = b.room_id and vacant for update;
    if not found then raise exception 'Kamar ini sudah terisi, jadi booking tidak bisa disetujui.'; end if;
    insert into public.tenants (room_id, name, phone, start_date, months, rent, dp)
    values (b.room_id, b.name, b.phone, b.start_date, b.months, b.rent, b.dp_amount);
  else
    update public.charges set problem = 'Booking ditolak.' where booking_id = b.id and status = 'succeeded' and problem is null;
  end if;
end $$;

revoke all on function private.check_server(text), private.first_min(int), private.room_taken(bigint, bigint), private.bill_amount(public.tenants, int), private.charge_json(public.charges) from public;
revoke all on function public.start_booking(text, bigint, text, text, date, boolean), public.payment_info(text, uuid), public.open_charge(text, uuid, int),
  public.save_charge(text, uuid, text, text, timestamptz), public.settle_charge(text, uuid, text, text, int, date) from public, anon, authenticated;
-- Dipanggil server tanpa sesi. Tanpa kunci server yang benar, semuanya menolak.
grant execute on function public.start_booking(text, bigint, text, text, date, boolean), public.payment_info(text, uuid), public.open_charge(text, uuid, int),
  public.save_charge(text, uuid, text, text, timestamptz), public.settle_charge(text, uuid, text, text, int, date) to anon;
