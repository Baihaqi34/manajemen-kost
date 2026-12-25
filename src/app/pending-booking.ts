// Mengingat booking yang belum dibayar di browser ini, supaya pemesan bisa kembali ke QRIS-nya.
const KEY = "booking-belum-dibayar";
type Saved = { token: string; room: string; until: number };

export function rememberBooking(token: string, room: string) {
  try { localStorage.setItem(KEY, JSON.stringify({ token, room, until: Date.now() + 15 * 60_000 } satisfies Saved)); } catch {}
}
export function forgetBooking() {
  try { localStorage.removeItem(KEY); } catch {}
}
export function savedBooking(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    return v && v.until > Date.now() ? v : null;
  } catch { return null; }
}
