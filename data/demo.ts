import type { Acopio, Campo, Escenario } from "@/lib/tipos";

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

/** Campo de origen inicial y su destino (el cambio 09 lo pasa a DEMOS.realista). */
export const CAMPO_INICIAL: Campo = { nombre: "Campo La Esperanza (ejemplo)", lat: -32.87129, lng: -61.06793 };
export const ACOPIO_INICIAL = "puerto-sl";
