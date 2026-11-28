// Ruta del campo inicial a puerto-sl en hoy y en la tormenta: pnpm tsx spike/rutear.ts
// Con TRANSITAR_DEBUG=1 se ve cada vuelta.
import { ACOPIOS, ACOPIO_INICIAL, CAMPO_INICIAL } from "@/data/demo";
import type { LngLat } from "@/lib/geo";
import { caminoConMenosBarro } from "@/lib/salida";
import { medir, rutear } from "@/lib/server/rutear";
import { caminos, estadosDe } from "@/lib/server/datos";
import { estadisticas, ruta } from "@/lib/server/valhalla-cliente";
import type { EscenarioId } from "@/lib/tipos";

const origen: LngLat = [CAMPO_INICIAL.lng, CAMPO_INICIAL.lat];
const acopio = ACOPIOS.find((a) => a.id === ACOPIO_INICIAL)!;
const destino: LngLat = [acopio.lon, acopio.lat];
const tramos = await caminos();
const f = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 });

// 2.1: camino con menos barro en la tormenta.
{
  const est = await estadosDe("2025-08-20");
  const normal = await ruta([origen, destino]);
  if (normal.tipo !== "ok") throw new Error(`ruta normal: ${normal.tipo}`);
  const m = medir(normal.valor, tramos, est).resumen;
  let t = performance.now();
  const local = caminoConMenosBarro(origen, destino, tramos, est);
  console.log(`2.1) tormenta: normal ${f(m.rojoKm + m.rojoExtremoKm)} km de barro (${f(m.rojoExtremoKm)} en extremos), ${f(m.km)} km`);
  console.log(`     camino local: ${local ? `${f(local.barroM / 1000)} km de barro, ${f(local.largoM / 1000)} km, ${local.pasos.length} pasos` : "null"}, ${Math.round(performance.now() - t)} ms`);
}

// 2.2: rutear en hoy y en la tormenta.
for (const escenario of ["hoy", "2025-08-20"] as EscenarioId[]) {
  const est = await estadosDe(escenario);
  const t = performance.now();
  const r = await rutear(origen, destino, tramos, est, []);
  const s = (Math.round(performance.now() - t) / 1000).toFixed(1);
  if (r.tipo !== "ok") {
    console.log(`2.2) ${escenario}: ${r.tipo} ${"detalle" in r ? r.detalle : ""}`);
    continue;
  }
  const barro = (x: { rojoKm: number; rojoExtremoKm: number }) => f(x.rojoKm + x.rojoExtremoKm);
  console.log(
    `2.2) ${escenario}: normal ${f(r.normal.km)} km ${Math.round(r.normal.minutos)} min barro ${barro(r.normal)} km` +
      (r.alternativa ? `; alternativa ${f(r.alternativa.km)} km ${Math.round(r.alternativa.minutos)} min barro ${barro(r.alternativa)} km (+${Math.round(r.extraMin)} min)` : "; sin alternativa") +
      `; sinCaminoLimpio ${r.sinCaminoLimpio}; ${r.cortes.length} cortes, ${r.vueltas} vueltas, ${s} s`,
  );
}
console.log(`valhalla: ${JSON.stringify(estadisticas)}`);
