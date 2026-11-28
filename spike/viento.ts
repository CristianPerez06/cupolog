// Viento de los tres escenarios: pnpm tsx spike/viento.ts
import { ESCENARIOS } from "@/data/demo";
import { rafagaMaxima, vientoDe } from "@/lib/server/viento";

for (const { id } of ESCENARIOS) {
  const v = await vientoDe(id);
  if (!v) {
    console.log(`${id}: sin datos`);
    continue;
  }
  const horasPorCelda = new Set(Object.values(v.celdas).map((c) => c.raf.length));
  console.log(`${id}: fecha ${v.fecha}, ${Object.keys(v.celdas).length} celdas, ${v.horas.length} horas (${[...horasPorCelda]} por celda), máxima ${JSON.stringify(rafagaMaxima(v))}`);
}
const t = performance.now();
await vientoDe("hoy");
console.log(`hoy otra vez: ${Math.round(performance.now() - t)} ms (de memoria)`);
