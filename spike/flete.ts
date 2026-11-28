// Flete en hoy y en la tormenta, contra FOSSGIS: pnpm tsx spike/flete.ts
import { CARGAS, VIAJE } from "@/data/demo";
import { caminos, estadosDe } from "@/lib/server/datos";
import { calcularFlete } from "@/lib/server/flete";
import { estadisticas } from "@/lib/server/valhalla-cliente";
import type { EscenarioId } from "@/lib/tipos";

// Cuántas celdas tiene cada matriz que sale a la red.
const fetchOriginal = globalThis.fetch;
const celdas: number[] = [];
globalThis.fetch = (url, init) => {
  if (String(url).includes("sources_to_targets")) {
    const c = JSON.parse(String(init?.body));
    celdas.push(c.sources.length * c.targets.length);
  }
  return fetchOriginal(url, init);
};

const tramos = await caminos();
for (const escenario of ["hoy", "2025-08-20"] as EscenarioId[]) {
  const t = performance.now();
  const r = await calcularFlete(VIAJE, CARGAS, tramos, await estadosDe(escenario), []);
  const s = ((performance.now() - t) / 1000).toFixed(1);
  if (r.tipo !== "ok") {
    console.log(`${escenario}: error ${r.detalle}`);
    continue;
  }
  const conDesvio = r.cargas.filter((c) => c.desvioBase != null && c.desvioHoy != null).length;
  const porEstado = Object.groupBy(r.cargas, (c) => c.estado);
  console.log(
    `${escenario}: directo ${Math.round(r.directoBase ?? NaN)}/${Math.round(r.directoHoy ?? NaN)} min, ${conDesvio}/14 con desvío, ` +
      `retirables ${porEstado.retirable?.length ?? 0}, demora ${porEstado.demora?.length ?? 0}, cortadas ${porEstado.cortado?.length ?? 0}, ` +
      `${r.cortes.length} cortes, ${s} s`,
  );
  for (const c of r.cargas) {
    console.log(`   ${c.id} ${c.estado.padEnd(9)} base ${String(Math.round(c.desvioBase ?? NaN)).padStart(4)} hoy ${String(Math.round(c.desvioHoy ?? NaN)).padStart(4)} acceso ${c.accesoRojoKm.toFixed(2)} ${c.motivo ?? ""}`);
  }
}
console.log(`matrices: ${celdas.length}, máximo ${Math.max(...celdas)} celdas; valhalla ${JSON.stringify(estadisticas)}`);
