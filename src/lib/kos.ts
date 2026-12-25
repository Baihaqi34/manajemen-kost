// Bentuk data publik kos dan pembantu tampilan. Aman dipakai di browser.
import { defaultLayout, starterSite, type Item, type Site } from "./plan";

export type Room = { id: number; no: string; floor: number; typeId: number; vacant: boolean };
/** Ukuran dalam sentimeter, dipakai langsung untuk menggambar denah */
export type RoomType = { id: number; name: string; rent: number; w: number; h: number; bath: boolean; cooling: string; note: string; facilities: string[]; layout: Item[] };
/** Lantai diurutkan dari atas, sesuai gambar gedung */
export type Floor = { level: number; rooms: Room[] };
export type Building = { id: number; name: string; floors: Floor[] };
export type Kos = { name: string; address: string; visit: string; whatsapp: string; minDp: number; types: RoomType[]; buildings: Building[]; site: Site | null };

export type BookingInput = { roomId: number; name: string; phone: string; date: string };

export const NAV = [
  { href: "#kamar", label: "Kamar" },
  { href: "#denah", label: "Denah" },
  { href: "#fasilitas", label: "Fasilitas" },
  { href: "#booking", label: "Booking" },
  { href: "#kontak", label: "Kontak" },
];
/** Bagian denah hanya ada setelah admin menyimpan denah lahan. */
export const navOf = (kos: Kos) => NAV.filter((n) => n.href !== "#denah" || kos.site);

export const roomsOf = (b: Building) => b.floors.flatMap((f) => f.rooms);
export const allRooms = (kos: Kos) => kos.buildings.flatMap(roomsOf);
export const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
export const meters = (cm: number) => (cm / 100).toLocaleString("id-ID");
/** DP yang dibayar saat booking, tidak lebih dari sewanya. Selama DP belum diisi (0), booking ditutup. Sama dengan private.first_min di database. */
export const firstPayment = (rent: number, minDp: number) => Math.min(rent, Math.max(minDp, 1000));
export const longDate = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

/** Tanggal akhir sewa. Akhir bulan dijaga: 31 Januari ditambah 1 bulan menjadi 28 Februari. */
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export function addMonths(start: string, months: number) {
  const [y, m, d] = start.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

const type = (id: number, name: string, rent: number, w: number, h: number, bath: boolean, cooling: string, note: string, facilities: string[]): RoomType =>
  ({ id, name, rent, w, h, bath, cooling, note, facilities, layout: defaultLayout(w, h, bath, cooling === "AC") });

/** Data contoh, hanya dipakai selama Supabase belum disambungkan. */
export const SAMPLE: Kos = {
  name: "Kos Toren",
  address: "Jl. Contoh No. 12, Kota Anda",
  visit: "Setiap hari, 09.00 sampai 17.00",
  whatsapp: "",
  minDp: 0,
  types: [
    type(1, "Lantai 1", 900_000, 300, 400, true, "Kipas angin", "Dekat dapur dan parkiran, tanpa naik tangga.", ["Kasur", "Lemari", "Meja", "WiFi"]),
    type(2, "Lantai 2", 1_000_000, 350, 450, true, "AC", "Kamar paling luas, dengan balkon di depan pintu.", ["Kasur", "Lemari", "Meja", "WiFi", "Air panas"]),
    type(3, "Lantai 3", 850_000, 300, 300, false, "Kipas angin", "Paling hemat dan paling jauh dari suara jalan.", ["Kasur", "Lemari", "Meja", "WiFi"]),
  ],
  buildings: [{
    id: 1, name: "Gedung utama",
    floors: [3, 2, 1].map((level) => ({
      level,
      rooms: Array.from({ length: 5 }, (_, i) => {
        const id = level * 100 + i + 1;
        return { id, no: String(id), floor: level, typeId: level, vacant: [105, 301, 305].includes(id) };
      }),
    })),
  }],
  site: starterSite([1]),
};
