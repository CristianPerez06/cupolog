import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Transitar",
  description: "¿Llegás hoy al acopio? Estado de los caminos rurales de San Lorenzo según la lluvia.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
