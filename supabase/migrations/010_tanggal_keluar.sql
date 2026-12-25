-- Rencana tanggal keluar. Penghuni tetap menempati kamarnya sampai tanggal itu tiba.
-- Jalankan sekali, setelah 009. Tidak menghapus data yang sudah ada.

alter table public.tenants add column leave_on date;

-- Sama seperti sebelumnya, tetapi bulan yang jatuh tempo sejak tanggal keluar tidak ditagih dan tidak diingatkan
create or replace function private.bill_amount(t public.tenants, p_period int) returns int
language sql immutable set search_path = ''
as $$
  select case when (t.start_date + (p_period - 1) * interval '1 month')::date >= coalesce(t.left_on, t.leave_on) then 0
    else t.rent - least(t.rent::bigint, greatest(t.dp - t.rent::bigint * (p_period - 1), 0))::int end
$$;

-- Sama seperti sebelumnya, ditambah rencana tanggal keluar
create or replace function public.payment_info(p_key text, p_token uuid) returns jsonb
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
    'tenant', jsonb_build_object('id', t.id, 'start_date', t.start_date, 'months', t.months, 'rent', t.rent, 'dp', t.dp, 'left_on', t.left_on, 'leave_on', t.leave_on),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('tenant_id', tenant_id, 'period', period, 'amount', amount, 'paid_on', paid_on, 'charge_id', charge_id)), '[]') from public.payments where tenant_id = t.id),
    'charge', private.charge_json(c));
end $$;

-- Dipanggil server secara berkala. Kamarnya menjadi kosong lewat pemicu yang sudah ada.
create function public.finish_leaves(p_key text) returns int
language plpgsql security definer set search_path = ''
as $$
declare v_count int;
begin
  perform private.check_server(p_key);
  update public.tenants set left_on = leave_on where left_on is null and leave_on <= (now() at time zone 'Asia/Jakarta')::date;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.finish_leaves(text) from public, anon, authenticated;
grant execute on function public.finish_leaves(text) to anon;
