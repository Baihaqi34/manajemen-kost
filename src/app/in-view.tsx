"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Adegan di dalamnya hanya bergerak selama terlihat. Lihat .adegan di globals.css. */
export function InView({ className = "", children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new IntersectionObserver(([e]) => el.toggleAttribute("data-terlihat", e.isIntersecting), { threshold: 0.2 });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <div ref={box} className={`adegan ${className}`}>{children}</div>;
}
