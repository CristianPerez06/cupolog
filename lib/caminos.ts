// La red de caminos en memoria y el estado de cada tramo. Funciones puras: el
// navegador y el servidor calculan lo mismo con la misma red, lluvia y pins.
import { bboxDe, distanciaALineaM, type LngLat } from "./geo";
import { estadoTramo, RADIO_PIN_M } from "./transitabilidad";
import type { ArchivoLluvia, Estado, Lluvias, Pin, PropsTramo, TipoPin, Tramo } from "./tipos";

export type CaminosGeoJSON = {
  type: "FeatureCollection";
  features: { properties: PropsTramo; geometry: { type: "LineString"; coordinates: LngLat[] } }[];
};

/** Convierte el geojson de la red en tramos con su bbox. */
export function aTramos(fc: CaminosGeoJSON): Tramo[] {
  return fc.features.map((f) => ({
    props: f.properties,
    coords: f.geometry.coordinates,
    bbox: bboxDe(f.geometry.coordinates),
  }));
}

// Margen del filtro por bbox: 0,001° son unos 110 m de latitud y 94 de
// longitud, más que el radio de un pin.
const MARGEN_GRADOS = 0.001;

/**
 * Asigna cada pin al tramo más cercano si está a RADIO_PIN_M o menos.
 * Devuelve el tipo de pin por id de tramo; `cortado` gana sobre `barro`.
 */
export function tramosConPin(tramos: Tramo[], pins: Pin[]): Map<number, TipoPin> {
  const resultado = new Map<number, TipoPin>();
  for (const pin of pins) {
    let mejor: Tramo | null = null;
    let mejorM = Infinity;
    for (const tramo of tramos) {
      const [o, s, e, n] = tramo.bbox;
      if (
        pin.lon < o - MARGEN_GRADOS || pin.lon > e + MARGEN_GRADOS ||
        pin.lat < s - MARGEN_GRADOS || pin.lat > n + MARGEN_GRADOS
      ) continue;
      const m = distanciaALineaM([pin.lon, pin.lat], tramo.coords);
      if (m < mejorM) {
        mejorM = m;
        mejor = tramo;
      }
    }
    if (!mejor || mejorM > RADIO_PIN_M) continue;
    const id = mejor.props.id;
    if (resultado.get(id) !== "cortado") resultado.set(id, pin.tipo);
  }
  return resultado;
}

const SECO: Lluvias = [0, 0, 0];

/** Estado de cada tramo, indexado por `props.id`. Una celda sin datos cuenta como seca. */
export function estados(tramos: Tramo[], lluvia: ArchivoLluvia, pins: Pin[] = []): Estado[] {
  const conPin = tramosConPin(tramos, pins);
  const resultado: Estado[] = new Array(tramos.length);
  for (const { props } of tramos) {
    resultado[props.id] = estadoTramo(props.clase, lluvia.celdas[props.celda] ?? SECO, conPin.get(props.id));
  }
  return resultado;
}

/** Km de caminos no pavimentados en cada estado. */
export function kmPorEstado(tramos: Tramo[], estadosTramos: Estado[]): Record<Estado, number> {
  const km: Record<Estado, number> = { verde: 0, amarillo: 0, rojo: 0 };
  for (const { props } of tramos) {
    if (props.clase !== "pavimento") km[estadosTramos[props.id]] += props.km;
  }
  return km;
}
