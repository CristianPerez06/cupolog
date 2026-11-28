// Lo que necesitan las rutas de /api/corredor: el contexto del modo (fecha,
// pronóstico, solicitudes, lotes, asignaciones y tablas por destino) y el camino
// de un lote para dibujarlo.
//
// PROVISORIO hasta el cambio 12: `tablaProvisoria()` estima la probabilidad de
// salir mirando solo la lluvia de la celda del lote, como si su acceso fuera de
// tierra (sale si el camino no queda en rojo), y la distancia en línea recta por
// 1,3. El cambio 12 la reemplaza por `tablaDe()`, con el Dijkstra desde el
// destino. El formato de la tabla es el mismo.
import { ACOPIOS } from "@/data/demo";
import { destinosCorredor, HISTORIAL, HUMEDAD_BASE, lotesDisponibles, solicitudesPara } from "@/data/corredor";
import { estados } from "@/lib/caminos";
import { distanciaM, type LngLat } from "@/lib/geo";
import { celdaDe, celdasGrilla } from "@/lib/grilla";
import { archivoLluviaMediano, firmaPronostico, lluviasDelDia, medianaDelDia } from "@/lib/pronostico";
import { caminoConMenosBarro } from "@/lib/salida";
import { minutosDeTramo, type SalidaLote, type TablaSalida, type TramoCamino } from "@/lib/salida-por-dia";
import { listarAsignaciones } from "@/lib/server/almacen-corredor";
import { pinsParaCalcular } from "@/lib/server/almacen";
import { caminos } from "@/lib/server/datos";
import { FECHA_DEMO, pronostico } from "@/lib/server/pronostico";
import { estadoPorLluvia } from "@/lib/transitabilidad";
import type { ArchivoPronostico, ModoCorredor, Tramo } from "@/lib/tipos";
import type { Lote } from "@/lib/tipos-corredor";

const ZONA = "America/Argentina/Buenos_Aires";
const FACTOR_RUTA = 1.3;
const KMH_PROVISORIO = 35;
const TOLERANCIA_M = 300;

/** El día 1 del modo: el del escenario congelado o hoy. */
export const fechaDelModo = (modo: ModoCorredor) =>
  modo === "demo" ? FECHA_DEMO : new Date().toLocaleDateString("en-CA", { timeZone: ZONA });

export function destino(destinoId: string) {
  return ACOPIOS.find((a) => a.id === destinoId) ?? null;
}

const tablas = new Map<string, TablaSalida>();

/** PROVISORIO (ver arriba): la tabla de un destino con la lluvia de la celda de cada lote. */
export function tablaProvisoria(p: ArchivoPronostico, destinoId: string, lotes: Lote[]): TablaSalida {
  const clave = `${destinoId}|${firmaPronostico(p)}|${lotes.map((l) => l.id).join(",")}`;
  const guardada = tablas.get(clave);
  if (guardada) return guardada;
  const d = destino(destinoId);
  if (!d) throw new Error(`Destino desconocido: ${destinoId}`);
  const dias = p.dias.slice(2);
  const salidas: SalidaLote[] = lotes.map((l) => {
    const celda = celdaDe(l.lon, l.lat);
    const series = p.celdas[celda] ?? [];
    const largoM = distanciaM([l.lon, l.lat], [d.lon, d.lat]) * FACTOR_RUTA;
    return {
      id: l.id, celda, enRed: true,
      dias: dias.map((fecha, i) => {
        const dia = i + 1;
        const salen = series.filter((s) => estadoPorLluvia("tierra", lluviasDelDia(s, dia)) !== "rojo").length;
        const prob = series.length ? salen / series.length : 1;
        return {
          dia, fecha, prob, barroM: prob >= 0.5 ? 0 : 1000,
          largoM: prob > 0 ? Math.round(largoM) : null,
          minutos: prob > 0 ? Math.round((largoM / 1000 / KMH_PROVISORIO) * 60) : null,
        };
      }),
    };
  });
  const tabla: TablaSalida = {
    destinoId, fecha: p.fecha, dias, escenarios: p.escenarios, fuente: p.fuente, toleranciaM: TOLERANCIA_M, corridas: 0, lotes: salidas,
  };
  if (tablas.size > 20) tablas.clear();
  tablas.set(clave, tabla);
  return tabla;
}

/** Mediana de lluvia por celda y día (índice 0 = día 1), para las explicaciones y los íconos de clima. */
export function climaPorCelda(p: ArchivoPronostico): Record<string, number[]> {
  const clima: Record<string, number[]> = {};
  for (const { id } of celdasGrilla()) clima[id] = Array.from({ length: 7 }, (_, i) => medianaDelDia(p, id, i + 1));
  return clima;
}

/** Todo lo que necesita `sugerir()` para un modo. */
export async function contexto(modo: ModoCorredor) {
  const fecha = fechaDelModo(modo);
  const [p, asignaciones] = await Promise.all([pronostico(modo), listarAsignaciones(modo)]);
  const lotes = lotesDisponibles();
  const solicitudes = solicitudesPara(fecha);
  const destinos = destinosCorredor().filter((d) => solicitudes.some((s) => s.destinoId === d.id));
  const tablasPorDestino = Object.fromEntries(destinos.map((d) => [d.id, tablaProvisoria(p, d.id, lotes)]));
  return {
    fecha, p, lotes, solicitudes, destinos, tablas: tablasPorDestino,
    asignaciones: asignaciones.filter((a) => a.estado !== "quitada"),
    historial: HISTORIAL, humedadBase: HUMEDAD_BASE,
  };
}

// --- el camino de un lote ---

type IndiceTramos = Map<string, number>;
const indices = new WeakMap<Tramo[], IndiceTramos>();
const clave6 = ([lng, lat]: LngLat) => `${lng.toFixed(6)},${lat.toFixed(6)}`;

/** Por cada par de puntos seguidos de un tramo, el índice del tramo (en los dos sentidos). */
function indiceTramos(tramos: Tramo[]): IndiceTramos {
  const previo = indices.get(tramos);
  if (previo) return previo;
  const indice: IndiceTramos = new Map();
  tramos.forEach((t, k) => {
    for (let i = 1; i < t.coords.length; i++) {
      const a = clave6(t.coords[i - 1]);
      const b = clave6(t.coords[i]);
      if (!indice.has(`${a}|${b}`)) indice.set(`${a}|${b}`, k);
      if (!indice.has(`${b}|${a}`)) indice.set(`${b}|${a}`, k);
    }
  });
  indices.set(tramos, indice);
  return indice;
}

export type CaminoDibujo = { tramos: TramoCamino[]; km: number; barroM: number; minutos: number; origen: LngLat; destino: LngLat };

/**
 * El camino de menos barro de un lote al destino con la mediana del día,
 * partido en tramos con su nombre y su estado. Usa `caminoConMenosBarro` de la
 * app del productor; el cambio 12 lo pasa a `caminoDe()`, desde el destino.
 */
export async function caminoDelLote(modo: ModoCorredor, lote: Lote, destinoId: string, dia: number): Promise<CaminoDibujo | null> {
  const d = destino(destinoId);
  if (!d) return null;
  const [p, tramos, pins] = await Promise.all([pronostico(modo), caminos(), pinsParaCalcular()]);
  const est = estados(tramos, archivoLluviaMediano(p, dia), pins);
  const origen: LngLat = [lote.lon, lote.lat];
  const fin: LngLat = [d.lon, d.lat];
  const camino = caminoConMenosBarro(origen, fin, tramos, est);
  if (!camino) return null;

  const indice = indiceTramos(tramos);
  const partes: TramoCamino[] = [];
  for (let i = 1; i < camino.linea.length; i++) {
    const a = camino.linea[i - 1];
    const b = camino.linea[i];
    const k = indice.get(`${clave6(a)}|${clave6(b)}`);
    const t = k != null ? tramos[k] : null;
    const nombre = t?.props.nombre ?? null;
    const clase = t?.props.clase ?? "tierra";
    const estado = t ? est[t.props.id] : "verde";
    const m = distanciaM(a, b);
    const ultima = partes[partes.length - 1];
    if (ultima && ultima.nombre === nombre && ultima.estado === estado && ultima.clase === clase) {
      ultima.coords.push(b);
      ultima.largoM += m;
    } else {
      partes.push({ nombre, clase, estado, largoM: m, coords: [a, b] });
    }
  }
  const minutos = partes.reduce((t, x) => t + minutosDeTramo(x), 0);
  return {
    tramos: partes.map((x) => ({ ...x, largoM: Math.round(x.largoM) })),
    km: Math.round(camino.largoM / 100) / 10,
    barroM: Math.round(camino.barroM),
    minutos: Math.round(minutos),
    origen,
    destino: fin,
  };
}
