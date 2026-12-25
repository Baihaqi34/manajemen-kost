"use server";

import { ROOM_KINDS, SITE_KINDS, SITE_LIMIT, parseItems } from "@/lib/plan";
import { connected, isAdmin, requireAdmin, sessionClient } from "@/lib/supabase";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { billsOf } from "@/lib/bills";
import { addDays } from "@/lib/kos";
import { approvedText, billText, billsToAsk, bookingText, rejectedText } from "@/lib/messages";
import { tell } from "@/lib/pay";
import { waReady } from "@/lib/wa";
import { payUrl } from "./data";
import { today } from "./tenant-fields";

/** `warn` berarti perubahannya tersimpan, tetapi ada yang perlu diketahui admin */
export type State = { error?: string; done?: number; warn?: string };

// Login ---------------------------------------------------------------------

export async function login(_: State, form: FormData): Promise<State> {
  if (!connected) return { error: "Supabase belum disambungkan." };
  const db = await sessionClient();
  const { error } = await db.auth.signInWithPassword({ email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") });
  if (error) {
    if (error.code === "invalid_credentials" || error.code === "validation_failed") return { error: "Email atau kata sandi salah." };
    if (error.code === "email_not_confirmed") return { error: "Email akun ini belum dikonfirmasi di Supabase." };
    if (error.status === 429) return { error: "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi." };
    console.error("Login gagal", error.code, error.status);
    return { error: "Login gagal. Coba lagi sebentar lagi." };
  }
  if (!(await isAdmin(db))) {
    await db.auth.signOut();
    return { error: "Akun ini tidak terdaftar sebagai admin." };
  }
  redirect("/admin");
}

export async function logout() {
  if (connected) await (await sessionClient()).auth.signOut({ scope: "local" });
  redirect("/admin/masuk");
}

// Pembantu --------------------------------------------------------------------

class Invalid extends Error {}

const text = (f: FormData, key: string) => String(f.get(key) ?? "").trim();
function need(f: FormData, key: string, label: string, max = 100) {
  const v = text(f, key);
  if (!v) throw new Invalid(`${label} belum diisi.`);
  if (v.length > max) throw new Invalid(`${label} paling panjang ${max} huruf.`);
  return v;
}
function int(f: FormData, key: string, label: string, min: number, max: number) {
  const n = Number(text(f, key) || NaN);
  if (!Number.isInteger(n) || n < min || n > max) throw new Invalid(`${label} harus angka ${min.toLocaleString("id-ID")} sampai ${max.toLocaleString("id-ID")}.`);
  return n;
}
const id = (f: FormData, key = "id") => {
  const n = Number(text(f, key));
  if (!Number.isSafeInteger(n) || n < 1) throw new Invalid("Data yang dipilih tidak valid.");
  return n;
};
/** Meter dari form menjadi sentimeter. Koma dan titik diterima. */
function cm(f: FormData, key: string, label: string) {
  const n = Math.round(Number(text(f, key).replace(",", ".")) * 100);
  if (!Number.isFinite(n) || n < 150 || n > 2000) throw new Invalid(`${label} harus 1,5 sampai 20 meter.`);
  return n;
}
function phone(f: FormData) {
  const v = text(f, "phone").replace(/\D/g, "").replace(/^0/, "62");
  if (!/^628\d{7,11}$/.test(v)) throw new Invalid("Nomor WhatsApp harus diawali 08 atau 62.");
  return v;
}
/** Rupiah dari form. Titik dan "Rp" diabaikan. */
function money(value: string, label: string) {
  const n = Number(value.replace(/^rp/i, "").replace(/[.\s]/g, "") || NaN);
  if (!Number.isInteger(n) || n < 1 || n > 100_000_000) throw new Invalid(`${label} harus angka, misalnya 300.000.`);
  return n;
}

type Db = Awaited<ReturnType<typeof requireAdmin>>;
type Result = { error: { code?: string; message: string } | null; data?: unknown };

/** Memeriksa admin, menjalankan perubahan, lalu memperbarui semua halaman. */
async function change(run: (db: Db) => PromiseLike<Result>): Promise<State> {
  const db = await requireAdmin();
  try {
    const { error, data } = await run(db);
    if (error) {
      if (error.code === "P0001") return { error: error.message };
      if (error.code === "23505") return { error: "Nomor itu sudah dipakai." };
      if (error.code === "23503") return { error: "Tidak bisa dihapus karena masih ada isinya atau punya riwayat booking dan penghuni." };
      if (["PGRST202", "PGRST204", "42703", "42883"].includes(error.code ?? "")) return { error: "Database belum diperbarui. Pasang migrasi terbaru di Supabase, lalu coba lagi." };
      console.error("Perubahan admin gagal", error.code, error.message);
      return { error: "Perubahan gagal disimpan. Coba lagi." };
    }
    // update dan delete yang tidak menemukan baris tidak dianggap berhasil
    if (Array.isArray(data) && data.length === 0) return { error: "Data ini sudah tidak ada. Muat ulang halaman." };
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { done: Date.now() };
}

// Booking dan penghuni ----------------------------------------------------------

export async function answerBooking(_: State, f: FormData): Promise<State> {
  const approve = f.get("answer") === "setuju";
  const state = await change((db) => db.rpc("answer_booking", { p_id: id(f), p_approve: approve }));
  if (!state.done || !waReady) return state;
  try {
    const db = await requireAdmin();
    const { data: b } = await db.from("bookings").select("*").eq("id", id(f)).single();
    // Yang belum membayar tidak perlu dikabari saat ditolak: nomornya belum tentu milik pemesan
    if (!b?.dp_amount) return state;
    const [{ data: room }, { data: tenants }] = await Promise.all([
      db.from("rooms").select("number").eq("id", b.room_id).single(),
      db.from("tenants").select("token").eq("room_id", b.room_id).eq("phone", b.phone).is("left_on", null).order("id", { ascending: false }).limit(1),
    ]);
    const rest = b.rent - b.dp_amount, token = tenants?.[0]?.token;
    const warn = await tell(b.phone, approve
      ? approvedText(b, room?.number, rest, token ? (await payUrl())(token) : null)
      : rejectedText(b.name, room?.number, b.dp_amount));
    return warn ? { ...state, warn: `Jawaban tersimpan, tetapi pemesan belum dikabari. ${warn}` } : state;
  } catch (e) {
    console.error("Kabar booking gagal dikirim", e);
    return { ...state, warn: "Jawaban tersimpan, tetapi pemesan belum dikabari lewat WhatsApp." };
  }
}
/** Mengirim tautan pembayaran ke pemesan yang belum membayar. */
export async function sendBookingLink(_: State, f: FormData) {
  return change(async (db) => {
    const { data: b, error } = await db.from("bookings").select("*").eq("id", id(f)).eq("status", "baru").is("dp_amount", null).maybeSingle();
    if (error) return { error };
    if (!b) throw new Invalid("Booking ini sudah dibayar atau dijawab. Muat ulang halaman.");
    const { data: room } = await db.from("rooms").select("number").eq("id", b.room_id).single();
    const failed = await tell(b.phone, bookingText(b.name, room?.number, (await payUrl())(b.token)));
    if (failed) throw new Invalid(failed);
    return { error: null };
  });
}
/** Mengirim tagihan penghuni. Isinya dihitung ulang di sini. */
export async function sendBill(_: State, f: FormData) {
  return change(async (db) => {
    const [t, p] = await Promise.all([db.from("tenants").select("*").eq("id", id(f)).maybeSingle(), db.from("payments").select("*").eq("tenant_id", id(f))]);
    if (t.error || p.error) return { error: t.error ?? p.error };
    if (!t.data) throw new Invalid("Data ini sudah tidak ada. Muat ulang halaman.");
    const ask = billsToAsk(billsOf(t.data, p.data ?? [], today()));
    if (!ask.length) throw new Invalid("Semua tagihannya sudah lunas.");
    const { data: room } = await db.from("rooms").select("number").eq("id", t.data.room_id).single();
    const failed = await tell(t.data.phone, billText(t.data.name, room?.number, ask, (await payUrl())(t.data.token)));
    if (failed) throw new Invalid(failed);
    return { error: null };
  });
}
/** Menandai uang yang sudah dikembalikan ke pemesan atau penghuni. */
export async function markRefunded(_: State, f: FormData) {
  const charge = need(f, "id", "Pembayaran", 36);
  return change((db) => db.from("charges").update({ refunded_on: today() }).eq("id", charge).select("id"));
}

function tenant(f: FormData) {
  const name = need(f, "name", "Nama");
  if (name.length < 3) throw new Invalid("Nama paling pendek 3 huruf.");
  const start_date = need(f, "start_date", "Tanggal masuk");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start_date)) throw new Invalid("Tanggal masuk tidak valid.");
  return { room_id: id(f, "room_id"), name, phone: phone(f), start_date, months: text(f, "months") ? int(f, "months", "Lama sewa", 1, 60) : null, note: text(f, "note").slice(0, 500), ...(f.has("rent") && { rent: money(need(f, "rent", "Sewa per bulan", 20), "Sewa per bulan") }) };
}
export async function addTenant(_: State, f: FormData) {
  return change((db) => db.from("tenants").insert(tenant(f)));
}
export async function editTenant(_: State, f: FormData) {
  return change((db) => db.from("tenants").update(tenant(f)).eq("id", id(f)).select("id"));
}
export async function checkOutTenant(_: State, f: FormData) {
  return change(async (db) => {
    const date = need(f, "date", "Tanggal keluar"), now = today();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || date > addDays(now, 365)) throw new Invalid("Tanggal keluar paling lama satu tahun dari sekarang.");
    const { data, error } = await db.from("tenants").select("start_date").eq("id", id(f)).is("left_on", null).maybeSingle();
    if (error) return { error };
    if (!data) throw new Invalid("Penghuni ini sudah tercatat keluar.");
    if (date < data.start_date && date < now) throw new Invalid("Tanggal keluar tidak boleh sebelum tanggal masuk.");
    // Yang belum tiba disimpan sebagai rencana, supaya kamarnya tetap terisi sampai harinya
    return db.from("tenants").update(date > now ? { leave_on: date } : { left_on: date }).eq("id", id(f)).is("left_on", null).select("id");
  });
}
export async function cancelLeave(_: State, f: FormData) {
  return change((db) => db.from("tenants").update({ leave_on: null }).eq("id", id(f)).is("left_on", null).select("id"));
}
export async function cancelPayment(_: State, f: FormData) {
  return change((db) => db.from("payments").delete().eq("tenant_id", id(f, "tenant_id")).eq("period", int(f, "period", "Bulan", 1, 600)).select("id"));
}
export async function deleteTenant(_: State, f: FormData) {
  return change((db) => db.from("tenants").delete().eq("id", id(f)).not("left_on", "is", null).select("id"));
}

// Gedung, lantai, dan kamar ------------------------------------------------------

export async function addBuilding(_: State, f: FormData) {
  return change((db) => db.from("buildings").insert({ name: need(f, "name", "Nama gedung", 40), position: Math.floor(Date.now() / 1000) }));
}
export async function renameBuilding(_: State, f: FormData) {
  return change((db) => db.from("buildings").update({ name: need(f, "name", "Nama gedung", 40) }).eq("id", id(f)).select("id"));
}
export async function deleteBuilding(_: State, f: FormData) {
  return change((db) => db.from("buildings").delete().eq("id", id(f)).select("id"));
}
export async function addFloor(_: State, f: FormData) {
  return change((db) => db.rpc("add_floor", {
    p_building_id: id(f, "building_id"), p_level: int(f, "level", "Nomor lantai", 1, 50), p_count: int(f, "count", "Jumlah kamar", 0, 50),
    p_type_id: id(f, "type_id"), p_prefix: text(f, "prefix").slice(0, 5),
  }));
}
export async function deleteFloor(_: State, f: FormData) {
  return change((db) => db.from("floors").delete().eq("id", id(f)).select("id"));
}
export async function addRoom(_: State, f: FormData) {
  return change((db) => db.from("rooms").insert({ floor_id: id(f, "floor_id"), room_type_id: id(f, "type_id"), number: need(f, "number", "Nomor kamar", 10), position: int(f, "position", "Urutan", 0, 1000) }));
}
export async function editRoom(_: State, f: FormData) {
  return change((db) => db.from("rooms").update({ room_type_id: id(f, "type_id"), number: need(f, "number", "Nomor kamar", 10) }).eq("id", id(f)).select("id"));
}
/** Mencatat semua penghuninya keluar. Kamarnya menjadi kosong karena tidak ada lagi yang menempati. */
export async function emptyRoom(_: State, f: FormData) {
  return change((db) => db.from("tenants").update({ left_on: today() }).eq("room_id", id(f)).is("left_on", null).select("id"));
}
export async function deleteRoom(_: State, f: FormData) {
  return change((db) => db.from("rooms").delete().eq("id", id(f)).select("id"));
}

// Tipe kamar -----------------------------------------------------------------------

function roomType(f: FormData) {
  const extra = text(f, "other").split(",");
  const facilities = [...new Set([...f.getAll("facility").map(String), ...extra].map((s) => s.trim().slice(0, 40)).filter(Boolean))];
  if (facilities.length > 30) throw new Invalid("Fasilitas paling banyak 30.");
  return {
    name: need(f, "name", "Nama tipe", 40), rent: int(f, "rent", "Harga", 1000, 100_000_000),
    width_cm: cm(f, "width", "Lebar"), length_cm: cm(f, "length", "Panjang"),
    private_bathroom: f.get("bath") === "ya", cooling: text(f, "cooling").slice(0, 40), note: text(f, "note").slice(0, 200), facilities,
  };
}
export async function addType(_: State, f: FormData) {
  return change((db) => db.from("room_types").insert({ ...roomType(f), position: Math.floor(Date.now() / 1000) }));
}
export async function editType(_: State, f: FormData) {
  return change((db) => db.from("room_types").update(roomType(f)).eq("id", id(f)).select("id"));
}
export async function deleteType(_: State, f: FormData) {
  return change((db) => db.from("room_types").delete().eq("id", id(f)).select("id"));
}

// Pengaturan ----------------------------------------------------------------------------

export async function saveSettings(_: State, f: FormData) {
  return change((db) => db.from("kos").update({
    name: need(f, "name", "Nama kos", 60), address: need(f, "address", "Alamat", 200), visit_hours: need(f, "visit", "Jam kunjungan", 100),
    whatsapp: text(f, "phone") ? phone(f) : "", min_dp: money(need(f, "min_dp", "DP booking", 20), "DP booking"),
    remind_days: [...new Set(f.getAll("remind").map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n <= 30).slice(0, 10),
  }).eq("id", 1).select("id"));
}

// Denah --------------------------------------------------------------------------------

export async function saveLayout(typeId: number, items: unknown): Promise<State> {
  return change(async (db) => {
    const { data, error } = await db.from("room_types").select("width_cm, length_cm").eq("id", Number(typeId)).maybeSingle();
    if (error) return { error };
    if (!data) throw new Invalid("Tipe kamar ini sudah tidak ada.");
    return db.from("room_types").update({ layout: parseItems(items, ROOM_KINDS, data.width_cm, data.length_cm) }).eq("id", Number(typeId)).select("id");
  });
}

export async function saveSite(_id: number, items: unknown, w: number, h: number): Promise<State> {
  return change((db) => {
    const ok = (n: unknown) => typeof n === "number" && n >= SITE_LIMIT.min && n <= SITE_LIMIT.max;
    if (!ok(w) || !ok(h)) throw new Invalid("Ukuran lahan harus 5 sampai 200 meter.");
    return db.from("kos").update({ site: { w, h, items: parseItems(items, SITE_KINDS, w, h) } }).eq("id", 1).select("id");
  });
}
