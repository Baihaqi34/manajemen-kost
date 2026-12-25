-- Biaya QRIS ditanggung pembayar, dan booking selalu dibayar sebesar DP di Pengaturan.
-- Jalankan sekali, setelah 006. Tidak menghapus data yang sudah ada.

-- amount tetap nominal tagihannya. payable adalah yang dibayar pelanggan, sudah termasuk biaya QRIS.
alter table public.charges add column payable int, add check (payable >= amount);

create or replace function private.charge_json(c public.charges) returns jsonb
language sql stable set search_path = ''
as $$ select case when c.id is null then null else jsonb_build_object('id', c.id, 'period', c.period, 'amount', c.amount, 'payable', c.payable, 'status', c.status, 'provider_id', c.provider_id, 'qr', c.qr, 'expires_at', c.expires_at, 'service_date', c.service_date, 'problem', c.problem) end $$;

drop function public.start_booking(text, bigint, text, text, date, boolean);
drop function public.save_charge(text, uuid, text, text, timestamptz);
drop function public.settle_charge(text, uuid, text, text, int, date);

-- Sama seperti sebelumnya, tanpa pilihan bayar penuh
create function public.start_booking(p_key text, p_room_id bigint, p_name text, p_phone text, p_start_date date) returns uuid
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
  values (p_room_id, v_name, v_phone, p_start_date, v_rent, private.first_min(v_rent), now() + interval '15 minutes')
  returning token into v_token;
  return v_token;
end $$;

create function public.save_charge(p_key text, p_id uuid, p_provider_id text, p_qr text, p_payable int, p_expires_at timestamptz) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_booking bigint;
begin
  perform private.check_server(p_key);
  update public.charges set provider_id = p_provider_id, qr = p_qr, payable = p_payable, expires_at = p_expires_at where id = p_id returning booking_id into v_booking;
  update public.bookings set hold_until = p_expires_at where id = v_booking and dp_amount is null;
end $$;

-- Sama seperti sebelumnya, tetapi mencocokkan nominal yang benar-benar dibayar.
-- Isinya dikembalikan hanya saat uangnya pertama kali tercatat, supaya pesan WhatsApp terkirim sekali.
create function public.settle_charge(p_key text, p_id uuid, p_provider_id text, p_status text, p_amount int, p_paid_on date) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare c public.charges; b public.bookings; v_problem text;
begin
  perform private.check_server(p_key);
  select * into c from public.charges where id = p_id for update;
  if c.id is null or c.status = 'succeeded' then return null; end if;
  if c.provider_id is not null and c.provider_id <> p_provider_id then raise exception 'Nomor transaksi tidak cocok.'; end if;

  -- Pembayaran yang kedaluwarsa atau gagal masih bisa disusul uang masuk, jadi statusnya boleh berubah lagi
  if p_status in ('expired', 'failed', 'canceled') then
    update public.charges set status = case when p_status = 'expired' then 'expired' else 'failed' end, provider_id = p_provider_id where id = c.id;
    return null;
  end if;
  if p_status <> 'succeeded' then return null; end if;
  if p_amount is distinct from coalesce(c.payable, c.amount) then raise exception 'Nominal pembayaran tidak cocok.'; end if;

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
  return jsonb_build_object('token', coalesce(b.token, (select token from public.tenants where id = c.tenant_id)), 'period', c.period, 'amount', c.amount, 'payable', coalesce(c.payable, c.amount), 'problem', v_problem);
end $$;

revoke all on function public.start_booking(text, bigint, text, text, date), public.save_charge(text, uuid, text, text, int, timestamptz),
  public.settle_charge(text, uuid, text, text, int, date) from public, anon, authenticated;
grant execute on function public.start_booking(text, bigint, text, text, date), public.save_charge(text, uuid, text, text, int, timestamptz),
  public.settle_charge(text, uuid, text, text, int, date) to anon;
