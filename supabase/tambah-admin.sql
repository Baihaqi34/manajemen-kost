-- Jalankan setelah membuat akun di Authentication > Users.
-- Ganti email di bawah dengan email akun itu. Hasilnya harus satu baris.
insert into public.admins (user_id)
select id from auth.users where email = 'admin@contoh.com'
returning user_id;
