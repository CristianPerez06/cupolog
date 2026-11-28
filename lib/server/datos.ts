// Datos del servidor: la red de caminos, la lluvia de hoy (Open-Meteo, una hora
// en memoria), la de los escenarios históricos (public/lluvia/<fecha>.json) y
// el estado de cada tramo.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ESCENARIOS } from "@/data/demo";
import { aTramos, estados, type CaminosGeoJSON } from "@/lib/caminos";
import { celdasGrilla } from "@/lib/grilla";
import type { ArchivoLluvia, EscenarioId, Estado, Lluvias, Pin, Tramo } from "@/lib/tipos";

const UNA_HORA = 60 * 60 * 1000;
const TIMEOUT_MS = 6000;
const USER_AGENT = "Transitar/0.1 (lluvia de San Lorenzo, Santa Fe)";
const ZONA = "America/Argentina/Buenos_Aires";

export function esEscenario(x: unknown): x is EscenarioId {
  return typeof x === "string" && ESCENARIOS.some((e) => e.id === x);
}

const unDecimal = (n: number | null | undefined) => Math.round((n ?? 0) * 10) / 10;

/** La fecha de hoy en Argentina, AAAA-MM-DD. */
const fechaDeHoy = () => new Date().toLocaleDateString("en-CA", { timeZone: ZONA });

type PronosticoCelda = { daily?: { precipitation_sum?: (number | null)[] } };

async function pedirLluviaDeHoy(): Promise<ArchivoLluvia> {
  const grilla = celdasGrilla();
  const params = new URLSearchParams({
    latitude: grilla.map((c) => c.lat).join(","),
    longitude: grilla.map((c) => c.lon).join(","),
    daily: "precipitation_sum",
    timezone: ZONA,
    past_days: "2",
    forecast_days: "1",
  });
  const respuesta = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!respuesta.ok) throw new Error(`Open-Meteo respondió ${respuesta.status}`);
  const datos = (await respuesta.json()) as PronosticoCelda | PronosticoCelda[];
  // Con varias coordenadas, Open-Meteo devuelve un array en el mismo orden.
  const lista = Array.isArray(datos) ? datos : [datos];
  if (lista.length !== grilla.length) throw new Error(`Open-Meteo devolvió ${lista.length} celdas`);

  const celdas: Record<string, Lluvias> = {};
  grilla.forEach((celda, i) => {
    const dias = lista[i].daily?.precipitation_sum ?? [];
    celdas[celda.id] = [unDecimal(dias[0]), unDecimal(dias[1]), unDecimal(dias[2])];
  });
  return { fecha: fechaDeHoy(), celdas };
}

let hoyGuardada: { archivo: ArchivoLluvia; hasta: number } | null = null;
let hoyEnCurso: Promise<ArchivoLluvia> | null = null;

/**
 * Lluvia de los últimos tres días, guardada una hora. Si Open-Meteo falla,
 * devuelve la última que se obtuvo o, si no hay, un archivo sin celdas (seco).
 */
export async function lluviaDeHoy(): Promise<ArchivoLluvia> {
  if (hoyGuardada && Date.now() < hoyGuardada.hasta) return hoyGuardada.archivo;
  // Varios pedidos a la vez comparten la misma consulta a Open-Meteo.
  hoyEnCurso ??= (async () => {
    try {
      const archivo = await pedirLluviaDeHoy();
      hoyGuardada = { archivo, hasta: Date.now() + UNA_HORA };
      return archivo;
    } catch (error) {
      console.warn(`Lluvia de hoy: ${(error as Error).message}`);
      return hoyGuardada?.archivo ?? { fecha: fechaDeHoy(), celdas: {} };
    } finally {
      hoyEnCurso = null;
    }
  })();
  return hoyEnCurso;
}

const historicas = new Map<string, Promise<ArchivoLluvia>>();

/** Lluvia de un escenario: en vivo para `hoy`, del archivo para los históricos. */
export async function lluvia(escenario: EscenarioId): Promise<ArchivoLluvia> {
  if (escenario === "hoy") return lluviaDeHoy();
  let archivo = historicas.get(escenario);
  if (!archivo) {
    const ruta = join(process.cwd(), "public", "lluvia", `${escenario}.json`);
    archivo = readFile(ruta, "utf8").then((texto) => JSON.parse(texto) as ArchivoLluvia);
    // Si la lectura falla, no dejar guardada la promesa rechazada.
    archivo.catch(() => historicas.delete(escenario));
    historicas.set(escenario, archivo);
  }
  return archivo;
}

let red: Promise<Tramo[]> | null = null;

/** La red de caminos, leída de public/caminos.geojson una sola vez. */
export function caminos(): Promise<Tramo[]> {
  red ??= readFile(join(process.cwd(), "public", "caminos.geojson"), "utf8")
    .then((texto) => aTramos(JSON.parse(texto) as CaminosGeoJSON))
    .catch((error) => {
      red = null;
      throw error;
    });
  return red;
}

/** Estado de cada tramo para un escenario y unos pins, indexado por `props.id`. */
export async function estadosDe(escenario: EscenarioId, pins: Pin[] = []): Promise<Estado[]> {
  const [tramos, archivo] = await Promise.all([caminos(), lluvia(escenario)]);
  return estados(tramos, archivo, pins);
}
