import { allRooms, navOf } from "@/lib/kos";
import { payReady } from "@/lib/pay";
import { connected, getKos } from "@/lib/supabase";
import type { Metadata } from "next";
import Link from "next/link";
import { Booking } from "./booking";
import { Brand } from "./brand";
import { Building } from "./building";
import { ChoiceProvider } from "./choice";
import { KeyTag } from "./key-tag";
import { Navbar } from "./navbar";
import { Sky } from "./sky";
import { RoomTypes } from "./room-types";
import { LinkSpinner } from "./busy";
import { SkyClock } from "./sky-clock";
import { SharedSpaces } from "./shared-spaces";
import { SitePlan } from "./site-plan";

export const revalidate = 60;

const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";

export async function generateMetadata(): Promise<Metadata> {
  return { title: `${(await getKos()).name} - Kamar kos bulanan` };
}

export default async function Home() {
  const kos = await getKos();
  const rooms = allRooms(kos);
  const vacant = rooms.filter((r) => r.vacant).length;

  return (
    <ChoiceProvider first={kos.buildings[0]?.id ?? 0}>
      <a href="#kamar" className="fixed top-2 left-2 z-50 -translate-y-24 rounded-md bg-white px-5 py-3 font-semibold text-marun focus:translate-y-0">Lewati ke konten</a>
      <Navbar name={kos.name} nav={navOf(kos)} />

      <main className="overflow-x-clip">
        <section id="gedung" className="layar relative isolate justify-end! bg-malam text-white transition-colors duration-1000 siang:bg-[#a6dbe8] siang:text-marun">
          <SkyClock />
          <Sky />
          <div className={`${wrap} grid flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr_auto] gap-x-14 pt-5 sm:pt-8 lg:grid-cols-[1fr_1.15fr] lg:grid-rows-[1fr_auto]`}>
            <div className="lg:self-center">
              <h1 className="judul text-[2.6rem] sm:text-6xl xl:text-7xl lg:[@media(max-height:700px)]:text-[3.25rem]">{["Cari", "kamar?", "Buka", "saja", "pintunya."].map((w, i) => <span key={w}><span className="kata" style={{ animationDelay: `${i * 110}ms` }}>{w}</span> </span>)}</h1>
              <p className="mt-3 max-w-md text-white/85 siang:text-marun sm:mt-5 sm:text-lg">Jendela menyala berarti terisi. Yang gelap masih kosong, {vacant ? `sekarang ada ${vacant} kamar.` : "tetapi sekarang semuanya penuh."}</p>
              <a href="#kamar" className="mt-4 inline-block rounded-md bg-tembok px-5 py-3 font-bold text-marun transition-colors hover:bg-white siang:bg-marun siang:text-white siang:hover:bg-pintu siang:focus-visible:outline-marun focus-visible:outline-white sm:mt-7 sm:px-6 sm:py-4 lg:[@media(max-height:700px)]:mt-5 lg:[@media(max-height:700px)]:py-3">Lihat denah kamar</a>
            </div>
            <Building kos={kos} />
          </div>
          <div aria-hidden className="h-3 bg-marun" />
        </section>

        <section id="kamar" className="layar py-6 lg:py-10">
          <div className={wrap}>
            <h2 className="muncul judul text-3xl sm:text-5xl lg:text-7xl">Pilihan kamar</h2>
            <RoomTypes kos={kos} />
          </div>
        </section>

        {kos.site && (
          <section id="denah" className="layar bg-ubin py-6 lg:py-10">
            <div className={wrap}>
              <h2 className="muncul judul text-3xl sm:text-5xl lg:text-7xl">Denah kos</h2>
              <SitePlan kos={kos} site={kos.site} />
            </div>
          </section>
        )}

        <section id="fasilitas" className="layar py-6 lg:py-10">
          <div className={wrap}><h2 className="muncul judul text-3xl sm:text-5xl lg:text-7xl">Yang dipakai bersama</h2></div>
          <SharedSpaces />
        </section>

        <section id="booking" className="layar bg-tembok py-6 lg:py-10">
          <div className={`${wrap} grid gap-5 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-14`}>
            <div>
              <h2 className="muncul judul text-3xl sm:text-5xl lg:text-7xl">Booking kamar</h2>
              <p className="mt-2 max-w-md lg:mt-5 lg:text-xl">Pilih kamar kosong dan tanggal masuknya. Tidak perlu membuat akun.</p>
              <KeyTag kos={kos} />
            </div>
            <Booking kos={kos} active={payReady && kos.minDp > 0} />
          </div>
        </section>
      </main>

      <footer id="kontak" className="scroll-mt-16 bg-marun text-white">
        <div className={`${wrap} grid gap-9 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr] lg:py-16`}>
          <div className="sm:col-span-2 lg:col-span-1">
            <Brand name={kos.name} />
            <p className="mt-3 max-w-xs text-white/80">Kos bulanan dengan {rooms.length} kamar{kos.buildings.length > 1 && ` di ${kos.buildings.length} gedung`}.</p>
          </div>
          <address className="not-italic">
            <h2 className="font-display text-xl font-bold">Datang langsung</h2>
            <p className="mt-3 text-white/85">{kos.address}</p>
            <p className="mt-1.5 text-white/85">{kos.visit}</p>
            {kos.whatsapp && <a href={`https://wa.me/${kos.whatsapp}`} className="mt-2 inline-block py-2 font-semibold underline underline-offset-4 focus-visible:outline-white">Tanya lewat WhatsApp</a>}
          </address>
          <nav aria-label="Menu footer">
            <h2 className="font-display text-xl font-bold">Halaman</h2>
            <ul className="mt-1.5 grid grid-cols-2 gap-x-6">
              {navOf(kos).map((n) => <li key={n.href}><a href={n.href} className="inline-block py-2.5 text-white/85 underline-offset-4 hover:underline focus-visible:outline-white">{n.label}</a></li>)}
              <li><Link href="/admin" prefetch={false} className="inline-block py-2.5 text-white/85 underline-offset-4 hover:underline focus-visible:outline-white">Masuk admin<LinkSpinner className="ml-2.5" /></Link></li>
            </ul>
          </nav>
        </div>
        {!connected && <p className={`${wrap} border-t border-white/20 py-5 text-sm text-white/80`}>Nama kos, harga, fasilitas, dan alamat di halaman ini masih contoh.</p>}
      </footer>
    </ChoiceProvider>
  );
}
