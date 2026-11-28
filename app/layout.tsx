import type { Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

// Layout mínimo, compartido por las dos apps: cada página pone su título,
// su descripción y su color de tema (la del productor, en app/page.tsx; la del
// corredor, en app/corredor/layout.tsx).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
