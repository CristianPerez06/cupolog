// Km por estado de los caminos no pavimentados en cada escenario: pnpm tsx spike/estados.ts
import { ESCENARIOS } from "@/data/demo";
import { kmPorEstado } from "@/lib/caminos";
import { caminos, estadosDe } from "@/lib/server/datos";

const f = (n: number) => Math.round(n).toLocaleString("es-AR");

let inicio = performance.now();
const tramos = await caminos();
console.log(`red: ${tramos.length.toLocaleString("es-AR")} tramos en ${Math.round(performance.now() - inicio)} ms`);

for (const { id, nombre } of ESCENARIOS) {
  const estados = await estadosDe(id);
  inicio = performance.now();
  await estadosDe(id);
  const ms = (performance.now() - inicio).toFixed(1);
  const km = kmPorEstado(tramos, estados);
  const total = km.verde + km.amarillo + km.rojo;
  const pct = (n: number) => `${Math.round((100 * n) / total)} %`;
  console.log(
    `${id} (${nombre}): verde ${f(km.verde)} km (${pct(km.verde)}), amarillo ${f(km.amarillo)} km (${pct(km.amarillo)}), ` +
      `rojo ${f(km.rojo)} km (${pct(km.rojo)}), recalculado en ${ms} ms`,
  );
}
