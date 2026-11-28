// Supabase Auth memakai email. Staf login pakai username, jadi username dipetakan ke email internal
// (tidak pernah dikirimi email). Hanya dipakai di server.
const DOMAIN = process.env.STAFF_EMAIL_DOMAIN ?? "qorder.internal";

export const USERNAME_RE = /^[a-z0-9_.]{3,24}$/;
export const normalizeUsername = (value: string) => value.trim().toLowerCase();
// Username unik PER TOKO, tapi email di Supabase Auth harus unik global, jadi slug toko ikut dipakai.
export const usernameToEmail = (username: string, tenantSlug: string) => `${normalizeUsername(username)}@${tenantSlug}.${DOMAIN}`;
