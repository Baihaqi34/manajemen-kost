// Isi semua pesan WhatsApp. Teks di antara bintang tampil tebal, di antara garis bawah tampil miring.
import { overdue, total, unpaid, type Bill } from "./bills";
import { longDate, rupiah } from "./kos";

type Row = [string, string];
/** Tanda format dari nama orang dibuang supaya tidak merusak pesannya */
const plain = (v: string) => v.replace(/[*_~`]/g, "").trim();
const compose = (name: string | null, text: string, rows: Row[] = [], ...end: string[]) =>
  [`${name ? `Halo *${plain(name)}*,\n` : ""}${text}`, rows.map(([k, v]) => `${k}: *${plain(v)}*`).join("\n"), ...end].filter(Boolean).join("\n\n");
const payAt = (url: string) => `Bayar dengan QRIS di sini:\n${url}`;
const KEEP = "_Tautan ini tetap berlaku sampai tagihannya dibayar. Kode QRIS dibuat setelah halamannya dibuka._";

export const waLink = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

/** Yang ditagih sekarang: semua yang lewat jatuh tempo, atau tagihan berikutnya */
export const billsToAsk = (bills: Bill[]) => { const late = overdue(bills); return late.length ? late : unpaid(bills).slice(0, 1); };

export function billText(name: string, room: string | undefined, bills: Bill[], url: string) {
  const b = bills[0], late = b.left < 0;
  return compose(name, late ? "Tagihan sewa kamar Anda sudah lewat jatuh tempo." : "Berikut tagihan sewa kamar Anda.", bills.length === 1
    ? [["Kamar", room ?? "-"], ["Tagihan", `Bulan ke-${b.period}`], ["Jumlah", rupiah(b.amount)], ...(b.dp ? [["Sudah dipotong DP", rupiah(b.dp)] as Row] : []), ["Jatuh tempo", longDate(b.due)]]
    : [["Kamar", room ?? "-"], ["Belum dibayar", `${bills.length} bulan`], ["Total", rupiah(total(bills))], ["Sejak", longDate(b.due)]], payAt(url), KEEP);
}

export type Reminder = { id: number; name: string; phone: string; token: string; room: string; period: number; due: string; left: number; amount: number; earlier: number };
export const reminderText = (r: Reminder, url: string) =>
  compose(r.name, r.left === 0 ? "Tagihan sewa kamar Anda jatuh tempo *hari ini*." : r.left === 1 ? "Tagihan sewa kamar Anda jatuh tempo *besok*." : `Tagihan sewa kamar Anda jatuh tempo *${r.left} hari lagi*.`,
    [["Kamar", r.room], ["Tagihan", `Bulan ke-${r.period}`], ["Jumlah", rupiah(r.amount)], ["Jatuh tempo", longDate(r.due)]],
    r.earlier ? `Masih ada ${r.earlier} tagihan sebelumnya yang belum dibayar. Halaman pembayaran menampilkan yang paling lama lebih dulu.` : "", payAt(url), KEEP, "Abaikan pesan ini jika Anda baru saja membayar.");

export const bookingText = (name: string, room: string | undefined, url: string) =>
  compose(name, "Booking Anda belum dibayar.", [["Kamar", room ?? "-"]], payAt(url), "_Kamar ini masih bisa diambil orang lain sampai DP dibayar._");

export const approvedText = (b: { name: string; start_date: string }, room: string | undefined, rest: number, url: string | null) =>
  compose(b.name, "Booking Anda sudah *disetujui*.", [["Kamar", room ?? "-"], ["Tanggal masuk", longDate(b.start_date)], ...(rest > 0 ? [["Pelunasan", rupiah(rest)], ["Jatuh tempo", longDate(b.start_date)]] as Row[] : [])],
    ...(rest > 0 && url ? [payAt(url), KEEP] : ["Sewa bulan pertama sudah lunas."]));

export const rejectedText = (name: string, room: string | undefined, paid: number) =>
  compose(name, "Maaf, booking Anda tidak bisa kami terima.", [["Kamar", room ?? "-"], ["DP yang dikembalikan", rupiah(paid)]], "Pengelola akan menghubungi Anda untuk pengembaliannya.");

export const dpPaidText = (name: string, room: string, start: string, paid: number, rest: number) =>
  compose(name, "DP Anda sudah kami terima, dan kamarnya kami tahan untuk Anda.", [["Kamar", room], ["Dibayar", rupiah(paid)], ["Tanggal masuk", longDate(start)], ...(rest > 0 ? [["Pelunasan saat menempati", rupiah(rest)] as Row] : [])], "Pengelola akan mengonfirmasi booking ini.");

export const rentPaidText = (name: string, room: string, period: number | null, paid: number) =>
  compose(name, "Pembayaran sewa Anda sudah kami terima. Terima kasih.", [["Kamar", room], ["Tagihan", `Bulan ke-${period}`], ["Dibayar", rupiah(paid)]]);

export const refundText = (name: string, room: string, paid: number, problem: string) =>
  compose(name, "Pembayaran Anda sudah masuk, tetapi tidak bisa diteruskan.", [["Kamar", room], ["Dibayar", rupiah(paid)], ["Alasan", problem]], "Pengelola akan mengembalikan uang Anda.");

// Untuk pengelola
export const newBookingText = (name: string, phone: string, room: string, start: string, paid: number) =>
  compose(null, "*Booking baru sudah dibayar*", [["Nama", name], ["WhatsApp", `+${phone}`], ["Kamar", room], ["Tanggal masuk", longDate(start)], ["DP", rupiah(paid)]], "Setujui atau tolak di halaman admin.");
export const refundNeededText = (name: string, phone: string, room: string, paid: number, problem: string) =>
  compose(null, "*Ada uang yang perlu dikembalikan*", [["Nama", name], ["WhatsApp", `+${phone}`], ["Kamar", room], ["Jumlah", rupiah(paid)], ["Alasan", problem]]);
