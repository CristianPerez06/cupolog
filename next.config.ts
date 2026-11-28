import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Raíz explícita: sin esto Turbopack puede inferir otra carpeta y no ver cambios en los módulos del servidor.
  turbopack: { root: path.resolve(import.meta.dirname) },
  // Los route handlers leen estos archivos del disco: hay que incluirlos en el deploy.
  outputFileTracingIncludes: {
    "/api/**": ["./public/caminos.geojson", "./public/lluvia/**", "./public/viento/**", "./public/pronostico/**", "./data/valhalla-congelado.json"],
  },
};

export default nextConfig;
