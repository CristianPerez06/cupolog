import { describe, expect, it } from "vitest";
import { aTramos, estados, kmPorEstado, tramosConPin, type CaminosGeoJSON } from "@/lib/caminos";
import type { Clase, Pin } from "@/lib/tipos";

// Dos tramos de ejemplo de este a oeste, en lat −32,78 y −32,79 (~1,1 km entre sí).
function red(clases: Clase[] = ["tierra", "tierra"]): CaminosGeoJSON {
  return {
    type: "FeatureCollection",
    features: clases.map((clase, id) => ({
      properties: {
        id, osm_id: 1000 + id, highway: "track", surface: null, nombre: `Camino ${id} (ejemplo)`,
        clase, camion: true, celda: id === 0 ? "r2c2" : "r2c3", km: 9.4,
      },
      geometry: { type: "LineString", coordinates: [[-60.9, -32.78 - id * 0.01], [-60.8, -32.78 - id * 0.01]] },
    })),
  };
}

const pin = (tipo: Pin["tipo"], lat: number, lon = -60.85): Pin => ({
  id: `${tipo}-${lat}`, lat, lon, tipo, nota: null, creado_en: "2026-11-28T12:00:00Z",
});

describe("aTramos", () => {
  it("calcula el bbox de cada tramo", () => {
    expect(aTramos(red())[1].bbox).toEqual([-60.9, -32.79, -60.8, -32.79]);
  });
});

describe("tramosConPin", () => {
  const tramos = aTramos(red());

  it("asigna el pin al tramo más cercano a 50 m o menos", () => {
    // 0,00018° de latitud son unos 20 m.
    expect(tramosConPin(tramos, [pin("cortado", -32.78018)])).toEqual(new Map([[0, "cortado"]]));
  });

  it("un pin a más de 50 m no cambia nada", () => {
    expect(tramosConPin(tramos, [pin("cortado", -32.7855)]).size).toBe(0);
    expect(tramosConPin(tramos, [pin("cortado", -32.78, -60.75)]).size).toBe(0);
  });

  it("cortado gana sobre barro, en cualquier orden", () => {
    const a = tramosConPin(tramos, [pin("barro", -32.78), pin("cortado", -32.7801)]);
    const b = tramosConPin(tramos, [pin("cortado", -32.7801), pin("barro", -32.78)]);
    expect(a.get(0)).toBe("cortado");
    expect(b.get(0)).toBe("cortado");
  });
});

describe("estados", () => {
  const tramos = aTramos(red());

  it("una celda sin datos se evalúa seca", () => {
    expect(estados(tramos, { fecha: "2026-11-28", celdas: { r2c2: [0, 0, 30] } })).toEqual(["rojo", "verde"]);
  });

  it("un pin cortado en día seco pone el tramo en rojo", () => {
    expect(estados(tramos, { fecha: "2026-11-28", celdas: {} }, [pin("cortado", -32.79018)])).toEqual(["verde", "rojo"]);
  });

  it("un pin lejos no cambia ningún estado", () => {
    expect(estados(tramos, { fecha: "2026-11-28", celdas: {} }, [pin("cortado", -32.7855)])).toEqual(["verde", "verde"]);
  });
});

describe("kmPorEstado", () => {
  it("suma solo los no pavimentados", () => {
    const tramos = aTramos(red(["tierra", "pavimento"]));
    const e = estados(tramos, { fecha: "x", celdas: { r2c2: [0, 0, 30], r2c3: [0, 0, 30] } });
    expect(kmPorEstado(tramos, e)).toEqual({ verde: 0, amarillo: 0, rojo: 9.4 });
  });
});
