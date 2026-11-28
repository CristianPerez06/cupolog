// La ruta en camión del campo al acopio con menos barro.
//
// 1. Se pide la ruta normal (truck, sin exclusiones) y se mide su barro. El de
//    la salida del campo (hasta el primer cruce) y el de la llegada no se
//    cortan: Valhalla engancha el punto a ese tramo.
// 2. Búsqueda por cortes: se cortan los rojos que recorre (los pins "cortado"
//    primero), se pide otra ruta y se repite, hasta MAX_VUELTAS. Si un lote de
//    cortes deja al campo sin camino (442), se prueba con la mitad.
// 3. Si todavía queda barro, se calcula sobre la red de OSM el camino con menos
//    barro y se pide una ruta que pase por él, con su propia búsqueda por
//    cortes. La búsqueda por cortes depende del orden en que corta; el camino
//    local no, pero solo conoce los caminos del geojson.
//
// Se devuelve la de menos barro de todas las que se vieron.
import {
  cortable,
  cruces,
  enExtremos,
  excluir,
  extremos,
  LADO_PIN_M,
  nuevosCortes,
  perimetroKm,
  type Corte,
  type MotivoCorte,
} from "@/lib/exclusiones";
import { distanciaM, LineaIndexada, solapes, type LngLat, type Solape } from "@/lib/geo";
import { caminoConMenosBarro } from "@/lib/salida";
import type { Estado, Pin, Tramo } from "@/lib/tipos";
import type { OpcionesRuteo, RutaLeida } from "@/lib/valhalla";
import { ruta } from "./valhalla-cliente";

/** Pedidos con cortes, contando los reintentos con la mitad del lote. */
export const MAX_VUELTAS = 8;
export const RADIO_PIN_RUTA_M = 150;

export type ResumenRuta = {
  km: number;
  minutos: number;
  linea: LngLat[];
  /** Km en rojo fuera de la salida y la llegada. */
  rojoKm: number;
  amarilloKm: number;
  /** Km de barro en la salida del campo o la llegada, que no se pueden esquivar. */
  rojoExtremoKm: number;
};

export type CorteUsado = { centro: LngLat; ladoM: number; motivo: MotivoCorte };

export type ResultadoRuta =
  | {
      tipo: "ok";
      normal: ResumenRuta;
      /** null cuando la normal no pasa por rojo ni por un pin. */
      alternativa: ResumenRuta | null;
      extraMin: number;
      extraKm: number;
      /** true cuando la elegida tiene más de 0,2 km de rojo o pasa por un pin `cortado`. */
      sinCaminoLimpio: boolean;
      /** Si la ruta de siempre pasa por un camino reportado como cortado. */
      normalPasaPorPin: boolean;
      /** Si la ruta elegida pasa por un camino reportado como cortado. */
      pasaPorPin: boolean;
      cortes: CorteUsado[];
      perimetroKm: number;
      vueltas: number;
    }
  | { tipo: "sin-camino" }
  | { tipo: "error"; detalle: string };

type Ruta = Pick<RutaLeida, "km" | "minutos" | "linea">;

/** El barro de una ruta: el que se puede cortar y el de la salida y la llegada, que no. */
export function medir(r: Ruta, tramos: Tramo[], est: Estado[]) {
  const linea = new LineaIndexada(r.linea);
  const ext = extremos(linea, cruces(tramos));
  /** Las partes rojas que se pueden cortar: todo menos la salida y la llegada. */
  const rojos: Solape[] = [];
  let rojoKm = 0;
  let amarilloKm = 0;
  let rojoExtremoKm = 0;
  for (const s of solapes(linea, tramos)) {
    const e = est[s.tramoId];
    if (e === "rojo") {
      const enPuntas = enExtremos(s, ext);
      rojoExtremoKm += enPuntas / 1000;
      rojoKm += (s.largoM - enPuntas) / 1000;
      const c = cortable(s, linea, ext);
      if (c) rojos.push(c);
    } else if (e === "amarillo") amarilloKm += s.largoM / 1000;
  }
  const resumen: ResumenRuta = { km: r.km, minutos: r.minutos, linea: r.linea, rojoKm, amarilloKm, rojoExtremoKm };
  return { resumen, rojos };
}

type Candidata = { r: Ruta; m: ReturnType<typeof medir>; cortes: Corte[] };

/** Ruta del campo al acopio con menos barro. Lanza AbortError si se cancela. */
export async function rutear(
  origen: LngLat,
  destino: LngLat,
  tramos: Tramo[],
  est: Estado[],
  pins: Pin[] = [],
  signal?: AbortSignal,
): Promise<ResultadoRuta> {
  const pedirRuta = (puntos: LngLat[], opciones?: OpcionesRuteo) => {
    signal?.throwIfAborted();
    return ruta(puntos, opciones, signal);
  };
  const n = await pedirRuta([origen, destino]);
  if (n.tipo === "error") return { tipo: "error", detalle: n.detalle };
  if (n.tipo === "sin-camino") return { tipo: "sin-camino" };

  const normal = medir(n.valor, tramos, est);
  const pinsCortado = pins.filter((p) => p.tipo === "cortado");
  /**
   * Los cortes de los pins que caen sobre una ruta (a 150 m o menos), puestos
   * sobre la ruta misma: un pin marcado con el dedo rara vez cae justo en el
   * camino, y un triángulo de 60 m al costado no lo cortaría.
   */
  const cortesDePins = (linea: LineaIndexada, ya: Corte[]): Corte[] =>
    pinsCortado.flatMap((p) => {
      const u = linea.ubicar([p.lon, p.lat]);
      if (u.dist > RADIO_PIN_RUTA_M) return [];
      const centro = u.punto;
      if (ya.some((c) => distanciaM(c.centro, centro) < 30)) return [];
      return [{ centro, ladoM: LADO_PIN_M, tramoId: null, motivo: "pin" as const }];
    });

  /** Una ruta que pasa por un pin "cortado" no sirve, tenga el barro que tenga. */
  const pasaPorPin = (r: Ruta) => cortesDePins(new LineaIndexada(r.linea), []).length > 0;
  const puntaje = (c: Candidata) => (pasaPorPin(c.r) ? 1000 : 0) + c.m.resumen.rojoKm + c.m.resumen.rojoExtremoKm;
  const debug = (...args: unknown[]) => process.env.TRANSITAR_DEBUG && console.error(...args);

  let vueltas = 0;

  /** Corta lo rojo de la ruta, pide otra y repite, hasta MAX_VUELTAS. Devuelve la de menos barro de las que vio. */
  async function buscar(puntos: LngLat[], base: Candidata, dePaso: boolean, protegida?: LineaIndexada): Promise<Candidata | { error: string }> {
    let cortes: Corte[] = [];
    /** Cortes que aislaban el campo: no se pueden esquivar, así que no se vuelven a probar. */
    const inevitables: Corte[] = [];
    const cortesPin = cortesDePins(new LineaIndexada(base.r.linea), []);
    let lote: Corte[] | null = cortesPin.length ? cortesPin : null;
    let actual = base;
    let mejor = base;
    for (let i = 0; i < MAX_VUELTAS; i++) {
      const nuevos: Corte[] =
        lote ??
        (() => {
          const pinsNuevos = i > 0 ? cortesDePins(new LineaIndexada(actual.r.linea), cortes) : [];
          // Lo que está sobre el camino elegido no se corta: es por donde se quiere pasar.
          const rojos = protegida ? actual.m.rojos.filter((s) => s.puntos.some((p) => protegida.distancia(p) > 30)) : actual.m.rojos;
          const nuevosRojos = nuevosCortes(rojos, [...cortes, ...pinsNuevos, ...inevitables]).filter(
            (c) => !protegida || protegida.distancia(c.centro) > 30,
          );
          return [...pinsNuevos, ...nuevosRojos];
        })();
      lote = null;
      if (!nuevos.length) break;
      vueltas++;
      const r = await pedirRuta(puntos, { ...excluir([...cortes, ...nuevos]), dePaso });
      if (r.tipo === "ok") {
        const m = medir(r.valor, tramos, est).resumen;
        debug(`vuelta ${vueltas} (${puntos.length} puntos) previos ${cortes.length} nuevos ${nuevos.length} → ok rojo ${m.rojoKm.toFixed(1)} salida ${m.rojoExtremoKm.toFixed(1)} ${m.minutos.toFixed(0)}min`);
      } else debug(`vuelta ${vueltas} (${puntos.length} puntos) previos ${cortes.length} nuevos ${nuevos.length} → ${r.tipo}`);
      if (r.tipo === "error") return { error: r.detalle };
      if (r.tipo === "sin-camino") {
        // Algún corte del lote dejaba al campo sin salida: se prueba con la mitad.
        const rojos = nuevos.filter((c) => c.motivo === "rojo");
        const pinsLote = nuevos.filter((c) => c.motivo === "pin");
        if (rojos.length > 1) lote = [...pinsLote, ...rojos.slice(0, Math.ceil(rojos.length / 2))];
        else if (rojos.length === 1) inevitables.push(rojos[0]);
        else break; // Los pins solos cortan el único camino.
        continue;
      }
      cortes = [...cortes, ...nuevos];
      actual = { r: r.valor, m: medir(r.valor, tramos, est), cortes };
      if (puntaje(actual) < puntaje(mejor) - 0.05) mejor = actual;
    }
    return mejor;
  }

  const inicial: Candidata = { r: n.valor, m: normal, cortes: [] };
  const directa = await buscar([origen, destino], inicial, false);
  if ("error" in directa) return { tipo: "error", detalle: directa.error };
  let mejor = directa;

  // Si sigue habiendo barro, se prueba el camino con menos barro calculado
  // sobre la red de OSM: Valhalla elige por tiempo, y la búsqueda por cortes
  // depende del orden en que corta. Los cortes que siguen no tocan ese camino.
  if (puntaje(mejor) > 0.3) {
    const camino = caminoConMenosBarro(origen, destino, tramos, est);
    if (camino && camino.barroM / 1000 < puntaje(mejor) - 0.1) {
      const puntos = [origen, ...camino.pasos, destino];
      vueltas++;
      const v = await pedirRuta(puntos, { dePaso: true });
      debug(`camino local: ${camino.pasos.length} pasos, barro ${(camino.barroM / 1000).toFixed(1)} km de ${(camino.largoM / 1000).toFixed(1)} → ${v.tipo}`);
      if (v.tipo === "ok") {
        const base: Candidata = { r: v.valor, m: medir(v.valor, tramos, est), cortes: [] };
        const otra = await buscar(puntos, base, true, new LineaIndexada(camino.linea));
        if (!("error" in otra) && puntaje(otra) < puntaje(mejor) - 0.05) mejor = otra;
      }
    }
  }

  const hayAlternativa = mejor !== inicial;
  const final = mejor.m.resumen;
  const elegidaPasaPorPin = pasaPorPin(mejor.r);
  return {
    tipo: "ok",
    normal: normal.resumen,
    alternativa: hayAlternativa ? final : null,
    extraMin: hayAlternativa ? mejor.r.minutos - n.valor.minutos : 0,
    extraKm: hayAlternativa ? mejor.r.km - n.valor.km : 0,
    sinCaminoLimpio: final.rojoKm > 0.2 || elegidaPasaPorPin,
    normalPasaPorPin: cortesDePins(new LineaIndexada(n.valor.linea), []).length > 0,
    pasaPorPin: elegidaPasaPorPin,
    cortes: mejor.cortes.map(({ centro, ladoM, motivo }) => ({ centro, ladoM, motivo })),
    perimetroKm: perimetroKm(mejor.cortes),
    vueltas,
  };
}
