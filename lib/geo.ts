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
