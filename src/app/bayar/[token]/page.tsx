import { billsOf, unpaid } from "@/lib/bills";
import { longDate, rupiah } from "@/lib/kos";
import { isToken, payReady, readInfo, sandbox, sync, type Info } from "@/lib/pay";
import { getKos } from "@/lib/supabase";
import { faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import type { ReactNode } from "react";
import { today } from "../../admin/tenant-fields";
import { Brand } from "../../brand";
import { ForgetBooking, MakeQris, Waiting } from "./pay-box";

export const metadata: Metadata = { title: "Pembayaran", robots: { index: false }, referrer: "no-referrer" };

type Row = [string, string];
/** Lebih jauh dari ini, tautannya menampilkan bukti lunas dan bukan tagihan berikutnya. Sama dengan pengingat paling awal. */
const NEXT_BILL = 14;

const Card = ({ wide, children }: { wide?: boolean; children: ReactNode }) => <div className={`w-full rounded-md bg-white p-4 sm:p-8 ${wide ? "max-w-md md:max-w-3xl" : "max-w-md"}`}>{children}</div>;
const Rows = ({ list }: { list: Row[] }) => (
  <dl className="mt-2 text-sm sm:mt-3 sm:text-base">{list.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-marun/15 py-1.5 last:border-0 sm:py-2 [@media(max-height:700px)]:py-1"><dt className="text-marun/80">{k}</dt><dd className="min-w-0 text-right font-semibold break-words">{v}</dd></div>)}</dl>
);
/** Centang yang tergambar sendiri saat pembayaran diterima */
const Check = () => (
  <svg viewBox="0 0 80 80" aria-hidden className="centang size-18 sm:size-22">
    <circle cx="40" cy="40" r="36" fill="var(--color-ubin)" stroke="var(--color-pintu)" strokeWidth="5" pathLength="1" />
    <path d="M24 41l11 11 21-23" fill="none" stroke="var(--color-pintu)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
  </svg>
);
const Result = ({ bad, title, children }: { bad?: boolean; title: string; children: ReactNode }) => (
  <Card>
    {bad ? <FontAwesomeIcon icon={faTriangleExclamation} className="text-5xl text-telat" /> : <Check />}
    <h1 className="judul mt-4 text-3xl">{title}</h1>
    <div className="mt-2.5 sm:text-lg">{children}</div>
  </Card>
);

async function content(token: string, info: Info, whatsapp: string, view: { paid: boolean; pay: boolean }) {
  const c = info.charge;
  const live = c?.status === "pending" && c.qr && Date.parse(c.expires_at) > Date.now() ? c : null;
  const pay = async (list: Row[], amount: number, heading: string, note: string, kind: string) => {
    if (live?.qr) {
      const fee = (live.payable ?? live.amount) - live.amount;
      return (
        <Card wide>
          <Waiting token={token} heading={heading} src={await QRCode.toDataURL(live.qr, { margin: 1, width: 640 })} amount={live.payable ?? live.amount} expires={live.expires_at} sandbox={sandbox}>
            <Rows list={[...(fee > 0 ? [[kind, rupiah(live.amount)], ["Biaya QRIS", rupiah(fee)]] as Row[] : []), ...list.filter(([k]) => k !== "Tanggal masuk"), ["Kamar tersedia per", longDate(live.service_date)]]} />
          </Waiting>
        </Card>
      );
    }
    return (
      <Card>
        <h1 className="judul text-2xl sm:text-3xl">{heading}</h1>
        <p className="judul mt-3 text-4xl tabular-nums">{rupiah(amount)}</p>
        <Rows list={list} />
        <p className="mt-3 rounded-md bg-lampu p-3 text-sm sm:text-base">{note}</p>
        <p className="mt-2 text-sm text-marun/80">Belum termasuk biaya QRIS. Totalnya tampil bersama kode QRIS.</p>
        <MakeQris token={token} />
      </Card>
    );
  };

  if (info.kind === "booking") {
    if (c?.problem) return <Result bad title="Uang Anda akan dikembalikan"><p>{c.problem} Pembayaran {rupiah(c.payable ?? c.amount)} sudah kami terima, dan pengelola akan mengembalikannya.</p>{whatsapp && <p className="mt-3"><a href={`https://wa.me/${whatsapp}`} className="font-semibold text-pintu underline underline-offset-4">Hubungi pengelola</a></p>}</Result>;
    if (info.status === "ditolak") return <Result bad title="Booking ditolak"><p>Pengelola menolak booking kamar {info.room}. Silakan pilih kamar lain.</p></Result>;
    if (info.paid) return (
      <Result title={info.status === "disetujui" ? "Kamar ini milik Anda" : "Pembayaran diterima"}>
        <ForgetBooking />
        <p>{info.status === "disetujui" ? `Booking kamar ${info.room} sudah disetujui.` : `Kamar ${info.room} sudah ditahan untuk Anda. Pengelola akan mengonfirmasi lewat WhatsApp.`}</p>
        <Rows list={[["Dibayar", rupiah(info.paid)], ["Pelunasan saat menempati", rupiah(Math.max(info.rent - info.paid, 0))], ["Tanggal masuk", longDate(info.start_date)]]} />
      </Result>
    );
    if (info.blocked) return <Result bad title="Kamar sudah diambil"><ForgetBooking /><p>Kamar {info.room} sudah atau sedang dibayar orang lain. Silakan pilih kamar lain.</p></Result>;
    const rest = info.rent - info.amount;
    return pay([["Tanggal masuk", longDate(info.start_date)], ["Pelunasan saat menempati", rest > 0 ? rupiah(rest) : "Lunas"]], info.amount, `DP kamar ${info.room}`, "Kamar ditahan 15 menit sejak QRIS dibuat. Setelah itu orang lain bisa memesannya.", "DP");
  }

  const bills = billsOf(info.tenant, info.payments, today()), open = unpaid(bills), next = open.at(0), last = bills.findLast((b) => b.paid);
  const late = open.filter((b) => b.left < 0).length;
  if (c?.problem && view.paid) return <Result bad title="Uang Anda akan dikembalikan"><p>{c.problem} Pembayaran {rupiah(c.payable ?? c.amount)} akan dikembalikan pengelola.</p></Result>;
  if (!live && (!next || (!view.pay && last && (next.left > NEXT_BILL || (view.paid && c?.status === "succeeded"))))) {
    const done = c?.status === "succeeded" ? (bills.find((b) => b.period === c.period) ?? last) : last;
    return (
      <Result title={view.paid && c?.status === "succeeded" ? "Pembayaran diterima" : "Tagihan sudah lunas"}>
        <p>Terima kasih, {info.name}.{late > 0 && ` Masih ada ${late} tagihan yang lewat jatuh tempo.`}</p>
        <Rows list={[["Kamar", info.room], ...(done ? [["Tagihan", `Bulan ke-${done.period}`], [done.covered ? "Lunas dari DP" : "Dibayar", rupiah(done.covered ? done.dp : c?.period === done.period && c.payable ? c.payable : done.amount)]] as Row[] : []), ...(next ? [["Tagihan berikutnya", longDate(next.due)]] as Row[] : [])]} />
        {next && <Link href={`/bayar/${token}?bayar=1`} className={`mt-4 flex min-h-12 items-center justify-center rounded-md px-5 text-base font-bold transition-colors ${late ? "bg-marun text-white hover:bg-pintu" : "ring-1 ring-marun/50 ring-inset hover:bg-ubin"}`}>Bayar bulan ke-{next.period}{late ? "" : " lebih awal"}</Link>}
      </Result>
    );
  }
  const shown = (live && bills.find((b) => b.period === live.period)) || next;
  if (!shown) notFound();
  return pay([["Nama", info.name], ["Jatuh tempo", longDate(shown.due)], ...(shown.dp ? [["Sudah dipotong DP", rupiah(shown.dp)] as Row] : [])], shown.amount, `Sewa kamar ${info.room} bulan ke-${shown.period}`,
    late > 1 ? `Ada ${late} tagihan yang lewat jatuh tempo. Tagihan dibayar satu per satu dari yang paling lama.` : "Tautan ini tetap berlaku sampai tagihannya dibayar. Kode QRIS berlaku 60 menit, dan bisa dibuat lagi di sini.", "Sewa");
}

export default async function PayPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ lunas?: string; bayar?: string }> }) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  if (!payReady || !isToken(token)) notFound();
  let info = await readInfo(token), justPaid = false;
  if (!info) notFound();
  if (info.charge?.status === "pending") {
    await sync(info.charge);
    info = (await readInfo(token)) ?? info;
    justPaid = info.charge?.status === "succeeded";
  }
  const kos = await getKos();

  return (
    <div className="flex min-h-svh flex-col bg-tembok">
      <header className="bg-malam px-4 py-1 text-white sm:py-2"><div className="mx-auto max-w-3xl"><Brand name={kos.name} /></div></header>
      <main className="grid flex-1 place-items-center px-3 py-3 sm:px-6 sm:py-6">{await content(token, info, kos.whatsapp, { paid: justPaid || query.lunas === "1", pay: !justPaid && query.bayar === "1" })}</main>
    </div>
  );
}
