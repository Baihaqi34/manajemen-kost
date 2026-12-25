import { parseSite, starterSite } from "@/lib/plan";
import { requireAdmin } from "@/lib/supabase";
import { saveSite } from "../../actions";
import { rows } from "../../data";
import { PlanEditor } from "../../plan-editor";
import { Panel, Title } from "../../ui";

export default async function SitePage() {
  const db = await requireAdmin();
  const [k, b] = await Promise.all([db.from("kos").select("site").limit(1), db.from("buildings").select("id, name").order("position").order("id")]);
  const buildings = rows(b);
  const saved = parseSite(rows(k)[0]?.site);
  const site = saved ?? starterSite(buildings.map((x) => x.id));
  // Gedung yang sudah dihapus tidak ikut ditampilkan
  const items = site.items.filter((i) => i.k !== "gedung" || i.b === undefined || buildings.some((x) => x.id === i.b));
  return (
    <>
      <Title note="Pengunjung bisa mengetuk gedung di denah ini untuk melihat kamarnya.">Denah kos</Title>
      <Panel>
        {!saved && <p className="rounded-md bg-lampu p-4"><strong>Ini baru contoh awal.</strong> Sesuaikan dengan lahan Anda, lalu simpan supaya tampil di landing page.</p>}
        <PlanEditor mode="lahan" id={1} w={site.w} h={site.h} items={items} buildings={buildings} save={saveSite} />
      </Panel>
    </>
  );
}
