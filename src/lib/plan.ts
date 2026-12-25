// Bentuk data denah. Semua ukuran dalam sentimeter; w dan h adalah ukuran benda sebelum diputar.
export type Turn = 0 | 90 | 180 | 270;
export type Item = { k: string; x: number; y: number; w: number; h: number; r: Turn; label?: string; b?: number };
export type Site = { w: number; h: number; items: Item[] };
type Kinds = Record<string, { label: string; w: number; h: number }>;

export const ROOM_KINDS: Kinds = {
  kasur: { label: "Kasur", w: 100, h: 200 },
  meja: { label: "Meja", w: 110, h: 50 },
  kursi: { label: "Kursi", w: 40, h: 40 },
  lemari: { label: "Lemari", w: 100, h: 50 },
  mandi: { label: "Kamar mandi", w: 140, h: 150 },
  dapur: { label: "Dapur kecil", w: 120, h: 60 },
  ac: { label: "AC", w: 70, h: 20 },
  jendela: { label: "Jendela", w: 150, h: 10 },
  pintu: { label: "Pintu", w: 80, h: 80 },
};

export const SITE_KINDS: Kinds = {
  gedung: { label: "Gedung", w: 1200, h: 600 },
  parkiran: { label: "Parkiran", w: 600, h: 400 },
  dapur: { label: "Dapur", w: 400, h: 300 },
  cuci: { label: "Ruang cuci", w: 400, h: 300 },
  toilet: { label: "Toilet", w: 200, h: 300 },
  teras: { label: "Teras", w: 500, h: 300 },
  taman: { label: "Taman", w: 500, h: 300 },
  jalan: { label: "Jalan", w: 1000, h: 300 },
  gerbang: { label: "Gerbang", w: 400, h: 50 },
};

export const SITE_LIMIT = { min: 500, max: 20000 };

/** Ukuran benda setelah diputar */
export const box = (i: Item) => (i.r % 180 ? { w: i.h, h: i.w } : { w: i.w, h: i.h });

/** Mengecilkan dan menggeser benda supaya tetap berada di dalam bidang. */
export function fit(i: Item, W: number, H: number): Item {
  const [maxW, maxH] = i.r % 180 ? [H, W] : [W, H];
  const next = { ...i, w: Math.min(Math.max(i.w, 10), maxW), h: Math.min(Math.max(i.h, 10), maxH) };
  const b = box(next);
  return { ...next, x: Math.min(Math.max(i.x, 0), W - b.w), y: Math.min(Math.max(i.y, 0), H - b.h) };
}

/** Membersihkan data dari database atau browser. Benda yang tidak dikenal dibuang. */
export function parseItems(raw: unknown, kinds: Kinds, W: number, H: number): Item[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 60).flatMap((v): Item[] => {
    if (!v || typeof v !== "object" || typeof v.k !== "string" || !Object.hasOwn(kinds, v.k)) return [];
    const [x, y, w, h] = [v.x, v.y, v.w, v.h].map(Number);
    if (![x, y, w, h].every(Number.isFinite)) return [];
    const r: Turn = v.r === 90 || v.r === 180 || v.r === 270 ? v.r : 0;
    const item: Item = { k: v.k, x, y, w, h, r };
    if (typeof v.label === "string" && v.label.trim()) item.label = v.label.trim().slice(0, 40);
    if (v.k === "gedung" && Number.isSafeInteger(v.b)) item.b = v.b;
    return [fit(item, W, H)];
  });
}

export function parseSite(raw: unknown): Site | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { w, h, items } = raw as Record<string, unknown>;
  const [W, H] = [Number(w), Number(h)];
  const ok = (n: number) => Number.isFinite(n) && n >= SITE_LIMIT.min && n <= SITE_LIMIT.max;
  return ok(W) && ok(H) ? { w: W, h: H, items: parseItems(items, SITE_KINDS, W, H) } : null;
}

/** Letak bawaan untuk tipe kamar yang denahnya belum diatur. */
export function defaultLayout(w: number, h: number, bath: boolean, ac: boolean): Item[] {
  const items: Item[] = [
    { k: "jendela", x: 125, y: 0, w: Math.max(60, w - 150), h: 10, r: 0 },
    { k: "kasur", x: 14, y: 14, w: 100, h: 196, r: 0 },
    { k: "meja", x: w - 124, y: 14, w: 110, h: 50, r: 0 },
    { k: "kursi", x: w - 88, y: 69, w: 38, h: 38, r: 0 },
    bath ? { k: "lemari", x: w - 62, y: 128, w: 104, h: 48, r: 90 } : { k: "lemari", x: 14, y: h - 62, w: 110, h: 48, r: 0 },
    { k: "pintu", x: w - 100, y: h - 80, w: 80, h: 80, r: 0 },
  ];
  if (bath) items.push({ k: "mandi", x: 0, y: h - 146, w: 140, h: 146, r: 0 });
  if (ac) items.push({ k: "ac", x: 14, y: 226, w: 66, h: 22, r: 270 });
  return items.map((i) => fit(i, w, h));
}

/** Titik awal editor denah lahan. Baru tersimpan setelah admin menekan Simpan. */
export function starterSite(buildings: number[]): Site {
  const W = 2400, H = 700 * Math.max(1, buildings.length) + 1000;
  const items: Item[] = buildings.map((b, i) => ({ k: "gedung", x: 200, y: 200 + i * 700, w: 1400, h: 600, r: 0, b }));
  items.push(
    { k: "parkiran", x: 1700, y: 200, w: 500, h: 600, r: 0 },
    { k: "taman", x: 200, y: H - 700, w: 800, h: 300, r: 0 },
    { k: "gerbang", x: 1750, y: H - 350, w: 400, h: 50, r: 0 },
    { k: "jalan", x: 0, y: H - 300, w: W, h: 300, r: 0 },
  );
  return { w: W, h: H, items: items.map((i) => fit(i, W, H)) };
}
