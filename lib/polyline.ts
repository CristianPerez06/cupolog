// Decodificador de polylines codificadas (algoritmo de Google). Valhalla las
// manda con precisión 6.
import type { LngLat } from "./geo";

/** Decodifica una polyline a coordenadas [lng, lat]. */
export function decodificar(texto: string, precision = 6): LngLat[] {
  const factor = 10 ** precision;
  const puntos: LngLat[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const siguiente = () => {
    let resultado = 0;
    let corrimiento = 0;
    let byte: number;
    do {
      byte = texto.charCodeAt(i++) - 63;
      resultado |= (byte & 0x1f) << corrimiento;
      corrimiento += 5;
    } while (byte >= 0x20);
    return resultado & 1 ? ~(resultado >> 1) : resultado >> 1;
  };
  while (i < texto.length) {
    lat += siguiente();
    lng += siguiente();
    puntos.push([lng / factor, lat / factor]);
  }
  return puntos;
}

