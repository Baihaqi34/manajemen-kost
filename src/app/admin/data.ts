import "server-only";
import type { Payment } from "@/lib/bills";
import { requireAdmin } from "@/lib/supabase";
import { siteUrl } from "@/lib/wa";
import { headers } from "next/headers";

type Db = Awaited<ReturnType<typeof requireAdmin>>;

/** Melempar error jika salah satu kueri gagal, supaya halaman tidak menampilkan data yang tidak lengkap. */
export function rows<T>(r: { data: T[] | null; error: { message: string } | null }): T[] {
  if (r.error) throw new Error(`Gagal membaca data admin: ${r.error.message}`);
  return r.data ?? [];
}

/** Alamat halaman pembayaran untuk dikirim lewat WhatsApp */
export async function payUrl() {
  if (process.env.SITE_URL) return (token: string) => `${siteUrl}/bayar/${token}`;
  const h = await headers(), host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  return (token: string) => `${proto}://${host}/bayar/${token}`;
}

/** Semua pembayaran, atau null jika migrasi 005 belum dipasang. Dibaca bertahap karena Supabase membatasi 1000 baris per kueri. */
export async function readPayments(db: Db): Promise<Payment[] | null> {
  const all: Payment[] = [], size = 1000;
  for (let from = 0; ; from += size) {
    const r = await db.from("payments").select("*").order("id").range(from, from + size - 1);
    if (r.error && ["PGRST205", "42P01"].includes(r.error.code)) return null;
    const page = rows<Payment>(r);
    all.push(...page);
    if (page.length < size) return all;
  }
}

/** Semua kamar beserta gedung dan lantainya, sudah terurut. */
export async function structure(db: Db) {
  const [b, f, r, t] = await Promise.all([
    db.from("buildings").select("id, name").order("position").order("id"),
    db.from("floors").select("id, building_id, level").order("level"),
    db.from("rooms").select("id, floor_id, room_type_id, number, position, vacant").order("position").order("id"),
    db.from("room_types").select("id, name, rent").order("position").order("id"),
  ]);
  const buildings = rows(b), floors = rows(f), rooms = rows(r), types = rows(t);
  const ordered = buildings.flatMap((x) => floors.filter((y) => y.building_id === x.id).flatMap((y) => rooms.filter((z) => z.floor_id === y.id).map((z) => ({ ...z, building: x.name, level: y.level }))));
  return { buildings, floors, rooms: ordered, types };
}
