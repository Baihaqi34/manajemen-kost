import { addDays, longDate } from "@/lib/kos";
import { ActionForm } from "./action-form";
import { cancelLeave, checkOutTenant } from "./actions";
import { outline } from "./ui";

/** Mencatat penghuni keluar pada tanggal pilihan admin, atau membatalkan rencananya */
export function LeaveButton({ t, room, now }: { t: { id: number; name: string; start_date: string; leave_on?: string | null }; room?: string; now: string }) {
  if (t.leave_on) return <ActionForm key="batal" action={cancelLeave} done={`${t.name} tidak jadi keluar`} fields={{ id: t.id }} label="Batal keluar" ariaLabel={`Batalkan rencana keluar ${t.name}`} button={outline} confirm={`${t.name} tidak jadi keluar?`} detail={`Rencana keluar tanggal ${longDate(t.leave_on)} dihapus, dan tagihannya berjalan lagi seperti biasa.`} />;
  return (
    <ActionForm key="keluar" action={checkOutTenant} done={`Tanggal keluar ${t.name} disimpan`} fields={{ id: t.id }} label="Catat keluar" ariaLabel={`Catat ${t.name} keluar`} button={outline} confirm={`Kapan ${t.name} keluar?`}
      date={{ name: "date", label: "Tanggal keluar", value: now, min: t.start_date < now ? t.start_date : now, max: addDays(now, 365) }}
      detail={`Kalau tanggalnya belum tiba, kamar ${room ?? "ini"} tetap terisi sampai hari itu. Bulan yang jatuh tempo mulai tanggal keluar tidak ditagih.`} />
  );
}
