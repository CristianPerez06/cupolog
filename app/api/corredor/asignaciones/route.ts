import { TRANSPORTISTAS } from "@/data/corredor";
import { crearAsignaciones, ErrorAlmacen, listarAsignaciones } from "@/lib/server/almacen-corredor";
import { contexto } from "@/lib/server/corredor";
import { esModoCorredor } from "@/lib/server/pronostico";
import { diaDe, faltanDe, fechaDeDia, libresDeLotes } from "@/lib/sugerencias";
import { TN_CAMION } from "@/lib/tipos-corredor";

export const dynamic = "force-dynamic";

const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status });

type Item = { loteId: string; dia: number; cupos: number };

const esItem = (x: unknown): x is Item =>
  x != null && typeof x === "object" &&
  typeof (x as Item).loteId === "string" &&
  Number.isInteger((x as Item).dia) &&
  Number.isInteger((x as Item).cupos) && (x as Item).cupos > 0;

/**
 * POST /api/corredor/asignaciones { modo, solicitudId, items: [{ loteId, dia, cupos }] }:
 * confirma el reparto de una solicitud. Se guardan todas o ninguna.
 * 400 si el pedido es inválido; 409 si choca con lo que queda (libres o faltan).
 */
export async function POST(request: Request) {
  let cuerpo: { modo?: unknown; solicitudId?: unknown; items?: unknown };
  try {
    cuerpo = await request.json();
  } catch {
    return error("Pedido inválido", 400);
  }
  const { modo, solicitudId, items } = cuerpo ?? {};
  if (!esModoCorredor(modo)) return error("Modo desconocido", 400);
  if (!Array.isArray(items) || items.length === 0 || !items.every(esItem)) return error("El reparto está vacío o es inválido", 400);

  try {
    const ctx = await contexto(modo);
    const solicitud = ctx.solicitudes.find((s) => s.id === solicitudId);
    if (!solicitud) return error("Solicitud desconocida", 400);
    const desde = Math.max(1, diaDe(ctx.fecha, solicitud.desde));
    const hasta = Math.min(7, diaDe(ctx.fecha, solicitud.hasta));

    const porLote = new Map<string, number>();
    for (const it of items) {
      const lote = ctx.lotes.find((l) => l.id === it.loteId);
      if (!lote) return error(`El lote ${it.loteId} no existe o no está confirmado`, 400);
      if (lote.grano !== solicitud.grano) return error(`El lote ${it.loteId} es de otro grano`, 400);
      if (it.dia < desde || it.dia > hasta) return error(`El día ${it.dia} está fuera de la ventana`, 400);
      porLote.set(it.loteId, (porLote.get(it.loteId) ?? 0) + it.cupos);
    }
    const libres = libresDeLotes(ctx.lotes, ctx.asignaciones);
    for (const [loteId, n] of porLote) {
      const quedan = libres.get(loteId) ?? 0;
      if (n > quedan) return error(`Al lote ${loteId} le quedan ${quedan} cupos libres y se piden ${n}`, 409);
    }
    // Tope de cupos por día: lo que se confirma más lo ya confirmado ese día.
    if (solicitud.cuposPorDia != null) {
      const porDia = new Map<number, number>();
      for (const a of ctx.asignaciones) {
        if (a.solicitudId !== solicitud.id || a.estado === "quitada") continue;
        const dia = diaDe(ctx.fecha, a.dia);
        porDia.set(dia, (porDia.get(dia) ?? 0) + a.toneladas / TN_CAMION);
      }
      for (const it of items) porDia.set(it.dia, (porDia.get(it.dia) ?? 0) + it.cupos);
      for (const [dia, n] of porDia) {
        if (n > solicitud.cuposPorDia && items.some((it) => it.dia === dia)) {
          return error(`El día ${dia} la solicitud recibe ${solicitud.cuposPorDia} cupos y se piden ${n}`, 409);
        }
      }
    }
    const total = items.reduce((t, it) => t + it.cupos, 0);
    const faltan = faltanDe(solicitud, ctx.asignaciones);
    if (total > faltan) return error(`A la solicitud le faltan ${faltan} cupos y se piden ${total}`, 409);

    // Transportistas por turno, siguiendo los que ya se asignaron en el modo.
    let turno = (await listarAsignaciones(modo)).length;
    const tabla = ctx.tablas[solicitud.destinoId];
    const creadas = await crearAsignaciones(
      items.map((it) => ({
        modo, solicitudId: solicitud.id, loteId: it.loteId, toneladas: it.cupos * TN_CAMION, dia: fechaDeDia(ctx.fecha, it.dia),
        transportista: TRANSPORTISTAS[turno++ % TRANSPORTISTAS.length],
        probAlAceptar: tabla?.lotes.find((l) => l.id === it.loteId)?.dias[it.dia - 1]?.prob ?? 0,
      })),
    );
    return Response.json({ asignaciones: creadas }, { status: 201 });
  } catch (e) {
    if (e instanceof ErrorAlmacen) return error(e.message, 400);
    return error((e as Error).message, 502);
  }
}
