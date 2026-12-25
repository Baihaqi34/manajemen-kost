"use client";

import { setSky } from "@/lib/sky";
import { useEffect } from "react";

/** Mengganti langit saat jamnya berubah selagi halaman terbuka */
export function SkyClock() {
  useEffect(() => {
    setSky();
    const timer = setInterval(setSky, 60_000);
    return () => clearInterval(timer);
  }, []);
  return null;
}
