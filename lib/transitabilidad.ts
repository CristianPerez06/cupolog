// Modelo de transitabilidad: el estado de un tramo según la lluvia de su
// celda, su superficie y los reportes cercanos. Funciones puras, iguales en el
// navegador y en el servidor.
import type { Clase, Estado, Lluvias, TipoPin } from "./tipos";

/** Índice de lluvia de tres días en mm: pesa más lo que llovió más cerca. */
export function indiceLluvia([anteayer, ayer, hoy]: Lluvias): number {
  return 1.0 * (hoy || 0) + 0.6 * (ayer || 0) + 0.35 * (anteayer || 0);
}

// OJO: los umbrales son hipótesis del modelo, sin calibrar. Hay que ajustarlos
// con los reportes de los usuarios, y la interfaz tiene que aclararlo.
export const UMBRALES: Record<Clase, { amarillo: number; rojo: number }> = {
  pavimento: { amarillo: Infinity, rojo: Infinity },
  consolidado: { amarillo: 25, rojo: 50 },
  tierra: { amarillo: 10, rojo: 25 },
};

/** Distancia máxima, en metros, para que un pin afecte a un tramo. */
export const RADIO_PIN_M = 50;

/** Estado que da solo la lluvia. */
export function estadoPorLluvia(clase: Clase, lluvias: Lluvias): Estado {
  const i = indiceLluvia(lluvias);
  const { amarillo, rojo } = UMBRALES[clase];
  if (i >= rojo) return "rojo";
  if (i >= amarillo) return "amarillo";
  return "verde";
}

/**
 * Estado de un tramo: un pin `cortado` cerca lo pone en rojo; si no, manda la
 * lluvia, y un pin `barro` lo sube como mínimo a amarillo.
 */
export function estadoTramo(clase: Clase, lluvias: Lluvias, pinCerca?: TipoPin | null): Estado {
  if (pinCerca === "cortado") return "rojo";
  const estado = estadoPorLluvia(clase, lluvias);
  if (pinCerca === "barro" && estado === "verde") return "amarillo";
  return estado;
}
