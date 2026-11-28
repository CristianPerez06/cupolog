// El camino con menos barro, calculado sobre la red de OSM.
//
// Valhalla elige por tiempo, no por barro, y cortarle caminos para empujarlo a
// otro es adivinar: desde un campo metido en la tierra la mitad de los cortes
// lo dejan sin camino (442), y el resultado depende del orden de los cortes.
// Acá se busca con Dijkstra el camino que pase por menos rojo, y después se le
// pide a Valhalla una ruta con puntos de paso sobre él.
import { aXY, distanciaM, type LngLat } from "./geo";
import type { Estado, Tramo } from "./tipos";

/** Peso por metro: un metro de rojo cuesta como 20 de camino seco; el asfalto, menos que la tierra seca. */
export const PESOS = { rojo: 20, amarillo: 2, pavimento: 0.6, otro: 1 } as const;
/** Valhalla no acepta muchos puntos de paso: se toman como mucho estos. */
const MAX_PASOS = 8;
/** Un pedazo más corto que esto no necesita punto de paso. */
const TRAMO_MINIMO_M = 60;

export type Arista = { a: number; m: number; tramo: number };
export type Red = { indice: Map<string, number>; coords: LngLat[]; ady: Arista[][] };

const redes = new WeakMap<Tramo[], Red>();
const clave6 = ([lng, lat]: LngLat) => `${lng.toFixed(6)},${lat.toFixed(6)}`;

/** El grafo de la red sin los tramos prohibidos para camiones, en caché por arreglo de tramos. No dirigido. */
export function red(tramos: Tramo[]): Red {
  const previa = redes.get(tramos);
  if (previa) return previa;
  const indice = new Map<string, number>();
  const coords: LngLat[] = [];
  const ady: Arista[][] = [];
  const nodo = (p: LngLat) => {
    const k = clave6(p);
    let i = indice.get(k);
    if (i === undefined) {
      i = coords.length;
      indice.set(k, i);
      coords.push(p);
      ady.push([]);
    }
    return i;
  };
  for (const t of tramos) {
    // El camión no puede ir por acá: ni como salida ni como meta.
    if (t.props.camion === false) continue;
    let previo = nodo(t.coords[0]);
    for (let i = 1; i < t.coords.length; i++) {
      const actual = nodo(t.coords[i]);
      const m = distanciaM(coords[previo], coords[actual]);
      ady[previo].push({ a: actual, m, tramo: t.props.id });
      ady[actual].push({ a: previo, m, tramo: t.props.id });
      previo = actual;
    }
  }
  const r = { indice, coords, ady };
  redes.set(tramos, r);
  return r;
}

/** El punto del tramo más cercano: el tramo, el segmento y la fracción. */
export function enganche(punto: LngLat, tramos: Tramo[], maxM: number) {
  const o = aXY(punto[0], punto[1]);
  // Margen en grados para el prefiltro: con uno fijo de 0,003° no encontraba nada.
  const g = maxM / 90_000;
  let mejor: { t: Tramo; i: number; f: number; d: number } | null = null;
  for (const t of tramos) {
    const [w, s, e, n] = t.bbox;
    if (punto[0] < w - g || punto[0] > e + g || punto[1] < s - g || punto[1] > n + g) continue;
    for (let i = 1; i < t.coords.length; i++) {
      const a = aXY(t.coords[i - 1][0], t.coords[i - 1][1]);
      const b = aXY(t.coords[i][0], t.coords[i][1]);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l2 = dx * dx + dy * dy;
      const f = l2 ? Math.max(0, Math.min(1, ((o[0] - a[0]) * dx + (o[1] - a[1]) * dy) / l2)) : 0;
      const d = Math.hypot(o[0] - (a[0] + f * dx), o[1] - (a[1] + f * dy));
      if (d <= maxM && (!mejor || d < mejor.d)) mejor = { t, i, f, d };
    }
  }
  return mejor;
}

/** Peso por metro de un tramo (por `props.id`) según su estado y su superficie. */
export function pesoTramo(tramo: number, est: Estado[], tramos: Tramo[]): number {
  return est[tramo] === "rojo"
    ? PESOS.rojo
    : est[tramo] === "amarillo"
      ? PESOS.amarillo
      : tramos[tramo]?.props.clase === "pavimento"
        ? PESOS.pavimento
        : PESOS.otro;
}

export type CaminoLocal = {
  /** Puntos de paso para Valhalla (hasta 8), en el orden del camino. */
  pasos: LngLat[];
  /** El camino entero, para no ponerle cortes encima. */
  linea: LngLat[];
  barroM: number;
  largoM: number;
};

/**
 * El camino con menos barro del campo al acopio sobre la red sin los caminos
 * prohibidos para camiones. null si el campo (300 m) o el acopio (2.000 m) no
 * están cerca de ningún camino, o si no hay camino.
 */
export function caminoConMenosBarro(origen: LngLat, destino: LngLat, tramos: Tramo[], est: Estado[]): CaminoLocal | null {
  const r = red(tramos);
  const aptos = tramos.filter((t) => t.props.camion !== false);
  const eo = enganche(origen, aptos, 300);
  const ed = enganche(destino, aptos, 2000);
  if (!eo || !ed) return null;

  const peso = (tramo: number) => pesoTramo(tramo, est, tramos);
  const esRojo = (tramo: number) => est[tramo] === "rojo";
  const n = r.coords.length;
  const costo = new Float64Array(n).fill(Infinity);
  const barro = new Float64Array(n);
  const largo = new Float64Array(n);
  const previo = new Int32Array(n).fill(-1);
  const tramoPrevio = new Int32Array(n).fill(-1);
  const listo = new Uint8Array(n);
  const cola = new Monticulo();

  // El campo está entre dos nodos de su tramo: se arranca por los dos lados.
  const ao = nodoDe(r, eo.t.coords[eo.i - 1]);
  const bo = nodoDe(r, eo.t.coords[eo.i]);
  const segO = distanciaM(r.coords[ao], r.coords[bo]);
  const idO = eo.t.props.id;
  for (const [nodo, m] of [
    [ao, eo.f * segO],
    [bo, (1 - eo.f) * segO],
  ] as const) {
    if (m * peso(idO) < costo[nodo]) {
      costo[nodo] = m * peso(idO);
      barro[nodo] = esRojo(idO) ? m : 0;
      largo[nodo] = m;
      tramoPrevio[nodo] = idO;
      cola.poner(nodo, costo[nodo]);
    }
  }
  // Y se llega al acopio por cualquiera de los dos nodos de su tramo.
  const ad = nodoDe(r, ed.t.coords[ed.i - 1]);
  const bd = nodoDe(r, ed.t.coords[ed.i]);

  let meta = -1;
  while (cola.tamano) {
    const u = cola.sacar();
    if (listo[u]) continue;
    listo[u] = 1;
    if (u === ad || u === bd) {
      meta = u;
      break;
    }
    for (const { a: v, m, tramo } of r.ady[u]) {
      const c = costo[u] + m * peso(tramo);
      if (c < costo[v]) {
        costo[v] = c;
        barro[v] = barro[u] + (esRojo(tramo) ? m : 0);
        largo[v] = largo[u] + m;
        previo[v] = u;
        tramoPrevio[v] = tramo;
        cola.poner(v, c);
      }
    }
  }
  if (meta < 0) return null;

  // El camino de vuelta, agrupado por tramo.
  const nodos: number[] = [];
  for (let v = meta; v >= 0; v = previo[v]) nodos.unshift(v);
  const corridas: { tramo: number; pts: LngLat[] }[] = [];
  for (const v of nodos) {
    const t = tramoPrevio[v];
    const ultima = corridas[corridas.length - 1];
    if (ultima && ultima.tramo === t) ultima.pts.push(r.coords[v]);
    // La primera corrida arranca en el campo, no en su primer nodo: sin eso, la salida no tenía punto de paso.
    else corridas.push({ tramo: t, pts: ultima ? [ultima.pts[ultima.pts.length - 1], r.coords[v]] : [origen, r.coords[v]] });
  }

  // Un punto de paso en el medio de cada corrida. Primero las de tierra (son
  // las que deciden por dónde se esquiva el barro) y después las de asfalto
  // más largas, hasta 8, en el orden del camino.
  const candidatos = corridas
    .map((c, orden) => {
      let total = 0;
      for (let i = 1; i < c.pts.length; i++) total += distanciaM(c.pts[i - 1], c.pts[i]);
      const tierra = tramos[c.tramo]?.props.clase !== "pavimento";
      return { orden, total, tierra, punto: mitad(c.pts, total) };
    })
    .filter((c) => c.total >= TRAMO_MINIMO_M);
  const elegidos = [...candidatos]
    .sort((x, y) => Number(y.tierra) - Number(x.tierra) || y.total - x.total)
    .slice(0, MAX_PASOS)
    .sort((x, y) => x.orden - y.orden);
  return {
    pasos: elegidos.map((c) => c.punto),
    linea: [origen, ...nodos.map((v) => r.coords[v])],
    barroM: barro[meta],
    largoM: largo[meta],
  };
}

export function nodoDe(r: Red, p: LngLat): number {
  return r.indice.get(clave6(p)) ?? -1;
}

/** El punto que está a la mitad del largo de una línea. */
function mitad(pts: LngLat[], total: number): LngLat {
  let falta = total / 2;
  for (let i = 1; i < pts.length; i++) {
    const d = distanciaM(pts[i - 1], pts[i]);
    if (d >= falta) {
      const f = d ? falta / d : 0;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
    }
    falta -= d;
  }
  return pts[pts.length - 1];
}

/** Montículo binario mínimo de (nodo, costo). */
export class Monticulo {
  private nodos: number[] = [];
  private costos: number[] = [];
  get tamano() {
    return this.nodos.length;
  }
  poner(nodo: number, costo: number) {
    this.nodos.push(nodo);
    this.costos.push(costo);
    let i = this.nodos.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.costos[p] <= this.costos[i]) break;
      this.cambiar(i, p);
      i = p;
    }
  }
  sacar(): number {
    const raiz = this.nodos[0];
    const ultimo = this.nodos.length - 1;
    this.cambiar(0, ultimo);
    this.nodos.pop();
    this.costos.pop();
    let i = 0;
    for (;;) {
      const l = 2 * i + 1;
      const d = l + 1;
      let m = i;
      if (l < this.nodos.length && this.costos[l] < this.costos[m]) m = l;
      if (d < this.nodos.length && this.costos[d] < this.costos[m]) m = d;
      if (m === i) break;
      this.cambiar(i, m);
      i = m;
    }
    return raiz;
  }
  private cambiar(i: number, j: number) {
    [this.nodos[i], this.nodos[j]] = [this.nodos[j], this.nodos[i]];
    [this.costos[i], this.costos[j]] = [this.costos[j], this.costos[i]];
  }
}
