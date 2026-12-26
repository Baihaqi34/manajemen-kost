import type { NextConfig } from "next";

const config: NextConfig = {
  // Folder induk berisi projek lain, jadi root ditetapkan eksplisit.
  turbopack: { root: import.meta.dirname },
  // Supaya npm run dev bisa dicoba dari HP di Wi-Fi yang sama. Tidak berpengaruh setelah online.
  allowedDevOrigins: ["192.168.100.*"],
};

export default config;
