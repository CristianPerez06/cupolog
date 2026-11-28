import { LOTES } from "@/data/corredor";
import { pinsParaCalcular } from "@/lib/server/almacen";
import { caminoDe } from "@/lib/server/salida-por-dia";
import { esModoCorredor } from "@/lib/server/pronostico";

export const dynamic = "force-dynamic";

const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status });

/** GET /api/corredor/ruta?modo=&loteId=&destinoId=&dia=: el camino de un lote al destino ese día, para dibujarlo. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const modo = q.get("modo") ?? "demo";
  const dia = Number(q.get("dia"));
  const lote = LOTES.find((l) => l.id === q.get("loteId"));
  const destinoId = q.get("destinoId") ?? "";
  if (!esModoCorredor(modo)) return error("Modo desconocido", 400);
  if (!lote) return error("Lote desconocido", 400);
  if (!Number.isInteger(dia) || dia < 1 || dia > 7) return error("Día inválido", 400);
  try {
    const camino = await caminoDe({ modo, destinoId, punto: lote, dia, pins: await pinsParaCalcular() });
    if (!camino) return error("No hay camino entre el lote y el destino", 404);
    return Response.json(camino);
  } catch (e) {
    return error((e as Error).message, 502);
  }
}
