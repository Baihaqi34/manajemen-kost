/**
 * Ekstensi antivirus menitipkan atribut seperti bis_skin_checked ke setiap div sebelum React berjalan,
 * lalu Next.js menampilkannya sebagai error hydration saat pengembangan. Atribut itu dibuang di sini.
 * Ditulis sebagai skrip di layout, jadi fungsi ini tidak boleh memakai apa pun dari luar.
 */
export function dropExtensionNoise() {
  const names = ["bis_skin_checked", "bis_size", "bis_id"];
  const clean = (el: Element) => names.forEach((n) => el.hasAttribute(n) && el.removeAttribute(n));
  const watch = new MutationObserver((list) => list.forEach((m) => clean(m.target as Element)));
  watch.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: names });
  document.querySelectorAll(names.map((n) => `[${n}]`).join()).forEach(clean);
  // Setelah halaman siap, atributnya tidak lagi mengganggu
  addEventListener("load", () => setTimeout(() => watch.disconnect(), 15_000));
}
