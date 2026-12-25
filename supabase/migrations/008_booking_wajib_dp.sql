-- Booking hanya bisa dibuat setelah DP diisi di Pengaturan. Tidak ada lagi booking seharga sewa penuh karena DP kosong.
-- Jalankan sekali, setelah 007. Tidak menghapus data yang sudah ada.

-- Booking lama dari sebelum pembayaran QRIS belum punya nominal
update public.bookings set first_amount = coalesce(dp_amount, rent) where first_amount is null;
alter table public.bookings alter column first_amount set not null;

create or replace function private.first_min(p_rent int) returns int
language plpgsql stable set search_path = ''
as $$
declare v_dp int := (select min_dp from public.kos);
begin
  if coalesce(v_dp, 0) = 0 then raise exception 'Booking online belum dibuka. Hubungi pengelola.'; end if;
  -- DP yang lebih besar dari sewa cukup dibayar sebesar sewanya
  return least(p_rent, greatest(v_dp, 1000));
end $$;
