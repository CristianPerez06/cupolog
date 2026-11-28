// Cortes del ruteo y cómo mandarlos a Valhalla sin pasarse de los límites de
// FOSSGIS (verificados el 27/11/2026, ver README).
//
// Por qué triángulos: Valhalla cierra el anillo por dentro, así que un
// triángulo gasta 4 vértices y un cuadrado 5. 30 m de lado alcanza para cortar
// el camino sin tocar el que se cruza en la esquina.
import { triangulo, type LngLat } from "./geo";
import type { Anillo, OpcionesRuteo } from "./valhalla";

export const LADO_CORTE_M = 30;
export const LADO_PIN_M = 60;
export const MAX_VERTICES = 100;
export const VERTICES_POR_CORTE = 4;
export const MAX_POLIGONOS = MAX_VERTICES / VERTICES_POR_CORTE; // 25
export const MAX_PUNTOS = 50;
export const MAX_CORTES = MAX_PUNTOS + MAX_POLIGONOS; // 75

export type MotivoCorte = "rojo" | "pin";

export type Corte = {
  centro: LngLat;
  ladoM: number;
  /** Tramo de la red que corta, si se sabe. */
  tramoId: number | null;
  motivo: MotivoCorte;
};

/** Reparte los cortes: los primeros 50 rojos como puntos; el resto, primero los pins, como triángulos (hasta 25). */
function repartir(cortes: Corte[]): { puntos: Corte[]; poligonos: Corte[] } {
  const rojos = cortes.filter((c) => c.motivo === "rojo");
  const pins = cortes.filter((c) => c.motivo === "pin");
  const puntos = rojos.slice(0, MAX_PUNTOS);
  const poligonos = [...pins, ...rojos.slice(MAX_PUNTOS)].slice(0, MAX_POLIGONOS);
  return { puntos, poligonos };
}

/** Los triángulos que se mandarían para estos cortes. */
export function anillos(cortes: Corte[]): Anillo[] {
  return repartir(cortes).poligonos.map((c) => triangulo(c.centro, c.ladoM));
}

/** Opciones de ruteo con los cortes, dentro de los límites de FOSSGIS. */
export function excluir(cortes: Corte[]): Pick<OpcionesRuteo, "exclusiones" | "puntosExcluidos"> {
  const { puntos, poligonos } = repartir(cortes);
  return {
    puntosExcluidos: puntos.map((c) => c.centro),
    exclusiones: poligonos.map((c) => triangulo(c.centro, c.ladoM)),
  };
}

/** Perímetro total, en km, de los triángulos que se mandarían (FOSSGIS acepta hasta 10 km). */
export function perimetroKm(cortes: Corte[]): number {
  return repartir(cortes).poligonos.reduce((total, c) => total + (3 * c.ladoM) / 1000, 0);
}
