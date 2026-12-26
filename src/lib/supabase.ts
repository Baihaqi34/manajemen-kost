import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { COOKIE } from "./cookie";
import { SAMPLE, type Kos } from "./kos";
import { ROOM_KINDS, defaultLayout, parseItems, parseSite } from "./plan";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const connected = Boolean(URL && KEY);

/** Klien tanpa sesi untuk halaman publik. Haknya sama dengan pengunjung biasa. */
export const publicClient = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

/** Klien dengan sesi admin dari cookie. */
export async function sessionClient() {
  const store = await cookies();
  return createServerClient(URL, KEY, {
    cookieOptions: COOKIE,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        // Server Component tidak boleh menulis cookie; proxy.ts yang memperbarui sesi.
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch {}
      },
    },
  });
}

/** Penghuni yang tanggal keluarnya sudah tiba dicatat keluar, dan kamarnya menjadi kosong. Dijalankan saat datanya dibaca, jadi tidak perlu timer. */
const finishLeaves = cache(async () => {
  const key = process.env.KOS_SERVER_KEY;
  if (!connected || !key) return;
  const { error } = await publicClient().rpc("finish_leaves", { p_key: key });
  // Halaman tetap dibuka. Dicoba lagi saat halaman berikutnya dibuka.
  if (error) console.error("Tanggal keluar gagal diperiksa", error.code, error.message);
});

type Client = Awaited<ReturnType<typeof sessionClient>>;

export async function isAdmin(db: Client) {
  const { data } = await db.auth.getClaims();
  if (!data?.claims.sub) return false;
  const { data: row, error } = await db.from("admins").select("user_id").eq("user_id", data.claims.sub).maybeSingle();
  if (error) throw new Error(`Gagal memeriksa hak admin: ${error.message}`);
  return Boolean(row);
}

/** Wajib dipanggil di setiap halaman dan aksi admin. */
export async function requireAdmin() {
  if (!connected) redirect("/admin/masuk");
  const db = await sessionClient();
  if (!(await isAdmin(db))) redirect("/admin/masuk");
  await finishLeaves();
  return db;
}

/** Data kos untuk landing page. Jika database gagal dibaca, error dilempar, bukan diganti data contoh. */
export const getKos = cache(async (): Promise<Kos> => {
  if (!connected) return SAMPLE;
  await finishLeaves();
  const db = publicClient();
  const [kos, buildings, floors, types, rooms] = await Promise.all([
    db.from("kos").select("*").single(),
    db.from("buildings").select("id, name").order("position").order("id"),
    db.from("floors").select("id, building_id, level").order("level", { ascending: false }),
    db.from("room_types").select("id, name, rent, width_cm, length_cm, private_bathroom, cooling, note, facilities, layout").order("position").order("id"),
    db.from("rooms").select("id, floor_id, room_type_id, number, vacant").order("position").order("id"),
  ]);
  for (const r of [kos, buildings, floors, types, rooms]) if (r.error) throw new Error(`Gagal membaca data kos: ${r.error.message}`);

  return {
    name: kos.data!.name, address: kos.data!.address, visit: kos.data!.visit_hours, whatsapp: kos.data!.whatsapp, minDp: kos.data!.min_dp ?? 0, site: parseSite(kos.data!.site),
    types: types.data!.map((t) => ({ id: t.id, name: t.name, rent: t.rent, w: t.width_cm, h: t.length_cm, bath: t.private_bathroom, cooling: t.cooling, note: t.note, facilities: t.facilities, layout: t.layout ? parseItems(t.layout, ROOM_KINDS, t.width_cm, t.length_cm) : defaultLayout(t.width_cm, t.length_cm, t.private_bathroom, t.cooling === "AC") })),
    buildings: buildings.data!.map((b) => ({
      id: b.id, name: b.name,
      floors: floors.data!.filter((f) => f.building_id === b.id).map((f) => ({
        level: f.level,
        rooms: rooms.data!.filter((r) => r.floor_id === f.id).map((r) => ({ id: r.id, no: r.number, floor: f.level, typeId: r.room_type_id, vacant: r.vacant })),
      })).filter((f) => f.rooms.length > 0),
    })).filter((b) => b.floors.length > 0),
  };
});
