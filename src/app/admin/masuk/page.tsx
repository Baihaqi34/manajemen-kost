import { connected, isAdmin, sessionClient } from "@/lib/supabase";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LinkSpinner } from "../../busy";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (connected && (await isAdmin(await sessionClient()))) redirect("/admin");
  return (
    <main className="grid min-h-svh place-items-center bg-malam px-5 py-8">
      <div className="w-full max-w-md">
        <div className="rounded-md bg-white p-6 sm:p-9">
          <h1 className="judul text-4xl">Masuk admin</h1>
          <p className="mt-2 text-marun/80">Khusus pengelola kos.</p>
          {!connected && <p className="mt-5 rounded-md bg-lampu p-3.5"><strong>Supabase belum disambungkan.</strong> Ikuti langkah pemasangan di README.md.</p>}
          <LoginForm disabled={!connected} />
        </div>
        <Link href="/" className="mt-4 inline-block py-3 font-semibold text-white underline underline-offset-4 focus-visible:outline-white">Kembali ke halaman kos<LinkSpinner className="ml-2.5" /></Link>
      </div>
    </main>
  );
}
