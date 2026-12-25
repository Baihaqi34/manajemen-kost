import { hasWebhook, receive, verify } from "@/lib/pay";

/** Webhook Kasera. Tanda tangannya dihitung dari isi mentah, jadi jangan di-parse dulu. */
export async function POST(request: Request) {
  if (!hasWebhook) return new Response("Webhook belum diatur", { status: 503 });
  const raw = await request.text();
  if (!verify(raw, request.headers.get("kasera-signature-v1") ?? "")) return new Response("Tanda tangan salah", { status: 401 });
  try {
    await receive(raw);
    return new Response("ok");
  } catch (e) {
    console.error("Webhook Kasera gagal dicatat", e);
    // Selain 2xx, Kasera akan mengirim ulang
    return new Response("Gagal", { status: 500 });
  }
}
