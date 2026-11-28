// Prueba contra FOSSGIS en vivo: pnpm tsx spike/valhalla.ts
// 1. Una ruta entre dos puntos del departamento da ok y repetirla sale de memoria.
// 2. Dos pedidos nuevos simultáneos salen separados por al menos 1,1 s.
// 3. Límites: 51 exclude_locations dan 157 y 11 puntos de ruta dan 150.
import type { LngLat } from "@/lib/geo";
import { estadisticas, pedir, ruta } from "@/lib/server/valhalla-cliente";
import { cuerpoRuta } from "@/lib/valhalla";

const fKm = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

// Puntos genéricos del departamento (ejemplo).
const PUEBLO_ANDINO: LngLat = [-60.875, -32.672];
const SAN_LORENZO: LngLat = [-60.737, -32.745];
const TIMBUES: LngLat = [-60.789, -32.671];
const RICARDONE: LngLat = [-60.783, -32.772];

let t = performance.now();
const r1 = await ruta([PUEBLO_ANDINO, SAN_LORENZO]);
console.log(`1) ruta: ${r1.tipo}` + (r1.tipo === "ok" ? `, ${fKm(r1.valor.km)} km, ${Math.round(r1.valor.minutos)} min, ${r1.valor.linea.length} puntos` : r1.tipo === "error" ? ` ${r1.detalle}` : "") + `, ${Math.round(performance.now() - t)} ms`);
t = performance.now();
await ruta([PUEBLO_ANDINO, SAN_LORENZO]);
console.log(`   otra vez: ${Math.round(performance.now() - t)} ms, estadísticas ${JSON.stringify(estadisticas)}`);

// Para medir cuándo sale cada pedido a la red.
const fetchOriginal = globalThis.fetch;
const salidas: number[] = [];
globalThis.fetch = (...args: Parameters<typeof fetch>) => {
  salidas.push(performance.now());
  return fetchOriginal(...args);
};
const [a, b] = await Promise.all([ruta([TIMBUES, RICARDONE]), ruta([RICARDONE, TIMBUES])]);
console.log(`2) simultáneos: ${a.tipo} y ${b.tipo}, salieron separados por ${Math.round(salidas[1] - salidas[0])} ms`);
globalThis.fetch = fetchOriginal;

// Límites: se usa pedir() directo, porque ruta() no deja pasar de 10 puntos.
const lejos = (i: number): LngLat => [-61.05 + (i % 10) * 0.004, -32.98 + Math.floor(i / 10) * 0.004];
const con51 = await pedir("route", cuerpoRuta([PUEBLO_ANDINO, SAN_LORENZO], { puntosExcluidos: Array.from({ length: 51 }, (_, i) => lejos(i)) }));
const con50 = await pedir("route", cuerpoRuta([PUEBLO_ANDINO, SAN_LORENZO], { puntosExcluidos: Array.from({ length: 50 }, (_, i) => lejos(i)) }));
const codigo = (g: { status: number; cuerpo: unknown }) => `${g.status} ${(g.cuerpo as { error_code?: number })?.error_code ?? "ok"}`;
console.log(`3) 50 exclude_locations: ${codigo(con50)}; 51: ${codigo(con51)}`);
const puntos = (n: number) => Array.from({ length: n }, (_, i): LngLat => [-60.88 + i * 0.012, -32.68 - i * 0.006]);
const con10 = await pedir("route", cuerpoRuta(puntos(10)));
const con11 = await pedir("route", cuerpoRuta(puntos(11)));
console.log(`   10 puntos: ${codigo(con10)}; 11: ${codigo(con11)}`);
console.log(`   estadísticas ${JSON.stringify(estadisticas)}`);
