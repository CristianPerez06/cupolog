// Viento por hora de la grilla. Como la lluvia (datos.ts): el de hoy se pide a
// Open-Meteo (hoy y mañana, 48 h) y se guarda una hora; el de los escenarios
// son archivos de public/viento/ (pnpm datos:viento). Va aparte de la lluvia
// para que una falla del viento no se lleve la lluvia.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { celdasGrilla } from "@/lib/grilla";
import type { ArchivoViento, EscenarioId, VientoCelda } from "@/lib/tipos";

const UNA_HORA = 60 * 60 * 1000;
const TIMEOUT_MS = 6000;
const USER_AGENT = "Transitar/0.1 (viento de San Lorenzo, Santa Fe)";

type Horario = {
  hourly?: {
    time?: string[];
    wind_speed_10m?: (number | null)[];
    wind_gusts_10m?: (number | null)[];
    wind_direction_10m?: (number | null)[];
  };
};

const unDecimal = (n: number | null | undefined) => Math.round((n ?? 0) * 10) / 10;

async function pedirVientoDeHoy(): Promise<ArchivoViento> {
  const grilla = celdasGrilla();
  const params = new URLSearchParams({
    latitude: grilla.map((c) => c.lat).join(","),
    longitude: grilla.map((c) => c.lon).join(","),
    hourly: "wind_speed_10m,wind_gusts_10m,wind_direction_10m",
    forecast_days: "2",
    timezone: "America/Argentina/Buenos_Aires",
  });
  const respuesta = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!respuesta.ok) throw new Error(`Open-Meteo respondió ${respuesta.status}`);
  const datos = (await respuesta.json()) as Horario | Horario[];
  const lista = Array.isArray(datos) ? datos : [datos];
  if (lista.length !== grilla.length) throw new Error(`Open-Meteo devolvió ${lista.length} celdas`);
  const horas = lista[0].hourly?.time ?? [];
  if (!horas.length) throw new Error("Open-Meteo no devolvió horas");
  const celdas: Record<string, VientoCelda> = {};
  grilla.forEach((celda, i) => {
    const h = lista[i].hourly ?? {};
    celdas[celda.id] = {
      raf: (h.wind_gusts_10m ?? []).map(unDecimal),
      vel: (h.wind_speed_10m ?? []).map(unDecimal),
      dir: (h.wind_direction_10m ?? []).map((d) => Math.round(d ?? 0)),
    };
  });
  return { fecha: horas[0].slice(0, 10), horas, celdas };
}

let hoyGuardado: { archivo: ArchivoViento; hasta: number } | null = null;
let hoyEnCurso: Promise<ArchivoViento | null> | null = null;

/** Viento de hoy y mañana, guardado una hora. Si Open-Meteo falla, el último que se vio; si no hay, null. */
async function vientoDeHoy(): Promise<ArchivoViento | null> {
  if (hoyGuardado && Date.now() < hoyGuardado.hasta) return hoyGuardado.archivo;
  hoyEnCurso ??= (async () => {
    try {
      const archivo = await pedirVientoDeHoy();
      hoyGuardado = { archivo, hasta: Date.now() + UNA_HORA };
      return archivo;
    } catch (error) {
      console.warn(`Viento de hoy: ${(error as Error).message}`);
      return hoyGuardado?.archivo ?? null;
    } finally {
      hoyEnCurso = null;
    }
  })();
  return hoyEnCurso;
}

const historicos = new Map<string, Promise<ArchivoViento | null>>();

/** Viento por hora del escenario; null si no hay datos. */
export function vientoDe(escenario: EscenarioId): Promise<ArchivoViento | null> {
  if (escenario === "hoy") return vientoDeHoy();
  let archivo = historicos.get(escenario);
  if (!archivo) {
    archivo = readFile(join(process.cwd(), "public", "viento", `${escenario}.json`), "utf8")
      .then((texto) => JSON.parse(texto) as ArchivoViento)
      .catch(() => null);
    historicos.set(escenario, archivo);
  }
  return archivo;
}

export type RafagaMaxima = { kmh: number; hora: string; direccion: number };

/** La ráfaga máxima del primer día de los datos en todo el departamento, con su hora y de dónde viene. */
export function rafagaMaxima(v: ArchivoViento): RafagaMaxima | null {
  const dia = v.horas[0]?.slice(0, 10);
  let mejor: RafagaMaxima | null = null;
  for (const c of Object.values(v.celdas)) {
    c.raf.forEach((kmh, i) => {
      if (v.horas[i]?.slice(0, 10) !== dia) return;
      if (!mejor || kmh > mejor.kmh) mejor = { kmh, hora: v.horas[i], direccion: c.dir[i] };
    });
  }
  return mejor;
}
