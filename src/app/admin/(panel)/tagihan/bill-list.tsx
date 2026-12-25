"use client";

import { useState, type ReactNode } from "react";
import { input } from "../../ui";

export type Entry = { key: string; words: string; group: string; row: ReactNode };

const STEP = 20;

/** Pencarian dan saringan untuk daftar tagihan atau riwayatnya. Barisnya sudah digambar di server. */
export function BillList({ entries, groups, label, empty }: { entries: Entry[]; groups: [string, string][]; label: string; empty: string }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [shown, setShown] = useState(STEP);
  const word = query.trim().toLowerCase();
  const list = entries.filter((e) => (!group || e.group === group) && (!word || e.words.toLowerCase().includes(word)));

  if (!entries.length) return <p className="text-marun/80">{empty}</p>;
  return (
    <>
      <div className="grid gap-3 pb-4 sm:flex sm:flex-wrap">
        <input type="search" aria-label={`Cari nama atau kamar di ${label}`} placeholder="Cari nama atau kamar" value={query} onChange={(e) => { setQuery(e.target.value); setShown(STEP); }} className={`${input} mt-0! sm:w-72!`} />
        <select aria-label={`Saring ${label}`} value={group} onChange={(e) => { setGroup(e.target.value); setShown(STEP); }} className={`${input} mt-0! sm:w-auto!`}>
          {groups.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </div>
      {list.length === 0 && <p role="status" className="border-t border-marun/15 pt-4">Tidak ada yang cocok. <button type="button" onClick={() => { setQuery(""); setGroup(""); }} className="min-h-11 font-semibold text-pintu underline underline-offset-4">Tampilkan semua</button></p>}
      <ul>{list.slice(0, shown).map((e) => <li key={e.key} className="border-t border-marun/15 py-4 last:pb-0">{e.row}</li>)}</ul>
      {list.length > shown && <button type="button" onClick={() => setShown(shown + STEP)} className="mt-4 min-h-11 font-semibold text-pintu underline underline-offset-4">Tampilkan {Math.min(STEP, list.length - shown)} lagi dari {list.length - shown}</button>}
    </>
  );
}
