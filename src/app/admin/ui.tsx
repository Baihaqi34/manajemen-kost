import { faCircleCheck, faClock, faTriangleExclamation, faXmark, type IconDefinition } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ReactNode } from "react";

export const input = "mt-1 block h-11 w-full min-w-0 rounded-md border border-marun/50 bg-white px-3 text-base text-marun";

// Bibir bawah membuat tombol terlihat bisa ditekan, dan hilang saat tombolnya turun
const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-4 font-semibold whitespace-nowrap transition-colors active:translate-y-0.5 active:shadow-none disabled:cursor-wait disabled:opacity-60";
export const solid = `${base} border-pintu bg-pintu text-white shadow-[0_3px_0_var(--color-malam)] hover:bg-malam`;
export const outline = `${base} border-marun/60 bg-white text-marun shadow-[0_3px_0_var(--color-bayang)] hover:bg-tembok`;
export const danger = `${base} border-telat bg-white text-telat shadow-[0_3px_0_var(--color-bayang)] hover:bg-telat hover:text-white`;

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`block min-w-0 font-semibold ${className}`}>{label}{children}</label>;
}

export function Title({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div>
      <h1 className="judul text-3xl sm:text-4xl">{children}</h1>
      {note && <p className="mt-2 max-w-2xl text-marun/80">{note}</p>}
    </div>
  );
}

/** Bidang putih untuk satu kelompok informasi */
export function Panel({ title, note, aside, className = "", children }: { title?: ReactNode; note?: ReactNode; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-lg border border-marun/15 bg-white p-4 sm:p-6 ${className}`}>
      {title && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h2 className="judul text-xl sm:text-2xl">{title}</h2>
            {note && <p className="mt-1.5 text-sm text-marun/80">{note}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

const TONES = {
  buruk: { look: "bg-telat text-white", icon: faTriangleExclamation },
  awas: { look: "bg-lampu text-marun ring-1 ring-marun/20 ring-inset", icon: faClock },
  baik: { look: "bg-ubin text-malam", icon: faCircleCheck },
};
export type Tone = keyof typeof TONES;

/** Tanda status. Selalu memakai ikon dan teks, tidak hanya warna. */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${TONES[tone].look}`}><FontAwesomeIcon icon={TONES[tone].icon} className="text-xs" />{children}</span>;
}

/** Tombol yang membuka form di bawahnya. Selama terbuka, tombolnya menjadi "Tutup". */
export function Fold({ label, about, icon, primary, className = "", children }: { label: string; about?: string; icon: IconDefinition; primary?: boolean; className?: string; children: ReactNode }) {
  return (
    <details className={`group ${className}`}>
      <summary className={`${primary ? solid : outline} list-none [&::-webkit-details-marker]:hidden`}>
        <span className="contents group-open:hidden"><FontAwesomeIcon icon={icon} />{label}</span>
        <span className="hidden group-open:contents"><FontAwesomeIcon icon={faXmark} />Tutup</span>
        {about && <span className="sr-only">{about}</span>}
      </summary>
      <div className="mt-3 rounded-md bg-ubin p-4 pb-5 sm:p-5 sm:pb-6">{children}</div>
    </details>
  );
}
