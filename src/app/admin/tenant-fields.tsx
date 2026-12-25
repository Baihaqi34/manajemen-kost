import type { ReactNode } from "react";
import { Field, input } from "./ui";

export type Tenant = { id: number; room_id: number; name: string; phone: string; start_date: string; months: number | null; token: string; note: string; left_on: string | null; leave_on?: string | null; rent: number; dp: number };

export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Isian penghuni. `room` diisi pilihan kamar, dan dikosongkan jika kamarnya sudah pasti. */
export function TenantFields({ t, room }: { t?: Tenant; room?: ReactNode }) {
  return (
    <>
      <Field label="Nama lengkap"><input name="name" required minLength={3} maxLength={100} defaultValue={t?.name} className={input} /></Field>
      <Field label="Nomor WhatsApp"><input name="phone" type="tel" required maxLength={20} defaultValue={t?.phone} className={input} /></Field>
      {room}
      <Field label="Tanggal masuk"><input name="start_date" type="date" required defaultValue={t?.start_date ?? today()} className={input} /></Field>
      <Field label="Lama sewa (bulan), boleh kosong"><input name="months" type="number" min={1} max={60} placeholder="Bulanan sampai keluar" defaultValue={t?.months ?? ""} className={input} /></Field>
      {t?.rent && <Field label="Sewa per bulan (Rp)"><input name="rent" required inputMode="numeric" maxLength={20} defaultValue={t.rent.toLocaleString("id-ID")} className={input} /></Field>}
      <Field label="Catatan, boleh kosong"><input name="note" maxLength={500} defaultValue={t?.note} className={input} /></Field>
    </>
  );
}
