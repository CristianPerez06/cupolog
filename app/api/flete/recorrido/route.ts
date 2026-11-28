import { CARGAS, VIAJE } from "@/data/demo";
import { pinsParaCalcular } from "@/lib/server/almacen";
import { esEscenario } from "@/lib/server/datos";
import { recorrido } from "@/lib/server/flete";
import { fleteDelDia } from "@/lib/server/flete-cache";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** POST /api/flete/recorrido { escenario, cargaId }: A → O → D → B con los cortes del flete. */
export async function POST(request: Request) {
  const cuerpo = (await request.json().catch(() => null)) as { escenario?: unknown; cargaId?: unknown } | null;
  const carga = CARGAS.find((c) => c.id === cuerpo?.cargaId);
  if (!esEscenario(cuerpo?.escenario) || !carga) return Response.json({ tipo: "error", detalle: "Pedido inválido" }, { status: 400 });
  // Usa los cortes del flete ya calculado para el mismo escenario y pins.
  const flete = await fleteDelDia(cuerpo.escenario, await pinsParaCalcular());
  const cortes = flete.tipo === "ok" ? flete.cortes : [];
  try {
    const r = await recorrido(VIAJE, carga, cortes, request.signal);
    return Response.json(r, { status: r.tipo === "error" ? 502 : 200 });
  } catch (error) {
    if (request.signal.aborted || (error as Error).name === "AbortError") return new Response(null, { status: 499 });
    return Response.json({ tipo: "error", detalle: (error as Error).message }, { status: 502 });
  }
}
