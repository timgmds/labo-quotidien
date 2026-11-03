export const ADMIN_COOKIE = "labo_admin";

/** Jeton de session admin dérivé du mot de passe (Web Crypto : utilisable dans le proxy comme côté serveur). */
export async function adminToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`${password}:labo-quotidien`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
