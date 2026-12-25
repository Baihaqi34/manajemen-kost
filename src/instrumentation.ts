/** Dijalankan sekali saat server menyala: memeriksa tanggal keluar dan pengingat tagihan setiap 10 menit selama server hidup. */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const state = globalThis as { reminderTimer?: NodeJS.Timeout };
  if (state.reminderTimer) return;
  let busy = false;
  const run = async () => {
    if (busy) return;
    busy = true;
    const jobs = await import("./lib/reminders");
    try { await jobs.finishLeaves(); } catch (e) { console.error("Tanggal keluar gagal diperiksa", e); }
    try { await jobs.sendReminders(); } catch (e) { console.error("Pengingat tagihan gagal diperiksa", e); } finally { busy = false; }
  };
  setTimeout(run, 15_000);
  state.reminderTimer = setInterval(run, 600_000);
}
