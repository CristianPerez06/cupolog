// La tabla lote × día de cada destino y el camino de un lote para dibujar, con
// la red, el pronóstico del modo y los pins, en caché.
import { ACOPIOS } from "@/data/demo";
import { estados } from "@/lib/caminos";
import type { LngLat } from "@/lib/geo";
import { aplicarAjustes, archivoLluviaMediano, firmaPronostico } from "@/lib/pronostico";
import { enganche, red } from "@/lib/salida";
import {
  barroDesdeDestino, caminoDelLote, ENGANCHE_DESTINO_M, ENGANCHE_LOTE_M, leerLote, tablaSalida, tramosAptos,
  type Punto, type Recorrida, type TablaSalida, type TramoCamino,
} from "@/lib/salida-por-dia";
import { caminos } from "@/lib/server/datos";
import { pronostico } from "@/lib/server/pronostico";
import type { AjusteLluvia, ModoCorredor, Pin } from "@/lib/tipos";

const MAX_TABLAS = 20;
const MAX_RECORRIDAS = 6;

const firmaPins = (pins: Pin[]) => pins.map((p) => `${p.id}:${p.tipo}`).sort().join(",");
const firmaAjustes = (ajustes: AjusteLluvia[]) => ajustes.map((a) => `${a.dia}:${a.mm}:${a.celda ?? "*"}`).join(",");

function destinoDe(destinoId: string): Punto {
  const a = ACOPIOS.find((x) => x.id === destinoId);
  if (!a) throw new Error(`Destino desconocido: ${destinoId}`);
  return { id: a.id, lat: a.lat, lon: a.lon };
}

/** Guarda hasta `max` entradas: al pasarse, saca la más vieja. */
function guardar<T>(cache: Map<string, T>, clave: string, valor: T, max: number) {
  cache.set(clave, valor);
  if (cache.size > max) cache.delete(cache.keys().next().value!);
}

const tablas = new Map<string, Promise<TablaSalida>>();

/** La tabla de un destino. Se guarda por destino, pronóstico, ajustes, pins y puntos. */
export async function tablaDe(o: {
  modo: ModoCorredor; destinoId: string; puntos: Punto[]; ajustes?: AjusteLluvia[]; pins?: Pin[];
}): Promise<TablaSalida> {
  const ajustes = o.ajustes ?? [];
  const pins = o.pins ?? [];
  const [base, tramos] = await Promise.all([pronostico(o.modo), caminos()]);
  const p = aplicarAjustes(base, ajustes);
  const clave = [o.destinoId, firmaPronostico(p), firmaAjustes(ajustes), firmaPins(pins), o.puntos.map((x) => x.id).join(",")].join("|");
  let tabla = tablas.get(clave);
  if (!tabla) {
    // El cálculo es sincrónico; la promesa deja que pedidos simultáneos lo compartan.
    tabla = Promise.resolve().then(() => tablaSalida(p, o.puntos, destinoDe(o.destinoId), tramos, pins));
    tabla.catch(() => tablas.delete(clave));
    guardar(tablas, clave, tabla, MAX_TABLAS);
  }
  return tabla;
}

export type CaminoDibujo = { tramos: TramoCamino[]; km: number; barroM: number; minutos: number; origen: LngLat; destino: LngLat };

const recorridas = new Map<string, { rec: Recorrida; est: ReturnType<typeof estados> }>();

/**
 * El camino de menos barro de un punto al destino con el estado típico
 * (mediana) del día, para dibujarlo. Null si el punto o el destino no
 * enganchan a la red.
 */
export async function caminoDe(o: {
  modo: ModoCorredor; destinoId: string; punto: { lat: number; lon: number }; dia: number; pins?: Pin[];
}): Promise<CaminoDibujo | null> {
  const pins = o.pins ?? [];
  const [p, tramos] = await Promise.all([pronostico(o.modo), caminos()]);
  const destino = destinoDe(o.destinoId);
  const clave = [o.destinoId, firmaPronostico(p), o.dia, firmaPins(pins)].join("|");
  let guardada = recorridas.get(clave);
  if (!guardada) {
    const est = estados(tramos, archivoLluviaMediano(p, o.dia), pins);
    const rec = barroDesdeDestino([destino.lon, destino.lat], tramos, est);
    if (!rec) return null;
    guardada = { rec, est };
    guardar(recorridas, clave, guardada, MAX_RECORRIDAS);
  }
  const r = red(tramos);
  const aptos = tramosAptos(tramos);
  const el = enganche([o.punto.lon, o.punto.lat], aptos, ENGANCHE_LOTE_M);
  const ed = enganche([destino.lon, destino.lat], aptos, ENGANCHE_DESTINO_M);
  if (!el) return null;
  const lectura = leerLote(guardada.rec, r, el, guardada.est, tramos);
  if (!lectura) return null;
  return {
    tramos: caminoDelLote(guardada.rec, r, el, guardada.est, tramos, ed),
    km: Math.round(lectura.largoM / 100) / 10,
    barroM: Math.round(lectura.barroM),
    minutos: Math.round(lectura.minutos),
    origen: [o.punto.lon, o.punto.lat],
    destino: [destino.lon, destino.lat],
  };
}
