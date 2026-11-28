// Graba en data/valhalla-congelado.json todas las respuestas de Valhalla de la
// demo, para que ande aunque FOSSGIS esté lento o caído:
//   pnpm congelar   (TRANSITAR_GRABAR=1 tsx scripts/congelar.ts)
//
// Recorre cada escenario: las rutas de los casos de demo a los 8 destinos, el
// flete y el recorrido de cada carga. Tarda varios minutos (1 pedido/s). Hay
// que volver a grabarlo cada vez que cambia la red o el algoritmo de ruteo.
import { ACOPIOS, CARGAS, DEMOS, ESCENARIOS, VIAJE, type DemoId } from "@/data/demo";
import { caminos, estadosDe } from "@/lib/server/datos";
import { calcularFlete, recorrido } from "@/lib/server/flete";
import { rutear } from "@/lib/server/rutear";
import { estadisticas, guardarRespaldo } from "@/lib/server/valhalla-cliente";

if (process.env.TRANSITAR_GRABAR !== "1") {
  console.error("Falta TRANSITAR_GRABAR=1: usá pnpm congelar.");
  process.exit(1);
}

const inicio = performance.now();
const f = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });
const tramos = await caminos();

for (const { id: escenario, nombre } of ESCENARIOS) {
  const estados = await estadosDe(escenario, []);
  console.log(`\n${nombre} (${escenario})`);
  for (const demo of Object.keys(DEMOS) as DemoId[]) {
    const { campo, acopioId } = DEMOS[demo];
    for (const acopio of ACOPIOS) {
      const r = await rutear([campo.lng, campo.lat], [acopio.lon, acopio.lat], tramos, estados, []);
      const marca = acopio.id === acopioId ? " ←" : "";
      if (r.tipo !== "ok") {
        console.log(`  ${demo} → ${acopio.nombre}: ${r.tipo}${r.tipo === "error" ? ` (${r.detalle})` : ""}${marca}`);
        continue;
      }
      const elegida = r.alternativa ?? r.normal;
      console.log(
        `  ${demo} → ${acopio.nombre}: ${Math.round(elegida.minutos)} min, barro ${f(r.normal.rojoKm)} → ${f(elegida.rojoKm)} km` +
          `${r.alternativa ? " (alternativa)" : ""}${r.sinCaminoLimpio ? ", sin camino limpio" : ""}, ${r.vueltas} vueltas${marca}`,
      );
    }
  }
  const flete = await calcularFlete(VIAJE, CARGAS, tramos, estados, []);
  if (flete.tipo !== "ok") {
    console.log(`  flete: error (${flete.detalle})`);
  } else {
    const retirables = flete.cargas.filter((c) => c.estado === "retirable").length;
    console.log(`  flete: ${retirables} retirables de ${flete.cargas.length}, ${flete.cortes.length} cortes`);
    for (const carga of CARGAS) await recorrido(VIAJE, carga, flete.cortes);
    console.log(`  recorridos de las ${CARGAS.length} cargas grabados`);
  }
  // Se guarda después de cada escenario, por si se corta.
  await guardarRespaldo();
}

const total = await guardarRespaldo();
console.log(`\n${total} respuestas en data/valhalla-congelado.json · ${JSON.stringify(estadisticas)} · ${Math.round((performance.now() - inicio) / 1000)} s`);
