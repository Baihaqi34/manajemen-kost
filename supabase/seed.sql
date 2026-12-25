-- Data contoh yang sama dengan landing page. Jalankan sekali, setelah migrations/001_awal.sql.
insert into public.kos (name, address, visit_hours) values
  ('Kos Toren', 'Jl. Contoh No. 12, Kota Anda', 'Setiap hari, 09.00 sampai 17.00');

insert into public.room_types (name, rent, width_cm, length_cm, private_bathroom, cooling, note, position) values
  ('Lantai 1', 900000, 300, 400, true, 'Kipas angin', 'Dekat dapur dan parkiran, tanpa naik tangga.', 1),
  ('Lantai 2', 1000000, 350, 450, true, 'AC', 'Kamar paling luas, dengan balkon di depan pintu.', 2),
  ('Lantai 3', 850000, 300, 300, false, 'Kipas angin', 'Paling hemat dan paling jauh dari suara jalan.', 3);

insert into public.buildings (name) values ('Gedung utama');
insert into public.floors (building_id, level) select b.id, l from public.buildings b, generate_series(1, 3) l;

insert into public.rooms (floor_id, room_type_id, number, position, vacant)
select f.id, t.id, (f.level * 100 + n)::text, n, (f.level * 100 + n) in (105, 301, 305)
from public.floors f
join public.room_types t on t.position = f.level
cross join generate_series(1, 5) n;
