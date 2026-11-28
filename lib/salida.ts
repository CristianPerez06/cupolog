// El camino con menos barro sobre la red local, con Dijkstra. Se usa cuando
// cortar lo rojo no alcanza: los cortes empujan a Valhalla al siguiente camino
// de tierra, el resultado depende del orden y muchos lotes encierran al campo.
import { aLngLat, aXY, type LngLat, type XY } from "./geo";
import type { Estado, Tramo } from "./tipos";

/** Peso por metro según el estado y la superficie. */
export const PESOS = { rojo: 20, amarillo: 2, pavimento: 0.6, otro: 1 } as const;

const MAX_ORIGEN_M = 300;
const MAX_DESTINO_M = 2000;
const MIN_CORRIDA_M = 60;
const MAX_PASOS = 8;

type Vecino = { hacia: number; m: number; tramoId: number };

type Grafo = {
  nodos: LngLat[];
  xy: XY[];
  vecinos: Vecino[][];
  /** Nodos de cada tramo apto para camiones, por id (null si no pasa un camión). */
  nodosDeTramo: (number[] | null)[];
};

const grafos = new WeakMap<Tramo[], Grafo>();

function grafo(tramos: Tramo[]): Grafo {
  const guardado = grafos.get(tramos);
  if (guardado) return guardado;
  const indice = new Map<string, number>();
  const nodos: LngLat[] = [];
  const xy: XY[] = [];
  const vecinos: Vecino[][] = [];
  const nodosDeTramo: (number[] | null)[] = [];
  const nodo = (p: LngLat) => {
    const k = `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
    let i = indice.get(k);
    if (i === undefined) {
      i = nodos.length;
      indice.set(k, i);
      nodos.push(p);
      xy.push(aXY(p[0], p[1]));
      vecinos.push([]);
    }
    return i;
  };
  for (const { props, coords } of tramos) {
    if (!props.camion) {
      nodosDeTramo[props.id] = null;
      continue;
    }
    const ids = coords.map(nodo);
    nodosDeTramo[props.id] = ids;
    for (let i = 1; i < ids.length; i++) {
      const [ax, ay] = xy[ids[i - 1]];
      const [bx, by] = xy[ids[i]];
      const m = Math.hypot(bx - ax, by - ay);
      vecinos[ids[i - 1]].push({ hacia: ids[i], m, tramoId: props.id });
      vecinos[ids[i]].push({ hacia: ids[i - 1], m, tramoId: props.id });
    }
  }
  const g = { nodos, xy, vecinos, nodosDeTramo };
  grafos.set(tramos, g);
  return g;
}

type Enganche = { tramoId: number; a: number; b: number; punto: LngLat; aM: number; bM: number; dist: number };

/** El segmento apto para camiones más cercano a `p`, a `maxM` o menos. */
function enganchar(g: Grafo, tramos: Tramo[], p: LngLat, maxM: number): Enganche | null {
  // Margen en grados para el prefiltro: con uno fijo de 0,003° no encontraba nada.
  const margen = maxM / 90_000;
  const [px, py] = aXY(p[0], p[1]);
  let mejor: Enganche | null = null;
  for (const { props, bbox } of tramos) {
    const ids = g.nodosDeTramo[props.id];
    if (!ids) continue;
    const [o, s, e, n] = bbox;
    if (p[0] < o - margen || p[0] > e + margen || p[1] < s - margen || p[1] > n + margen) continue;
    for (let i = 1; i < ids.length; i++) {
      const [ax, ay] = g.xy[ids[i - 1]];
      const [bx, by] = g.xy[ids[i]];
      const sx = bx - ax, sy = by - ay;
      const largo = Math.hypot(sx, sy);
      const t = largo === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * sx + (py - ay) * sy) / (largo * largo)));
      const qx = ax + t * sx, qy = ay + t * sy;
      const dist = Math.hypot(px - qx, py - qy);
      if (dist <= maxM && (!mejor || dist < mejor.dist)) {
        mejor = { tramoId: props.id, a: ids[i - 1], b: ids[i], punto: aLngLat([qx, qy]), aM: t * largo, bM: (1 - t) * largo, dist };
      }
    }
  }
  return mejor;
}

/** Montículo binario de [costo, nodo]. */
class Monticulo {
  private datos: [number, number][] = [];
  get size() {
    return this.datos.length;
  }
  push(x: [number, number]) {
    const d = this.datos;
    d.push(x);
    let i = d.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (d[p][0] <= d[i][0]) break;
      [d[p], d[i]] = [d[i], d[p]];
      i = p;
    }
  }
  pop(): [number, number] | undefined {
    const d = this.datos;
    const tope = d[0];
    const ultimo = d.pop();
    if (d.length && ultimo) {
      d[0] = ultimo;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < d.length && d[l][0] < d[m][0]) m = l;
        if (r < d.length && d[r][0] < d[m][0]) m = r;
        if (m === i) break;
        [d[m], d[i]] = [d[i], d[m]];
        i = m;
      }
    }
    return tope;
  }
  peek() {
    return this.datos[0];
  }
}

export type CaminoLocal = {
  /** Puntos de paso para Valhalla, en el orden del camino (hasta 8). */
  pasos: LngLat[];
  linea: LngLat[];
  barroM: number;
  largoM: number;
};

type Paso = { desde: LngLat; hasta: LngLat; m: number; tramoId: number };

/**
 * El camino con menos barro de `origen` a `destino` sobre la red sin tramos
 * prohibidos para camiones. Pesos por metro: rojo 20, amarillo 2, pavimento
 * 0,6 y lo demás 1. null si no hay camino o los puntos están lejos de la red.
 */
export function caminoConMenosBarro(origen: LngLat, destino: LngLat, tramos: Tramo[], estados: Estado[]): CaminoLocal | null {
  const g = grafo(tramos);
  const ini = enganchar(g, tramos, origen, MAX_ORIGEN_M);
  const fin = enganchar(g, tramos, destino, MAX_DESTINO_M);
  if (!ini || !fin) return null;

  const peso = (tramoId: number) => {
    const estado = estados[tramoId];
    if (estado === "rojo") return PESOS.rojo;
    if (estado === "amarillo") return PESOS.amarillo;
    return tramos[tramoId].props.clase === "pavimento" ? PESOS.pavimento : PESOS.otro;
  };

  const costo = new Float64Array(g.nodos.length).fill(Infinity);
  const previo = new Int32Array(g.nodos.length).fill(-2); // -1: sale del origen
  const tramoPrevio = new Int32Array(g.nodos.length).fill(-1);
  const cola = new Monticulo();
  const pIni = peso(ini.tramoId);
  for (const [n, m] of [[ini.a, ini.aM], [ini.b, ini.bM]] as const) {
    if (m * pIni < costo[n]) {
      costo[n] = m * pIni;
      previo[n] = -1;
      tramoPrevio[n] = ini.tramoId;
      cola.push([costo[n], n]);
    }
  }

  const pFin = peso(fin.tramoId);
  let mejor = Infinity;
  let ultimo = -1;
  while (cola.size) {
    const tope = cola.peek()!;
    if (tope[0] >= mejor) break;
    const [c, n] = cola.pop()!;
    if (c > costo[n]) continue;
    if (n === fin.a || n === fin.b) {
      const total = c + (n === fin.a ? fin.aM : fin.bM) * pFin;
      if (total < mejor) {
        mejor = total;
        ultimo = n;
      }
    }
    for (const v of g.vecinos[n]) {
      const nuevo = c + v.m * peso(v.tramoId);
      if (nuevo < costo[v.hacia]) {
        costo[v.hacia] = nuevo;
        previo[v.hacia] = n;
        tramoPrevio[v.hacia] = v.tramoId;
        cola.push([nuevo, v.hacia]);
      }
    }
  }
  if (ultimo < 0) return null;

  // Reconstruir: del origen al destino, paso por paso, cada uno con su tramo.
  const pasosInvertidos: Paso[] = [{ desde: g.nodos[ultimo], hasta: fin.punto, m: ultimo === fin.a ? fin.aM : fin.bM, tramoId: fin.tramoId }];
  for (let n = ultimo; ; ) {
    const p = previo[n];
    if (p === -1) {
      pasosInvertidos.push({ desde: ini.punto, hasta: g.nodos[n], m: n === ini.a ? ini.aM : ini.bM, tramoId: ini.tramoId });
      break;
    }
    const [ax, ay] = g.xy[p];
    const [bx, by] = g.xy[n];
    pasosInvertidos.push({ desde: g.nodos[p], hasta: g.nodos[n], m: Math.hypot(bx - ax, by - ay), tramoId: tramoPrevio[n] });
    n = p;
  }
  const pasos = pasosInvertidos.reverse().filter((p) => p.m > 0);

  const linea: LngLat[] = [ini.punto, ...pasos.map((p) => p.hasta)];
  let barroM = 0;
  let largoM = 0;
  for (const p of pasos) {
    largoM += p.m;
    if (estados[p.tramoId] === "rojo") barroM += p.m;
  }

  // Corridas por tramo; la primera arranca en el origen (sin eso, la salida no tenía punto de paso).
  type Corrida = { orden: number; tramoId: number; pasos: Paso[]; m: number };
  const corridas: Corrida[] = [];
  for (const p of pasos) {
    const ultima = corridas[corridas.length - 1];
    if (ultima && ultima.tramoId === p.tramoId) {
      ultima.pasos.push(p);
      ultima.m += p.m;
    } else corridas.push({ orden: corridas.length, tramoId: p.tramoId, pasos: [p], m: p.m });
  }
  const mitad = (c: Corrida): LngLat => {
    let falta = c.m / 2;
    for (const p of c.pasos) {
      if (falta <= p.m) {
        const t = p.m === 0 ? 0 : falta / p.m;
        const [ax, ay] = aXY(p.desde[0], p.desde[1]);
        const [bx, by] = aXY(p.hasta[0], p.hasta[1]);
        return aLngLat([ax + t * (bx - ax), ay + t * (by - ay)]);
      }
      falta -= p.m;
    }
    return c.pasos[c.pasos.length - 1].hasta;
  };
  const largas = corridas.filter((c) => c.m >= MIN_CORRIDA_M);
  const esTierra = (c: Corrida) => tramos[c.tramoId].props.clase !== "pavimento";
  const elegidas = [
    ...largas.filter(esTierra).sort((a, b) => b.m - a.m),
    ...largas.filter((c) => !esTierra(c)).sort((a, b) => b.m - a.m),
  ]
    .slice(0, MAX_PASOS)
    .sort((a, b) => a.orden - b.orden);

  return { pasos: elegidas.map(mitad), linea, barroM, largoM };
}
