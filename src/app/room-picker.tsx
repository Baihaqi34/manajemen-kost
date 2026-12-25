"use client";

import { rupiah, type Kos } from "@/lib/kos";
import { useState } from "react";

const chip = "min-h-11 rounded-md border border-marun/50 px-3.5 font-semibold transition-colors hover:bg-ubin aria-pressed:border-marun aria-pressed:bg-marun aria-pressed:text-white";

/** Kotak kamar per lantai, sama seperti di halaman admin. Satu lantai tampil sekaligus supaya tidak memanjang. */
export function RoomPicker({ kos, chosen, onPick }: { kos: Kos; chosen: string; onPick: (id: string) => void }) {
  const start = kos.buildings.find((b) => b.floors.some((f) => f.rooms.some((r) => String(r.id) === chosen))) ?? kos.buildings.find((b) => b.floors.some((f) => f.rooms.some((r) => r.vacant))) ?? kos.buildings[0];
  const [buildingId, setBuildingId] = useState(start?.id);
  const building = kos.buildings.find((b) => b.id === buildingId) ?? kos.buildings[0];
  const floors = building ? [...building.floors].reverse() : [];
  const [level, setLevel] = useState<number | null>(null);
  const floor = floors.find((f) => f.level === level) ?? floors.find((f) => f.rooms.some((r) => String(r.id) === chosen)) ?? floors.find((f) => f.rooms.some((r) => r.vacant)) ?? floors[0];
  const type = (id: number) => kos.types.find((t) => t.id === id);

  if (!floor) return <p className="mt-4">Belum ada kamar yang bisa dibooking.</p>;
  return (
    <div className="mt-4 grid gap-4">
      {kos.buildings.length > 1 && (
        <div role="group" aria-label="Gedung" className="flex flex-wrap gap-2">
          {kos.buildings.map((b) => <button key={b.id} type="button" aria-pressed={b.id === building.id} onClick={() => { setBuildingId(b.id); setLevel(null); }} className={chip}>{b.name}</button>)}
        </div>
      )}
      {floors.length > 1 && (
        <div role="group" aria-label="Lantai" className="flex flex-wrap gap-2">
          {floors.map((f) => <button key={f.level} type="button" aria-pressed={f === floor} onClick={() => setLevel(f.level)} className={chip}>Lantai {f.level}</button>)}
        </div>
      )}
      <p className="font-semibold">Lantai {floor.level}: {floor.rooms.filter((r) => r.vacant).length} dari {floor.rooms.length} kamar kosong</p>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.4rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] sm:gap-3">
        {floor.rooms.map((r) => (
          <li key={r.id}>
            <button type="button" disabled={!r.vacant} aria-pressed={String(r.id) === chosen} onClick={() => onPick(String(r.id))} className="flex h-full min-h-22 w-full flex-col items-start justify-between rounded-md border-2 border-pintu/60 bg-white p-2.5 text-left transition-colors hover:bg-ubin disabled:cursor-not-allowed disabled:border-tembok disabled:bg-tembok aria-pressed:border-marun aria-pressed:ring-2 aria-pressed:ring-marun">
              <span className="judul text-2xl">{r.no}</span>
              <span>
                <span className="block text-xs tabular-nums sm:text-sm">{rupiah(type(r.typeId)?.rent ?? 0)}</span>
                <span className={`block text-sm font-bold ${r.vacant ? "text-pintu" : ""}`}>{r.vacant ? "Kosong" : "Terisi"}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
