import { pinsParaCalcular } from "@/lib/server/almacen";
import { esEscenario } from "@/lib/server/datos";
import { fleteDelDia } from "@/lib/server/flete-cache";

export const dynamic = "force-dynamic";
// La primera vez tarda unos 20 s en vivo (15 rutas base y matrices).
export const maxDuration = 60;

/** POST /api/flete { escenario }: las cargas de vuelta ordenadas por desvío. */
export async function POST(request: Request) {
  const cuerpo = (await request.json().catch(() => null)) as { escenario?: unknown } | null;
  if (!esEscenario(cuerpo?.escenario)) return Response.json({ tipo: "error", detalle: "Pedido inválido" }, { status: 400 });
  const r = await fleteDelDia(cuerpo.escenario, await pinsParaCalcular());
  return Response.json(r, { status: r.tipo === "error" ? 502 : 200 });
}
