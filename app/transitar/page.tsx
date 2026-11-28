import type { Metadata, Viewport } from "next";
import { App } from "@/components/App";
import { esDemo } from "@/data/demo";

export const metadata: Metadata = {
  title: "Transitar · ¿Llego hoy al acopio?",
  description: "Estado de los caminos rurales de San Lorenzo (Santa Fe) según la lluvia, y la ruta en camión con menos barro.",
};

export const viewport: Viewport = {
  themeColor: "#f6f4ef",
};

/** Transitar, la app del productor, en "/transitar". `?demo=realista|optimista` elige el campo y el acopio iniciales; cualquier otro valor es realista. */
export default async function Inicio({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { demo } = await searchParams;
  return <App demo={esDemo(demo) ? demo : "realista"} />;
}
