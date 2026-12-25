import { requireAdmin } from "@/lib/supabase";
import { waReady } from "@/lib/wa";
import type { ReactNode } from "react";
import { ActionForm } from "../../action-form";
import { saveSettings } from "../../actions";
import { Field, Panel, Title, input, solid } from "../../ui";

const Group = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <Panel className="grid gap-4 lg:grid-cols-[1fr_1.6fr] lg:gap-10">
    <div>
      <h2 className="judul text-xl sm:text-2xl">{title}</h2>
      <p className="mt-1.5 max-w-md text-marun/80">{note}</p>
    </div>
    <div className="grid gap-4">{children}</div>
  </Panel>
);

/** Hari sebelum jatuh tempo yang bisa dipilih */
const DAYS = [14, 7, 5, 3, 2, 1, 0];

export default async function SettingsPage() {
  const db = await requireAdmin();
  const { data: kos, error } = await db.from("kos").select("*").single();
  if (error) throw new Error(`Gagal membaca pengaturan: ${error.message}`);

  return (
    <>
      <Title note="Perubahan di sini langsung tampil di landing page.">Pengaturan</Title>
      <ActionForm action={saveSettings} done="Pengaturan disimpan" label="Simpan pengaturan" button={solid} className="grid gap-5">
        <Group title="Profil kos" note="Nama tampil di menu dan judul halaman. Alamat dan jam kunjungan tampil di bagian bawah landing page.">
          <Field label="Nama kos"><input name="name" required maxLength={60} defaultValue={kos.name} className={input} /></Field>
          <Field label="Alamat"><input name="address" required maxLength={200} defaultValue={kos.address} className={input} /></Field>
          <Field label="Jam kunjungan"><input name="visit" required maxLength={100} defaultValue={kos.visit_hours} className={input} /></Field>
        </Group>
        <Group title="Kontak WhatsApp" note="Dipakai calon penghuni untuk bertanya, dan menerima kabar booking baru. Jika kosong, tombol WhatsApp tidak tampil dan kabar tidak dikirim.">
          <Field label="Nomor WhatsApp, boleh kosong"><input name="phone" type="tel" maxLength={20} placeholder="08..." defaultValue={kos.whatsapp} className={input} /></Field>
        </Group>
        <Group title="DP booking" note="Jumlah yang dibayar pemesan lewat QRIS sebagai tanda jadi. Sisa sewa bulan pertama dilunasi saat mulai menempati. Booking online baru dibuka setelah ini diisi.">
          <Field label="DP booking (Rp)"><input name="min_dp" required placeholder="Misalnya 300.000" inputMode="numeric" maxLength={20} defaultValue={kos.min_dp ? kos.min_dp.toLocaleString("id-ID") : ""} className={input} /></Field>
        </Group>
        <Group title="Pengingat tagihan" note={`Pesan WhatsApp dikirim sendiri ke penghuni yang belum membayar, antara jam 09.00 dan 20.00. Jatuh tempo mengikuti tanggal masuk masing-masing. Jika tidak ada yang dipilih, pengingat mati.${waReady ? "" : " WhatsApp otomatis belum diatur, jadi belum ada yang terkirim."}`}>
          <fieldset>
            <legend className="font-semibold">Kirim sebelum jatuh tempo</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {DAYS.map((d) => (
                <label key={d} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-marun/50 bg-white px-3.5 font-semibold transition-colors hover:bg-ubin has-checked:border-pintu has-checked:bg-ubin has-checked:ring-1 has-checked:ring-pintu">
                  <input type="checkbox" name="remind" value={d} defaultChecked={(kos.remind_days ?? []).includes(d)} className="size-5 accent-pintu" />{d ? `H-${d}` : "Hari jatuh tempo"}
                </label>
              ))}
            </div>
          </fieldset>
        </Group>
      </ActionForm>
    </>
  );
}
