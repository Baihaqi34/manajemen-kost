import { Field, input } from "../../ui";

const COMMON = ["Kasur", "Lemari", "Meja", "Kursi", "WiFi", "TV", "Kulkas", "Air panas", "Kloset duduk", "Termasuk listrik", "Termasuk air"];

export type TypeRow = { id: number; name: string; rent: number; width_cm: number; length_cm: number; private_bathroom: boolean; cooling: string; note: string; facilities: string[] };
export const TYPE_COLS = "id, name, rent, width_cm, length_cm, private_bathroom, cooling, note, facilities";

export function TypeFields({ t }: { t?: TypeRow }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama tipe"><input name="name" required maxLength={40} defaultValue={t?.name} className={input} /></Field>
        <Field label="Harga per bulan (rupiah)"><input name="rent" type="number" inputMode="numeric" required min={1000} step={1} defaultValue={t?.rent} className={input} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Lebar (m)"><input name="width" type="number" inputMode="decimal" required min={1.5} max={20} step={0.01} defaultValue={t ? t.width_cm / 100 : 3} className={input} /></Field>
          <Field label="Panjang (m)"><input name="length" type="number" inputMode="decimal" required min={1.5} max={20} step={0.01} defaultValue={t ? t.length_cm / 100 : 4} className={input} /></Field>
        </div>
        <Field label="Kamar mandi"><select name="bath" defaultValue={t?.private_bathroom ? "ya" : "tidak"} className={input}><option value="ya">Di dalam</option><option value="tidak">Bersama</option></select></Field>
        <Field label="Pendingin"><input name="cooling" list="pendingin" maxLength={40} defaultValue={t?.cooling} className={input} /><datalist id="pendingin"><option value="AC" /><option value="Kipas angin" /></datalist></Field>
        <Field label="Keterangan singkat"><input name="note" maxLength={200} defaultValue={t?.note} className={input} /></Field>
      </div>
      <fieldset>
        <legend className="font-semibold">Fasilitas</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-x-4 sm:grid-cols-3 xl:grid-cols-4">
          {COMMON.map((f) => <label key={f} className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name="facility" value={f} defaultChecked={t?.facilities.includes(f)} className="size-5 accent-pintu" />{f}</label>)}
        </div>
        <Field label="Fasilitas lain, pisahkan dengan koma" className="mt-3"><input name="other" maxLength={500} defaultValue={t?.facilities.filter((f) => !COMMON.includes(f)).join(", ")} className={input} /></Field>
      </fieldset>
    </>
  );
}
