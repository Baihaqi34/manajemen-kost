import { faMotorcycle } from "@fortawesome/free-solid-svg-icons";
import type { ReactNode } from "react";
import { InView } from "./in-view";

const C = { marun: "#3a0f22", tembok: "#f5b8c6", bayang: "#e497aa", pintu: "#1c6f7d", malam: "#12414c", lampu: "#fff0cf", merah: "#b3123f", putih: "#fff" };

const [bikeW, bikeH, , , bikePath] = faMotorcycle.icon;
const Bike = ({ x, y, fill, delay }: { x: number; y: number; fill: string; delay: string }) => (
  <g className="gerak motor" style={{ animationDelay: delay }}><svg x={x} y={y} width="112" height="90" viewBox={`0 0 ${bikeW} ${bikeH}`}><path d={String(bikePath)} fill={fill} /></svg></g>
);

const Lamp = ({ x }: { x: number }) => (
  <g className="gerak lampu-gantung"><path d={`M${x} 0v52`} stroke={C.marun} strokeWidth="3" /><path d={`M${x - 26} 78a26 26 0 0 1 52 0z`} fill={C.merah} /><circle cx={x} cy="82" r="8" fill={C.lampu} /></g>
);

const Washer = ({ x }: { x: number }) => (
  <g><rect x={x} y="236" width="92" height="104" rx="6" fill={C.putih} /><circle cx={x + 46} cy="296" r="29" fill={C.pintu} /><g className="gerak drum"><circle cx={x + 46} cy="296" r="19" fill={C.malam} /><path d={`M${x + 34} 290q12-10 24 0M${x + 36} 304q10 8 20 0`} fill="none" stroke={C.tembok} strokeWidth="6" strokeLinecap="round" /></g><path d={`M${x + 12} 252h32`} stroke={C.bayang} strokeWidth="6" /><circle cx={x + 76} cy="252" r="5" fill={C.merah} /></g>
);

const SPACES: { name: string; text: string; wall: string; art: ReactNode }[] = [
  {
    name: "Parkiran", text: "Beratap, untuk satu motor per kamar.", wall: C.pintu,
    art: <><path d="M0 40h300v26H0z" fill={C.merah} /><path d="M30 66v274M270 66v274" stroke={C.putih} strokeWidth="8" /><Bike x={38} y={253} fill={C.tembok} delay="0.5s" /><Bike x={150} y={253} fill={C.lampu} delay="0s" /></>,
  },
  {
    name: "Dapur", text: "Kompor, kulkas, dan rak untuk tiap kamar.", wall: C.tembok,
    art: <><Lamp x={140} /><path d="M24 130h96M24 178h96" stroke={C.marun} strokeWidth="5" /><path d="M34 106h18v24H34zM60 98h14v32H60zM84 112h24v18H84z" fill={C.pintu} /><path d="M36 154h26v24H36zM74 160h32v18H74z" fill={C.merah} /><rect x="16" y="240" width="172" height="100" fill={C.putih} /><rect x="16" y="232" width="172" height="12" fill={C.marun} /><path d="M102 250v84" stroke={C.bayang} strokeWidth="4" /><path className="gerak uap" d="M78 184c-6-8 6-12 0-20M100 184c-6-8 6-12 0-20" fill="none" stroke={C.putih} strokeWidth="5" strokeLinecap="round" /><path d="M58 200h64v30H58z" fill={C.malam} /><path d="M46 210h12M122 210h12M84 192h12" stroke={C.malam} strokeWidth="6" /><rect x="206" y="138" width="78" height="202" rx="8" fill={C.pintu} /><path d="M206 212h78M218 164v30M218 228v44" stroke={C.putih} strokeWidth="5" /></>,
  },
  {
    name: "Ruang cuci", text: "Dua mesin cuci dan tali jemuran.", wall: C.lampu,
    art: <><path d="M0 92Q150 122 300 92" fill="none" stroke={C.marun} strokeWidth="3" /><path className="gerak jemuran" d="M36 98l28 4 20 2 16 20-14 12-6-8v52H40v-52l-8 6-12-16z" fill={C.merah} /><path className="gerak jemuran" style={{ animationDelay: "-1.1s" }} d="M132 107h56l4 84h-24l-7-52-8 52h-24z" fill={C.malam} /><rect className="gerak jemuran" style={{ animationDelay: "-0.5s" }} x="222" y="102" width="48" height="66" fill={C.bayang} /><Washer x={44} /><Washer x={160} /></>,
  },
  {
    name: "Teras", text: "Tempat duduk untuk menerima tamu.", wall: C.malam,
    art: <><Lamp x={190} /><path d="M110 250h150v22H110z" fill={C.tembok} /><path d="M110 196h150v36H110z" fill={C.tembok} /><path d="M124 196v144M246 196v144" stroke={C.putih} strokeWidth="7" /><path d="M34 278h52l-8 62H42z" fill={C.merah} /><path className="gerak daun-pot" d="M60 278C54 236 28 226 20 192c30 8 40 34 40 60 2-40 12-66 34-82 4 40-20 70-34 108z" fill={C.pintu} /></>,
  },
];

export function SharedSpaces() {
  return (
    <InView><ul className="mt-5 grid grid-cols-2 gap-y-4 sm:mt-8 lg:[@media(max-height:700px)]:mt-4 md:flex">
      {SPACES.map((s) => (
        <li key={s.name} className="min-w-0 transition-[flex-grow] duration-500 ease-out md:flex-[1_1_0%] md:hover:grow-[1.5]">
          <svg viewBox="0 0 300 360" aria-hidden preserveAspectRatio="xMidYMax slice" className="block h-[24svh] w-full md:h-[54svh]" style={{ background: s.wall }}>
            {s.art}
            <rect y="340" width="300" height="20" fill={C.putih} />
            <rect y="350" width="300" height="10" fill={C.bayang} />
          </svg>
          <h3 className="mt-3 px-5 font-display text-xl font-bold sm:text-2xl lg:px-8">{s.name}</h3>
          <p className="mt-1 max-w-72 px-5 text-sm text-marun/80 sm:text-base lg:px-8">{s.text}</p>
        </li>
      ))}
    </ul></InView>
  );
}
