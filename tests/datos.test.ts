import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pronostico = (lluvias: number[]) =>
  Response.json(Array.from({ length: 25 }, () => ({ daily: { precipitation_sum: lluvias } })));

// Cada test importa el módulo de cero para no arrastrar la lluvia guardada.
async function cargar() {
  vi.resetModules();
  return import("@/lib/server/datos");
}

describe("lluviaDeHoy", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("redondea a un decimal y guarda una hora en memoria", async () => {
    const fetchFalso = vi.fn().mockImplementation(async () => pronostico([1.24, 0, 12.36]));
    vi.stubGlobal("fetch", fetchFalso);
    const { lluviaDeHoy } = await cargar();

    const primera = await lluviaDeHoy();
    expect(Object.keys(primera.celdas)).toHaveLength(25);
    expect(primera.celdas.r2c2).toEqual([1.2, 0, 12.4]);

    vi.advanceTimersByTime(59 * 60 * 1000);
    await lluviaDeHoy();
    expect(fetchFalso).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2 * 60 * 1000);
    await lluviaDeHoy();
    expect(fetchFalso).toHaveBeenCalledTimes(2);
  });

  it("sin respuesta y sin lluvia guardada, devuelve un archivo sin celdas", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    const { lluviaDeHoy } = await cargar();
    const archivo = await lluviaDeHoy();
    expect(archivo.celdas).toEqual({});
    expect(archivo.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("si Open-Meteo falla después, devuelve la última lluvia guardada", async () => {
    const fetchFalso = vi
      .fn()
      .mockImplementationOnce(async () => pronostico([0, 5, 10]))
      .mockResolvedValue(new Response("", { status: 503 }));
    vi.stubGlobal("fetch", fetchFalso);
    const { lluviaDeHoy } = await cargar();

    await lluviaDeHoy();
    vi.advanceTimersByTime(61 * 60 * 1000);
    const archivo = await lluviaDeHoy();
    expect(fetchFalso).toHaveBeenCalledTimes(2);
    expect(archivo.celdas.r0c0).toEqual([0, 5, 10]);
  });
});

describe("esEscenario", () => {
  it("acepta solo los tres escenarios", async () => {
    const { esEscenario } = await cargar();
    expect(["hoy", "2025-08-20", "2025-05-19"].every(esEscenario)).toBe(true);
    expect(esEscenario("2024-01-01")).toBe(false);
    expect(esEscenario(undefined)).toBe(false);
  });
});
