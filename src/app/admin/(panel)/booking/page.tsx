import { bookingText, waLink } from "@/lib/messages";
import { longDate, rupiah } from "@/lib/kos";
import { syncPending } from "@/lib/pay";
import { requireAdmin } from "@/lib/supabase";
import { waReady } from "@/lib/wa";
import { ActionForm } from "../../action-form";
import { answerBooking, markRefunded, sendBookingLink } from "../../actions";
import { payUrl, rows } from "../../data";
import { Panel, Status, Title, outline, solid } from "../../ui";

export default async function BookingPage() {
  const db = await requireAdmin();
  await syncPending(db);
  const url = await payUrl();
  const [w, a, r, k, x] = await Promise.all([
    db.from("bookings").select("*").eq("status", "baru").order("dp_date").order("created_at", { ascending: false }).limit(100),
    db.from("bookings").select("*").neq("status", "baru").order("created_at", { ascending: false }).limit(20),
    db.from("rooms").select("id, number, vacant"),
    db.from("kos").select("*"),
    db.from("charges").select("*").not("problem", "is", null).is("refunded_on", null).order("created_at"),
  ]);
  const waiting = rows(w), answered = rows(a), rooms = rows(r);
  const refunds = rows(x);
  const owners = refunds.length ? await Promise.all([
    db.from("bookings").select("id, name, phone, room_id"),
    db.from("tenants").select("id, name, phone, room_id"),
  ]).then(([p, q]) => ({ bookings: rows(p), tenants: rows(q) })) : { bookings: [], tenants: [] };
  const minDp: number = rows(k)[0]?.min_dp ?? 0;
  const room = (id: number) => rooms.find((x) => x.id === id);
  const ready = waiting.filter((b) => b.dp_amount && room(b.room_id)?.vacant);
  const now = Date.now();
  const rest = waiting.filter((b) => !ready.includes(b));

  const row = (b: (typeof waiting)[number]) => {
    const r = room(b.room_id);
    const paid = Boolean(b.dp_amount);
    const holder = waiting.find((x) => x.id !== b.id && x.room_id === b.room_id && x.dp_amount);
    const paying = !paid && b.hold_until && Date.parse(b.hold_until) > now;
    return (
      <li key={b.id} className="grid gap-4 border-t border-marun/15 py-5 last:pb-0 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.6fr] xl:items-center">
        <div className="min-w-0">
          <p className="font-display text-xl font-bold break-words">{b.name}</p>
          <a href={`https://wa.me/${b.phone}`} target="_blank" rel="noreferrer" className="inline-block py-1.5 text-pintu underline underline-offset-4">+{b.phone}</a>
        </div>
        <div>
          <p className="font-semibold">Kamar {r?.number}</p>
          <p className="text-marun/80">Masuk {longDate(b.start_date)}{b.months && `, ${b.months} bulan`}</p>
          <p className="text-marun/80">{rupiah(b.rent)} per bulan</p>
        </div>
        <div className="grid gap-3 md:col-span-2 xl:col-span-1">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            {paid ? <><Status tone="baik">{b.dp_amount >= b.rent ? "Lunas sebulan" : "DP"} {rupiah(b.dp_amount)}</Status>Diterima {longDate(b.dp_date)}.</> : <Status tone="awas">{paying ? "Sedang membayar" : "Belum dibayar"}</Status>}
            {!r?.vacant ? <Status tone="buruk">Kamar sudah terisi</Status> : !paid && <span>{holder ? `Kamar ini sudah ditahan ${holder.name} yang sudah membayar.` : paying ? `Kamar ditahan sampai ${new Date(b.hold_until).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })}.` : "Kamar ini masih bisa diambil orang lain."}</span>}
          </p>
          <div className="flex flex-wrap items-end gap-2">
            {!paid && r?.vacant && !holder && (waReady
              ? <ActionForm action={sendBookingLink} done={`Tautan pembayaran dikirim ke ${b.name}`} fields={{ id: b.id }} label="Kirim tautan pembayaran" ariaLabel={`Kirim tautan pembayaran ke ${b.name}`} button={solid} confirm="Kirim tautan pembayaran?" detail={`Pesan WhatsApp langsung dikirim ke ${b.name}, +${b.phone}.`} />
              : <a href={waLink(b.phone, bookingText(b.name, r.number, url(b.token)))} target="_blank" rel="noreferrer" className={solid}>Kirim tautan pembayaran</a>)}
            {paid && r?.vacant && <ActionForm action={answerBooking} done={`${b.name} tercatat di kamar ${r.number}`} fields={{ id: b.id, answer: "setuju" }} label="Setujui" ariaLabel={`Setujui booking ${b.name}`} button={solid} confirm={`Setujui ${b.name}?`} detail={`Kamar ${r.number} menjadi terisi, dan ${b.name} tercatat sebagai penghuninya.`} />}
            <ActionForm action={answerBooking} done={`Booking ${b.name} ditolak`} fields={{ id: b.id, answer: "tolak" }} label="Tolak" ariaLabel={`Tolak booking ${b.name}`} button={outline} confirm={`Tolak booking ${b.name}?`} detail={paid ? `${rupiah(b.dp_amount)} sudah diterima, jadi harus dikembalikan ke pemesan. Jawaban ini tidak bisa diubah.` : "Jawaban ini tidak bisa diubah."} />
          </div>
        </div>
      </li>
    );
  };

  return (
    <>
      <Title note={`Booking bisa disetujui setelah pemesan membayar lewat QRIS${minDp ? ` sebesar ${rupiah(minDp)}. Sisanya dilunasi saat mulai menempati` : ""}.`}>Booking</Title>
      {refunds.length > 0 && (
        <Panel title="Perlu dikembalikan" note="Uangnya sudah masuk, tetapi booking atau tagihannya tidak bisa diteruskan. Kembalikan lewat dashboard Kasera atau transfer, lalu tandai di sini.">
          <ul>
            {refunds.map((c) => {
              const owner = c.booking_id ? owners.bookings.find((o) => o.id === c.booking_id) : owners.tenants.find((o) => o.id === c.tenant_id);
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-marun/15 py-4 last:pb-0">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><strong className="font-display text-lg break-words">{owner?.name}</strong><Status tone="buruk">{rupiah(c.payable ?? c.amount)}</Status></p>
                    <p className="text-marun/80">Kamar {room(owner?.room_id)?.number}. {c.problem} <a href={`https://wa.me/${owner?.phone}`} target="_blank" rel="noreferrer" className="text-pintu underline underline-offset-4">+{owner?.phone}</a></p>
                  </div>
                  <ActionForm action={markRefunded} done="Pengembalian tercatat" fields={{ id: c.id }} label="Sudah dikembalikan" ariaLabel={`Tandai uang ${owner?.name} sudah dikembalikan`} button={outline} confirm={`${rupiah(c.payable ?? c.amount)} sudah dikembalikan?`} detail={`Tandai hanya kalau uangnya benar-benar sudah dikirim ke ${owner?.name}.`} />
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      {ready.length > 0 && <Panel title="Siap disetujui" note="Pembayaran sudah diterima dan kamarnya masih kosong."><ul>{ready.map(row)}</ul></Panel>}
      {(rest.length > 0 || ready.length === 0) && (
        <Panel title="Belum dibayar">
          {rest.length ? <ul>{rest.map(row)}</ul> : <p className="text-marun/80">Tidak ada booking yang menunggu pembayaran.</p>}
        </Panel>
      )}
      {answered.length > 0 && (
        <Panel title="Sudah dijawab" note="20 booking terakhir.">
          <ul>
            {answered.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-t border-marun/15 py-3 last:pb-0">
                <span className="min-w-0 break-words"><strong>{b.name}</strong>, kamar {room(b.room_id)?.number}, masuk {longDate(b.start_date)}{b.dp_amount && `, dibayar ${rupiah(b.dp_amount)}`}</span>
                {b.status === "ditolak" ? <span className="text-sm font-semibold text-marun/80">Ditolak</span> : <Status tone="baik">Disetujui</Status>}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
