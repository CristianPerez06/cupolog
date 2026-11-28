// Cortes del ruteo y cómo mandarlos a Valhalla sin pasarse de los límites de
// FOSSGIS (verificados el 27/11/2026, ver README).
//
// Por qué triángulos: Valhalla cierra el anillo por dentro, así que un
// triángulo gasta 4 vértices y un cuadrado 5. 30 m de lado alcanza para cortar
// el camino sin tocar el que se cruza en la esquina.
import { aXY, distanciaM, triangulo, type LineaIndexada, type LngLat, type Solape, type XY } from "./geo";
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

/** Perímetro total de los cortes, en km, contando cada uno como triángulo (FOSSGIS acepta hasta 10 km). */
export function perimetroKm(cortes: Corte[]): number {
  return cortes.reduce((total, c) => total + (3 * c.ladoM) / 1000, 0);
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

const crucesGuardados = new WeakMap<object, XY[]>();
const clave6 = ([lng, lat]: LngLat) => `${lng.toFixed(6)},${lat.toFixed(6)}`;

/** Los cruces de la red, en metros: los nodos que comparten dos o más tramos y las puntas de cada tramo. */
export function cruces(tramos: ConCoords[]): XY[] {
  const guardados = crucesGuardados.get(tramos);
  if (guardados) return guardados;
  const veces = new Map<string, number>();
  const puntas = new Set<string>();
  for (const t of tramos) {
    for (const k of new Set(t.coords.map(clave6))) veces.set(k, (veces.get(k) ?? 0) + 1);
    puntas.add(clave6(t.coords[0]));
    puntas.add(clave6(t.coords[t.coords.length - 1]));
  }
  const lista = [...veces]
    .filter(([k, n]) => n >= 2 || puntas.has(k))
    .map(([k]) => {
      const [lng, lat] = k.split(",").map(Number);
      return aXY(lng, lat);
    });
  crucesGuardados.set(tramos, lista);
  return lista;
}

/** Dónde termina la salida y dónde empieza la llegada, en metros desde el principio de la ruta. */
export type Extremos = { salidaM: number; llegadaM: number };

/** Un cruce más cerca que esto del punto es el enganche mismo, no la salida. */
const CRUCE_MINIMO_M = 25;
/** Si no se encuentra ningún cruce, la salida y la llegada son estos metros. */
export const RADIO_EXTREMO_M = 400;
/** Los cortes se alejan esto de la salida y la llegada, para no tocar sus tramos. */
export const MARGEN_CRUCE_M = 60;

/**
 * Hasta dónde llega la salida del campo (primer cruce a 8 m o menos de la ruta
 * y a 25 m o más del origen) y desde dónde empieza la llegada (último cruce a
 * 25 m o más del destino). Sin cruces, 400 m o media ruta.
 */
export function extremos(linea: LineaIndexada, nodos: XY[]): Extremos {
  const largo = linea.largoM;
  const [o, s, e, n] = linea.bbox;
  const [x0, y0] = aXY(o, s);
  const [x1, y1] = aXY(e, n);
  let salidaM = Infinity;
  let llegadaM = -Infinity;
  for (const p of nodos) {
    if (p[0] < x0 - 20 || p[0] > x1 + 20 || p[1] < y0 - 20 || p[1] > y1 + 20) continue;
    const u = linea.ubicarXY(p);
    if (u.dist > 8) continue;
    if (u.pos >= CRUCE_MINIMO_M && u.pos < salidaM) salidaM = u.pos;
    if (u.pos <= largo - CRUCE_MINIMO_M && u.pos > llegadaM) llegadaM = u.pos;
  }
  if (!Number.isFinite(salidaM)) salidaM = Math.min(RADIO_EXTREMO_M, largo / 2);
  if (!Number.isFinite(llegadaM)) llegadaM = Math.max(largo - RADIO_EXTREMO_M, largo / 2);
  return { salidaM, llegadaM: Math.max(llegadaM, salidaM) };
}

/** Cuántos metros de un solape caen en la salida o en la llegada (en proporción a su largo sobre el tramo). */
export function enExtremos(s: Solape, e: Extremos): number {
  const tramo = Math.max(1, s.hastaM - s.desdeM);
  const solapa = (a: number, b: number) => Math.max(0, Math.min(s.hastaM, b) - Math.max(s.desdeM, a));
  const m = solapa(-Infinity, e.salidaM) + solapa(e.llegadaM, Infinity);
  return Math.min(s.largoM, (m * s.largoM) / tramo);
}

/**
 * La parte de un solape que se puede cortar: sin la salida ni la llegada, y a
 * más de 60 m de ellas (Valhalla engancha el campo a ese tramo, y cortarlo lo
 * deja sin camino). null si no queda nada.
 */
export function cortable(s: Solape, linea: LineaIndexada, e: Extremos): Solape | null {
  const desde = e.salidaM + MARGEN_CRUCE_M;
  const hasta = e.llegadaM - MARGEN_CRUCE_M;
  if (s.desdeM > desde && s.hastaM < hasta) return s;
  const puntos = s.puntos.filter((p) => {
    const pos = linea.ubicar(p).pos;
    return pos > desde && pos < hasta;
  });
  const largoM = s.largoM - enExtremos(s, e);
  if (!puntos.length || largoM < 30) return null;
  return { ...s, largoM, puntos, centro: puntos[Math.floor(puntos.length / 2)] };
}

// ---------------------------------------------------------------------------
// Cortes de barro.

/** En una parte recorrida larga, un corte cada tantos metros. */
export const CADA_M = 900;

/** Dónde cortar un solape: en el centro y, si es largo, cada ~900 m, para que la ruta no vuelva a entrar más adelante. */
export function puntosDeCorte(s: Solape): LngLat[] {
  const n = Math.max(1, Math.round(s.largoM / CADA_M));
  if (n === 1 || s.puntos.length < 3) return [s.centro];
  const elegidos: LngLat[] = [];
  for (let k = 0; k < n; k++) {
    const i = Math.min(s.puntos.length - 1, Math.round(((k + 0.5) / n) * (s.puntos.length - 1)));
    elegidos.push(s.puntos[i]);
  }
  return elegidos;
}

/** Cortes nuevos para los solapes rojos: primero los más largos, sin repetir a menos de 100 m de otro, hasta el tope. */
export function nuevosCortes(rojos: Solape[], previos: Corte[], max = MAX_CORTES): Corte[] {
  const nuevos: Corte[] = [];
  const todos = [...previos];
  for (const s of [...rojos].sort((a, b) => b.largoM - a.largoM)) {
    for (const centro of puntosDeCorte(s)) {
      if (todos.some((c) => distanciaM(c.centro, centro) < 100)) continue;
      if (todos.length >= max) return nuevos;
      const corte: Corte = { centro, ladoM: LADO_CORTE_M, tramoId: s.tramoId, motivo: "rojo" };
      nuevos.push(corte);
      todos.push(corte);
    }
  }
  return nuevos;
}
