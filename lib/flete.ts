// Fórmulas del flete de vuelta. A: donde descargó, B: su base, O y D: origen y
// destino de la carga.

/** Con 0,3 km o más de rojo en la salida del origen o la entrada al destino, la carga está cortada. */
export const ACCESO_CORTADO_KM = 0.3;
/** Piso del desvío base para decidir si una carga sigue siendo retirable. */
export const DESVIO_MINIMO_MIN = 10;
/** Cuánto más que el desvío base se tolera para seguir siendo retirable. */
export const TOLERANCIA = 1.5;

export type EstadoCarga = "retirable" | "demora" | "cortado";

export const MOTIVOS = {
  sinCamino: "No hay camino sin barro hasta el destino",
  accesoCortado: "Camino cortado al destino",
  demora: "Se llega, pero con desvíos por barro",
} as const;

type Minutos = number | null | undefined;

/** t(A→O) + t(O→D) + t(D→B) − t(A→B), en minutos; null si falta alguno. */
export function desvio(tAO: Minutos, tOD: Minutos, tDB: Minutos, tAB: Minutos): number | null {
  if (tAO == null || tOD == null || tDB == null || tAB == null) return null;
  return tAO + tOD + tDB - tAB;
}

export function estadoCarga({
  desvioBase,
  desvioHoy,
  accesoRojoKm,
}: {
  desvioBase: number | null;
  desvioHoy: number | null;
  accesoRojoKm: number;
}): { estado: EstadoCarga; motivo: string | null } {
  if (desvioBase == null || desvioHoy == null) return { estado: "cortado", motivo: MOTIVOS.sinCamino };
  if (accesoRojoKm >= ACCESO_CORTADO_KM) return { estado: "cortado", motivo: MOTIVOS.accesoCortado };
  if (desvioHoy <= Math.max(desvioBase, DESVIO_MINIMO_MIN) * TOLERANCIA) return { estado: "retirable", motivo: null };
  return { estado: "demora", motivo: MOTIVOS.demora };
}

const ORDEN: Record<EstadoCarga, number> = { retirable: 0, demora: 1, cortado: 2 };

/** Retirables, con demora y cortadas; dentro de cada grupo, por desvío de hoy (o base) ascendente. */
export function ordenarCargas<T extends { estado: EstadoCarga; desvioHoy: number | null; desvioBase: number | null }>(cargas: T[]): T[] {
  const clave = (c: T) => c.desvioHoy ?? c.desvioBase ?? Infinity;
  return [...cargas].sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado] || clave(a) - clave(b));
}
