import "server-only";
import { reminderText, type Reminder } from "./messages";
import { payReady, rpc, tell } from "./pay";
import { siteUrl, waReady } from "./wa";

/** Pengingat hanya dikirim pada jam yang wajar, waktu Jakarta */
const FROM = 9, UNTIL = 20;

/** Penghuni yang tanggal keluarnya sudah tiba dicatat keluar, dan kamarnya menjadi kosong */
export async function finishLeaves() {
  if (payReady) await rpc("finish_leaves", {});
}

export async function sendReminders() {
  if (!payReady || !waReady) return;
  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }));
  if (hour < FROM || hour >= UNTIL) return;
  // Satu per satu, supaya tidak dianggap pesan massal
  for (const r of await rpc<Reminder[]>("claim_reminders", {})) {
    // Yang gagal dicoba lagi oleh database pada putaran berikutnya
    if (!(await tell(r.phone, reminderText(r, `${siteUrl}/bayar/${r.token}`)))) await rpc("finish_reminder", { p_id: r.id });
  }
}
