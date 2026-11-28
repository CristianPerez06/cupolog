// Cortes del ruteo y cómo mandarlos a Valhalla sin pasarse de los límites de
// FOSSGIS (verificados el 27/11/2026, ver README).
//
// Por qué triángulos: Valhalla cierra el anillo por dentro, así que un
// triángulo gasta 4 vértices y un cuadrado 5. 30 m de lado alcanza para cortar
// el camino sin tocar el que se cruza en la esquina.
import { aXY, solapeEn, triangulo, type LineaIndexada, type LngLat, type Solape } from "./geo";
import type { Anillo, OpcionesRuteo } from "./valhalla";

export const LADO_CORTE_M = 30;
export const LADO_PIN_M = 60;
export const MAX_VERTICES = 100;
export const VERTICES_POR_CORTE = 4;
export const MAX_POLIGONOS = MAX_VERTICES / VERTICES_POR_CORTE; // 25
export const MAX_PUNTOS = 50;
export const MAX_CORTES = MAX_PUNTOS + MAX_POLIGONOS; // 75

export type MotivoCorte = "rojo" | "pin";

export type Corte = {
  centro: LngLat;
  ladoM: number;
  /** Tramo de la red que corta, si se sabe. */
  tramoId: number | null;
  motivo: MotivoCorte;
};

/** Reparte los cortes: los primeros 50 rojos como puntos; el resto, primero los pins, como triángulos (hasta 25). */
function repartir(cortes: Corte[]): { puntos: Corte[]; poligonos: Corte[] } {
  const rojos = cortes.filter((c) => c.motivo === "rojo");
  const pins = cortes.filter((c) => c.motivo === "pin");
  const puntos = rojos.slice(0, MAX_PUNTOS);
  const poligonos = [...pins, ...rojos.slice(MAX_PUNTOS)].slice(0, MAX_POLIGONOS);
  return { puntos, poligonos };
}

/** Los triángulos que se mandarían para estos cortes. */
export function anillos(cortes: Corte[]): Anillo[] {
  return repartir(cortes).poligonos.map((c) => triangulo(c.centro, c.ladoM));
}

/** Opciones de ruteo con los cortes, dentro de los límites de FOSSGIS. */
export function excluir(cortes: Corte[]): Pick<OpcionesRuteo, "exclusiones" | "puntosExcluidos"> {
  const { puntos, poligonos } = repartir(cortes);
  return {
    puntosExcluidos: puntos.map((c) => c.centro),
    exclusiones: poligonos.map((c) => triangulo(c.centro, c.ladoM)),
  };
}

/** Perímetro total, en km, de los triángulos que se mandarían (FOSSGIS acepta hasta 10 km). */
export function perimetroKm(cortes: Corte[]): number {
  return repartir(cortes).poligonos.reduce((total, c) => total + (3 * c.ladoM) / 1000, 0);
}

// ---------------------------------------------------------------------------
// Salida del campo y llegada al acopio.
//
// Lección: antes la salida era "el tramo rojo que arranca a menos de 400 m" y
// eximía caminos enteros de 5 km. Desde un campo sobre un camino de tierra
// largo, la ruta iba kilómetros por el barro sin probar otra. Ahora la salida
// termina en el primer cruce de la red.

/** Tramo mínimo para buscar cruces. */
type ConCoords = { coords: LngLat[] };

const crucesGuardados = new WeakMap<object, LngLat[]>();
const clave6 = ([lng, lat]: LngLat) => `${lng.toFixed(6)},${lat.toFixed(6)}`;

/** Nodos compartidos por dos o más tramos, más las puntas de cada tramo. */
export function cruces(tramos: ConCoords[]): LngLat[] {
  const guardados = crucesGuardados.get(tramos);
  if (guardados) return guardados;
  const usos = new Map<string, { p: LngLat; n: number }>();
  const nodos = new Map<string, LngLat>();
  for (const { coords } of tramos) {
    const vistos = new Set<string>();
    coords.forEach((p, i) => {
      const k = clave6(p);
      if (i === 0 || i === coords.length - 1) nodos.set(k, p);
      if (vistos.has(k)) return;
      vistos.add(k);
      const u = usos.get(k);
      if (u) u.n++;
      else usos.set(k, { p, n: 1 });
    });
  }
  for (const [k, { p, n }] of usos) if (n >= 2) nodos.set(k, p);
  const lista = [...nodos.values()];
  crucesGuardados.set(tramos, lista);
  return lista;
}

export type Extremos = { salidaM: number; llegadaM: number; largoM: number };

const CRUCE_A_RUTA_M = 8;
const CRUCE_MIN_M = 25;
const EXTREMO_SIN_CRUCES_M = 400;

/**
 * Hasta dónde llega la salida del campo (primer cruce a 8 m o menos de la ruta
 * y a 25 m o más del origen) y desde dónde empieza la llegada (último cruce a
 * 25 m o más del destino). Sin cruces, 400 m o media ruta.
 */
export function extremos(linea: LineaIndexada, nodos: LngLat[]): Extremos {
  const largoM = linea.largoM;
  let salidaM = Infinity;
  let llegadaM = -Infinity;
  const [o, s, e, n] = linea.bbox;
  const margen = 0.0002;
  for (const p of nodos) {
    if (p[0] < o - margen || p[0] > e + margen || p[1] < s - margen || p[1] > n + margen) continue;
    const u = linea.ubicar(p);
    if (u.dist > CRUCE_A_RUTA_M) continue;
    if (u.pos >= CRUCE_MIN_M && u.pos < salidaM) salidaM = u.pos;
    if (u.pos <= largoM - CRUCE_MIN_M && u.pos > llegadaM) llegadaM = u.pos;
  }
  const mitad = largoM / 2;
  if (!Number.isFinite(salidaM)) salidaM = Math.min(EXTREMO_SIN_CRUCES_M, mitad);
  if (!Number.isFinite(llegadaM)) llegadaM = Math.max(largoM - EXTREMO_SIN_CRUCES_M, mitad);
  return { salidaM, llegadaM, largoM };
}

const solapamiento = (d: number, h: number, a: number, b: number) => Math.max(0, Math.min(h, b) - Math.max(d, a));

/** Metros del solape que caen en la salida o la llegada. */
export function enExtremos(s: Solape, e: Extremos): number {
  return solapamiento(s.desdeM, s.hastaM, 0, e.salidaM) + solapamiento(s.desdeM, s.hastaM, e.llegadaM, e.largoM);
}

const MARGEN_EXTREMOS_M = 60;
const CORTABLE_MIN_M = 30;

/**
 * La parte del solape que se puede cortar: a más de 60 m de la salida y la
 * llegada (Valhalla engancha el campo a ese tramo, y cortarlo lo deja sin
 * camino). null si queda menos de 30 m.
 */
export function cortable(s: Solape, linea: LineaIndexada, e: Extremos): Solape | null {
  const desde = Math.max(s.desdeM, e.salidaM + MARGEN_EXTREMOS_M);
  const hasta = Math.min(s.hastaM, e.llegadaM - MARGEN_EXTREMOS_M);
  if (hasta - desde < CORTABLE_MIN_M) return null;
  if (desde === s.desdeM && hasta === s.hastaM) return s;
  return solapeEn(linea, s.tramoId, desde, hasta);
}

// ---------------------------------------------------------------------------
// Cortes de barro.

const CADA_M = 900;
const SIN_REPETIR_M = 100;

/** Dónde cortar un solape: el centro, o uno cada ~900 m si es largo (para que la ruta no vuelva a entrar más adelante). */
export function puntosDeCorte(s: Solape): LngLat[] {
  const n = Math.max(1, Math.round(s.largoM / CADA_M));
  if (n === 1 || s.puntos.length < 2) return [s.centro];
  const elegidos: LngLat[] = [];
  for (let i = 0; i < n; i++) {
    elegidos.push(s.puntos[Math.min(s.puntos.length - 1, Math.floor(((i + 0.5) * s.puntos.length) / n))]);
  }
  return elegidos;
}

const metrosEntre = (a: LngLat, b: LngLat) => {
  const [ax, ay] = aXY(a[0], a[1]);
  const [bx, by] = aXY(b[0], b[1]);
  return Math.hypot(ax - bx, ay - by);
};

/** Cortes nuevos para los solapes rojos: primero los más largos, sin repetir a menos de 100 m de otro. */
export function nuevosCortes(rojos: Solape[], previos: Corte[], max = MAX_CORTES): Corte[] {
  const nuevos: Corte[] = [];
  const todos = [...previos];
  for (const s of [...rojos].sort((a, b) => b.largoM - a.largoM)) {
    for (const centro of puntosDeCorte(s)) {
      if (todos.length >= max) return nuevos;
      if (todos.some((c) => metrosEntre(c.centro, centro) < SIN_REPETIR_M)) continue;
      const corte: Corte = { centro, ladoM: LADO_CORTE_M, tramoId: s.tramoId, motivo: "rojo" };
      nuevos.push(corte);
      todos.push(corte);
    }
  }
  return nuevos;
}
