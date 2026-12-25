import { faGear, faPlus } from "@fortawesome/free-solid-svg-icons";
import { requireAdmin } from "@/lib/supabase";
import Link from "next/link";
import { LinkSpinner } from "../../../busy";
import { ActionForm } from "../../action-form";
import { addBuilding, addFloor, deleteBuilding, renameBuilding } from "../../actions";
import { rows, structure } from "../../data";
import type { Tenant } from "../../tenant-fields";
import { Field, Fold, Panel, Title, danger, input, solid } from "../../ui";
import { Floors } from "./floors";

const count = (list: { vacant: boolean }[]) => (list.length ? `${list.filter((r) => r.vacant).length} dari ${list.length} kosong` : "Belum ada kamar");
// Form yang terbuka memakai satu baris penuh di bawah tombol lain
const wide = "open:order-last open:basis-full";

export default async function RoomsPage({ searchParams }: { searchParams: Promise<{ gedung?: string }> }) {
  const db = await requireAdmin();
  const [{ buildings, floors, rooms, types }, t] = await Promise.all([structure(db), db.from("tenants").select("*").is("left_on", null).order("name")]);
  const tenants = rows<Tenant>(t);
  const wanted = Number((await searchParams).gedung);
  const shown = buildings.find((b) => b.id === wanted) ?? buildings[0];
  const inBuilding = (id: number) => rooms.filter((r) => floors.some((f) => f.id === r.floor_id && f.building_id === id));

  return (
    <>
      <Title note="Ketuk kamar untuk mengubahnya. Gambar gedung di landing page mengikuti susunan di sini.">Kamar dan lantai</Title>
      {types.length === 0 && <p className="rounded-md bg-lampu p-4 font-semibold">Buat tipe kamar dulu sebelum menambah kamar.</p>}

      {buildings.length > 1 && (
        <nav aria-label="Pilih gedung" className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] sm:gap-3">
          {buildings.map((b) => (
            <Link key={b.id} href={`/admin/kamar?gedung=${b.id}`} scroll={false} aria-current={b.id === shown.id ? "page" : undefined} className="relative min-w-0 rounded-md border-2 border-marun/25 bg-white px-3.5 py-3 transition-colors hover:bg-ubin aria-[current=page]:border-marun aria-[current=page]:bg-marun aria-[current=page]:text-white">
              <span className="block truncate pr-5 font-display text-lg font-bold">{b.name}</span>
              <span className="block text-sm">{count(inBuilding(b.id))}</span>
              <LinkSpinner className="absolute top-3.5 right-3" />
            </Link>
          ))}
        </nav>
      )}

      {shown && [shown].map((b) => {
        const own = floors.filter((f) => f.building_id === b.id);
        const next = Math.max(0, ...own.map((f) => f.level)) + 1;
        return (
          <Panel key={b.id} className="grid gap-6">
            <div className="border-b border-marun/15 pb-5">
              <h2 className="judul text-2xl sm:text-3xl">{b.name}</h2>
              <p className="mt-1.5 text-marun/80">{own.length} lantai. {count(inBuilding(b.id))}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                {types.length > 0 && (
                  <Fold label="Tambah lantai" icon={faPlus} primary className={wide}>
                    <ActionForm key={next} action={addFloor} done={`Lantai ditambahkan di ${b.name}`} fields={{ building_id: b.id }} label="Simpan lantai" button={solid} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <Field label="Lantai ke"><input name="level" type="number" min={1} max={50} required defaultValue={next} className={input} /></Field>
                      <Field label="Jumlah kamar"><input name="count" type="number" min={0} max={50} required defaultValue={5} className={input} /></Field>
                      <Field label="Tipe kamar"><select name="type_id" required className={input}>{types.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
                      <Field label="Awalan nomor, boleh kosong"><input name="prefix" maxLength={5} placeholder="Contoh: B" className={input} /></Field>
                    </ActionForm>
                  </Fold>
                )}
                <Fold label="Atur gedung" about={` ${b.name}`} icon={faGear} className={wide}>
                  <div className="grid gap-4">
                    <ActionForm key={b.name} action={renameBuilding} done="Nama gedung disimpan" fields={{ id: b.id }} label="Simpan nama" button={solid} className="grid max-w-md gap-3"><Field label="Nama gedung"><input name="name" required maxLength={40} defaultValue={b.name} className={input} /></Field></ActionForm>
                    {own.length === 0
                      ? <ActionForm action={deleteBuilding} done={`${b.name} dihapus`} fields={{ id: b.id }} label="Hapus gedung" button={danger} confirm={`Hapus ${b.name}?`} detail="Gedung yang sudah dihapus tidak bisa dikembalikan." />
                      : <p className="text-marun/80">Gedung bisa dihapus setelah semua lantainya dihapus.</p>}
                  </div>
                </Fold>
              </div>
            </div>

            {own.length === 0 && <p className="text-marun/80">Gedung ini belum punya lantai. Tambahkan lewat tombol di atas.</p>}
            {own.length > 0 && (
              <Floors types={types} floors={[...own].reverse().map((f) => ({
                id: f.id, level: f.level,
                rooms: rooms.filter((r) => r.floor_id === f.id).map((r) => ({ id: r.id, number: r.number, typeId: r.room_type_id, position: r.position, vacant: r.vacant, tenants: tenants.filter((x) => x.room_id === r.id).map((x) => ({ id: x.id, name: x.name, start_date: x.start_date, leave_on: x.leave_on })) })),
              }))} />
            )}
          </Panel>
        );
      })}

      <Fold label="Tambah gedung" icon={faPlus}>
        <ActionForm action={addBuilding} done="Gedung ditambahkan" label="Simpan gedung" button={solid} reset className="grid max-w-md gap-3"><Field label="Nama gedung"><input name="name" required maxLength={40} className={input} /></Field></ActionForm>
      </Fold>
    </>
  );
}
