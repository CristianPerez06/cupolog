import { describe, expect, it } from "vitest";
import { desvio, estadoCarga, MOTIVOS, ordenarCargas } from "@/lib/flete";

describe("desvio", () => {
  it("10 + 20 + 40 − 60 da 10", () => {
    expect(desvio(10, 20, 40, 60)).toBe(10);
  });

  it("si falta un tiempo, null", () => {
    expect(desvio(10, null, 40, 60)).toBeNull();
    expect(desvio(10, 20, 40, undefined)).toBeNull();
  });
});

describe("estadoCarga", () => {
  it("base 4 y hoy 14 da retirable (tope de 15 por el piso de 10)", () => {
    expect(estadoCarga({ desvioBase: 4, desvioHoy: 14, accesoRojoKm: 0 }).estado).toBe("retirable");
    expect(estadoCarga({ desvioBase: 4, desvioHoy: 16, accesoRojoKm: 0 })).toEqual({ estado: "demora", motivo: MOTIVOS.demora });
  });

  it("un acceso de 0,4 km de rojo da cortado aunque haya camino", () => {
    expect(estadoCarga({ desvioBase: 5, desvioHoy: 5, accesoRojoKm: 0.4 })).toEqual({ estado: "cortado", motivo: MOTIVOS.accesoCortado });
  });

  it("un desvío faltante da cortado", () => {
    expect(estadoCarga({ desvioBase: 5, desvioHoy: null, accesoRojoKm: 0 })).toEqual({ estado: "cortado", motivo: MOTIVOS.sinCamino });
    expect(estadoCarga({ desvioBase: null, desvioHoy: 5, accesoRojoKm: 0 }).estado).toBe("cortado");
  });
});

describe("ordenarCargas", () => {
  it("retirables, con demora y cortadas, cada grupo por desvío", () => {
    const c = (id: string, estado: "retirable" | "demora" | "cortado", desvioHoy: number | null, desvioBase: number | null = desvioHoy) => ({ id, estado, desvioHoy, desvioBase });
    const orden = ordenarCargas([c("a", "cortado", null, 3), c("b", "demora", 40), c("c", "retirable", 20), c("d", "retirable", 5), c("e", "cortado", 1)]);
    expect(orden.map((x) => x.id)).toEqual(["d", "c", "b", "e", "a"]);
  });
});
