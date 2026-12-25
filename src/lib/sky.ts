/**
 * Menandai halaman siang (06.00-17.59 WIB) atau malam. Warnanya diatur dengan varian `siang:`.
 * Isinya juga ditulis sebagai skrip di layout, jadi fungsi ini tidak boleh memakai apa pun dari luar.
 */
export function setSky() {
  const hour = (new Date().getUTCHours() + 7) % 24;
  document.documentElement.setAttribute("data-langit", hour >= 6 && hour < 18 ? "siang" : "malam");
}
