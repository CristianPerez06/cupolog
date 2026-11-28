import { describe, expect, it } from "vitest";
import { aLngLat, aXY, type LngLat } from "@/lib/geo";
import type { ArchivoViento } from "@/lib/tipos";
import { cruzado, evaluarPiernas, nivelDe, puntoCardinal, rumbo, type PiernaViento } from "@/lib/viento";

// Todo dentro de la celda r2c2 (centro -60,875, -32,775).
const [X0, Y0] = aXY(-60.875, -32.775);
const p = (x: number, y: number): LngLat => aLngLat([X0 + x, Y0 + y]);
/** Una línea recta hacia el norte de `m` metros, en tramos de 100 m. */
const alNorte = (m: number): LngLat[] => Array.from({ length: m / 100 + 1 }, (_, i) => p(0, i * 100));

/** Viento igual en todas las celdas: ráfaga y dirección por hora. */
function viento(raf: number[], dir: number[]): ArchivoViento {
  const celdas: ArchivoViento["celdas"] = {};
  for (let f = 0; f < 5; f++) for (let c = 0; c < 5; c++) celdas[`r${f}c${c}`] = { raf, vel: raf.map((x) => x / 2), dir };
  return { fecha: "2025-08-20", horas: raf.map((_, i) => `2025-08-20T${String(i).padStart(2, "0")}:00`), celdas };
}

describe("cruzado", () => {
  it("de frente: un segmento hacia el sur con viento del sur da 0", () => {
    expect(cruzado(90, 180, 180)).toBeCloseTo(0);
  });

  it("de costado: un segmento hacia el norte con viento del oeste da el 100 %", () => {
    expect(cruzado(70, 270, 0)).toBeCloseTo(70);
  });

  it("el rumbo sale de las coordenadas", () => {
    expect(rumbo(p(0, 0), p(0, 100))).toBeCloseTo(0);
    expect(rumbo(p(0, 0), p(100, 0))).toBeCloseTo(90);
  });
});

describe("evaluarPiernas", () => {
  const norte: PiernaViento = { linea: alNorte(1000), minutos: 10, vacio: false };

  it("cargado con 65 km/h cruzados da aviso", () => {
    const a = evaluarPiernas([norte], viento(Array(24).fill(65), Array(24).fill(270)), 14);
    expect(a.nivel).toBe("aviso");
    expect(a.cruzadoMaxKmh).toBeCloseTo(65);
    expect(a.hora).toBe(14);
    expect(a.direccion).toBe(270);
    expect(a.kmAviso).toBeCloseTo(1);
  });

  it("vacío con 65 km/h cruzados da peligro", () => {
    expect(evaluarPiernas([{ ...norte, vacio: true }], viento(Array(24).fill(65), Array(24).fill(270)), 14).nivel).toBe("peligro");
  });

  it("40 km/h da ninguno", () => {
    expect(evaluarPiernas([norte], viento(Array(24).fill(40), Array(24).fill(270)), 14).nivel).toBe("ninguno");
  });

  it("desde 80 km/h es peligro aunque vaya cargado", () => {
    expect(evaluarPiernas([norte], viento(Array(24).fill(82), Array(24).fill(270)), 14).nivel).toBe("peligro");
  });

  it("un viaje que sale 13:40 y dura 40 min usa las 13 h y las 14 h", () => {
    // A las 13 h, ráfaga cruzada de 65; a las 14 h, de 85.
    const raf = Array(24).fill(10);
    raf[13] = 65;
    raf[14] = 85;
    const v = viento(raf, Array(24).fill(270));
    const pierna: PiernaViento = { linea: alNorte(4000), minutos: 40, vacio: false };
    const a = evaluarPiernas([pierna], v, 13 + 40 / 60);
    expect(a.nivel).toBe("peligro");
    expect(a.hora).toBe(14);
    expect(a.kmPeligro).toBeCloseTo(2, 0); // la mitad final
    expect(a.kmAviso).toBeCloseTo(2, 0); // la primera mitad, con el viento de las 13 h
  });

  it("en el flete indica la pierna del máximo y si va vacía", () => {
    const v = viento(Array(24).fill(65), Array(24).fill(270));
    const alEste = { linea: [p(0, 0), p(1000, 0)], minutos: 10 }; // viento del oeste de frente: 0 cruzado
    const a = evaluarPiernas(
      [{ ...alEste, vacio: true }, { ...alEste, vacio: false }, { linea: alNorte(1000), minutos: 10, vacio: true }],
      v,
      10,
    );
    expect(a).toMatchObject({ nivel: "peligro", pierna: 2, vacio: true });
  });

  it("si el máximo es en la pierna cargada y las vacías no pasan de 50, es aviso", () => {
    const raf = Array(24).fill(50);
    raf[10] = 65; // la pierna cargada pasa a las 10 h; las vacías antes (9 h) y después (11 h)
    const v = viento(raf, Array(24).fill(270));
    const tramo = (vacio: boolean): PiernaViento => ({ linea: alNorte(1000), minutos: 60, vacio });
    expect(evaluarPiernas([tramo(true), tramo(false), tramo(true)], v, 9).nivel).toBe("aviso");
  });
});

describe("próxima ventana", () => {
  const vacia: PiernaViento = { linea: alNorte(1000), minutos: 10, vacio: true };

  it("si el viento afloja a las 18 h, la ventana es las 18 h", () => {
    const raf = Array(24).fill(70);
    for (let h = 18; h < 24; h++) raf[h] = 50;
    const a = evaluarPiernas([vacia], viento(raf, Array(24).fill(270)), 14);
    expect(a.nivel).toBe("peligro");
    expect(a.ventana).toBe(18);
  });

  it("con viento fuerte todo el día no hay ventana", () => {
    expect(evaluarPiernas([vacia], viento(Array(24).fill(70), Array(24).fill(270)), 14).ventana).toBeNull();
  });

  it("sin alerta no se busca ventana", () => {
    expect(evaluarPiernas([vacia], viento(Array(24).fill(30), Array(24).fill(270)), 14).ventana).toBeNull();
  });
});

describe("sin datos de viento", () => {
  it("devuelve hayDatos false en lugar de nivel ninguno a secas", () => {
    const a = evaluarPiernas([{ linea: alNorte(1000), minutos: 10, vacio: false }], null, 14);
    expect(a.hayDatos).toBe(false);
  });
});

describe("nivelDe y puntoCardinal", () => {
  it("umbrales 60 y 80", () => {
    expect([nivelDe(59, false), nivelDe(60, false), nivelDe(80, false), nivelDe(60, true)]).toEqual(["ninguno", "aviso", "peligro", "peligro"]);
  });

  it("207° es SO", () => {
    expect(puntoCardinal(207)).toBe("SO");
    expect(puntoCardinal(-10)).toBe("N");
  });
});
