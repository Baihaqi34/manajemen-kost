"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { ask, askDate, failure, success, type AskDate } from "../alert";
import { Busy } from "../busy";
import type { State } from "./actions";
import { danger } from "./ui";

type Props = {
  action: (state: State, form: FormData) => Promise<State>;
  fields?: Record<string, string | number>;
  label: string;
  button: string;
  className?: string;
  /** Pesan setelah berhasil */
  done: string;
  /** Pertanyaan sebelum aksi dijalankan, dan penjelasannya */
  confirm?: string;
  detail?: string;
  /** Pertanyaannya sekaligus meminta tanggal */
  date?: AskDate;
  ariaLabel?: string;
  /** Kosongkan isian setelah berhasil, untuk form tambah data */
  reset?: boolean;
  children?: ReactNode;
};

export function ActionForm({ action, fields = {}, label, button, className, done, confirm, detail, date, ariaLabel, reset, children }: Props) {
  const [state, run, pending] = useActionState(async (prev: State, data: FormData) => {
    const next = await action(prev, data);
    // Dipanggil di sini, bukan di useEffect, karena barisnya bisa hilang dari halaman setelah berhasil
    if (next.warn) failure(next.warn, "WhatsApp belum terkirim");
    else if (next.done) success(done);
    else if (next.error) failure(next.error);
    return next;
  }, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (reset && state.done) form.current?.reset(); }, [reset, state.done]);

  return (
    <form
      ref={form} className={className}
      onSubmit={async (e) => {
        // Dikirim manual supaya isian tidak hilang ketika ada yang salah
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        if (confirm && date) {
          const picked = await askDate(confirm, detail, label, date);
          if (!picked) return;
          data.set(date.name, picked);
        } else if (confirm && !(await ask(confirm, detail, label, button === danger))) return;
        startTransition(() => run(data));
      }}
    >
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <div><button disabled={pending} aria-busy={pending} aria-label={pending ? undefined : ariaLabel} className={button}>{pending ? <Busy>Memproses...</Busy> : label}</button></div>
    </form>
  );
}
