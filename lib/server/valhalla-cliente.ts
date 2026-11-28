// Cliente de Valhalla (FOSSGIS): el único lugar que le pide algo.
// - Un turno cada 1,1 s (términos de FOSSGIS: un pedido por segundo).
// - Caché en memoria (LRU de 500), después el respaldo congelado y, por último, FOSSGIS.
// - Dos pedidos iguales a la vez comparten la misma consulta.
// - Los errores no se guardan.
// - Con TRANSITAR_GRABAR=1, las respuestas nuevas van al respaldo (guardarRespaldo()).
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { LngLat } from "@/lib/geo";
import {
  bloquesMatriz,
  CLIENT_ID,
  cuerpoMatriz,
  cuerpoRuta,
  esSinCamino,
  leerMatriz,
  leerRuta,
  MAX_PUNTOS_RUTA,
  VALHALLA_URL,
  type OpcionesRuteo,
  type RutaLeida,
} from "@/lib/valhalla";

export type Resultado<T> = { tipo: "ok"; valor: T } | { tipo: "sin-camino" } | { tipo: "error"; detalle: string };

const SEPARACION_MS = 1100;
const MAX_MEMORIA = 500;
const envTimeout = Number(process.env.VALHALLA_TIMEOUT_MS);
export const TIMEOUT_MS = envTimeout > 0 ? envTimeout : 8000;
const GRABAR = process.env.TRANSITAR_GRABAR === "1";
const RUTA_RESPALDO = join(process.cwd(), "data", "valhalla-congelado.json");

/** Respuesta guardada: el status y el cuerpo tal como vinieron. */
type Guardada = { status: number; cuerpo: unknown };

export const estadisticas = { enVivo: 0, respaldo: 0, memoria: 0, errores: 0 };

// --- caché en memoria (LRU) ---
const memoria = new Map<string, Guardada>();

function deMemoria(clave: string): Guardada | undefined {
  const g = memoria.get(clave);
  if (g) {
    memoria.delete(clave);
    memoria.set(clave, g);
  }
  return g;
}

function aMemoria(clave: string, g: Guardada) {
  memoria.delete(clave);
  memoria.set(clave, g);
  if (memoria.size > MAX_MEMORIA) memoria.delete(memoria.keys().next().value!);
}

// --- respaldo congelado ---
let respaldo: Promise<Record<string, Guardada>> | null = null;
let respaldoModificado = false;

function cargarRespaldo(): Promise<Record<string, Guardada>> {
  respaldo ??= readFile(RUTA_RESPALDO, "utf8")
    .then((texto) => JSON.parse(texto) as Record<string, Guardada>)
    .catch(() => ({}));
  return respaldo;
}

/** Escribe el respaldo con las respuestas grabadas (TRANSITAR_GRABAR=1). */
export async function guardarRespaldo(): Promise<number> {
  const datos = await cargarRespaldo();
  if (respaldoModificado) {
    await writeFile(RUTA_RESPALDO, JSON.stringify(datos) + "\n");
    respaldoModificado = false;
  }
  return Object.keys(datos).length;
}

// --- turnos ---
let proximoTurno = 0;

function esperar(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const reloj = setTimeout(() => {
      signal?.removeEventListener("abort", alCancelar);
      resolve();
    }, ms);
    const alCancelar = () => {
      clearTimeout(reloj);
      reject(signal!.reason ?? new DOMException("Cancelado", "AbortError"));
    };
    signal?.addEventListener("abort", alCancelar, { once: true });
  });
}

/** Reserva el próximo turno libre y espera hasta que llegue. */
async function turno(signal?: AbortSignal) {
  if (signal?.aborted) throw cancelado();
  const ahora = Date.now();
  const mio = Math.max(ahora, proximoTurno);
  proximoTurno = mio + SEPARACION_MS;
  await esperar(mio - ahora, signal).catch(() => {
    throw cancelado();
  });
  // Si el que pidió se fue mientras esperaba, no se manda a FOSSGIS.
  if (signal?.aborted) throw cancelado();
}

const esAbort = (e: unknown) => e instanceof Error && e.name === "AbortError";

/** El error de cancelación, sea cual sea la razón que trae la señal. */
const cancelado = () => new DOMException("Pedido cancelado", "AbortError");

async function enVivo(endpoint: string, cuerpo: unknown, signal?: AbortSignal): Promise<Guardada> {
  await turno(signal);
  const senales = [AbortSignal.timeout(TIMEOUT_MS), ...(signal ? [signal] : [])];
  let respuesta: Response;
  try {
    respuesta = await fetch(`${VALHALLA_URL}/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Client-Id": CLIENT_ID, "User-Agent": `${CLIENT_ID}/0.1` },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.any(senales),
    });
  } catch (error) {
    if (signal?.aborted) throw cancelado();
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error(`Valhalla no respondió en ${TIMEOUT_MS / 1000} s`);
    }
    throw new Error(`No se pudo conectar con Valhalla: ${(error as Error).message}`);
  }
  const texto = await respuesta.text();
  let json: unknown = null;
  try {
    json = JSON.parse(texto);
  } catch {
    json = texto;
  }
  return { status: respuesta.status, cuerpo: json };
}

const enCurso = new Map<string, Promise<Guardada>>();

/**
 * Pide a Valhalla (o a la caché) y devuelve la respuesta cruda. Lanza
 * AbortError si se cancela y Error con un detalle legible si falla la red.
 */
export async function pedir(endpoint: string, cuerpo: unknown, signal?: AbortSignal): Promise<Guardada> {
  const clave = createHash("sha1").update(endpoint + JSON.stringify(cuerpo)).digest("hex");

  const enMemoria = deMemoria(clave);
  if (enMemoria) {
    estadisticas.memoria++;
    return enMemoria;
  }
  const congelado = (await cargarRespaldo())[clave];
  if (congelado) {
    estadisticas.respaldo++;
    aMemoria(clave, congelado);
    return congelado;
  }

  const compartida = enCurso.get(clave);
  if (compartida) {
    try {
      return await compartida;
    } catch (error) {
      // Si se canceló el pedido de otro, este sigue: se pide de nuevo.
      if (esAbort(error) && !signal?.aborted) return pedir(endpoint, cuerpo, signal);
      throw error;
    }
  }
  const promesa = enVivo(endpoint, cuerpo, signal).finally(() => enCurso.delete(clave));
  enCurso.set(clave, promesa);
  const g = await promesa;
  estadisticas.enVivo++;
  // Se guardan las rutas y los "sin camino"; los errores no.
  if (g.status === 200 || esSinCamino(g.status, g.cuerpo)) {
    aMemoria(clave, g);
    if (GRABAR) {
      (await cargarRespaldo())[clave] = g;
      respaldoModificado = true;
    }
  }
  return g;
}

function detalleDe(g: Guardada): string {
  const cuerpo = typeof g.cuerpo === "string" ? g.cuerpo : JSON.stringify(g.cuerpo);
  return `Valhalla respondió ${g.status}: ${cuerpo.slice(0, 300)}`;
}

async function conErrores<T>(fn: () => Promise<Resultado<T>>, signal?: AbortSignal): Promise<Resultado<T>> {
  try {
    const r = await fn();
    if (signal?.aborted) throw cancelado();
    if (r.tipo === "error") estadisticas.errores++;
    return r;
  } catch (error) {
    if (esAbort(error) || signal?.aborted) throw esAbort(error) ? error : cancelado();
    estadisticas.errores++;
    return { tipo: "error", detalle: (error as Error).message };
  }
}

const a5 = (n: number) => Math.round(n * 1e5) / 1e5;
const redondear = (linea: LngLat[]): LngLat[] => linea.map(([lng, lat]) => [a5(lng), a5(lat)]);

/** Ruta en camión entre los puntos (hasta 10). */
export function ruta(puntos: LngLat[], opciones: OpcionesRuteo = {}, signal?: AbortSignal): Promise<Resultado<RutaLeida>> {
  return conErrores<RutaLeida>(async () => {
    if (puntos.length < 2 || puntos.length > MAX_PUNTOS_RUTA) {
      return { tipo: "error", detalle: `Una ruta necesita de 2 a ${MAX_PUNTOS_RUTA} puntos (llegaron ${puntos.length})` };
    }
    const g = await pedir("route", cuerpoRuta(puntos, opciones), signal);
    if (esSinCamino(g.status, g.cuerpo)) return { tipo: "sin-camino" };
    const leida = g.status === 200 ? leerRuta(g.cuerpo) : null;
    if (!leida) return { tipo: "error", detalle: detalleDe(g) };
    return {
      tipo: "ok",
      valor: { ...leida, linea: redondear(leida.linea), piernas: leida.piernas.map((p) => ({ ...p, linea: redondear(p.linea) })) },
    };
  }, signal);
}

/** Minutos en camión de cada source a cada target (null si no hay camino), en bloques de hasta 100 celdas. */
export function matriz(
  sources: LngLat[],
  targets: LngLat[],
  opciones: OpcionesRuteo = {},
  signal?: AbortSignal,
): Promise<Resultado<(number | null)[][]>> {
  return conErrores<(number | null)[][]>(async () => {
    const minutos: (number | null)[][] = sources.map(() => targets.map(() => null));
    for (const { s, t } of bloquesMatriz(sources.length, targets.length)) {
      const srcs = sources.slice(s[0], s[1]);
      const tgts = targets.slice(t[0], t[1]);
      const g = await pedir("sources_to_targets", cuerpoMatriz(srcs, tgts, opciones), signal);
      if (esSinCamino(g.status, g.cuerpo)) continue; // todo el bloque sin camino: queda en null
      const bloque = g.status === 200 ? leerMatriz(g.cuerpo, srcs.length, tgts.length) : null;
      if (!bloque) return { tipo: "error", detalle: detalleDe(g) };
      bloque.forEach((fila, i) => fila.forEach((m, j) => (minutos[s[0] + i][t[0] + j] = m)));
    }
    if (minutos.every((fila) => fila.every((m) => m == null))) return { tipo: "sin-camino" };
    return { tipo: "ok", valor: minutos };
  }, signal);
}
