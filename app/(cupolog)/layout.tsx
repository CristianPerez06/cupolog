import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import type { ReactNode } from "react";
import { ID_CONTENEDOR, SCRIPT_TEMA } from "@/components/corredor/tema";
import estilos from "@/components/corredor/corredor.module.css";

// CupoLog, la app del corredor: su título, sus colores claro y oscuro (el --bg
// de cada tema) y su sistema de diseño, separados de la app del productor.
export const metadata: Metadata = {
  title: "CupoLog",
  description: "A qué lotes darle los cupos de cada día para cumplir las solicitudes antes de que venzan.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F3F6F4" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1411" },
  ],
};

const sora = Sora({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--fuente-sora" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--fuente-inter" });

export default function LayoutCorredor({ children }: { children: ReactNode }) {
  return (
    // El script pone data-theme antes de hidratar: por eso suppressHydrationWarning.
    <div id={ID_CONTENEDOR} className={`${estilos.corredor} ${sora.variable} ${inter.variable}`} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      {children}
    </div>
  );
}
