// El pronóstico del corredor pasado al modelo de transitabilidad. Funciones
// puras: cada día del 1 al 7 se evalúa con la ventana de 3 días que termina
// ahí, como `Lluvias`, así se reusan `estados()` y `estadoTramo()` sin tocarlos.
import type { AjusteLluvia, ArchivoLluvia, ArchivoPronostico, Lluvias } from "./tipos";

/** Días del horizonte: del 1 (hoy) al 7. */
export const DIAS_HORIZONTE = 7;

const unDecimal = (n: number) => Math.round(n * 10) / 10;

function validarDia(dia: number) {
  if (!Number.isInteger(dia) || dia < 1 || dia > DIAS_HORIZONTE) {
    throw new RangeError(`Día fuera del horizonte: ${dia}`);
  }
}

/**
 * La ventana del día `dia` (1 a 7) de una serie de 9 valores
 * `[anteayer, ayer, d1, …, d7]`: el día 1 es `[anteayer, ayer, hoy]`.
 */
export function lluviasDelDia(serie: number[], dia: number): Lluvias {
  validarDia(dia);
  return [serie[dia - 1] ?? 0, serie[dia] ?? 0, serie[dia + 1] ?? 0];
}

/** El `ArchivoLluvia` de un día y un escenario, para llamar a `estados()`. */
export function archivoLluviaDelDia(p: ArchivoPronostico, dia: number, escenario: number): ArchivoLluvia {
  validarDia(dia);
  const celdas: Record<string, Lluvias> = {};
  for (const [id, series] of Object.entries(p.celdas)) {
    const serie = series[escenario];
    if (!serie) throw new RangeError(`Escenario fuera de rango: ${escenario}`);
    celdas[id] = lluviasDelDia(serie, dia);
  }
  return { fecha: p.dias[dia + 1], celdas };
}

function mediana(valores: number[]): number {
  if (valores.length === 0) return 0;
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
}

/** Mediana entre escenarios de la serie de una celda, en el índice `i` de `dias`. */
function medianaEnIndice(p: ArchivoPronostico, celda: string, i: number): number {
  const series = p.celdas[celda];
  if (!series) return 0;
  return unDecimal(mediana(series.map((s) => s[i] ?? 0)));
}

/** La lluvia típica (mediana entre escenarios) de una celda el día `dia`, en mm. */
export function medianaDelDia(p: ArchivoPronostico, celda: string, dia: number): number {
  validarDia(dia);
  return medianaEnIndice(p, celda, dia + 1);
}

/** El `ArchivoLluvia` del día `dia` armado con las medianas de cada uno de los 3 días de la ventana. */
export function archivoLluviaMediano(p: ArchivoPronostico, dia: number): ArchivoLluvia {
  validarDia(dia);
  const celdas: Record<string, Lluvias> = {};
  for (const id of Object.keys(p.celdas)) {
    celdas[id] = [medianaEnIndice(p, id, dia - 1), medianaEnIndice(p, id, dia), medianaEnIndice(p, id, dia + 1)];
  }
  return { fecha: p.dias[dia + 1], celdas };
}

/**
 * Una copia del pronóstico con los ajustes sumados en todos los escenarios,
 * sin dejar valores negativos. Con `ajustes` vacío devuelve el mismo objeto,
 * para que las cachés por identidad sigan sirviendo.
 */
export function aplicarAjustes(p: ArchivoPronostico, ajustes: AjusteLluvia[]): ArchivoPronostico {
  if (ajustes.length === 0) return p;
  for (const a of ajustes) validarDia(a.dia);
  const celdas: Record<string, number[][]> = {};
  for (const [id, series] of Object.entries(p.celdas)) {
    const propios = ajustes.filter((a) => a.celda === undefined || a.celda === id);
    celdas[id] = propios.length === 0
      ? series
      : series.map((serie) => {
          const copia = [...serie];
          for (const a of propios) copia[a.dia + 1] = unDecimal(Math.max(0, (copia[a.dia + 1] ?? 0) + a.mm));
          return copia;
        });
  }
  return { ...p, celdas };
}

/** Clave de caché: fecha, fuente y escenarios, más un hash corto (FNV-1a) de los números. */
export function firmaPronostico(p: ArchivoPronostico): string {
  let h = 0x811c9dc5;
  const mezclar = (n: number) => {
    h ^= n & 0xffff;
    h = Math.imul(h, 0x01000193);
    h ^= n >>> 16;
    h = Math.imul(h, 0x01000193);
  };
  for (const id of Object.keys(p.celdas).sort()) {
    for (const c of id) mezclar(c.charCodeAt(0));
    for (const serie of p.celdas[id]) for (const mm of serie) mezclar(Math.round(mm * 10));
  }
  return `${p.fecha}|${p.fuente}|${p.escenarios}|${(h >>> 0).toString(36)}`;
}
