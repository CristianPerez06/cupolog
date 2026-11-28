import { describe, expect, it } from "vitest";
import { aLngLat, aXY, bboxDe, LineaIndexada, preferirPavimento, solapes, solapeEn, type LngLat, type TramoMedible } from "@/lib/geo";
import { cortable, enExtremos, extremos, nuevosCortes, puntosDeCorte, type Corte } from "@/lib/exclusiones";

// Líneas de ejemplo en metros a partir de un origen en el departamento.
const [X0, Y0] = aXY(-60.9, -32.78);
const p = (x: number, y = 0): LngLat => aLngLat([X0 + x, Y0 + y]);
const recta = (desde: number, hasta: number, y = 0, paso = 50): LngLat[] => {
  const puntos: LngLat[] = [];
  for (let x = desde; x < hasta; x += paso) puntos.push(p(x, y));
  puntos.push(p(hasta, y));
  return puntos;
};
const tramo = (id: number, coords: LngLat[]): TramoMedible => ({ props: { id }, coords, bbox: bboxDe(coords) });

describe("LineaIndexada", () => {
  const l = new LineaIndexada(recta(0, 2000));

  it("mide el largo y ubica puntos", () => {
    expect(l.largoM).toBeCloseTo(2000, 0);
    const u = l.ubicar(p(700, 12));
    expect(u.dist).toBeCloseTo(12, 0);
    expect(u.pos).toBeCloseTo(700, 0);
  });

  it("a más de una celda da Infinity", () => {
    expect(l.distancia(p(700, 900))).toBe(Infinity);
  });

  it("puntoEn recorre la línea", () => {
    const [x] = aXY(...l.puntoEn(1234));
    expect(x - X0).toBeCloseTo(1234, 0);
  });
});

describe("solapes", () => {
  const ruta = new LineaIndexada(recta(0, 2000));

  it("una ruta que recorre 500 m de un tramo da un solape de ~500 m", () => {
    const s = solapes(ruta, [tramo(7, recta(600, 1100))]);
    expect(s).toHaveLength(1);
    expect(s[0].tramoId).toBe(7);
    expect(s[0].largoM).toBeGreaterThan(480);
    expect(s[0].largoM).toBeLessThan(520);
    // Las muestras se toman en la mitad de cada paso de 10 m.
    expect(s[0].desdeM).toBeGreaterThan(595);
    expect(s[0].desdeM).toBeLessThan(615);
    expect(s[0].puntos.length).toBeGreaterThanOrEqual(4);
  });

  it("un cruce en esquina (menos de 60 m) no da solape", () => {
    const transversal = [p(1000, -800), p(1000, 800)];
    expect(solapes(ruta, [tramo(1, transversal)])).toEqual([]);
  });

  it("un tramo lejos no da solape", () => {
    expect(solapes(ruta, [tramo(2, recta(0, 2000, 300))])).toEqual([]);
  });

  it("una colectora de tierra paralela a un tramo pavimentado recorrido no cuenta", () => {
    const asfalto = tramo(10, recta(0, 2000));
    const colectora = tramo(11, recta(400, 1400, 10)); // a 10 m
    const todos = solapes(ruta, [asfalto, colectora]);
    expect(todos.map((s) => s.tramoId).sort()).toEqual([10, 11]);
    const medidos = preferirPavimento(todos, (id) => id === 10, ruta);
    expect(medidos.map((s) => s.tramoId)).toEqual([10]);
  });

  it("la tierra fuera del asfalto recorrido sí cuenta", () => {
    const asfalto = tramo(10, recta(0, 1000));
    const tierra = tramo(11, recta(800, 2000, 5));
    const medidos = preferirPavimento(solapes(ruta, [asfalto, tierra]), (id) => id === 10, ruta);
    const barro = medidos.find((s) => s.tramoId === 11)!;
    // Se descuenta lo que corre junto al asfalto (800 a 1.020 m) y quedan los puntos de después.
    expect(barro.largoM).toBeGreaterThan(900);
    expect(barro.largoM).toBeLessThan(1050);
    expect(barro.puntos.every((q) => ruta.ubicar(q).pos > 1000)).toBe(true);
  });
});

describe("extremos y cortes", () => {
  const ruta = new LineaIndexada(recta(0, 3000));
  // Cruces de ejemplo: uno a 10 m del origen (demasiado cerca), otro a 300 m,
  // uno a 2 km del camino (no cuenta) y otro a 2.700 m.
  const nodos = [p(10), p(300), p(1500, 2000), p(2700)].map(([lng, lat]) => aXY(lng, lat));
  const e = extremos(ruta, nodos);

  it("la salida termina en el primer cruce a 25 m o más, y la llegada en el último", () => {
    expect(e.salidaM).toBeCloseTo(300, 0);
    expect(e.llegadaM).toBeCloseTo(2700, 0);
  });

  it("sin cruces, 400 m o media ruta", () => {
    expect(extremos(ruta, [])).toMatchObject({ salidaM: 400, llegadaM: expect.closeTo(2600, 0) });
    const corta = new LineaIndexada(recta(0, 500));
    expect(extremos(corta, []).salidaM).toBeCloseTo(250, 0);
  });

  it("el barro de la salida no es cortable, y el resto sí, a más de 60 m", () => {
    const enSalida = solapeEn(ruta, 1, 0, 290);
    expect(cortable(enSalida, ruta, e)).toBeNull();
    expect(enExtremos(enSalida, e)).toBeCloseTo(290, 0);
    const largo = solapeEn(ruta, 1, 0, 2000);
    const c = cortable(largo, ruta, e)!;
    // Se descuentan los 300 m de la salida y solo quedan puntos a más de 60 m de ella.
    expect(c.largoM).toBeCloseTo(1700, 0);
    expect(c.puntos.every((q) => ruta.ubicar(q).pos > 360)).toBe(true);
  });

  it("un solape largo da un corte cada ~900 m", () => {
    expect(puntosDeCorte(solapeEn(ruta, 1, 100, 2800))).toHaveLength(3);
    expect(puntosDeCorte(solapeEn(ruta, 1, 100, 500))).toHaveLength(1);
  });

  it("no se repiten cortes a menos de 100 m, y van primero los más largos", () => {
    const corto = solapeEn(ruta, 1, 400, 600);
    const largo = solapeEn(ruta, 2, 1000, 1800);
    const previo: Corte = { centro: p(520, 20), ladoM: 30, tramoId: null, motivo: "pin" };
    const nuevos = nuevosCortes([corto, largo], [previo]);
    expect(nuevos.map((c) => c.tramoId)).toEqual([2]);
    expect(nuevosCortes([corto, largo], [])).toHaveLength(2);
    expect(nuevosCortes([corto, largo], [], 1).map((c) => c.tramoId)).toEqual([2]);
  });
});
