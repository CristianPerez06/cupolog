import { Corredor } from "@/components/corredor/Corredor";
import { fechaDelModo } from "@/lib/server/corredor";
import { esModoCorredor } from "@/lib/server/pronostico";
import type { ModoCorredor } from "@/lib/tipos";

const ddmmaaaa = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** CupoLog, en "/". `?modo=vivo` usa el pronóstico de hoy; cualquier otro valor, la demo. */
export default async function PaginaCorredor({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { modo: pedido } = await searchParams;
  const modo: ModoCorredor = esModoCorredor(pedido) ? pedido : "demo";
  const etiqueta = `${modo === "demo" ? "Demo" : "En vivo"} · ${ddmmaaaa(fechaDelModo(modo))}`;
  return <Corredor modo={modo} etiqueta={etiqueta} />;
}
