import { afterEach, describe, expect, it, vi } from "vitest";
import type { LngLat } from "@/lib/geo";

const A: LngLat = [-60.9, -32.7];
const B: LngLat = [-60.8, -32.8];

// "_p~iF~ps|U" es un punto; alcanza para una ruta de ejemplo.
const rutaOk = { trip: { status: 0, summary: { length: 12.3456, time: 900 }, legs: [{ shape: "_p~iF~ps|U_ulLnnqC", summary: { length: 12.3456, time: 900 } }] } };

async function cliente() {
  vi.resetModules();
  return import("@/lib/server/valhalla-cliente");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("valhalla-cliente", () => {
  it("manda X-Client-Id y User-Agent, y repetir la ruta sale de memoria", async () => {
    const fetchFalso = vi.fn().mockImplementation(async () => Response.json(rutaOk));
    vi.stubGlobal("fetch", fetchFalso);
    const { ruta, estadisticas } = await cliente();

    const r = await ruta([A, B]);
    expect(r).toMatchObject({ tipo: "ok", valor: { km: 12.3456, minutos: 15 } });
    const [url, init] = fetchFalso.mock.calls[0];
    expect(url).toBe("https://valhalla1.openstreetmap.de/route");
    expect(init.headers["X-Client-Id"]).toBe("transitar-demo");
    expect(init.headers["User-Agent"]).toBe("transitar-demo/0.1");

    await ruta([A, B]);
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(estadisticas).toEqual({ enVivo: 1, respaldo: 0, memoria: 1, errores: 0 });
  });

  it("dos pedidos nuevos simultáneos salen separados por al menos 1,1 s", async () => {
    const horas: number[] = [];
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => {
      horas.push(Date.now());
      return Response.json(rutaOk);
    }));
    const { ruta } = await cliente();
    await Promise.all([ruta([A, B]), ruta([B, A])]);
    expect(horas).toHaveLength(2);
    expect(horas[1] - horas[0]).toBeGreaterThanOrEqual(1100);
  });

  it("400 con 442 es sin camino; con 150 es error con el status y el cuerpo", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(Response.json({ error_code: 442, error: "No path could be found" }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({ error_code: 150, error: "Exceeded max locations" }, { status: 400 })));
    const { ruta, estadisticas } = await cliente();
    expect(await ruta([A, B])).toEqual({ tipo: "sin-camino" });
    const r = await ruta([B, A]);
    expect(r.tipo).toBe("error");
    expect(r.tipo === "error" && r.detalle).toMatch(/400.*150/);
    expect(estadisticas.errores).toBe(1);
  });

  it("los errores no se guardan: el segundo pedido vuelve a FOSSGIS", async () => {
    const fetchFalso = vi.fn().mockRejectedValueOnce(new TypeError("fetch failed")).mockResolvedValue(Response.json(rutaOk));
    vi.stubGlobal("fetch", fetchFalso);
    const { ruta } = await cliente();
    expect((await ruta([A, B])).tipo).toBe("error");
    expect((await ruta([A, B])).tipo).toBe("ok");
    expect(fetchFalso).toHaveBeenCalledTimes(2);
  });

  it("si se cancela mientras espera turno, no llega a FOSSGIS y lanza AbortError", async () => {
    const fetchFalso = vi.fn().mockImplementation(async () => Response.json(rutaOk));
    vi.stubGlobal("fetch", fetchFalso);
    const { ruta } = await cliente();
    await ruta([A, B]); // ocupa el turno: el próximo espera 1,1 s
    const control = new AbortController();
    const pendiente = ruta([B, A], {}, control.signal);
    setTimeout(() => control.abort(), 50);
    await expect(pendiente).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it("más de 10 puntos es error sin pedir nada", async () => {
    const fetchFalso = vi.fn();
    vi.stubGlobal("fetch", fetchFalso);
    const { ruta } = await cliente();
    const r = await ruta(Array.from({ length: 11 }, (_, i) => [-60.9 + i * 0.01, -32.7] as LngLat));
    expect(r.tipo).toBe("error");
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("la matriz de 14×14 se pide en bloques de hasta 10×10", async () => {
    const cuerpos: { sources: unknown[]; targets: unknown[] }[] = [];
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      const c = JSON.parse(String(init.body));
      cuerpos.push(c);
      return Response.json({ sources_to_targets: c.sources.map(() => c.targets.map(() => ({ time: 600 }))) });
    }));
    const { matriz } = await cliente();
    const puntos = Array.from({ length: 14 }, (_, i) => [-60.9 + i * 0.01, -32.7] as LngLat);
    const r = await matriz(puntos, puntos);
    expect(r.tipo).toBe("ok");
    expect(r.tipo === "ok" && r.valor.flat().every((m) => m === 10)).toBe(true);
    expect(cuerpos).toHaveLength(4);
    for (const c of cuerpos) expect(c.sources.length * c.targets.length).toBeLessThanOrEqual(100);
  }, 10_000);
});
