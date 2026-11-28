// Datos de ejemplo de la app del corredor (CupoLog). Todos los nombres son
// genéricos y llevan "(ejemplo)". Las toneladas son múltiplos de 30 (un cupo es
// un camión de 30 t) y las ventanas son relativas al día 1 del pronóstico, para
// que sirvan igual en la demo (día 1 = 17/08/2025) y en vivo (día 1 = hoy).
//
// Cifras del demo (escenario congelado del 17/08/2025, tabla del cambio 12, con
// los cupos por día del cambio 17 y sin nada confirmado):
// - Rojo: sorgo en Pto. Gral. San Martín (se juntan 4 de 6 cupos), maíz en San
//   Lorenzo (6 de 8) y trigo en Timbúes (6 de 7): vencen antes de que se sequen
//   los caminos de la tormenta del martes 19/08.
// - Amarillo: trigo en San Lorenzo (3 por día: 3 el viernes 22 y 2 el sábado
//   23, días tentativos) y la soja del guion (abajo).
// - Verde: soja en San Lorenzo (3 + 3, domingo y lunes), maíz en Pto. Gral.
//   San Martín (2 + 2) y soja en Timbúes (2 + 1).
// - Guion del recorrido: soja de Agroexport Rosario en Pto. Gral. San Martín
//   (sol-04), 4 cupos por día. El lunes 18 reparte 4 cupos entre 2 lotes y
//   deja 4 aptos en fila (para el −/+); del martes 19 al jueves 21 la tormenta
//   deja con barro a todos los lotes de soja (días en 0, deshabilitados), y el
//   viernes 22 y el sábado 23 carga 4 y 2. El recorrido no pasa por el martes.
import { ACOPIOS } from "@/data/demo";
import type { EntregaHistorica, Grano, Lote, Solicitud } from "@/lib/tipos-corredor";
import type { Acopio } from "@/lib/tipos";

/** Los lugares de entrega: los 3 puertos del departamento. */
export const DESTINOS_CORREDOR = ["puerto-sl", "puerto-pgsm", "puerto-timbues"] as const;

/** Los puertos de `DESTINOS_CORREDOR`, de `ACOPIOS`. */
export function destinosCorredor(): Acopio[] {
  return DESTINOS_CORREDOR.map((id) => {
    const acopio = ACOPIOS.find((a) => a.id === id);
    if (!acopio) throw new Error(`Destino desconocido: ${id}`);
    return acopio;
  });
}

/**
 * Humedad base de cada grano, en %: por encima, el lote tiene merma.
 * Supuesto (sección 11 del plan): valores orientativos, a validar con el rubro.
 */
export const HUMEDAD_BASE: Record<Grano, number> = { soja: 13.5, maiz: 14.5, trigo: 14, sorgo: 15 };

/** Una solicitud con la ventana en días relativos: 1 es el día 1 del pronóstico. */
export type SolicitudBase = Omit<Solicitud, "desde" | "hasta"> & { desdeDia: number; hastaDia: number };

// Una solicitud por combinación de lugar, comprador y grano. "Exportadora del
// Litoral" tiene dos granos en San Lorenzo, para que el selector de producto
// tenga opciones. Ventanas cortas (vencen los días 2 y 3, con la tormenta del
// día 3 en la demo), medias (3 a 5) y largas (2 a 7). La de sorgo tiene pocos
// lotes a propósito: queda en rojo.
export const SOLICITUDES_BASE: SolicitudBase[] = [
  { id: "sol-01", destinoId: "puerto-sl", exportador: "Exportadora del Litoral (ejemplo)", grano: "soja", toneladas: 180, cuposPorDia: 3, desdeDia: 1, hastaDia: 2 },
  { id: "sol-02", destinoId: "puerto-sl", exportador: "Exportadora del Litoral (ejemplo)", grano: "maiz", toneladas: 240, cuposPorDia: 3, desdeDia: 3, hastaDia: 5 },
  { id: "sol-03", destinoId: "puerto-sl", exportador: "Granos del Paraná (ejemplo)", grano: "trigo", toneladas: 150, cuposPorDia: 3, desdeDia: 4, hastaDia: 7 },
  { id: "sol-04", destinoId: "puerto-pgsm", exportador: "Agroexport Rosario (ejemplo)", grano: "soja", toneladas: 300, cuposPorDia: 4, desdeDia: 2, hastaDia: 7 },
  { id: "sol-05", destinoId: "puerto-pgsm", exportador: "Granos del Paraná (ejemplo)", grano: "maiz", toneladas: 120, cuposPorDia: 2, desdeDia: 1, hastaDia: 3 },
  { id: "sol-06", destinoId: "puerto-pgsm", exportador: "Cerealera del Sur (ejemplo)", grano: "sorgo", toneladas: 180, cuposPorDia: 2, desdeDia: 1, hastaDia: 4 },
  { id: "sol-07", destinoId: "puerto-timbues", exportador: "Cerealera del Sur (ejemplo)", grano: "soja", toneladas: 90, cuposPorDia: 2, desdeDia: 1, hastaDia: 3 },
  { id: "sol-08", destinoId: "puerto-timbues", exportador: "Agroexport Rosario (ejemplo)", grano: "trigo", toneladas: 210, cuposPorDia: 3, desdeDia: 3, hastaDia: 5 },
];

/** La fecha AAAA-MM-DD corrida `dias` días. */
function correr(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Las solicitudes con sus ventanas resueltas, contando `fecha` como día 1. */
export function solicitudesPara(fecha: string): Solicitud[] {
  return SOLICITUDES_BASE.map(({ desdeDia, hastaDia, ...s }) => ({
    ...s,
    desde: correr(fecha, desdeDia - 1),
    hasta: correr(fecha, hastaDia - 1),
  }));
}

// Productores. Algunos tienen 2 o 3 lotes.
const AURORA = "Establecimiento La Aurora (ejemplo)";
const PEREZ = "Pérez Hnos. (ejemplo)";
const DON_RAMON = "Agropecuaria Don Ramón (ejemplo)";
const LOS_TALAS = "Estancia Los Talas (ejemplo)";
const CARCARANA = "Campos del Carcarañá (ejemplo)";
const LA_CELINA = "La Celina SA (ejemplo)";
const GOMEZ = "Hnos. Gómez (ejemplo)";
const EL_CEIBO = "Establecimiento El Ceibo (ejemplo)";
const SAN_JERONIMO = "Agro San Jerónimo (ejemplo)";
const DON_AURELIO = "Don Aurelio SRL (ejemplo)";
const LA_VICTORIA = "Estancia La Victoria (ejemplo)";
const BIANCHI = "Sucesión Bianchi (ejemplo)";
const LOS_MOLINOS = "Los Molinos Agro (ejemplo)";
const SANTA_RITA = "Establecimiento Santa Rita (ejemplo)";
const FERRERO = "Ferrero e Hijos (ejemplo)";
const LA_PAZ = "Agropecuaria La Paz (ejemplo)";
const LOS_ALAMOS = "Campo Los Álamos (ejemplo)";
const LAS_ACACIAS = "Establecimiento Las Acacias (ejemplo)";
const ROSSI = "Rossi Hnos. (ejemplo)";
const LA_ESPERANZA = "La Esperanza Agro (ejemplo)";

// 36 lotes a mitad de tramos rurales aptos para camiones, uno o dos por celda
// (las celdas r0c4, r1c4 y r2c4 caen sobre el río o la ciudad), elegidos con
// spike/lotes-corredor.ts. 4 sin confirmar (no aparecen como opción).
// Soja 13, maíz 10, trigo 9 y sorgo 4 (solo 4 cupos confirmados de sorgo).
export const LOTES: Lote[] = [
  { id: "lote-01", productor: AURORA, lat: -32.57686, lon: -61.05375, grano: "soja", toneladas: 90, humedad: 13, confirmado: true },
  { id: "lote-02", productor: AURORA, lat: -32.58482, lon: -60.97557, grano: "maiz", toneladas: 120, humedad: 14, confirmado: true },
  { id: "lote-03", productor: PEREZ, lat: -32.55552, lon: -60.88046, grano: "soja", toneladas: 60, humedad: 12.5, confirmado: true },
  { id: "lote-04", productor: PEREZ, lat: -32.5909, lon: -60.84867, grano: "trigo", toneladas: 90, humedad: 13.5, confirmado: true },
  { id: "lote-05", productor: DON_RAMON, lat: -32.60871, lon: -60.80114, grano: "trigo", toneladas: 60, humedad: 14, confirmado: true },
  { id: "lote-06", productor: DON_RAMON, lat: -32.60703, lon: -60.79115, grano: "sorgo", toneladas: 30, humedad: 14.5, confirmado: true },
  { id: "lote-07", productor: AURORA, lat: -32.7156, lon: -61.08478, grano: "maiz", toneladas: 60, humedad: 16.5, confirmado: true },
  { id: "lote-08", productor: LOS_TALAS, lat: -32.62889, lon: -61.04592, grano: "soja", toneladas: 90, humedad: 13, confirmado: true },
  { id: "lote-09", productor: CARCARANA, lat: -32.70261, lon: -60.91499, grano: "maiz", toneladas: 90, humedad: 15.5, confirmado: true },
  { id: "lote-10", productor: CARCARANA, lat: -32.66983, lon: -60.93858, grano: "soja", toneladas: 120, humedad: 12.8, confirmado: true },
  { id: "lote-11", productor: LA_CELINA, lat: -32.69573, lon: -60.86741, grano: "trigo", toneladas: 120, humedad: 13, confirmado: true },
  { id: "lote-12", productor: LA_CELINA, lat: -32.63206, lon: -60.8283, grano: "soja", toneladas: 60, humedad: 17, confirmado: true },
  { id: "lote-13", productor: LA_CELINA, lat: -32.64429, lon: -60.77533, grano: "maiz", toneladas: 90, humedad: 14, confirmado: true },
  { id: "lote-14", productor: GOMEZ, lat: -32.66101, lon: -60.81922, grano: "soja", toneladas: 60, humedad: 13.2, confirmado: false },
  { id: "lote-15", productor: EL_CEIBO, lat: -32.7617, lon: -61.07514, grano: "trigo", toneladas: 90, humedad: 13.8, confirmado: true },
  { id: "lote-16", productor: EL_CEIBO, lat: -32.79232, lon: -60.95355, grano: "maiz", toneladas: 60, humedad: 14.2, confirmado: true },
  { id: "lote-17", productor: SAN_JERONIMO, lat: -32.81187, lon: -60.87152, grano: "soja", toneladas: 30, humedad: 12, confirmado: true },
  { id: "lote-18", productor: SAN_JERONIMO, lat: -32.79354, lon: -60.91863, grano: "maiz", toneladas: 90, humedad: 18, confirmado: true },
  { id: "lote-19", productor: DON_AURELIO, lat: -32.79956, lon: -60.78715, grano: "soja", toneladas: 60, humedad: 13.4, confirmado: true },
  { id: "lote-20", productor: DON_AURELIO, lat: -32.72546, lon: -60.822, grano: "trigo", toneladas: 60, humedad: 15.5, confirmado: true },
  { id: "lote-21", productor: LA_VICTORIA, lat: -32.84987, lon: -61.05101, grano: "sorgo", toneladas: 60, humedad: 15, confirmado: true },
  { id: "lote-22", productor: LA_VICTORIA, lat: -32.91426, lon: -61.09545, grano: "maiz", toneladas: 120, humedad: 14.4, confirmado: false },
  { id: "lote-23", productor: BIANCHI, lat: -32.85763, lon: -61.00771, grano: "soja", toneladas: 90, humedad: 11.5, confirmado: true },
  { id: "lote-24", productor: LOS_MOLINOS, lat: -32.87336, lon: -60.93197, grano: "trigo", toneladas: 90, humedad: 14, confirmado: true },
  { id: "lote-25", productor: LOS_MOLINOS, lat: -32.84247, lon: -60.89549, grano: "soja", toneladas: 60, humedad: 13.6, confirmado: true },
  { id: "lote-26", productor: SANTA_RITA, lat: -32.87606, lon: -60.90431, grano: "maiz", toneladas: 60, humedad: 14.8, confirmado: true },
  { id: "lote-27", productor: FERRERO, lat: -32.87404, lon: -60.82017, grano: "trigo", toneladas: 120, humedad: 13.2, confirmado: true },
  { id: "lote-28", productor: FERRERO, lat: -32.87751, lon: -60.79836, grano: "soja", toneladas: 90, humedad: 16, confirmado: true },
  { id: "lote-29", productor: LA_PAZ, lat: -32.90047, lon: -60.71406, grano: "sorgo", toneladas: 30, humedad: 16.5, confirmado: true },
  { id: "lote-30", productor: LOS_ALAMOS, lat: -32.95922, lon: -61.05406, grano: "maiz", toneladas: 90, humedad: 14, confirmado: true },
  { id: "lote-31", productor: LOS_ALAMOS, lat: -32.99115, lon: -60.99597, grano: "trigo", toneladas: 60, humedad: 13, confirmado: false },
  { id: "lote-32", productor: LAS_ACACIAS, lat: -32.93752, lon: -60.96514, grano: "soja", toneladas: 120, humedad: 13, confirmado: true },
  { id: "lote-33", productor: LAS_ACACIAS, lat: -32.98208, lon: -60.83722, grano: "maiz", toneladas: 60, humedad: 15, confirmado: true },
  { id: "lote-34", productor: ROSSI, lat: -32.99144, lon: -60.82364, grano: "soja", toneladas: 60, humedad: 12.6, confirmado: true },
  { id: "lote-35", productor: ROSSI, lat: -32.95692, lon: -60.78557, grano: "trigo", toneladas: 90, humedad: 14.6, confirmado: true },
  { id: "lote-36", productor: LA_ESPERANZA, lat: -32.98168, lon: -60.72068, grano: "sorgo", toneladas: 60, humedad: 15.2, confirmado: false },
];

/** Los lotes que pueden ser opción: solo los confirmados (ya cosechados y listos). */
export const lotesDisponibles = (): Lote[] => LOTES.filter((l) => l.confirmado);

/** Entregas de un productor: `[fecha prometida, días de atraso, toneladas prometidas, toneladas reales]`. */
function entregas(productor: string, filas: [string, number, number, number?][]): EntregaHistorica[] {
  return filas.map(([fechaPrometida, atraso, toneladasPrometidas, toneladasReales]) => ({
    productor,
    fechaPrometida,
    fechaReal: correr(fechaPrometida, atraso),
    toneladasPrometidas,
    toneladasReales: toneladasReales ?? toneladasPrometidas,
  }));
}

// De 3 a 6 entregas por productor. La mayoría puntuales y completas; Pérez Hnos.
// y Hnos. Gómez se atrasan 1 o 2 días, y Ferrero e Hijos entrega un 10 % menos.
export const HISTORIAL: EntregaHistorica[] = [
  ...entregas(AURORA, [["2025-04-08", 0, 90], ["2025-05-14", 0, 120], ["2025-06-20", 0, 60], ["2025-07-11", 0, 90]]),
  ...entregas(PEREZ, [["2025-04-15", 2, 60], ["2025-05-06", 1, 90], ["2025-06-03", 2, 60], ["2025-07-01", 1, 90], ["2025-07-25", 2, 60]]),
  ...entregas(DON_RAMON, [["2025-05-02", 0, 60], ["2025-06-12", 0, 30], ["2025-07-18", 0, 60]]),
  ...entregas(LOS_TALAS, [["2025-04-22", 0, 90], ["2025-06-09", 0, 90], ["2025-07-14", 1, 60]]),
  ...entregas(CARCARANA, [["2025-04-03", 0, 120], ["2025-05-19", 0, 90], ["2025-06-24", 0, 120], ["2025-07-29", 0, 90]]),
  ...entregas(LA_CELINA, [["2025-04-10", 0, 120], ["2025-05-08", 0, 60], ["2025-06-05", 0, 90], ["2025-07-03", 0, 120], ["2025-07-31", 0, 60], ["2025-08-07", 0, 90]]),
  ...entregas(GOMEZ, [["2025-05-12", 1, 60], ["2025-06-16", 2, 60], ["2025-07-21", 1, 60]]),
  ...entregas(EL_CEIBO, [["2025-04-28", 0, 90], ["2025-06-02", 0, 60], ["2025-07-07", 0, 90]]),
  ...entregas(SAN_JERONIMO, [["2025-05-05", 0, 30], ["2025-06-18", 0, 90], ["2025-07-23", 0, 60]]),
  ...entregas(DON_AURELIO, [["2025-04-17", 0, 60], ["2025-05-29", 0, 60], ["2025-07-10", 0, 60], ["2025-08-04", 0, 60]]),
  ...entregas(LA_VICTORIA, [["2025-05-20", 0, 60], ["2025-06-26", 0, 120], ["2025-07-30", 0, 60]]),
  ...entregas(BIANCHI, [["2025-04-14", 0, 90], ["2025-06-11", 0, 90], ["2025-07-16", 0, 90]]),
  ...entregas(LOS_MOLINOS, [["2025-05-07", 0, 90], ["2025-06-04", 0, 60], ["2025-07-02", 0, 90], ["2025-08-01", 0, 60]]),
  ...entregas(SANTA_RITA, [["2025-05-26", 0, 60], ["2025-06-30", 0, 60], ["2025-07-28", 0, 60]]),
  ...entregas(FERRERO, [["2025-04-21", 0, 120, 108], ["2025-05-27", 0, 90, 81], ["2025-06-25", 0, 120, 108], ["2025-07-22", 0, 90, 81]]),
  ...entregas(LA_PAZ, [["2025-05-15", 0, 30], ["2025-06-19", 0, 30], ["2025-07-17", 0, 30]]),
  ...entregas(LOS_ALAMOS, [["2025-04-24", 0, 90], ["2025-06-06", 0, 60], ["2025-07-09", 0, 90]]),
  ...entregas(LAS_ACACIAS, [["2025-04-29", 0, 120], ["2025-05-30", 0, 60], ["2025-06-27", 0, 120], ["2025-07-24", 0, 60]]),
  ...entregas(ROSSI, [["2025-05-13", 0, 60], ["2025-06-17", 0, 90], ["2025-07-15", 0, 60]]),
  ...entregas(LA_ESPERANZA, [["2025-05-21", 0, 60], ["2025-06-23", 0, 60], ["2025-07-26", 0, 60]]),
];

/** Transportistas: el sistema asigna uno por turno al confirmar (supuesto: no se modela disponibilidad). */
export const TRANSPORTISTAS = [
  "Transportes del Sur (ejemplo)",
  "Logística Oliveros (ejemplo)",
  "Fletes Roldán (ejemplo)",
  "Transporte Ricardone (ejemplo)",
  "Camiones del Litoral (ejemplo)",
  "Fletera Serodino (ejemplo)",
];
