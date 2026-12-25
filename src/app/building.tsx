"use client";

import { meters, roomsOf, rupiah, type Building as BuildingData, type Kos, type Room } from "@/lib/kos";
import { useState, type CSSProperties } from "react";
import { useChoice } from "./choice";
import { Cat } from "./sky";

function RoomFront({ room, active, order, onPick }: { room: Room; active: boolean; order: number; onPick: () => void }) {
  const light = room.vacant ? "bg-marun" : "bg-lampu";
  return (
    <button
      type="button" aria-pressed={active} onClick={onPick}
      aria-label={`Kamar ${room.no}, ${room.vacant ? "kosong" : "terisi"}`}
      className="pointer-events-auto relative flex h-[clamp(var(--pendek),calc(var(--tinggi)/var(--lantai)),9rem)] items-end justify-center gap-[7%] focus-visible:z-10 focus-visible:outline-marun lg:h-[clamp(6rem,calc(45svh/var(--lantai)),9.5rem)]"
    >
      <span className="mb-[38%] grid h-[34%] w-[34%] grid-cols-2 gap-0.5 border-2 border-white bg-white">
        {[0, 1].map((i) => (
          <span key={i} className="bg-marun"><span className={`lampu block h-full ${light}`} style={{ animationDelay: `${800 + Math.min(order, 20) * 90}ms` }} /></span>
        ))}
      </span>
      <span className="relative h-[68%] w-[36%]">
        <span className="absolute inset-x-0 -top-5 text-center text-xs font-bold whitespace-nowrap text-marun">{room.no}</span>
        <span className={`kusen block h-full border-2 border-b-0 border-white ${light}`}>
          <span className="daun relative block h-full bg-pintu"><span className="absolute top-1/2 right-[12%] size-1 rounded-full bg-white" /></span>
        </span>
      </span>
    </button>
  );
}

/** Gedung kos. Ketuk pintu untuk membukanya, ketuk lagi untuk menutup. */
export function Building({ kos }: { kos: Kos }) {
  const { building } = useChoice();
  const shown = kos.buildings.find((b) => b.id === building) ?? kos.buildings[0];
  return shown ? <Front key={shown.id} kos={kos} shown={shown} /> : null;
}

function Front({ kos, shown }: { kos: Kos; shown: BuildingData }) {
  const { types, buildings } = kos;
  const { floors } = shown;
  const rooms = roomsOf(shown);
  const [picked, setPicked] = useState<number | null>(() => rooms.findLast((r) => r.vacant)?.id ?? null);
  const { setRoom, setBuilding } = useChoice();
  const room = rooms.find((r) => r.id === picked);
  const type = types.find((t) => t.id === room?.typeId);
  // Pemilih gedung butuh tempat, jadi lantainya dibuat lebih pendek di HP
  const many = buildings.length > 1;
  const columns = Math.max(1, ...floors.map((f) => f.rooms.length));

  return (
    <>
      <div className={`pointer-events-none min-w-0 self-end lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 ${many ? "mt-3" : "-mt-12"}`}>
        {many && (
          <div role="group" aria-label="Pilih gedung" className="pointer-events-auto flex gap-2 overflow-x-auto p-1">
            {buildings.map((b) => <button key={b.id} type="button" aria-pressed={b.id === shown.id} onClick={() => setBuilding(b.id)} className="min-h-11 shrink-0 rounded-md px-4 font-semibold ring-1 ring-white/50 ring-inset focus-visible:outline-white siang:ring-marun/60 siang:focus-visible:outline-marun aria-pressed:bg-white aria-pressed:text-marun">{b.name}</button>)}
          </div>
        )}
        <div className="gedung-geser overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="mx-2 sm:mx-4" style={{ "--lantai": floors.length, "--pendek": many ? "4rem" : "4.75rem", "--tinggi": many ? "30svh" : "33svh", minWidth: `${columns * 3.5}rem` } as CSSProperties}>
          {/* Toren air dan kucing di atap */}
          <div aria-hidden className={`susun flex items-end justify-between pr-[14%] pl-[12%] ${many ? "max-lg:hidden" : ""}`} style={{ animationDelay: `${floors.length * 130 + 260}ms` }}>
          <div className="-mb-1"><Cat /></div>
          <div className="w-16">
            <div className="mx-auto h-2 w-6 rounded-t bg-bayang" />
            <div className="h-12 rounded-t-lg rounded-b-sm bg-tembok shadow-[inset_0_-10px_0_-6px_var(--color-bayang),inset_0_-22px_0_-18px_var(--color-bayang)]" />
            <div className="mx-2 h-4 border-x-4 border-white/70 siang:border-marun/60" />
          </div>
          </div>
          <div aria-hidden className="genteng susun -mx-2 h-7 bg-telat sm:-mx-4 sm:h-11" style={{ animationDelay: `${floors.length * 130 + 80}ms` }} />
          {floors.map((f, i) => (
            <div key={f.level} className="susun relative border-b-8 border-white bg-tembok" style={{ animationDelay: `${(floors.length - 1 - i) * 130}ms` }}>
              <div aria-hidden className="absolute inset-x-0 top-0 h-2 bg-bayang" />
              <div className="grid px-1 sm:px-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
                {f.rooms.map((r, n) => <RoomFront key={r.id} room={r} order={(floors.length - 1 - i) * columns + n} active={r.id === picked} onPick={() => setPicked(r.id === picked ? null : r.id)} />)}
              </div>
              {i < floors.length - 1 && <div aria-hidden className="pagar absolute inset-x-0 bottom-0 h-5 border-t-2 border-marun lg:h-8" />}
            </div>
          ))}
        </div>
        </div>
      </div>

      <div className="order-last flex min-h-22 items-center justify-between gap-4 py-3 lg:order-none lg:mb-8 lg:[@media(max-height:700px)]:mb-3 lg:max-w-lg lg:border-t lg:border-white/25 siang:lg:border-marun/30">
        <div aria-live="polite">
          <p className="judul text-xl sm:text-3xl">{room ? `Kamar ${room.no} ${room.vacant ? "masih kosong" : "sudah terisi"}` : "Semua pintu tertutup"}</p>
          <p className="mt-1 text-sm text-white/85 siang:text-marun sm:text-lg">{type ? `${meters(type.w)} x ${meters(type.h)} meter, ${rupiah(type.rent)} per bulan` : "Ketuk salah satu pintu untuk membukanya."}</p>
        </div>
        {room?.vacant && <a href="#booking" onClick={() => setRoom(String(room.id))} className="grid min-h-12 shrink-0 place-items-center rounded-md px-4 font-bold ring-1 ring-white/60 ring-inset hover:bg-white hover:text-marun focus-visible:outline-white siang:ring-marun/60 siang:focus-visible:outline-marun">Booking</a>}
      </div>
    </>
  );
}
