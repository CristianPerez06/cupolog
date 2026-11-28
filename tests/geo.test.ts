import { describe, expect, it } from "vitest";
import { aLngLat, aXY, bboxDe, distanciaALineaM, distanciaM } from "@/lib/geo";

describe("geo", () => {
  it("0,01° de latitud son unos 1.113 m", () => {
    expect(distanciaM([-60.875, -32.78], [-60.875, -32.77])).toBeCloseTo(1113, 0);
  });

  it("aLngLat deshace aXY", () => {
    const [lng, lat] = aLngLat(aXY(-60.875, -32.775));
    expect(lng).toBeCloseTo(-60.875, 9);
    expect(lat).toBeCloseTo(-32.775, 9);
  });

  it("bboxDe da [oeste, sur, este, norte]", () => {
    expect(bboxDe([[-60.9, -32.7], [-60.8, -32.8], [-60.85, -32.75]])).toEqual([-60.9, -32.8, -60.8, -32.7]);
  });

  it("distancia a una línea es la del segmento más cercano", () => {
    const linea: [number, number][] = [[-60.9, -32.78], [-60.8, -32.78]];
    expect(distanciaALineaM([-60.85, -32.7798], linea)).toBeCloseTo(22.3, 0);
    expect(distanciaALineaM([-60.79, -32.78], linea)).toBeCloseTo(936, -1);
  });
});
