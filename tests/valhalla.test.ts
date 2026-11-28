import { describe, expect, it } from "vitest";
import { bloquesMatriz, cuerpoMatriz, cuerpoRuta, esSinCamino, leerMatriz, leerRuta, MAX_CELDAS_MATRIZ } from "@/lib/valhalla";
import type { LngLat } from "@/lib/geo";

const P: LngLat[] = [[-60.9, -32.7], [-60.85, -32.75], [-60.8, -32.8], [-60.75, -32.85]];

describe("cuerpoRuta", () => {
  it("pide camión con use_tracks 0,5", () => {
    const c = cuerpoRuta(P.slice(0, 2));
    expect(c.costing).toBe("truck");
    expect(c.costing_options).toEqual({ truck: { use_tracks: 0.5 } });
    expect(c.units).toBe("kilometers");
    expect(c.directions_type).toBe("none");
  });

  it("con dePaso, el segundo y el tercer punto van con through", () => {
    // Sin type, Valhalla los toma como "break".
    expect(cuerpoRuta(P, { dePaso: true }).locations.map((l) => ("type" in l ? l.type : undefined))).toEqual([undefined, "through", "through", undefined]);
    expect(cuerpoRuta(P).locations.every((l) => !("type" in l))).toBe(true);
  });

  it("manda exclusiones y puntos excluidos con 6 decimales", () => {
    const c = cuerpoRuta(P.slice(0, 2), {
      exclusiones: [[[-60.1234567, -32.1], [-60.2, -32.2], [-60.3, -32.1]]],
      puntosExcluidos: [[-60.5, -32.5]],
    });
    expect(c.exclude_polygons).toEqual([[[-60.123457, -32.1], [-60.2, -32.2], [-60.3, -32.1]]]);
    expect(c.exclude_locations).toEqual([{ lat: -32.5, lon: -60.5 }]);
  });

  it("sin cortes no manda las claves de exclusión", () => {
    expect(cuerpoRuta(P.slice(0, 2))).not.toHaveProperty("exclude_polygons");
    expect(cuerpoMatriz(P.slice(0, 1), P.slice(1))).not.toHaveProperty("exclude_locations");
  });
});

describe("esSinCamino", () => {
  it("400 con 442 es sin camino y con 150 no", () => {
    expect(esSinCamino(400, { error_code: 442 })).toBe(true);
    expect(esSinCamino(400, { error_code: 150 })).toBe(false);
    expect(esSinCamino(500, { error_code: 442 })).toBe(false);
  });
});

describe("leerRuta", () => {
  it("concatena las piernas sin repetir el punto de unión", () => {
    const r = leerRuta({
      trip: {
        status: 0,
        summary: { length: 3, time: 240 },
        legs: [
          { shape: "_p~iF~ps|U_ulLnnqC", summary: { length: 1, time: 60 } },
          { shape: "_}hoF~|zrUmmqNvxq`@", summary: { length: 2, time: 180 } },
        ],
      },
    });
    expect(r).not.toBeNull();
    expect(r!.km).toBe(3);
    expect(r!.minutos).toBe(4);
    expect(r!.piernas.map((p) => p.minutos)).toEqual([1, 3]);
    expect(r!.linea).toHaveLength(r!.piernas[0].linea.length + r!.piernas[1].linea.length - 1);
  });

  it("status distinto de 0 no es ruta", () => {
    expect(leerRuta({ trip: { status: 1 } })).toBeNull();
    expect(leerRuta(null)).toBeNull();
  });
});

describe("leerMatriz", () => {
  const filas = [
    [{ time: 60 }, { time: 120 }, null],
    [{ time: 180 }, { time: null }, { time: 30 }],
  ];
  const esperado = [[1, 2, null], [3, null, 0.5]];

  it("lee la forma en filas", () => {
    expect(leerMatriz({ sources_to_targets: filas }, 2, 3)).toEqual(esperado);
  });

  it("lee la forma plana", () => {
    expect(leerMatriz({ sources_to_targets: filas.flat() }, 2, 3)).toEqual(esperado);
  });

  it("si el tamaño no coincide, null", () => {
    expect(leerMatriz({ sources_to_targets: filas.flat() }, 3, 3)).toBeNull();
  });
});

describe("bloquesMatriz", () => {
  it("14×14 se pide en bloques de hasta 10×10", () => {
    const b = bloquesMatriz(14, 14);
    expect(b).toHaveLength(4);
    for (const { s, t } of b) expect((s[1] - s[0]) * (t[1] - t[0])).toBeLessThanOrEqual(MAX_CELDAS_MATRIZ);
    expect(b.reduce((n, { s, t }) => n + (s[1] - s[0]) * (t[1] - t[0]), 0)).toBe(196);
  });

  it("1×14 entra en un solo bloque", () => {
    expect(bloquesMatriz(1, 14)).toEqual([{ s: [0, 1], t: [0, 14] }]);
  });
});
