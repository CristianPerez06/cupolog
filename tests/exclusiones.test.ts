import { describe, expect, it } from "vitest";
import { anillos, excluir, LADO_CORTE_M, LADO_PIN_M, MAX_CORTES, perimetroKm, type Corte } from "@/lib/exclusiones";
import { distanciaM, triangulo } from "@/lib/geo";

const rojo = (i: number): Corte => ({ centro: [-60.9 + i * 0.001, -32.78], ladoM: LADO_CORTE_M, tramoId: i, motivo: "rojo" });
const pin = (i: number): Corte => ({ centro: [-60.8, -32.7 - i * 0.001], ladoM: LADO_PIN_M, tramoId: null, motivo: "pin" });

describe("excluir", () => {
  it("60 cortes rojos y 3 pins dan 50 puntos y 13 triángulos, con los pins primero", () => {
    const cortes = [...Array.from({ length: 60 }, (_, i) => rojo(i)), pin(0), pin(1), pin(2)];
    const { puntosExcluidos, exclusiones } = excluir(cortes);
    expect(puntosExcluidos).toHaveLength(50);
    expect(puntosExcluidos![0]).toEqual(rojo(0).centro);
    expect(exclusiones).toHaveLength(13);
    expect(exclusiones!.slice(0, 3)).toEqual([pin(0), pin(1), pin(2)].map((p) => triangulo(p.centro, LADO_PIN_M)));
    expect(exclusiones![3]).toEqual(triangulo(rojo(50).centro, LADO_CORTE_M));
  });

  it("nunca pasa de 75 cortes ni de 100 vértices", () => {
    const cortes = [...Array.from({ length: 90 }, (_, i) => rojo(i)), ...Array.from({ length: 10 }, (_, i) => pin(i))];
    const { puntosExcluidos, exclusiones } = excluir(cortes);
    expect(puntosExcluidos!.length + exclusiones!.length).toBe(MAX_CORTES);
    expect(exclusiones!.reduce((n, a) => n + a.length + 1, 0)).toBeLessThanOrEqual(100);
    expect(anillos(cortes)).toEqual(exclusiones);
  });

  it("perímetro de todos los cortes, contados como triángulos", () => {
    expect(perimetroKm([rojo(0), pin(0)])).toBeCloseTo(0.27);
  });
});

describe("triangulo", () => {
  it("es un anillo abierto de 3 vértices con el lado pedido", () => {
    const t = triangulo([-60.875, -32.775], 30);
    expect(t).toHaveLength(3);
    expect(distanciaM(t[0], t[1])).toBeCloseTo(30, 0);
    expect(distanciaM(t[1], t[2])).toBeCloseTo(30, 0);
  });
});
