import { sendReminders } from "@/lib/reminders";

/** Dipanggil Vercel Cron sekali sehari, jadwalnya di vercel.json. Vercel mengirim CRON_SECRET di header. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("CRON_SECRET belum diatur", { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Tidak diizinkan", { status: 401 });
  await sendReminders();
  return new Response("ok");
}
