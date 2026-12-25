import type { NextConfig } from "next";

const config: NextConfig = {
  // Folder induk berisi projek lain, jadi root ditetapkan eksplisit.
  turbopack: { root: import.meta.dirname },
};

export default config;
