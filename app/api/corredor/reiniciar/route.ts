import { reiniciar } from "@/lib/server/almacen-corredor";

export const dynamic = "force-dynamic";

/** POST /api/corredor/reiniciar { modo: "demo" }: borra lo confirmado en la demo. Solo en demo. */
export async function POST(request: Request) {
  let cuerpo: { modo?: unknown };
  try {
    cuerpo = await request.json();
  } catch {
    return Response.json({ error: "Pedido inválido" }, { status: 400 });
  }
  if (cuerpo?.modo !== "demo") return Response.json({ error: "Solo se puede reiniciar la demo" }, { status: 400 });
  try {
    await reiniciar("demo");
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
