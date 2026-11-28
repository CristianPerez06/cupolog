import { afterEach, describe, expect, it, vi } from "vitest";
import { aFeatures, clase, descargar, pasaCamion } from "../scripts/caminos.mjs";

describe("clase", () => {
  it("track sin surface es tierra", () => {
    expect(clase("track", null)).toBe("tierra");
  });

  it("residential sin surface es pavimento", () => {
    expect(clase("residential", null)).toBe("pavimento");
  });

  it("secondary con gravel es consolidado", () => {
    expect(clase("secondary", "gravel")).toBe("consolidado");
  });

  it("ruta mayor sin surface o con surface raro es pavimento", () => {
    expect(clase("primary", null)).toBe("pavimento");
    expect(clase("motorway_link", "sand")).toBe("pavimento");
  });

  it("ruta mayor de tierra es tierra", () => {
    expect(clase("secondary", "dirt")).toBe("tierra");
    expect(clase("trunk", "unpaved")).toBe("tierra");
  });

  it("aplica los conjuntos de surface y el resto es tierra", () => {
    expect(clase("track", "concrete:plates")).toBe("pavimento");
    expect(clase("unclassified", "compacted")).toBe("consolidado");
    expect(clase("residential", "grass")).toBe("tierra");
    expect(clase("unclassified", null)).toBe("tierra");
  });
});

describe("pasaCamion", () => {
  it("hgv=discouraged no pasa", () => {
    expect(pasaCamion({ hgv: "discouraged" })).toBe(false);
  });

  it("maxweight=10 no pasa", () => {
    expect(pasaCamion({ maxweight: "10" })).toBe(false);
  });

  it("hgv=designated pasa aunque otras etiquetas restrinjan", () => {
    expect(pasaCamion({ hgv: "designated", access: "private", maxweight: "5" })).toBe(true);
  });

  it("access o motor_vehicle no o private no pasa", () => {
    expect(pasaCamion({ access: "private" })).toBe(false);
    expect(pasaCamion({ motor_vehicle: "no" })).toBe(false);
  });

  it("sin restricciones pasa", () => {
    expect(pasaCamion({ highway: "track", maxweight: "30" })).toBe(true);
  });
});

describe("aFeatures", () => {
  it("arma el Feature con celda, km y coordenadas a 5 decimales", () => {
    const { features } = aFeatures({
      elements: [
        {
          type: "way",
          id: 123,
          tags: { highway: "track", name: "Camino (ejemplo)" },
          geometry: [
            { lat: -32.7750001, lon: -60.8800004 },
            { lat: -32.775, lon: -60.87 },
          ],
        },
      ],
    });
    expect(features).toHaveLength(1);
    const { properties, geometry } = features[0];
    expect(properties).toMatchObject({
      id: 0,
      osm_id: 123,
      highway: "track",
      surface: null,
      nombre: "Camino (ejemplo)",
      clase: "tierra",
      camion: true,
      celda: "r2c2",
    });
    expect(properties.km).toBeCloseTo(0.936, 2);
    expect(geometry.coordinates[0]).toEqual([-60.88, -32.775]);
  });
});

describe("descargar", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("prueba el siguiente mirror si el primero falla", async () => {
    const fetchFalso = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 502 }))
      .mockResolvedValueOnce(Response.json({ elements: [] }));
    vi.stubGlobal("fetch", fetchFalso);
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(descargar(["https://a.invalid", "https://b.invalid"])).resolves.toEqual({ elements: [] });
    expect(fetchFalso).toHaveBeenCalledTimes(2);
    expect(fetchFalso.mock.calls[0][1].headers["User-Agent"]).toMatch(/Transitar/);
  });

  it("falla si ningún mirror responde", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("sin red")));
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(descargar(["https://a.invalid"])).rejects.toThrow("Ningún mirror de Overpass respondió");
  });
});
