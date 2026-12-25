"use client";

import { allRooms, type Kos } from "@/lib/kos";
import { useChoice } from "./choice";

/** Kunci dengan gantungan nomor kamar. Berayun setiap kali kamar lain dipilih. */
export function KeyTag({ kos }: { kos: Kos }) {
  const { room } = useChoice();
  const no = allRooms(kos).find((r) => String(r.id) === room)?.no;
  return (
    <svg viewBox="0 0 320 250" aria-hidden className="mt-8 hidden h-[min(34svh,19rem)] w-auto lg:block">
      <circle cx="160" cy="16" r="9" fill="var(--color-marun)" />
      <g key={no ?? "kosong"} className="ayun">
        <circle cx="160" cy="46" r="27" fill="none" stroke="var(--color-marun)" strokeWidth="7" />
        <g transform="rotate(24 160 70)">
          <circle cx="160" cy="104" r="31" fill="none" stroke="var(--color-pintu)" strokeWidth="17" />
          <path d="M160 135v96M160 186h27M160 215h21" stroke="var(--color-pintu)" strokeWidth="17" />
        </g>
        <g transform="rotate(-20 160 70)">
          <path d="M126 104l34-32 34 32v112a10 10 0 0 1-10 10h-48a10 10 0 0 1-10-10z" fill={no ? "var(--color-telat)" : "white"} />
          <circle cx="160" cy="95" r="7" fill="var(--color-tembok)" />
          <text x="160" y="172" textAnchor="middle" fontSize={no && no.length > 3 ? 24 : 34} fontWeight="700" fill={no ? "white" : "var(--color-marun)"} className="font-display">{no ?? "?"}</text>
        </g>
      </g>
    </svg>
  );
}
