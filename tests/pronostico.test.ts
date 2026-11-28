import { describe, expect, it } from "vitest";
import { aTramos, estados, type CaminosGeoJSON } from "@/lib/caminos";
import {
  aplicarAjustes, archivoLluviaDelDia, archivoLluviaMediano, firmaPronostico, lluviasDelDia, medianaDelDia,
} from "@/lib/pronostico";
import { estadoTramo } from "@/lib/transitabilidad";
import type { ArchivoPronostico } from "@/lib/tipos";

const DIAS = ["2025-08-15", "2025-08-16", "2025-08-17", "2025-08-18", "2025-08-19", "2025-08-20", "2025-08-21", "2025-08-22", "2025-08-23"];

// Dos celdas y tres escenarios. Los 2 días pasados son iguales en todos.
function pronostico(): ArchivoPronostico {
  return {
    fecha: "2025-08-17",
    dias: DIAS,
    fuente: "congelado",
    escenarios: 3,
    celdas: {
      r2c2: [
        [5, 30, 0, 0, 12, 0, 0, 0, 0],
        [5, 30, 0, 4, 40, 0, 0, 0, 0],
        [5, 30, 0, 1, 2, 0, 0, 0, 0],
      ],
      r2c3: [
        [0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0],
      ],
    },
  };
}

describe("lluviasDelDia", () => {
  const serie = [5, 30, 0, 0, 12, 0, 0, 0, 0];

  it("el día 1 es [anteayer, ayer, hoy]", () => {
    expect(lluviasDelDia(serie, 1)).toEqual([5, 30, 0]);
  });

  it("el día 3 es la ventana que termina en el día 3", () => {
    expect(lluviasDelDia(serie, 3)).toEqual([0, 0, 12]);
  });

  it("rechaza días fuera del horizonte", () => {
    expect(() => lluviasDelDia(serie, 0)).toThrow(RangeError);
    expect(() => lluviasDelDia(serie, 8)).toThrow(RangeError);
  });
});

describe("archivoLluviaDelDia", () => {
  it("arma la ventana de cada celda con la fecha del día", () => {
    const archivo = archivoLluviaDelDia(pronostico(), 2, 1);
    expect(archivo.fecha).toBe("2025-08-18");
    expect(archivo.celdas.r2c2).toEqual([30, 0, 4]);
    expect(archivo.celdas.r2c3).toEqual([0, 0, 0]);
  });

  it("sirve para estados(): cada tramo queda como con estadoTramo() y su ventana", () => {
    const fc: CaminosGeoJSON = {
      type: "FeatureCollection",
      features: (["r2c2", "r2c3"] as const).map((celda, id) => ({
        properties: {
          id, osm_id: 2000 + id, highway: "track", surface: null, nombre: `Camino ${id} (ejemplo)`,
          clase: "tierra", camion: true, celda, km: 9.4,
        },
        geometry: { type: "LineString", coordinates: [[-60.9, -32.78 - id * 0.01], [-60.8, -32.78 - id * 0.01]] },
      })),
    };
    const archivo = archivoLluviaDelDia(pronostico(), 3, 1);
    const resultado = estados(aTramos(fc), archivo);
    expect(resultado).toEqual([
      estadoTramo("tierra", [0, 4, 40]),
      estadoTramo("tierra", [0, 0, 0]),
    ]);
    expect(resultado[0]).toBe("rojo");
    expect(resultado[1]).toBe("verde");
  });
});

describe("medianas", () => {
  it("medianaDelDia da la lluvia típica de una celda", () => {
    expect(medianaDelDia(pronostico(), "r2c2", 3)).toBe(12);
    expect(medianaDelDia(pronostico(), "r2c2", 2)).toBe(1);
    expect(medianaDelDia(pronostico(), "otra", 2)).toBe(0);
  });

  it("archivoLluviaMediano arma la ventana con la mediana de cada día", () => {
    const archivo = archivoLluviaMediano(pronostico(), 3);
    expect(archivo.fecha).toBe("2025-08-19");
    expect(archivo.celdas.r2c2).toEqual([0, 1, 12]);
  });
});

describe("aplicarAjustes", () => {
  it("suma lluvia al día en todas las celdas y escenarios, sin tocar el original", () => {
    const p = pronostico();
    const copia = structuredClone(p);
    const ajustado = aplicarAjustes(p, [{ dia: 3, mm: 30 }]);
    for (const id of Object.keys(p.celdas)) {
      p.celdas[id].forEach((serie, e) => {
        expect(ajustado.celdas[id][e][4]).toBeCloseTo(serie[4] + 30);
        expect(ajustado.celdas[id][e][3]).toBe(serie[3]);
      });
    }
    expect(p).toEqual(copia);
  });

  it("con celda, solo cambia esa celda", () => {
    const p = pronostico();
    const ajustado = aplicarAjustes(p, [{ dia: 1, mm: 10, celda: "r2c3" }]);
    expect(ajustado.celdas.r2c3[0][2]).toBe(10);
    expect(ajustado.celdas.r2c2).toBe(p.celdas.r2c2);
  });

  it("no deja valores negativos", () => {
    const ajustado = aplicarAjustes(pronostico(), [{ dia: 3, mm: -20 }]);
    expect(ajustado.celdas.r2c2.map((s) => s[4])).toEqual([0, 20, 0]);
    expect(ajustado.celdas.r2c3[0][4]).toBe(0);
  });

  it("con ajustes vacíos devuelve el mismo objeto", () => {
    const p = pronostico();
    expect(aplicarAjustes(p, [])).toBe(p);
  });
});

describe("firmaPronostico", () => {
  it("cambia con los números y no con la identidad", () => {
    const p = pronostico();
    expect(firmaPronostico(p)).toBe(firmaPronostico(structuredClone(p)));
    expect(firmaPronostico(p)).not.toBe(firmaPronostico(aplicarAjustes(p, [{ dia: 2, mm: 1 }])));
    expect(firmaPronostico(p).startsWith("2025-08-17|congelado|3|")).toBe(true);
  });
});
