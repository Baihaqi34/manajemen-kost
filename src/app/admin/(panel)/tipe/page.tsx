import { faPen, faPlus } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { meters, rupiah } from "@/lib/kos";
import { requireAdmin } from "@/lib/supabase";
import Link from "next/link";
import { ActionForm } from "../../action-form";
import { addType } from "../../actions";
import { rows } from "../../data";
import { Fold, Panel, Title, outline, solid } from "../../ui";
import { TYPE_COLS, TypeFields, type TypeRow } from "./type-fields";

export default async function TypesPage() {
  const db = await requireAdmin();
  const [t, r] = await Promise.all([db.from("room_types").select(TYPE_COLS).order("position").order("id"), db.from("rooms").select("id, room_type_id")]);
  const types = rows<TypeRow>(t), rooms = rows(r);
  return (
    <>
      <Title note="Harga, ukuran, fasilitas, dan denah berlaku untuk semua kamar dengan tipe yang sama.">Tipe kamar</Title>
      <Fold label="Tambah tipe kamar" icon={faPlus} primary><ActionForm action={addType} done="Tipe kamar ditambahkan" label="Tambah tipe" button={solid} reset className="grid gap-5"><TypeFields /></ActionForm></Fold>
      <Panel title={`${types.length} tipe`}>
      <ul>
        {types.map((x) => (
          <li key={x.id} className="grid gap-3 border-t border-marun/15 py-4 last:pb-0 md:grid-cols-[1fr_1.3fr_auto] md:items-center">
            <div><h2 className="font-display text-xl font-bold">{x.name}</h2><p className="font-semibold">{rupiah(x.rent)} per bulan</p></div>
            <div className="text-marun/80">
              <p>{meters(x.width_cm)} x {meters(x.length_cm)} meter, {rooms.filter((y) => y.room_type_id === x.id).length} kamar</p>
              <p>{x.facilities.length ? x.facilities.join(", ") : "Fasilitas belum diisi"}</p>
            </div>
            <Link href={`/admin/tipe/${x.id}`} className={outline}><FontAwesomeIcon icon={faPen} />Ubah dan atur denah<span className="sr-only"> {x.name}</span></Link>
          </li>
        ))}
      </ul>
      </Panel>
    </>
  );
}
