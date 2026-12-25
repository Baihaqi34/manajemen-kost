import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
import type { Metadata } from "next";
import { Figtree, Gabarito } from "next/font/google";
import type { ReactNode } from "react";
import { dropExtensionNoise } from "@/lib/extension-noise";
import { setSky } from "@/lib/sky";
import "./globals.css";

config.autoAddCss = false; // CSS ikon sudah diimpor di atas

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const gabarito = Gabarito({ subsets: ["latin"], variable: "--font-gabarito" });

export const metadata: Metadata = {
  title: "Kos bulanan",
  description: "Lihat kamar yang masih kosong, denah, harga, dan fasilitas kos.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // Ekstensi browser sering menambah atribut di html dan body sebelum React berjalan. Isi di dalamnya tetap diperiksa.
  return (
    <html lang="id" className={`${figtree.variable} ${gabarito.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="bg-white font-sans text-marun antialiased" suppressHydrationWarning>
        {process.env.NODE_ENV === "development" && <script dangerouslySetInnerHTML={{ __html: `(${dropExtensionNoise})()` }} />}
        {/* Dijalankan sebelum halaman tampil, supaya langitnya tidak berkedip dari malam ke siang */}
        <script dangerouslySetInnerHTML={{ __html: `(${setSky})()` }} />
        {children}
      </body>
    </html>
  );
}
