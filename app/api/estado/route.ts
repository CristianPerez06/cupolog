import { estadisticas } from "@/lib/server/valhalla-cliente";

export const dynamic = "force-dynamic";

/** GET /api/estado: si se usa Supabase y de dónde salieron los pedidos a Valhalla. */
export function GET() {
  // El cambio 07 completa `supabase`.
  return Response.json({ supabase: false, valhalla: estadisticas });
}
