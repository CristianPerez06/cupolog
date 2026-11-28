import { usaSupabase } from "@/lib/server/almacen";
import { estadisticas } from "@/lib/server/valhalla-cliente";

export const dynamic = "force-dynamic";

/** GET /api/estado: si se usa Supabase y de dónde salieron los pedidos a Valhalla. */
export function GET() {
  return Response.json({ supabase: usaSupabase(), valhalla: estadisticas });
}
