// Posisi bintang ditulis tetap, supaya gambar di server dan browser selalu sama.
const STARS = [[4, 12], [41, 46], [16, 4], [42, 20], [31, 4], [39, 32], [44, 13], [50, 38], [57, 9], [63, 24], [69, 5], [74, 33], [81, 15], [90, 28], [96, 8], [3, 60], [40, 62], [47, 55]];
const ROOFS = "M0 200V120h70V88h54v32h40V64h16V44h10v20h44v72h52V96l42-26 42 26v40h58V76h72v52h46v-24h62v32h48V60h34V36h8v24h38v76h60v-28l36-22 36 22v28h64V84h80v44h52v-32h66v104z";
const WINDOWS = [[22, 138], [46, 158], [590, 126], [700, 82], [722, 112], [842, 122], [936, 104], [966, 104], [1050, 116]];

/** Langit siang atau malam dan atap kampung di belakang gedung */
export function Sky() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {STARS.map(([x, y], i) => <span key={i} className={`bintang absolute rounded-full bg-lampu siang:hidden ${y > 5 && y < 36 ? "max-lg:hidden" : ""}`} style={{ left: `${x}%`, top: `${y}%`, width: i % 3 ? 2 : 4, height: i % 3 ? 2 : 4, animationDelay: `${(i * 0.7) % 5}s` }} />)}
      <span className="absolute top-[9%] right-[7%] size-12 rounded-full bg-lampu transition-colors duration-1000 siang:bg-[#ffcf4a] siang:shadow-[0_0_0_10px_#ffcf4a55,0_0_0_22px_#ffcf4a2e] sm:size-20 lg:right-[44%]" />
      <span className="awan absolute top-[20%] left-[42%] h-5 w-36 max-lg:hidden rounded-full bg-[#1c5763] siang:bg-white lg:h-8 lg:w-64" />
      <span className="awan absolute top-[13%] left-[68%] h-4 w-28 rounded-full bg-[#1c5763] siang:bg-white [animation-delay:-14s] lg:h-7 lg:w-52" />
      <svg viewBox="0 0 1120 200" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[34%] w-full">
        <path d={ROOFS} className="fill-[#184f5b] siang:fill-[#84c3d2]" />
        {WINDOWS.map(([x, y], i) => <rect key={i} x={x} y={y} width="9" height="12" fill="var(--color-lampu)" className={`jendela-jauh siang:hidden ${x < 100 ? "max-xl:hidden" : "max-lg:hidden"}`} style={{ animationDelay: `${(i * 2.3) % 9}s` }} />)}
      </svg>
    </div>
  );
}

/** Kucing di atas atap */
export const Cat = () => (
  <svg viewBox="0 0 74 48" aria-hidden className="h-8 w-12 lg:h-11 lg:w-17">
    <path className="ekor stroke-lampu siang:stroke-[#e8863a]" d="M20 42C4 44 2 28 9 20" fill="none" strokeWidth="6" strokeLinecap="round" />
    <path d="M16 48c0-18 12-26 28-24V6l8 6h8l8-6v18c0 8-6 12-12 12v12z" className="fill-lampu siang:fill-[#e8863a]" />
    <g className="kedip" fill="var(--color-marun)"><circle cx="52" cy="20" r="2" /><circle cx="61" cy="20" r="2" /></g>
  </svg>
);
