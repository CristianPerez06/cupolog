// El pronóstico del corredor: 2 días pasados más 7 de pronóstico por celda, en
// varios escenarios. En vivo sale del ensamble de Open-Meteo (GFS 0,25°, 31
// miembros), guardado una hora en memoria; en la demo, del escenario congelado
// de public/pronostico/<FECHA_DEMO>.json (ver scripts/pronostico.mjs).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { celdasGrilla } from "@/lib/grilla";
import { DIAS_HORIZONTE } from "@/lib/pronostico";
import { lluviaDeHoy } from "@/lib/server/datos";
import type { ArchivoPronostico, ModoCorredor } from "@/lib/tipos";

/** Día 1 del escenario congelado de la demo. */
export const FECHA_DEMO = "2025-08-17";

const UNA_HORA = 60 * 60 * 1000;
const TIMEOUT_MS = 10000;
const USER_AGENT = "Transitar/0.1 (pronóstico de San Lorenzo, Santa Fe)";
const ZONA = "America/Argentina/Buenos_Aires";

export function esModoCorredor(x: unknown): x is ModoCorredor {
  return x === "demo" || x === "vivo";
}

const unDecimal = (n: number | null | undefined) => Math.round((n ?? 0) * 10) / 10;

/** La fecha de hoy en Argentina, AAAA-MM-DD. */
const fechaDeHoy = () => new Date().toLocaleDateString("en-CA", { timeZone: ZONA });

/** La fecha AAAA-MM-DD corrida `dias` días. */
function correr(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Las 9 fechas del pronóstico: anteayer, ayer y los días 1 a 7. */
const diasDesde = (hoy: string) => Array.from({ length: DIAS_HORIZONTE + 2 }, (_, i) => correr(hoy, i - 2));

function coordenadas() {
  const grilla = celdasGrilla();
  return {
    grilla,
    latitude: grilla.map((c) => c.lat).join(","),
    longitude: grilla.map((c) => c.lon).join(","),
  };
}

async function pedirJson(url: string): Promise<unknown[]> {
  const respuesta = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!respuesta.ok) throw new Error(`Open-Meteo respondió ${respuesta.status}`);
  const datos: unknown = await respuesta.json();
  // Con varias coordenadas, Open-Meteo devuelve un array en el mismo orden.
  return Array.isArray(datos) ? datos : [datos];
}

type HorariaEnsamble = { hourly?: Record<string, (number | null)[] | string[]> };

/** El ensamble GFS: 31 escenarios, la lluvia por hora sumada por día local. */
async function pedirEnsamble(hoy: string): Promise<ArchivoPronostico> {
  const { grilla, latitude, longitude } = coordenadas();
  const params = new URLSearchParams({
    latitude, longitude,
    models: "gfs025",
    hourly: "precipitation",
    forecast_days: String(DIAS_HORIZONTE),
    timezone: ZONA,
  });
  const lista = (await pedirJson(`https://ensemble-api.open-meteo.com/v1/ensemble?${params}`)) as HorariaEnsamble[];
  if (lista.length !== grilla.length) throw new Error(`El ensamble devolvió ${lista.length} celdas`);

  // Los 2 días pasados salen de la lluvia de hoy, la misma que ve el productor.
  const pasado = await lluviaDeHoy();
  const dias = diasDesde(hoy);
  const futuros = dias.slice(2);

  let escenarios = 0;
  const celdas: Record<string, number[][]> = {};
  grilla.forEach((celda, i) => {
    const hourly = lista[i].hourly ?? {};
    const horas = (hourly.time ?? []) as string[];
    // El control (`precipitation`) primero y después los miembros en orden.
    const campos = Object.keys(hourly).filter((c) => c.startsWith("precipitation")).sort();
    if (campos.length === 0) throw new Error("El ensamble no trae lluvia");
    if (escenarios && campos.length !== escenarios) throw new Error("El ensamble trae miembros distintos por celda");
    escenarios = campos.length;

    const [anteayer, ayer] = pasado.celdas[celda.id] ?? [0, 0, 0];
    celdas[celda.id] = campos.map((campo) => {
      const porDia = new Map<string, number>();
      (hourly[campo] as (number | null)[]).forEach((mm, h) => {
        const dia = horas[h]?.slice(0, 10);
        if (dia) porDia.set(dia, (porDia.get(dia) ?? 0) + (mm ?? 0));
      });
      return [unDecimal(anteayer), unDecimal(ayer), ...futuros.map((d) => unDecimal(porDia.get(d)))];
    });
  });
  return { fecha: hoy, dias, fuente: "ensamble", escenarios, celdas };
}

type DiariaDeterministica = { daily?: { precipitation_sum?: (number | null)[] } };

/** Respaldo: el pronóstico determinístico como un solo escenario. */
async function pedirDeterministico(hoy: string): Promise<ArchivoPronostico> {
  const { grilla, latitude, longitude } = coordenadas();
  const params = new URLSearchParams({
    latitude, longitude,
    daily: "precipitation_sum",
    timezone: ZONA,
    past_days: "2",
    forecast_days: String(DIAS_HORIZONTE),
  });
  const lista = (await pedirJson(`https://api.open-meteo.com/v1/forecast?${params}`)) as DiariaDeterministica[];
  if (lista.length !== grilla.length) throw new Error(`Open-Meteo devolvió ${lista.length} celdas`);
  const dias = diasDesde(hoy);
  const celdas: Record<string, number[][]> = {};
  grilla.forEach((celda, i) => {
    const serie = lista[i].daily?.precipitation_sum ?? [];
    celdas[celda.id] = [dias.map((_, d) => unDecimal(serie[d]))];
  });
  return { fecha: hoy, dias, fuente: "sin-ensamble", escenarios: 1, celdas };
}

/** Un pronóstico seco de un escenario, si no hay nada mejor. */
function seco(hoy: string): ArchivoPronostico {
  const dias = diasDesde(hoy);
  const celdas = Object.fromEntries(celdasGrilla().map((c) => [c.id, [dias.map(() => 0)]]));
  return { fecha: hoy, dias, fuente: "sin-ensamble", escenarios: 1, celdas };
}

let vivoGuardado: { archivo: ArchivoPronostico; hasta: number } | null = null;
let vivoEnCurso: Promise<ArchivoPronostico> | null = null;

/**
 * El pronóstico vivo, guardado una hora. Si el ensamble falla, el determinístico
 * como un solo escenario; si eso también falla, el último bueno o uno seco.
 */
async function pronosticoVivo(): Promise<ArchivoPronostico> {
  if (vivoGuardado && Date.now() < vivoGuardado.hasta) return vivoGuardado.archivo;
  // Varios pedidos a la vez comparten la misma consulta a Open-Meteo.
  vivoEnCurso ??= (async () => {
    const hoy = fechaDeHoy();
    try {
      let archivo: ArchivoPronostico;
      try {
        archivo = await pedirEnsamble(hoy);
      } catch (error) {
        console.warn(`Pronóstico por ensamble: ${(error as Error).message}. Uso el determinístico.`);
        archivo = await pedirDeterministico(hoy);
      }
      vivoGuardado = { archivo, hasta: Date.now() + UNA_HORA };
      return archivo;
    } catch (error) {
      console.warn(`Pronóstico: ${(error as Error).message}. Uso el último bueno o uno seco.`);
      return vivoGuardado?.archivo ?? seco(hoy);
    } finally {
      vivoEnCurso = null;
    }
  })();
  return vivoEnCurso;
}

let demo: Promise<ArchivoPronostico> | null = null;

/** El escenario congelado, leído una sola vez. */
function pronosticoDemo(): Promise<ArchivoPronostico> {
  demo ??= readFile(join(process.cwd(), "public", "pronostico", `${FECHA_DEMO}.json`), "utf8")
    .then((texto) => JSON.parse(texto) as ArchivoPronostico)
    .catch((error) => {
      // Si la lectura falla, no dejar guardada la promesa rechazada.
      demo = null;
      throw error;
    });
  return demo;
}

/** El pronóstico del modo: congelado en la demo, ensamble de Open-Meteo en vivo. */
export function pronostico(modo: ModoCorredor): Promise<ArchivoPronostico> {
  return modo === "demo" ? pronosticoDemo() : pronosticoVivo();
}
