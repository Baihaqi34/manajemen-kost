import { requireAdmin } from "@/lib/supabase";
import Link from "next/link";
import type { ReactNode } from "react";
import { Sidebar } from "./sidebar";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const db = await requireAdmin();
  const [kos, waiting] = await Promise.all([db.from("kos").select("name, min_dp").maybeSingle(), db.from("bookings").select("id").eq("status", "baru").not("dp_amount", "is", null).limit(100)]);
  return (
    <div className="min-h-svh bg-kertas lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <Sidebar name={kos.data?.name ?? "Admin kos"} waiting={waiting.data?.length ?? 0} />
      <main className="mx-auto grid w-full max-w-7xl content-start gap-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {kos.data?.min_dp === 0 && <p className="rounded-md bg-lampu p-4"><strong>Booking online belum dibuka karena DP belum diisi.</strong> <Link href="/admin/pengaturan" className="font-semibold text-pintu underline underline-offset-4">Isi DP di Pengaturan</Link></p>}
        {children}
      </main>
    </div>
  );
}
