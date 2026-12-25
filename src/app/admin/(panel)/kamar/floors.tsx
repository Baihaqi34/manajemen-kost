"use client";

import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState } from "react";
import { ActionForm } from "../../action-form";
import { deleteFloor } from "../../actions";
import { danger, input } from "../../ui";
import { FloorRooms, type RoomTile, type Type } from "./floor-rooms";

export type FloorData = { id: number; level: number; rooms: RoomTile[] };

const STATUS = [["semua", "Semua"], ["kosong", "Kosong"], ["terisi", "Terisi"]] as const;
/** Gedung yang lebih tinggi dari ini dibuka dengan lantai terlipat, kecuali lantai teratas */
const TALL = 4;

/** Semua lantai satu gedung, dengan pencarian, saringan, dan lantai yang bisa dilipat. */
export function Floors({ floors, types }: { floors: FloorData[]; types: Type[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof STATUS)[number][0]>("semua");
  const [folded, setFolded] = useState(() => new Set(floors.length > TALL ? floors.slice(1).map((f) => f.id) : []));

  const word = query.trim().toLowerCase();
  const filtering = word !== "" || status !== "semua";
  const match = (r: RoomTile) => (status === "semua" || r.vacant === (status === "kosong")) && (!word || [r.number, ...r.tenants.map((x) => x.name)].some((x) => x.toLowerCase().includes(word)));
  const list = floors.map((f) => ({ ...f, visible: f.rooms.filter(match) })).filter((f) => !filtering || f.visible.length > 0);
  const toggle = (id: number) => setFolded((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; });

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Cari nomor kamar atau nama penghuni" placeholder="Cari nomor atau penghuni" value={query} onChange={(e) => setQuery(e.target.value)} className={`${input} mt-0! sm:w-72!`} />
        <div role="group" aria-label="Saring kamar" className="flex rounded-md border border-marun/50 p-1">
          {STATUS.map(([key, label]) => <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)} className="min-h-10 rounded px-4 font-semibold transition-colors hover:bg-ubin aria-pressed:bg-marun aria-pressed:text-white">{label}</button>)}
        </div>
        {floors.length > 1 && !filtering && (
          <button type="button" onClick={() => setFolded(folded.size ? new Set() : new Set(floors.map((f) => f.id)))} className="min-h-11 px-2 font-semibold text-pintu underline underline-offset-4">{folded.size ? "Buka semua lantai" : "Lipat semua lantai"}</button>
        )}
      </div>

      {filtering && list.length === 0 && <p role="status" className="py-4">Tidak ada kamar yang cocok di gedung ini.</p>}
      {list.map((f) => {
        const open = filtering || !folded.has(f.id);
        return (
          <div key={f.id}>
            <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <h3 className="min-w-0 flex-1">
                <button type="button" aria-expanded={open} disabled={filtering} onClick={() => toggle(f.id)} className="flex min-h-12 w-full items-center gap-3 rounded-md px-2 text-left enabled:hover:bg-ubin disabled:cursor-default">
                  {!filtering && <FontAwesomeIcon icon={faChevronDown} className={`transition-transform ${open ? "" : "-rotate-90"}`} />}
                  <span className="font-display text-xl font-bold">Lantai {f.level}</span>
                  <span className="ml-auto text-right text-marun/80">{f.rooms.length ? `${f.rooms.filter((r) => r.vacant).length} dari ${f.rooms.length} kosong` : "Belum ada kamar"}</span>
                </button>
              </h3>
              {f.rooms.length === 0 && <ActionForm action={deleteFloor} done={`Lantai ${f.level} dihapus`} fields={{ id: f.id }} label="Hapus lantai" ariaLabel={`Hapus lantai ${f.level}`} button={danger} confirm={`Hapus lantai ${f.level}?`} />}
            </div>
            {open && <FloorRooms floorId={f.id} level={f.level} rooms={f.rooms} visible={f.visible} canAdd={!filtering} types={types} />}
          </div>
        );
      })}
    </div>
  );
}
