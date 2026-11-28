## 1. Valhalla puro

- [x] 1.1 Crear `lib/polyline.ts` (decodificador de precisión 6) y verificar con un test que decodifica una polyline conocida.
- [x] 1.2 Crear `lib/valhalla.ts` con `cuerpoRuta`, `cuerpoMatriz`, `leerRuta`, `leerMatriz`, `esSinCamino` y `MAX_CELDAS_MATRIZ = 100`. Verificar con tests: con `dePaso` los puntos intermedios llevan `through`; 400 con 442 es "sin camino" y con 150 no; la matriz se lee en forma plana y en filas.
- [x] 1.3 Agregar `triangulo` a `lib/geo.ts` y crear `lib/exclusiones.ts` con las constantes, `Corte`, `anillos`, `excluir` y `perimetroKm`. Verificar con un test el escenario del spec: 60 cortes rojos y 3 pins dan 50 puntos y 13 triángulos, con los pins primero.

## 2. Cliente

- [x] 2.1 Crear `lib/server/valhalla-cliente.ts` con turnos, caché, respaldo, grabación, timeout, cancelación y estadísticas, `data/valhalla-congelado.json` con `{}`, `.env.example` (todas las variables opcionales) y el include en `next.config.ts`. Verificar desde `spike/` que una ruta entre dos puntos del departamento da `ok`, que repetirla sale de memoria (estadísticas) y que dos pedidos nuevos simultáneos salen separados por al menos 1,1 s.
- [x] 2.2 Verificar desde `spike/` los límites con FOSSGIS en vivo: 51 `exclude_locations` dan error 157 y 11 puntos de ruta dan 150. Documentar el resultado en el README.
- [x] 2.3 Crear `GET /api/estado` con `{ supabase: false, valhalla: estadisticas }` (el cambio 07 completa `supabase`) y verificar con curl.
