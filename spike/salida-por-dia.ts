// Mide la tabla lote × día con la red real: pnpm tsx spike/salida-por-dia.ts
// Tiempo en frío por destino, corridas únicas, y la equivalencia del barro con
// caminoConMenosBarro en 5 lotes.
import { destinosCorredor, LOTES } from "@/data/corredor";
import { estados } from "@/lib/caminos";
import { archivoLluviaDelDia } from "@/lib/pronostico";
import { caminoConMenosBarro, enganche, red } from "@/lib/salida";
import { barroDesdeDestino, caminoDelLote, ENGANCHE_LOTE_M, leerLote, tablaSalida, tramosAptos } from "@/lib/salida-por-dia";
import { caminos } from "@/lib/server/datos";
import { pronostico } from "@/lib/server/pronostico";

const tramos = await caminos();
const p = await pronostico("demo");
const puntos = LOTES.map((l) => ({ id: l.id, lat: l.lat, lon: l.lon }));
let t = performance.now();
red(tramos);
console.log(`red: ${Math.round(performance.now() - t)} ms`);

for (const d of destinosCorredor()) {
  t = performance.now();
  const tabla = tablaSalida(p, puntos, { id: d.id, lat: d.lat, lon: d.lon }, tramos);
  const ms = Math.round(performance.now() - t);
  const fuera = tabla.lotes.filter((l) => !l.enRed).map((l) => l.id);
  const probs = [1, 2, 3, 4, 5, 6, 7].map((dia) => {
    const v = tabla.lotes.map((l) => l.dias[dia - 1].prob);
    return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2);
  });
  console.log(`${d.id}: ${ms} ms, ${tabla.corridas} corridas únicas de ${7 * p.escenarios}, fuera de la red: ${fuera.length ? fuera : "ninguno"}`);
  console.log(`  prob. media por día: ${probs.join(" · ")}`);
}

// Una corrida sola, sin corte temprano, y la equivalencia con caminoConMenosBarro.
const destino = destinosCorredor()[0];
const est = estados(tramos, archivoLluviaDelDia(p, 3, 0), []);
t = performance.now();
const rec = barroDesdeDestino([destino.lon, destino.lat], tramos, est)!;
console.log(`una corrida completa: ${Math.round(performance.now() - t)} ms`);
const r = red(tramos);
for (const l of LOTES.slice(0, 36).filter((_, i) => i % 7 === 0)) {
  const e = enganche([l.lon, l.lat], tramosAptos(tramos), ENGANCHE_LOTE_M)!;
  const lectura = leerLote(rec, r, e, est, tramos)!;
  const local = caminoConMenosBarro([l.lon, l.lat], [destino.lon, destino.lat], tramos, est)!;
  const camino = caminoDelLote(rec, r, e, est, tramos);
  const barroCamino = camino.filter((x) => x.estado === "rojo").reduce((a, x) => a + x.largoM, 0);
  console.log(
    `${l.id}: barro desde el destino ${lectura.barroM.toFixed(1)} m, caminoConMenosBarro ${local.barroM.toFixed(1)} m, ` +
      `camino dibujado ${barroCamino} m; largo ${(lectura.largoM / 1000).toFixed(1)} vs ${(local.largoM / 1000).toFixed(1)} km`,
  );
}
