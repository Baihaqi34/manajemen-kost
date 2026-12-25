"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export const Spinner = ({ className = "" }: { className?: string }) => (
  <span aria-hidden className={`inline-block size-[1.1em] shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent align-[-0.2em] ${className}`} />
);

/** Isi tombol selama aksinya berjalan */
export const Busy = ({ children }: { children: ReactNode }) => <><Spinner className="mr-2.5" />{children}</>;

/** Di dalam Link. Tempatnya sudah disediakan supaya tulisan tidak bergeser. */
export function LinkSpinner({ className = "" }: { className?: string }) {
  const { pending } = useLinkStatus();
  return <Spinner className={`${pending ? "" : "invisible"} ${className}`} />;
}

/** Ikon di dalam Link yang berganti menjadi putaran selama halaman dibuka */
export function LinkIcon({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className="w-5 text-center">{pending ? <Spinner /> : children}</span>;
}

/** Tombol untuk form dengan action biasa */
export function SubmitButton({ icon, label, busy, className }: { icon: ReactNode; label: string; busy: string; className: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className={className}><span className="w-5 text-center">{pending ? <Spinner /> : icon}</span>{pending ? busy : label}</button>;
}
