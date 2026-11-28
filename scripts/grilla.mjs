// Grilla de lluvia sobre el departamento San Lorenzo (Santa Fe): 5×5 celdas de
// 0,1° de lado. La comparten los scripts de datos; la app usa su copia en
// TypeScript (lib/grilla.ts, en el cambio 02).

export const BBOX = { sur: -33.0, oeste: -61.1, norte: -32.55, este: -60.65 };
export const FILAS = 5;
export const COLUMNAS = 5;
export const PASO = 0.1;

// Centro de la celda (0, 0): la fila 0 está al norte y la columna 0 al oeste.
const LAT_FILA_0 = -32.575;
const LON_COLUMNA_0 = -61.075;

/** Redondea para que la suma de pasos no deje restos como -32.77499999. */
const redondear = (n) => Math.round(n * 1e6) / 1e6;

const acotar = (n, min, max) => Math.min(max, Math.max(min, n));

/** Todas las celdas, de norte a sur y de oeste a este. */
export function celdas() {
  const lista = [];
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

/** Id de la celda más cercana a un punto; fuera de la grilla, la del borde. */
export function celdaDe(lon, lat) {
  const fila = acotar(Math.round((LAT_FILA_0 - lat) / PASO), 0, FILAS - 1);
  const columna = acotar(Math.round((lon - LON_COLUMNA_0) / PASO), 0, COLUMNAS - 1);
  return `r${fila}c${columna}`;
}
