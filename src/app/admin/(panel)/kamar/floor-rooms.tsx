"use client";

import { faPlus, faUserPlus, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ActionForm } from "../../action-form";
import { addRoom, addTenant, deleteRoom, editRoom, emptyRoom } from "../../actions";
import { LeaveButton } from "../../leave-button";
import { TenantFields, today } from "../../tenant-fields";
import { Field, Fold, danger, input, outline, solid } from "../../ui";

export type RoomTile = { id: number; number: string; typeId: number; position: number; vacant: boolean; tenants: { id: number; name: string; start_date: string; leave_on?: string | null }[] };
export type Type = { id: number; name: string };

const TypeSelect = ({ types, value }: { types: Type[]; value?: number }) => (
  <select name="type_id" required defaultValue={value ?? types[0]?.id} className={input}>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
);

const tile = "flex h-full min-h-22 w-full min-w-0 flex-col items-start justify-between rounded-md border-2 p-2.5 text-left transition-colors aria-expanded:border-marun aria-expanded:ring-2 aria-expanded:ring-marun";

/** Tipe yang paling banyak dipakai di lantai ini. Lantai kosong memakai tipe yang bernama sama, jika ada. */
function usualType(rooms: RoomTile[], types: Type[], level: number) {
  const uses = (id: number) => rooms.filter((r) => r.typeId === id).length;
  if (rooms.length) return types.reduce((best, t) => (uses(t.id) > uses(best.id) ? t : best)).id;
  return (types.find((t) => t.name.toLowerCase() === `lantai ${level}`) ?? types[0]).id;
}

/** Nomor setelah nomor terbesar, dengan awalan yang sama: B305 menjadi B306. */
function nextNumber(rooms: RoomTile[], level: number) {
  const parts = rooms.flatMap((r) => { const m = /^(.*?)(\d+)$/.exec(r.number); return m ? [{ prefix: m[1], digits: m[2] }] : []; });
  if (!parts.length) return rooms.length ? "" : String(level * 100 + 1);
  const last = parts.reduce((a, b) => (Number(b.digits) > Number(a.digits) ? b : a));
  return last.prefix + String(Number(last.digits) + 1).padStart(last.digits.length, "0");
}

/** Kamar satu lantai sebagai deretan kotak. Pilihan untuk satu kamar terbuka di bawah deretannya. */
export function FloorRooms({ floorId, level, rooms, visible, canAdd, types }: { floorId: number; level: number; rooms: RoomTile[]; visible: RoomTile[]; canAdd: boolean; types: Type[] }) {
  const [open, setOpen] = useState<number | "baru" | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const room = rooms.find((r) => r.id === open);
  const shown = room || (open === "baru" && canAdd);
  const id = `pilihan-lantai-${floorId}`;
  const toggle = (next: number | "baru") => setOpen(open === next ? null : next);

  useEffect(() => { if (open !== null) panel.current?.scrollIntoView({ block: "nearest" }); }, [open]);

  return (
    <div onKeyDown={(e) => { if (e.key === "Escape") setOpen(null); }}>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.4rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] sm:gap-3">
        {visible.map((r) => (
          <li key={r.id}>
            <button type="button" aria-expanded={r.id === open} aria-controls={id} onClick={() => toggle(r.id)} className={`${tile} ${r.vacant ? "border-pintu/60 bg-white hover:bg-ubin" : "border-tembok bg-tembok hover:border-bayang hover:bg-bayang"}`}>
              <span className="judul text-2xl">{r.number}</span>
              <span className="w-full">
                <span className="block truncate text-sm">{types.find((t) => t.id === r.typeId)?.name}</span>
                <span className={`block truncate text-sm font-bold ${r.vacant ? "text-pintu" : ""}`}>{r.vacant ? "Kosong" : (r.tenants.length > 1 ? `${r.tenants.length} penghuni` : r.tenants[0]?.name ?? "Terisi")}</span>
              </span>
            </button>
          </li>
        ))}
        {canAdd && types.length > 0 && (
          <li>
            <button type="button" aria-expanded={open === "baru"} aria-controls={id} onClick={() => toggle("baru")} className={`${tile} items-center! justify-center! gap-1 border-dashed text-center! border-marun/50 text-sm font-semibold hover:bg-ubin`}>
              <FontAwesomeIcon icon={faPlus} className="text-xl" />Tambah kamar<span className="sr-only"> di lantai {level}</span>
            </button>
          </li>
        )}
      </ul>

      <div id={id} ref={panel} className="scroll-mt-20 scroll-mb-4">
        {shown && (
          <div className="mt-3 rounded-md bg-ubin p-4 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h4 className="judul text-2xl">{room ? `Kamar ${room.number}` : `Kamar baru di lantai ${level}`}</h4>
                {room && <p className="mt-1.5 break-words">{room.vacant ? "Masih kosong dan bisa dibooking." : room.tenants.length ? "Dihuni:" : "Terisi, tetapi penghuninya belum dicatat."}</p>}
              </div>
              <button type="button" aria-label="Tutup" onClick={() => setOpen(null)} className="-mt-1.5 -mr-1.5 grid size-11 shrink-0 place-items-center rounded-md text-xl hover:bg-white"><FontAwesomeIcon icon={faXmark} /></button>
            </div>

            {room ? (
              <div key={room.id} className="mt-4 grid gap-5">
                {room.tenants.length > 0 && (
                  <ul className="-mt-2 border-y border-marun/20">
                    {room.tenants.map((x) => (
                      <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-marun/20 py-3 last:border-0">
                        <strong className="min-w-0 text-lg break-words">{x.name}</strong>
                        <LeaveButton t={x} room={room.number} now={today()} />
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap items-start gap-3">
                  {/* key menutup form lagi setelah penghuninya tersimpan */}
                  <Fold key={room.tenants.length} label={room.tenants.length ? "Tambah penghuni lain" : "Catat penghuni"} icon={faUserPlus} primary={!room.tenants.length} className="open:order-last open:basis-full [&>div]:bg-white">
                    <ActionForm action={addTenant} done={`Penghuni kamar ${room.number} disimpan`} fields={{ room_id: room.id }} label="Simpan penghuni" button={solid} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><TenantFields /></ActionForm>
                  </Fold>
                  {room.tenants.length > 0 && <Link href="/admin/penghuni" className={outline}>Buka data penghuni</Link>}
                  {room.tenants.length > 0 && <ActionForm action={emptyRoom} done={`Kamar ${room.number} dikosongkan`} fields={{ id: room.id }} label="Kosongkan kamar" button={outline} confirm={`Kosongkan kamar ${room.number}?`} detail={`${room.tenants.map((x) => x.name).join(", ")} tercatat keluar hari ini dan tidak lagi menempati kamar ini. Datanya tetap ada di riwayat penghuni.`} />}
                </div>
                <ActionForm key={`${room.number}-${room.typeId}`} action={editRoom} done="Data kamar disimpan" fields={{ id: room.id }} label="Simpan perubahan" button={solid} className="grid gap-4 border-t border-marun/20 pt-4 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end">
                  <Field label="Nomor kamar"><input name="number" required maxLength={10} defaultValue={room.number} className={input} /></Field>
                  <Field label="Tipe kamar"><TypeSelect types={types} value={room.typeId} /></Field>
                </ActionForm>
                <div className="border-t border-marun/20 pt-4"><ActionForm action={deleteRoom} done={`Kamar ${room.number} dihapus`} fields={{ id: room.id }} label="Hapus kamar" button={danger} confirm={`Hapus kamar ${room.number}?`} detail="Kamar yang sudah dihapus tidak bisa dikembalikan." /></div>
              </div>
            ) : (
              <ActionForm key={rooms.length} action={addRoom} done={`Kamar ditambahkan di lantai ${level}`} fields={{ floor_id: floorId, position: Math.max(0, ...rooms.map((r) => r.position)) + 1 }} label="Simpan kamar" button={solid} className="mt-4 grid gap-4 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end">
                <Field label="Nomor kamar"><input name="number" required maxLength={10} defaultValue={nextNumber(rooms, level)} className={input} /></Field>
                <Field label="Tipe kamar"><TypeSelect types={types} value={usualType(rooms, types, level)} /></Field>
              </ActionForm>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
