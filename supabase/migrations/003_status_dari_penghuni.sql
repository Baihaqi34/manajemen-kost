-- Kamar terisi hanya jika ada penghuni yang masih tinggal di sana, selain itu kosong.
-- Jalankan sekali, setelah 002. Kamar yang terisi tanpa penghuni menjadi kosong.

-- Status dihitung dari penghuni setiap kali ditulis, jadi tidak bisa diisi manual.
create or replace function private.guard_vacant() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.vacant := not exists (select 1 from public.tenants where room_id = new.id and left_on is null);
  return new;
end $$;

drop trigger guard_vacant on public.rooms;
create trigger guard_vacant before insert or update of vacant on public.rooms
  for each row execute function private.guard_vacant();

-- Booking menjadi penghuni hanya setelah admin menyetujuinya.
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
    -- Kunci kamarnya supaya dua booking tidak disetujui bersamaan
    perform 1 from public.rooms where id = b.room_id and vacant for update;
    if not found then raise exception 'Kamar ini sudah terisi, jadi booking tidak bisa disetujui.'; end if;
    insert into public.tenants (room_id, name, phone, start_date, months)
    values (b.room_id, b.name, b.phone, b.start_date, b.months);
  end if;
end $$;

-- Hitung ulang status semua kamar yang sudah ada.
update public.rooms set vacant = vacant;
