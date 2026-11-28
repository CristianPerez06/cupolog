import { describe, expect, it } from "vitest";
import { aTramos, estados, type CaminosGeoJSON } from "@/lib/caminos";
import { archivoLluviaDelDia } from "@/lib/pronostico";
import { caminoConMenosBarro, enganche, red } from "@/lib/salida";
import {
  barroDesdeDestino, caminoDelLote, ENGANCHE_LOTE_M, leerLote, tablaSalida, tramosAptos, type Punto,
} from "@/lib/salida-por-dia";
import type { ArchivoPronostico, Clase, Pin } from "@/lib/tipos";

// Una red chica en la celda r2c2, alrededor de lat −32,80. 0,001° de longitud
// son unos 93,6 m a esa latitud.
const LAT = -32.8;
const LON_M = 0.001 / 93.6;

type Def = { coords: [number, number][]; clase: Clase; nombre?: string };

/** Puntos intermedios cada 0,002° (unos 190 m), como en la red real, donde los segmentos son cortos. */
function partir(coords: [number, number][]): [number, number][] {
  const salida: [number, number][] = [coords[0]];
  for (let i = 1; i < coords.length; i++) {
    const [a, b] = [coords[i - 1], coords[i]];
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / 0.002));
    for (let k = 1; k <= n; k++) salida.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return salida;
}

function redDe(defs: Def[]): CaminosGeoJSON {
  return {
    type: "FeatureCollection",
    features: defs.map((d, id) => ({
      properties: {
        id, osm_id: 1000 + id, highway: d.clase === "pavimento" ? "primary" : "track", surface: null,
        nombre: d.nombre ?? `Camino ${id} (ejemplo)`, clase: d.clase, camion: true, celda: "r2c2", km: 1,
      },
      geometry: { type: "LineString", coordinates: partir(d.coords) },
    })),
  };
}

/** Un pronóstico de una celda: cada escenario es una serie de 9 días. */
function pronostico(series: number[][]): ArchivoPronostico {
  return {
    fecha: "2025-08-17",
    dias: ["2025-08-15", "2025-08-16", "2025-08-17", "2025-08-18", "2025-08-19", "2025-08-20", "2025-08-21", "2025-08-22", "2025-08-23"],
    fuente: "congelado",
    escenarios: series.length,
    celdas: { r2c2: series },
  };
}

// Día 1: [0, 0, 30] → índice 30: la tierra en rojo. Del día 2 en adelante, seco.
const LLUEVE_HOY = [0, 0, 30, 0, 0, 0, 0, 0, 0];
const SECO = [0, 0, 0, 0, 0, 0, 0, 0, 0];

const destino: Punto = { id: "puerto", lat: LAT, lon: -60.8 };

/** Un acceso de tierra de `m` metros desde el lote hasta un pavimento que va al destino. */
function conAcceso(m: number) {
  const j = -60.85;
  const lote = j - m * LON_M;
  return {
    tramos: aTramos(redDe([
      { coords: [[lote, LAT], [j, LAT]], clase: "tierra", nombre: "Acceso (ejemplo)" },
      { coords: [[j, LAT], [-60.8, LAT]], clase: "pavimento", nombre: "Ruta (ejemplo)" },
    ])),
    lote: { id: "lote", lat: LAT, lon: lote } as Punto,
  };
}

describe("sale sin barro", () => {
  it("con 200 m de acceso en rojo sale; con 400 m, no", () => {
    for (const [m, esperado] of [[200, 1], [400, 0]] as const) {
      const { tramos, lote } = conAcceso(m);
      const tabla = tablaSalida(pronostico([LLUEVE_HOY]), [lote], destino, tramos);
      expect(tabla.lotes[0].dias[0].prob, `${m} m`).toBe(esperado);
      expect(tabla.lotes[0].dias[0].barroM).toBeCloseTo(m, -1);
      // El día 2 ya no hay barro.
      expect(tabla.lotes[0].dias[1].prob).toBe(1);
    }
  });

  it("un camino seco da probabilidad 1 y los minutos y el largo del camino", () => {
    const { tramos, lote } = conAcceso(200);
    const tabla = tablaSalida(pronostico([SECO]), [lote], destino, tramos);
    const dia = tabla.lotes[0].dias[0];
    expect(dia.prob).toBe(1);
    expect(dia.largoM).toBeGreaterThan(4500);
    expect(dia.minutos).toBeGreaterThan(0);
  });

  it("un lote lejos de un camino queda fuera de la red con probabilidad 0", () => {
    const { tramos } = conAcceso(200);
    const lejos: Punto = { id: "lejos", lat: LAT + 0.01, lon: -60.83 };
    const tabla = tablaSalida(pronostico([SECO]), [lejos], destino, tramos);
    expect(tabla.lotes[0].enRed).toBe(false);
    expect(tabla.lotes[0].dias.every((d) => d.prob === 0)).toBe(true);
  });

  it("un pin cortado sobre el único camino baja la probabilidad todos los días", () => {
    const { tramos, lote } = conAcceso(200);
    const pin: Pin = { id: "p1", lat: LAT, lon: -60.82, tipo: "cortado", nota: null, creado_en: "2025-08-17T00:00:00Z" };
    const tabla = tablaSalida(pronostico([SECO]), [lote], destino, tramos, [pin]);
    expect(tabla.lotes[0].dias.every((d) => d.prob === 0)).toBe(true);
  });
});

describe("corridas", () => {
  it("escenarios iguales comparten corrida", () => {
    const { tramos, lote } = conAcceso(200);
    const uno = tablaSalida(pronostico([LLUEVE_HOY]), [lote], destino, tramos);
    const tres = tablaSalida(pronostico([LLUEVE_HOY, LLUEVE_HOY, LLUEVE_HOY]), [lote], destino, tramos);
    expect(tres.corridas).toBe(uno.corridas);
    // Tres firmas: el día 1 la tierra en rojo, los días 2 y 3 con barro (amarillo) y del 4 al 7 seco.
    expect(uno.corridas).toBe(3);
  });

  it("dos destinos tienen corridas y tiempos distintos", () => {
    const { tramos, lote } = conAcceso(200);
    const cerca = tablaSalida(pronostico([SECO]), [lote], { id: "cerca", lat: LAT, lon: -60.83 }, tramos);
    const lejos = tablaSalida(pronostico([SECO]), [lote], destino, tramos);
    expect(cerca.destinoId).toBe("cerca");
    expect(cerca.lotes[0].dias[0].minutos!).toBeLessThan(lejos.lotes[0].dias[0].minutos!);
  });
});

describe("equivalencia con caminoConMenosBarro", () => {
  // Dos caminos del lote al destino: uno directo de tierra y un rodeo consolidado.
  const tramos = aTramos(redDe([
    { coords: [[-60.9, LAT], [-60.85, LAT]], clase: "tierra" },
    { coords: [[-60.85, LAT], [-60.8, LAT]], clase: "tierra" },
    { coords: [[-60.9, LAT], [-60.9, LAT - 0.02]], clase: "consolidado" },
    { coords: [[-60.9, LAT - 0.02], [-60.8, LAT - 0.02]], clase: "consolidado" },
    { coords: [[-60.8, LAT - 0.02], [-60.8, LAT]], clase: "consolidado" },
  ]));
  const p = pronostico([LLUEVE_HOY]);
  const est = estados(tramos, archivoLluviaDelDia(p, 1, 0), []);
  const rec = barroDesdeDestino([destino.lon, destino.lat], tramos, est)!;
  const r = red(tramos);

  it.each([[-60.89, LAT], [-60.86, LAT], [-60.9, LAT - 0.01], [-60.85, LAT - 0.02]])("en %f, %f el barro coincide", (lon, lat) => {
    const e = enganche([lon, lat], tramosAptos(tramos), ENGANCHE_LOTE_M)!;
    const lectura = leerLote(rec, r, e, est, tramos)!;
    const local = caminoConMenosBarro([lon, lat], [destino.lon, destino.lat], tramos, est)!;
    expect(Math.abs(lectura.barroM - local.barroM)).toBeLessThan(1);
    expect(Math.abs(lectura.largoM - local.largoM)).toBeLessThan(1);
  });

  it("caminoDelLote suma el mismo barro que la corrida", () => {
    const e = enganche([-60.88, LAT], tramosAptos(tramos), ENGANCHE_LOTE_M)!;
    const lectura = leerLote(rec, r, e, est, tramos)!;
    const ed = enganche([destino.lon, destino.lat], tramosAptos(tramos), 2000);
    const camino = caminoDelLote(rec, r, e, est, tramos, ed);
    const barro = camino.filter((t) => t.estado === "rojo").reduce((a, t) => a + t.largoM, 0);
    expect(Math.abs(barro - lectura.barroM)).toBeLessThan(2);
    // Del lote al destino.
    expect(camino[0].coords[0][0]).toBeCloseTo(-60.88, 4);
    expect(camino.at(-1)!.coords.at(-1)![0]).toBeCloseTo(-60.8, 4);
  });
});
