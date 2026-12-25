import type { SweetAlertOptions } from "sweetalert2";

const button = "min-h-11 rounded-md border px-5 font-semibold transition-colors active:translate-y-0.5 active:shadow-none";
const solid = `${button} border-pintu bg-pintu text-white shadow-[0_3px_0_var(--color-malam)] hover:bg-malam`;
const red = `${button} border-telat bg-telat text-white shadow-[0_3px_0_var(--color-marun)] hover:bg-marun`;
const outline = `${button} border-marun/60 bg-white text-marun shadow-[0_3px_0_var(--color-bayang)] hover:bg-tembok`;

/**
 * Pustakanya baru diunduh saat dipakai, supaya landing page tetap ringan.
 * Selalu pakai titleText dan text, bukan title dan html: nama pemesan diisi pengunjung dan tidak boleh dibaca sebagai HTML.
 */
async function open({ danger, ...options }: Omit<SweetAlertOptions, "title" | "html" | "footer"> & { danger?: boolean }) {
  const { default: Swal } = await import("sweetalert2");
  return Swal.fire({
    heightAuto: false, buttonsStyling: false, width: "26rem",
    customClass: {
      popup: "rounded-md! text-marun!", title: "judul text-2xl! text-marun! sm:text-3xl!", htmlContainer: "text-base! text-marun/80!",
      actions: "gap-3!", confirmButton: danger ? red : solid, cancelButton: outline,
      input: "mx-auto! mt-2! h-12! w-56! rounded-md! border-marun/50! px-3! text-base! text-marun! shadow-none!", inputLabel: "mt-4! font-semibold! text-marun!", validationMessage: "bg-lampu! text-base! text-marun!",
    },
    ...options,
  } as SweetAlertOptions);
}

/** Pesan berhasil. Tertutup sendiri, kecuali `stay` untuk pesan yang perlu dibaca. */
export function success(title: string, text?: string, stay = false) {
  open({ icon: "success", iconColor: "var(--color-pintu)", titleText: title, text, confirmButtonText: "Oke", ...(!stay && { timer: 2200, timerProgressBar: true }) })
    .catch((e) => console.error("Pesan berhasil gagal ditampilkan", e));
}

/** Pesan gagal. Tetap terbuka sampai ditutup, supaya sempat dibaca. */
export function failure(text: string, title = "Belum berhasil") {
  open({ icon: "error", iconColor: "var(--color-telat)", titleText: title, text, confirmButtonText: "Oke" })
    .catch((e) => console.error("Pesan gagal tidak bisa ditampilkan", e));
}

export async function ask(title: string, text: string | undefined, yes: string, danger: boolean) {
  const { isConfirmed } = await open({ icon: danger ? "warning" : "question", iconColor: danger ? "var(--color-telat)" : "var(--color-pintu)", titleText: title, text, confirmButtonText: yes, cancelButtonText: "Batal", showCancelButton: true, reverseButtons: true, focusCancel: danger, danger });
  return isConfirmed;
}

/** Tanggal yang bisa dipilih di dalam pertanyaan */
export type AskDate = { name: string; label: string; value: string; min: string; max: string };

/** Mengembalikan tanggal pilihannya, atau null jika dibatalkan */
export async function askDate(title: string, text: string | undefined, yes: string, date: AskDate) {
  const { isConfirmed, value } = await open({
    icon: "question", iconColor: "var(--color-pintu)", titleText: title, text, confirmButtonText: yes, cancelButtonText: "Batal", showCancelButton: true, reverseButtons: true,
    input: "date", inputLabel: date.label, inputValue: date.value, inputAttributes: { min: date.min, max: date.max },
    inputValidator: (v: string) => (!v ? "Pilih tanggalnya dulu." : v < date.min ? "Tanggalnya terlalu awal, sebelum tanggal masuk." : v > date.max ? "Paling lama satu tahun dari sekarang." : null),
  });
  return isConfirmed ? String(value) : null;
}
