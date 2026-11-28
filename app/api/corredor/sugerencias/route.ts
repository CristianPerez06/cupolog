import { climaPorCelda, contexto } from "@/lib/server/corredor";
import { esModoCorredor } from "@/lib/server/pronostico";
import { confiabilidad, libresDeLotes, merma, sugerir, UMBRAL, type Ediciones } from "@/lib/sugerencias";
import { TN_CAMION } from "@/lib/tipos-corredor";

export const dynamic = "force-dynamic";

const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status });

/** Ediciones válidas: { solicitudId: { dia (1 a 7): { loteId: cupos ≥ 0 } } }. */
function esEdiciones(x: unknown): x is Ediciones {
  if (x == null || typeof x !== "object" || Array.isArray(x)) return false;
  return Object.values(x).every(
    (porDia) =>
      porDia != null && typeof porDia === "object" && !Array.isArray(porDia) &&
      Object.entries(porDia).every(
        ([dia, reparto]) =>
          /^[1-7]$/.test(dia) && reparto != null && typeof reparto === "object" && !Array.isArray(reparto) &&
          Object.values(reparto).every((n) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 100),
      ),
  );
}

/**
 * POST /api/corredor/sugerencias { modo, ediciones?, umbral? }: el plan de todas
 * las solicitudes con lo confirmado y las ediciones de la pantalla.
 */
export async function POST(request: Request) {
  let cuerpo: { modo?: unknown; ediciones?: unknown; umbral?: unknown };
  try {
    cuerpo = await request.json();
  } catch {
    return error("Pedido inválido", 400);
  }
  const { modo, ediciones = {}, umbral = UMBRAL } = cuerpo ?? {};
  if (!esModoCorredor(modo)) return error("Modo desconocido", 400);
  if (!esEdiciones(ediciones)) return error("Ediciones inválidas", 400);
  if (typeof umbral !== "number" || !(umbral >= 0.5 && umbral <= 0.95)) return error("Umbral inválido", 400);

  try {
    const ctx = await contexto(modo);
    const clima = climaPorCelda(ctx.p);
    const solicitudes = sugerir({
      fecha: ctx.fecha, solicitudes: ctx.solicitudes, lotes: ctx.lotes, asignaciones: ctx.asignaciones,
      tablas: ctx.tablas, historial: ctx.historial, humedadBase: ctx.humedadBase, clima, umbral, ediciones,
    });
    const libres = libresDeLotes(ctx.lotes, ctx.asignaciones);
    return Response.json({
      fecha: ctx.fecha,
      dias: ctx.p.dias.slice(2).map((f, i) => ({ dia: i + 1, fecha: f, firme: i < 2 })),
      umbral,
      tnCamion: TN_CAMION,
      fuente: ctx.p.fuente,
      // La tabla es provisoria hasta el cambio 12 (ver lib/server/corredor.ts).
      provisorio: true,
      destinos: ctx.destinos.map((d) => ({ id: d.id, nombre: d.nombre })),
      clima,
      solicitudes,
      lotes: ctx.lotes.map((l) => ({
        ...l,
        libres: libres.get(l.id) ?? 0,
        celda: Object.values(ctx.tablas)[0]?.lotes.find((x) => x.id === l.id)?.celda ?? null,
        salida: Object.fromEntries(Object.entries(ctx.tablas).map(([id, t]) => [id, t.lotes.find((x) => x.id === l.id) ?? null])),
        confiabilidad: confiabilidad(ctx.historial, l.productor),
        merma: merma(l.humedad, ctx.humedadBase[l.grano]),
      })),
    });
  } catch (e) {
    return error((e as Error).message, 502);
  }
}
