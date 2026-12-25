"use client";

import { ROOM_KINDS, SITE_KINDS, SITE_LIMIT, box, fit, type Item, type Turn } from "@/lib/plan";
import { faArrowsRotate, faTrash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useRef, useState, useTransition, type KeyboardEvent, type PointerEvent } from "react";
import { failure, success } from "../alert";
import { Busy } from "../busy";
import { RoomArt, RoomWalls, SiteArt } from "../plan-art";
import type { State } from "./actions";
import { Field, input, outline, solid } from "./ui";

type Props = {
  mode: "kamar" | "lahan";
  id: number; w: number; h: number; items: Item[];
  buildings?: { id: number; name: string }[];
  save: (id: number, items: Item[], w: number, h: number) => Promise<State>;
};
type Drag = { index: number; dx: number; dy: number; resize: boolean };

/** Editor denah dengan geser dan ketuk. Semua posisi menempel ke kotak-kotak bantu. */
export function PlanEditor({ mode, id, w, h, items: initial, buildings = [], save }: Props) {
  const room = mode === "kamar";
  const kinds = room ? ROOM_KINDS : SITE_KINDS;
  const grid = room ? 10 : 50;
  const snap = (n: number) => Math.round(n / grid) * grid;

  const [size, setSize] = useState({ w, h });
  const [items, setItems] = useState(initial);
  const [sel, setSel] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const chosen = sel === null ? undefined : items[sel];

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const touched = () => setDirty(true);
  function update(index: number, change: Partial<Item>) {
    setItems((list) => list.map((i, n) => (n === index ? fit({ ...i, ...change }, size.w, size.h) : i)));
    touched();
  }
  function add(k: string, b?: number) {
    const item = fit({ k, x: snap(size.w / 2 - kinds[k].w / 2), y: snap(size.h / 2 - kinds[k].h / 2), w: kinds[k].w, h: kinds[k].h, r: 0, ...(b && { b }) }, size.w, size.h);
    // Jalan dan taman berada di bawah benda lain
    const under = k === "jalan" || k === "taman";
    setItems((list) => (under ? [item, ...list] : [...list, item]));
    setSel(under ? 0 : items.length);
    touched();
  }
  function remove(index: number) { setItems((list) => list.filter((_, n) => n !== index)); setSel(null); touched(); }
  const rotate = (index: number) => update(index, { r: ((items[index].r + 90) % 360) as Turn });

  function point(e: PointerEvent) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  }
  function grab(e: PointerEvent, index: number, resize = false) {
    e.stopPropagation();
    const p = point(e), i = items[index], b = box(i);
    setSel(index);
    drag.current = { index, resize, dx: p.x - i.x - (resize ? b.w : 0), dy: p.y - i.y - (resize ? b.h : 0) };
    svg.current!.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = point(e), i = items[d.index];
    const x = snap(p.x - d.dx), y = snap(p.y - d.dy);
    if (!d.resize) { if (x !== i.x || y !== i.y) update(d.index, { x, y }); return; }
    const bw = Math.min(Math.max(x - i.x, grid), size.w - i.x), bh = Math.min(Math.max(y - i.y, grid), size.h - i.y);
    update(d.index, i.r % 180 ? { w: bh, h: bw } : { w: bw, h: bh });
  }
  function keys(e: KeyboardEvent, index: number) {
    const i = items[index];
    const step: Record<string, Partial<Item>> = { ArrowLeft: { x: i.x - grid }, ArrowRight: { x: i.x + grid }, ArrowUp: { y: i.y - grid }, ArrowDown: { y: i.y + grid } };
    if (step[e.key]) update(index, step[e.key]);
    else if (e.key === "Delete" || e.key === "Backspace") remove(index);
    else if (e.key.toLowerCase() === "r") rotate(index);
    else if (e.key === "Enter" || e.key === " ") setSel(index);
    else return;
    e.preventDefault();
  }
  function resizeSite(change: Partial<typeof size>) {
    const next = { ...size, ...change };
    setSize(next);
    setItems((list) => list.map((i) => fit(i, next.w, next.h)));
    touched();
  }
  function submit() {
    start(async () => {
      try {
        const result = await save(id, items, size.w, size.h);
        if (result.error) failure(result.error, "Denah belum tersimpan");
        else { setDirty(false); success("Denah disimpan", room ? "Denah kamar di landing page sudah diperbarui." : "Denah kos di landing page sudah diperbarui."); }
      } catch { failure("Periksa koneksi lalu coba lagi.", "Denah belum tersimpan"); }
    });
  }

  const nameOf = (i: Item) => i.label ?? buildings.find((b) => b.id === i.b)?.name ?? kinds[i.k].label;
  const pad = room ? 50 : size.w / 60;
  const unit = Math.max(size.w, size.h) / 100;
  const meter = (n: number) => String(n / 100);
  const toCm = (s: string) => Math.round(Number(s) * 100);

  return (
    <div className="mt-4 grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="rounded-md bg-ubin p-2 sm:p-4">
        <svg
          ref={svg} viewBox={`${-pad} ${-pad} ${size.w + pad * 2} ${size.h + pad * 2}`} role="group" aria-label="Bidang denah"
          onPointerDown={() => setSel(null)} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
          className="h-auto max-h-[60svh] w-full select-none lg:max-h-[68svh]"
        >
          <defs><pattern id={`kotak-${mode}`} width={room ? 50 : 100} height={room ? 50 : 100} patternUnits="userSpaceOnUse"><path d={room ? "M50 0H0V50" : "M100 0H0V100"} fill="none" stroke="var(--color-pintu)" strokeOpacity="0.2" strokeWidth={room ? 1 : 4} /></pattern></defs>
          {room ? <RoomWalls w={size.w} h={size.h} /> : <rect width={size.w} height={size.h} fill="white" stroke="var(--color-marun)" strokeWidth={unit * 0.6} />}
          <rect width={size.w} height={size.h} fill={`url(#kotak-${mode})`} />
          {items.map((i, n) => {
            const b = box(i);
            return (
              <g key={n} role="button" tabIndex={0} aria-pressed={n === sel} aria-label={`${nameOf(i)}, ${b.w / 100} kali ${b.h / 100} meter`} onPointerDown={(e) => grab(e, n)} onKeyDown={(e) => keys(e, n)} onFocus={() => { if (!drag.current) setSel(n); }} className="cursor-move touch-none outline-none">
                {room ? <RoomArt item={i} /> : <SiteArt item={i} name={nameOf(i)} fontSize={size.w / 26} />}
                {/* Bidang sentuh dibuat minimal selebar jari */}
                <rect x={i.x - Math.max(0, unit * 3 - b.w / 2)} y={i.y - Math.max(0, unit * 3 - b.h / 2)} width={Math.max(b.w, unit * 6)} height={Math.max(b.h, unit * 6)} fill="transparent" />
              </g>
            );
          })}
          {chosen && (() => {
            const b = box(chosen);
            return (
              <g>
                <rect x={chosen.x} y={chosen.y} width={b.w} height={b.h} fill="none" stroke="var(--color-telat)" strokeWidth={unit * 0.7} strokeDasharray={`${unit * 2} ${unit}`} pointerEvents="none" />
                <circle cx={chosen.x + b.w} cy={chosen.y + b.h} r={unit * 2.4} fill="var(--color-telat)" stroke="white" strokeWidth={unit * 0.6} onPointerDown={(e) => grab(e, sel!, true)} className="cursor-nwse-resize touch-none" />
              </g>
            );
          })()}
        </svg>
      </div>

      <div className="grid content-start gap-6">
        <div className="min-h-44">
          <h3 className="font-display text-xl font-bold">{chosen ? nameOf(chosen) : "Belum ada yang dipilih"}</h3>
          {!chosen && <p className="mt-1.5 text-marun/80">Ketuk benda di denah untuk menggeser, memutar, atau mengubah ukurannya.</p>}
          {chosen && (
            <div className="mt-2 grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Lebar (m)"><input type="number" min={0.1} step={0.1} value={meter(chosen.w)} onChange={(e) => toCm(e.target.value) >= 10 && update(sel!, { w: toCm(e.target.value) })} className={input} /></Field>
                <Field label="Panjang (m)"><input type="number" min={0.1} step={0.1} value={meter(chosen.h)} onChange={(e) => toCm(e.target.value) >= 10 && update(sel!, { h: toCm(e.target.value) })} className={input} /></Field>
              </div>
              {!room && chosen.k !== "gedung" && <Field label="Tulisan"><input maxLength={40} value={chosen.label ?? ""} placeholder={kinds[chosen.k].label} onChange={(e) => update(sel!, { label: e.target.value || undefined })} className={input} /></Field>}
              <div className="flex gap-2">
                <button type="button" onClick={() => rotate(sel!)} className={outline}><FontAwesomeIcon icon={faArrowsRotate} /> Putar</button>
                <button type="button" onClick={() => remove(sel!)} className={outline}><FontAwesomeIcon icon={faTrash} /> Hapus</button>
              </div>
            </div>
          )}
        </div>

        <div>
          <h3 className="font-display text-xl font-bold">Tambah ke denah</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {buildings.filter((b) => !items.some((i) => i.b === b.id)).map((b) => <button key={b.id} type="button" disabled={items.length >= 60} onClick={() => add("gedung", b.id)} className={solid}>{b.name}</button>)}
            {Object.entries(kinds).filter(([k]) => k !== "gedung").map(([k, v]) => <button key={k} type="button" disabled={items.length >= 60} onClick={() => add(k)} className={outline}>{v.label}</button>)}
          </div>
        </div>

        {!room && (
          <div className="grid grid-cols-2 gap-3">
            {(["w", "h"] as const).map((k) => (
              <Field key={k} label={k === "w" ? "Lebar lahan (m)" : "Panjang lahan (m)"}>
                <input type="number" min={SITE_LIMIT.min / 100} max={SITE_LIMIT.max / 100} defaultValue={meter(size[k])} onBlur={(e) => {
                  const n = Math.min(Math.max(toCm(e.target.value) || size[k], SITE_LIMIT.min), SITE_LIMIT.max);
                  e.target.value = meter(n);
                  if (n !== size[k]) resizeSite({ [k]: n });
                }} className={input} />
              </Field>
            ))}
          </div>
        )}

        <div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={submit} className={solid}>{pending ? <Busy>Menyimpan...</Busy> : "Simpan denah"}</button>
            {dirty && <button type="button" disabled={pending} onClick={() => { setItems(initial); setSize({ w, h }); setSel(null); setDirty(false); }} className={outline}>Batalkan perubahan</button>}
          </div>
          <p role="status" className="mt-2 min-h-6 font-semibold text-pintu">{dirty && "Ada perubahan yang belum disimpan."}</p>
        </div>
      </div>
    </div>
  );
}
