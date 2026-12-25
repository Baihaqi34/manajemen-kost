import type { ReactNode } from "react";

/** Satu balok kosong. Ukurannya mengikuti isi yang akan menggantikannya. */
export const Bone = ({ className }: { className: string }) => <div className={`rounded-md bg-marun/12 ${className}`} />;
const times = (n: number, draw: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => draw(i));

export function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <p role="status" className="sr-only">Memuat {label}...</p>
      <div aria-hidden className="kerangka grid gap-5">{children}</div>
    </>
  );
}

export const TitleBone = () => <div><Bone className="h-8 w-56 max-w-full sm:h-12 sm:w-80" /><Bone className="mt-3 h-5 w-full max-w-xl" /></div>;
export const FoldBone = () => <Bone className="h-11 w-44" />;

/** Daftar booking, penghuni, atau tipe kamar */
export const ListBone = ({ rows = 4 }: { rows?: number }) => (
  <div className="rounded-lg border border-marun/15 bg-white px-4 sm:px-6">
    {times(rows, (i) => (
      <div key={i} className="grid gap-4 border-b border-marun/15 py-5 last:border-0 md:grid-cols-[1.2fr_1fr_auto] md:items-center">
        <div><Bone className="h-6 w-44" /><Bone className="mt-3 h-4 w-32" /></div>
        <div><Bone className="h-5 w-28" /><Bone className="mt-2.5 h-4 w-52 max-w-full" /></div>
        <Bone className="h-11 w-32" />
      </div>
    ))}
  </div>
);

export const RoomsBone = () => (
  <div className="grid gap-6 rounded-lg border border-marun/15 bg-white p-4 sm:p-6">
    <div className="border-b border-marun/15 pb-5"><Bone className="h-8 w-52 sm:h-10" /><Bone className="mt-2.5 h-4 w-48" /><div className="mt-5 flex gap-3"><Bone className="h-11 w-40" /><Bone className="h-11 w-36" /></div></div>
    {times(3, (f) => (
      <div key={f}>
        <Bone className="mb-3 h-7 w-28" />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(6.4rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] sm:gap-3">{times(6, (i) => <Bone key={i} className="h-24" />)}</div>
      </div>
    ))}
  </div>
);

/** Editor denah: bidang gambar di kiri, alat di kanan */
export const EditorBone = () => (
  <div className="grid gap-6 rounded-lg border border-marun/15 bg-white p-4 sm:p-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
    <div className="grid h-[50svh] place-items-center rounded-md bg-ubin p-6 lg:h-[68svh]"><div className="h-4/5 w-3/5 rounded-md border-8 border-marun/15 bg-white/70" /></div>
    <div className="grid content-start gap-6">
      <div><Bone className="h-6 w-48" /><Bone className="mt-3 h-4 w-full" /></div>
      <div className="flex flex-wrap gap-2">{times(7, (i) => <Bone key={i} className={`h-11 ${i % 2 ? "w-28" : "w-22"}`} />)}</div>
      <Bone className="h-11 w-36" />
    </div>
  </div>
);
