// Copia el worker de MapLibre a public/maplibre/. maplibre-gl v6 arma la URL
// del worker con import.meta.url y Turbopack la rompe (404 que Next responde
// con HTML, "non-JavaScript MIME type"). Mapa.tsx usa setWorkerUrl con esta copia.
import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const DESTINO = join(RAIZ, "public", "maplibre");
const ARCHIVOS = ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"];

let origen;
try {
  origen = dirname(createRequire(import.meta.url).resolve("maplibre-gl/dist/maplibre-gl.mjs"));
} catch {
  console.error("No encontré maplibre-gl/dist/maplibre-gl.mjs: ¿corriste pnpm install?");
  process.exit(1);
}

await mkdir(DESTINO, { recursive: true });
for (const archivo of ARCHIVOS) {
  try {
    await copyFile(join(origen, archivo), join(DESTINO, archivo));
  } catch {
    console.error(`No encontré ${archivo} en ${origen}: revisá la versión de maplibre-gl (se espera la v6).`);
    process.exit(1);
  }
}
console.log(`Worker de MapLibre copiado a public/maplibre/ (${ARCHIVOS.join(", ")})`);
