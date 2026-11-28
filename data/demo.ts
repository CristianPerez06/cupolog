import type { Acopio, Campo, Carga, Escenario, Viaje } from "@/lib/tipos";

export const ESCENARIOS: Escenario[] = [
  { id: "hoy", nombre: "Hoy", fecha: "en vivo", descripcion: "Lluvia de los últimos 3 días, Open-Meteo" },
  { id: "2025-08-20", nombre: "Tormenta de agosto", fecha: "20/08/2025", descripcion: "86 mm el 19/08: toda la tierra en rojo" },
  { id: "2025-05-19", nombre: "Lluvia de mayo", fecha: "19/05/2025", descripcion: "Al día siguiente de 60 mm: mezcla de amarillo y rojo" },
];

export const ACOPIOS: Acopio[] = [
  { id: "puerto-sl", nombre: "Terminal portuaria San Lorenzo", lat: -32.735, lon: -60.722, puerto: true },
  { id: "puerto-pgsm", nombre: "Terminal Puerto Gral. San Martín", lat: -32.7, lon: -60.727, puerto: true },
  { id: "puerto-timbues", nombre: "Terminal Timbúes", lat: -32.66, lon: -60.765, puerto: true },
  { id: "acopio-aldao", nombre: "Acopio Aldao", lat: -32.7046, lon: -60.816, puerto: false },
  { id: "acopio-lp", nombre: "Acopio Luis Palacios", lat: -32.7798, lon: -60.9072, puerto: false },
  { id: "acopio-sjs", nombre: "Acopio San Jerónimo Sud", lat: -32.8789, lon: -61.023, puerto: false },
  { id: "acopio-lvl", nombre: "Acopio Lucio V. López", lat: -32.7126, lon: -61.0216, puerto: false },
  { id: "acopio-serodino", nombre: "Acopio Serodino", lat: -32.6037, lon: -60.9474, puerto: false },
];

/**
 * Casos de demostración, elegibles con `?demo=`. En la tormenta, con la red y
 * el respaldo de Valhalla del repo (verificado el 28/11/2026):
 * - realista: sale por tierra al oeste de San Jerónimo Sud; no se llega sin
 *   barro (5,8 km en la normal, 2,8 en la de menos barro).
 * - optimista: sobre una calle asfaltada entre Roldán y Funes; la ruta de
 *   siempre toma un atajo de tierra y hay un desvío limpio (de 56 min con
 *   5,2 km de barro a 61 min sin barro).
 */
export const DEMOS = {
  realista: { campo: { nombre: "Campo La Esperanza (ejemplo)", lat: -32.87129, lng: -61.06793 }, acopioId: "puerto-sl" },
  optimista: { campo: { nombre: "Campo Los Aromos (ejemplo)", lat: -32.90552, lng: -60.81286 }, acopioId: "puerto-sl" },
} as const satisfies Record<string, { campo: Campo; acopioId: string }>;

export type DemoId = keyof typeof DEMOS;

export function esDemo(x: unknown): x is DemoId {
  return typeof x === "string" && Object.hasOwn(DEMOS, x);
}

// Flete de vuelta. Todos los nombres son genéricos, las tarifas no son de
// mercado y los productores no existen.

/** El viaje de vuelta del camionero: descargó en el puerto y vuelve vacío a su base. */
export const VIAJE: Viaje = {
  id: "viaje-demo",
  camion: "Camión AA 000 AA (ejemplo)",
  desde_acopio_id: "puerto-sl",
  hasta_nombre: "Base en San Jerónimo Sud",
  hasta_lat: -32.8789,
  hasta_lon: -61.023,
};

const DEP_SL = { origen_nombre: "Depósito de insumos, San Lorenzo", origen_lat: -32.758, origen_lon: -60.742 };
const DEP_RIC = { origen_nombre: "Depósito de insumos, Ricardone", origen_lat: -32.7707, origen_lon: -60.7842 };
const DEP_TIM = { origen_nombre: "Depósito de insumos, Timbúes", origen_lat: -32.6675, origen_lon: -60.7957 };
const DEP_PGSM = { origen_nombre: "Depósito de insumos, Pto. Gral. San Martín", origen_lat: -32.7116, origen_lon: -60.7341 };
const SEM_FLB = { origen_nombre: "Semillero, Fray Luis Beltrán", origen_lat: -32.7874, origen_lon: -60.7295 };

export const CARGAS: Carga[] = [
  { id: "c01", productor: "Establecimiento El Ombú", ...DEP_SL, destino_nombre: "Campo al sur de Luis Palacios", destino_lat: -32.81793, destino_lon: -60.91929, toneladas: 28, tipo: "insumo", detalle: "Urea granulada", ventana_hasta: "18:00", tarifa_ars: 640_000 },
  { id: "c02", productor: "Agropecuaria Los Talas", ...DEP_RIC, destino_nombre: "Campo al este de San Jerónimo Sud", destino_lat: -32.8631, destino_lon: -61.00908, toneladas: 30, tipo: "insumo", detalle: "Fosfato monoamónico", ventana_hasta: "17:00", tarifa_ars: 720_000 },
  { id: "c03", productor: "La Ganadera del Sur", ...SEM_FLB, destino_nombre: "Campo sobre Nápoles, San Jerónimo Sud", destino_lat: -32.87288, destino_lon: -61.02289, toneladas: 12, tipo: "insumo", detalle: "Semilla de trigo, bolsas", ventana_hasta: "19:00", tarifa_ars: 410_000 },
  { id: "c04", productor: "Hnos. Benítez", ...DEP_SL, destino_nombre: "Campo sobre Camino de los Gauchos", destino_lat: -32.86252, destino_lon: -60.98044, toneladas: 25, tipo: "insumo", detalle: "UAN líquido", ventana_hasta: "16:00", tarifa_ars: 590_000 },
  { id: "c05", productor: "Don Aurelio SA", ...DEP_PGSM, destino_nombre: "Campo al norte de Luis Palacios", destino_lat: -32.76603, destino_lon: -60.92381, toneladas: 30, tipo: "insumo", detalle: "Urea granulada", ventana_hasta: "18:00", tarifa_ars: 560_000 },
  { id: "c06", productor: "El Trébol Agro", ...DEP_RIC, destino_nombre: "Campo al oeste de Ricardone", destino_lat: -32.7874, destino_lon: -60.82433, toneladas: 20, tipo: "insumo", detalle: "Fitosanitarios", ventana_hasta: "15:00", tarifa_ars: 260_000 },
  { id: "c07", productor: "Los Aromos", ...DEP_TIM, destino_nombre: "Campo cerca de Serodino", destino_lat: -32.61498, destino_lon: -60.96343, toneladas: 28, tipo: "insumo", detalle: "Fosfato diamónico", ventana_hasta: "18:00", tarifa_ars: 690_000 },
  { id: "c08", productor: "Cabaña La Paz", ...DEP_TIM, destino_nombre: "Campo al sur de Andino", destino_lat: -32.69434, destino_lon: -60.89921, toneladas: 18, tipo: "insumo", detalle: "Semilla de maíz", ventana_hasta: "17:30", tarifa_ars: 380_000 },
  { id: "c09", productor: "Agro San Cayetano", ...DEP_SL, destino_nombre: "Campo cerca de Lucio V. López", destino_lat: -32.72579, destino_lon: -61.00168, toneladas: 30, tipo: "insumo", detalle: "Urea granulada", ventana_hasta: "18:00", tarifa_ars: 740_000 },
  { id: "c10", productor: "Las Marías", ...SEM_FLB, destino_nombre: "Campo al sur de Roldán", destino_lat: -32.89384, destino_lon: -60.93884, toneladas: 10, tipo: "insumo", detalle: "Semilla de soja", ventana_hasta: "19:00", tarifa_ars: 330_000 },
  { id: "c11", productor: "El Alambrado", ...DEP_PGSM, destino_nombre: "Campo al oeste de Aldao", destino_lat: -32.69986, destino_lon: -60.86425, toneladas: 24, tipo: "insumo", detalle: "Yeso agrícola", ventana_hasta: "16:30", tarifa_ars: 300_000 },
  { id: "c12", productor: "La Querencia", origen_nombre: "Campo al norte de Roldán", origen_lat: -32.84474, origen_lon: -60.94483, destino_nombre: "Acopio San Jerónimo Sud", destino_lat: -32.8789, destino_lon: -61.023, toneladas: 30, tipo: "grano", detalle: "Soja a granel", ventana_hasta: "18:00", tarifa_ars: 280_000 },
  { id: "c13", productor: "Santa Inés Agro", origen_nombre: "Campo sobre Rivadavia, Luis Palacios", origen_lat: -32.78224, origen_lon: -60.9076, destino_nombre: "Acopio San Jerónimo Sud", destino_lat: -32.8789, destino_lon: -61.023, toneladas: 28, tipo: "grano", detalle: "Maíz a granel", ventana_hasta: "17:00", tarifa_ars: 350_000 },
  { id: "c14", productor: "Hnos. Giménez", origen_nombre: "Campo sobre Ex Ruta 34", origen_lat: -32.77267, origen_lon: -60.92259, destino_nombre: "Acopio Lucio V. López", destino_lat: -32.7126, destino_lon: -61.0216, toneladas: 30, tipo: "grano", detalle: "Trigo a granel", ventana_hasta: "18:30", tarifa_ars: 390_000 },
];
