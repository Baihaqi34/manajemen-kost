-- Pengingat tagihan lewat WhatsApp, beberapa hari sebelum jatuh tempo.
-- Jalankan sekali, setelah 008. Tidak menghapus data yang sudah ada.

-- Berapa hari sebelum jatuh tempo. 0 berarti tepat di harinya, kosong berarti tanpa pengingat.
alter table public.kos add column remind_days int[] not null default '{7,3,1}'
  check (cardinality(remind_days) <= 10 and 0 <= all (remind_days) and 30 >= all (remind_days));

-- Catatan supaya setiap pengingat terkirim sekali
create table private.reminders (
  id bigint generated always as identity primary key,
  tenant_id bigint not null references public.tenants (id) on delete cascade,
  due date not null,
  days int not null,
  tries int not null default 1,
  last_try timestamptz not null default now(),
  sent_at timestamptz,
  unique (tenant_id, due, days)
);
revoke all on private.reminders from public, anon, authenticated;

-- Mengambil pengingat yang harus dikirim sekarang dan langsung menandainya, supaya dua server tidak mengirim yang sama.
-- Yang gagal dicoba lagi setelah 30 menit, paling banyak 3 kali.
create function public.claim_reminders(p_key text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date; v_result jsonb;
begin
  perform private.check_server(p_key);
  with bills as (
    select t.*, n as period, (t.start_date + n * interval '1 month' - interval '1 month')::date as rough
    from public.tenants t cross join lateral generate_series(1, coalesce(t.months, 600)) n
    where t.left_on is null
  ), due as (
    -- Dihitung dari tanggal masuk, supaya akhir bulan sama dengan yang tampil di situs
    select b.id, b.name, b.phone, b.room_id, b.token, b.created_at, b.period, (b.start_date + (b.period - 1) * interval '1 month')::date as due_on, private.bill_amount(t, b.period) as amount
    from bills b join public.tenants t on t.id = b.id
    where b.rough between v_today - 5 and v_today + 40
  ), pick as (
    -- Jika server sempat mati, pengingat yang terlewat dikirim saat menyala lagi
    select d.*, (select min(k) from public.kos, unnest(remind_days) k where k >= d.due_on - v_today) as days
    from due d
    where d.due_on >= v_today and d.amount > 0
      and not exists (select 1 from public.payments p where p.tenant_id = d.id and p.period = d.period)
  ), claimed as (
    insert into private.reminders as r (tenant_id, due, days)
    -- Penghuni yang baru dicatat sudah mendapat pesan sendiri, jadi pengingat dari sebelum itu dilewati
    select id, due_on, days from pick where days is not null and due_on - days > (created_at at time zone 'Asia/Jakarta')::date
    on conflict (tenant_id, due, days) do update set tries = r.tries + 1, last_try = now()
      where r.sent_at is null and r.tries < 3 and r.last_try < now() - interval '30 minutes'
    returning r.id, r.tenant_id, r.due
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', p.name, 'phone', p.phone, 'token', p.token, 'period', p.period, 'due', c.due, 'left', c.due - v_today, 'amount', p.amount,
    'room', (select number from public.rooms where id = p.room_id),
    -- Tagihan sebelumnya yang belum dibayar ditampilkan lebih dulu di halaman pembayaran
    'earlier', (select count(*) from generate_series(1, p.period - 1) n, public.tenants t where t.id = p.id and private.bill_amount(t, n) > 0
      and not exists (select 1 from public.payments x where x.tenant_id = t.id and x.period = n)))), '[]')
  into v_result from claimed c join pick p on p.id = c.tenant_id and p.due_on = c.due;
  return v_result;
end $$;

create function public.finish_reminder(p_key text, p_id bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.check_server(p_key);
  update private.reminders set sent_at = now() where id = p_id;
end $$;

revoke all on function public.claim_reminders(text), public.finish_reminder(text, bigint) from public, anon, authenticated;
grant execute on function public.claim_reminders(text), public.finish_reminder(text, bigint) to anon;
