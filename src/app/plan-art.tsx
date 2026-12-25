import { meters } from "@/lib/kos";
import { SITE_KINDS, box, type Item } from "@/lib/plan";

const INK = "var(--color-marun)", PINK = "var(--color-tembok)", TEAL = "var(--color-pintu)", LAMP = "var(--color-lampu)", TILE = "#cfe3e6", LEAF = "#8fbcc2";

/** Memutar benda di dalam kotaknya sendiri */
function turn(i: Item) {
  const b = box(i);
  const [dx, dy] = { 0: [0, 0], 90: [b.w, 0], 180: [b.w, b.h], 270: [0, b.h] }[i.r];
  return `translate(${i.x + dx} ${i.y + dy}) rotate(${i.r})`;
}

function RoomShape({ k, w, h }: Item) {
  switch (k) {
    case "kasur": return <><rect width={w} height={h} rx="6" fill={PINK} /><rect x={w * 0.12} y={h * 0.05} width={w * 0.76} height={h * 0.19} rx="10" fill="white" /><path d={`M0 ${h * 0.4}H${w}`} /></>;
    case "kursi": return <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={TEAL} />;
    case "lemari": return <><rect width={w} height={h} fill={LAMP} /><path d={`M${w / 2} 0V${h}`} /></>;
    case "ac": return <><rect width={w} height={h} fill="white" /><path d={`M0 ${h * 0.65}H${w}`} /></>;
    case "dapur": return <><rect width={w} height={h} fill="white" /><circle cx={w * 0.2} cy={h / 2} r={Math.min(w * 0.12, h * 0.3)} fill={PINK} /><circle cx={w * 0.47} cy={h / 2} r={Math.min(w * 0.12, h * 0.3)} fill={PINK} /><rect x={w * 0.66} y={h * 0.2} width={w * 0.26} height={h * 0.6} rx="4" fill={TILE} /></>;
    case "mandi": return (
      <>
        <rect width={w} height={h} fill={TILE} strokeWidth="8" />
        <path d={`M${w} ${h * 0.2}V${h * 0.62}`} stroke={TILE} strokeWidth="8.5" />
        <rect x={w * 0.11} y={h * 0.11} width={w * 0.33} height={h * 0.15} rx="4" fill="white" />
        <ellipse cx={w * 0.28} cy={h * 0.42} rx={w * 0.14} ry={h * 0.17} fill="white" />
        <rect x={w * 0.6} y={h * 0.65} width={w * 0.3} height={h * 0.26} rx="4" fill={TEAL} />
      </>
    );
    case "jendela": return <><path d={`M0 0H${w}`} stroke="white" strokeWidth="8" /><path d={`M0 0H${w}`} /></>;
    case "pintu": return <><path d={`M0 ${h}H${w}`} stroke="white" strokeWidth="14" /><path d={`M0 ${h}V0A${w} ${h} 0 0 1 ${w} ${h}`} fill="none" /><path d={`M0 ${h}V0`} stroke={TEAL} strokeWidth="8" /></>;
    default: return <rect width={w} height={h} fill={LAMP} />;
  }
}

/** Isi denah kamar. Dinding digambar lebih dulu, pintu dan jendela paling akhir. */
export function RoomArt({ item }: { item: Item }) {
  return <g transform={turn(item)} stroke={INK} strokeWidth="3" strokeLinejoin="round"><RoomShape {...item} /></g>;
}

export function RoomWalls({ w, h }: { w: number; h: number }) {
  return (
    <g>
      <rect width={w} height={h} fill="white" stroke={INK} strokeWidth="12" strokeLinejoin="round" />
      <g fill={INK} fontSize="22" fontWeight="600" textAnchor="middle">
        <text x={w / 2} y={h + 40}>{meters(w)} m</text>
        <text transform={`translate(-24 ${h / 2}) rotate(-90)`}>{meters(h)} m</text>
      </g>
    </g>
  );
}

function SiteShape({ k, w, h }: Item) {
  switch (k) {
    case "gedung": return <><rect width={w} height={h} fill={PINK} /><rect width={w} height={h * 0.16} fill="var(--color-telat)" /></>;
    case "parkiran": return <><rect width={w} height={h} fill={LEAF} />{Array.from({ length: Math.max(1, Math.floor(w / 100)) - 1 }, (_, n) => <path key={n} d={`M${(n + 1) * (w / Math.max(1, Math.floor(w / 100)))} 0V${h * 0.3}`} stroke="white" strokeWidth="10" />)}</>;
    case "taman": return <><rect width={w} height={h} rx="40" fill={LEAF} />{[0.12, 0.88].map((f) => <circle key={f} cx={w * f} cy={h / 2} r={Math.min(w * 0.09, h * 0.32)} fill={TEAL} />)}</>;
    case "jalan": return <><rect width={w} height={h} fill="#d9d3d6" /><path d={`M0 ${h * 0.2}H${w}`} stroke="white" strokeWidth="14" strokeDasharray="80 60" /></>;
    case "gerbang": return <rect width={w} height={h} fill={INK} />;
    case "dapur": return <rect width={w} height={h} fill={LAMP} />;
    case "teras": return <rect width={w} height={h} fill="white" stroke={INK} strokeWidth="8" />;
    default: return <rect width={w} height={h} fill={TILE} stroke={TEAL} strokeWidth="8" />;
  }
}

/** Benda di denah lahan. Tulisannya selalu tegak walaupun bendanya diputar. */
export function SiteArt({ item, name, fontSize }: { item: Item; name?: string; fontSize: number }) {
  const b = box(item);
  const label = item.label ?? name ?? SITE_KINDS[item.k].label;
  const size = Math.min(fontSize, (b.w * 1.6) / label.length);
  const gate = item.k === "gerbang";
  return (
    <g>
      <g transform={turn(item)}><SiteShape {...item} /></g>
      <text x={item.x + b.w / 2} y={gate && b.w >= b.h ? item.y - size * 0.5 : item.y + b.h / 2 + size * (item.k === "gedung" ? 0.5 : 0.35)} fontSize={size} fontWeight="700" textAnchor="middle" fill={INK}>{label}</text>
    </g>
  );
}
