import { App } from "@/components/App";
import { esDemo } from "@/data/demo";

/** `?demo=realista|optimista` elige el campo y el acopio iniciales; cualquier otro valor es realista. */
export default async function Inicio({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { demo } = await searchParams;
  return <App demo={esDemo(demo) ? demo : "realista"} />;
}
