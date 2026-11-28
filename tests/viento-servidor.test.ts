import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const horas = Array.from({ length: 48 }, (_, i) => `2026-11-28T${String(i % 24).padStart(2, "0")}:00`);
const pronostico = () =>
  Response.json(
    Array.from({ length: 25 }, () => ({
      hourly: { time: horas, wind_gusts_10m: horas.map(() => 50.04), wind_speed_10m: horas.map(() => 20), wind_direction_10m: horas.map(() => 270.4) },
    })),
  );

async function cargar() {
  vi.resetModules();
  return import("@/lib/server/viento");
}

describe("vientoDe", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("guarda el viento de hoy una hora", async () => {
    const fetchFalso = vi.fn().mockImplementation(async () => pronostico());
    vi.stubGlobal("fetch", fetchFalso);
    const { vientoDe } = await cargar();
    const v = await vientoDe("hoy");
    expect(v?.horas).toHaveLength(48);
    expect(v?.celdas.r2c2.raf[0]).toBe(50);
    expect(v?.celdas.r2c2.dir[0]).toBe(270);
    vi.advanceTimersByTime(59 * 60 * 1000);
    await vientoDe("hoy");
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it("si Open-Meteo falla: el último guardado, o null si no hay", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    const { vientoDe } = await cargar();
    expect(await vientoDe("hoy")).toBeNull();

    vi.stubGlobal("fetch", vi.fn().mockImplementationOnce(async () => pronostico()).mockResolvedValue(new Response("", { status: 503 })));
    const segundo = await cargar();
    await segundo.vientoDe("hoy");
    vi.advanceTimersByTime(61 * 60 * 1000);
    expect((await segundo.vientoDe("hoy"))?.horas).toHaveLength(48);
  });

  it("la tormenta de agosto trae 24 horas de las 25 celdas", async () => {
    const { vientoDe } = await cargar();
    const v = await vientoDe("2025-08-20");
    expect(Object.keys(v!.celdas)).toHaveLength(25);
    expect(Object.values(v!.celdas).every((c) => c.raf.length === 24)).toBe(true);
  });
});
