import { faCommentDots, faPen, faPlus, faReceipt } from "@fortawesome/free-solid-svg-icons";
import { DUE_SOON, billsOf, dueText, overdue, total, unpaid } from "@/lib/bills";
import { addMonths, daysBetween, longDate, rupiah } from "@/lib/kos";
import { syncPending } from "@/lib/pay";
import { requireAdmin } from "@/lib/supabase";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { LinkIcon } from "../../../busy";
import { ActionForm } from "../../action-form";
import { addTenant, deleteTenant, editTenant } from "../../actions";
import { readPayments, rows, structure } from "../../data";
import { LeaveButton } from "../../leave-button";
import { TenantFields, today, type Tenant } from "../../tenant-fields";
import { Field, Fold, Panel, Status, Title, danger, input, outline, solid } from "../../ui";
import { TenantList, type Entry } from "./tenant-list";

const shortDate = (d: string) => new Date(`${d}T00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

type Rooms = Awaited<ReturnType<typeof structure>>["rooms"];

const RoomSelect = ({ rooms, value }: { rooms: Rooms; value?: number }) => (
  <Field label="Kamar">
    <select name="room_id" required defaultValue={value ?? ""} className={input}>
      <option value="" disabled>Pilih kamar</option>
      {rooms.map((r) => <option key={r.id} value={r.id}>{r.number}, {r.building}{r.vacant ? "" : " (terisi)"}</option>)}
    </select>
  </Field>
);

export default async function TenantsPage() {
  const db = await requireAdmin();
  await syncPending(db);
  const [a, p, { rooms }, payments] = await Promise.all([
    db.from("tenants").select("*").is("left_on", null).order("name"),
    db.from("tenants").select("*").not("left_on", "is", null).order("left_on", { ascending: false }).limit(50),
    structure(db),
    readPayments(db),
  ]);
  const active = rows<Tenant>(a), past = rows<Tenant>(p);
  const no = (id: number) => rooms.find((r) => r.id === id)?.number;
  const now = today();
  const grid = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

  const entries = active.map((t): Entry => {
    const end = t.months ? addMonths(t.start_date, t.months) : null, left = end ? daysBetween(now, end) : Infinity, room = no(t.room_id);
    const bills = payments ? billsOf(t, payments, now) : [], late = overdue(bills), next = unpaid(bills)[0];
    const status = left < 0 ? "lewat" : left <= 30 ? "segera" : "aman";
    return {
      id: t.id, name: t.name, room: room ?? "", end: end ?? "9999", status, owes: late.length > 0, words: `${t.name} ${room} ${t.phone} 0${t.phone.slice(2)}`,
      row: (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          <div className="grid min-w-0 flex-1 basis-full grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 lg:basis-96 lg:grid-cols-[4.25rem_minmax(0,1.15fr)_minmax(0,1fr)]">
            {/* Papan nomor kamar, warnanya sama dengan kamar terisi di gedung */}
            <p className="grid min-h-17 content-center rounded-md bg-tembok px-1 text-center"><span className="text-xs">Kamar</span><strong className={`judul tabular-nums break-words ${(room ?? "").length > 4 ? "text-base" : "text-2xl"}`}>{room}</strong></p>
            <div className="min-w-0">
              <p className="font-display text-xl leading-tight font-bold break-words">{t.name}</p>
              <a href={`https://wa.me/${t.phone}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${t.name}, +${t.phone}`} className="inline-flex items-center gap-1.5 py-1 font-semibold text-pintu underline-offset-4 hover:underline"><FontAwesomeIcon icon={faCommentDots} />+{t.phone}</a>
              <p className="text-sm text-marun/80">{end ? `${shortDate(t.start_date)} sampai ${shortDate(end)}` : `Bulanan, sejak ${shortDate(t.start_date)}`}</p>
              {t.leave_on && <p className="mt-1.5"><Status tone="awas">Keluar {shortDate(t.leave_on)}</Status></p>}
              {status !== "aman" && !t.leave_on && <p className="mt-1.5"><Status tone={left < 0 ? "buruk" : "awas"}>{left < 0 ? `Sewa lewat ${-left} hari` : left === 0 ? "Sewa berakhir hari ini" : `Sewa berakhir ${left} hari lagi`}</Status></p>}
              {t.note && <p className="mt-1 text-sm break-words text-marun/80">Catatan: {t.note}</p>}
            </div>
            {payments && (
              <div className="col-span-2 min-w-0 rounded-md bg-kertas px-3.5 py-2.5 lg:col-span-1 lg:bg-transparent lg:p-0">
                {next ? (
                  <>
                    <p className="text-sm text-marun/80">{late.length > 1 ? `Menunggak ${late.length} bulan` : late.length ? "Menunggak" : "Tagihan berikutnya"}</p>
                    <p className="font-display text-xl font-bold tabular-nums">{rupiah(late.length ? total(late) : next.amount)}</p>
                    <p className="mt-0.5">{next.left <= DUE_SOON ? <Status tone={next.left < 0 ? "buruk" : "awas"}>{dueText(next.left)}</Status> : <span className="text-sm text-marun/80">Jatuh tempo {shortDate(next.due)}</span>}</p>
                  </>
                ) : <Status tone="baik">Semua tagihan lunas</Status>}
              </div>
            )}
          </div>
          {payments && <Link href={`/admin/tagihan?penghuni=${t.id}`} className={`${solid} max-sm:w-full`}><LinkIcon><FontAwesomeIcon icon={faReceipt} /></LinkIcon>Tagihan<span className="sr-only"> {t.name}</span></Link>}
          <Fold label="Ubah" about={` data ${t.name}`} icon={faPen} className="open:order-last open:basis-full">
            <ActionForm key={JSON.stringify(t)} action={editTenant} done={`Data ${t.name} disimpan`} fields={{ id: t.id }} label="Simpan perubahan" button={solid} className={grid}><TenantFields t={t} room={<RoomSelect rooms={rooms} value={t.room_id} />} /></ActionForm>
          </Fold>
          <LeaveButton t={t} room={room} now={now} />
        </div>
      ),
    };
  });

  return (
    <>
      <Title note="Kamar otomatis terisi saat penghuni dicatat, dan kosong lagi saat penghuni terakhirnya keluar.">Penghuni</Title>
      {!payments && <p className="rounded-md bg-lampu p-4"><strong>Tagihan bulanan belum aktif.</strong> Pasang migrasi 005 di Supabase dulu.</p>}
      <Fold label="Tambah penghuni" icon={faPlus} primary><ActionForm action={addTenant} done="Penghuni ditambahkan" label="Simpan penghuni" button={solid} reset className={grid}><TenantFields room={<RoomSelect rooms={rooms} />} /></ActionForm></Fold>

      <Panel title={`${active.length} orang tinggal di sini`}>
        {active.length ? <TenantList entries={entries} /> : <p className="text-marun/80">Belum ada penghuni. Tambahkan di atas, atau setujui booking yang masuk.</p>}
      </Panel>

      {past.length > 0 && (
        <Panel title="Sudah keluar" note="50 orang terakhir.">
          <ul>
            {past.map((t) => {
              const owed = payments ? unpaid(billsOf(t, payments, now)) : [];
              return (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-marun/15 py-3 last:pb-0">
                <span className="min-w-0 break-words"><strong>{t.name}</strong>, kamar {no(t.room_id)}, keluar {longDate(t.left_on!)}{owed.length > 0 && <span className="ml-2"><Status tone="buruk">Belum bayar {rupiah(total(owed))}</Status></span>}</span>
                {owed.length > 0 && <Link href={`/admin/tagihan?penghuni=${t.id}`} className={outline}>Tagihan<span className="sr-only"> {t.name}</span></Link>}
                <ActionForm action={deleteTenant} done={`Data ${t.name} dihapus`} fields={{ id: t.id }} label="Hapus data" ariaLabel={`Hapus data ${t.name}`} button={danger} confirm={`Hapus data ${t.name}?`} detail="Data dan riwayat pembayarannya hilang selamanya dan tidak bisa dikembalikan." />
              </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </>
  );
}
