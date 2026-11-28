import { describe, expect, it } from "vitest";
import { decodificar } from "@/lib/polyline";

describe("decodificar", () => {
  it("decodifica el ejemplo de Google (precisión 5)", () => {
    expect(decodificar("_p~iF~ps|U_ulLnnqC_mqNvxq`@", 5)).toEqual([
      [-120.2, 38.5],
      [-120.95, 40.7],
      [-126.453, 43.252],
    ]);
  });

  it("con precisión 6 (la de Valhalla) da los mismos dígitos corridos un lugar", () => {
    expect(decodificar("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
      [-12.02, 3.85],
      [-12.095, 4.07],
      [-12.6453, 4.3252],
    ]);
  });

  it("una cadena vacía no tiene puntos", () => {
    expect(decodificar("")).toEqual([]);
  });
});
