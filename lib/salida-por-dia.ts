// La tabla lote × día → probabilidad de salir sin barro hacia un destino.
//
// Como todos los viajes de una solicitud van al mismo lugar, no se corre un
// Dijkstra por lote: se corre uno por (día, escenario) DESDE EL DESTINO, con los
// mismos pesos que `caminoConMenosBarro`, y se lee el barro hasta cada lote. La
// red es no dirigida (cada arista va en los dos sentidos con el mismo largo y el
// peso depende solo del tramo), así que el camino de menos costo de A a B es el
// mismo que de B a A. Las corridas se deduplican por la firma de estados de la
// red: dos escenarios que dejan cada celda igual comparten la corrida.
import { estados } from "./caminos";
import { ACCESO_CORTADO_KM } from "./flete";
import { distanciaM, type LngLat } from "./geo";
import { celdaDe } from "./grilla";
import { archivoLluviaDelDia, DIAS_HORIZONTE } from "./pronostico";
import { enganche, Monticulo, nodoDe, pesoTramo, red, type Red } from "./salida";
import { estadoPorLluvia } from "./transitabilidad";
import type { ArchivoPronostico, Estado, Pin, Tramo } from "./tipos";

export type SalidaDia = {
  dia: number;
  fecha: string;
  /** Proporción de escenarios en que sale sin barro. */
  prob: number;
  /** Mediana del barro del camino, en metros. */
  barroM: number;
  /** Mediana del largo del camino entre los escenarios en que sale; null si no sale en ninguno. */
  largoM: number | null;
  /** Mediana de los minutos de viaje entre los escenarios en que sale; null si no sale en ninguno. */
  minutos: number | null;
};

export type SalidaLote = { id: string; celda: string; enRed: boolean; dias: SalidaDia[] };

export type TablaSalida = {
  destinoId: string;
  fecha: string;
  /** Las 7 fechas. */
  dias: string[];
  escenarios: number;
  fuente: "ensamble" | "sin-ensamble" | "congelado";
  toleranciaM: number;
  /** Corridas reales, después de deduplicar. */
  corridas: number;
  lotes: SalidaLote[];
};

/** Un pedazo del camino de un lote al destino, para dibujarlo. */
export type TramoCamino = {
  nombre: string | null;
  clase: "pavimento" | "consolidado" | "tierra";
  estado: "verde" | "amarillo" | "rojo";
  largoM: number;
  /** [lon, lat], del lote hacia el destino. */
  coords: [number, number][];
};

/** Sale si el camino de menos barro tiene menos de esto: la misma tolerancia que el acceso cortado del flete. */
export const TOLERANCIA_BARRO_M = ACCESO_CORTADO_KM * 1000;
/** El lote engancha a la red hasta esta distancia (como el campo del productor). */
export const ENGANCHE_LOTE_M = 300;
/** El destino engancha hasta esta distancia (como el acopio del productor). */
export const ENGANCHE_DESTINO_M = 2000;

/** Velocidades de un camión cargado, en km/h (hipótesis sin calibrar). */
export const VELOCIDAD_KMH = { pavimento: 60, consolidado: 35, tierra: 25, rojo: 10 } as const;

export const minutosDeTramo = (t: Pick<TramoCamino, "clase" | "estado" | "largoM">) =>
  (t.largoM / 1000 / (t.estado === "rojo" && t.clase !== "pavimento" ? VELOCIDAD_KMH.rojo : VELOCIDAD_KMH[t.clase])) * 60;

/** Lo que dejó un Dijkstra desde el destino, por nodo de la red. */
export type Recorrida = {
  costo: Float64Array;
  barro: Float64Array;
  largo: Float64Array;
  minutos: Float64Array;
  /** Nodo siguiente hacia el destino (−1 en los dos nodos del destino o si no se llegó). */
  previa: Int32Array;
  /** Tramo (`props.id`) por el que se va al nodo siguiente. */
  tramoPrevio: Int32Array;
};

type Enganche = NonNullable<ReturnType<typeof enganche>>;

const aptosCache = new WeakMap<Tramo[], Tramo[]>();
/** Los tramos aptos para camiones, en caché por arreglo. */
function aptos(tramos: Tramo[]): Tramo[] {
  let a = aptosCache.get(tramos);
  if (!a) {
    a = tramos.filter((t) => t.props.camion !== false);
    aptosCache.set(tramos, a);
  }
  return a;
}

const minutosArista = (m: number, tramo: number, est: Estado[], tramos: Tramo[]) => {
  const clase = tramos[tramo]?.props.clase ?? "tierra";
  return minutosDeTramo({ clase, estado: est[tramo] ?? "verde", largoM: m });
};

/** Los dos nodos del segmento enganchado. */
function nodosDe(r: Red, e: Enganche): [number, number] {
  return [nodoDe(r, e.t.coords[e.i - 1]), nodoDe(r, e.t.coords[e.i])];
}

/**
 * Dijkstra de un origen a todos que sale del destino: siembra los dos nodos del
 * segmento al que engancha, con costo 0. Con `objetivos`, para cuando los saldó
 * todos. Null si el destino no engancha a la red.
 */
export function barroDesdeDestino(
  destino: LngLat, tramos: Tramo[], est: Estado[], objetivos?: Set<number>, enganchado?: Enganche | null,
): Recorrida | null {
  const r = red(tramos);
  const ed = enganchado === undefined ? enganche(destino, aptos(tramos), ENGANCHE_DESTINO_M) : enganchado;
  if (!ed) return null;
  const n = r.coords.length;
  const costo = new Float64Array(n).fill(Infinity);
  const barro = new Float64Array(n);
  const largo = new Float64Array(n);
  const minutos = new Float64Array(n);
  const previa = new Int32Array(n).fill(-1);
  const tramoPrevio = new Int32Array(n).fill(-1);
  const listo = new Uint8Array(n);
  const cola = new Monticulo();
  for (const nodo of nodosDe(r, ed)) {
    if (nodo < 0) continue;
    costo[nodo] = 0;
    cola.poner(nodo, 0);
  }
  let faltan = objetivos ? objetivos.size : Infinity;
  while (cola.tamano) {
    const u = cola.sacar();
    if (listo[u]) continue;
    listo[u] = 1;
    if (objetivos?.has(u) && --faltan === 0) break;
    for (const { a: v, m, tramo } of r.ady[u]) {
      const c = costo[u] + m * pesoTramo(tramo, est, tramos);
      if (c < costo[v]) {
        costo[v] = c;
        barro[v] = barro[u] + (est[tramo] === "rojo" ? m : 0);
        largo[v] = largo[u] + m;
        minutos[v] = minutos[u] + minutosArista(m, tramo, est, tramos);
        previa[v] = u;
        tramoPrevio[v] = tramo;
        cola.poner(v, c);
      }
    }
  }
  return { costo, barro, largo, minutos, previa, tramoPrevio };
}

/** Lo que se lee de una recorrida para un lote enganchado. */
export type Lectura = { costo: number; barroM: number; largoM: number; minutos: number; nodo: number; parcialM: number };

/**
 * El costo, el barro, el largo y los minutos desde un lote: por el lado del
 * segmento que convenga, más el pedazo parcial del tramo del lote. Es la misma
 * siembra del origen que `caminoConMenosBarro`.
 */
export function leerLote(rec: Recorrida, r: Red, e: Enganche, est: Estado[], tramos: Tramo[]): Lectura | null {
  const [a, b] = nodosDe(r, e);
  if (a < 0 || b < 0) return null;
  const s = distanciaM(r.coords[a], r.coords[b]);
  const id = e.t.props.id;
  const w = pesoTramo(id, est, tramos);
  const rojo = est[id] === "rojo";
  let mejor: Lectura | null = null;
  for (const [nodo, parcialM] of [[a, e.f * s], [b, (1 - e.f) * s]] as const) {
    if (!Number.isFinite(rec.costo[nodo])) continue;
    const costo = rec.costo[nodo] + parcialM * w;
    if (!mejor || costo < mejor.costo) {
      mejor = {
        costo,
        barroM: rec.barro[nodo] + (rojo ? parcialM : 0),
        largoM: rec.largo[nodo] + parcialM,
        minutos: rec.minutos[nodo] + minutosArista(parcialM, id, est, tramos),
        nodo,
        parcialM,
      };
    }
  }
  return mejor;
}

/**
 * El camino de un lote al destino, tramo por tramo y en orden (del lote al
 * destino), con el pedazo del tramo del lote recortado. Se juntan los tramos
 * seguidos con el mismo nombre, clase y estado. Con el enganche del destino,
 * el último pedazo llega hasta el punto del destino sobre su tramo.
 */
export function caminoDelLote(
  rec: Recorrida, r: Red, e: Enganche, est: Estado[], tramos: Tramo[], destino?: Enganche | null,
): TramoCamino[] {
  const lectura = leerLote(rec, r, e, est, tramos);
  if (!lectura) return [];
  const [a, b] = [e.t.coords[e.i - 1], e.t.coords[e.i]];
  const punto: LngLat = [a[0] + (b[0] - a[0]) * e.f, a[1] + (b[1] - a[1]) * e.f];
  const partes: TramoCamino[] = [];
  const agregar = (tramo: number, desde: LngLat, hasta: LngLat) => {
    const t = tramos[tramo];
    const nombre = t?.props.nombre ?? null;
    const clase = t?.props.clase ?? "tierra";
    const estado = est[tramo] ?? "verde";
    const m = distanciaM(desde, hasta);
    const ultima = partes[partes.length - 1];
    if (ultima && ultima.nombre === nombre && ultima.clase === clase && ultima.estado === estado) {
      ultima.coords.push(hasta);
      ultima.largoM += m;
    } else {
      partes.push({ nombre, clase, estado, largoM: m, coords: [desde, hasta] });
    }
  };
  agregar(e.t.props.id, punto, r.coords[lectura.nodo]);
  let v = lectura.nodo;
  for (; rec.previa[v] >= 0; v = rec.previa[v]) {
    agregar(rec.tramoPrevio[v], r.coords[v], r.coords[rec.previa[v]]);
  }
  if (destino) {
    const [da, db] = [destino.t.coords[destino.i - 1], destino.t.coords[destino.i]];
    const fin: LngLat = [da[0] + (db[0] - da[0]) * destino.f, da[1] + (db[1] - da[1]) * destino.f];
    if (distanciaM(r.coords[v], fin) > 1) agregar(destino.t.props.id, r.coords[v], fin);
  }
  return partes.map((p) => ({ ...p, largoM: Math.round(p.largoM) }));
}

const mediana = (v: number[]) => {
  if (v.length === 0) return 0;
  const o = [...v].sort((x, y) => x - y);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

/** La firma de los estados de la red: por celda, el estado de consolidado y de tierra, más los pins. */
function firmaEstados(p: ArchivoPronostico, dia: number, escenario: number, celdas: string[], firmaPins: string): string {
  const archivo = archivoLluviaDelDia(p, dia, escenario);
  let f = "";
  for (const c of celdas) {
    const ll = archivo.celdas[c];
    f += ll ? estadoPorLluvia("consolidado", ll)[0] + estadoPorLluvia("tierra", ll)[0] : "vv";
  }
  return `${f}|${firmaPins}`;
}

export type Punto = { id: string; lat: number; lon: number };

/**
 * La tabla `lote × día` hacia un destino: para cada día del 1 al 7, la
 * proporción de escenarios en que el lote sale sin barro, la mediana del barro,
 * y las medianas del largo y los minutos entre los escenarios en que sale.
 */
export function tablaSalida(
  p: ArchivoPronostico, puntos: Punto[], destino: Punto, tramos: Tramo[], pins: Pin[] = [],
): TablaSalida {
  const r = red(tramos);
  const ed = enganche([destino.lon, destino.lat], aptos(tramos), ENGANCHE_DESTINO_M);
  const enganches = puntos.map((pt) => enganche([pt.lon, pt.lat], aptos(tramos), ENGANCHE_LOTE_M));
  const objetivos = new Set<number>();
  for (const e of enganches) if (e) for (const nodo of nodosDe(r, e)) if (nodo >= 0) objetivos.add(nodo);

  const celdas = Object.keys(p.celdas).sort();
  const firmaPins = pins.map((x) => `${x.id}:${x.tipo}`).sort().join(",");
  const lecturas = new Map<string, (Lectura | null)[]>();
  let corridas = 0;

  const dias = p.dias.slice(2, 2 + DIAS_HORIZONTE);
  const muestras = puntos.map(() => dias.map(() => [] as (Lectura | null)[]));
  for (let d = 1; d <= DIAS_HORIZONTE; d++) {
    for (let e = 0; e < p.escenarios; e++) {
      const firma = firmaEstados(p, d, e, celdas, firmaPins);
      let porLote = lecturas.get(firma);
      if (!porLote) {
        const est = estados(tramos, archivoLluviaDelDia(p, d, e), pins);
        const rec = ed ? barroDesdeDestino([destino.lon, destino.lat], tramos, est, objetivos, ed) : null;
        corridas++;
        porLote = enganches.map((en) => (rec && en ? leerLote(rec, r, en, est, tramos) : null));
        lecturas.set(firma, porLote);
      }
      porLote.forEach((l, i) => muestras[i][d - 1].push(l));
    }
  }

  const lotes: SalidaLote[] = puntos.map((pt, i) => {
    const enRed = enganches[i] != null && ed != null;
    return {
      id: pt.id,
      celda: celdaDe(pt.lon, pt.lat),
      enRed,
      dias: dias.map((fecha, k) => {
        const ls = muestras[i][k];
        const salen = ls.filter((l): l is Lectura => l != null && l.barroM < TOLERANCIA_BARRO_M);
        const prob = enRed && ls.length ? salen.length / ls.length : 0;
        return {
          dia: k + 1,
          fecha,
          prob,
          barroM: Math.round(mediana(ls.map((l) => (l ? l.barroM : Infinity)).filter(Number.isFinite))),
          largoM: salen.length ? Math.round(mediana(salen.map((l) => l.largoM))) : null,
          minutos: salen.length ? Math.round(mediana(salen.map((l) => l.minutos))) : null,
        };
      }),
    };
  });

  return {
    destinoId: destino.id, fecha: p.fecha, dias, escenarios: p.escenarios, fuente: p.fuente,
    toleranciaM: TOLERANCIA_BARRO_M, corridas, lotes,
  };
}

export { aptos as tramosAptos };
