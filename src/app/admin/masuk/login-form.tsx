"use client";

import { useActionState, useEffect } from "react";
import { failure } from "../../alert";
import { Busy } from "../../busy";
import { login } from "../actions";

const input = "mt-1.5 block h-12 w-full rounded-md border border-marun/50 bg-white px-3.5 text-base";

export function LoginForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(login, {});
  useEffect(() => { if (state.error) failure(state.error, "Belum bisa masuk"); }, [state]);
  return (
    <form action={action} className="mt-7 grid gap-4">
      <div><label htmlFor="email" className="font-semibold">Email</label><input id="email" name="email" type="email" autoComplete="username" required className={input} /></div>
      <div><label htmlFor="password" className="font-semibold">Kata sandi</label><input id="password" name="password" type="password" autoComplete="current-password" required className={input} /></div>
      <button disabled={disabled || pending} className="mt-1 min-h-13 rounded-md bg-marun px-6 font-bold text-white transition-colors hover:bg-pintu disabled:cursor-not-allowed disabled:opacity-60">{pending ? <Busy>Memeriksa...</Busy> : "Masuk"}</button>
    </form>
  );
}
