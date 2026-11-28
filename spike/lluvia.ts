// Prueba contra Open-Meteo real: pnpm tsx spike/lluvia.ts
import { ESCENARIOS } from "@/data/demo";
import { esEscenario, lluvia } from "@/lib/server/datos";

const indice = ([anteayer, ayer, hoy]: number[]) => hoy + 0.6 * ayer + 0.35 * anteayer;

for (const { id, nombre } of ESCENARIOS) {
  const inicio = performance.now();
  const archivo = await lluvia(id);
  const ms = Math.round(performance.now() - inicio);
  const celdas = Object.keys(archivo.celdas).length;
  const centro = archivo.celdas.r2c2;
  console.log(
    `${id} (${nombre}): fecha ${archivo.fecha}, ${celdas} celdas, r2c2 ${JSON.stringify(centro)}` +
      (centro ? ` índice ${indice(centro).toFixed(1)} mm` : "") +
      `, ${ms} ms`,
  );
}

const inicio = performance.now();
await lluvia("hoy");
console.log(`hoy otra vez: ${Math.round(performance.now() - inicio)} ms (de memoria)`);
console.log(`esEscenario("2024-01-01") = ${esEscenario("2024-01-01")}, esEscenario("hoy") = ${esEscenario("hoy")}`);
