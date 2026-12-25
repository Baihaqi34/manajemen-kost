"use client";

import { useState, type ReactNode } from "react";
import { input } from "../../ui";

export type Entry = { id: number; name: string; room: string; words: string; end: string; status: "aman" | "segera" | "lewat"; owes: boolean; row: ReactNode };

const FILTERS = [["semua", "Semua"], ["tunggak", "Menunggak"], ["segera", "Sewa segera habis"], ["lewat", "Sewa lewat"]] as const;

/** Pencarian, saringan, dan urutan untuk daftar penghuni. Barisnya sudah digambar di server. */
export function TenantList({ entries }: { entries: Entry[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof FILTERS)[number][0]>("semua");
  const [sort, setSort] = useState<"nama" | "kamar" | "akhir">("nama");
  const word = query.trim().toLowerCase();
  const fits = (e: Entry, key: typeof status) => key === "semua" || (key === "tunggak" ? e.owes : e.status === key);
  const list = entries
    .filter((e) => fits(e, status) && (!word || e.words.toLowerCase().includes(word)))
    .sort((a, b) => (sort === "akhir" ? a.end.localeCompare(b.end) : sort === "kamar" ? a.room.localeCompare(b.room, "id", { numeric: true }) : a.name.localeCompare(b.name, "id")));

  return (
    <>
      <div className="grid gap-3 pb-5">
        <div className="flex gap-2 sm:gap-3">
          <input type="search" aria-label="Cari nama, kamar, atau nomor WhatsApp" placeholder="Cari nama, kamar, atau nomor" value={query} onChange={(e) => setQuery(e.target.value)} className={`${input} mt-0! flex-1`} />
          <select aria-label="Urutkan penghuni" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={`${input} mt-0! w-auto! max-sm:max-w-32`}><option value="nama">Urut nama</option><option value="kamar">Urut kamar</option><option value="akhir">Urut akhir sewa</option></select>
        </div>
        <div role="group" aria-label="Saring penghuni" className="flex flex-wrap gap-2">
          {FILTERS.map(([key, label]) => <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-marun/40 bg-white px-3.5 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-ubin aria-pressed:border-marun aria-pressed:bg-marun aria-pressed:text-white">{label}<span className="tabular-nums opacity-80">{entries.filter((e) => fits(e, key)).length}</span></button>)}
        </div>
      </div>
      {list.length === 0 && <p role="status" className="border-t border-marun/15 pt-4">Tidak ada penghuni yang cocok. <button type="button" onClick={() => { setQuery(""); setStatus("semua"); }} className="min-h-11 font-semibold text-pintu underline underline-offset-4">Tampilkan semua</button></p>}
      <ul>{list.map((e) => <li key={e.id} className="border-t border-marun/15 py-4 last:pb-0">{e.row}</li>)}</ul>
    </>
  );
}
