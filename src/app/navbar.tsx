"use client";

import { faBars, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Brand } from "./brand";
import { LinkSpinner } from "./busy";

export function Navbar({ name, nav }: { name: string; nav: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const [here, setHere] = useState("");
  // Menandai bagian yang sedang memenuhi tengah layar
  useEffect(() => {
    const watch = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) setHere(`#${e.target.id}`); }, { rootMargin: "-50% 0px -49% 0px" });
    document.querySelectorAll("main > section[id], footer[id]").forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, []);
  return (
    <header className="sticky top-0 z-40 bg-malam text-white" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
        <Brand name={name} />
        <nav aria-label="Menu utama" className="hidden gap-2 font-semibold md:flex">
          {nav.map((n) => <a key={n.href} href={n.href} aria-current={here === n.href ? "location" : undefined} className="relative rounded-md px-3 py-2.5 after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-tembok after:transition-transform after:duration-300 hover:after:scale-x-100 focus-visible:outline-white aria-[current]:after:scale-x-100">{n.label}</a>)}
        </nav>
        <div className="flex shrink-0 items-center gap-1 md:gap-3">
          <Link href="/admin" prefetch={false} className="relative hidden rounded-md px-3 py-2.5 font-semibold underline-offset-8 hover:underline focus-visible:outline-white md:block"><LinkSpinner className="absolute top-3.5 -left-3" />Masuk admin</Link>
          <a href="#booking" onClick={() => setOpen(false)} className="grid min-h-11 place-items-center rounded-md bg-tembok px-4 font-bold text-marun hover:bg-white focus-visible:outline-white">Booking</a>
          <button type="button" aria-expanded={open} aria-controls="menu-hp" aria-label={open ? "Tutup menu" : "Buka menu"} onClick={() => setOpen(!open)} className="-mr-2.5 grid size-11 place-items-center text-xl focus-visible:outline-white md:hidden">
            <FontAwesomeIcon icon={open ? faXmark : faBars} />
          </button>
        </div>
      </div>
      {open && (
        <nav id="menu-hp" aria-label="Menu utama" className="absolute inset-x-0 top-16 border-t border-white/20 bg-malam px-5 pb-5 shadow-xl md:hidden">
          {nav.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="block border-b border-white/15 py-4 font-display text-xl font-semibold focus-visible:outline-white">{n.label}</a>
          ))}
          <Link href="/admin" prefetch={false} className="flex items-center justify-between py-4 font-display text-xl font-semibold focus-visible:outline-white">Masuk admin<LinkSpinner /></Link>
        </nav>
      )}
    </header>
  );
}
