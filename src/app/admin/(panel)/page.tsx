import { DUE_SOON, billsOf, dueText, overdue, total, unpaid as unpaidOf } from "@/lib/bills";
import { billText, waLink } from "@/lib/messages";
import { addMonths, daysBetween, longDate, rupiah } from "@/lib/kos";
import { syncPending } from "@/lib/pay";
import { requireAdmin } from "@/lib/supabase";
import { waReady } from "@/lib/wa";
import Link from "next/link";
import type { ReactNode } from "react";
import { LinkSpinner } from "../../busy";
import { ActionForm } from "../action-form";
import { sendBill } from "../actions";
import { payUrl, readPayments, rows, structure } from "../data";
import { today } from "../tenant-fields";
import { Panel, Status, Title, outline, type Tone } from "../ui";

/** Sewa yang berakhir dalam rentang hari ini dianggap perlu ditanyakan perpanjangannya */
const SOON = 30;
const SHOWN = 8;
/** Lebih dari ini, kamar diringkas per gedung supaya tetap terbaca */
const MAP_LIMIT = 60;

type Task = { key: string; tone: Tone; status: string; name: string; detail: string; href: string; action: string; bill?: { id: number; phone: string } };

const link = "font-semibold text-pintu underline underline-offset-4";

const Kpi = ({ label, value, note, wide, children }: { label: string; value: ReactNode; note: string; wide?: boolean; children?: ReactNode }) => (
  <div className={`min-w-0 bg-white p-4 sm:p-6 ${wide ? "col-span-2 sm:col-span-1" : ""}`}>
    <dt className="font-semibold text-marun/80">{label}</dt>
    <dd>
      <span className="judul mt-2 block text-3xl tabular-nums xl:text-4xl">{value}</span>
      {children}
      <span className="mt-2 block text-sm text-marun/80">{note}</span>
    </dd>
  </div>
);
const Bar = ({ part, total }: { part: number; total: number }) => (
  <span aria-hidden className="block h-2.5 overflow-hidden rounded-full bg-ubin ring-1 ring-pintu/50 ring-inset"><span className="block h-full bg-pintu" style={{ width: `${total ? (part / total) * 100 : 0}%` }} /></span>
);

export default async function SummaryPage() {
  const db = await requireAdmin();
  await syncPending(db);
  const url = await payUrl();
  const [b, t, { buildings, floors, rooms, types }, payments] = await Promise.all([
    db.from("bookings").select("*").eq("status", "baru").order("dp_date").order("created_at", { ascending: false }).limit(100),
    db.from("tenants").select("*").is("left_on", null),
    structure(db),
    readPayments(db),
  ]);
  const bookings = rows(b), now = today();
  const room = (id: number) => rooms.find((r) => r.id === id);
  const taken = rooms.filter((r) => !r.vacant);
  const rentOf = (list: typeof rooms) => list.reduce((sum, r) => sum + (types.find((x) => x.id === r.room_type_id)?.rent ?? 0), 0);

  const ready = bookings.filter((x) => x.dp_amount && room(x.room_id)?.vacant);
  const unpaid = bookings.filter((x) => !ready.includes(x));
  const tenants = rows(t);
  // Penghuni bulanan tanpa lama sewa tidak punya tanggal berakhir
  const leases = tenants.filter((x) => x.months).map((x) => { const end = addMonths(x.start_date, x.months); return { ...x, end, left: daysBetween(now, end) }; }).sort((x, y) => x.left - y.left);
  const late = leases.filter((x) => x.left < 0), soon = leases.filter((x) => x.left >= 0 && x.left <= SOON);

  const lease = (x: (typeof leases)[number], tone: Tone): Task => ({
    key: `s${x.id}`, tone, name: x.name, href: `https://wa.me/${x.phone}`, action: "Hubungi",
    status: x.left < 0 ? `Sewa lewat ${-x.left} hari` : x.left === 0 ? "Berakhir hari ini" : `Berakhir ${x.left} hari lagi`,
    detail: `Kamar ${room(x.room_id)?.number}, sewa sampai ${longDate(x.end)}`,
  });
  const owing = payments ? tenants.map((x) => { const open = unpaidOf(billsOf(x, payments, now)); return { ...x, late: overdue(open), next: open[0] }; }) : [];
  const lateBills = owing.flatMap((x) => x.late);
  const received = (payments ?? []).filter((x) => x.paid_on.slice(0, 7) === now.slice(0, 7)).reduce((sum, x) => sum + x.amount, 0);
  const tasks: Task[] = [
    ...ready.map((x): Task => ({ key: `b${x.id}`, tone: "baik", status: "Siap disetujui", name: x.name, detail: `Kamar ${room(x.room_id)?.number}, dibayar ${rupiah(x.dp_amount)}`, href: "/admin/booking", action: "Buka booking" })),
    ...owing.filter((x) => x.late.length).map((x): Task => ({ key: `t${x.id}`, tone: "buruk", status: `Menunggak ${x.late.length} bulan`, name: x.name, detail: `Kamar ${room(x.room_id)?.number}, ${rupiah(total(x.late))} sejak ${longDate(x.late[0].due)}`, href: waLink(x.phone, billText(x.name, room(x.room_id)?.number, x.late, url(x.token))), action: "Tagih", bill: x })),
    ...late.map((x) => lease(x, "buruk")),
    ...owing.filter((x) => !x.late.length && x.next && x.next.left <= DUE_SOON).map((x): Task => ({ key: `t${x.id}`, tone: "awas", status: dueText(x.next.left), name: x.name, detail: `Kamar ${room(x.room_id)?.number}, tagihan ${rupiah(x.next.amount)}`, href: waLink(x.phone, billText(x.name, room(x.room_id)?.number, [x.next], url(x.token))), action: "Tagih", bill: x })),
    ...soon.map((x) => lease(x, "awas")),
  ];
  const time = new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const percent = rooms.length ? Math.round((taken.length / rooms.length) * 100) : 0;

  return (
    <>
      <Title note={`Data per ${time} WIB.`}>Ringkasan</Title>

      <dl className="grid gap-px overflow-hidden rounded-lg border border-marun/15 bg-marun/15 grid-cols-2 xl:grid-cols-[1.35fr_1fr_1fr_1.35fr]">
        <Kpi wide label="Kamar terisi" value={<>{taken.length} <span className="text-xl text-marun/80">dari {rooms.length}</span></>} note={`${percent}% terisi, ${rooms.length - taken.length} kamar kosong`}>
          <span className="mt-3 block"><Bar part={taken.length} total={rooms.length} /></span>
        </Kpi>
        <Kpi label="Booking menunggu" value={bookings.length} note={bookings.length ? `${ready.length} siap disetujui, ${unpaid.length} belum dibayar` : "Tidak ada booking baru"} />
        <Kpi label="Sewa perlu diperpanjang" value={late.length + soon.length} note={`${late.length} sudah lewat, ${soon.length} dalam ${SOON} hari`} />
        {payments
          ? <Kpi wide label="Tagihan menunggak" value={rupiah(total(lateBills))} note={`${lateBills.length} tagihan lewat jatuh tempo. Diterima bulan ini ${rupiah(received)}`} />
          : <Kpi wide label="Perkiraan sewa per bulan" value={rupiah(rentOf(taken))} note={`Dari harga kamar terisi. Jika penuh ${rupiah(rentOf(rooms))}`} />}
      </dl>

      <div className="grid items-start gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Panel title="Perlu ditangani" note="Booking yang sudah dibayar, tagihan yang jatuh tempo, dan sewa yang hampir habis.">
          {tasks.length === 0 && <p className="border-t border-marun/15 pt-4">Tidak ada yang perlu ditangani sekarang.</p>}
          <ul>
            {tasks.slice(0, SHOWN).map((x) => (
              <li key={x.key} className="flex flex-wrap items-center justify-between gap-3 border-t border-marun/15 py-3.5 last:pb-0">
                <div className="min-w-0 flex-1 basis-52">
                  <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><strong className="min-w-0 font-display text-lg break-words">{x.name}</strong><Status tone={x.tone}>{x.status}</Status></p>
                  <p className="mt-0.5 text-marun/80">{x.detail}</p>
                </div>
                {waReady && x.bill
                  ? <ActionForm action={sendBill} done={`Tagihan dikirim ke ${x.name}`} fields={{ id: x.bill.id }} label={x.action} ariaLabel={`Kirim tagihan ke ${x.name}`} button={outline} confirm="Kirim tagihan?" detail={`Pesan WhatsApp langsung dikirim ke ${x.name}, +${x.bill.phone}.`} />
                  : x.href.startsWith("http")
                  ? <a href={x.href} target="_blank" rel="noreferrer" aria-label={`Hubungi ${x.name} lewat WhatsApp`} className={outline}>{x.action}</a>
                  : <Link href={x.href} className={outline}>{x.action}<span className="sr-only"> {x.name}</span></Link>}
              </li>
            ))}
          </ul>
          {tasks.length > SHOWN && <p className="mt-4 border-t border-marun/15 pt-4">{tasks.length - SHOWN} lainnya ada di halaman <Link href="/admin/booking" className={link}>Booking</Link>, <Link href="/admin/tagihan" className={link}>Tagihan</Link>, dan <Link href="/admin/penghuni" className={link}>Penghuni</Link>.</p>}
        </Panel>

        <div className="grid min-w-0 gap-5">
          <Panel title="Isi gedung" aside={<Link href="/admin/kamar" className={`inline-flex min-h-8 items-center ${link}`}><LinkSpinner className="mr-2" />Atur kamar</Link>}>
            {rooms.length === 0 && <p className="text-marun/80">Belum ada kamar. Tambahkan di halaman Kamar dan lantai.</p>}
            {rooms.length > MAP_LIMIT ? (
              <ul className="grid gap-4">
                {buildings.map((x) => {
                  const own = rooms.filter((r) => floors.some((f) => f.id === r.floor_id && f.building_id === x.id)), full = own.filter((r) => !r.vacant).length;
                  return <li key={x.id}><p className="mb-1.5 flex justify-between gap-3"><strong className="truncate">{x.name}</strong><span className="shrink-0 tabular-nums">{full} dari {own.length} terisi</span></p><Bar part={full} total={own.length} /></li>;
                })}
              </ul>
            ) : rooms.length > 0 && (
              <>
                <div className="grid gap-5">
                  {buildings.map((x) => (
                    <div key={x.id}>
                      {buildings.length > 1 && <h3 className="mb-2 font-semibold">{x.name}</h3>}
                      <ul className="grid gap-2">
                        {floors.filter((f) => f.building_id === x.id).reverse().map((f) => (
                          <li key={f.id} className="grid grid-cols-[3.9rem_1fr] items-start gap-1.5">
                            <span className="pt-1.5 text-sm text-marun/80">Lantai {f.level}</span>
                            <ul className="flex flex-wrap gap-1 sm:gap-1.5">
                              {rooms.filter((r) => r.floor_id === f.id).map((r) => <li key={r.id} className={`grid h-9 min-w-9 place-items-center rounded border-2 px-1 text-sm sm:min-w-11 sm:px-1.5 font-semibold tabular-nums ${r.vacant ? "border-dashed border-pintu/70 bg-white text-pintu" : "border-bayang bg-tembok"}`}><span>{r.number}<span className="sr-only">, {r.vacant ? "kosong" : "terisi"}</span></span></li>)}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <p aria-hidden className="mt-4 flex gap-5 text-sm"><span className="flex items-center gap-2"><span className="size-4 rounded-sm border-2 border-bayang bg-tembok" />Terisi</span><span className="flex items-center gap-2"><span className="size-4 rounded-sm border-2 border-dashed border-pintu/70" />Kosong</span></p>
              </>
            )}
          </Panel>

          <Panel title="Kamar kosong per tipe">
            {types.length === 0 && <p className="text-marun/80">Belum ada tipe kamar.</p>}
            <ul className="grid gap-4">
              {types.map((x) => {
                const own = rooms.filter((r) => r.room_type_id === x.id), empty = own.filter((r) => r.vacant).length;
                return (
                  <li key={x.id}>
                    <p className="mb-1.5 flex flex-wrap justify-between gap-x-3"><span><strong>{x.name}</strong>, {rupiah(x.rent)}</span><span className="tabular-nums">{own.length ? `${empty} dari ${own.length} kosong` : "Belum ada kamar"}</span></p>
                    <Bar part={empty} total={own.length} />
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
