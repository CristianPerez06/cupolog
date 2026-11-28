import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { ACOPIOS } from "@/data/demo";
import { pinsParaCalcular } from "@/lib/server/almacen";
import { caminos, esEscenario, estadosDe } from "@/lib/server/datos";
import { rutear, type ResultadoRuta } from "@/lib/server/rutear";

export const dynamic = "force-dynamic";
// Con cortes, una ruta tarda de 3 a 6 s en vivo; con muchas vueltas, más.
export const maxDuration = 60;

const invalido = () => Response.json({ tipo: "error", detalle: "Pedido inválido" }, { status: 400 });

async function registrar(linea: Record<string, unknown>) {
  if (process.env.NODE_ENV === "production") return;
  try {
    const carpeta = join(process.cwd(), ".data");
    await mkdir(carpeta, { recursive: true });
    await appendFile(join(carpeta, "rutas.jsonl"), JSON.stringify(linea) + "\n");
  } catch (error) {
    console.warn(`No se pudo registrar la ruta: ${(error as Error).message}`);
  }
}

const resumen = (r: { minutos: number; rojoKm: number; rojoExtremoKm: number } | null) =>
  r && { minutos: Math.round(r.minutos), rojoKm: r.rojoKm, rojoExtremoKm: r.rojoExtremoKm };

/** POST /api/ruta { escenario, origen: { lat, lng }, acopioId } */
export async function POST(request: Request) {
  let cuerpo: { escenario?: unknown; origen?: { lat?: unknown; lng?: unknown }; acopioId?: unknown };
  try {
    cuerpo = await request.json();
  } catch {
    return invalido();
  }
  const { escenario, origen, acopioId } = cuerpo ?? {};
  const acopio = ACOPIOS.find((a) => a.id === acopioId);
  const lat = origen?.lat;
  const lng = origen?.lng;
  if (!esEscenario(escenario) || !acopio || typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return invalido();
  }

  // Si los pins no se pueden leer, se calcula sin ellos.
  const pins = await pinsParaCalcular();
  let resultado: ResultadoRuta;
  try {
    const [tramos, estados] = await Promise.all([caminos(), estadosDe(escenario, pins)]);
    resultado = await rutear([lng, lat], [acopio.lon, acopio.lat], tramos, estados, pins, request.signal);
  } catch (error) {
    if (request.signal.aborted || (error as Error).name === "AbortError") {
      // El navegador se fue: no hay a quién contestarle.
      return new Response(null, { status: 499 });
    }
    resultado = { tipo: "error", detalle: (error as Error).message };
  }
  if (request.signal.aborted) return new Response(null, { status: 499 });

  await registrar({
    cuando: new Date().toISOString(),
    escenario,
    origen: { lat, lng },
    acopioId: acopio.id,
    tipo: resultado.tipo,
    ...(resultado.tipo === "ok"
      ? {
          normal: resumen(resultado.normal),
          alternativa: resumen(resultado.alternativa),
          vueltas: resultado.vueltas,
          cortes: resultado.cortes.length,
        }
      : resultado.tipo === "error"
        ? { detalle: resultado.detalle }
        : {}),
  });

  return Response.json(resultado, { status: resultado.tipo === "error" ? 502 : 200 });
}
