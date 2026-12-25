"use client";

import { meters, roomsOf, type Kos } from "@/lib/kos";
import { box, type Site } from "@/lib/plan";
import { useChoice } from "./choice";
import { SiteArt } from "./plan-art";

/** Denah lahan. Gedung bisa diketuk untuk melihat ringkasannya. */
export function SitePlan({ kos, site }: { kos: Kos; site: Site }) {
  const { building, setBuilding } = useChoice();
  const shown = kos.buildings.find((b) => b.id === building);
  const rooms = shown ? roomsOf(shown) : [];
  const vacant = rooms.filter((r) => r.vacant).length;
  const name = (id?: number) => kos.buildings.find((b) => b.id === id)?.name;

  return (
    <div className="mt-4 grid gap-5 sm:mt-8 lg:[@media(max-height:700px)]:mt-4 lg:grid-cols-[1.7fr_1fr] lg:items-center lg:gap-14">
      <svg viewBox={`-10 -10 ${site.w + 20} ${site.h + 20}`} role="group" aria-label={`Denah lahan ${meters(site.w)} kali ${meters(site.h)} meter`} className="h-auto max-h-[52svh] w-full lg:max-h-[62svh]">
        <rect width={site.w} height={site.h} fill="#fff" stroke="var(--color-marun)" strokeWidth={site.w / 200} />
        {site.items.map((item, n) => {
          const b = box(item);
          const art = <SiteArt item={item} name={name(item.b)} fontSize={site.w / 24} />;
          if (item.k !== "gedung" || !name(item.b)) return <g key={n} className="taruh" style={{ animationDelay: `${n * 70}ms` }}>{art}</g>;
          const pick = () => setBuilding(item.b!);
          return (
            <g key={n} role="button" tabIndex={0} aria-pressed={item.b === building} aria-label={`Lihat ${name(item.b)}`} onClick={pick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }} className="cursor-pointer">
              {art}
              <rect x={item.x} y={item.y} width={b.w} height={b.h} fill="none" stroke={item.b === building ? "var(--color-pintu)" : "transparent"} strokeWidth={site.w / 90} />
            </g>
          );
        })}
      </svg>
      {shown && (
        <div aria-live="polite"><div key={shown.id} className="ganti">
          <h3 className="judul text-2xl sm:text-4xl">{shown.name}</h3>
          <p className="mt-2 text-marun/80 sm:text-lg">{shown.floors.length} lantai, {rooms.length} kamar. {vacant ? `${vacant} kamar masih kosong.` : "Semua kamar terisi."}</p>
          <a href="#gedung" className="mt-4 inline-block rounded-md bg-marun px-5 py-3 font-bold text-white transition-colors hover:bg-pintu">Lihat kamarnya</a>
        </div></div>
      )}
    </div>
  );
}
