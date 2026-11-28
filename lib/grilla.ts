// Copia en TypeScript de scripts/grilla.mjs: tienen que coincidir.
import type { Celda } from "./tipos";

export const BBOX = { sur: -33.0, oeste: -61.1, norte: -32.55, este: -60.65 };
export const FILAS = 5;
export const COLUMNAS = 5;
export const PASO = 0.1;

const LAT_FILA_0 = -32.575;
const LON_COLUMNA_0 = -61.075;

const redondear = (n: number) => Math.round(n * 1e6) / 1e6;

/** Las 25 celdas, de norte a sur y de oeste a este. */
export function celdasGrilla(): Celda[] {
  const lista: Celda[] = [];
  for (let fila = 0; fila < FILAS; fila++) {
    for (let columna = 0; columna < COLUMNAS; columna++) {
      lista.push({
        id: `r${fila}c${columna}`,
        fila,
        columna,
        lat: redondear(LAT_FILA_0 - fila * PASO),
        lon: redondear(LON_COLUMNA_0 + columna * PASO),
      });
    }
  }
  return lista;
}

const acotar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Id de la celda más cercana a un punto; fuera de la grilla, la del borde. */
export function celdaDe(lon: number, lat: number): string {
  const fila = acotar(Math.round((LAT_FILA_0 - lat) / PASO), 0, FILAS - 1);
  const columna = acotar(Math.round((lon - LON_COLUMNA_0) / PASO), 0, COLUMNAS - 1);
  return `r${fila}c${columna}`;
}
