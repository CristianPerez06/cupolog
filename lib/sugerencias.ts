// Las reglas que reparten los cupos de cada día entre los lotes para cubrir
// cada solicitud antes de que venza (docs/plan-corredor.md, sección 5, y el
// design del cambio 14). Funciones puras: todo entra por `EntradaSugerencias`.
//
// Las reglas cuentan en cupos (camiones de 30 t). Los días van del 1 (hoy) al 7.
import type { SalidaLote, TablaSalida } from "./salida-por-dia";
import {
  cupos, TN_CAMION, type Asignacion, type EntregaHistorica, type Grano, type Lote, type Solicitud,
} from "./tipos-corredor";

export const UMBRAL = 0.8;
export const ALTA_CONFIANZA = 0.9;
/** Los días 1 y 2 tienen el pronóstico más seguro: las reglas los prefieren y el verde los pide. */
export const DIAS_FIRMES = 2;
/** Una solicitud es urgente si vence en el día 3 o antes. */
export const DIAS_URGENTE = 3;
export const DIAS = 7;

/**
 * Humedad base de cada grano, en %. Supuesto (sección 11 del plan); la misma
 * que `HUMEDAD_BASE` de data/corredor.ts, que es la fuente.
 */
export type HumedadBase = Record<Grano, number>;

/** Lo que el corredor cambió a mano: por solicitud, por día, los cupos de cada lote. */
export type Ediciones = Record<string, Record<number, Record<string, number>>>;

export type EntradaSugerencias = {
  /** El día 1, AAAA-MM-DD. */
  fecha: string;
  solicitudes: Solicitud[];
  /** Solo los confirmados. */
  lotes: Lote[];
  /** Las activas del modo (las quitadas no cuentan). */
  asignaciones: Asignacion[];
  /** Una tabla por destino. */
  tablas: Record<string, TablaSalida>;
  historial: EntregaHistorica[];
  humedadBase: HumedadBase;
  /** Mediana de lluvia por celda y día (índice 0 = día 1), para las explicaciones. */
  clima: Record<string, number[]>;
  umbral: number;
  ediciones: Ediciones;
};

export type Confiabilidad = {
  entregas: number;
  /** Atraso medio, en días. */
  atrasoDias: number;
  /** Media de lo entregado sobre lo prometido (hasta 1). */
  cumplimiento: number;
  /** Proporción de entregas a tiempo y con al menos el 95 % de lo prometido. */
  puntaje: number;
};

export type PlanB = { loteId: string; productor: string; dia: number; prob: number; libres: number };

export type Sugerencia = {
  loteId: string;
  productor: string;
  cupos: number;
  dia: number;
  fecha: string;
  prob: number;
  editada: boolean;
  celda: string;
  km: number | null;
  minutos: number | null;
  merma: number;
  entregaEsperada: number;
  frase: string;
  motivos: string[];
  planB: PlanB | null;
};

export type MotivoFuera = "barro" | "atraso" | "sin_mercaderia" | "lejos";

export type FilaRanking = {
  loteId: string;
  /** `cupo`: recibe cupo ese día; `apto`: puede cargar pero no recibe; `fuera`: no puede cargar. */
  grupo: "cupo" | "apto" | "fuera";
  cupos: number;
  /** Cupos que le daba el plan sin ediciones ese día. */
  sugeridos: number;
  confirmado: boolean;
  motivo: MotivoFuera | null;
  /** Texto corto para la fila ("Camino con barro: sale el viernes", "En fila para otro día"). */
  nota: string | null;
  /** Para `barro`: el próximo día en que sale, o null si no sale en la semana. */
  saleEl: number | null;
  prob: number;
  rank: number;
  /** Puestos que subió (positivo) o bajó (negativo) respecto del día anterior. */
  mov: number;
};

export type DiaPlan = {
  dia: number;
  fecha: string;
  enVentana: boolean;
  /** Los cupos del día: confirmados más los que sugiere el plan sin ediciones. */
  cupos: number;
  confirmados: { loteId: string; cupos: number }[];
  sugeridas: Sugerencia[];
  libres: number;
  editado: boolean;
  avisos: string[];
  ranking: FilaRanking[];
};

export type Semaforo = "verde" | "amarillo" | "rojo";

export type ResultadoSolicitud = {
  solicitud: Solicitud;
  desdeDia: number;
  hastaDia: number;
  semaforo: Semaforo;
  /** Todos sus cupos ya están confirmados. */
  confirmada: boolean;
  cupos: number;
  confirmadosCupos: number;
  faltan: number;
  dias: DiaPlan[];
  /** Por qué está en rojo. */
  motivo: string | null;
};

// --- fechas ---

const MS_DIA = 86_400_000;
const utc = (f: string) => Date.parse(`${f}T12:00:00Z`);

/** El número de día (1 = `fecha`) de una fecha AAAA-MM-DD. */
export function diaDe(fecha: string, f: string): number {
  return Math.round((utc(f) - utc(fecha)) / MS_DIA) + 1;
}

/** La fecha AAAA-MM-DD del día `dia` (1 = `fecha`). */
export function fechaDeDia(fecha: string, dia: number): string {
  return new Date(utc(fecha) + (dia - 1) * MS_DIA).toISOString().slice(0, 10);
}

const SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** "hoy", "mañana" o "el jueves". */
export function nombreDia(fecha: string, dia: number): string {
  if (dia === 1) return "hoy";
  if (dia === 2) return "mañana";
  return `el ${SEMANA[new Date(utc(fechaDeDia(fecha, dia))).getUTCDay()]}`;
}

/** El nombre sin el "(ejemplo)" de los datos de ejemplo, para las frases. */
export const nombreCorto = (n: string) => n.replace(/\s*\(ejemplo\)$/, "");

// --- reglas sueltas ---

export function confiabilidad(historial: EntregaHistorica[], productor: string): Confiabilidad {
  const propias = historial.filter((h) => h.productor === productor);
  if (propias.length === 0) return { entregas: 0, atrasoDias: 0, cumplimiento: 1, puntaje: 1 };
  let atraso = 0;
  let cumplimiento = 0;
  let buenas = 0;
  for (const h of propias) {
    const dias = Math.max(0, Math.round((utc(h.fechaReal) - utc(h.fechaPrometida)) / MS_DIA));
    const parte = h.toneladasPrometidas > 0 ? Math.min(1, h.toneladasReales / h.toneladasPrometidas) : 1;
    atraso += dias;
    cumplimiento += parte;
    if (dias === 0 && parte >= 0.95) buenas++;
  }
  const n = propias.length;
  return { entregas: n, atrasoDias: atraso / n, cumplimiento: cumplimiento / n, puntaje: buenas / n };
}

/**
 * El primer día `d ≥ desdeDia` con `prob(d) ≥ umbral` y `d + corrimiento ≤ hastaDia`.
 * `probs[0]` es el día 1. Null si no hay.
 */
export function fechaComprometible(
  probs: number[], desdeDia: number, hastaDia: number, umbral: number, corrimiento: number,
): number | null {
  return diasComprometibles(probs, desdeDia, hastaDia, umbral, corrimiento)[0] ?? null;
}

/** Todos los días `d` de la ventana con `prob(d) ≥ umbral` y `d + corrimiento ≤ hastaDia`, en orden. */
export function diasComprometibles(
  probs: number[], desdeDia: number, hastaDia: number, umbral: number, corrimiento: number,
): number[] {
  const dias: number[] = [];
  for (let d = Math.max(1, desdeDia); d <= Math.min(DIAS, hastaDia); d++) {
    if ((probs[d - 1] ?? 0) >= umbral && d + corrimiento <= hastaDia) dias.push(d);
  }
  return dias;
}

/**
 * Merma estimada en %, por secado y manipuleo. Supuesto (sección 11 del plan):
 * es informativa, no descuenta toneladas.
 */
export function merma(humedad: number, base: number): number {
  if (humedad <= base) return 0;
  return Math.round((100 * (humedad - base) / (100 - base) + 0.25) * 10) / 10;
}

// --- el plan ---

type InfoLote = {
  lote: Lote;
  conf: Confiabilidad;
  corrimiento: number;
  merma: number;
  salidas: Record<string, SalidaLote | undefined>;
};

type Contexto = {
  e: EntradaSugerencias;
  info: Map<string, InfoLote>;
};

const salidaDe = (c: Contexto, loteId: string, destinoId: string) => c.info.get(loteId)?.salidas[destinoId];
const probDe = (c: Contexto, loteId: string, destinoId: string, dia: number) =>
  salidaDe(c, loteId, destinoId)?.dias[dia - 1]?.prob ?? 0;

type Ventana = { desdeDia: number; hastaDia: number };

function ventanaDe(fecha: string, s: Solicitud): Ventana {
  return { desdeDia: Math.max(1, diaDe(fecha, s.desde)), hastaDia: Math.min(DIAS, diaDe(fecha, s.hasta)) };
}

/** ¿Puede cargar el lote para la solicitud ese día? Si no, por qué. */
function motivoFuera(c: Contexto, loteId: string, s: Solicitud, v: Ventana, dia: number): MotivoFuera | null {
  const i = c.info.get(loteId)!;
  const salida = i.salidas[s.destinoId];
  if (!salida || !salida.enRed) return "lejos";
  if (probDe(c, loteId, s.destinoId, dia) < c.e.umbral) return "barro";
  if (dia + i.corrimiento > v.hastaDia) return "atraso";
  return null;
}

/** La clave de elección del greedy: menor es mejor. */
function clave(c: Contexto, s: Solicitud, v: Ventana, loteId: string, dia: number, celdasUsadas: Set<string>): (number | string)[] {
  const i = c.info.get(loteId)!;
  const celda = i.salidas[s.destinoId]?.celda ?? "";
  const urgente = v.hastaDia <= DIAS_URGENTE;
  return [
    celdasUsadas.has(celda) ? 1 : 0,
    urgente && i.merma > 0 ? 1 : 0,
    dia <= DIAS_FIRMES ? 0 : 1,
    -probDe(c, loteId, s.destinoId, dia),
    -i.conf.puntaje,
    dia,
    loteId,
  ];
}

function comparar(a: (number | string)[], b: (number | string)[]): number {
  for (let k = 0; k < a.length; k++) {
    if (a[k] < b[k]) return -1;
    if (a[k] > b[k]) return 1;
  }
  return 0;
}

type Asignado = { loteId: string; dia: number; cupos: number };

/** Lo que dio el plan base para una solicitud. */
type Base = { rojo: boolean; motivo: string | null; asignados: Asignado[] };

/**
 * El greedy de una solicitud: en cada vuelta, cada lote con libres es candidato
 * en su primer día comprometible que todavía tiene lugar bajo el tope (contando
 * lo confirmado ese día), y se elige el mejor por `clave()`. Sin tope, ese día
 * es siempre el primero comprometible. Consume `libres`.
 */
function elegir(
  c: Contexto, s: Solicitud, v: Ventana, falta: number, dias: Map<string, number[]>,
  libres: Map<string, number>, confirmadosDia: number[],
): Asignado[] {
  const tope = s.cuposPorDia ?? Infinity;
  const usadoDia = Array<number>(DIAS).fill(0);
  const lugar = (dia: number) => Math.max(0, tope - confirmadosDia[dia - 1] - usadoDia[dia - 1]);
  const asignados: Asignado[] = [];
  const celdas = new Set<string>();
  let resta = falta;
  while (resta > 0) {
    const candidatos: { loteId: string; dia: number }[] = [];
    for (const [loteId, ds] of dias) {
      if ((libres.get(loteId) ?? 0) <= 0) continue;
      const dia = ds.find((d) => lugar(d) > 0);
      if (dia != null) candidatos.push({ loteId, dia });
    }
    if (candidatos.length === 0) break;
    candidatos.sort((a, b) => comparar(clave(c, s, v, a.loteId, a.dia, celdas), clave(c, s, v, b.loteId, b.dia, celdas)));
    const elegido = candidatos[0];
    const n = Math.min(libres.get(elegido.loteId)!, resta, lugar(elegido.dia));
    asignados.push({ loteId: elegido.loteId, dia: elegido.dia, cupos: n });
    libres.set(elegido.loteId, libres.get(elegido.loteId)! - n);
    usadoDia[elegido.dia - 1] += n;
    celdas.add(salidaDe(c, elegido.loteId, s.destinoId)?.celda ?? "");
    resta -= n;
  }
  return asignados;
}

const cuposTexto = (n: number) => (n === 1 ? "cupo" : "cupos");

/** El plan base (sin ediciones): greedy por vencimiento. Consume `libres`. */
function planBase(
  c: Contexto, orden: Solicitud[], faltan: Map<string, number>, libres: Map<string, number>,
  confirmadosDia: Map<string, number[]>,
): Map<string, Base> {
  const resultado = new Map<string, Base>();
  for (const s of orden) {
    const falta = faltan.get(s.id)!;
    const v = ventanaDe(c.e.fecha, s);
    if (falta <= 0) {
      resultado.set(s.id, { rojo: false, motivo: null, asignados: [] });
      continue;
    }
    // Los días comprometibles de cada lote del mismo grano, en la red y con libres.
    const dias = new Map<string, number[]>();
    for (const [loteId, i] of c.info) {
      if (i.lote.grano !== s.grano || (libres.get(loteId) ?? 0) <= 0) continue;
      const salida = i.salidas[s.destinoId];
      if (!salida?.enRed) continue;
      const ds = diasComprometibles(salida.dias.map((d) => d.prob), v.desdeDia, v.hastaDia, c.e.umbral, i.corrimiento);
      if (ds.length) dias.set(loteId, ds);
    }
    const juntan = [...dias.keys()].reduce((t, id) => t + libres.get(id)!, 0);
    if (juntan < falta) {
      // No se puede cubrir completa: queda en rojo y no consume lotes.
      resultado.set(s.id, {
        rojo: true,
        motivo: `Con los lotes que salen a tiempo se juntan ${juntan} de ${falta} ${cuposTexto(falta)}`,
        asignados: [],
      });
      continue;
    }
    // Los lotes alcanzan; con el tope, puede que no entren en la ventana. Se
    // prueba en seco, sin consumir.
    const conf = confirmadosDia.get(s.id) ?? Array<number>(DIAS).fill(0);
    const entran = elegir(c, s, v, falta, dias, new Map(libres), conf).reduce((t, a) => t + a.cupos, 0);
    if (entran < falta) {
      resultado.set(s.id, {
        rojo: true,
        motivo: `Con ${s.cuposPorDia} ${cuposTexto(s.cuposPorDia ?? 0)} por día, hasta el vencimiento entran ${entran} de ${falta} ${cuposTexto(falta)}`,
        asignados: [],
      });
      continue;
    }
    resultado.set(s.id, { rojo: false, motivo: null, asignados: elegir(c, s, v, falta, dias, libres, conf) });
  }
  return resultado;
}

/** Suma por lote de una lista de asignados en un día. */
function porLote(lista: Asignado[], dia: number): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of lista) if (a.dia === dia) m.set(a.loteId, (m.get(a.loteId) ?? 0) + a.cupos);
  return m;
}

/** El reparto final con las ediciones aplicadas. */
type Final = { asignados: Asignado[]; avisos: Map<number, string[]> };

function planConEdiciones(
  c: Contexto, orden: Solicitud[], base: Map<string, Base>, cuposDia: Map<string, number[]>,
  confirmadosDia: Map<string, number[]>, libres: Map<string, number>,
): Map<string, Final> {
  const final = new Map<string, Final>(orden.map((s) => [s.id, { asignados: [], avisos: new Map() }]));
  const aviso = (sid: string, dia: number, texto: string) => {
    const f = final.get(sid)!;
    const lista = f.avisos.get(dia) ?? [];
    if (!lista.includes(texto)) lista.push(texto);
    f.avisos.set(dia, lista);
  };
  const lugar = (sid: string, dia: number) => {
    const ocupado = final.get(sid)!.asignados.filter((a) => a.dia === dia).reduce((t, a) => t + a.cupos, 0);
    return cuposDia.get(sid)![dia - 1] - confirmadosDia.get(sid)![dia - 1] - ocupado;
  };
  const tomar = (sid: string, loteId: string, dia: number, n: number) => {
    if (n <= 0) return;
    final.get(sid)!.asignados.push({ loteId, dia, cupos: n });
    libres.set(loteId, (libres.get(loteId) ?? 0) - n);
  };

  // 1. Primero los días editados de todas las solicitudes: son lo que el
  //    corredor decidió. Se recortan a lo que se puede.
  for (const s of orden) {
    const v = ventanaDe(c.e.fecha, s);
    for (const [diaTexto, reparto] of Object.entries(c.e.ediciones[s.id] ?? {})) {
      const dia = Number(diaTexto);
      if (!(dia >= v.desdeDia && dia <= v.hastaDia)) continue;
      for (const [loteId, pedido] of Object.entries(reparto)) {
        if (!(pedido > 0)) continue;
        const i = c.info.get(loteId);
        if (!i || i.lote.grano !== s.grano) continue;
        if (motivoFuera(c, loteId, s, v, dia)) {
          aviso(s.id, dia, `${nombreCorto(i.lote.productor)} no puede cargar ese día`);
          continue;
        }
        const n = Math.min(pedido, libres.get(loteId) ?? 0, lugar(s.id, dia));
        if (n < pedido) aviso(s.id, dia, `${nombreCorto(i.lote.productor)} no tiene más mercadería disponible`);
        tomar(s.id, loteId, dia, n);
      }
    }
  }

  // 2. Después, los días sin editar: se mantiene lo del plan base si el lote
  //    todavía tiene, y lo que falta se vuelve a llenar con la misma clave.
  for (const s of orden) {
    const b = base.get(s.id)!;
    const v = ventanaDe(c.e.fecha, s);
    const editados = new Set(Object.keys(c.e.ediciones[s.id] ?? {}).map(Number));
    for (let dia = v.desdeDia; dia <= v.hastaDia; dia++) {
      if (editados.has(dia)) continue;
      for (const [loteId, n] of porLote(b.asignados, dia)) {
        tomar(s.id, loteId, dia, Math.min(n, libres.get(loteId) ?? 0, lugar(s.id, dia)));
      }
      let falta = lugar(s.id, dia);
      if (falta <= 0) continue;
      const celdas = new Set(final.get(s.id)!.asignados.map((a) => salidaDe(c, a.loteId, s.destinoId)?.celda ?? ""));
      const aptos = [...c.info.keys()]
        .filter((id) => c.info.get(id)!.lote.grano === s.grano && (libres.get(id) ?? 0) > 0 && !motivoFuera(c, id, s, v, dia))
        .sort((a, z) => comparar(clave(c, s, v, a, dia, celdas), clave(c, s, v, z, dia, celdas)));
      for (const id of aptos) {
        if (falta <= 0) break;
        const n = Math.min(libres.get(id)!, falta);
        tomar(s.id, id, dia, n);
        falta -= n;
      }
      if (falta > 0) aviso(s.id, dia, "Un cambio en otra solicitud usó el lote de este día");
    }
  }
  return final;
}

// --- explicación ---

function explicar(
  c: Contexto, s: Solicitud, v: Ventana, loteId: string, dia: number, otros: Asignado[],
): { frase: string; motivos: string[] } {
  const { fecha, umbral } = c.e;
  const i = c.info.get(loteId)!;
  const salida = i.salidas[s.destinoId]!;
  const p = (d: number) => salida.dias[d - 1]?.prob ?? 0;
  const productor = nombreCorto(i.lote.productor);
  const motivos: { prioridad: number; texto: string }[] = [];

  // Corte que viene: el día siguiente no sale y llueve.
  if (dia + 1 <= DIAS && p(dia + 1) < umbral) {
    const mm = c.e.clima[salida.celda]?.[dia] ?? 0;
    if (mm >= 1) {
      let vuelve: number | null = null;
      for (let d = dia + 2; d <= DIAS; d++) if (p(d) >= umbral) { vuelve = d; break; }
      const secado = vuelve == null
        ? "no vuelve a salir esta semana"
        : `su camino tarda ${vuelve - (dia + 1)} ${vuelve - (dia + 1) === 1 ? "día" : "días"} en secarse`;
      motivos.push({ prioridad: 0, texto: `${nombreDia(fecha, dia + 1)} llueve ${Math.round(mm)} mm y ${secado}` });
    }
  }
  // Espera: antes, dentro de la ventana, el camino tenía barro.
  let ultimoBarro: number | null = null;
  for (let d = v.desdeDia; d < dia; d++) if (p(d) < umbral) ultimoBarro = d;
  if (ultimoBarro != null) motivos.push({ prioridad: 1, texto: `hasta ${nombreDia(fecha, ultimoBarro)} su camino tiene barro` });
  // Atraso del productor.
  if (i.corrimiento > 0) {
    const n = Math.round(i.conf.atrasoDias);
    motivos.push({
      prioridad: 2,
      texto: `se atrasa ${n} ${n === 1 ? "día" : "días"} en promedio: la entrega esperada es ${nombreDia(fecha, dia + i.corrimiento)}`,
    });
  }
  // Merma por humedad.
  if (i.merma > 0) {
    motivos.push({ prioridad: 3, texto: `humedad ${fmtDecimal(i.lote.humedad)} %: merma estimada ${fmtDecimal(i.merma)} % (no descuenta cupos)` });
  }
  // Zona distinta de otro lote de la misma solicitud.
  const otro = otros.find((o) => o.loteId !== loteId && salidaDe(c, o.loteId, s.destinoId)?.celda !== salida.celda);
  if (otro) {
    motivos.push({
      prioridad: 4,
      texto: `está en otra zona que ${nombreCorto(c.info.get(otro.loteId)!.lote.productor)}: reparte el riesgo de lluvia`,
    });
  }
  // Confianza, distancia y tiempo.
  const sd = salida.dias[dia - 1];
  const partes = [`${Math.round(p(dia) * 100)} % de los escenarios sin barro`];
  if (sd?.largoM != null) partes.push(`${fmtDecimal(sd.largoM / 1000)} km`);
  if (sd?.minutos != null) partes.push(`${fmtMinutos(sd.minutos)} hasta el puerto`);
  motivos.push({ prioridad: 5, texto: partes.join(", ").replace(/, ([^,]*)$/, " y $1") });

  motivos.sort((a, b) => a.prioridad - b.prioridad);
  return {
    frase: `Traé a ${productor} ${nombreDia(fecha, dia)}: ${motivos[0].texto}`,
    motivos: motivos.map((m) => m.texto),
  };
}

const fmtDecimal = (n: number) => (Math.round(n * 10) / 10).toLocaleString("es-AR");

function fmtMinutos(minutos: number): string {
  const m = Math.round(minutos);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

// --- ranking del día ---

/**
 * El ranking de los lotes del grano para una solicitud y un día: primero los que
 * reciben cupo, después los que pueden cargar pero no reciben, y al final los
 * que no pueden cargar, con el motivo.
 */
export function rankingDelDia(
  c: Contexto, s: Solicitud, v: Ventana, dia: number, asignados: Asignado[], baseAsignados: Asignado[],
  confirmados: Map<string, number>, libres: Map<string, number>, anterior: Map<string, number> | null,
): FilaRanking[] {
  const hoy = porLote(asignados, dia);
  const sugeridoHoy = porLote(baseAsignados, dia);
  const filas: FilaRanking[] = [];
  for (const [loteId, i] of c.info) {
    if (i.lote.grano !== s.grano) continue;
    const enConfirmados = confirmados.get(loteId) ?? 0;
    const n = (hoy.get(loteId) ?? 0) + enConfirmados;
    const prob = probDe(c, loteId, s.destinoId, dia);
    let motivo = n > 0 ? null : motivoFuera(c, loteId, s, v, dia);
    if (!motivo && n === 0 && (libres.get(loteId) ?? 0) <= 0 && !asignados.some((a) => a.loteId === loteId)) {
      motivo = "sin_mercaderia";
    }
    let saleEl: number | null = null;
    let nota: string | null = null;
    if (motivo === "barro") {
      for (let d = dia + 1; d <= DIAS; d++) if (probDe(c, loteId, s.destinoId, d) >= c.e.umbral) { saleEl = d; break; }
      nota = saleEl == null ? "Camino con barro: no sale esta semana" : `Camino con barro: sale ${nombreDia(c.e.fecha, saleEl)}`;
    } else if (motivo === "atraso") nota = "Con su atraso no llega a la ventana";
    else if (motivo === "sin_mercaderia") nota = "Sin mercadería disponible";
    else if (motivo === "lejos") nota = "Lejos de un camino apto";
    else if (n === 0) {
      const otroDia = asignados.find((a) => a.loteId === loteId);
      nota = (sugeridoHoy.get(loteId) ?? 0) > 0
        ? "Le quitaste el cupo"
        : otroDia ? `Recibe cupo ${nombreDia(c.e.fecha, otroDia.dia)}` : "En fila para otro día";
    }
    filas.push({
      loteId, grupo: n > 0 ? "cupo" : motivo ? "fuera" : "apto", cupos: n, sugeridos: (sugeridoHoy.get(loteId) ?? 0) + enConfirmados,
      confirmado: enConfirmados > 0, motivo, nota, saleEl, prob, rank: 0, mov: 0,
    });
  }
  const grupo = { cupo: 0, apto: 1, fuera: 2 };
  const vacio = new Set<string>();
  filas.sort((a, b) =>
    grupo[a.grupo] - grupo[b.grupo] ||
    comparar(clave(c, s, v, a.loteId, dia, vacio).slice(2), clave(c, s, v, b.loteId, dia, vacio).slice(2)));
  filas.forEach((f, k) => {
    f.rank = k + 1;
    f.mov = anterior?.has(f.loteId) ? anterior.get(f.loteId)! - f.rank : 0;
  });
  return filas;
}

// --- plan B ---

/** Un lote de reemplazo que puede cargar el mismo día: cambiarlo no mueve los cupos del día. */
function planB(c: Contexto, s: Solicitud, v: Ventana, sug: Asignado, usados: Set<string>, libres: Map<string, number>): PlanB | null {
  let mejor: { loteId: string; k: (number | string)[] } | null = null;
  for (const [loteId, i] of c.info) {
    if (i.lote.grano !== s.grano || usados.has(loteId) || (libres.get(loteId) ?? 0) <= 0) continue;
    if (motivoFuera(c, loteId, s, v, sug.dia)) continue;
    // Preferir los que cubren todos los cupos de la sugerencia.
    const k = [(libres.get(loteId) ?? 0) >= sug.cupos ? 0 : 1, ...clave(c, s, v, loteId, sug.dia, new Set())];
    if (!mejor || comparar(k, mejor.k) < 0) mejor = { loteId, k };
  }
  if (!mejor) return null;
  return {
    loteId: mejor.loteId,
    productor: c.info.get(mejor.loteId)!.lote.productor,
    dia: sug.dia,
    prob: probDe(c, mejor.loteId, s.destinoId, sug.dia),
    libres: libres.get(mejor.loteId) ?? 0,
  };
}

// --- sugerir ---

/** El plan de todas las solicitudes, ordenado: rojo, amarillo, verde y, dentro de cada uno, por vencimiento. */
export function sugerir(e: EntradaSugerencias): ResultadoSolicitud[] {
  const info = new Map<string, InfoLote>();
  for (const lote of e.lotes) {
    if (!lote.confirmado) continue;
    const conf = confiabilidad(e.historial, lote.productor);
    const salidas: Record<string, SalidaLote | undefined> = {};
    for (const [destinoId, tabla] of Object.entries(e.tablas)) salidas[destinoId] = tabla.lotes.find((l) => l.id === lote.id);
    info.set(lote.id, {
      lote, conf, corrimiento: Math.round(conf.atrasoDias), merma: merma(lote.humedad, e.humedadBase[lote.grano]), salidas,
    });
  }
  const c: Contexto = { e, info };

  // Lo confirmado: descuenta de los lotes y de las solicitudes.
  const libresIniciales = new Map<string, number>();
  for (const [id, i] of info) libresIniciales.set(id, cupos(i.lote.toneladas));
  const confirmadosPorSolicitud = new Map<string, Asignado[]>();
  for (const a of e.asignaciones) {
    if (a.estado === "quitada") continue;
    const n = a.toneladas / TN_CAMION;
    if (libresIniciales.has(a.loteId)) libresIniciales.set(a.loteId, libresIniciales.get(a.loteId)! - n);
    const lista = confirmadosPorSolicitud.get(a.solicitudId) ?? [];
    lista.push({ loteId: a.loteId, dia: diaDe(e.fecha, a.dia), cupos: n });
    confirmadosPorSolicitud.set(a.solicitudId, lista);
  }
  const faltan = new Map<string, number>();
  for (const s of e.solicitudes) {
    const confirmados = (confirmadosPorSolicitud.get(s.id) ?? []).reduce((t, a) => t + a.cupos, 0);
    faltan.set(s.id, Math.max(0, cupos(s.toneladas) - confirmados));
  }

  const orden = [...e.solicitudes].sort((a, b) => a.hasta.localeCompare(b.hasta) || b.toneladas - a.toneladas || a.id.localeCompare(b.id));
  const confirmadosDia = new Map<string, number[]>();
  for (const s of orden) {
    const conf = Array<number>(DIAS).fill(0);
    for (const a of confirmadosPorSolicitud.get(s.id) ?? []) if (a.dia >= 1 && a.dia <= DIAS) conf[a.dia - 1] += a.cupos;
    confirmadosDia.set(s.id, conf);
  }
  const base = planBase(c, orden, faltan, new Map(libresIniciales), confirmadosDia);

  // Los cupos del día: confirmados más los del plan base. No cambian al editar.
  const cuposDia = new Map<string, number[]>();
  for (const s of orden) {
    const total = [...confirmadosDia.get(s.id)!];
    for (const a of base.get(s.id)!.asignados) total[a.dia - 1] += a.cupos;
    cuposDia.set(s.id, total);
  }

  const libres = new Map(libresIniciales);
  const final = planConEdiciones(c, orden, base, cuposDia, confirmadosDia, libres);

  const resultados = orden.map((s): ResultadoSolicitud => {
    const v = ventanaDe(e.fecha, s);
    const b = base.get(s.id)!;
    const f = final.get(s.id)!;
    const confirmados = confirmadosPorSolicitud.get(s.id) ?? [];
    const usados = new Set([...f.asignados, ...confirmados].map((a) => a.loteId));
    const editados = new Set(Object.keys(e.ediciones[s.id] ?? {}).map(Number));

    const aSugerencia = (a: Asignado): Sugerencia => {
      const i = info.get(a.loteId)!;
      const salida = i.salidas[s.destinoId]!;
      const sd = salida.dias[a.dia - 1];
      const prob = sd?.prob ?? 0;
      const { frase, motivos } = explicar(c, s, v, a.loteId, a.dia, f.asignados);
      const baja = a.dia > DIAS_FIRMES || prob < ALTA_CONFIANZA || i.corrimiento > 0;
      return {
        loteId: a.loteId, productor: i.lote.productor, cupos: a.cupos, dia: a.dia, fecha: fechaDeDia(e.fecha, a.dia),
        prob, editada: editados.has(a.dia), celda: salida.celda,
        km: sd?.largoM != null ? Math.round(sd.largoM / 100) / 10 : null, minutos: sd?.minutos ?? null,
        merma: i.merma, entregaEsperada: a.dia + i.corrimiento, frase, motivos,
        // El plan B no se consume: se mira con lo libre después de lo confirmado,
        // aunque otra solicitud termine usándolo.
        planB: baja ? planB(c, s, v, a, usados, libresIniciales) : null,
      };
    };

    // Semáforo, sobre el plan base.
    let semaforo: Semaforo;
    if (faltan.get(s.id)! === 0) semaforo = "verde";
    else if (b.rojo) semaforo = "rojo";
    else {
      const firmes = b.asignados.every((a) => {
        const i = info.get(a.loteId)!;
        return a.dia <= DIAS_FIRMES && probDe(c, a.loteId, s.destinoId, a.dia) >= ALTA_CONFIANZA && i.corrimiento === 0;
      });
      semaforo = firmes ? "verde" : "amarillo";
    }

    let anterior: Map<string, number> | null = null;
    const dias: DiaPlan[] = [];
    for (let dia = 1; dia <= DIAS; dia++) {
      const enVentana = dia >= v.desdeDia && dia <= v.hastaDia;
      const confHoy = porLote(confirmados, dia);
      const asignadosHoy = f.asignados.filter((a) => a.dia === dia);
      const ocupado = asignadosHoy.reduce((t, a) => t + a.cupos, 0) + confirmadosDia.get(s.id)![dia - 1];
      const ranking: FilaRanking[] = enVentana ? rankingDelDia(c, s, v, dia, f.asignados, b.asignados, confHoy, libres, anterior) : [];
      if (enVentana) anterior = new Map(ranking.map((r) => [r.loteId, r.rank]));
      dias.push({
        dia, fecha: fechaDeDia(e.fecha, dia), enVentana,
        cupos: cuposDia.get(s.id)![dia - 1],
        confirmados: [...confHoy].map(([loteId, n]) => ({ loteId, cupos: n })),
        sugeridas: asignadosHoy.map(aSugerencia),
        libres: Math.max(0, cuposDia.get(s.id)![dia - 1] - ocupado),
        editado: editados.has(dia),
        avisos: f.avisos.get(dia) ?? [],
        ranking,
      });
    }
    const confirmadosCupos = confirmados.reduce((t, a) => t + a.cupos, 0);
    return {
      solicitud: s, desdeDia: v.desdeDia, hastaDia: v.hastaDia, semaforo,
      confirmada: faltan.get(s.id)! === 0, cupos: cupos(s.toneladas), confirmadosCupos, faltan: faltan.get(s.id)!,
      dias, motivo: b.motivo,
    };
  });

  const peso: Record<Semaforo, number> = { rojo: 0, amarillo: 1, verde: 2 };
  return resultados.sort((a, b) => peso[a.semaforo] - peso[b.semaforo] || a.solicitud.hasta.localeCompare(b.solicitud.hasta));
}

/** Los cupos libres de cada lote después de lo confirmado. */
export function libresDeLotes(lotes: Lote[], asignaciones: Asignacion[]): Map<string, number> {
  const m = new Map(lotes.map((l) => [l.id, cupos(l.toneladas)]));
  for (const a of asignaciones) {
    if (a.estado === "quitada" || !m.has(a.loteId)) continue;
    m.set(a.loteId, m.get(a.loteId)! - a.toneladas / TN_CAMION);
  }
  return m;
}

/** Los cupos que le faltan a una solicitud después de lo confirmado. */
export function faltanDe(s: Solicitud, asignaciones: Asignacion[]): number {
  const confirmados = asignaciones
    .filter((a) => a.solicitudId === s.id && a.estado !== "quitada")
    .reduce((t, a) => t + a.toneladas / TN_CAMION, 0);
  return Math.max(0, cupos(s.toneladas) - confirmados);
}
