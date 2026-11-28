// Ubica los 36 lotes de ejemplo del corredor sobre la red: pnpm tsx spike/lotes-corredor.ts
// Elige puntos a mitad de tramos rurales (track, unclassified o tertiary) de tierra
// y consolidado aptos para camiones, dentro de la grilla, uno o dos por celda (las
// celdas sobre el río no tienen), y los imprime para pegarlos en data/corredor.ts.
import { ACOPIOS } from "@/data/demo";
import { BBOX, celdasGrilla } from "@/lib/grilla";
import { distanciaM, type LngLat } from "@/lib/geo";
import { caminos } from "@/lib/server/datos";
import type { Tramo } from "@/lib/tipos";

const LOTES = 36;
const KM_MINIMO = 0.4;
// Caminos rurales: sin calles urbanas (residential, living_street) ni rutas.
const RURALES = new Set(["track", "unclassified", "tertiary"]);
const URBANO = /avenida|bulevar|boulevard|colectora|calle/i;

const dentro = ([lon, lat]: LngLat) => lat >= BBOX.sur && lat <= BBOX.norte && lon >= BBOX.oeste && lon <= BBOX.este;

/** El punto a mitad del largo de un tramo. */
function mitad(coords: LngLat[]): LngLat {
  const largos = coords.slice(1).map((p, i) => distanciaM(coords[i], p));
  let falta = largos.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < largos.length; i++) {
    if (falta <= largos[i]) {
      const f = largos[i] ? falta / largos[i] : 0;
      const [a, b] = [coords[i], coords[i + 1]];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    falta -= largos[i];
  }
  return coords.at(-1)!;
}

const tramos = await caminos();
const aptos = tramos.filter(
  (t) =>
    t.props.camion && t.props.clase !== "pavimento" && t.props.km >= KM_MINIMO &&
    RURALES.has(t.props.highway) && !URBANO.test(t.props.nombre ?? "") && dentro(mitad(t.coords)),
);
const porCelda = new Map<string, Tramo[]>();
for (const t of aptos) porCelda.set(t.props.celda, [...(porCelda.get(t.props.celda) ?? []), t]);

const celdas = celdasGrilla().map((c) => c.id).filter((id) => porCelda.has(id));
// Dos lotes en las celdas con más caminos, uno en el resto.
const conDos = new Set([...celdas].sort((a, b) => porCelda.get(b)!.length - porCelda.get(a)!.length).slice(0, LOTES - celdas.length));

const puerto = ACOPIOS.find((a) => a.id === "puerto-sl")!;
const r = (n: number) => Math.round(n * 1e5) / 1e5;
console.log(`${aptos.length} tramos aptos en ${celdas.length} celdas; ${conDos.size} celdas con dos lotes`);

let n = 0;
for (const celda of celdas) {
  const lista = [...porCelda.get(celda)!].sort((a, b) => b.props.km - a.props.km || a.props.id - b.props.id);
  // El primero: el tramo de tierra más largo (o el más largo, si no hay tierra).
  const primero = lista.find((t) => t.props.clase === "tierra") ?? lista[0];
  const elegidos = [primero];
  if (conDos.has(celda)) {
    // El segundo: un consolidado si hay, y si no, el tramo más lejos del primero.
    const p = mitad(primero.coords);
    const resto = lista.filter((t) => t !== primero);
    const segundo = resto.find((t) => t.props.clase === "consolidado")
      ?? resto.sort((a, b) => distanciaM(p, mitad(b.coords)) - distanciaM(p, mitad(a.coords)))[0];
    if (segundo) elegidos.push(segundo);
  }
  for (const t of elegidos) {
    n++;
    const [lon, lat] = mitad(t.coords);
    const km = distanciaM([lon, lat], [puerto.lon, puerto.lat]) / 1000;
    console.log(
      `  { n: ${n}, lat: ${r(lat)}, lon: ${r(lon)} }, // ${celda} ${t.props.clase} ` +
        `${t.props.nombre ?? "sin nombre"} (tramo ${t.props.id}), ${km.toFixed(1)} km en línea al puerto`,
    );
  }
}
console.log(`${n} lotes`);
