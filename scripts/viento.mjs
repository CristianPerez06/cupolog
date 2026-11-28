// Baja del archivo histórico de Open-Meteo el viento por hora (ráfaga,
// velocidad y dirección a 10 m) del día de cada escenario y lo escribe en
// public/viento/<fecha>.json.
//
//   pnpm datos:viento                      fechas por defecto
//   node scripts/viento.mjs 2025-08-20     una o más fechas AAAA-MM-DD

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { celdas } from "./grilla.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const CARPETA = join(RAIZ, "public", "viento");
const FECHAS_POR_DEFECTO = ["2025-08-20", "2025-05-19"];
const USER_AGENT = "Transitar/0.1 (viento de San Lorenzo, Santa Fe)";

const unDecimal = (n) => Math.round((n ?? 0) * 10) / 10;

async function vientoDe(fecha) {
  const grilla = celdas();
  const params = new URLSearchParams({
    latitude: grilla.map((c) => c.lat).join(","),
    longitude: grilla.map((c) => c.lon).join(","),
    hourly: "wind_speed_10m,wind_gusts_10m,wind_direction_10m",
    timezone: "America/Argentina/Buenos_Aires",
    start_date: fecha,
    end_date: fecha,
  });
  const respuesta = await fetch(`https://archive-api.open-meteo.com/v1/archive?${params}`, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!respuesta.ok) throw new Error(`Open-Meteo respondió ${respuesta.status} para ${fecha}`);
  const datos = await respuesta.json();
  const lista = Array.isArray(datos) ? datos : [datos];
  if (lista.length !== grilla.length) throw new Error(`Open-Meteo devolvió ${lista.length} celdas para ${fecha}`);

  const porCelda = {};
  grilla.forEach((celda, i) => {
    const h = lista[i].hourly ?? {};
    porCelda[celda.id] = {
      raf: (h.wind_gusts_10m ?? []).map(unDecimal),
      vel: (h.wind_speed_10m ?? []).map(unDecimal),
      dir: (h.wind_direction_10m ?? []).map((d) => Math.round(d ?? 0)),
    };
  });
  return { fecha, horas: lista[0].hourly?.time ?? [], celdas: porCelda };
}

const fechas = process.argv.slice(2).filter((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
await mkdir(CARPETA, { recursive: true });
for (const fecha of fechas.length ? fechas : FECHAS_POR_DEFECTO) {
  const archivo = await vientoDe(fecha);
  const ruta = join(CARPETA, `${fecha}.json`);
  await writeFile(ruta, JSON.stringify(archivo) + "\n");
  const c = archivo.celdas.r2c2;
  const max = Math.max(...Object.values(archivo.celdas).flatMap((x) => x.raf));
  console.log(
    `${fecha}: ${Object.keys(archivo.celdas).length} celdas, ${archivo.horas.length} horas, ` +
      `r2c2 a las 0 h ${c.raf[0]} km/h del ${c.dir[0]}°, máxima ${max} km/h → ${ruta}`,
  );
}
