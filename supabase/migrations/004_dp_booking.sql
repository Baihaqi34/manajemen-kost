-- Booking wajib DP. Tanpa DP, booking tidak bisa disetujui dan kamarnya masih bisa dipesan orang lain.
-- Jalankan sekali, setelah 003. Tidak menghapus data yang sudah ada.

-- Null berarti DP belum diterima
alter table public.bookings
  add column dp_amount int check (dp_amount between 1 and 100000000),
  add column dp_date date,
  add constraint dp_lengkap check ((dp_amount is null) = (dp_date is null));

-- Diatur admin di halaman Pengaturan. 0 berarti tanpa batas minimal.
alter table public.kos add column min_dp int not null default 0 check (min_dp between 0 and 100000000);

-- Satu kamar hanya ditahan oleh satu booking yang sudah DP
create unique index satu_dp_per_kamar on public.bookings (room_id) where status = 'baru' and dp_amount is not null;

-- Mencatat DP yang diterima admin. Nominal null membatalkan catatan yang salah.
create function public.record_dp(p_id bigint, p_amount int) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_room bigint; v_vacant boolean; v_min int;
begin
  if not private.is_admin() then raise exception 'Hanya admin yang boleh mencatat DP.' using errcode = '42501'; end if;

  select room_id into v_room from public.bookings where id = p_id and status = 'baru';
  if v_room is null then raise exception 'Booking ini sudah dijawab.'; end if;

  if p_amount is not null then
    if p_amount not between 1 and 100000000 then raise exception 'Nominal DP tidak valid.'; end if;
    select min_dp into v_min from public.kos;
    if p_amount < v_min then raise exception 'DP paling sedikit Rp%.', replace(to_char(v_min, 'FM999,999,999'), ',', '.'); end if;
    -- Kunci kamarnya supaya dua DP tidak dicatat bersamaan
    select vacant into v_vacant from public.rooms where id = v_room for update;
    if not v_vacant then raise exception 'Kamar ini sudah terisi.'; end if;
    if exists (select 1 from public.bookings where room_id = v_room and id <> p_id and status = 'baru' and dp_amount is not null) then
      raise exception 'Kamar ini sudah ditahan booking lain yang sudah DP.';
    end if;
  end if;

  update public.bookings
  set dp_amount = p_amount, dp_date = case when p_amount is not null then (now() at time zone 'Asia/Jakarta')::date end
  where id = p_id and status = 'baru';
  if not found then raise exception 'Booking ini sudah dijawab.'; end if;
end $$;

revoke all on function public.record_dp(bigint, int) from public, anon, authenticated;
grant execute on function public.record_dp(bigint, int) to authenticated;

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
    insert into public.tenants (room_id, name, phone, start_date, months)
    values (b.room_id, b.name, b.phone, b.start_date, b.months);
  end if;
end $$;

-- Sama seperti sebelumnya, ditambah penolakan untuk kamar yang sudah ditahan dengan DP.
create or replace function public.create_booking(p_room_id bigint, p_name text, p_phone text, p_start_date date, p_months int)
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
  if exists (select 1 from public.bookings where room_id = p_room_id and status = 'baru' and dp_amount is not null) then
    raise exception 'Kamar ini sudah dipesan orang lain yang membayar DP. Pilih kamar lain.';
  end if;

  insert into public.bookings (room_id, name, phone, start_date, months, rent)
  values (p_room_id, v_name, v_phone, p_start_date, p_months, v_rent);
end $$;
