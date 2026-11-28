import { describe, expect, it } from "vitest";
import { fArs, fKm, fMas, fMin, fMm } from "@/lib/cliente/formato";

describe("formato es-AR", () => {
  it("75 min da 1 h 15 min", () => {
    expect(fMin(75)).toBe("1 h 15 min");
    expect(fMin(45)).toBe("45 min");
    expect(fMin(120)).toBe("2 h");
  });

  it("5,8 da 5,8 km", () => {
    expect(fKm(5.8)).toBe("5,8 km");
    expect(fKm(1234.56)).toBe("1.234,6 km");
  });

  it("los desvíos llevan signo, con menos tipográfico", () => {
    expect(fMas(-3)).toBe("−3 min");
    expect(fMas(12)).toBe("+12 min");
    expect(fMas(75)).toBe("+1 h 15 min");
  });

  it("mm enteros y pesos sin decimales", () => {
    expect(fMm(59.4)).toBe("59 mm");
    expect(fArs(1250000.4).replace(/\s/g, " ")).toBe("$ 1.250.000");
  });
});

describe("fFechaHora", () => {
  it("da dd/mm hh:mm en hora de Argentina", async () => {
    const { fFechaHora } = await import("@/lib/cliente/formato");
    expect(fFechaHora("2026-11-28T16:37:33.204Z")).toBe("28/11 13:37");
  });
});
