// La tabla lote × día → probabilidad de salir sin barro hacia un destino.
// Por ahora solo los tipos: el cálculo (Dijkstra desde el destino) llega con el
// cambio 12. Mientras tanto, lib/server/tabla-provisoria.ts arma una tabla con
// el mismo formato.

export type SalidaDia = {
  dia: number;
  fecha: string;
  /** Proporción de escenarios en que sale sin barro. */
  prob: number;
  /** Mediana del barro del camino, en metros. */
  barroM: number;
  /** Mediana del largo del camino entre los escenarios en que sale; null si no sale en ninguno. */
  largoM: number | null;
  /** Mediana de los minutos de viaje entre los escenarios en que sale; null si no sale en ninguno. */
  minutos: number | null;
};

export type SalidaLote = { id: string; celda: string; enRed: boolean; dias: SalidaDia[] };

export type TablaSalida = {
  destinoId: string;
  fecha: string;
  /** Las 7 fechas. */
  dias: string[];
  escenarios: number;
  fuente: "ensamble" | "sin-ensamble" | "congelado";
  toleranciaM: number;
  /** Corridas reales, después de deduplicar. */
  corridas: number;
  lotes: SalidaLote[];
};

/** Un pedazo del camino de un lote al destino, para dibujarlo. */
export type TramoCamino = {
  nombre: string | null;
  clase: "pavimento" | "consolidado" | "tierra";
  estado: "verde" | "amarillo" | "rojo";
  largoM: number;
  /** [lon, lat], del lote hacia el destino. */
  coords: [number, number][];
};

/** Velocidades de un camión cargado, en km/h (hipótesis sin calibrar, ver el design del cambio 12). */
export const VELOCIDAD_KMH = { pavimento: 60, consolidado: 35, tierra: 25, rojo: 10 } as const;

export const minutosDeTramo = (t: Pick<TramoCamino, "clase" | "estado" | "largoM">) =>
  (t.largoM / 1000 / (t.estado === "rojo" && t.clase !== "pavimento" ? VELOCIDAD_KMH.rojo : VELOCIDAD_KMH[t.clase])) * 60;
