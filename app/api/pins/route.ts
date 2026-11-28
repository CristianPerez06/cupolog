import { borrarPin, borrarTodos, crearPin, listarPins, versionPins } from "@/lib/server/almacen";

export const dynamic = "force-dynamic";

const MAX_NOTA = 200;

const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status });

/** GET /api/pins: los pins por fecha de creación y la versión. */
export async function GET() {
  try {
    return Response.json({ pins: await listarPins(), version: versionPins() });
  } catch (e) {
    return error((e as Error).message, 502);
  }
}

/** POST /api/pins { lat, lon, tipo: 'cortado' | 'barro', nota? } */
export async function POST(request: Request) {
  let cuerpo: { lat?: unknown; lon?: unknown; tipo?: unknown; nota?: unknown };
  try {
    cuerpo = await request.json();
  } catch {
    return error("Pedido inválido", 400);
  }
  const { lat, lon, tipo, nota } = cuerpo ?? {};
  if (
    typeof lat !== "number" || !Number.isFinite(lat) ||
    typeof lon !== "number" || !Number.isFinite(lon) ||
    (tipo !== "cortado" && tipo !== "barro")
  ) {
    return error("Pedido inválido", 400);
  }
  const limpia = typeof nota === "string" ? nota.trim().slice(0, MAX_NOTA).trim() : "";
  try {
    const pin = await crearPin({ lat, lon, tipo, nota: limpia || null });
    return Response.json(pin, { status: 201 });
  } catch (e) {
    return error((e as Error).message, 502);
  }
}

/** DELETE /api/pins?id=<id> borra uno; ?todos=1 borra todos. */
export async function DELETE(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  const todos = params.get("todos") === "1";
  if (!id && !todos) return error("Falta id", 400);
  try {
    if (todos) await borrarTodos();
    else await borrarPin(id!);
    return Response.json({ ok: true, version: versionPins() });
  } catch (e) {
    return error((e as Error).message, 502);
  }
}
