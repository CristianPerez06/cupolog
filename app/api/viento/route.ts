import { esEscenario } from "@/lib/server/datos";
import { rafagaMaxima, vientoDe } from "@/lib/server/viento";

export const dynamic = "force-dynamic";

/** GET /api/viento?escenario=: el viento por hora y la ráfaga máxima del día; `viento: null` si no hay datos. */
export async function GET(request: Request) {
  const escenario = new URL(request.url).searchParams.get("escenario") ?? "hoy";
  if (!esEscenario(escenario)) return Response.json({ error: "Escenario desconocido" }, { status: 400 });
  const viento = await vientoDe(escenario);
  return Response.json({ viento, maxima: viento ? rafagaMaxima(viento) : null });
}
