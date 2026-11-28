// Baja del archivo histórico de Open-Meteo la lluvia de los tres días de cada
// escenario y la escribe en public/lluvia/<fecha>.json.
//
//   pnpm datos:lluvia                      fechas por defecto
//   node scripts/lluvia.mjs 2025-08-20     una o más fechas AAAA-MM-DD

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { celdas } from "./grilla.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const CARPETA = join(RAIZ, "public", "lluvia");
const FECHAS_POR_DEFECTO = ["2025-08-20", "2025-05-19"];
const USER_AGENT = "Transitar/0.1 (lluvia de San Lorenzo, Santa Fe)";

const unDecimal = (n) => Math.round((n ?? 0) * 10) / 10;

/** La fecha AAAA-MM-DD corrida `dias` días. */
function correr(fecha, dias) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

async function lluviaDe(fecha) {
  const grilla = celdas();
  const params = new URLSearchParams({
    latitude: grilla.map((c) => c.lat).join(","),
    longitude: grilla.map((c) => c.lon).join(","),
    daily: "precipitation_sum",
    timezone: "America/Argentina/Buenos_Aires",
    start_date: correr(fecha, -2),
    end_date: fecha,
  });
  const respuesta = await fetch(`https://archive-api.open-meteo.com/v1/archive?${params}`, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!respuesta.ok) throw new Error(`Open-Meteo respondió ${respuesta.status} para ${fecha}`);
  const datos = await respuesta.json();
  // Con varias coordenadas, Open-Meteo devuelve un array en el mismo orden.
  const lista = Array.isArray(datos) ? datos : [datos];
  if (lista.length !== grilla.length) throw new Error(`Open-Meteo devolvió ${lista.length} celdas para ${fecha}`);

  const porCelda = {};
  grilla.forEach((celda, i) => {
    const dias = lista[i].daily?.precipitation_sum ?? [];
    porCelda[celda.id] = [unDecimal(dias[0]), unDecimal(dias[1]), unDecimal(dias[2])];
  });
  return { fecha, celdas: porCelda };
}

const indice = ([anteayer, ayer, hoy]) => hoy + 0.6 * ayer + 0.35 * anteayer;

async function main() {
  const fechas = process.argv.slice(2).filter((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
  await mkdir(CARPETA, { recursive: true });
  for (const fecha of fechas.length ? fechas : FECHAS_POR_DEFECTO) {
    const archivo = await lluviaDe(fecha);
    const ruta = join(CARPETA, `${fecha}.json`);
    await writeFile(ruta, JSON.stringify(archivo, null, 1) + "\n");
    const indices = Object.values(archivo.celdas).map(indice);
    const f = (n) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });
    console.log(
      `${fecha}: ${Object.keys(archivo.celdas).length} celdas, índice de ${f(Math.min(...indices))} a ` +
        `${f(Math.max(...indices))} mm, r2c2 ${f(indice(archivo.celdas.r2c2))} mm → ${ruta}`,
    );
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
