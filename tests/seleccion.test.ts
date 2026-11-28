import { describe, expect, it } from "vitest";
import { primerDiaConCupos, tieneCupos } from "@/components/corredor/seleccion";
import { sugerir, UMBRAL, type DiaPlan } from "@/lib/sugerencias";
import type { Lote, Solicitud } from "@/lib/tipos-corredor";

/** Una solicitud con solo lo que miran los helpers: ventana y cupos por día. */
const con = (dias: (number | null)[]) => ({
  dias: dias.map((c, i) => ({ dia: i + 1, enVentana: c != null, cupos: c ?? 0 }) as DiaPlan),
});

describe("primer día con cupos", () => {
  it("es el primer día de la ventana si tiene cupos", () => {
    expect(primerDiaConCupos(con([3, 0, 2, null, null, null, null]))).toBe(1);
  });

  it("saltea los días de la ventana en 0", () => {
    expect(primerDiaConCupos(con([0, 0, 4, 1, 0, 0, 0]))).toBe(3);
  });

  it("ignora los días fuera de la ventana", () => {
    const r = con([null, 10, 0, 0, 0, 0, 0]);
    r.dias[0].cupos = 5; // fuera de ventana: no cuenta aunque tenga cupos
    expect(primerDiaConCupos(r)).toBe(2);
    expect(tieneCupos(r, 1)).toBe(false);
  });

  it("es null si la solicitud no tiene cupos en ningún día", () => {
    const r = con([0, 0, 0, 0, null, null, null]);
    expect(primerDiaConCupos(r)).toBeNull();
    expect(tieneCupos(r, 1)).toBe(false);
    expect(tieneCupos(r, null)).toBe(false);
  });
});

describe("tiene cupos con ediciones", () => {
  // Día 1 = domingo 17/08/2025.
  const fecha = (dia: number) => `2025-08-${String(16 + dia).padStart(2, "0")}`;
  const lote = (id: string): Lote => ({
    id, productor: `Productor ${id} (ejemplo)`, lat: -32.8, lon: -60.9, grano: "soja",
    toneladas: 60, humedad: 13, confirmado: true,
  });
  const solicitud: Solicitud = {
    id: "s", destinoId: "puerto", exportador: "Exportadora (ejemplo)", grano: "soja",
    toneladas: 90, desde: fecha(1), hasta: fecha(3),
  };
  const plan = (ediciones = {}) => sugerir({
    fecha: fecha(1), solicitudes: [solicitud], lotes: [lote("a"), lote("b")], asignaciones: [],
    tablas: {
      puerto: {
        destinoId: "puerto", fecha: fecha(1), dias: Array.from({ length: 7 }, (_, i) => fecha(i + 1)), escenarios: 30,
        fuente: "congelado", toleranciaM: 300, corridas: 1,
        lotes: ["a", "b"].map((id, k) => ({
          id, celda: k ? "r3c3" : "r1c1", enRed: true,
          dias: Array.from({ length: 7 }, (_, i) => ({ dia: i + 1, fecha: fecha(i + 1), prob: 1, barroM: 0, largoM: 20_000, minutos: 45 })),
        })),
      },
    },
    historial: [], humedadBase: { soja: 13.5, maiz: 14.5, trigo: 14, sorgo: 15 }, clima: {}, umbral: UMBRAL, ediciones,
  })[0];

  it("sacarle todos los cupos al día no lo deshabilita", () => {
    const sin = plan();
    expect(primerDiaConCupos(sin)).toBe(1);
    const editado = plan({ s: { 1: {} } });
    expect(editado.dias[0].ranking.some((f) => f.cupos > 0)).toBe(false);
    expect(tieneCupos(editado, 1)).toBe(true);
    expect(primerDiaConCupos(editado)).toBe(1);
  });
});
