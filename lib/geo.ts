// Geometría plana: proyección equirectangular centrada en el departamento.
// A 50 km del centro el error es menor a un metro, así que no hace falta Turf.

export type XY = [x: number, y: number];
export type LngLat = [lng: number, lat: number];
export type BBox = [oeste: number, sur: number, este: number, norte: number];

export const LAT_CENTRO = -32.78;
export const M_POR_GRADO = 111_320;
const COS_CENTRO = Math.cos((LAT_CENTRO * Math.PI) / 180);

/** Lng/lat a metros en el plano. */
export function aXY(lng: number, lat: number): XY {
  return [lng * M_POR_GRADO * COS_CENTRO, lat * M_POR_GRADO];
}

/** Metros en el plano a lng/lat. */
export function aLngLat([x, y]: XY): LngLat {
  return [x / (M_POR_GRADO * COS_CENTRO), y / M_POR_GRADO];
}

/** Distancia en metros entre dos puntos lng/lat. */
export function distanciaM(a: LngLat, b: LngLat): number {
  const [ax, ay] = aXY(a[0], a[1]);
  const [bx, by] = aXY(b[0], b[1]);
  return Math.hypot(bx - ax, by - ay);
}

/** Punto de una línea lng/lat más cercano a `p`, y su distancia en metros. */
export function puntoMasCercano(p: LngLat, linea: LngLat[]): { punto: LngLat; distM: number } {
  const [px, py] = aXY(p[0], p[1]);
  let mejor: XY = aXY(linea[0][0], linea[0][1]);
  let mejorM = Math.hypot(px - mejor[0], py - mejor[1]);
  let anterior = mejor;
  for (let i = 1; i < linea.length; i++) {
    const actual = aXY(linea[i][0], linea[i][1]);
    const dx = actual[0] - anterior[0];
    const dy = actual[1] - anterior[1];
    const largo2 = dx * dx + dy * dy;
    const t = largo2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - anterior[0]) * dx + (py - anterior[1]) * dy) / largo2));
    const q: XY = [anterior[0] + t * dx, anterior[1] + t * dy];
    const m = Math.hypot(px - q[0], py - q[1]);
    if (m < mejorM) {
      mejorM = m;
      mejor = q;
    }
    anterior = actual;
  }
  return { punto: aLngLat(mejor), distM: mejorM };
}

/** Distancia en metros de un punto a una línea de coordenadas lng/lat. */
export function distanciaALineaM(p: LngLat, linea: LngLat[]): number {
  return puntoMasCercano(p, linea).distM;
}

/** Bbox [oeste, sur, este, norte] de una lista de coordenadas lng/lat. */
export function bboxDe(coords: LngLat[]): BBox {
  let oeste = Infinity, sur = Infinity, este = -Infinity, norte = -Infinity;
  for (const [lng, lat] of coords) {
    if (lng < oeste) oeste = lng;
    if (lng > este) este = lng;
    if (lat < sur) sur = lat;
    if (lat > norte) norte = lat;
  }
  return [oeste, sur, este, norte];
}

/**
 * Triángulo equilátero de `ladoM` metros de lado centrado en `centro`, como
 * anillo abierto (3 vértices): Valhalla lo cierra y gasta 4.
 */
export function triangulo(centro: LngLat, ladoM: number): LngLat[] {
  const [cx, cy] = aXY(centro[0], centro[1]);
  const radio = ladoM / Math.sqrt(3);
  return [90, 210, 330].map((grados) => {
    const a = (grados * Math.PI) / 180;
    const [lng, lat] = aLngLat([cx + radio * Math.cos(a), cy + radio * Math.sin(a)]);
    return [Math.round(lng * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6] as LngLat;
  });
}

// ---------------------------------------------------------------------------
// Medición de rutas sobre la red.

type Ubicacion = { dist: number; pos: number; punto: LngLat };

/**
 * Una línea en metros con una grilla de celdas para buscar cerca rápido.
 * `ubicar(p)` da la distancia al punto más cercano de la línea, su posición
 * (metros desde el inicio) y el punto; Infinity si está a más de una celda.
 */
export class LineaIndexada {
  readonly linea: LngLat[];
  readonly largoM: number;
  readonly bbox: BBox;
  private readonly xy: XY[];
  private readonly acum: number[];
  private readonly celdas = new Map<string, number[]>();

  constructor(linea: LngLat[], private readonly celdaM = 200) {
    this.linea = linea;
    this.xy = linea.map(([lng, lat]) => aXY(lng, lat));
    this.acum = [0];
    for (let i = 1; i < this.xy.length; i++) {
      const [ax, ay] = this.xy[i - 1];
      const [bx, by] = this.xy[i];
      this.acum.push(this.acum[i - 1] + Math.hypot(bx - ax, by - ay));
      const x0 = Math.floor(Math.min(ax, bx) / celdaM), x1 = Math.floor(Math.max(ax, bx) / celdaM);
      const y0 = Math.floor(Math.min(ay, by) / celdaM), y1 = Math.floor(Math.max(ay, by) / celdaM);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const clave = `${cx},${cy}`;
          const lista = this.celdas.get(clave);
          if (lista) lista.push(i - 1);
          else this.celdas.set(clave, [i - 1]);
        }
      }
    }
    if (this.xy.length === 1) this.celdas.set(this.clave(this.xy[0]), []);
    this.largoM = this.acum[this.acum.length - 1] ?? 0;
    this.bbox = linea.length ? bboxDe(linea) : [0, 0, 0, 0];
  }

  private clave([x, y]: XY) {
    return `${Math.floor(x / this.celdaM)},${Math.floor(y / this.celdaM)}`;
  }

  ubicar(p: LngLat): Ubicacion {
    const [px, py] = aXY(p[0], p[1]);
    const cx = Math.floor(px / this.celdaM);
    const cy = Math.floor(py / this.celdaM);
    const vistos = new Set<number>();
    let mejor: Ubicacion = { dist: Infinity, pos: 0, punto: p };
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const i of this.celdas.get(`${cx + dx},${cy + dy}`) ?? []) {
          if (vistos.has(i)) continue;
          vistos.add(i);
          const [ax, ay] = this.xy[i];
          const [bx, by] = this.xy[i + 1];
          const sx = bx - ax, sy = by - ay;
          const largo2 = sx * sx + sy * sy;
          const t = largo2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * sx + (py - ay) * sy) / largo2));
          const qx = ax + t * sx, qy = ay + t * sy;
          const dist = Math.hypot(px - qx, py - qy);
          if (dist < mejor.dist) mejor = { dist, pos: this.acum[i] + t * Math.sqrt(largo2), punto: aLngLat([qx, qy]) };
        }
      }
    }
    return mejor;
  }

  distancia(p: LngLat): number {
    return this.ubicar(p).dist;
  }

  /** Punto de la línea a `pos` metros del inicio. */
  puntoEn(pos: number): LngLat {
    if (this.xy.length === 0) return [0, 0];
    if (pos <= 0) return this.linea[0];
    if (pos >= this.largoM) return this.linea[this.linea.length - 1];
    let lo = 0, hi = this.acum.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (this.acum[m] <= pos) lo = m;
      else hi = m;
    }
    const tramo = this.acum[hi] - this.acum[lo];
    const t = tramo === 0 ? 0 : (pos - this.acum[lo]) / tramo;
    const [ax, ay] = this.xy[lo];
    const [bx, by] = this.xy[hi];
    return aLngLat([ax + t * (bx - ax), ay + t * (by - ay)]);
  }

  /** Si la línea pasa por alguna celda vecina al bbox [o, s, e, n]. */
  cerca([o, s, e, n]: BBox): boolean {
    const [x0, y0] = aXY(o, s);
    const [x1, y1] = aXY(e, n);
    const cx0 = Math.floor(x0 / this.celdaM) - 1, cx1 = Math.floor(x1 / this.celdaM) + 1;
    const cy0 = Math.floor(y0 / this.celdaM) - 1, cy1 = Math.floor(y1 / this.celdaM) + 1;
    if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > this.celdas.size) {
      for (const clave of this.celdas.keys()) {
        const [cx, cy] = clave.split(",").map(Number);
        if (cx >= cx0 && cx <= cx1 && cy >= cy0 && cy <= cy1) return true;
      }
      return false;
    }
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) if (this.celdas.has(`${cx},${cy}`)) return true;
    }
    return false;
  }
}

/** Parte de un tramo que la ruta recorre. Posiciones en metros sobre la ruta. */
export type Solape = {
  tramoId: number;
  largoM: number;
  centro: LngLat;
  /** Puntos sobre la ruta cada ~100 m. */
  puntos: LngLat[];
  desdeM: number;
  hastaM: number;
};

/** Tramo mínimo para medir solapes (lo que usa de un Tramo). */
export type TramoMedible = { props: { id: number }; coords: LngLat[]; bbox: BBox };

const PASO_MUESTRA_M = 10;
const PASO_PUNTOS_M = 100;

/** Solape entre `desdeM` y `hastaM` de la ruta, con su centro y puntos sobre la ruta. */
export function solapeEn(ruta: LineaIndexada, tramoId: number, desdeM: number, hastaM: number): Solape {
  const largoM = hastaM - desdeM;
  const n = Math.max(1, Math.round(largoM / PASO_PUNTOS_M));
  const puntos: LngLat[] = [];
  for (let i = 0; i < n; i++) puntos.push(ruta.puntoEn(desdeM + ((i + 0.5) * largoM) / n));
  return { tramoId, largoM, centro: ruta.puntoEn((desdeM + hastaM) / 2), puntos, desdeM, hastaM };
}

/** Muestras de una línea cada `paso` metros, con su distancia recorrida. */
function muestrear(coords: LngLat[], paso: number): { p: LngLat; m: number }[] {
  const xy = coords.map(([lng, lat]) => aXY(lng, lat));
  const muestras: { p: LngLat; m: number }[] = [{ p: coords[0], m: 0 }];
  let recorrido = 0;
  let proxima = paso;
  for (let i = 1; i < xy.length; i++) {
    const [ax, ay] = xy[i - 1];
    const [bx, by] = xy[i];
    const largo = Math.hypot(bx - ax, by - ay);
    while (proxima <= recorrido + largo) {
      const t = (proxima - recorrido) / largo;
      muestras.push({ p: aLngLat([ax + t * (bx - ax), ay + t * (by - ay)]), m: proxima });
      proxima += paso;
    }
    recorrido += largo;
  }
  if (recorrido - muestras[muestras.length - 1].m > 1) muestras.push({ p: coords[coords.length - 1], m: recorrido });
  return muestras;
}

/**
 * Partes de los tramos que recorre la ruta: corridas de muestras (cada 10 m)
 * a `toleranciaM` o menos de la ruta, de `minimoM` o más.
 */
export function solapes(
  ruta: LineaIndexada,
  tramos: TramoMedible[],
  { toleranciaM = 15, minimoM = 60 }: { toleranciaM?: number; minimoM?: number } = {},
): Solape[] {
  const resultado: Solape[] = [];
  if (ruta.linea.length < 2) return resultado;
  const margen = 0.001;
  const [ro, rs, re, rn] = ruta.bbox;
  for (const tramo of tramos) {
    const [o, s, e, n] = tramo.bbox;
    // Sin estos dos filtros, con ~21.700 tramos tardaba 200 ms.
    if (o > re + margen || e < ro - margen || s > rn + margen || n < rs - margen) continue;
    if (!ruta.cerca(tramo.bbox)) continue;

    let corrida: { m: number; pos: number }[] = [];
    const cerrar = () => {
      if (corrida.length > 1 && corrida[corrida.length - 1].m - corrida[0].m >= minimoM) {
        const posiciones = corrida.map((c) => c.pos);
        resultado.push(solapeEn(ruta, tramo.props.id, Math.min(...posiciones), Math.max(...posiciones)));
      }
      corrida = [];
    };
    for (const { p, m } of muestrear(tramo.coords, PASO_MUESTRA_M)) {
      const u = ruta.ubicar(p);
      if (u.dist <= toleranciaM) corrida.push({ m, pos: u.pos });
      else cerrar();
    }
    cerrar();
  }
  return resultado;
}

/** Une intervalos que se tocan o están a `tolerancia` o menos. */
function unir(intervalos: [number, number][], tolerancia: number): [number, number][] {
  const ordenados = [...intervalos].sort((a, b) => a[0] - b[0]);
  const unidos: [number, number][] = [];
  for (const [d, h] of ordenados) {
    const ultimo = unidos[unidos.length - 1];
    if (ultimo && d <= ultimo[1] + tolerancia) ultimo[1] = Math.max(ultimo[1], h);
    else unidos.push([d, h]);
  }
  return unidos;
}

/**
 * Saca de los solapes de tierra lo que la ruta recorre por pavimento: al
 * costado de muchas rutas corre una colectora de tierra a menos de 15 m, y un
 * camión por el asfalto contaba como barro (y el corte en la colectora cortaba
 * la ruta nacional).
 */
export function preferirPavimento(
  lista: Solape[],
  esPavimento: (tramoId: number) => boolean,
  ruta: LineaIndexada,
  { toleranciaM = 20, minimoM = 60 }: { toleranciaM?: number; minimoM?: number } = {},
): Solape[] {
  const pavimento = unir(
    lista.filter((s) => esPavimento(s.tramoId)).map((s) => [s.desdeM, s.hastaM] as [number, number]),
    toleranciaM,
  ).map(([d, h]) => [d - toleranciaM, h + toleranciaM] as [number, number]);
  const resultado: Solape[] = [];
  for (const s of lista) {
    if (esPavimento(s.tramoId)) {
      resultado.push(s);
      continue;
    }
    // Restar los intervalos de pavimento.
    let partes: [number, number][] = [[s.desdeM, s.hastaM]];
    for (const [pd, ph] of pavimento) {
      partes = partes.flatMap(([d, h]): [number, number][] => {
        if (ph <= d || pd >= h) return [[d, h]];
        const quedan: [number, number][] = [];
        if (pd > d) quedan.push([d, pd]);
        if (ph < h) quedan.push([ph, h]);
        return quedan;
      });
    }
    if (partes.length === 1 && partes[0][0] === s.desdeM && partes[0][1] === s.hastaM) {
      resultado.push(s);
      continue;
    }
    for (const [d, h] of partes) if (h - d >= minimoM) resultado.push(solapeEn(ruta, s.tramoId, d, h));
  }
  return resultado;
}
