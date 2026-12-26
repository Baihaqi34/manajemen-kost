"use client";

import { faArrowUpRightFromSquare, faBars, faBed, faChartSimple, faDoorOpen, faGear, faInbox, faMapLocationDot, faReceipt, faRightFromBracket, faUsers, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { unstable_rethrow, usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { ask, failure } from "../../alert";
import { LinkIcon, Spinner } from "../../busy";
import { logout } from "../actions";

const MENU = [{ title: "Sehari-hari", links: [
  { href: "/admin", label: "Ringkasan", icon: faChartSimple },
  { href: "/admin/booking", label: "Booking", icon: faInbox },
  { href: "/admin/penghuni", label: "Penghuni", icon: faUsers },
  { href: "/admin/tagihan", label: "Tagihan", icon: faReceipt },
  { href: "/admin/kamar", label: "Kamar dan lantai", icon: faDoorOpen },
] }, { title: "Data kos", links: [
  { href: "/admin/tipe", label: "Tipe kamar", icon: faBed },
  { href: "/admin/denah", label: "Denah kos", icon: faMapLocationDot },
  { href: "/admin/pengaturan", label: "Pengaturan", icon: faGear },
] }];
const row = "flex min-h-11 w-full items-center gap-3.5 rounded-md px-3.5 font-semibold transition-colors hover:bg-white/10 focus-visible:outline-white";

function LogoutButton() {
  const [pending, start] = useTransition();
  async function leave() {
    if (!(await ask("Keluar dari dashboard?", "Anda perlu login lagi untuk membukanya.", "Keluar", false))) return;
    start(async () => {
      try {
        await logout();
      } catch (e) {
        unstable_rethrow(e); // Pindah ke halaman login juga lewat sini
        failure("Periksa koneksi lalu coba lagi.", "Belum keluar");
      }
    });
  }
  return (
    <button type="button" disabled={pending} aria-busy={pending} onClick={leave} className={row}>
      <span className="w-5 text-center">{pending ? <Spinner /> : <FontAwesomeIcon icon={faRightFromBracket} />}</span>{pending ? "Keluar..." : "Keluar"}
    </button>
  );
}

export function Sidebar({ name, waiting }: { name: string; waiting: number }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky top-0 z-40 bg-malam text-white lg:h-svh" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <div className="flex h-16 items-center justify-between gap-3 px-5 lg:h-20">
        <p className="truncate font-display text-2xl font-bold">{name}</p>
        <button type="button" aria-expanded={open} aria-controls="menu-admin" aria-label={open ? "Tutup menu" : "Buka menu"} onClick={() => setOpen(!open)} className="-mr-2.5 grid size-11 shrink-0 place-items-center text-xl focus-visible:outline-white lg:hidden">
          <FontAwesomeIcon icon={open ? faXmark : faBars} />
        </button>
      </div>
      <div id="menu-admin" className={`${open ? "flex" : "hidden"} absolute inset-x-0 top-16 max-h-[calc(100svh-4rem)] flex-col overflow-y-auto bg-malam px-3 pb-4 shadow-xl lg:static lg:flex lg:h-[calc(100svh-5rem)] lg:shadow-none`}>
        <nav aria-label="Menu admin" className="grid gap-5">
          {MENU.map((m) => <div key={m.title} className="grid gap-1"><p className="px-3.5 pb-1 text-sm text-white/75">{m.title}</p>{m.links.map((l) => {
            const active = l.href === "/admin" ? path === l.href : path.startsWith(l.href);
            return (
              <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)} className={`${row} aria-[current=page]:bg-tembok aria-[current=page]:text-marun`}>
                <LinkIcon><FontAwesomeIcon icon={l.icon} /></LinkIcon>{l.label}
                {l.href === "/admin/booking" && waiting > 0 && <span className="ml-auto rounded-full bg-telat px-2.5 py-0.5 text-sm text-white"><span className="sr-only">Menunggu jawaban: </span>{waiting}</span>}
              </Link>
            );
          })}</div>)}
        </nav>
        <div className="mt-3 grid gap-1 border-t border-white/20 pt-3 lg:mt-auto">
          <Link href="/" className={row}><LinkIcon><FontAwesomeIcon icon={faArrowUpRightFromSquare} /></LinkIcon>Lihat situs</Link>
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}
