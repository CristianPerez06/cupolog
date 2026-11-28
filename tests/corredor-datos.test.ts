import { describe, expect, it } from "vitest";
import {
  DESTINOS_CORREDOR, destinosCorredor, HISTORIAL, HUMEDAD_BASE, LOTES, lotesDisponibles, SOLICITUDES_BASE, solicitudesPara, TRANSPORTISTAS,
} from "@/data/corredor";
import { ACOPIOS } from "@/data/demo";
import { distanciaALineaM } from "@/lib/geo";
import { caminos } from "@/lib/server/datos";
import { FECHA_DEMO } from "@/lib/server/pronostico";
import { cupos, GRANOS, TN_CAMION } from "@/lib/tipos-corredor";

const ENGANCHE_MAX_M = 300;
const M_POR_GRADO = 111_320;

describe("lotes", () => {
  it("son 36, con ids únicos, y 4 sin confirmar que no aparecen como opción", () => {
    expect(LOTES).toHaveLength(36);
    expect(new Set(LOTES.map((l) => l.id)).size).toBe(36);
    expect(LOTES.filter((l) => !l.confirmado)).toHaveLength(4);
    expect(lotesDisponibles()).toHaveLength(32);
    expect(lotesDisponibles().every((l) => l.confirmado)).toBe(true);
  });

  it("tienen toneladas de 1 a 4 cupos, humedad de 11 a 18 % y un grano conocido", () => {
    for (const l of LOTES) {
      expect(Number.isInteger(cupos(l.toneladas))).toBe(true);
      expect(l.toneladas).toBeGreaterThanOrEqual(TN_CAMION);
      expect(l.toneladas).toBeLessThanOrEqual(4 * TN_CAMION);
      expect(l.humedad).toBeGreaterThanOrEqual(11);
      expect(l.humedad).toBeLessThanOrEqual(18);
      expect(GRANOS).toContain(l.grano);
    }
  });

  it(`enganchan a un tramo apto para camiones a menos de ${ENGANCHE_MAX_M} m de la red real`, async () => {
    const aptos = (await caminos()).filter((t) => t.props.camion);
    const margen = ENGANCHE_MAX_M / M_POR_GRADO;
    for (const l of LOTES) {
      let mejor = Infinity;
      for (const t of aptos) {
        const [o, s, e, n] = t.bbox;
        if (l.lon < o - margen || l.lon > e + margen || l.lat < s - margen || l.lat > n + margen) continue;
        mejor = Math.min(mejor, distanciaALineaM([l.lon, l.lat], t.coords));
      }
      expect(mejor, l.id).toBeLessThan(ENGANCHE_MAX_M);
    }
  });
});

describe("solicitudes", () => {
  it("son 8, con ids únicos y toneladas múltiplos de 30", () => {
    expect(SOLICITUDES_BASE).toHaveLength(8);
    expect(new Set(SOLICITUDES_BASE.map((s) => s.id)).size).toBe(8);
    for (const s of SOLICITUDES_BASE) expect(Number.isInteger(cupos(s.toneladas)), s.id).toBe(true);
  });

  it("tienen cupos por día, enteros y menos que sus cupos totales", () => {
    for (const s of SOLICITUDES_BASE) {
      expect(Number.isInteger(s.cuposPorDia) && s.cuposPorDia! > 0, s.id).toBe(true);
      expect(s.cuposPorDia!, s.id).toBeLessThan(cupos(s.toneladas));
    }
  });

  it("hay como mucho una por combinación de lugar, comprador y grano", () => {
    const claves = SOLICITUDES_BASE.map((s) => `${s.destinoId}|${s.exportador}|${s.grano}`);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it("algún comprador tiene dos granos en un mismo lugar", () => {
    const granos = new Map<string, Set<string>>();
    for (const s of SOLICITUDES_BASE) {
      const k = `${s.destinoId}|${s.exportador}`;
      granos.set(k, (granos.get(k) ?? new Set()).add(s.grano));
    }
    expect([...granos.values()].some((g) => g.size > 1)).toBe(true);
  });

  it("los 3 destinos existen en ACOPIOS y tienen solicitudes", () => {
    expect(destinosCorredor().map((a) => a.id)).toEqual([...DESTINOS_CORREDOR]);
    for (const id of DESTINOS_CORREDOR) {
      expect(ACOPIOS.some((a) => a.id === id && a.puerto)).toBe(true);
      expect(SOLICITUDES_BASE.some((s) => s.destinoId === id), id).toBe(true);
    }
    expect(SOLICITUDES_BASE.every((s) => (DESTINOS_CORREDOR as readonly string[]).includes(s.destinoId))).toBe(true);
  });

  it("las ventanas caen en los días 1 a 7 con desde ≤ hasta", () => {
    for (const s of SOLICITUDES_BASE) {
      expect(s.desdeDia).toBeGreaterThanOrEqual(1);
      expect(s.hastaDia).toBeLessThanOrEqual(7);
      expect(s.desdeDia).toBeLessThanOrEqual(s.hastaDia);
    }
  });

  it("en la demo, las fechas se cuentan desde el 17/08/2025 como día 1", () => {
    expect(FECHA_DEMO).toBe("2025-08-17");
    const resueltas = solicitudesPara(FECHA_DEMO);
    const sol01 = resueltas.find((s) => s.id === "sol-01")!;
    expect(sol01).toMatchObject({ desde: "2025-08-17", hasta: "2025-08-18" });
    const sol04 = resueltas.find((s) => s.id === "sol-04")!;
    expect(sol04).toMatchObject({ desde: "2025-08-18", hasta: "2025-08-23" });
    expect(resueltas[0]).not.toHaveProperty("desdeDia");
  });

  it("cada grano de una solicitud tiene lotes y humedad base", () => {
    for (const s of SOLICITUDES_BASE) {
      expect(LOTES.some((l) => l.grano === s.grano), s.grano).toBe(true);
      expect(HUMEDAD_BASE[s.grano]).toBeGreaterThan(0);
    }
  });
});

describe("historial y nombres", () => {
  it("todos los productores tienen de 3 a 6 entregas", () => {
    for (const productor of new Set(LOTES.map((l) => l.productor))) {
      const n = HISTORIAL.filter((h) => h.productor === productor).length;
      expect(n, productor).toBeGreaterThanOrEqual(3);
      expect(n, productor).toBeLessThanOrEqual(6);
    }
  });

  it("hay productores que se atrasan y uno que entrega menos", () => {
    const atrasados = new Set(HISTORIAL.filter((h) => h.fechaReal > h.fechaPrometida).map((h) => h.productor));
    expect(atrasados.size).toBeGreaterThanOrEqual(2);
    expect(HISTORIAL.some((h) => h.toneladasReales < h.toneladasPrometidas)).toBe(true);
  });

  it("todos los nombres llevan (ejemplo)", () => {
    const nombres = [
      ...LOTES.map((l) => l.productor),
      ...SOLICITUDES_BASE.map((s) => s.exportador),
      ...TRANSPORTISTAS,
    ];
    for (const n of nombres) expect(n).toMatch(/\(ejemplo\)$/);
    expect(TRANSPORTISTAS).toHaveLength(6);
  });
});
