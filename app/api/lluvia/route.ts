import { esEscenario, lluvia } from "@/lib/server/datos";

// "hoy" cambia con el tiempo: no se prerenderiza.
export const dynamic = "force-dynamic";

/** GET /api/lluvia?escenario=hoy|2025-08-20|2025-05-19 (por defecto, hoy). */
export async function GET(request: Request) {
  const escenario = new URL(request.url).searchParams.get("escenario") ?? "hoy";
  if (!esEscenario(escenario)) {
    return Response.json({ error: "Escenario desconocido" }, { status: 400 });
  }
  return Response.json(await lluvia(escenario));
}
