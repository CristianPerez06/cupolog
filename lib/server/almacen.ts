// Dónde viven los pins: en Supabase si hay configuración válida; si no, en
// memoria del servidor y en .data/pins.json. En Vercel el disco es de solo
// lectura: ahí, sin Supabase, los pins quedan solo en memoria.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { configSupabase } from "@/lib/config-supabase";
import type { Pin, TipoPin } from "@/lib/tipos";

const ARCHIVO = join(process.cwd(), ".data", "pins.json");

export type NuevoPin = { lat: number; lon: number; tipo: TipoPin; nota: string | null };

let cliente: SupabaseClient | null | undefined;

function supabase(): SupabaseClient | null {
  if (cliente === undefined) {
    const config = configSupabase();
    cliente = config ? createClient(config.url, config.key, { auth: { persistSession: false } }) : null;
  }
  return cliente;
}

export function usaSupabase(): boolean {
  return supabase() != null;
}

let version = 0;

/** Sube con cada alta o baja hecha en esta instancia del servidor. */
export function versionPins(): number {
  return version;
}

// --- almacenamiento local ---
let locales: Promise<Pin[]> | null = null;

function cargarLocales(): Promise<Pin[]> {
  locales ??= readFile(ARCHIVO, "utf8")
    .then((texto) => JSON.parse(texto) as Pin[])
    .catch(() => []);
  return locales;
}

async function guardarLocales(pins: Pin[]) {
  try {
    await mkdir(join(process.cwd(), ".data"), { recursive: true });
    await writeFile(ARCHIVO, JSON.stringify(pins, null, 1) + "\n");
  } catch (error) {
    // Disco de solo lectura (Vercel): los pins quedan en memoria.
    console.warn(`No se pudo escribir ${ARCHIVO}; los pins quedan en memoria: ${(error as Error).message}`);
  }
}

const porFecha = (a: Pin, b: Pin) => a.creado_en.localeCompare(b.creado_en);

// --- operaciones ---

export async function listarPins(): Promise<Pin[]> {
  const sb = supabase();
  if (sb) {
    const { data, error } = await sb.from("pins").select("id, lat, lon, tipo, nota, creado_en").order("creado_en");
    if (error) throw new Error(`Supabase: ${error.message}`);
    return (data ?? []) as Pin[];
  }
  return [...(await cargarLocales())].sort(porFecha);
}

export async function crearPin(nuevo: NuevoPin): Promise<Pin> {
  const sb = supabase();
  let pin: Pin;
  if (sb) {
    const { data, error } = await sb.from("pins").insert(nuevo).select("id, lat, lon, tipo, nota, creado_en").single();
    if (error) throw new Error(`Supabase: ${error.message}`);
    pin = data as Pin;
  } else {
    pin = { id: randomUUID(), ...nuevo, creado_en: new Date().toISOString() };
    const pins = await cargarLocales();
    pins.push(pin);
    await guardarLocales(pins);
  }
  version++;
  return pin;
}

export async function borrarPin(id: string): Promise<void> {
  const sb = supabase();
  if (sb) {
    const { error } = await sb.from("pins").delete().eq("id", id);
    if (error) throw new Error(`Supabase: ${error.message}`);
  } else {
    const pins = await cargarLocales();
    const i = pins.findIndex((p) => p.id === id);
    if (i >= 0) {
      pins.splice(i, 1);
      await guardarLocales(pins);
    }
  }
  version++;
}

export async function borrarTodos(): Promise<void> {
  const sb = supabase();
  if (sb) {
    const { error } = await sb.from("pins").delete().not("id", "is", null);
    if (error) throw new Error(`Supabase: ${error.message}`);
  } else {
    const pins = await cargarLocales();
    pins.length = 0;
    await guardarLocales(pins);
  }
  version++;
}

/** Los pins para una ruta o el flete: si no se pueden leer, se calcula sin ellos. */
export async function pinsParaCalcular(): Promise<Pin[]> {
  try {
    return await listarPins();
  } catch (error) {
    console.error("No se pudieron leer los pins; se calcula sin ellos:", (error as Error).message);
    return [];
  }
}
