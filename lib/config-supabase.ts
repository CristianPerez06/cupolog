// Configuración de Supabase, compartida por el servidor y el navegador.
//
// Lección: con variables de ejemplo cargadas en Vercel, el servidor intentaba
// conectarse, fallaba, y la ruta quedaba girando para siempre. Por eso los
// valores que parecen de ejemplo cuentan como ausentes.

export type ConfigSupabase = { url: string; key: string };

const PARECE_EJEMPLO = /your|tu-|xxx|<|>|placeholder|example|ejemplo|changeme/i;

/** `{ url, key }` si hay una configuración usable; null si no. */
export function configSupabase(
  // Se nombran literalmente para que Next las incluya en el navegador.
  url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
): ConfigSupabase | null {
  const u = url?.trim();
  const k = key?.trim();
  if (!u || !k) return null;
  let direccion: URL;
  try {
    direccion = new URL(u);
  } catch {
    return null;
  }
  const local = direccion.hostname === "localhost" || direccion.hostname === "127.0.0.1";
  if (direccion.protocol !== "https:" && !local) return null;
  if (PARECE_EJEMPLO.test(u) || PARECE_EJEMPLO.test(k)) return null;
  if (k.length < 20) return null;
  return { url: u, key: k };
}
