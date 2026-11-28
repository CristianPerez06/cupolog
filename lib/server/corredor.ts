// Lo que necesitan las rutas de /api/corredor: el contexto del modo (fecha,
// pronóstico, solicitudes, lotes, asignaciones y la tabla lote × día de cada
// destino con solicitudes).
import { destinosCorredor, HISTORIAL, HUMEDAD_BASE, lotesDisponibles, solicitudesPara } from "@/data/corredor";
import { celdasGrilla } from "@/lib/grilla";
import { medianaDelDia } from "@/lib/pronostico";
import { listarAsignaciones } from "@/lib/server/almacen-corredor";
import { pinsParaCalcular } from "@/lib/server/almacen";
import { FECHA_DEMO, pronostico } from "@/lib/server/pronostico";
import { tablaDe } from "@/lib/server/salida-por-dia";
import type { ArchivoPronostico, ModoCorredor } from "@/lib/tipos";

const ZONA = "America/Argentina/Buenos_Aires";

/** El día 1 del modo: el del escenario congelado o hoy. */
export const fechaDelModo = (modo: ModoCorredor) =>
  modo === "demo" ? FECHA_DEMO : new Date().toLocaleDateString("en-CA", { timeZone: ZONA });

/** Mediana de lluvia por celda y día (índice 0 = día 1), para las explicaciones y los íconos de clima. */
export function climaPorCelda(p: ArchivoPronostico): Record<string, number[]> {
  const clima: Record<string, number[]> = {};
  for (const { id } of celdasGrilla()) clima[id] = Array.from({ length: 7 }, (_, i) => medianaDelDia(p, id, i + 1));
  return clima;
}

/** Todo lo que necesita `sugerir()` para un modo. */
export async function contexto(modo: ModoCorredor) {
  const fecha = fechaDelModo(modo);
  const [p, asignaciones, pins] = await Promise.all([pronostico(modo), listarAsignaciones(modo), pinsParaCalcular()]);
  const lotes = lotesDisponibles();
  const solicitudes = solicitudesPara(fecha);
  const destinos = destinosCorredor().filter((d) => solicitudes.some((s) => s.destinoId === d.id));
  const puntos = lotes.map((l) => ({ id: l.id, lat: l.lat, lon: l.lon }));
  const tablas = Object.fromEntries(
    await Promise.all(destinos.map(async (d) => [d.id, await tablaDe({ modo, destinoId: d.id, puntos, pins })] as const)),
  );
  return {
    fecha, p, lotes, solicitudes, destinos, tablas,
    asignaciones: asignaciones.filter((a) => a.estado !== "quitada"),
    historial: HISTORIAL, humedadBase: HUMEDAD_BASE,
  };
}
