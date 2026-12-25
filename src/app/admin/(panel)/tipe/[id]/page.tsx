import { ROOM_KINDS, defaultLayout, parseItems } from "@/lib/plan";
import { requireAdmin } from "@/lib/supabase";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LinkSpinner } from "../../../../busy";
import { ActionForm } from "../../../action-form";
import { deleteType, editType, saveLayout } from "../../../actions";
import { PlanEditor } from "../../../plan-editor";
import { Panel, Title, danger, solid } from "../../../ui";
import { TYPE_COLS, TypeFields, type TypeRow } from "../type-fields";

export default async function TypePage({ params }: { params: Promise<{ id: string }> }) {
  const db = await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const { data, error } = await db.from("room_types").select(`${TYPE_COLS}, layout`).eq("id", id).maybeSingle();
  if (error) throw new Error(`Gagal membaca tipe kamar: ${error.message}`);
  if (!data) notFound();
  const t = data as unknown as TypeRow & { layout: unknown };
  const items = t.layout ? parseItems(t.layout, ROOM_KINDS, t.width_cm, t.length_cm) : defaultLayout(t.width_cm, t.length_cm, t.private_bathroom, t.cooling === "AC");

  return (
    <>
      <div>
        <Link href="/admin/tipe" className="inline-flex min-h-11 items-center font-semibold text-pintu underline underline-offset-4">Semua tipe kamar<LinkSpinner className="ml-2.5" /></Link>
        <Title>{t.name}</Title>
      </div>
      <Panel title="Denah kamar" note="Ketuk benda untuk memilihnya, lalu geser. Tempelkan pintu dan jendela ke dinding.">
        <PlanEditor key={`${t.width_cm}x${t.length_cm}`} mode="kamar" id={t.id} w={t.width_cm} h={t.length_cm} items={items} save={saveLayout} />
      </Panel>
      <Panel title="Data dan fasilitas">
        <ActionForm action={editType} done="Data tipe kamar disimpan" fields={{ id: t.id }} label="Simpan data" button={solid} className="grid gap-5"><TypeFields t={t} /></ActionForm>
      </Panel>
      <ActionForm action={deleteType} done={`Tipe ${t.name} dihapus`} fields={{ id: t.id }} label="Hapus tipe ini" button={danger} confirm={`Hapus tipe ${t.name}?`} detail="Tipe yang sudah dihapus tidak bisa dikembalikan." />
    </>
  );
}
