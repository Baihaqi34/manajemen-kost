import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { cache } from "react";
import type { Billed, Payment } from "./bills";
import { dpPaidText, newBookingText, refundNeededText, refundText, rentPaidText } from "./messages";
import { connected, getKos, publicClient, type requireAdmin } from "./supabase";
import { sendWa, waReady } from "./wa";

const KEY = process.env.KASERA_API_KEY ?? "";
const SECRET = process.env.KASERA_WEBHOOK_SECRET ?? "";
const SERVER_KEY = process.env.KOS_SERVER_KEY ?? "";
const HOST = "https://pay.kasera.id";

export const payReady = Boolean(connected && KEY && SERVER_KEY);
/** Kunci sandbox: tidak ada uang sungguhan, dan pembayaran bisa disimulasikan */
export const sandbox = KEY.startsWith("kp_test_");
/** Tanpa webhook, status pembayaran ditanyakan sendiri ke Kasera */
export const hasWebhook = Boolean(SECRET);

/** `amount` adalah nominal tagihannya, `payable` yang dibayar pelanggan termasuk biaya QRIS */
export type Charge = { id: string; period: number | null; amount: number; payable: number | null; status: "pending" | "succeeded" | "expired" | "failed"; provider_id: string | null; qr: string | null; expires_at: string; service_date: string; problem: string | null };
type Common = { name: string; phone: string; room: string; charge: Charge | null };
export type Info = Common & (
  | { kind: "booking"; start_date: string; rent: number; status: "baru" | "disetujui" | "ditolak"; paid: number | null; amount: number; blocked: boolean }
  | { kind: "tagihan"; tenant: Billed; payments: Payment[] }
);

export class PayError extends Error {}

export async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await publicClient().rpc(name, { p_key: SERVER_KEY, ...args });
  // P0001 adalah pesan yang kita tulis sendiri di database, jadi aman ditampilkan
  if (error?.code === "P0001") throw new PayError(error.message);
  if (error) throw new Error(`${name} gagal: ${error.code} ${error.message}`);
  return data as T;
}

type Transaction = { id: string; status: string; amount: number; external_id?: string; livemode: boolean; expires_at: string; paid_at: string | null; checkout_url: string; payment?: { qr_string?: string } };

async function kasera(path: string, init: RequestInit = {}, retry = true): Promise<Transaction> {
  const r = await fetch(`${HOST}/v1${path}`, { ...init, cache: "no-store", signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...init.headers } });
  const data = await r.json().catch(() => null);
  if (r.ok) return data;
  // Kasera membatasi satu bacaan per detik untuk transaksi yang sama
  if (r.status === 429 && retry && !init.method) {
    await new Promise((done) => setTimeout(done, 1100));
    return kasera(path, init, false);
  }
  console.error("Kasera menolak", r.status, data?.error?.code, data?.error?.request_id);
  if (data?.error?.code === "amount_too_large") throw new PayError("Nominalnya melebihi batas QRIS. Hubungi pengelola.");
  throw new Error(`Kasera ${r.status}`);
}

export const isToken = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
export const readInfo = (token: string) => rpc<Info | null>("payment_info", { p_token: token });

/** Tanggal WIB dari waktu yang dikirim Kasera */
const wib = (at: string | null) => new Date(at ?? Date.now()).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

type Settled = { token: string; period: number | null; amount: number; payable: number; problem: string | null };
async function settle(id: string, t: { id: string; status: string; amount: number; paid_at: string | null }) {
  // Terisi hanya saat uangnya pertama kali tercatat, jadi kabarnya terkirim sekali
  const s = await rpc<Settled | null>("settle_charge", { p_id: id, p_provider_id: t.id, p_status: t.status, p_amount: t.amount, p_paid_on: wib(t.paid_at) });
  if (s && waReady) after(() => tellPaid(s).catch((e) => console.error("Kabar pembayaran gagal dikirim", e)));
}

/** Setiap pesan diawali nama kos. Pesan uji diberi tanda, supaya tidak dikira pembayaran sungguhan. */
export const tell = async (phone: string, text: string) => sendWa(phone, `*${(await getKos()).name}*${sandbox ? "\n_Pesan uji coba_" : ""}\n\n${text}`);

async function tellPaid(s: Settled) {
  const [info, kos] = await Promise.all([readInfo(s.token), getKos()]);
  if (!info) return;
  const toAdmin = (text: string) => (kos.whatsapp ? tell(kos.whatsapp, text) : null);
  if (s.problem) {
    await Promise.all([tell(info.phone, refundText(info.name, info.room, s.payable, s.problem)), toAdmin(refundNeededText(info.name, info.phone, info.room, s.payable, s.problem))]);
  } else if (info.kind === "booking") {
    await Promise.all([tell(info.phone, dpPaidText(info.name, info.room, info.start_date, s.amount, info.rent - s.amount)), toAdmin(newBookingText(info.name, info.phone, info.room, info.start_date, s.amount))]);
  } else {
    await tell(info.phone, rentPaidText(info.name, info.room, s.period, s.amount));
  }
}

/** Menanyakan satu QRIS yang belum selesai ke Kasera, lalu mencatat hasilnya. */
export async function sync(c: Pick<Charge, "id" | "status" | "provider_id"> | null) {
  if (!payReady || !c?.provider_id || c.status === "succeeded" || c.status === "failed") return;
  try {
    const t = await kasera(`/transactions/${c.provider_id}`);
    if (t.status !== "pending" && t.status !== c.status) await settle(c.id, t);
  } catch (e) {
    // Halaman tetap bisa dibuka. Statusnya dicek lagi pada kesempatan berikutnya.
    console.error("Status pembayaran belum bisa dicek", e);
  }
}

/** Untuk halaman admin selama webhook belum dipasang: pembeli bisa saja menutup halamannya setelah membayar. */
export const syncPending = cache(async (db: Awaited<ReturnType<typeof requireAdmin>>) => {
  if (hasWebhook || !payReady) return;
  const { data } = await db.from("charges").select("id, status, provider_id").eq("status", "pending").order("created_at", { ascending: false }).limit(10);
  await Promise.all((data ?? []).map((c) => sync(c as Charge)));
});

/** Menyiapkan QRIS untuk booking, atau untuk tagihan bulan `period`. */
export async function openCharge(token: string, period: number | null, kosName: string) {
  const info = await readInfo(token);
  if (!info) throw new PayError("Pembayaran ini tidak ada.");
  // QRIS sebelumnya mungkin sudah dibayar tetapi belum tercatat
  await sync(info.charge);
  const c = await rpc<Charge>("open_charge", { p_token: token, p_period: period });
  if (c.qr) return;
  const what = info.kind === "booking" ? `Booking kamar ${info.room}` : `Sewa kamar ${info.room} bulan ke-${c.period}`;
  // Isinya harus sama persis jika diulang, karena Kasera mencocokkannya dengan Idempotency-Key
  const t = await kasera("/transactions", {
    method: "POST", headers: { "Idempotency-Key": c.id },
    body: JSON.stringify({
      // Kasera menambahkan biayanya di atas nominal ini, jadi pengelola menerima utuh
      amount: c.amount, fee_bearer: "customer", external_id: c.id, payment_methods: ["qris"], expires_in_minutes: info.kind === "booking" ? 15 : 60,
      description: `${what}, ${kosName}`.slice(0, 255), order_items: [{ name: what, price: c.amount, quantity: 1 }],
      customer: { name: info.name, phone: `+${info.phone}` },
      // Wajib untuk pembayaran di atas Rp1.000.000. Tanggalnya tampil di halaman pembayaran.
      delivery_date: c.service_date, delivery_terms_shown: true,
    }),
  });
  if (!t.payment?.qr_string) throw new Error("Kasera tidak mengirim QRIS");
  await rpc("save_charge", { p_id: c.id, p_provider_id: t.id, p_qr: t.payment.qr_string, p_payable: t.amount, p_expires_at: t.expires_at });
}

/** Hanya untuk sandbox: menandai pembayaran uji sebagai lunas. */
export async function simulate(c: Charge | null) {
  if (!sandbox || !c?.provider_id) throw new PayError("Simulasi hanya ada di mode uji.");
  const t = await kasera(`/transactions/${c.provider_id}`);
  const r = await fetch(`${HOST}/api/v1/checkout/${t.checkout_url.split("/p/")[1]}/simulate-payment`, { method: "POST", signal: AbortSignal.timeout(15_000), headers: { "Content-Type": "application/json" }, body: '{"outcome":"succeeded"}' });
  if (!r.ok) throw new Error(`Simulasi gagal ${r.status}`);
  await sync(c);
}

/** Memeriksa tanda tangan webhook: "t=<unix>,v1=<hex>[,v1=<hex>]" */
export function verify(raw: string, header: string, secret = SECRET, now = Date.now() / 1000) {
  const parts = header.split(",").map((p) => p.trim());
  const t = Number(parts[0]?.startsWith("t=") ? parts[0].slice(2) : NaN);
  if (!secret || !Number.isFinite(t) || Math.abs(now - t) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex"));
  return parts.slice(1).filter((p) => p.startsWith("v1=")).some((p) => {
    const given = Buffer.from(p.slice(3));
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

export async function receive(raw: string) {
  const e = JSON.parse(raw);
  const d = e?.data;
  if (!["payment.paid", "payment.expired", "payment.failed"].includes(e?.type) || e.livemode === sandbox || !isToken(String(d?.external_id))) return;
  await settle(d.external_id, { id: d.payment_request_id, status: d.status, amount: d.amount, paid_at: d.paid_at });
}
