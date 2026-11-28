import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 48 horas desde hoy (fecha falsa 2026-11-28, hora de Argentina): 1 mm por hora el
// día 1 en el control y 2 mm en el miembro 1, nada después.
function ensamble() {
  const time = Array.from({ length: 7 * 24 }, (_, h) => {
    const d = new Date(Date.UTC(2026, 10, 28 + Math.floor(h / 24), h % 24));
    return d.toISOString().slice(0, 13) + ":00";
  });
  const control = time.map((t) => (t.startsWith("2026-11-28") ? 1 : 0));
  const miembro = time.map((t) => (t.startsWith("2026-11-28") ? 2 : 0));
  return Response.json(Array.from({ length: 25 }, () => ({
    hourly: { time, precipitation: control, precipitation_member01: miembro },
  })));
}
const lluviaDeHoy = () => Response.json(Array.from({ length: 25 }, () => ({ daily: { precipitation_sum: [3, 4, 0] } })));
const deterministico = () =>
  Response.json(Array.from({ length: 25 }, () => ({ daily: { precipitation_sum: [3, 4, 5, 0, 0, 0, 0, 0, 9] } })));

/** fetch falso que responde según la URL. */
function fetchCon(respuestas: { ensamble?: () => Response; deterministico?: () => Response }) {
  return vi.fn(async (url: string) => {
    if (url.includes("ensemble-api")) {
      if (!respuestas.ensamble) throw new Error("timeout");
      return respuestas.ensamble();
    }
    if (url.includes("forecast_days=1")) return lluviaDeHoy();
    if (!respuestas.deterministico) throw new Error("timeout");
    return respuestas.deterministico();
  });
}

// Cada test importa los módulos de cero para no arrastrar lo guardado.
async function cargar() {
  vi.resetModules();
  return import("@/lib/server/pronostico");
}

describe("pronostico vivo", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-28T15:00:00Z"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("suma la lluvia por día, toma los días pasados de la lluvia de hoy y guarda una hora", async () => {
    const fetchFalso = fetchCon({ ensamble });
    vi.stubGlobal("fetch", fetchFalso);
    const { pronostico } = await cargar();

    const p = await pronostico("vivo");
    expect(p.fuente).toBe("ensamble");
    expect(p.escenarios).toBe(2);
    expect(p.fecha).toBe("2026-11-28");
    expect(p.dias).toHaveLength(9);
    expect(p.dias[2]).toBe("2026-11-28");
    expect(p.celdas.r2c2).toEqual([
      [3, 4, 24, 0, 0, 0, 0, 0, 0],
      [3, 4, 48, 0, 0, 0, 0, 0, 0],
    ]);

    const pedidosEnsamble = () => fetchFalso.mock.calls.filter(([u]) => u.includes("ensemble-api")).length;
    vi.advanceTimersByTime(59 * 60 * 1000);
    await pronostico("vivo");
    expect(pedidosEnsamble()).toBe(1);
    vi.advanceTimersByTime(2 * 60 * 1000);
    await pronostico("vivo");
    expect(pedidosEnsamble()).toBe(2);
  });

  it("los pedidos simultáneos comparten la consulta", async () => {
    const fetchFalso = fetchCon({ ensamble });
    vi.stubGlobal("fetch", fetchFalso);
    const { pronostico } = await cargar();
    await Promise.all([pronostico("vivo"), pronostico("vivo"), pronostico("vivo")]);
    expect(fetchFalso.mock.calls.filter(([u]) => u.includes("ensemble-api"))).toHaveLength(1);
  });

  it("si falla el ensamble, usa el determinístico como un solo escenario", async () => {
    vi.stubGlobal("fetch", fetchCon({ deterministico }));
    const { pronostico } = await cargar();
    const p = await pronostico("vivo");
    expect(p.fuente).toBe("sin-ensamble");
    expect(p.escenarios).toBe(1);
    expect(p.celdas.r0c0).toEqual([[3, 4, 5, 0, 0, 0, 0, 0, 9]]);
  });

  it("si falla todo, devuelve uno seco", async () => {
    vi.stubGlobal("fetch", fetchCon({}));
    const { pronostico } = await cargar();
    const p = await pronostico("vivo");
    expect(p.fuente).toBe("sin-ensamble");
    expect(p.celdas.r4c4).toEqual([[0, 0, 0, 0, 0, 0, 0, 0, 0]]);
  });
});

describe("pronostico demo", () => {
  it("lee el escenario congelado: 9 días, 30 escenarios y el control real", async () => {
    const { pronostico, FECHA_DEMO } = await cargar();
    const p = await pronostico("demo");
    expect(p.fecha).toBe(FECHA_DEMO);
    expect(p.fuente).toBe("congelado");
    expect(p.dias).toHaveLength(9);
    expect(p.dias[2]).toBe(FECHA_DEMO);
    expect(Object.keys(p.celdas)).toHaveLength(25);
    for (const series of Object.values(p.celdas)) {
      expect(series).toHaveLength(p.escenarios);
      for (const s of series) {
        expect(s).toHaveLength(9);
        expect(s.slice(0, 2)).toEqual(series[0].slice(0, 2));
      }
    }
    // La tormenta del 19/08/2025 (día 3) en el control.
    expect(p.celdas.r2c2[0][4]).toBeGreaterThan(50);
  });
});

describe("esModoCorredor", () => {
  it("acepta demo y vivo", async () => {
    const { esModoCorredor } = await cargar();
    expect(esModoCorredor("demo") && esModoCorredor("vivo")).toBe(true);
    expect(esModoCorredor("otro")).toBe(false);
  });
});
