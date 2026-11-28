// Baja de Overpass la red de caminos del departamento San Lorenzo y la escribe
// como public/caminos.geojson: un Feature por way, con clase de superficie,
// aptitud para camiones y celda de lluvia.
//
//   pnpm datos:caminos                      descarga y convierte
//   node scripts/caminos.mjs --local        convierte data-raw/overpass.json sin red

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BBOX, celdaDe } from "./grilla.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const CRUDO = join(RAIZ, "data-raw", "overpass.json");
const SALIDA = join(RAIZ, "public", "caminos.geojson");

export const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

// Sin User-Agent, Overpass responde 406.
const USER_AGENT = "Transitar/0.1 (red de caminos de San Lorenzo, Santa Fe)";

export const HIGHWAYS = [
  "track", "unclassified", "tertiary", "tertiary_link", "residential",
  "living_street", "road", "motorway", "motorway_link", "trunk", "trunk_link",
  "primary", "primary_link", "secondary", "secondary_link",
];

export const CONSULTA =
  `[out:json][timeout:120];way[highway~"^(${HIGHWAYS.join("|")})$"]` +
  `(${BBOX.sur},${BBOX.oeste},${BBOX.norte},${BBOX.este});out tags geom;`;

const PAVIMENTO = new Set([
  "asphalt", "concrete", "paved", "paving_stones", "sett", "concrete:plates",
  "metal", "wood", "unhewn_cobblestone",
]);
const CONSOLIDADO = new Set(["compacted", "gravel", "fine_gravel", "pebblestone", "rock"]);
const RUTAS_MAYORES = new Set([
  "motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link",
  "secondary", "secondary_link",
]);
// Hipótesis a revisar: en la zona, el 87 % de los tertiary etiquetados y el
// 70 % de las calles etiquetadas son de asfalto u hormigón.
const PAVIMENTO_SIN_SURFACE = new Set(["tertiary", "tertiary_link", "residential", "living_street"]);

/** Clase de superficie de un tramo: "pavimento", "consolidado" o "tierra". */
export function clase(highway, surface) {
  if (RUTAS_MAYORES.has(highway)) {
    const sinPavimentar =
      surface != null &&
      (CONSOLIDADO.has(surface) || surface === "unpaved" || surface === "dirt" || surface === "ground");
    if (!sinPavimentar) return "pavimento";
  }
  if (surface != null) {
    if (PAVIMENTO.has(surface)) return "pavimento";
    if (CONSOLIDADO.has(surface)) return "consolidado";
    return "tierra";
  }
  return PAVIMENTO_SIN_SURFACE.has(highway) ? "pavimento" : "tierra";
}

/** Toneladas de un maxweight de OSM ("10", "10 t", "7500 kg"); null si no se entiende. */
function toneladas(maxweight) {
  const n = Number.parseFloat(String(maxweight).replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return /kg/i.test(maxweight) ? n / 1000 : n;
}

/** Si Valhalla deja pasar un camión por el tramo, según sus tags de OSM. */
export function pasaCamion(tags) {
  // hgv=discouraged cuenta como prohibido porque así lo interpreta Valhalla.
  if (tags.hgv === "no" || tags.hgv === "discouraged") return false;
  if (tags.hgv === "designated" || tags.hgv === "yes") return true;
  for (const clave of ["motor_vehicle", "access"]) {
    if (tags[clave] === "no" || tags[clave] === "private") return false;
  }
  if (tags.maxweight != null) {
    const t = toneladas(tags.maxweight);
    if (t != null && t < 20) return false;
  }
  return true;
}

const RADIO_TIERRA_KM = 6371.0088;

function distanciaKm([lon1, lat1], [lon2, lat2]) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * RADIO_TIERRA_KM * Math.asin(Math.sqrt(a));
}

const a5 = (n) => Math.round(n * 1e5) / 1e5;

/** Convierte la respuesta de Overpass en un FeatureCollection. */
export function aFeatures(overpass) {
  const features = [];
  for (const el of overpass.elements ?? []) {
    if (el.type !== "way" || !Array.isArray(el.geometry)) continue;
    const puntos = el.geometry.filter(Boolean).map((p) => [p.lon, p.lat]);
    if (puntos.length < 2) continue;

    let km = 0;
    let sumaLon = 0;
    let sumaLat = 0;
    for (let i = 0; i < puntos.length; i++) {
      if (i > 0) km += distanciaKm(puntos[i - 1], puntos[i]);
      sumaLon += puntos[i][0];
      sumaLat += puntos[i][1];
    }

    const tags = el.tags ?? {};
    const surface = tags.surface ?? null;
    features.push({
      type: "Feature",
      properties: {
        id: features.length,
        osm_id: el.id,
        highway: tags.highway,
        surface,
        nombre: tags.name ?? null,
        clase: clase(tags.highway, surface),
        camion: pasaCamion(tags),
        celda: celdaDe(sumaLon / puntos.length, sumaLat / puntos.length),
        km: Math.round(km * 1000) / 1000,
      },
      geometry: { type: "LineString", coordinates: puntos.map(([lon, lat]) => [a5(lon), a5(lat)]) },
    });
  }
  return { type: "FeatureCollection", features };
}

/** Pide la consulta a cada mirror en orden y devuelve el primer JSON válido. */
export async function descargar(mirrors = MIRRORS) {
  for (const url of mirrors) {
    try {
      console.log(`Pidiendo a ${url}…`);
      const respuesta = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": USER_AGENT,
        },
        body: new URLSearchParams({ data: CONSULTA }),
        signal: AbortSignal.timeout(180_000),
      });
      if (!respuesta.ok) {
        console.warn(`  ${url} respondió ${respuesta.status}`);
        continue;
      }
      const datos = await respuesta.json();
      if (!Array.isArray(datos.elements)) {
        console.warn(`  ${url} devolvió una respuesta sin elements`);
        continue;
      }
      return datos;
    } catch (error) {
      console.warn(`  ${url} falló: ${error.message}`);
    }
  }
  throw new Error("Ningún mirror de Overpass respondió");
}

function resumir({ features }) {
  const km = { tierra: 0, consolidado: 0, pavimento: 0 };
  let sinCamion = 0;
  for (const { properties: p } of features) {
    km[p.clase] += p.km;
    if (!p.camion) sinCamion++;
  }
  const f = (n) => Math.round(n).toLocaleString("es-AR");
  console.log(`${features.length.toLocaleString("es-AR")} tramos`);
  for (const [nombre, total] of Object.entries(km)) console.log(`  ${nombre}: ${f(total)} km`);
  console.log(`  sin paso de camión: ${sinCamion.toLocaleString("es-AR")} tramos`);
}

async function main() {
  let overpass;
  if (process.argv.includes("--local")) {
    overpass = JSON.parse(await readFile(CRUDO, "utf8"));
  } else {
    overpass = await descargar();
    await mkdir(dirname(CRUDO), { recursive: true });
    await writeFile(CRUDO, JSON.stringify(overpass));
    console.log(`Respuesta cruda en ${CRUDO}`);
  }

  const red = aFeatures(overpass);
  await mkdir(dirname(SALIDA), { recursive: true });
  await writeFile(SALIDA, JSON.stringify(red));
  console.log(`Escrito ${SALIDA}`);
  resumir(red);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
