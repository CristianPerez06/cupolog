import { describe, expect, it } from "vitest";
import { estadoTramo, indiceLluvia } from "@/lib/transitabilidad";

describe("indiceLluvia", () => {
  it("[10, 20, 30] da 45,5", () => {
    expect(indiceLluvia([10, 20, 30])).toBeCloseTo(45.5);
  });

  it("la tormenta de agosto [2.3, 86.1, 11.8] da unos 64,3", () => {
    expect(indiceLluvia([2.3, 86.1, 11.8])).toBeCloseTo(64.3, 1);
  });
});

describe("estadoTramo", () => {
  // [0, 0, 30] da índice 30.
  const treinta = [0, 0, 30] as const;
  const seco = [0, 0, 0] as const;

  it("tierra con índice 30 da rojo", () => {
    expect(estadoTramo("tierra", [...treinta])).toBe("rojo");
  });

  it("consolidado con índice 30 da amarillo", () => {
    expect(estadoTramo("consolidado", [...treinta])).toBe("amarillo");
  });

  it("pavimento siempre es verde", () => {
    expect(estadoTramo("pavimento", [0, 0, 1000])).toBe("verde");
  });

  it("los umbrales son inclusivos", () => {
    expect(estadoTramo("tierra", [0, 0, 10])).toBe("amarillo");
    expect(estadoTramo("tierra", [0, 0, 9.9])).toBe("verde");
    expect(estadoTramo("consolidado", [0, 0, 50])).toBe("rojo");
  });

  it("pin cortado en día seco da rojo", () => {
    expect(estadoTramo("tierra", [...seco], "cortado")).toBe("rojo");
  });

  it("pin barro sobre rojo sigue rojo, y sube un verde a amarillo", () => {
    expect(estadoTramo("tierra", [...treinta], "barro")).toBe("rojo");
    expect(estadoTramo("pavimento", [...seco], "barro")).toBe("amarillo");
  });
});
