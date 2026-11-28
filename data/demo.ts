import type { Escenario } from "@/lib/tipos";

export const ESCENARIOS: Escenario[] = [
  { id: "hoy", nombre: "Hoy", fecha: "en vivo", descripcion: "Lluvia de los últimos 3 días, Open-Meteo" },
  { id: "2025-08-20", nombre: "Tormenta de agosto", fecha: "20/08/2025", descripcion: "86 mm el 19/08: toda la tierra en rojo" },
  { id: "2025-05-19", nombre: "Lluvia de mayo", fecha: "19/05/2025", descripcion: "Al día siguiente de 60 mm: mezcla de amarillo y rojo" },
];
