// Flete de vuelta: las cargas que puede levantar el camión en el viaje de
// vuelta, ordenadas por cuánto le agregan, con el barro del día.
import { ACOPIOS } from "@/data/demo";
import {
  cortable,
  cruces,
  enExtremos,
  excluir,
  extremos,
  LADO_CORTE_M,
  LADO_PIN_M,
  MAX_CORTES,
  perimetroKm,
  puntosDeCorte,
  type Corte,
  type MotivoCorte,
} from "@/lib/exclusiones";
import { desvio, estadoCarga, ordenarCargas, type EstadoCarga } from "@/lib/flete";
import { distanciaM, LineaIndexada, preferirPavimento, solapes, type LngLat, type Solape } from "@/lib/geo";
import type { Carga, Estado, Pin, Tramo, Viaje } from "@/lib/tipos";
import { MAX_CELDAS_MATRIZ, type OpcionesRuteo } from "@/lib/valhalla";
import { matriz, ruta } from "./valhalla-cliente";

const PIN_A_RUTA_M = 80;
const SIN_REPETIR_M = 100;

export type ResultadoCarga = Carga & {
  desvioBase: number | null;
  desvioHoy: number | null;
  estado: EstadoCarga;
  /** Km de barro en la salida del origen o la entrada al destino. */
  accesoRojoKm: number;
  motivo: string | null;
};

export type CorteFlete = { centro: LngLat; ladoM: number; motivo: MotivoCorte };

export type ResultadoFlete =
  | {
      tipo: "ok";
      directoBase: number | null;
      directoHoy: number | null;
      cargas: ResultadoCarga[];
      cortes: CorteFlete[];
      perimetroKm: number;
    }
  | { tipo: "error"; detalle: string };

export type Recorrido = {
  tipo: "ok";
  km: number;
  minutos: number;
  piernas: LngLat[][];
  /** Km y minutos de cada pierna (A→O, O→D, D→B), para saber a qué hora pasa el camión por cada tramo. */
  tramos: { km: number; minutos: number }[];
  /** Si con los cortes no había camino y se muestra el de un día seco. */
  seco: boolean;
};

export function puntosViaje(viaje: Viaje): { A: LngLat; B: LngLat } {
  const acopio = ACOPIOS.find((a) => a.id === viaje.desde_acopio_id)!;
  return { A: [acopio.lon, acopio.lat], B: [viaje.hasta_lon, viaje.hasta_lat] };
}

export const origenDe = (c: Carga): LngLat => [c.origen_lon, c.origen_lat];
export const destinoDe = (c: Carga): LngLat => [c.destino_lon, c.destino_lat];

/**
 * Los cortes del día para todo el flete, sobre las rutas de un día seco (A→B y
 * A→O→D→B de cada carga, que no cambian con la lluvia y quedan en caché).
 * Primero los pins `cortado` a 80 m o menos; después los solapes rojos que más
 * metros suman entre todas las rutas. La salida y la entrada de cada campo no
 * se cortan: si están en rojo, la carga está cortada.
 */
export async function analizar(viaje: Viaje, cargas: Carga[], tramos: Tramo[], estados: Estado[], pins: Pin[], signal?: AbortSignal) {
  const { A, B } = puntosViaje(viaje);
  const nodos = cruces(tramos);
  const peso = new Map<number, { solapes: Solape[]; peso: number }>();
  const acceso = new Map<string, number>();
  const lineas: LineaIndexada[] = [];

  /** Suma el barro cortable de una ruta como peso por tramo y devuelve los metros rojos de su salida y su llegada. */
  const sumar = (linea: LineaIndexada): number => {
    const e = extremos(linea, nodos);
    const medidos = preferirPavimento(solapes(linea, tramos), (id) => tramos[id].props.clase === "pavimento", linea);
    let puntasM = 0;
    for (const s of medidos) {
      if (estados[s.tramoId] !== "rojo") continue;
      puntasM += enExtremos(s, e);
      const c = cortable(s, linea, e);
      if (!c) continue;
      const previo = peso.get(c.tramoId);
      if (previo) {
        previo.peso += c.largoM;
        previo.solapes.push(c);
      } else peso.set(c.tramoId, { solapes: [c], peso: c.largoM });
    }
    return puntasM;
  };

  const directo = await ruta([A, B], {}, signal);
  if (directo.tipo === "ok") {
    const l = new LineaIndexada(directo.valor.linea);
    lineas.push(l);
    sumar(l);
  }

  for (const c of cargas) {
    const r = await ruta([A, origenDe(c), destinoDe(c), B], {}, signal);
    if (r.tipo !== "ok") continue;
    let accesoM = 0;
    r.valor.piernas.forEach((pierna, i) => {
      if (pierna.linea.length < 2) return;
      const l = new LineaIndexada(pierna.linea);
      lineas.push(l);
      const puntasM = sumar(l);
      // La pierna O → D dice si se puede salir del origen y entrar al destino.
      if (i === 1) accesoM += puntasM;
    });
    acceso.set(c.id, accesoM / 1000);
  }

  // Primero los pins `cortado` sobre alguna de esas rutas.
  const cortes: Corte[] = [];
  for (const p of pins) {
    if (p.tipo !== "cortado") continue;
    const punto: LngLat = [p.lon, p.lat];
    if (lineas.some((l) => l.distancia(punto) <= PIN_A_RUTA_M)) {
      cortes.push({ centro: punto, ladoM: LADO_PIN_M, tramoId: null, motivo: "pin" });
    }
  }
  // Después los tramos rojos que más metros suman entre todas las rutas.
  const ordenados = [...peso.entries()].sort((a, b) => b[1].peso - a[1].peso);
  fuera: for (const [tramoId, { solapes: lista }] of ordenados) {
    for (const s of [...lista].sort((a, b) => b.largoM - a.largoM)) {
      for (const p of puntosDeCorte(s)) {
        if (cortes.length >= MAX_CORTES) break fuera;
        if (cortes.some((c) => distanciaM(c.centro, p) < SIN_REPETIR_M)) continue;
        cortes.push({ centro: p, ladoM: LADO_CORTE_M, tramoId, motivo: "rojo" });
      }
    }
  }
  return { A, B, cortes, acceso };
}

type Tiempos = { AO: (number | null)[]; OD: (number | null)[]; DB: (number | null)[]; AB: number | null };

/**
 * Los tiempos para el desvío de cada carga, en minutos. FOSSGIS acepta hasta
 * 100 celdas por matriz, así que se piden solo las que se usan: A → [O…, B],
 * [D…] → B, y O → D en bloques de hasta 10×10 tomando la diagonal. Una matriz
 * "sin camino" deja sus tiempos en null (esas cargas quedan cortadas).
 */
export async function tiempos(
  A: LngLat,
  B: LngLat,
  cargas: Carga[],
  opciones: OpcionesRuteo = {},
  signal?: AbortSignal,
): Promise<{ tipo: "ok"; valor: Tiempos } | { tipo: "error"; detalle: string }> {
  const n = cargas.length;
  const desdeA = await matriz([A], [...cargas.map(origenDe), B], opciones, signal);
  if (desdeA.tipo === "error") return desdeA;
  const haciaB = await matriz(cargas.map(destinoDe), [B], opciones, signal);
  if (haciaB.tipo === "error") return haciaB;

  const OD: (number | null)[] = new Array(n).fill(null);
  const lado = Math.floor(Math.sqrt(MAX_CELDAS_MATRIZ));
  for (let i = 0; i < n; i += lado) {
    const parte = cargas.slice(i, i + lado);
    const m = await matriz(parte.map(origenDe), parte.map(destinoDe), opciones, signal);
    if (m.tipo === "error") return m;
    if (m.tipo === "ok") parte.forEach((_, k) => (OD[i + k] = m.valor[k][k]));
  }

  const filaA = desdeA.tipo === "ok" ? desdeA.valor[0] : new Array(n + 1).fill(null);
  return {
    tipo: "ok",
    valor: {
      AO: filaA.slice(0, n),
      AB: filaA[n],
      DB: haciaB.tipo === "ok" ? haciaB.valor.map((fila) => fila[0]) : new Array(n).fill(null),
      OD,
    },
  };
}

/** Las cargas ordenadas por cuánto le agregan al viaje de vuelta, sin cortes (día seco) y con los cortes del día. */
export async function calcularFlete(
  viaje: Viaje,
  cargas: Carga[],
  tramos: Tramo[],
  estados: Estado[],
  pins: Pin[],
  signal?: AbortSignal,
): Promise<ResultadoFlete> {
  try {
    const { A, B, cortes, acceso } = await analizar(viaje, cargas, tramos, estados, pins, signal);
    const base = await tiempos(A, B, cargas, {}, signal);
    if (base.tipo === "error") return base;
    const hoy = cortes.length ? await tiempos(A, B, cargas, excluir(cortes), signal) : base;
    if (hoy.tipo === "error") return hoy;

    const calc = (t: Tiempos, i: number) => desvio(t.AO[i], t.OD[i], t.DB[i], t.AB);
    const resultados: ResultadoCarga[] = cargas.map((c, i) => {
      const desvioBase = calc(base.valor, i);
      const desvioHoy = calc(hoy.valor, i);
      const accesoRojoKm = Math.round((acceso.get(c.id) ?? 0) * 1000) / 1000;
      return { ...c, desvioBase, desvioHoy, accesoRojoKm, ...estadoCarga({ desvioBase, desvioHoy, accesoRojoKm }) };
    });

    return {
      tipo: "ok",
      directoBase: base.valor.AB,
      directoHoy: hoy.valor.AB,
      cargas: ordenarCargas(resultados),
      cortes: cortes.map(({ centro, ladoM, motivo }) => ({ centro, ladoM, motivo })),
      perimetroKm: perimetroKm(cortes),
    };
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    return { tipo: "error", detalle: (error as Error).message };
  }
}

/**
 * El recorrido A → O → D → B de una carga con los cortes del flete (los de
 * lado mayor a 30 m son pins). Si con los cortes no hay camino, el de un día seco.
 */
export async function recorrido(
  viaje: Viaje,
  carga: Carga,
  cortes: CorteFlete[],
  signal?: AbortSignal,
): Promise<Recorrido | { tipo: "error"; detalle: string }> {
  const { A, B } = puntosViaje(viaje);
  const puntos = [A, origenDe(carga), destinoDe(carga), B];
  const opciones = excluir(
    cortes.map((c): Corte => ({ centro: c.centro, ladoM: c.ladoM, tramoId: null, motivo: c.ladoM > LADO_CORTE_M ? "pin" : "rojo" })),
  );
  let r = await ruta(puntos, opciones, signal);
  let seco = false;
  if (r.tipo === "sin-camino") {
    r = await ruta(puntos, {}, signal);
    seco = true;
  }
  if (r.tipo === "error") return r;
  if (r.tipo === "sin-camino") return { tipo: "error", detalle: "Valhalla no encuentra cómo hacer ese recorrido en camión" };
  return { tipo: "ok", km: r.valor.km, minutos: r.valor.minutos, piernas: r.valor.piernas.map((p) => p.linea), tramos: r.valor.piernas.map((p) => ({ km: p.km, minutos: p.minutos })), seco };
}
