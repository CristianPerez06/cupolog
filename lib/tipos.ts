// Tipos compartidos por la app, el servidor y las pruebas.

/** Lluvia diaria de una celda en mm: [anteayer, ayer, hoy]. */
export type Lluvias = [anteayer: number, ayer: number, hoy: number];

/** Lluvia de un día para cada celda de la grilla, por id `r<fila>c<columna>`. */
export type ArchivoLluvia = {
  fecha: string;
  celdas: Record<string, Lluvias>;
};

export type EscenarioId = "hoy" | "2025-08-20" | "2025-05-19";

export type Escenario = {
  id: EscenarioId;
  nombre: string;
  fecha: string;
  descripcion: string;
};

export type Celda = {
  id: string;
  fila: number;
  columna: number;
  lat: number;
  lon: number;
};

/** Clase de superficie de un tramo (ver scripts/caminos.mjs). */
export type Clase = "pavimento" | "consolidado" | "tierra";

/** Estado de transitabilidad de un tramo. */
export type Estado = "verde" | "amarillo" | "rojo";

/** Propiedades de cada Feature de public/caminos.geojson. */
export type PropsTramo = {
  id: number;
  osm_id: number;
  highway: string;
  surface: string | null;
  nombre: string | null;
  clase: Clase;
  camion: boolean;
  celda: string;
  km: number;
};

/** Un tramo listo para usar: propiedades, coordenadas [lon, lat] y bbox [o, s, e, n]. */
export type Tramo = {
  props: PropsTramo;
  coords: [number, number][];
  bbox: [oeste: number, sur: number, este: number, norte: number];
};

/** Tipo de reporte de un usuario sobre un camino. */
export type TipoPin = "cortado" | "barro";

/** Reporte de un usuario: un punto con su tipo (llegan en el cambio 07). */
export type Pin = {
  id: string;
  lat: number;
  lon: number;
  tipo: TipoPin;
  nota: string | null;
  creado_en: string;
};

/** Destino de una ruta: un acopio o una terminal portuaria. */
export type Acopio = {
  id: string;
  nombre: string;
  lat: number;
  lon: number;
  puerto: boolean;
};

/** Punto de partida de una ruta. */
export type Campo = {
  nombre: string;
  lat: number;
  lng: number;
};

/** El viaje de vuelta: descargó en un acopio o puerto y vuelve vacío a su base. */
export type Viaje = {
  id: string;
  camion: string;
  desde_acopio_id: string;
  hasta_nombre: string;
  hasta_lat: number;
  hasta_lon: number;
};

/** Una carga que alguien necesita llevar de O a D. */
export type Carga = {
  id: string;
  productor: string;
  origen_nombre: string;
  origen_lat: number;
  origen_lon: number;
  destino_nombre: string;
  destino_lat: number;
  destino_lon: number;
  toneladas: number;
  tipo: "insumo" | "grano";
  detalle: string;
  ventana_hasta: string;
  tarifa_ars: number;
};

/** Viento por hora de una celda: ráfaga y velocidad en km/h a 10 m, dirección de dónde viene en grados. */
export type VientoCelda = { raf: number[]; vel: number[]; dir: number[] };

export type ArchivoViento = {
  fecha: string;
  /** Horas locales de Argentina ("2025-08-20T13:00"); cada celda tiene un valor por hora. */
  horas: string[];
  celdas: Record<string, VientoCelda>;
};

export type NivelViento = "ninguno" | "aviso" | "peligro";

export type AlertaViento = {
  /** false si no hay datos de viento: no es lo mismo que "sin viento". */
  hayDatos: boolean;
  nivel: NivelViento;
  /** Viento cruzado máximo del recorrido, en km/h. */
  cruzadoMaxKmh: number;
  /** Índice en `horas` de la hora del máximo. */
  hora: number;
  /** De dónde viene el viento en el máximo, en grados. */
  direccion: number;
  /** Índice de la pierna con el máximo. */
  pierna: number;
  /** Si el camión va vacío en esa pierna. */
  vacio: boolean;
  kmAviso: number;
  kmPeligro: number;
  /** Índice en `horas` de la próxima salida sin alerta; null si no hay en los datos. */
  ventana: number | null;
};

/** Modo de la app del corredor: el escenario congelado de la demo o el pronóstico en vivo. */
export type ModoCorredor = "demo" | "vivo";

/** Lluvia diaria por celda en varios escenarios: 2 días pasados y 7 de pronóstico. */
export type ArchivoPronostico = {
  /** El día 1 (hoy), AAAA-MM-DD. */
  fecha: string;
  /** 9 fechas: anteayer, ayer y los días 1 a 7. */
  dias: string[];
  fuente: "ensamble" | "sin-ensamble" | "congelado";
  /** Cantidad de escenarios: todas las series de una celda tienen este largo. */
  escenarios: number;
  /** mm por celda: [escenario][índice en dias], con un decimal. Los 2 días pasados son iguales en todos los escenarios. */
  celdas: Record<string, number[][]>;
};

/** Ajuste del simulador: suma `mm` (puede ser negativo) al día `dia`, en una celda o en todas. */
export type AjusteLluvia = { dia: number; mm: number; celda?: string };
