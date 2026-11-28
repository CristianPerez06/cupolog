// Tipos de la app del corredor (CupoLog). Ver docs/plan-corredor.md, sección 3.
import type { ModoCorredor } from "./tipos";

export type Grano = "soja" | "maiz" | "trigo" | "sorgo";

export const GRANOS: readonly Grano[] = ["soja", "maiz", "trigo", "sorgo"];

/** Toneladas por cupo (un camión). Todas las toneladas de los datos de ejemplo son múltiplos. */
export const TN_CAMION = 30;

/** Cupos de unas toneladas. */
export const cupos = (toneladas: number) => toneladas / TN_CAMION;

/** Fechas AAAA-MM-DD, ya resueltas para el modo (ver ventanas relativas en data/corredor.ts). */
export type Solicitud = {
  id: string;
  /** Lugar de entrega: un puerto de `ACOPIOS`. */
  destinoId: string;
  exportador: string;
  grano: Grano;
  toneladas: number;
  desde: string;
  hasta: string;
  /** Los cupos por día que recibe el comprador (entero > 0). Sin tope si no está. */
  cuposPorDia?: number;
};

export type Lote = {
  id: string;
  productor: string;
  lat: number;
  lon: number;
  grano: Grano;
  toneladas: number;
  /** Humedad estimada, en %. */
  humedad: number;
  confirmado: boolean;
};

export const ESTADOS_ASIGNACION = ["planificada", "en_viaje", "entregada", "quitada"] as const;
export type EstadoAsignacion = (typeof ESTADOS_ASIGNACION)[number];

export type Asignacion = {
  id: string;
  modo: ModoCorredor;
  solicitudId: string;
  loteId: string;
  /** Cupos × TN_CAMION. */
  toneladas: number;
  /** Día de retiro, AAAA-MM-DD: queda fijo al confirmar. */
  dia: string;
  transportista: string;
  estado: EstadoAsignacion;
  /** Probabilidad de salir ese día al confirmar, para detectar si baja (cambio 15). */
  probAlAceptar: number;
  creadaEn: string;
  actualizadaEn: string;
};

export const TIPOS_EVENTO = ["sali", "llegue", "me_encaje", "demorado"] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

export type EventoTransportista = {
  id: string;
  modo: ModoCorredor;
  asignacionId: string;
  tipo: TipoEvento;
  momento: string;
  lat: number | null;
  lon: number | null;
};

export type EntregaHistorica = {
  productor: string;
  fechaPrometida: string;
  fechaReal: string;
  toneladasPrometidas: number;
  toneladasReales: number;
};
