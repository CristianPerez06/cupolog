// Armado de cuerpos y lectura de respuestas de Valhalla. Sin red: el cliente
// (lib/server/valhalla-cliente.ts) hace los pedidos.
//
// No usar `exclude_unpaved` para esquivar la tierra: Valhalla trata como
// pavimentados los caminos sin `surface`, que son la mayoría de los rurales.
import type { LngLat } from "./geo";
import { decodificar } from "./polyline";

// `||` y no `??`: en Vercel una variable cargada vacía tiene que contar como ausente.
export const VALHALLA_URL = (process.env.VALHALLA_URL?.trim() || "https://valhalla1.openstreetmap.de").replace(/\/+$/, "");
export const CLIENT_ID = process.env.VALHALLA_CLIENT_ID?.trim() || "transitar-demo";

/** Límites verificados de FOSSGIS (ver README). */
export const MAX_PUNTOS_RUTA = 10;
export const MAX_CELDAS_MATRIZ = 100;

/** Polígono como anillo abierto de [lng, lat]: Valhalla lo cierra. */
export type Anillo = LngLat[];

export type OpcionesRuteo = {
  /** Polígonos a evitar (`exclude_polygons`). */
  exclusiones?: Anillo[];
  /** Puntos a evitar (`exclude_locations`). */
  puntosExcluidos?: LngLat[];
  /** Los puntos intermedios son de paso (`through`): no parten la ruta en piernas. */
  dePaso?: boolean;
};

export type Pierna = { km: number; minutos: number; linea: LngLat[] };
export type RutaLeida = Pierna & { piernas: Pierna[] };

// Con +toFixed, para que el cuerpo (y la clave del respaldo) sea siempre el mismo.
const a6 = (n: number) => +n.toFixed(6);
const ubicacion = ([lng, lat]: LngLat) => ({ lat: a6(lat), lon: a6(lng) });

type Comunes = {
  costing: "truck";
  costing_options: { truck: { use_tracks: number } };
  exclude_polygons?: number[][][];
  exclude_locations?: { lat: number; lon: number }[];
};

function comunes(opciones: OpcionesRuteo): Comunes {
  const cuerpo: Comunes = {
    costing: "truck",
    // Que el camión considere los caminos rurales (por defecto los evita mucho).
    costing_options: { truck: { use_tracks: 0.5 } },
  };
  if (opciones.exclusiones?.length) {
    cuerpo.exclude_polygons = opciones.exclusiones.map((anillo) => anillo.map(([lng, lat]) => [a6(lng), a6(lat)]));
  }
  if (opciones.puntosExcluidos?.length) {
    cuerpo.exclude_locations = opciones.puntosExcluidos.map(ubicacion);
  }
  return cuerpo;
}

/** Cuerpo de `/route`. */
export function cuerpoRuta(puntos: LngLat[], opciones: OpcionesRuteo = {}) {
  const ultimo = puntos.length - 1;
  return {
    // Sin `type`, Valhalla toma el punto como "break". Se manda solo "through":
    // el cuerpo es la clave del respaldo y tiene que armarse siempre igual.
    locations: puntos.map((p, i) => ({
      ...ubicacion(p),
      ...(opciones.dePaso && i > 0 && i < ultimo ? { type: "through" as const } : {}),
    })),
    ...comunes(opciones),
    units: "kilometers",
    directions_type: "none",
  };
}

/** Cuerpo de `/sources_to_targets`. */
export function cuerpoMatriz(sources: LngLat[], targets: LngLat[], opciones: OpcionesRuteo = {}) {
  return {
    sources: sources.map(ubicacion),
    targets: targets.map(ubicacion),
    ...comunes(opciones),
    units: "kilometers",
  };
}

type RespuestaRuta = {
  trip?: {
    status?: number;
    summary?: { length?: number; time?: number };
    legs?: { shape?: string; summary?: { length?: number; time?: number } }[];
  };
};

/** Lee la respuesta de `/route`; null si no es una ruta válida. */
export function leerRuta(cuerpo: unknown): RutaLeida | null {
  const trip = (cuerpo as RespuestaRuta | null)?.trip;
  if (!trip || trip.status !== 0 || !trip.summary || !Array.isArray(trip.legs)) return null;
  const piernas: Pierna[] = trip.legs.map((leg) => ({
    km: leg.summary?.length ?? 0,
    minutos: (leg.summary?.time ?? 0) / 60,
    linea: leg.shape ? decodificar(leg.shape, 6) : [],
  }));
  // Cada pierna empieza donde terminó la anterior: no repetir el punto de unión.
  const linea: LngLat[] = [];
  for (const p of piernas) linea.push(...(linea.length ? p.linea.slice(1) : p.linea));
  return { km: trip.summary.length ?? 0, minutos: (trip.summary.time ?? 0) / 60, linea, piernas };
}

type Celda = { time?: number | null } | null;

/**
 * Lee la respuesta de `/sources_to_targets` como minutos [source][target], o
 * null si no hay camino. Acepta la lista en filas o plana.
 */
export function leerMatriz(cuerpo: unknown, nSources: number, nTargets: number): (number | null)[][] | null {
  const lista = (cuerpo as { sources_to_targets?: Celda[] | Celda[][] } | null)?.sources_to_targets;
  if (!Array.isArray(lista)) return null;
  const plana: Celda[] = Array.isArray(lista[0]) ? (lista as Celda[][]).flat() : (lista as Celda[]);
  if (plana.length !== nSources * nTargets) return null;
  const minutos: (number | null)[][] = [];
  for (let s = 0; s < nSources; s++) {
    minutos.push(
      plana.slice(s * nTargets, (s + 1) * nTargets).map((c) => (c?.time == null ? null : c.time / 60)),
    );
  }
  return minutos;
}

/** Códigos de Valhalla que quieren decir "no hay camino". */
export const CODIGOS_SIN_CAMINO = new Set([154, 170, 171, 442, 443]);

export function esSinCamino(status: number, cuerpo: unknown): boolean {
  const codigo = (cuerpo as { error_code?: number } | null)?.error_code;
  return status === 400 && codigo != null && CODIGOS_SIN_CAMINO.has(codigo);
}

/**
 * Parte una matriz en bloques de hasta MAX_CELDAS_MATRIZ celdas: 10×10, o
 * más largos si un lado es chico (3×33).
 */
export function bloquesMatriz(nSources: number, nTargets: number): { s: [number, number]; t: [number, number] }[] {
  const lado = Math.floor(Math.sqrt(MAX_CELDAS_MATRIZ));
  let ps = Math.min(nSources, lado);
  let pt = Math.min(nTargets, lado);
  if (nSources < lado) pt = Math.min(nTargets, Math.floor(MAX_CELDAS_MATRIZ / ps));
  else if (nTargets < lado) ps = Math.min(nSources, Math.floor(MAX_CELDAS_MATRIZ / pt));
  const bloques: { s: [number, number]; t: [number, number] }[] = [];
  for (let s = 0; s < nSources; s += ps) {
    for (let t = 0; t < nTargets; t += pt) {
      bloques.push({ s: [s, Math.min(nSources, s + ps)], t: [t, Math.min(nTargets, t + pt)] });
    }
  }
  return bloques;
}
