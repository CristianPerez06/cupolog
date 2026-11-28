// Alerta de viento de un recorrido: cuánto le pega la ráfaga de costado al
// camión en cada tramo, a la hora en que pasa por ahí. Lo que vuelca un camión
// es el viento cruzado, no el de frente; vacío pesa mucho menos y vuelca antes.
// Función pura: corre en el navegador sobre la ruta que ya llegó, así cambiar
// la hora de salida no vuelve a rutear.
import { aXY, type LngLat } from "./geo";
import { celdaDe } from "./grilla";
import type { AlertaViento, ArchivoViento, NivelViento } from "./tipos";

// OJO: son hipótesis del modelo, como los umbrales de lluvia. Antes de
// mostrarlas a usuarios reales hay que calibrarlas con referencias de Vialidad
// o de transportistas, y la interfaz tiene que aclararlo.
/** Ráfaga cruzada (km/h) desde la que se avisa. */
export const AVISO_KMH = 60;
/** Ráfaga cruzada (km/h) desde la que es peligro. */
export const PELIGRO_KMH = 80;

const SEGMENTO_MINIMO_M = 5;
const RANGO: Record<NivelViento, number> = { ninguno: 0, aviso: 1, peligro: 2 };

/** Rumbo de a hacia b en grados: 0 al norte, 90 al este. */
export function rumbo(a: LngLat, b: LngLat): number {
  const [ax, ay] = aXY(a[0], a[1]);
  const [bx, by] = aXY(b[0], b[1]);
  return ((Math.atan2(bx - ax, by - ay) * 180) / Math.PI + 360) % 360;
}

/**
 * La parte de la ráfaga que le pega de costado a un camión con ese rumbo. La
 * dirección es de dónde viene el viento; con el valor absoluto del seno da lo
 * mismo de dónde viene y hacia qué lado va el camión.
 */
export function cruzado(rafagaKmh: number, direccion: number, rumboCamion: number): number {
  return rafagaKmh * Math.abs(Math.sin(((direccion - rumboCamion) * Math.PI) / 180));
}

/** Nivel para un viento cruzado: con el camión vacío, un aviso pasa a peligro. */
export function nivelDe(cruzadoKmh: number, vacio: boolean): NivelViento {
  if (cruzadoKmh >= PELIGRO_KMH) return "peligro";
  if (cruzadoKmh >= AVISO_KMH) return vacio ? "peligro" : "aviso";
  return "ninguno";
}

export type PiernaViento = { linea: LngLat[]; minutos: number; vacio: boolean };

type Segmento = { pierna: number; vacio: boolean; m: number; rumbo: number; celda: string; minuto: number };

/** Segmentos de más de 5 m, encadenando las piernas: cada uno con su rumbo, su celda y el minuto de paso por su mitad. */
function segmentos(piernas: PiernaViento[]): Segmento[] {
  const lista: Segmento[] = [];
  let base = 0;
  piernas.forEach((p, k) => {
    const largos: number[] = [];
    let total = 0;
    for (let i = 1; i < p.linea.length; i++) {
      const [ax, ay] = aXY(p.linea[i - 1][0], p.linea[i - 1][1]);
      const [bx, by] = aXY(p.linea[i][0], p.linea[i][1]);
      const m = Math.hypot(bx - ax, by - ay);
      largos.push(m);
      total += m;
    }
    let hecho = 0;
    for (let i = 1; i < p.linea.length; i++) {
      const m = largos[i - 1];
      const mitad = hecho + m / 2;
      hecho += m;
      if (m < SEGMENTO_MINIMO_M) continue;
      const a = p.linea[i - 1];
      const b = p.linea[i];
      lista.push({
        pierna: k,
        vacio: p.vacio,
        m,
        rumbo: rumbo(a, b),
        celda: celdaDe((a[0] + b[0]) / 2, (a[1] + b[1]) / 2),
        // Con velocidad pareja: la hora de paso, en proporción a lo recorrido.
        minuto: base + (total ? (mitad / total) * p.minutos : 0),
      });
    }
    base += p.minutos;
  });
  return lista;
}

type Evaluacion = Omit<AlertaViento, "ventana" | "hayDatos">;

/** `horaSalida` es un índice en `viento.horas` y puede tener fracción (13,67 son las 13:40). */
function evaluar(segs: Segmento[], v: ArchivoViento, horaSalida: number): Evaluacion {
  const ultima = v.horas.length - 1;
  let peor: Evaluacion = {
    nivel: "ninguno", cruzadoMaxKmh: 0, hora: Math.floor(horaSalida), direccion: 0, pierna: 0, vacio: false, kmAviso: 0, kmPeligro: 0,
  };
  let kmAviso = 0;
  let kmPeligro = 0;
  for (const s of segs) {
    const hora = Math.min(ultima, Math.floor(horaSalida + s.minuto / 60));
    const c = v.celdas[s.celda];
    if (!c) continue;
    const kmh = cruzado(c.raf[hora] ?? 0, c.dir[hora] ?? 0, s.rumbo);
    const nivel = nivelDe(kmh, s.vacio);
    if (nivel === "peligro") kmPeligro += s.m / 1000;
    else if (nivel === "aviso") kmAviso += s.m / 1000;
    // Manda el de peor nivel y, a igual nivel, el de más viento.
    if (RANGO[nivel] > RANGO[peor.nivel] || (RANGO[nivel] === RANGO[peor.nivel] && kmh > peor.cruzadoMaxKmh)) {
      peor = { ...peor, nivel, cruzadoMaxKmh: kmh, hora, direccion: c.dir[hora] ?? 0, pierna: s.pierna, vacio: s.vacio };
    }
  }
  return { ...peor, kmAviso, kmPeligro };
}

const SIN_DATOS: AlertaViento = {
  hayDatos: false, nivel: "ninguno", cruzadoMaxKmh: 0, hora: 0, direccion: 0, pierna: 0, vacio: false, kmAviso: 0, kmPeligro: 0, ventana: null,
};

/**
 * Alerta de un recorrido de una o más piernas saliendo a `horaSalida` (índice
 * en `viento.horas`). Con aviso o peligro, busca hora por hora la próxima
 * salida en la que todo el recorrido queda sin alerta. Sin datos de viento,
 * devuelve `hayDatos: false` (no es lo mismo que "sin viento").
 */
export function evaluarPiernas(piernas: PiernaViento[], viento: ArchivoViento | null, horaSalida: number): AlertaViento {
  if (!viento || !viento.horas.length) return SIN_DATOS;
  const segs = segmentos(piernas);
  const h0 = Math.max(0, Math.min(viento.horas.length - 1, horaSalida));
  const e = evaluar(segs, viento, h0);
  let ventana: number | null = null;
  if (e.nivel !== "ninguno") {
    for (let h = Math.floor(h0) + 1; h < viento.horas.length; h++) {
      if (evaluar(segs, viento, h).nivel === "ninguno") {
        ventana = h;
        break;
      }
    }
  }
  return { hayDatos: true, ...e, ventana };
}

const PUNTOS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];

/** De dónde viene el viento como punto cardinal: 207° → "SO". */
export function puntoCardinal(grados: number): string {
  return PUNTOS[Math.round((((grados % 360) + 360) % 360) / 45) % 8];
}
