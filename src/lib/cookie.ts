/** Sesi hanya dibaca server, jadi JavaScript di browser tidak boleh melihatnya. */
export const COOKIE = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" } as const;
