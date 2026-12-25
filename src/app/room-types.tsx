"use client";

import { allRooms, meters, rupiah, type Kos, type RoomType } from "@/lib/kos";
import { useState, type CSSProperties } from "react";
import { RoomArt, RoomWalls } from "./plan-art";

/** Denah berskala: satu satuan SVG sama dengan satu sentimeter. */
function Plan({ t, maxW, maxH }: { t: RoomType; maxW: number; maxH: number }) {
  return (
    <svg viewBox={`-70 -30 ${maxW + 140} ${maxH + 100}`} role="img" aria-label={`Denah ${t.name}, ${meters(t.w)} kali ${meters(t.h)} meter`} className="mx-auto h-[30svh] w-full lg:h-[min(58svh,34rem)]">
      <g key={t.id} transform={`translate(${(maxW - t.w) / 2} ${(maxH - t.h) / 2})`}>
        <g className="dinding" style={{ "--keliling": 2 * (t.w + t.h) } as CSSProperties}><RoomWalls w={t.w} h={t.h} /></g>
        {t.layout.map((item, n) => <g key={n} className="taruh" style={{ animationDelay: `${350 + n * 80}ms` }}><RoomArt item={item} /></g>)}
      </g>
    </svg>
  );
}

export function RoomTypes({ kos }: { kos: Kos }) {
  const [i, setI] = useState(0);
  const { types } = kos;
  const t = types[i];
  if (!t) return <p className="mt-6 text-lg">Data kamar belum diisi.</p>;
  const free = allRooms(kos).filter((r) => r.typeId === t.id && r.vacant).map((r) => r.no);

  return (
    <div className="mt-4 grid sm:mt-8 lg:[@media(max-height:700px)]:mt-4 lg:grid-cols-[1fr_1.1fr]">
      <div className="order-2 min-w-0 pt-3 lg:order-1 lg:self-center lg:pr-14">
        <div role="group" aria-label="Pilih tipe kamar" className="flex flex-wrap border-b-2 border-marun/20">
          {types.map((x, n) => (
            <button
              key={x.id} type="button" aria-pressed={n === i} onClick={() => setI(n)}
              className="-mb-0.5 min-h-12 flex-1 border-b-4 border-transparent pr-3 pb-3 text-left font-display text-lg font-semibold text-marun/70 transition-colors hover:text-marun aria-pressed:border-pintu aria-pressed:text-marun sm:text-2xl"
            >
              {x.name}
            </button>
          ))}
        </div>
        <div aria-live="polite"><div key={t.id} className="ganti">
          <p className="mt-4 flex flex-wrap items-baseline gap-x-3 lg:mt-8 lg:[@media(max-height:700px)]:mt-4"><span className="judul text-4xl tabular-nums sm:text-6xl xl:text-7xl lg:[@media(max-height:700px)]:text-5xl">{rupiah(t.rent)}</span><span className="text-marun/80 sm:text-lg">per bulan</span></p>
          <p className="mt-2 max-w-sm leading-snug sm:text-xl lg:mt-6 lg:[@media(max-height:700px)]:mt-2 lg:[@media(max-height:700px)]:text-base">{t.note}</p>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 lg:mt-7 lg:gap-y-5 lg:[@media(max-height:700px)]:mt-4 lg:[@media(max-height:700px)]:gap-y-2.5">
            {[["Ukuran", `${meters(t.w)} x ${meters(t.h)} meter`], ["Kamar mandi", t.bath ? "Di dalam" : "Bersama"], ["Pendingin", t.cooling || "Tidak ada"], ["Kamar kosong", !free.length ? "Sedang penuh" : free.length > 6 ? `${free.slice(0, 5).join(", ")}, dan ${free.length - 5} lainnya` : free.join(", ")]].map(([k, v]) => (
              <div key={k}><dt className="text-marun/75">{k}</dt><dd className="font-semibold sm:text-lg">{v}</dd></div>
            ))}
            {t.facilities.length > 0 && <div className="col-span-2"><dt className="text-marun/75">Fasilitas</dt><dd className="font-semibold sm:text-lg">{t.facilities.join(", ")}</dd></div>}
          </dl>
        </div></div>
      </div>
      <div className="order-1 -mx-5 bg-[#cfe3e6] px-5 py-2 sm:-mx-8 lg:order-2 lg:mr-[calc((100vw-72rem)/-2-2rem)] lg:ml-0 lg:py-6">
        <Plan t={t} maxW={Math.max(...types.map((x) => x.w))} maxH={Math.max(...types.map((x) => x.h))} />
      </div>
    </div>
  );
}
