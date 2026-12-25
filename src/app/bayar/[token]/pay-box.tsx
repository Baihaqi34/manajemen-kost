"use client";

import { rupiah } from "@/lib/kos";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition, type ReactNode } from "react";
import { checkPayment, makeQris, simulatePayment } from "../../actions";
import { failure } from "../../alert";
import { Busy } from "../../busy";
import { forgetBooking } from "../../pending-booking";

const button = "mt-3 flex min-h-12 w-full items-center justify-center rounded-md px-2 font-bold transition-colors disabled:cursor-wait disabled:opacity-60";
const solid = `${button} bg-marun text-white hover:bg-pintu`;
const outline = `${button} ring-1 ring-marun/50 ring-inset hover:bg-ubin`;
const OFFLINE = "Periksa koneksi lalu coba lagi.";

export function MakeQris({ token }: { token: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const make = () => start(async () => {
    try {
      const { error } = await makeQris(token);
      if (error) failure(error, "QRIS belum dibuat");
      router.refresh();
    } catch { failure(OFFLINE, "QRIS belum dibuat"); }
  });
  return <button type="button" disabled={pending} onClick={make} className={solid}>{pending ? <Busy>Membuat QRIS...</Busy> : "Bayar dengan QRIS"}</button>;
}

/** Menampilkan QRIS dan menunggu pembayarannya tercatat. */
export function Waiting({ token, heading, src, amount, expires, sandbox, children }: { token: string; heading: string; src: string; amount: number; expires: string; sandbox: boolean; children: ReactNode }) {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.floor((Date.parse(expires) - Date.now()) / 1000)));
    tick();
    const clock = setInterval(tick, 1000);
    return () => clearInterval(clock);
  }, [expires]);

  // Alamatnya berganti supaya bukti lunas tidak langsung tertutup tagihan bulan berikutnya
  const done = useCallback(() => { router.replace(`/bayar/${token}?lunas=1`); router.refresh(); }, [router, token]);

  const over = left === 0;
  useEffect(() => {
    if (over) { router.refresh(); return; }
    let busy = false;
    const poll = setInterval(async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const { status } = await checkPayment(token, false);
        if (status && status !== "pending") {
          clearInterval(poll);
          if (status === "succeeded") done(); else router.refresh();
        }
      } catch {} finally { busy = false; }
    }, 5000);
    return () => clearInterval(poll);
  }, [over, token, router, done]);

  const ask = () => start(async () => {
    try {
      const { error, status } = await checkPayment(token, true);
      if (error) failure(error);
      else if (status === "succeeded") done();
      else if (status === "pending") failure("Biasanya hanya beberapa detik setelah Anda membayar. Tunggu sebentar lalu cek lagi.", "Pembayaran belum masuk");
      else router.refresh();
    } catch { failure(OFFLINE); }
  });
  const fake = () => start(async () => {
    try {
      const { error } = await simulatePayment(token);
      if (error) failure(error); else done();
    } catch { failure(OFFLINE); }
  });

  return (
    <div className="grid md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-x-10">
      <div className="md:col-start-2 md:self-end">
        <h1 className="judul text-xl sm:text-3xl">{heading}</h1>
        <div className="mt-1.5 flex flex-wrap items-end justify-between gap-x-4 sm:mt-3">
          <p className="judul text-3xl tabular-nums sm:text-4xl">{rupiah(amount)}</p>
          <p role="timer" className="font-semibold tabular-nums">{left === null ? "" : `Berlaku ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</p>
        </div>
      </div>
      <div className="md:col-start-1 md:row-span-2 md:row-start-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`Kode QRIS untuk membayar ${rupiah(amount)}`} width={640} height={640} className={`mx-auto mt-2.5 h-auto w-[clamp(9.5rem,100svh-31rem,62vw)] rounded-md ring-1 ring-marun/20 md:mt-0 md:w-[min(20rem,54svh)] ${over ? "opacity-20" : ""}`} />
        <p className="mx-auto mt-1.5 max-w-80 text-center text-xs text-marun/80 sm:text-sm">Pindai dengan aplikasi bank atau e-wallet.<span className="max-md:[@media(max-height:640px)]:hidden"> Halaman ini berubah sendiri setelah dibayar.</span></p>
      </div>
      <div className="md:col-start-2 md:self-start">
        {children}
        <div className="flex gap-2 md:block">
        <button type="button" disabled={pending} onClick={ask} className={solid}>{pending ? <Busy>Mengecek...</Busy> : "Cek pembayaran"}</button>
        {sandbox && <button type="button" disabled={pending} onClick={fake} className="mt-3 min-h-11 w-full rounded-md bg-lampu px-3 text-sm font-bold md:mt-2 transition-colors hover:bg-ubin disabled:cursor-wait disabled:opacity-60">Mode uji: anggap lunas</button>}
        </div>
      </div>
    </div>
  );
}

/** Booking ini sudah selesai, jadi landing page tidak perlu menawarkannya lagi. */
export function ForgetBooking() {
  useEffect(forgetBooking, []);
  return null;
}
