"use client";

import { allRooms, firstPayment, longDate, rupiah, type Kos } from "@/lib/kos";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { createBooking } from "./actions";
import { failure } from "./alert";
import { Busy } from "./busy";
import { useChoice } from "./choice";
import { rememberBooking, savedBooking } from "./pending-booking";
import { RoomPicker } from "./room-picker";

const EMPTY = { name: "", phone: "", date: "" };

const input = "mt-1 block h-11 sm:mt-1.5 sm:h-12 w-full min-w-0 rounded-md border border-marun/50 bg-white px-3.5 text-base text-marun aria-invalid:border-2 aria-invalid:border-telat";
const button = "min-h-13 rounded-md px-6 font-bold transition-colors disabled:cursor-wait disabled:opacity-60";
const panel = "rounded-md bg-white p-5 sm:p-8";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="font-semibold">{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-telat">{error}</p>}
    </div>
  );
}

/** `active` bernilai false selama pembayaran belum disambungkan atau DP belum diisi admin. */
export function Booking({ kos, active }: { kos: Kos; active: boolean }) {
  const { room, setRoom } = useChoice();
  const [data, setData] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<"isi" | "periksa">("isi");
  const [saved, setSaved] = useState<ReturnType<typeof savedBooking>>(null);
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [pending, start] = useTransition();
  const title = useRef<HTMLHeadingElement>(null);

  const moved = useRef(false);
  useEffect(() => { setSaved(savedBooking()); }, []);

  // Fokus hanya dipindah setelah pengunjung menekan sesuatu di form ini
  useEffect(() => { if (moved.current) title.current?.focus(); }, [step, picking]);
  const go = (next: typeof step, pick = false) => { moved.current = true; setStep(next); setPicking(pick); };

  const rentOf = (typeId: number) => kos.types.find((t) => t.id === typeId)?.rent ?? 0;
  const free = allRooms(kos).filter((r) => r.vacant).sort((a, b) => a.no.localeCompare(b.no, "id", { numeric: true }));
  const chosen = free.find((r) => String(r.id) === room);

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setData({ ...data, [key]: e.target.value });
  const attrs = (id: string) => ({ id, name: id, "aria-invalid": Boolean(errors[id]), "aria-describedby": errors[id] ? `${id}-error` : undefined });

  function check(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (data.name.trim().length < 3) next.name = "Isi nama lengkap Anda.";
    if (!/^(62|0)8\d{7,11}$/.test(data.phone.replace(/\D/g, ""))) next.phone = "Isi nomor yang diawali 08 atau 62.";
    if (!data.date) next.date = "Pilih tanggal masuk.";
    else if (data.date < today()) next.date = "Tanggal sudah lewat.";
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) e.currentTarget.querySelector<HTMLElement>(`#${first}`)?.focus();
    else go("periksa");
  }

  function send() {
    start(async () => {
      try {
        const { error, token } = await createBooking({ roomId: Number(room), name: data.name, phone: data.phone, date: data.date });
        if (error || !token) return failure(error ?? "Coba lagi sebentar lagi.", "Booking belum terkirim");
        rememberBooking(token, chosen?.no ?? "");
        router.push(`/bayar/${token}`);
      } catch {
        failure("Periksa koneksi lalu coba lagi.", "Booking belum terkirim");
      }
    });
  }

  if (step === "periksa" && chosen) {
    const rent = rentOf(chosen.typeId), dp = firstPayment(rent, kos.minDp);
    const rows = [["Nama", data.name.trim()], ["Nomor WhatsApp", data.phone], ["Kamar", chosen.no], ["Tanggal masuk", longDate(data.date)], ["Harga sewa", `${rupiah(rent)} per bulan`]];
    const due = dp < rent ? [["DP, dibayar sekarang", dp], ["Pelunasan saat mulai menempati", rent - dp]] as const : [["DP, dibayar sekarang", dp]] as const;
    return (
      <div className={panel}>
        <h3 ref={title} tabIndex={-1} className="judul text-2xl outline-none sm:text-3xl">Periksa booking Anda</h3>
        <dl className="mt-2 sm:mt-4">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-5 border-b border-marun/15 py-1.5 last:border-0 sm:py-2.5"><dt className="text-marun/75">{k}</dt><dd className="min-w-0 text-right font-semibold break-words">{v}</dd></div>)}
        </dl>
        <h4 className="mt-3 font-semibold">Pembayaran dengan QRIS</h4>
        <dl className="mt-1.5 rounded-md bg-ubin px-3.5 py-1">
          {due.map(([k, v], i) => <div key={k} className={`flex justify-between gap-5 border-b border-marun/15 py-2.5 last:border-0 ${i ? "" : "font-bold"}`}><dt>{k}</dt><dd className="shrink-0 text-right tabular-nums">{rupiah(v)}</dd></div>)}
        </dl>
        <p className="mt-2 text-sm text-marun/80">Belum termasuk biaya QRIS. Totalnya tampil sebelum Anda membayar.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {active && <button type="button" disabled={pending} onClick={send} className={`${button} flex-1 px-4! bg-marun text-white hover:bg-pintu`}>{pending ? <Busy>Membuat QRIS...</Busy> : `Bayar DP ${rupiah(dp)}`}</button>}
          <button type="button" disabled={pending} onClick={() => go("isi")} className={`${button} px-4! ring-1 ring-marun/50 ring-inset hover:bg-marun hover:text-white`}>Ubah</button>
        </div>
      </div>
    );
  }

  if (!chosen || picking) {
    return (
      <div className={panel}>
        <h3 ref={title} tabIndex={-1} className="judul text-2xl outline-none sm:text-3xl">{free.length ? "Pilih kamar" : "Semua kamar terisi"}</h3>
        {saved && <p className="mt-3 rounded-md bg-lampu p-3.5">Booking kamar {saved.room} belum dibayar. <Link href={`/bayar/${saved.token}`} className="font-semibold underline underline-offset-4">Lanjutkan pembayaran</Link></p>}
        <RoomPicker kos={kos} chosen={room} onPick={(id) => { setRoom(id); moved.current = true; setPicking(false); if (!chosen) requestAnimationFrame(() => title.current?.focus()); }} />
      </div>
    );
  }

  return (
    <form noValidate onSubmit={check} className={`${panel} grid gap-3 sm:gap-4`}>
      <div className="flex items-center justify-between gap-3 border-b border-marun/20 pb-3">
        <div className="min-w-0">
          <h3 ref={title} tabIndex={-1} className="judul text-2xl outline-none">Kamar {chosen.no}</h3>
          <p className="mt-0.5">{rupiah(rentOf(chosen.typeId))} per bulan</p>
        </div>
        <button type="button" onClick={() => go("isi", true)} className="min-h-11 shrink-0 rounded-md px-4 font-semibold ring-1 ring-marun/50 ring-inset hover:bg-marun hover:text-white">Ganti kamar</button>
      </div>
      <Field id="name" label="Nama lengkap" error={errors.name}><input {...attrs("name")} autoComplete="name" maxLength={100} value={data.name} onChange={set("name")} className={input} /></Field>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Field id="phone" label="WhatsApp" error={errors.phone}><input {...attrs("phone")} type="tel" autoComplete="tel" maxLength={20} value={data.phone} onChange={set("phone")} className={input} /></Field>
        <Field id="date" label="Tanggal masuk" error={errors.date}><input {...attrs("date")} type="date" value={data.date} onChange={set("date")} className={`${input} px-2! sm:px-3.5!`} /></Field>
      </div>
      {active && <p className="rounded-md bg-lampu p-3 text-sm sm:p-3.5 sm:text-base"><strong>DP {rupiah(firstPayment(rentOf(chosen.typeId), kos.minDp))} dibayar sekarang.</strong> {firstPayment(rentOf(chosen.typeId), kos.minDp) < rentOf(chosen.typeId) && "Sisanya dilunasi saat Anda mulai menempati kamar. "}Tanpa pembayaran, kamar ini bisa diambil orang lain.</p>}
      {active
        ? <button className={`${button} mt-1 bg-marun text-white hover:bg-pintu`}>Periksa booking</button>
        : <p className="rounded-md bg-lampu p-3.5"><strong>Booking online belum dibuka.</strong> {kos.whatsapp ? <a href={`https://wa.me/${kos.whatsapp}`} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">Tanya pengelola lewat WhatsApp</a> : "Silakan hubungi pengelola."}</p>}
    </form>
  );
}
