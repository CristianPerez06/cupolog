// Las opciones encadenadas de lugar de entrega, comprador y producto.
import type { ResultadoSolicitud } from "@/lib/sugerencias";

export type Seleccion = { destinoId: string; exportador: string; solicitudId: string };

export const compradoresDe = (sols: ResultadoSolicitud[], destinoId: string) =>
  [...new Set(sols.filter((r) => r.solicitud.destinoId === destinoId).map((r) => r.solicitud.exportador))].sort();

export const productosDe = (sols: ResultadoSolicitud[], destinoId: string, exportador: string) =>
  sols.filter((r) => r.solicitud.destinoId === destinoId && r.solicitud.exportador === exportador);

/**
 * Completa una selección: si el comprador no tiene solicitudes en ese lugar,
 * toma el primero; si el producto no es de ese comprador, el primero.
 */
export function completar(sols: ResultadoSolicitud[], s: Seleccion): Seleccion {
  const compradores = compradoresDe(sols, s.destinoId);
  const exportador = compradores.includes(s.exportador) ? s.exportador : compradores[0] ?? "";
  const productos = productosDe(sols, s.destinoId, exportador);
  const solicitudId = productos.some((r) => r.solicitud.id === s.solicitudId) ? s.solicitudId : productos[0]?.solicitud.id ?? "";
  return { destinoId: s.destinoId, exportador, solicitudId };
}

type ConDias = Pick<ResultadoSolicitud, "dias">;

/**
 * Si el día tiene cupos: dentro de la ventana y con cupos confirmados o
 * sugeridos por el plan sin ediciones. Las ediciones no lo cambian, así que el
 * −/+ nunca deshabilita el día en el que se está editando.
 */
export function tieneCupos(r: ConDias, dia: number | null): boolean {
  const d = dia == null ? undefined : r.dias[dia - 1];
  return !!d && d.enVentana && d.cupos > 0;
}

/** El primer día con cupos de la solicitud, o `null` si no tiene ninguno. */
export function primerDiaConCupos(r: ConDias): number | null {
  return r.dias.find((d) => d.enVentana && d.cupos > 0)?.dia ?? null;
}
