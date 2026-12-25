import { DUE_SOON, billsOf, dueText, overdue, total, unpaid, type Bill } from "@/lib/bills";
import { longDate, rupiah } from "@/lib/kos";
import { billText, billsToAsk, waLink } from "@/lib/messages";
import { syncPending } from "@/lib/pay";
import { requireAdmin } from "@/lib/supabase";
import { waReady } from "@/lib/wa";
import Link from "next/link";
import type { ReactNode } from "react";
import { ActionForm } from "../../action-form";
import { cancelPayment, sendBill } from "../../actions";
import { payUrl, readPayments, rows } from "../../data";
import { today, type Tenant } from "../../tenant-fields";
import { Panel, Status, Title, outline, solid } from "../../ui";
import { BillList, type Entry } from "./bill-list";

type Person = Tenant & { token: string; room: string; bills: Bill[] };

const month = (key: string) => new Date(`${key}-01T00:00`).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
const Kpi = ({ label, value, note }: { label: string; value: string; note: string }) => (
  <div className="min-w-0 bg-white p-4 sm:p-5"><dt className="font-semibold text-marun/80">{label}</dt><dd><span className="judul mt-1.5 block text-2xl tabular-nums sm:text-3xl">{value}</span><span className="mt-1.5 block text-sm text-marun/80">{note}</span></dd></div>
);
/** Satu baris: siapa, tagihan yang mana, berapa, dan tombolnya */
const Row = ({ p, title, status, amount, note, children }: { p: Person; title: string; status: ReactNode; amount: number; note?: string; children?: ReactNode }) => (
  <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 lg:grid-cols-[1.2fr_1.4fr_9rem_19rem]">
    <div className="min-w-0"><p className="font-display text-lg font-bold break-words">{p.name}</p><p className="text-marun/80">Kamar {p.room}{p.left_on && ", sudah keluar"}</p></div>
    <div className="order-3 col-span-2 lg:order-none lg:col-span-1"><p className="font-semibold">{title}</p><p className="mt-1">{status}</p></div>
    <p className="text-right tabular-nums lg:text-left"><strong className="text-lg">{rupiah(amount)}</strong>{note && <span className="block text-sm text-marun/80">{note}</span>}</p>
    {children && <div className="order-4 col-span-2 flex flex-wrap gap-2 lg:order-none lg:col-span-1 lg:justify-end">{children}</div>}
  </div>
);

export default async function BillsPage({ searchParams }: { searchParams: Promise<{ penghuni?: string }> }) {
  const db = await requireAdmin();
  await syncPending(db);
  const [{ penghuni }, url, t, r, payments] = await Promise.all([searchParams, payUrl(), db.from("tenants").select("*").order("name"), db.from("rooms").select("id, number"), readPayments(db)]);
  if (!payments) return <><Title>Tagihan</Title><p className="rounded-md bg-lampu p-4"><strong>Tagihan bulanan belum aktif.</strong> Pasang migrasi 005 di Supabase dulu.</p></>;

  const now = today(), numbers = new Map(rows(r).map((x) => [x.id, x.number]));
  const everyone = rows<Tenant & { token: string }>(t).map((x): Person => ({ ...x, room: numbers.get(x.room_id) ?? "-", bills: billsOf(x, payments, now) }));
  const only = everyone.find((p) => String(p.id) === penghuni);
  const people = only ? [only] : everyone;

  const open = people.flatMap((p) => unpaid(p.bills).map((b) => ({ p, b }))).sort((x, y) => x.b.due.localeCompare(y.b.due));
  const late = open.filter((x) => x.b.left < 0), soon = open.filter((x) => x.b.left >= 0 && x.b.left <= DUE_SOON);
  const paid = people.flatMap((p) => p.bills.filter((b) => b.paid && !b.covered).map((b) => ({ p, b }))).sort((x, y) => y.b.paid!.localeCompare(x.b.paid!));
  const thisMonth = paid.filter((x) => x.b.paid!.startsWith(now.slice(0, 7)));

  const openRows = open.map(({ p, b }): Entry => {
    // Satu pesan memuat semua tunggakan, jadi tombol kirim cukup di baris pertama orang itu
    const ask = billsToAsk(p.bills), first = ask[0]?.period === b.period;
    return {
      key: `${p.id}-${b.period}`, words: `${p.name} ${p.room}`, group: b.left < 0 ? "lewat" : b.left <= DUE_SOON ? "segera" : "nanti",
      row: (
        <Row p={p} title={`Bulan ke-${b.period}, ${longDate(b.due)}`} amount={b.amount} note={b.dp ? `Dipotong DP ${rupiah(b.dp)}` : undefined}
          status={b.left <= DUE_SOON ? <Status tone={b.left < 0 ? "buruk" : "awas"}>{dueText(b.left)}</Status> : <span className="text-sm text-marun/80">{dueText(b.left)}</span>}>
          {first && (waReady
            ? <ActionForm action={sendBill} done={`Tagihan dikirim ke ${p.name}`} fields={{ id: p.id }} label="Kirim tagihan" ariaLabel={`Kirim tagihan ke ${p.name}`} button={solid} confirm="Kirim tagihan?" detail={`Pesan WhatsApp langsung dikirim ke ${p.name}, +${p.phone}${overdue(p.bills).length > 1 ? `, untuk ${overdue(p.bills).length} bulan yang menunggak` : ""}.`} />
            : <a href={waLink(p.phone, billText(p.name, p.room, ask, url(p.token)))} target="_blank" rel="noreferrer" className={solid}>Kirim tagihan</a>)}
        </Row>
      ),
    };
  });
  const paidRows = paid.map(({ p, b }): Entry => ({
    key: `${p.id}-${b.period}`, words: `${p.name} ${p.room}`, group: b.paid!.slice(0, 7),
    row: (
      <Row p={p} title={`Bulan ke-${b.period}, jatuh tempo ${longDate(b.due)}`} amount={b.amount} status={<Status tone="baik">Dibayar {longDate(b.paid!)} {b.qris ? "lewat QRIS" : "di luar situs"}</Status>}>
        {!b.qris && <ActionForm action={cancelPayment} done="Pembayaran dibatalkan" fields={{ tenant_id: p.id, period: b.period }} label="Batalkan" ariaLabel={`Batalkan pembayaran ${p.name} bulan ke-${b.period}`} button={outline} confirm="Batalkan pembayaran ini?" detail={`Tagihan ${p.name} bulan ke-${b.period} kembali menjadi belum lunas, dan setelah itu hanya bisa dilunasi lewat QRIS.`} />}
      </Row>
    ),
  }));

  return (
    <>
      <Title note="Jatuh tempo mengikuti tanggal masuk masing-masing penghuni.">{only ? `Tagihan ${only.name}` : "Tagihan"}</Title>
      {only && <p><Link href="/admin/tagihan" className={outline}>Lihat tagihan semua penghuni</Link></p>}
      <dl className="grid gap-px overflow-hidden rounded-lg border border-marun/15 bg-marun/15 sm:grid-cols-3">
        <Kpi label="Menunggak" value={rupiah(total(late.map((x) => x.b)))} note={late.length ? `${late.length} tagihan lewat jatuh tempo` : "Tidak ada tunggakan"} />
        <Kpi label={`Jatuh tempo ${DUE_SOON} hari ini`} value={rupiah(total(soon.map((x) => x.b)))} note={`${soon.length} tagihan`} />
        <Kpi label="Diterima bulan ini" value={rupiah(total(thisMonth.map((x) => x.b)))} note={`${thisMonth.length} pembayaran sewa, belum termasuk DP`} />
      </dl>
      <Panel title="Belum dibayar"><BillList key={`a${penghuni}`} entries={openRows} label="tagihan" empty="Semua tagihan sudah lunas." groups={[["", "Semua tagihan"], ["lewat", "Lewat jatuh tempo"], ["segera", `Jatuh tempo ${DUE_SOON} hari ini`], ["nanti", "Belum jatuh tempo"]]} /></Panel>
      <Panel title="Riwayat pembayaran"><BillList key={`b${penghuni}`} entries={paidRows} label="riwayat" empty="Belum ada pembayaran sewa." groups={[["", "Semua bulan"], ...[...new Set(paidRows.map((e) => e.group))].map((k): [string, string] => [k, month(k)])]} /></Panel>
    </>
  );
}
