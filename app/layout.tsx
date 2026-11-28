import type { Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

// Layout mínimo, compartido por las dos apps: cada una pone su título, su
// descripción y su color de tema. CupoLog, la app por defecto, vive en "/"
// (app/(cupolog)/layout.tsx); la del productor, Transitar, en "/transitar"
// (app/transitar/page.tsx).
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
