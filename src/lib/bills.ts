// Tagihan bulanan yang dihitung dari data penghuni. Rumus potongan DP sama dengan pay_bill di database.
import { addMonths, daysBetween } from "./kos";

export type Payment = { tenant_id: number; period: number; amount: number; paid_on: string; charge_id?: string | null };
export type Billed = { id: number; start_date: string; months: number | null; rent: number; dp: number; left_on?: string | null; leave_on?: string | null };
/** `covered` berarti lunas seluruhnya dari DP, tanpa pembayaran terpisah. `left` adalah sisa hari sampai jatuh tempo, negatif jika sudah lewat */
export type Bill = { period: number; due: string; amount: number; dp: number; paid: string | null; covered: boolean; qris: boolean; left: number };

/** Mendekati jatuh tempo dalam rentang hari ini */
export const DUE_SOON = 7;

export function billsOf(t: Billed, payments: Payment[], now: string): Bill[] {
  // Tanpa lama sewa, tagihan berjalan terus. Yang ditampilkan sampai satu bulan setelah bulan ini.
  const end = t.left_on ?? t.leave_on;
  let open = 0;
  if (!t.months) {
    while (open < 599 && addMonths(t.start_date, open) <= now) open++;
    open = Math.max(open, ...payments.filter((p) => p.tenant_id === t.id).map((p) => p.period)) + 1;
  }
  return Array.from({ length: t.months ?? open }, (_, i): Bill => {
    const paid = payments.find((p) => p.tenant_id === t.id && p.period === i + 1);
    const dp = Math.min(t.rent, Math.max(t.dp - t.rent * i, 0)), due = addMonths(t.start_date, i), covered = !paid && dp === t.rent;
    return { period: i + 1, due, dp, amount: paid?.amount ?? t.rent - dp, covered, qris: Boolean(paid?.charge_id), paid: paid?.paid_on ?? (covered ? t.start_date : null), left: daysBetween(now, due) };
    // Mulai tanggal keluar, bulan berikutnya tidak ditagih
  }).filter((b) => (b.paid && !b.covered) || !end || b.due < end);
}
export const unpaid = (bills: Bill[]) => bills.filter((b) => !b.paid);
export const overdue = (bills: Bill[]) => bills.filter((b) => !b.paid && b.left < 0);
export const total = (bills: Bill[]) => bills.reduce((sum, b) => sum + b.amount, 0);

export const dueText = (left: number) => (left < 0 ? `Lewat ${-left} hari` : left === 0 ? "Jatuh tempo hari ini" : `Jatuh tempo ${left} hari lagi`);
