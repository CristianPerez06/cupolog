import { describe, expect, it } from "vitest";
import type { TablaSalida } from "@/lib/salida-por-dia";
import {
  confiabilidad, fechaComprometible, merma, nombreDia, sugerir, UMBRAL,
  type Ediciones, type EntradaSugerencias, type ResultadoSolicitud,
} from "@/lib/sugerencias";
import type { Asignacion, EntregaHistorica, Grano, Lote, Solicitud } from "@/lib/tipos-corredor";

// Día 1 = domingo 17/08/2025.
const FECHA = "2025-08-17";
const fecha = (dia: number) => `2025-08-${String(16 + dia).padStart(2, "0")}`;

const lote = (id: string, cuposLote: number, extra: Partial<Lote> = {}): Lote => ({
  id, productor: `Productor ${id} (ejemplo)`, lat: -32.8, lon: -60.9, grano: "soja",
  toneladas: cuposLote * 30, humedad: 13, confirmado: true, ...extra,
});
const solicitud = (id: string, cuposSol: number, desde: number, hasta: number, extra: Partial<Solicitud> = {}): Solicitud => ({
  id, destinoId: "puerto", exportador: `Exportadora ${id} (ejemplo)`, grano: "soja",
  toneladas: cuposSol * 30, desde: fecha(desde), hasta: fecha(hasta), ...extra,
});

type Fila = { probs: number[]; celda?: string; enRed?: boolean };

/** Una tabla armada a mano: por lote, la probabilidad de los 7 días. */
function tabla(filas: Record<string, Fila>, destinoId = "puerto"): TablaSalida {
  return {
    destinoId, fecha: FECHA, dias: Array.from({ length: 7 }, (_, i) => fecha(i + 1)), escenarios: 30,
    fuente: "congelado", toleranciaM: 300, corridas: 1,
    lotes: Object.entries(filas).map(([id, f]) => ({
      id, celda: f.celda ?? "r2c2", enRed: f.enRed ?? true,
      dias: f.probs.map((prob, i) => ({ dia: i + 1, fecha: fecha(i + 1), prob, barroM: 0, largoM: 20_000, minutos: 45 })),
    })),
  };
}

const SECO = [1, 1, 1, 1, 1, 1, 1];

function entrada(partes: {
  solicitudes: Solicitud[]; lotes: Lote[]; filas: Record<string, Fila>; asignaciones?: Asignacion[];
  historial?: EntregaHistorica[]; clima?: Record<string, number[]>; ediciones?: Ediciones; tablas?: Record<string, TablaSalida>;
}): EntradaSugerencias {
  return {
    fecha: FECHA, solicitudes: partes.solicitudes, lotes: partes.lotes, asignaciones: partes.asignaciones ?? [],
    tablas: partes.tablas ?? { puerto: tabla(partes.filas) }, historial: partes.historial ?? [],
    humedadBase: { soja: 13.5, maiz: 14.5, trigo: 14, sorgo: 15 } satisfies Record<Grano, number>,
    clima: partes.clima ?? {}, umbral: UMBRAL, ediciones: partes.ediciones ?? {},
  };
}

const de = (r: ResultadoSolicitud[], id: string) => r.find((x) => x.solicitud.id === id)!;
const sugeridas = (r: ResultadoSolicitud) => r.dias.flatMap((d) => d.sugeridas.map((s) => ({ lote: s.loteId, dia: s.dia, cupos: s.cupos })));

const asignacion = (solicitudId: string, loteId: string, cuposA: number, dia: number): Asignacion => ({
  id: `${solicitudId}-${loteId}`, modo: "demo", solicitudId, loteId, toneladas: cuposA * 30, dia: fecha(dia),
  transportista: "T (ejemplo)", estado: "planificada", probAlAceptar: 0.9, creadaEn: "", actualizadaEn: "",
});

const atrasado = (productor: string, dias: number): EntregaHistorica[] =>
  [1, 2, 3].map((k) => ({
    productor, fechaPrometida: `2025-07-0${k}`, fechaReal: `2025-07-0${k + dias}`, toneladasPrometidas: 60, toneladasReales: 60,
  }));

describe("reglas sueltas", () => {
  it("fecha comprometible: espera a que se seque", () => {
    expect(fechaComprometible([0.1, 0.3, 0.85, 1, 1, 1, 1], 1, 5, 0.8, 0)).toBe(3);
  });

  it("fecha comprometible: con el atraso no llega", () => {
    expect(fechaComprometible([0, 0, 0, 0.9, 1, 1, 1], 1, 5, 0.8, 2)).toBeNull();
  });

  it("confiabilidad y merma", () => {
    expect(confiabilidad(atrasado("P", 2), "P")).toMatchObject({ entregas: 3, atrasoDias: 2, puntaje: 0 });
    expect(confiabilidad([], "Nadie")).toEqual({ entregas: 0, atrasoDias: 0, cumplimiento: 1, puntaje: 1 });
    expect(merma(13, 13.5)).toBe(0);
    expect(merma(17, 14.5)).toBeCloseTo(3.2, 1);
  });

  it("nombra los días: hoy, mañana y el día de la semana", () => {
    expect([1, 2, 3, 4].map((d) => nombreDia(FECHA, d))).toEqual(["hoy", "mañana", "el martes", "el miércoles"]);
  });
});

describe("plan base", () => {
  it("rojo sin consumir: los lotes quedan para la siguiente", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("urgente", 6, 1, 2), solicitud("despues", 3, 1, 5)],
      lotes: [lote("a", 2), lote("b", 2)],
      filas: { a: { probs: SECO }, b: { probs: SECO } },
    }));
    const urgente = de(r, "urgente");
    expect(urgente.semaforo).toBe("rojo");
    expect(urgente.motivo).toBe("Con los lotes que salen a tiempo se juntan 4 de 6 cupos");
    expect(sugeridas(urgente)).toEqual([]);
    expect(sugeridas(de(r, "despues")).reduce((t, s) => t + s.cupos, 0)).toBe(3);
  });

  it("un lote se reparte entre solicitudes", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("primera", 2, 1, 2), solicitud("segunda", 2, 1, 3)],
      lotes: [lote("grande", 4)],
      filas: { grande: { probs: SECO } },
    }));
    expect(sugeridas(de(r, "primera"))).toEqual([{ lote: "grande", dia: 1, cupos: 2 }]);
    expect(sugeridas(de(r, "segunda"))).toEqual([{ lote: "grande", dia: 1, cupos: 2 }]);
  });

  it("una parcial no cuenta: propone lo que falta", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 4, 1, 3)],
      lotes: [lote("a", 4)],
      filas: { a: { probs: SECO } },
      asignaciones: [asignacion("s", "a", 3, 1)],
    }));
    const s = de(r, "s");
    expect(s.confirmada).toBe(false);
    expect(s.faltan).toBe(1);
    expect(sugeridas(s)).toEqual([{ lote: "a", dia: 1, cupos: 1 }]);
    expect(s.dias[0].cupos).toBe(4);
  });

  it("reparte el riesgo: el segundo lote va en otra celda", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 2, 1, 5)],
      lotes: [lote("a1", 1), lote("a2", 1), lote("b1", 1)],
      filas: { a1: { probs: SECO, celda: "r1c1" }, a2: { probs: SECO, celda: "r1c1" }, b1: { probs: SECO, celda: "r3c3" } },
    }));
    expect(sugeridas(de(r, "s")).map((s) => s.lote).sort()).toEqual(["a1", "b1"]);
  });

  it("lotes secos para lo urgente", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 1, 1, 2)],
      lotes: [lote("humedo", 1, { humedad: 17 }), lote("seco", 1, { humedad: 12 })],
      filas: { humedo: { probs: SECO }, seco: { probs: SECO } },
    }));
    expect(sugeridas(de(r, "s"))[0].lote).toBe("seco");
  });

  it("los tres colores", () => {
    const r = sugerir(entrada({
      solicitudes: [
        solicitud("verde", 1, 1, 2, { grano: "soja" }),
        solicitud("amarilla", 1, 1, 7, { grano: "maiz" }),
        solicitud("roja", 3, 1, 3, { grano: "trigo" }),
      ],
      lotes: [lote("s", 1), lote("m", 1, { grano: "maiz" }), lote("t", 1, { grano: "trigo" })],
      filas: { s: { probs: SECO }, m: { probs: [0, 0, 0.85, 1, 1, 1, 1] }, t: { probs: SECO } },
    }));
    expect(r.map((x) => [x.solicitud.id, x.semaforo])).toEqual([["roja", "rojo"], ["amarilla", "amarillo"], ["verde", "verde"]]);
  });

  it("frase antes de la lluvia", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 1, 1, 5)],
      lotes: [lote("perez", 1, { productor: "Pérez Hnos. (ejemplo)" })],
      filas: { perez: { probs: [1, 0.1, 0.2, 0.5, 0.9, 1, 1], celda: "r2c2" } },
      clima: { r2c2: [0, 22, 3, 0, 0, 0, 0] },
    }));
    const [s] = de(r, "s").dias[0].sugeridas;
    expect(s.frase).toBe("Traé a Pérez Hnos. hoy: mañana llueve 22 mm y su camino tarda 3 días en secarse");
  });

  it("plan B del mismo día para una de baja confianza, sin consumirlo", () => {
    // "otra" va primero (mismo vencimiento, id menor) y se lleva a "c" (95 % el día 5).
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 1, 1, 7), solicitud("otra", 1, 1, 7)],
      lotes: [lote("a", 1), lote("b", 1), lote("c", 1)],
      filas: {
        a: { probs: [0, 0, 0, 0.82, 1, 1, 1] },
        b: { probs: [0, 0, 0, 0.81, 1, 1, 1] },
        c: { probs: [0, 0, 0, 0, 0.95, 1, 1] },
      },
    }));
    expect(sugeridas(de(r, "otra"))).toEqual([{ lote: "c", dia: 5, cupos: 1 }]);
    const s = de(r, "s");
    const [sug] = s.dias[3].sugeridas;
    expect(sug.loteId).toBe("a");
    // El plan B es un lote que carga el mismo día 4, y no se consume.
    expect(sug.planB).toMatchObject({ loteId: "b", dia: 4 });
    expect(r.flatMap(sugeridas).some((x) => x.lote === "b")).toBe(false);
  });

  it("dos destinos con probabilidades distintas", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("norte", 1, 1, 2, { destinoId: "puerto-n" }), solicitud("sur", 1, 1, 2, { destinoId: "puerto-s" })],
      lotes: [lote("a", 2)],
      filas: {},
      tablas: {
        "puerto-n": tabla({ a: { probs: [0.95, 1, 1, 1, 1, 1, 1] } }, "puerto-n"),
        "puerto-s": tabla({ a: { probs: [0.2, 0.3, 1, 1, 1, 1, 1] } }, "puerto-s"),
      },
    }));
    expect(de(r, "norte").semaforo).toBe("verde");
    expect(de(r, "sur").semaforo).toBe("rojo");
  });

  it("un productor que se atrasa pone la solicitud en amarillo", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 1, 1, 5)],
      lotes: [lote("a", 1, { productor: "Lento (ejemplo)" })],
      filas: { a: { probs: SECO } },
      historial: atrasado("Lento (ejemplo)", 1),
    }));
    expect(de(r, "s").semaforo).toBe("amarillo");
    expect(de(r, "s").dias[0].sugeridas[0].entregaEsperada).toBe(2);
  });

  it("caso documentado en que el greedy no es óptimo", () => {
    // "antes" vence primero y elige X, el de más probabilidad. "despues" va a
    // otro puerto, donde Y no engancha a la red: solo le servía X y queda en
    // rojo. Un optimizador le daría Y a "antes" y X a "despues", y cubriría las
    // dos. Se acepta: el greedy es explicable y el corredor decide.
    const r = sugerir(entrada({
      solicitudes: [solicitud("antes", 1, 1, 2), solicitud("despues", 1, 1, 3, { destinoId: "otro" })],
      lotes: [lote("x", 1), lote("y", 1)],
      filas: {},
      tablas: {
        puerto: tabla({ x: { probs: SECO }, y: { probs: [0.85, 0.85, 1, 1, 1, 1, 1] } }),
        otro: tabla({ x: { probs: SECO }, y: { probs: SECO, enRed: false } }, "otro"),
      },
    }));
    expect(sugeridas(de(r, "antes"))).toEqual([{ lote: "x", dia: 1, cupos: 1 }]);
    expect(de(r, "despues").semaforo).toBe("rojo");
  });
});

describe("ediciones", () => {
  const base = () => ({
    solicitudes: [solicitud("s", 3, 1, 3)],
    lotes: [lote("a", 2), lote("b", 2), lote("barro", 2)],
    filas: {
      a: { probs: SECO, celda: "r1c1" },
      b: { probs: SECO, celda: "r3c3" },
      barro: { probs: [0, 0, 0, 0, 0, 0, 0], celda: "r2c2" },
    },
  });

  it("sin ediciones, los cupos del día son los del plan", () => {
    const s = de(sugerir(entrada(base())), "s");
    expect(s.dias[0].cupos).toBe(3);
    expect(s.dias[0].libres).toBe(0);
  });

  it("− deja un cupo libre", () => {
    const sin = de(sugerir(entrada(base())), "s").dias[0];
    const reparto = Object.fromEntries(sin.sugeridas.map((x) => [x.loteId, x.cupos]));
    const primero = sin.sugeridas[0].loteId;
    reparto[primero] -= 1;
    const s = de(sugerir(entrada({ ...base(), ediciones: { s: { 1: reparto } } })), "s").dias[0];
    expect(s.cupos).toBe(3);
    expect(s.libres).toBe(1);
    expect(s.editado).toBe(true);
  });

  it("+ sin cupos libres no se aplica", () => {
    const s = de(sugerir(entrada({ ...base(), ediciones: { s: { 1: { a: 2, b: 2 } } } })), "s").dias[0];
    expect(s.sugeridas.reduce((t, x) => t + x.cupos, 0)).toBe(3);
    expect(s.libres).toBe(0);
  });

  it("+ sobre un lote con barro no se aplica", () => {
    const s = de(sugerir(entrada({ ...base(), ediciones: { s: { 1: { a: 2, barro: 1 } } } })), "s").dias[0];
    expect(s.sugeridas.map((x) => x.loteId)).toEqual(["a"]);
    expect(s.libres).toBe(1);
    expect(s.avisos.join()).toMatch(/no puede cargar/);
  });

  it("los días sin editar se recalculan", () => {
    // Plan base: "x" el día 1 y "y" el día 3 (y no sale antes). Si el corredor le
    // da a "y" el cupo del día 1... no puede (barro). Le da a "z" el día 1 los 2
    // cupos de "z", y el día 3 se vuelve a llenar con lo que quede.
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 2, 1, 3)],
      lotes: [lote("x", 1), lote("y", 1), lote("z", 1)],
      filas: {
        x: { probs: SECO, celda: "r1c1" },
        y: { probs: [0, 0, 1, 1, 1, 1, 1], celda: "r3c3" },
        z: { probs: [0.85, 0.85, 0.85, 1, 1, 1, 1], celda: "r1c1" },
      },
    }));
    const sinEditar = de(r, "s");
    expect(sugeridas(sinEditar)).toEqual([{ lote: "x", dia: 1, cupos: 1 }, { lote: "y", dia: 3, cupos: 1 }]);
    const editado = de(sugerir(entrada({
      solicitudes: [solicitud("s", 2, 1, 3)],
      lotes: [lote("x", 1), lote("y", 1), lote("z", 1)],
      filas: {
        x: { probs: SECO, celda: "r1c1" },
        y: { probs: [0, 0, 1, 1, 1, 1, 1], celda: "r3c3" },
        z: { probs: [0.85, 0.85, 0.85, 1, 1, 1, 1], celda: "r1c1" },
      },
      // El día 1, "z" en lugar de "x".
      ediciones: { s: { 1: { z: 1 } } },
    })), "s");
    expect(editado.dias[0].sugeridas.map((x) => x.loteId)).toEqual(["z"]);
    // El día 3 sigue con "y".
    expect(editado.dias[2].sugeridas.map((x) => x.loteId)).toEqual(["y"]);
  });

  it("una edición puede dejar cupos libres en otra solicitud", () => {
    const partes = {
      solicitudes: [solicitud("primera", 1, 1, 1), solicitud("segunda", 1, 1, 2)],
      lotes: [lote("unico", 1), lote("otro", 1)],
      filas: { unico: { probs: SECO }, otro: { probs: SECO } },
    };
    const sin = sugerir(entrada(partes));
    const loteDeSegunda = sugeridas(de(sin, "segunda"))[0].lote;
    const diaDeSegunda = sugeridas(de(sin, "segunda"))[0].dia;
    // "primera" pasa a usar el lote de "segunda".
    const r = sugerir(entrada({ ...partes, ediciones: { primera: { 1: { [loteDeSegunda]: 1 } } } }));
    const segunda = de(r, "segunda").dias[diaDeSegunda - 1];
    const usado = segunda.sugeridas.reduce((t, x) => t + x.cupos, 0);
    // O toma el lote que dejó "primera", o queda libre con el aviso.
    if (usado === 0) {
      expect(segunda.libres).toBe(1);
      expect(segunda.avisos.join()).toMatch(/otra solicitud/);
    } else {
      expect(segunda.sugeridas[0].loteId).not.toBe(loteDeSegunda);
    }
  });
});

describe("ranking del día", () => {
  it("el día de la tormenta, el que tiene barro baja al final con cuándo vuelve a salir", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 2, 1, 7)],
      lotes: [lote("tierra", 1), lote("firme", 1)],
      filas: {
        tierra: { probs: [1, 1, 0, 0, 0, 1, 1], celda: "r1c1" },
        firme: { probs: [0.95, 0.95, 0.9, 0.9, 0.9, 1, 1], celda: "r3c3" },
      },
    }));
    const s = de(r, "s");
    const dia3 = s.dias[2].ranking;
    const ultimo = dia3[dia3.length - 1];
    expect(ultimo).toMatchObject({ loteId: "tierra", grupo: "fuera", motivo: "barro", saleEl: 6 });
    expect(ultimo.nota).toBe("Camino con barro: sale el viernes");
    const dia2 = s.dias[1].ranking.find((f) => f.loteId === "tierra")!;
    expect(ultimo.mov).toBe(dia2.rank - ultimo.rank);
  });
});

describe("tope de cupos por día", () => {
  const porDia = (r: ResultadoSolicitud) => r.dias.map((d) => d.cupos);
  const dos = {
    lotes: [lote("a", 5), lote("b", 5)],
    filas: { a: { probs: SECO, celda: "r1c1" }, b: { probs: SECO, celda: "r3c3" } },
  };

  it("reparte en varios días desde el primero: 3, 3, 3, 1", () => {
    const r = sugerir(entrada({ ...dos, solicitudes: [solicitud("s", 10, 1, 7, { cuposPorDia: 3 })] }));
    expect(porDia(de(r, "s"))).toEqual([3, 3, 3, 1, 0, 0, 0]);
  });

  it("un día con barro queda en 0 y el resto pasa a los siguientes", () => {
    const barro = [1, 0, 1, 1, 1, 1, 1];
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 10, 1, 7, { cuposPorDia: 3 })],
      lotes: dos.lotes,
      filas: { a: { probs: barro, celda: "r1c1" }, b: { probs: barro, celda: "r3c3" } },
    }));
    expect(porDia(de(r, "s"))).toEqual([3, 0, 3, 3, 1, 0, 0]);
  });

  it("un lote con más cupos que el tope sigue en el día siguiente", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 4, 1, 7, { cuposPorDia: 3 })],
      lotes: [lote("a", 4)],
      filas: { a: { probs: SECO } },
    }));
    expect(sugeridas(de(r, "s"))).toEqual([{ lote: "a", dia: 1, cupos: 3 }, { lote: "a", dia: 2, cupos: 1 }]);
  });

  it("lo confirmado cuenta para el tope del día", () => {
    const r = sugerir(entrada({
      ...dos,
      solicitudes: [solicitud("s", 6, 1, 7, { cuposPorDia: 3 })],
      asignaciones: [asignacion("s", "a", 2, 1)],
    }));
    const s = de(r, "s");
    expect(s.dias[0].cupos).toBe(3);
    expect(s.dias[0].sugeridas.reduce((t, x) => t + x.cupos, 0)).toBe(1);
    expect(porDia(s)).toEqual([3, 3, 0, 0, 0, 0, 0]);
  });

  it("sin tope, cada lote va a su primer día, como antes", () => {
    const r = sugerir(entrada({ ...dos, solicitudes: [solicitud("s", 10, 1, 7)] }));
    expect(porDia(de(r, "s"))).toEqual([10, 0, 0, 0, 0, 0, 0]);
  });

  it("rojo por tope: con su motivo y sin consumir lotes", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 10, 1, 2, { cuposPorDia: 3 }), solicitud("otra", 10, 1, 7)],
      lotes: [lote("a", 10)],
      filas: { a: { probs: SECO } },
    }));
    const s = de(r, "s");
    expect(s.semaforo).toBe("rojo");
    expect(s.motivo).toBe("Con 3 cupos por día, hasta el vencimiento entran 6 de 10 cupos");
    expect(porDia(s)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(sugeridas(de(r, "otra"))).toEqual([{ lote: "a", dia: 1, cupos: 10 }]);
  });

  it("si los lotes no alcanzan, el motivo es el de los lotes aunque haya tope", () => {
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 6, 1, 7, { cuposPorDia: 3 })],
      lotes: [lote("a", 4)],
      filas: { a: { probs: SECO } },
    }));
    expect(de(r, "s").motivo).toBe("Con los lotes que salen a tiempo se juntan 4 de 6 cupos");
  });

  it("las ediciones no pasan el tope del día", () => {
    const r = sugerir(entrada({ ...dos, solicitudes: [solicitud("s", 10, 1, 7, { cuposPorDia: 3 })], ediciones: { s: { 1: { a: 5 } } } }));
    const d = de(r, "s").dias[0];
    expect(d.cupos).toBe(3);
    expect(d.sugeridas.reduce((t, x) => t + x.cupos, 0)).toBe(3);
  });

  it("caso documentado: el greedy en seco da rojo aunque un reparto mejor entraba", () => {
    // Con 1 cupo por día y ventana de 2 días: "a" sale los dos días y "b" solo
    // el día 1. El greedy pone a "a" el día 1 (más probabilidad) y "b" se queda
    // sin día; lo óptimo era "b" el día 1 y "a" el día 2.
    const r = sugerir(entrada({
      solicitudes: [solicitud("s", 2, 1, 2, { cuposPorDia: 1 })],
      lotes: [lote("a", 1), lote("b", 1)],
      filas: { a: { probs: SECO, celda: "r1c1" }, b: { probs: [0.9, 0, 0, 0, 0, 0, 0], celda: "r3c3" } },
    }));
    const s = de(r, "s");
    expect(s.semaforo).toBe("rojo");
    expect(s.motivo).toBe("Con 1 cupo por día, hasta el vencimiento entran 1 de 2 cupos");
  });
});
