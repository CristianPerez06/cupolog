import { describe, expect, it } from "vitest";
import { celdasGrilla, COLUMNAS, FILAS, PASO } from "@/lib/grilla";
import * as original from "../scripts/grilla.mjs";

describe("celdasGrilla", () => {
  it("da 25 celdas con r2c2 en el centro", () => {
    const celdas = celdasGrilla();
    expect(celdas).toHaveLength(25);
    expect(celdas.find((c) => c.id === "r2c2")).toMatchObject({ lat: -32.775, lon: -60.875 });
  });

  it("es igual a la grilla de scripts/grilla.mjs", () => {
    expect([FILAS, COLUMNAS, PASO]).toEqual([original.FILAS, original.COLUMNAS, original.PASO]);
    expect(celdasGrilla()).toEqual(original.celdas());
  });
});

describe("celdaDe", () => {
  it("es igual a la de scripts/grilla.mjs", async () => {
    const { celdaDe } = await import("@/lib/grilla");
    for (const [lon, lat] of [[-60.875, -32.775], [-61.2, -32.4], [-60.7, -33.1], [-60.93, -32.62]]) {
      expect(celdaDe(lon, lat)).toBe(original.celdaDe(lon, lat));
    }
  });
});
