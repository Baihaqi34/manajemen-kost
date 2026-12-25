"use server";

import type { BookingInput } from "@/lib/kos";
import { billsOf, unpaid } from "@/lib/bills";
import { PayError, hasWebhook, isToken, openCharge, payReady, readInfo, rpc, simulate, sync } from "@/lib/pay";
import { getKos } from "@/lib/supabase";
import { today } from "./admin/tenant-fields";

type Result = { error?: string };

function explain(e: unknown, fallback: string): Result {
  if (e instanceof PayError) return { error: e.message };
  console.error(fallback, e);
  return { error: fallback };
}

/** Membuat booking dan QRIS-nya. Isian diperiksa ulang oleh fungsi start_booking di database. */
export async function createBooking(input: BookingInput): Promise<Result & { token?: string }> {
  if (!payReady) return { error: "Pembayaran belum aktif, jadi booking belum bisa diterima." };
  let token: string;
  try {
    token = await rpc<string>("start_booking", {
      p_room_id: Number(input?.roomId), p_name: String(input?.name), p_phone: String(input?.phone),
      p_start_date: String(input?.date),
    });
  } catch (e) {
    return explain(e, "Booking gagal dikirim. Coba lagi sebentar lagi.");
  }
  // Jika QRIS gagal dibuat, halaman pembayaran menyediakan tombol untuk mencoba lagi
  try { await openCharge(token, null, (await getKos()).name); } catch (e) { console.error("QRIS booking gagal dibuat", e); }
  return { token };
}

/** Membuat QRIS baru di halaman pembayaran. Tagihan selalu dibayar dari yang paling lama. */
export async function makeQris(token: string): Promise<Result> {
  if (!payReady || !isToken(String(token))) return { error: "Pembayaran ini tidak ada." };
  try {
    const info = await readInfo(token);
    const period = info?.kind === "tagihan" ? unpaid(billsOf(info.tenant, info.payments, today()))[0]?.period : null;
    if (period === undefined) return { error: "Semua tagihan sudah lunas." };
    await openCharge(token, period, (await getKos()).name);
    return {};
  } catch (e) {
    return explain(e, "QRIS belum bisa dibuat. Coba lagi sebentar lagi.");
  }
}

/** Status QRIS terakhir. `ask` memaksa bertanya ke Kasera walau webhook sudah dipasang. */
export async function checkPayment(token: string, ask: boolean): Promise<Result & { status?: string }> {
  if (!payReady || !isToken(String(token))) return { error: "Pembayaran ini tidak ada." };
  try {
    const info = await readInfo(token);
    if (info?.charge?.status !== "pending" || (hasWebhook && !ask)) return { status: info?.charge?.status };
    await sync(info.charge);
    return { status: (await readInfo(token))?.charge?.status };
  } catch (e) {
    return explain(e, "Status pembayaran belum bisa dicek. Coba lagi sebentar lagi.");
  }
}

export async function simulatePayment(token: string): Promise<Result> {
  if (!payReady || !isToken(String(token))) return { error: "Pembayaran ini tidak ada." };
  try {
    await simulate((await readInfo(token))?.charge ?? null);
    return {};
  } catch (e) {
    return explain(e, "Simulasi gagal. Coba lagi.");
  }
}
