// Escenario congelado del pronóstico para la demo del corredor: baja del archivo
// histórico de Open-Meteo la lluvia real de `fecha − 2` a `fecha + 6` y genera
// escenarios perturbándola con una semilla fija. Lo escribe en
// public/pronostico/<fecha>.json.
//
//   pnpm datos:pronostico                     fecha por defecto (2025-08-17)
//   node scripts/pronostico.mjs 2025-08-17    otra fecha AAAA-MM-DD
//
// El escenario 0 es la lluvia real, sin tocar. Los demás son inventados: el
// archivo lo dice con `fuente: "congelado"`.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { celdas } from "./grilla.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const CARPETA = join(RAIZ, "public", "pronostico");
const FECHA_POR_DEFECTO = "2025-08-17";
const USER_AGENT = "Transitar/0.1 (pronóstico de San Lorenzo, Santa Fe)";
const ESCENARIOS = 30;
const DIAS = 7;

const unDecimal = (n) => Math.round((n ?? 0) * 10) / 10;

/** La fecha AAAA-MM-DD corrida `dias` días. */
function correr(fecha, dias) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** La lluvia diaria real de las 25 celdas, de `fecha − 2` a `fecha + 6`. */
async function lluviaReal(fecha) {
  const grilla = celdas();
  const params = new URLSearchParams({
    latitude: grilla.map((c) => c.lat).join(","),
    longitude: grilla.map((c) => c.lon).join(","),
    daily: "precipitation_sum",
    timezone: "America/Argentina/Buenos_Aires",
    start_date: correr(fecha, -2),
    end_date: correr(fecha, DIAS - 1),
  });
  const respuesta = await fetch(`https://archive-api.open-meteo.com/v1/archive?${params}`, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!respuesta.ok) throw new Error(`Open-Meteo respondió ${respuesta.status} para ${fecha}`);
  const datos = await respuesta.json();
  // Con varias coordenadas, Open-Meteo devuelve un array en el mismo orden.
  const lista = Array.isArray(datos) ? datos : [datos];
  if (lista.length !== grilla.length) throw new Error(`Open-Meteo devolvió ${lista.length} celdas`);

  const dias = lista[0].daily?.time ?? [];
  if (dias.length !== DIAS + 2) throw new Error(`Open-Meteo devolvió ${dias.length} días`);
  const real = {};
  grilla.forEach((celda, i) => {
    real[celda.id] = (lista[i].daily?.precipitation_sum ?? []).map(unDecimal);
  });
  return { dias, real };
}

/** PRNG mulberry32: con la misma semilla da siempre la misma secuencia. */
function mulberry32(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash FNV-1a de un texto, para sembrar el PRNG con la fecha. */
function hash(texto) {
  let h = 0x811c9dc5;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return h >>> 0;
}

/** Normal estándar con Box-Muller. */
function normal(azar) {
  const u = Math.max(azar(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * azar());
}

/** Un escenario perturbado: `real[celda]` son 9 valores; solo cambian los índices 2 a 8 (días 1 a 7). */
function perturbar(real, grilla, azar) {
  const ids = grilla.map((c) => c.id);
  // dia[d][id]: lluvia del día d (1 a 7) en cada celda.
  const dia = Array.from({ length: DIAS + 1 }, () => ({}));

  // Intensidad: un factor común por día (la lluvia está correlacionada en el
  // espacio) y un ruido chico por celda. Lognormal con media 1.
  for (let d = 1; d <= DIAS; d++) {
    const sigma = 0.2 + 0.1 * (d - 1);
    const comun = Math.exp(sigma * normal(azar) - (sigma * sigma) / 2);
    for (const id of ids) dia[d][id] = real[id][d + 1] * comun * Math.exp(0.2 * normal(azar));
  }

  // Corrimiento: la lluvia de un día pasa al anterior o al siguiente. Se decide
  // sobre una copia para que nada se corra dos veces.
  const corrida = Array.from({ length: DIAS + 1 }, () => Object.fromEntries(ids.map((id) => [id, 0])));
  for (let d = 1; d <= DIAS; d++) {
    let destino = d;
    if (azar() < 0.05 * (d - 1)) {
      const otro = d + (azar() < 0.5 ? -1 : 1);
      if (otro >= 1 && otro <= DIAS) destino = otro;
    }
    for (const id of ids) corrida[destino][id] += dia[d][id];
  }

  // Chaparrón sorpresa: de 5 a 20 mm en una fila de celdas.
  for (let d = 1; d <= DIAS; d++) {
    if (azar() < 0.03 * d) {
      const mm = 5 + 15 * azar();
      const fila = Math.floor(azar() * 5);
      for (const c of grilla) if (c.fila === fila) corrida[d][c.id] += mm;
    }
  }

  const resultado = {};
  for (const id of ids) {
    const serie = [real[id][0], real[id][1]];
    for (let d = 1; d <= DIAS; d++) {
      const mm = unDecimal(corrida[d][id]);
      serie.push(mm < 0.1 ? 0 : mm);
    }
    resultado[id] = serie;
  }
  return resultado;
}

/** JSON con una serie por línea, para que el archivo se pueda leer y comparar. */
function serializar(archivo) {
  const celdasTexto = Object.entries(archivo.celdas)
    .map(([id, series]) => `  ${JSON.stringify(id)}: [\n${series.map((s) => `   ${JSON.stringify(s)}`).join(",\n")}\n  ]`)
    .join(",\n");
  return (
    "{\n" +
    ` "fecha": ${JSON.stringify(archivo.fecha)},\n` +
    ` "dias": ${JSON.stringify(archivo.dias)},\n` +
    ` "fuente": ${JSON.stringify(archivo.fuente)},\n` +
    ` "escenarios": ${archivo.escenarios},\n` +
    ` "celdas": {\n${celdasTexto}\n }\n}\n`
  );
}

const mediana = (v) => {
  const o = [...v].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

async function main() {
  const fecha = process.argv.slice(2).find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) ?? FECHA_POR_DEFECTO;
  const grilla = celdas();
  const { dias, real } = await lluviaReal(fecha);
  const azar = mulberry32(hash(fecha));

  const porCelda = Object.fromEntries(grilla.map((c) => [c.id, [real[c.id]]]));
  for (let e = 1; e < ESCENARIOS; e++) {
    const escenario = perturbar(real, grilla, azar);
    for (const c of grilla) porCelda[c.id].push(escenario[c.id]);
  }

  const archivo = { fecha, dias, fuente: "congelado", escenarios: ESCENARIOS, celdas: porCelda };
  await mkdir(CARPETA, { recursive: true });
  const ruta = join(CARPETA, `${fecha}.json`);
  await writeFile(ruta, serializar(archivo));

  const f = (n) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });
  console.log(`${fecha}: ${grilla.length} celdas, ${ESCENARIOS} escenarios → ${ruta}`);
  console.log("r2c2 por día (real · mediana · rango):");
  for (let d = 1; d <= DIAS; d++) {
    const valores = porCelda.r2c2.map((s) => s[d + 1]);
    console.log(
      `  día ${d} (${dias[d + 1]}): ${f(real.r2c2[d + 1])} · ${f(mediana(valores))} · ` +
        `${f(Math.min(...valores))} a ${f(Math.max(...valores))} mm`,
    );
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
