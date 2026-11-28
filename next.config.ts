import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Los route handlers leen estos archivos del disco: hay que incluirlos en el deploy.
  outputFileTracingIncludes: {
    "/api/**": ["./public/caminos.geojson", "./public/lluvia/**", "./data/valhalla-congelado.json"],
  },
};

export default nextConfig;
