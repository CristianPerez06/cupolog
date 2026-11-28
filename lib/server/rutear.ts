// La ruta en camión del campo al acopio con menos barro.
//
// 1. Se pide la ruta normal y se mide su barro sobre la red.
// 2. Los pins `cortado` a 150 m o menos se cortan proyectados sobre la ruta.
// 3. buscar(): se cortan los rojos (después de la salida y antes de la
//    llegada) y se pide otra ruta, hasta 8 vueltas, reintentando por mitades
//    si un lote deja al campo sin camino.
// 4. Si todavía queda barro, se prueba el camino con menos barro de la red
//    local (Dijkstra) como puntos de paso, y se repite buscar() sin cortarlo.
import {
  cortable,
  cruces,
  enExtremos,
  excluir,
  extremos,
  LADO_PIN_M,
  MAX_CORTES,
  nuevosCortes,
  perimetroKm,
  type Corte,
  type MotivoCorte,
} from "@/lib/exclusiones";
import { aXY, LineaIndexada, preferirPavimento, solapes, type LngLat, type Solape } from "@/lib/geo";
import { caminoConMenosBarro } from "@/lib/salida";
import type { Estado, Pin, Tramo } from "@/lib/tipos";
import type { RutaLeida } from "@/lib/valhalla";
import { ruta as pedirRuta } from "./valhalla-cliente";

export const MAX_VUELTAS = 8;
const PIN_A_RUTA_M = 150;
const PASA_POR_PIN_M = 25;
const MEJORA_MINIMA = 0.05;
const BARRO_PARA_LOCAL_KM = 0.3;
const MEJORA_LOCAL_KM = 0.1;
const PROTEGIDA_M = 30;
const SIN_CAMINO_LIMPIO_KM = 0.2;
const DEBUG = !!process.env.TRANSITAR_DEBUG;

export type ResumenRuta = {
  km: number;
  minutos: number;
  linea: LngLat[];
  /** Km en rojo fuera de la salida y la llegada. */
  rojoKm: number;
  amarilloKm: number;
  /** Km en rojo en la salida del campo y la llegada al acopio (no se cortan). */
  rojoExtremoKm: number;
};

export type CorteUsado = { centro: LngLat; ladoM: number; motivo: MotivoCorte };

export type ResultadoRuta =
  | {
      tipo: "ok";
      normal: ResumenRuta;
      alternativa: ResumenRuta | null;
      extraMin: number;
      extraKm: number;
      sinCaminoLimpio: boolean;
      normalPasaPorPin: boolean;
      /** Si la ruta elegida pasa por un pin `cortado`. */
      pasaPorPin: boolean;
      cortes: CorteUsado[];
      perimetroKm: number;
      vueltas: number;
    }
  | { tipo: "sin-camino" }
  | { tipo: "error"; detalle: string };

export type Medicion = { resumen: ResumenRuta; rojos: Solape[]; linea: LineaIndexada };

const km3 = (m: number) => Math.round(m) / 1000;

/** Mide el barro de una ruta sobre la red con los estados del escenario. */
export function medir(r: Pick<RutaLeida, "km" | "minutos" | "linea">, tramos: Tramo[], estados: Estado[]): Medicion {
  const linea = new LineaIndexada(r.linea);
  const e = extremos(linea, cruces(tramos));
  const medidos = preferirPavimento(solapes(linea, tramos), (id) => tramos[id].props.clase === "pavimento", linea);
  let rojoM = 0;
  let rojoExtremoM = 0;
  let amarilloM = 0;
  const rojos: Solape[] = [];
  for (const s of medidos) {
    const estado = estados[s.tramoId];
    if (estado === "amarillo") amarilloM += s.largoM;
    if (estado !== "rojo") continue;
    const enLosExtremos = enExtremos(s, e);
    rojoExtremoM += enLosExtremos;
    rojoM += s.largoM - enLosExtremos;
    const c = cortable(s, linea, e);
    if (c) rojos.push(c);
  }
  return {
    resumen: { km: r.km, minutos: r.minutos, linea: r.linea, rojoKm: km3(rojoM), amarilloKm: km3(amarilloM), rojoExtremoKm: km3(rojoExtremoM) },
    rojos,
    linea,
  };
}

const metros = (a: LngLat, b: LngLat) => {
  const [ax, ay] = aXY(a[0], a[1]);
  const [bx, by] = aXY(b[0], b[1]);
  return Math.hypot(ax - bx, ay - by);
};

type Candidata = Medicion & { pasaPorPin: boolean; cortes: Corte[] };

const puntaje = (c: Candidata) => c.resumen.rojoKm + c.resumen.rojoExtremoKm + (c.pasaPorPin ? 1000 : 0);

/**
 * Ruta del campo al acopio con menos barro. Lanza AbortError si se cancela.
 */
export async function rutear(
  origen: LngLat,
  destino: LngLat,
  tramos: Tramo[],
  estados: Estado[],
  pins: Pin[] = [],
  signal?: AbortSignal,
): Promise<ResultadoRuta> {
  let vueltas = 0;
  const cortados = pins.filter((p) => p.tipo === "cortado").map((p): LngLat => [p.lon, p.lat]);
  /** Cortes de pins sobre esta ruta: los pins a 150 m o menos, proyectados sobre ella. */
  const cortesDePins = (linea: LineaIndexada): Corte[] =>
    cortados.flatMap((p) => {
      const u = linea.ubicar(p);
      return u.dist <= PIN_A_RUTA_M ? [{ centro: u.punto, ladoM: LADO_PIN_M, tramoId: null, motivo: "pin" as const }] : [];
    });
  /** Pasa por un pin si va por alguno de los lugares cortados por pins. */
  const pasaPorPin = (linea: LineaIndexada, cortesPin: Corte[]) =>
    cortesPin.some((c) => linea.distancia(c.centro) <= PASA_POR_PIN_M);
  // Todos los lugares de pins vistos, para saber si una candidata pasa por alguno.
  const lugaresPin: Corte[] = [];
  const recordarPins = (cs: Corte[]) => {
    for (const c of cs) if (!lugaresPin.some((l) => metros(l.centro, c.centro) < 100)) lugaresPin.push(c);
  };

  const candidata = (r: RutaLeida, cortes: Corte[]): Candidata => {
    const m = medir(r, tramos, estados);
    recordarPins(cortesDePins(m.linea));
    return { ...m, pasaPorPin: pasaPorPin(m.linea, lugaresPin), cortes };
  };

  const log = (...args: unknown[]) => DEBUG && console.log("[rutear]", ...args);

  // 1. Ruta normal.
  const r0 = await pedirRuta([origen, destino], {}, signal);
  vueltas++;
  if (r0.tipo !== "ok") return r0;
  const normal = candidata(r0.valor, []);
  log(`normal: ${normal.resumen.km.toFixed(1)} km, rojo ${normal.resumen.rojoKm}+${normal.resumen.rojoExtremoKm} km, pin ${normal.pasaPorPin}`);
  let mejor = normal;
  let error: string | null = null;

  const considerar = (c: Candidata) => {
    if (puntaje(c) < puntaje(mejor) - MEJORA_MINIMA) mejor = c;
  };

  // 3. Búsqueda por cortes.
  async function buscar(puntos: LngLat[], base: Candidata, dePaso: boolean, protegida?: LineaIndexada) {
    let actual = base;
    const cortes: Corte[] = [];
    const inevitables: Corte[] = [];
    let pedidos = 0;
    while (pedidos < MAX_VUELTAS) {
      const previos = [...cortes, ...inevitables];
      const lejos = (c: Corte) => !previos.some((p) => metros(p.centro, c.centro) < 100);
      const pinsNuevos = cortesDePins(actual.linea).filter(lejos);
      const libres = MAX_CORTES - cortes.length - pinsNuevos.length;
      const rojosNuevos = libres > 0
        ? nuevosCortes(actual.rojos, [...previos, ...pinsNuevos], previos.length + pinsNuevos.length + libres)
            .filter((c) => !protegida || protegida.distancia(c.centro) > PROTEGIDA_M)
        : [];
      if (!pinsNuevos.length && !rojosNuevos.length) break;

      let lote = rojosNuevos;
      let resultado: Awaited<ReturnType<typeof pedirRuta>> | null = null;
      while (pedidos < MAX_VUELTAS) {
        resultado = await pedirRuta(puntos, { ...excluir([...cortes, ...pinsNuevos, ...lote]), dePaso }, signal);
        pedidos++;
        vueltas++;
        log(`vuelta ${vueltas}: ${pinsNuevos.length} pins + ${lote.length} rojos (${cortes.length} previos) → ${resultado.tipo}`);
        if (resultado.tipo !== "sin-camino") break;
        if (lote.length > 1) {
          lote = lote.slice(0, Math.ceil(lote.length / 2));
          continue;
        }
        break;
      }
      if (!resultado) break;
      if (resultado.tipo === "error") {
        error = resultado.detalle;
        break;
      }
      if (resultado.tipo === "sin-camino") {
        if (lote.length === 1) {
          // Este corte aísla al campo: se marca y no se vuelve a probar.
          inevitables.push(lote[0]);
          continue;
        }
        // Solo pins y aun así sin camino: no hay más para probar.
        break;
      }
      cortes.push(...pinsNuevos, ...lote);
      actual = candidata(resultado.valor, [...cortes]);
      considerar(actual);
      log(`  rojo ${actual.resumen.rojoKm}+${actual.resumen.rojoExtremoKm} km, pin ${actual.pasaPorPin}, mejor ${puntaje(mejor).toFixed(2)}`);
      if (puntaje(mejor) === 0) break;
    }
  }

  // 2. y 3.
  if (normal.rojos.length || cortesDePins(normal.linea).length) await buscar([origen, destino], normal, false);

  // 4. Camino con menos barro sobre la red local.
  if (!error && puntaje(mejor) > BARRO_PARA_LOCAL_KM) {
    const local = caminoConMenosBarro(origen, destino, tramos, estados);
    const barroMejor = mejor.resumen.rojoKm + mejor.resumen.rojoExtremoKm;
    log(`camino local: ${local ? `${(local.barroM / 1000).toFixed(2)} km de barro, ${local.pasos.length} pasos` : "no hay"}`);
    if (local && local.pasos.length && local.barroM / 1000 <= barroMejor - MEJORA_LOCAL_KM) {
      const puntos = [origen, ...local.pasos, destino];
      const rv = await pedirRuta(puntos, { dePaso: true }, signal);
      vueltas++;
      if (rv.tipo === "ok") {
        const porLocal = candidata(rv.valor, []);
        considerar(porLocal);
        log(`  por el camino local: rojo ${porLocal.resumen.rojoKm}+${porLocal.resumen.rojoExtremoKm} km`);
        await buscar(puntos, porLocal, true, new LineaIndexada(local.linea));
      } else if (rv.tipo === "error") error = rv.detalle;
    }
  }

  // Si Valhalla falló a mitad de la búsqueda, se devuelve lo mejor que se tenía.
  if (error) log(`búsqueda cortada por un error: ${error}`);

  const alternativa = mejor === normal ? null : mejor.resumen;
  return {
    tipo: "ok",
    normal: normal.resumen,
    alternativa,
    extraMin: alternativa ? alternativa.minutos - normal.resumen.minutos : 0,
    extraKm: alternativa ? alternativa.km - normal.resumen.km : 0,
    sinCaminoLimpio: mejor.resumen.rojoKm + mejor.resumen.rojoExtremoKm > SIN_CAMINO_LIMPIO_KM || mejor.pasaPorPin,
    normalPasaPorPin: normal.pasaPorPin,
    pasaPorPin: mejor.pasaPorPin,
    cortes: mejor.cortes.map(({ centro, ladoM, motivo }) => ({ centro, ladoM, motivo })),
    perimetroKm: perimetroKm(mejor.cortes),
    vueltas,
  };
}
