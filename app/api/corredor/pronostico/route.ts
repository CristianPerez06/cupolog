import { esModoCorredor, pronostico } from "@/lib/server/pronostico";

// El modo vivo cambia con el tiempo: no se prerenderiza.
export const dynamic = "force-dynamic";

/** GET /api/corredor/pronostico?modo=demo|vivo (por defecto, demo). */
export async function GET(request: Request) {
  const modo = new URL(request.url).searchParams.get("modo") ?? "demo";
  if (!esModoCorredor(modo)) {
    return Response.json({ error: "Modo desconocido" }, { status: 400 });
  }
  return Response.json(await pronostico(modo));
}
