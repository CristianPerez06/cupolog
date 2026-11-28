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
