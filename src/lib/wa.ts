import "server-only";

const KEY = process.env.WA_API_KEY ?? "";
const DEVICE = process.env.WA_DEVICE ?? "";
const URL = process.env.WA_URL || "https://jalurgaib.my.id/api";

/** Alamat situs untuk tautan di pesan. Diisi setelah situs online. */
export const siteUrl = (process.env.SITE_URL || `http://localhost:${process.env.PORT || 3200}`).replace(/\/+$/, "");

/** Perangkat harus dipilih sendiri, supaya pesan tidak keluar dari nomor yang salah. */
export const waReady = Boolean(KEY && DEVICE);

/** Mengirim satu pesan lewat Jalur Gaib. Mengembalikan alasannya jika gagal. Tidak diulang otomatis, supaya pesan tidak terkirim dua kali. */
export async function sendWa(to: string, message: string): Promise<string | null> {
  if (!waReady) return "WhatsApp otomatis belum diatur.";
  try {
    const r = await fetch(`${URL}/messages/send`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(15_000),
      headers: { "Content-Type": "application/json", Accept: "application/json", "X-API-Key": KEY },
      body: JSON.stringify({ device_id: DEVICE, to, message }),
    });
    const data = await r.json().catch(() => null);
    if (r.ok && data?.success) return null;
    console.error("Jalur Gaib menolak pesan", r.status, data?.message);
    if (r.status === 401) return "Kunci WhatsApp ditolak Jalur Gaib.";
    if (r.status === 404) return "Perangkat WhatsApp tidak ditemukan di Jalur Gaib.";
    if (r.status === 422) return "Nomor WhatsApp tujuan tidak valid.";
    if (r.status === 429) return "Kuota pesan WhatsApp sudah habis.";
    if (r.status === 503) return "WhatsApp sedang terputus. Scan ulang QR perangkat di Jalur Gaib.";
  } catch (e) {
    console.error("Jalur Gaib tidak bisa dihubungi", e);
  }
  return "Pesan WhatsApp gagal dikirim. Coba lagi sebentar lagi.";
}
