// Dónde viven las asignaciones y los eventos del corredor: en Supabase si hay
// configuración válida; si no, en memoria del servidor y en .data/asignaciones.json
// y .data/eventos.json. Es el mismo patrón que los pins (lib/server/almacen.ts).
// Todo va separado por modo: lo que se confirma en la demo no aparece en vivo.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { configSupabase } from "@/lib/config-supabase";
import type { ModoCorredor } from "@/lib/tipos";
import {
  ESTADOS_ASIGNACION, TIPOS_EVENTO, TN_CAMION,
  type Asignacion, type EstadoAsignacion, type EventoTransportista,
} from "@/lib/tipos-corredor";

export type NuevaAsignacion = Omit<Asignacion, "id" | "estado" | "creadaEn" | "actualizadaEn"> & {
  estado?: EstadoAsignacion;
};
export type NuevoEvento = Omit<EventoTransportista, "id" | "momento"> & { momento?: string };

/** Un dato inválido: no se guarda nada. */
export class ErrorAlmacen extends Error {}

let cliente: SupabaseClient | null | undefined;

function supabase(): SupabaseClient | null {
  if (cliente === undefined) {
    const config = configSupabase();
    cliente = config ? createClient(config.url, config.key, { auth: { persistSession: false } }) : null;
  }
  return cliente;
}

let version = 0;

/** Sube con cada escritura hecha en esta instancia del servidor. */
export function versionCorredor(): number {
  return version;
}

// --- validación ---

const esModo = (x: unknown): x is ModoCorredor => x === "demo" || x === "vivo";
const esFecha = (x: unknown) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
const texto = (x: unknown) => typeof x === "string" && x.trim().length > 0;

function validarEstado(estado: unknown): asserts estado is EstadoAsignacion {
  if (!(ESTADOS_ASIGNACION as readonly unknown[]).includes(estado)) {
    throw new ErrorAlmacen(`Estado inválido: ${String(estado)}`);
  }
}

function validarAsignacion(n: NuevaAsignacion) {
  if (!esModo(n.modo)) throw new ErrorAlmacen(`Modo inválido: ${String(n.modo)}`);
  if (!texto(n.solicitudId) || !texto(n.loteId) || !texto(n.transportista)) {
    throw new ErrorAlmacen("Faltan la solicitud, el lote o el transportista");
  }
  if (!Number.isInteger(n.toneladas / TN_CAMION) || n.toneladas <= 0) {
    throw new ErrorAlmacen(`Toneladas inválidas: ${n.toneladas} (tienen que ser cupos de ${TN_CAMION} t)`);
  }
  if (!esFecha(n.dia)) throw new ErrorAlmacen(`Día inválido: ${String(n.dia)}`);
  if (typeof n.probAlAceptar !== "number" || !(n.probAlAceptar >= 0 && n.probAlAceptar <= 1)) {
    throw new ErrorAlmacen(`Probabilidad inválida: ${String(n.probAlAceptar)}`);
  }
  validarEstado(n.estado ?? "planificada");
}

function validarEvento(n: NuevoEvento) {
  if (!esModo(n.modo)) throw new ErrorAlmacen(`Modo inválido: ${String(n.modo)}`);
  if (!texto(n.asignacionId)) throw new ErrorAlmacen("Falta la asignación");
  if (!(TIPOS_EVENTO as readonly unknown[]).includes(n.tipo)) throw new ErrorAlmacen(`Evento inválido: ${String(n.tipo)}`);
  const coordenada = (x: unknown) => x === null || (typeof x === "number" && Number.isFinite(x));
  if (!coordenada(n.lat) || !coordenada(n.lon)) throw new ErrorAlmacen("Ubicación inválida");
}

// --- Supabase: snake_case solo acá ---

type FilaAsignacion = {
  id: string; modo: ModoCorredor; solicitud_id: string; lote_id: string; toneladas: number; dia: string;
  transportista: string; estado: EstadoAsignacion; prob_al_aceptar: number; creada_en: string; actualizada_en: string;
};
type FilaEvento = {
  id: string; modo: ModoCorredor; asignacion_id: string; tipo: EventoTransportista["tipo"];
  momento: string; lat: number | null; lon: number | null;
};

const COLUMNAS_ASIGNACION =
  "id, modo, solicitud_id, lote_id, toneladas, dia, transportista, estado, prob_al_aceptar, creada_en, actualizada_en";
const COLUMNAS_EVENTO = "id, modo, asignacion_id, tipo, momento, lat, lon";

const deFilaAsignacion = (f: FilaAsignacion): Asignacion => ({
  id: f.id, modo: f.modo, solicitudId: f.solicitud_id, loteId: f.lote_id, toneladas: f.toneladas, dia: f.dia,
  transportista: f.transportista, estado: f.estado, probAlAceptar: f.prob_al_aceptar,
  creadaEn: f.creada_en, actualizadaEn: f.actualizada_en,
});
const aFilaAsignacion = (a: Asignacion): FilaAsignacion => ({
  id: a.id, modo: a.modo, solicitud_id: a.solicitudId, lote_id: a.loteId, toneladas: a.toneladas, dia: a.dia,
  transportista: a.transportista, estado: a.estado, prob_al_aceptar: a.probAlAceptar,
  creada_en: a.creadaEn, actualizada_en: a.actualizadaEn,
});
const deFilaEvento = (f: FilaEvento): EventoTransportista => ({
  id: f.id, modo: f.modo, asignacionId: f.asignacion_id, tipo: f.tipo, momento: f.momento, lat: f.lat, lon: f.lon,
});
const aFilaEvento = (e: EventoTransportista): FilaEvento => ({
  id: e.id, modo: e.modo, asignacion_id: e.asignacionId, tipo: e.tipo, momento: e.momento, lat: e.lat, lon: e.lon,
});

function falla(error: { message: string } | null) {
  if (error) throw new Error(`Supabase: ${error.message}`);
}

// --- almacenamiento local ---

const carpeta = () => join(process.cwd(), ".data");
let asignacionesLocales: Promise<Asignacion[]> | null = null;
let eventosLocales: Promise<EventoTransportista[]> | null = null;

function leer<T>(archivo: string): Promise<T[]> {
  return readFile(join(carpeta(), archivo), "utf8")
    .then((t) => JSON.parse(t) as T[])
    .catch(() => []);
}

async function guardar(archivo: string, datos: unknown[]) {
  const ruta = join(carpeta(), archivo);
  try {
    await mkdir(carpeta(), { recursive: true });
    await writeFile(ruta, JSON.stringify(datos, null, 1) + "\n");
  } catch (error) {
    // Disco de solo lectura (Vercel): los datos quedan en memoria.
    console.warn(`No se pudo escribir ${ruta}; los datos quedan en memoria: ${(error as Error).message}`);
  }
}

const asignaciones = () => (asignacionesLocales ??= leer<Asignacion>("asignaciones.json"));
const eventos = () => (eventosLocales ??= leer<EventoTransportista>("eventos.json"));

// --- asignaciones ---

const porCreacion = (a: { creadaEn: string }, b: { creadaEn: string }) => a.creadaEn.localeCompare(b.creadaEn);

export async function listarAsignaciones(modo: ModoCorredor): Promise<Asignacion[]> {
  const sb = supabase();
  if (sb) {
    const { data, error } = await sb.from("corredor_asignaciones").select(COLUMNAS_ASIGNACION).eq("modo", modo).order("creada_en");
    falla(error);
    return ((data ?? []) as FilaAsignacion[]).map(deFilaAsignacion);
  }
  return (await asignaciones()).filter((a) => a.modo === modo).sort(porCreacion);
}

export async function obtenerAsignacion(id: string): Promise<Asignacion | null> {
  const sb = supabase();
  if (sb) {
    const { data, error } = await sb.from("corredor_asignaciones").select(COLUMNAS_ASIGNACION).eq("id", id).maybeSingle();
    falla(error);
    return data ? deFilaAsignacion(data as FilaAsignacion) : null;
  }
  return (await asignaciones()).find((a) => a.id === id) ?? null;
}

/** Crea varias asignaciones juntas: si una es inválida, no se guarda ninguna. */
export async function crearAsignaciones(nuevas: NuevaAsignacion[]): Promise<Asignacion[]> {
  nuevas.forEach(validarAsignacion);
  const ahora = new Date().toISOString();
  const creadas: Asignacion[] = nuevas.map((n) => ({
    id: randomUUID(), ...n, estado: n.estado ?? "planificada", creadaEn: ahora, actualizadaEn: ahora,
  }));
  if (creadas.length === 0) return [];
  const sb = supabase();
  if (sb) {
    // Un solo insert: Postgres guarda todas o ninguna.
    const { data, error } = await sb.from("corredor_asignaciones").insert(creadas.map(aFilaAsignacion)).select(COLUMNAS_ASIGNACION);
    falla(error);
    version++;
    return ((data ?? []) as FilaAsignacion[]).map(deFilaAsignacion);
  }
  const lista = await asignaciones();
  lista.push(...creadas);
  await guardar("asignaciones.json", lista);
  version++;
  return creadas;
}

/** Cambia el estado de una asignación. Quitar es pasar a `quitada`: no se borra. Null si no existe. */
export async function cambiarEstado(id: string, estado: EstadoAsignacion): Promise<Asignacion | null> {
  validarEstado(estado);
  const ahora = new Date().toISOString();
  const sb = supabase();
  if (sb) {
    const { data, error } = await sb
      .from("corredor_asignaciones").update({ estado, actualizada_en: ahora }).eq("id", id).select(COLUMNAS_ASIGNACION).maybeSingle();
    falla(error);
    if (data) version++;
    return data ? deFilaAsignacion(data as FilaAsignacion) : null;
  }
  const lista = await asignaciones();
  const a = lista.find((x) => x.id === id);
  if (!a) return null;
  a.estado = estado;
  a.actualizadaEn = ahora;
  await guardar("asignaciones.json", lista);
  version++;
  return { ...a };
}

// --- eventos ---

export async function listarEventos(modo: ModoCorredor, asignacionId?: string): Promise<EventoTransportista[]> {
  const sb = supabase();
  if (sb) {
    let consulta = sb.from("corredor_eventos").select(COLUMNAS_EVENTO).eq("modo", modo);
    if (asignacionId) consulta = consulta.eq("asignacion_id", asignacionId);
    const { data, error } = await consulta.order("momento");
    falla(error);
    return ((data ?? []) as FilaEvento[]).map(deFilaEvento);
  }
  return (await eventos())
    .filter((e) => e.modo === modo && (!asignacionId || e.asignacionId === asignacionId))
    .sort((a, b) => a.momento.localeCompare(b.momento));
}

/** Registra un evento del transportista. Qué estado sigue a cada evento lo decide el cambio 15. */
export async function crearEvento(nuevo: NuevoEvento): Promise<EventoTransportista> {
  validarEvento(nuevo);
  const evento: EventoTransportista = { id: randomUUID(), ...nuevo, momento: nuevo.momento ?? new Date().toISOString() };
  const sb = supabase();
  if (sb) {
    const { data, error } = await sb.from("corredor_eventos").insert(aFilaEvento(evento)).select(COLUMNAS_EVENTO).single();
    falla(error);
    version++;
    return deFilaEvento(data as FilaEvento);
  }
  const lista = await eventos();
  lista.push(evento);
  await guardar("eventos.json", lista);
  version++;
  return evento;
}

/** Borra las asignaciones y los eventos de un modo, y solo de ese. */
export async function reiniciar(modo: ModoCorredor): Promise<void> {
  if (!esModo(modo)) throw new ErrorAlmacen(`Modo inválido: ${String(modo)}`);
  const sb = supabase();
  if (sb) {
    falla((await sb.from("corredor_eventos").delete().eq("modo", modo)).error);
    falla((await sb.from("corredor_asignaciones").delete().eq("modo", modo)).error);
  } else {
    const ev = await eventos();
    const quedan = ev.filter((e) => e.modo !== modo);
    ev.splice(0, ev.length, ...quedan);
    const as = await asignaciones();
    const quedanA = as.filter((a) => a.modo !== modo);
    as.splice(0, as.length, ...quedanA);
    await guardar("eventos.json", ev);
    await guardar("asignaciones.json", as);
  }
  version++;
}
