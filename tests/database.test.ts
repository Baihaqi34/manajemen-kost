// Menguji SQL Supabase di Postgres tertanam, tanpa menyentuh proyek asli.
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, beforeEach, afterEach, test } from "node:test";

const ADMIN = "00000000-0000-0000-0000-000000000001";
const OTHER = "00000000-0000-0000-0000-000000000002";
const sql = (path: string) => readFileSync(new URL(`../supabase/${path}`, import.meta.url), "utf8");
const KEY = "kunci-server-uji";
let db: PGlite;

/** Tiruan bagian Supabase yang dipakai migrasi, termasuk hak bawaan yang longgar. */
const SUPABASE = `
  create role anon; create role authenticated;
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  insert into auth.users values ('${ADMIN}'), ('${OTHER}');`;

before(async () => {
  db = new PGlite();
  await db.exec(SUPABASE);
  await db.exec(sql("migrations/001_awal.sql"));
  await db.exec(sql("seed.sql"));
  await db.exec(sql("migrations/002_denah_dan_penghuni.sql"));
  // Kamar 201 sudah berpenghuni sebelum migrasi 003 dipasang
  await db.exec("insert into tenants (room_id, name, phone, start_date, months) select id, 'Penghuni Lama', '6281200000009', now(), 3 from rooms where number = '201'");
  await db.exec(sql("migrations/003_status_dari_penghuni.sql"));
  await db.exec(sql("migrations/004_dp_booking.sql"));
  await db.exec(sql("migrations/005_tagihan_bulanan.sql"));
  await db.exec(sql("migrations/006_qris.sql"));
  await db.exec(sql("migrations/007_biaya_dan_dp.sql"));
  await db.exec(sql("migrations/008_booking_wajib_dp.sql"));
  await db.exec(sql("migrations/009_pengingat_tagihan.sql"));
  await db.exec(sql("migrations/010_tanggal_keluar.sql"));
  await db.exec("update kos set min_dp = 300000");
  await db.query("insert into private.server_key (hash) values (encode(sha256(convert_to($1, 'UTF8')), 'hex'))", [KEY]);
  await db.query("insert into admins values ($1)", [ADMIN]);
});
beforeEach(() => db.exec("begin"));
afterEach(() => db.exec("rollback"));

async function as(role: "anon" | "authenticated" | "postgres", uid = "") {
  await db.exec(`reset role; select set_config('test.uid', '${uid}', true); ${role === "postgres" ? "" : `set local role ${role};`}`);
}
const count = async (q: string) => Number((await db.query<{ n: number }>(`select count(*) n from ${q}`)).rows[0].n);
const roomId = async (no: string) => (await db.query<{ id: number }>("select id from rooms where number = $1", [no])).rows[0].id;
/** Booking dari server situs. Mengembalikan token halaman pembayarannya. */
const book = async (no = "105", phone = "0812-0000-0000", days = 7, name = "Uji Coba") =>
  (await db.query<{ t: string }>("select start_booking($1, $2, $3, $4, (now() at time zone 'Asia/Jakarta')::date + $5::int) t", [KEY, await roomId(no), name, phone, days])).rows[0].t;
type Charge = { id: string; amount: number };
const open = async (token: string, period: number | null = null) => (await db.query<{ c: Charge }>("select open_charge($1, $2, $3) c", [KEY, token, period])).rows[0].c;
const settle = (c: Charge, status = "succeeded", amount = c.amount, provider = "pay_" + c.id) =>
  db.query("select settle_charge($1, $2, $3, $4, $5, (now() at time zone 'Asia/Jakarta')::date)", [KEY, c.id, provider, status, amount]);
/** Seolah batas 15 menitnya sudah lewat */
const expire = async () => { await as("postgres"); await db.exec("update bookings set hold_until = now() - interval '1 minute'; update charges set expires_at = now() - interval '1 minute' where status = 'pending'"); await as("anon"); };
const setMin = async (n: number) => { await as("postgres"); await db.query("update kos set min_dp = $1", [n]); await as("anon"); };
const lastId = async () => (await db.query<{ id: number }>("select max(id) id from bookings")).rows[0].id;
/** Menjalankan perintah yang harus gagal tanpa membatalkan transaksi tes. */
async function fails(run: () => Promise<unknown>, message: RegExp) {
  await db.exec("savepoint s");
  await assert.rejects(run, message);
  await db.exec("rollback to savepoint s");
}

test("pengunjung bisa membaca kamar, tidak bisa membaca booking dan admin", async () => {
  await as("anon");
  assert.equal(await count("rooms"), 15);
  assert.equal(await count("rooms where vacant"), 14, "hanya kamar 201 yang berpenghuni");
  await fails(() => count("bookings"), /permission denied/);
  await fails(() => count("admins"), /permission denied/);
});

test("pengunjung tidak bisa mengubah data atau menulis booking langsung", async () => {
  await as("anon");
  await fails(() => db.query("update rooms set vacant = true"), /permission denied/);
  await fails(() => db.query("update room_types set rent = 1"), /permission denied/);
  await fails(() => db.query("insert into bookings (room_id, name, phone, start_date, months, rent) values (1, 'Abc', '628120000000', now(), 1, 1)"), /permission denied/);
  await fails(() => db.query("select answer_booking(1, true)"), /permission denied/);
});

test("booking memakai harga database dan merapikan nomor", async () => {
  await setMin(300000);
  await book();
  await book("104", "081300000000");
  await setMin(5000000);
  await book("103", "081400000000");
  await as("postgres");
  const { rows } = await db.query<Record<string, unknown>>("select phone, rent, first_amount, months, status from bookings order by id");
  assert.deepEqual(rows, [
    { phone: "6281200000000", rent: 900000, first_amount: 300000, months: null, status: "baru" },
    { phone: "6281300000000", rent: 900000, first_amount: 300000, months: null, status: "baru" },
    { phone: "6281400000000", rent: 900000, first_amount: 900000, months: null, status: "baru" },
  ]);
});

test("booking tertutup selama DP belum diisi, bukan ditagih sewa penuh", async () => {
  await setMin(0);
  await fails(() => book(), /belum dibuka/);
  await setMin(300000);
  assert.equal((await open(await book())).amount, 300000);
});

test("booking yang salah ditolak", async () => {
  await as("anon");
  await fails(() => book("201"), /sudah terisi/);
  await fails(() => book("105", "12345"), /WhatsApp/);
  await fails(() => book("105", "081200000000", -1), /Tanggal/);
  await fails(() => book("105", "081200000000", 181), /Tanggal/);
  await fails(() => book("105", "081200000000", 1, "  a "), /nama/);
});

test("satu nomor paling banyak 3 booking yang berjalan", async () => {
  await as("anon");
  for (const [no, phone] of [["103", "081200000000"], ["104", "+62 812 0000 0000"], ["105", "6281200000000"]]) await book(no, phone);
  await fails(() => book("301"), /3 booking/);
  await book("301", "081300000000");
  await expire();
  await book("302");
});

test("akun biasa yang login tetap bukan admin", async () => {
  await as("anon");
  await book();
  await as("authenticated", OTHER);
  assert.equal(await count("bookings"), 0);
  assert.equal(await count("admins"), 0);
  assert.equal((await db.query("update rooms set vacant = false")).affectedRows, 0);
  await fails(() => db.query("insert into admins values ($1)", [OTHER]), /permission denied/);
  await fails(() => db.query("select answer_booking(1, true)"), /Hanya admin/);
});

test("admin menyetujui booking yang sudah dibayar dan kamarnya menjadi terisi", async () => {
  await as("anon");
  await settle(await open(await book()));
  await as("authenticated", ADMIN);
  const id = await lastId();
  await db.query("select answer_booking($1, true)", [id]);
  assert.equal(await count("rooms where number = '105' and vacant"), 0);
  await fails(() => db.query("select answer_booking($1, false)", [id]), /sudah dijawab/);
  await as("anon");
  await fails(() => book("105", "081300000000"), /sudah terisi/);
});

test("status kamar tidak bisa diisi manual, hanya mengikuti penghuni", async () => {
  await as("authenticated", ADMIN);
  await db.query("update rooms set vacant = false where number = '101'");
  assert.equal(await count("rooms where number = '101' and vacant"), 1);
  await db.query("update rooms set vacant = true where number = '201'");
  assert.equal(await count("rooms where number = '201' and vacant"), 0);
  await db.query("insert into rooms (floor_id, room_type_id, number, vacant) select floor_id, room_type_id, '199', false from rooms where number = '101'");
  assert.equal(await count("rooms where number = '199' and vacant"), 1);
});

test("mengosongkan kamar melepas semua penghuninya dan menyimpan riwayatnya", async () => {
  await as("authenticated", ADMIN);
  await addTenant("201");
  await db.query("update tenants set left_on = now() where room_id = $1 and left_on is null", [await roomId("201")]);
  assert.equal(await count("rooms where number = '201' and vacant"), 1);
  assert.equal(await count("tenants where left_on is not null"), 2);
});

test("booking belum membuat penghuni sampai admin menyetujui", async () => {
  await as("anon");
  await book();
  await as("authenticated", ADMIN);
  assert.equal(await count("tenants where name = 'Uji Coba'"), 0);
  assert.equal(await count("rooms where number = '105' and vacant"), 1);
  await db.query("select answer_booking((select max(id) from bookings), false)");
  assert.equal(await count("tenants where name = 'Uji Coba'"), 0);
  assert.equal(await count("rooms where number = '105' and vacant"), 1);
});

test("booking yang belum dibayar tidak bisa disetujui dan hanya menahan kamar 15 menit", async () => {
  await as("anon");
  await book();
  await fails(() => book("105", "081300000000"), /sedang dibayar orang lain/);
  await as("authenticated", ADMIN);
  await fails(() => db.query("select answer_booking((select max(id) from bookings), true)"), /belum dibayar/);
  await expire();
  await book("105", "081300000000");
});

test("fungsi pembayaran menolak tanpa kunci server", async () => {
  await as("anon");
  const c = await open(await book());
  for (const key of [null, "", "salah"]) {
    await fails(() => db.query("select start_booking($1, 1, 'Abc', '081200000000', now()::date)", [key]), /belum dikenali/);
    await fails(() => db.query("select payment_info($1, gen_random_uuid())", [key]), /belum dikenali/);
    await fails(() => db.query("select open_charge($1, gen_random_uuid())", [key]), /belum dikenali/);
    await fails(() => db.query("select save_charge($1, $2, 'x', 'x', 1, now())", [key, c.id]), /belum dikenali/);
    await fails(() => db.query("select settle_charge($1, $2, 'x', 'succeeded', 1, now()::date)", [key, c.id]), /belum dikenali/);
  }
  await fails(() => count("private.server_key"), /permission denied/);
  await fails(() => count("charges"), /permission denied/);
  await as("authenticated", OTHER);
  assert.equal(await count("charges"), 0);
  await as("authenticated", ADMIN);
  await fails(() => db.query("update charges set status = 'succeeded'"), /permission denied/);
  await fails(() => count("private.server_key"), /permission denied/);
});

test("pembayaran dicatat sekali, dan nominal atau transaksi yang salah ditolak", async () => {
  await setMin(300000);
  const token = await book();
  const c = await open(token);
  assert.equal((await open(token)).id, c.id, "QRIS yang masih berlaku dipakai lagi");
  await fails(() => settle(c, "succeeded", 1), /Nominal pembayaran/);
  await db.query("select save_charge($1, $2, 'pay_benar', 'QR', 302367, now() + interval '15 minutes')", [KEY, c.id]);
  await fails(() => settle(c, "succeeded", 302367, "pay_lain"), /tidak cocok/);
  await fails(() => settle(c, "succeeded", c.amount, "pay_benar"), /Nominal pembayaran/);
  const result = async () => (await settle(c, "succeeded", 302367, "pay_benar")).rows[0] as { settle_charge: { token: string; amount: number; payable: number } | null };
  const first = (await result()).settle_charge;
  assert.deepEqual([first?.token, first?.amount, first?.payable], [token, 300000, 302367]);
  assert.equal((await result()).settle_charge, null, "kabar pembayaran hanya sekali");
  await settle(c, "expired", c.amount, "pay_benar");
  await fails(() => open(token), /sudah dibayar/);
  await as("authenticated", ADMIN);
  assert.equal(await count("bookings where dp_amount = 300000"), 1);
  assert.equal(await count("charges where status = 'succeeded' and problem is null"), 1);
});

test("uang yang terlambat masuk tetap dicatat, atau ditandai untuk dikembalikan", async () => {
  await as("anon");
  const a = await open(await book());
  await expire();
  const token = await book("105", "081300000000"), b = await open(token);
  await settle(b);
  await settle(a, "expired");
  await settle(a);
  const lone = await open(await book("104", "081400000000"));
  await settle(lone, "expired");
  await settle(lone);
  await as("authenticated", ADMIN);
  assert.equal(await count("charges where problem like 'Kamarnya sudah%'"), 1);
  assert.equal(await count("bookings where dp_amount is not null"), 2);
  await db.query("select answer_booking($1, false)", [await lastId()]);
  assert.equal(await count("charges where problem = 'Booking ditolak.'"), 1);
  assert.equal((await db.query("update charges set refunded_on = now()")).affectedRows, 2);
});

test("tagihan bulanan dibayar lewat QRIS dan tidak bisa dibatalkan", async () => {
  await as("authenticated", ADMIN);
  await db.query("insert into tenants (room_id, name, phone, start_date, dp) values ($1, 'Bulanan', '6281200000000', now(), 300000)", [await roomId("105")]);
  const { token } = (await db.query<{ token: string }>("select token from tenants where name = 'Bulanan'")).rows[0];
  await as("anon");
  const first = await open(token, 1), far = await open(token, 14);
  assert.deepEqual([first.amount, far.amount], [600000, 900000]);
  await fails(() => open(token), /tidak ada/);
  await settle(first);
  await fails(() => open(token, 1), /sudah lunas/);
  await as("authenticated", ADMIN);
  await db.query("select pay_bill((select id from tenants where name = 'Bulanan'), 14)");
  await as("anon");
  await settle(far);
  await as("authenticated", ADMIN);
  assert.equal(await count("charges where problem = 'Tagihan ini dibayar dua kali.'"), 1);
  await db.query("delete from payments");
  assert.equal(await count("payments"), 1, "hanya catatan manual yang bisa dihapus");
});

type Reminder = { id: number; name: string; period: number; left: number; amount: number; earlier: number };
const claim = async () => (await db.query<{ r: Reminder[] }>("select claim_reminders($1) r", [KEY])).rows[0].r;
/** Penghuni yang tagihan bulan ke-`period` jatuh tempo `left` hari lagi, dan sudah lama tercatat */
const renter = async (name: string, left: number, period = 1, dp = 0) => db.query(`insert into tenants (room_id, name, phone, start_date, dp, created_at)
  values ($1, $2, '6281200000000', ((now() at time zone 'Asia/Jakarta')::date + $3::int - ($4::int - 1) * interval '1 month')::date, $5, now() - interval '90 days')`, [await roomId("105"), name, left, period, dp]);

test("pengingat dikirim sekali untuk setiap hari yang dipilih", async () => {
  await as("postgres");
  await db.exec("delete from tenants");
  await renter("Tepat", 7);
  await renter("Terlewat", 5, 1, 300000);
  await renter("Masih jauh", 8);
  await renter("Hari ini", 0);
  await renter("Lunas DP", 3, 1, 900000);
  await db.query("insert into tenants (room_id, name, phone, start_date) values ($1, 'Baru dicatat', '6281200000000', now()::date + 2)", [await roomId("105")]);
  await as("anon");
  const first = (await claim()).sort((a, b) => a.left - b.left);
  assert.deepEqual(first.map((r) => [r.name, r.left, r.amount, r.earlier]), [["Terlewat", 5, 600000, 0], ["Hari ini", 0, 900000, 0], ["Tepat", 7, 900000, 0]].sort((a, b) => Number(a[1]) - Number(b[1])));
  assert.deepEqual(await claim(), [], "tidak dikirim dua kali");
  await db.query("select finish_reminder($1, $2)", [KEY, first[0].id]);
  await as("postgres");
  await db.exec("update private.reminders set last_try = now() - interval '1 hour'");
  await as("anon");
  assert.equal((await claim()).length, 2, "hanya yang gagal yang dicoba lagi");
  await fails(() => db.query("select claim_reminders('salah')"), /belum dikenali/);
  await fails(() => db.query("select finish_reminder('salah', 1)"), /belum dikenali/);
});

test("pengingat berhenti jika sudah dibayar, sudah keluar, atau dimatikan", async () => {
  await as("postgres");
  await db.exec("delete from tenants");
  await renter("Bulan ketiga", 3, 3);
  await renter("Keluar", 3);
  await db.exec("update tenants set left_on = now() where name = 'Keluar'; update kos set remind_days = '{}'");
  await as("anon");
  assert.deepEqual(await claim(), []);
  await as("authenticated", ADMIN);
  await db.exec("update kos set remind_days = '{3}'");
  await fails(() => db.exec("update kos set remind_days = '{31}'"), /check constraint/);
  await as("anon");
  assert.deepEqual((await claim()).map((r) => [r.period, r.earlier]), [[3, 2]]);
  await as("postgres");
  await db.exec("delete from private.reminders; insert into payments (tenant_id, period, amount) select id, 3, 900000 from tenants where name = 'Bulan ketiga'");
  await as("anon");
  assert.deepEqual(await claim(), []);
});

test("rencana keluar: kamar tetap terisi sampai harinya, dan bulan setelahnya tidak ditagih", async () => {
  await as("postgres");
  await db.exec("delete from tenants");
  await renter("Akan keluar", 3, 2);
  await as("authenticated", ADMIN);
  await db.exec("update tenants set leave_on = (now() at time zone 'Asia/Jakarta')::date + 3");
  await as("anon");
  assert.deepEqual(await claim(), [], "bulan yang jatuh tempo di tanggal keluar tidak diingatkan");
  await as("postgres");
  const { rows: [t] } = await db.query<{ token: string; a: number; b: number }>("select token, private.bill_amount(t, 1) a, private.bill_amount(t, 2) b from tenants t");
  assert.deepEqual([t.a, t.b], [900000, 0]);
  await as("anon");
  await fails(() => open(t.token, 2), /sudah lunas/);
  const leaves = async () => (await db.query<{ n: number }>("select finish_leaves($1) n", [KEY])).rows[0].n;
  assert.equal(await leaves(), 0);
  assert.equal(await count("rooms where number = '105' and vacant"), 0);
  await as("postgres");
  await db.exec("update tenants set leave_on = (now() at time zone 'Asia/Jakarta')::date");
  await as("anon");
  assert.equal(await leaves(), 1);
  assert.equal(await count("rooms where number = '105' and vacant"), 1);
  await fails(() => db.query("select finish_leaves('salah')"), /belum dikenali/);
});

test("hanya admin yang bisa mengubah pengaturan", async () => {
  await as("anon");
  await fails(() => db.query("update kos set min_dp = 1"), /permission denied/);
  await as("authenticated", OTHER);
  assert.equal((await db.query("update kos set min_dp = 1")).affectedRows, 0);
  await as("authenticated", ADMIN);
  await db.query("update kos set min_dp = 300000, name = 'Kos Uji', whatsapp = '6281200000000'");
});

const addTenant = async (no: string) =>
  db.query("insert into tenants (room_id, name, phone, start_date, months) values ($1, 'Penghuni Uji', '6281200000000', now(), 3)", [await roomId(no)]);

test("data penghuni tertutup untuk pengunjung dan akun biasa", async () => {
  await as("authenticated", ADMIN);
  await addTenant("105");
  await as("anon");
  await fails(() => count("tenants"), /permission denied/);
  await fails(() => db.query("select add_floor(1, 4, 5, 1, '')"), /permission denied/);
  await fails(() => db.query("select check_out_tenant(1)"), /permission denied/);
  await as("authenticated", OTHER);
  assert.equal(await count("tenants"), 0);
  await fails(() => addTenant("301"), /row-level security/);
  await fails(() => db.query("select add_floor(1, 4, 5, 1, '')"), /row-level security/);
  await fails(() => db.query("select check_out_tenant(1)"), /sudah tercatat keluar/);
});

test("booking yang disetujui menjadi penghuni, dan DP memotong tagihan pertama", async () => {
  await setMin(300000);
  await settle(await open(await book()));
  await as("authenticated", ADMIN);
  assert.equal(await count("tenants where name = 'Penghuni Lama' and rent = 1000000 and dp = 0"), 1, "penghuni lama memakai harga tipe kamarnya");
  await db.query("select answer_booking((select max(id) from bookings), true)");
  const { rows } = await db.query<{ id: number }>("select id, name, phone, months, rent, dp, left_on from tenants where name <> 'Penghuni Lama'");
  assert.deepEqual({ ...rows[0], id: 0 }, { id: 0, name: "Uji Coba", phone: "6281200000000", months: null, rent: 900000, dp: 300000, left_on: null });
  await db.query("update room_types set rent = 5000000");
  for (const n of [1, 2]) await db.query("select pay_bill($1, $2)", [rows[0].id, n]);
  assert.deepEqual((await db.query<{ amount: number }>("select amount from payments order by period")).rows.map((r) => r.amount), [600000, 900000]);
  await fails(() => db.query("select pay_bill($1, 1)", [rows[0].id]), /sudah lunas/);
  await fails(() => db.query("select pay_bill((select id from tenants where name = 'Penghuni Lama'), 4)"), /tidak ada/);
});

test("pembayaran tertutup untuk pengunjung dan akun biasa", async () => {
  await as("authenticated", ADMIN);
  await db.query("select pay_bill((select min(id) from tenants), 1)");
  await fails(() => db.query("insert into payments (tenant_id, period, amount) values (1, 2, 1)"), /permission denied/);
  await as("anon");
  await fails(() => count("payments"), /permission denied/);
  await fails(() => db.query("select pay_bill(1, 2)"), /permission denied/);
  await as("authenticated", OTHER);
  assert.equal(await count("payments"), 0);
  await fails(() => db.query("select pay_bill(1, 2)"), /Hanya admin/);
});

test("status kamar mengikuti penghuni yang masuk, pindah, dan keluar", async () => {
  await as("authenticated", ADMIN);
  await addTenant("105");
  await addTenant("105");
  assert.equal(await count("rooms where number = '105' and vacant"), 0);

  await db.query("select check_out_tenant((select max(id) from tenants))");
  assert.equal(await count("rooms where number = '105' and vacant"), 0, "masih ada satu penghuni");
  await db.query("update tenants set room_id = $1 where left_on is null and name = 'Penghuni Uji'", [await roomId("301")]);
  assert.equal(await count("rooms where number = '105' and vacant"), 1);
  assert.equal(await count("rooms where number = '301' and vacant"), 0);
  await db.query("select check_out_tenant((select id from tenants where left_on is null and name = 'Penghuni Uji'))");
  assert.equal(await count("rooms where number = '301' and vacant"), 1);
});

test("menghapus riwayat penghuni lama tidak mengosongkan kamar", async () => {
  await as("authenticated", ADMIN);
  await addTenant("105");
  await db.query("select check_out_tenant((select max(id) from tenants))");
  await addTenant("105");
  await db.query("delete from tenants where left_on is not null");
  assert.equal(await count("rooms where number = '105' and vacant"), 0);
});

test("lantai dan kamar baru bisa ditambah, yang berisi tidak bisa dihapus", async () => {
  await as("authenticated", ADMIN);
  await db.query("select add_floor((select min(id) from buildings), 4, 7, (select min(id) from room_types), 'B')");
  assert.equal(await count("rooms where number between 'B401' and 'B407'"), 7);
  await fails(() => db.query("select add_floor((select min(id) from buildings), 4, 1, 1, '')"), /sudah ada/);
  await fails(() => db.query("delete from floors where level = 4"), /foreign key/);
  await db.query("delete from rooms where number like 'B4%'");
  assert.equal((await db.query("delete from floors where level = 4")).affectedRows, 1);
});

test("denah hanya menerima bentuk data yang benar", async () => {
  await as("authenticated", ADMIN);
  await db.query(`update room_types set layout = '[{"k":"kasur"}]', facilities = array['WiFi']`);
  await db.query(`update kos set site = '{"w":2000,"h":1500,"items":[]}'`);
  await fails(() => db.query(`update room_types set layout = '{"a":1}'`), /check constraint/);
  await fails(() => db.query("update kos set site = '[]'"), /check constraint/);
});
