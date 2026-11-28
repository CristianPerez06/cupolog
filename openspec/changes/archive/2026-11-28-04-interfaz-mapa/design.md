## Context

Ver proposal.md. El cliente ya puede calcular los estados (cambio 03) con `public/caminos.geojson` y `/api/lluvia`.

## Goals / Non-Goals

**Goals:** una sola pantalla que ande en celular y escritorio, y piezas reutilizables para la ruta y el flete.

**Non-Goals:** rutas, múltiples páginas o login.

## Decisions

### MapLibre y su worker
**Lección aprendida, importante:** maplibre-gl v6 arma la URL de su worker con `import.meta.url`, y Turbopack la rompe: el worker da 404, Next responde HTML y el navegador lo rechaza ("non-JavaScript MIME type"). Los marcadores se ven bien sobre un canvas vacío, y parece un problema de estilos, pero no lo es.

Solución: `scripts/copy-maplibre-worker.mjs` copia `maplibre-gl-worker.mjs` y `maplibre-gl-shared.mjs` desde `require.resolve('maplibre-gl/dist/maplibre-gl.mjs')` a `public/maplibre/` en cada `dev` y `build` (`"dev": "node scripts/copy-maplibre-worker.mjs && next dev"`, igual para `build`), con `public/maplibre/` en el `.gitignore`. `components/Mapa.tsx` llama a `setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')`. Si los archivos no están, el script falla con un mensaje claro.

### Mapa (`components/Mapa.tsx`)
- Estilo `https://tiles.openfreemap.org/styles/positron`, centro `[-60.89, -32.78]` y zoom 10,2.
- `COLORES`: verde `#2f9e5a`, amarillo `#e0a500`, rojo `#d23c2c`, pavimento `#9aa0a6`.
- Capas, en orden:
  - `caminos-pavimento`, y `caminos-tierra` con un `match` sobre la propiedad `estado`, puesta con `setFeatureState` o en los datos;
  - `ruta-normal` (gris punteada), `ruta-alt-borde` y `ruta-alt` (azul);
  - `recorrido-borde` y `recorrido`;
  - `cortes`, círculos blancos con borde rojo desde el zoom 11;
  - `pins-halo` y `pins`, rojo para cortado y amarillo para barro.
- El grosor de las líneas crece con el zoom.
- Los marcadores (campo, acopio, A, O, D y B) son elementos `Marker` del DOM con etiqueta.
- Props: `caminos`, `estados`, `rutaNormal`, `rutaAlternativa`, `recorrido`, `cortes`, `pins`, `marcadores`, `borrador`, `modo`, `encuadre`, `calculando`, `onClickMapa` y `onClickPin`.
- Clic:
  - sobre un pin en modo normal, `onClickPin`;
  - en modo pin, `onClickMapa` con el punto "imantado", el más cercano de las capas de ruta y recorrido, y si no, de la red, dentro de unos pocos px;
  - en otro caso, `onClickMapa` con el punto.
- `encuadre` es una clave de texto. Cuando cambia y no está vacía, se hace `fitBounds` de las líneas dibujadas (padding, `duration: 700`, `maxZoom: 13`), una vez por clave.
- Mientras `calculando` tiene texto: un `div.mapa-velo` con `rgba(20,20,24,0.22)`, z-index 1, `pointer-events: none` y un fundido de 0,2 s; las capas de rutas atenuadas al 30 %; y una píldora `.mapa-calculando` arriba, centrada en el área a la derecha del panel (en celular, arriba al centro).

### Panel (`components/App.tsx`)
- Estado del cliente: `escenario`, `pestana` (`'ruta' | 'flete'`), `modo` (`'normal' | 'pin' | 'campo'`), `verCortes` y `panelAbierto`.
- Carga `/caminos.geojson` una vez y `/api/lluvia?escenario=`, y calcula los estados con `useMemo`.
- `useJson(url | null, cuerpo, deps)` devuelve `{ dato, cargando, error, reintentar }`:
  - con `url` null no pide nada;
  - cancela con `AbortController` en cada cambio de deps;
  - un `AbortError` no cuenta como error;
  - una respuesta no-ok con cuerpo `{ tipo }` se toma como dato, porque el servidor manda `{ tipo: 'error', detalle }` con 502.
- Tarjeta `Calculando({ titulo, detalle })`, con girador y barra de progreso indeterminada, `role="status"` y `aria-live`.
- Orden de las tarjetas de resultado: **cargando → error → sin dato → resultado**. Si se chequea "sin dato" antes que el error, un primer pedido fallido queda girando para siempre: pasó en el deploy cuando las variables de Supabase eran de ejemplo.
- Animaciones con `prefers-reduced-motion: reduce` desactivadas.
- Resumen: lluvia de `r2c2` ("Centro del depto.: a · b · c (índice i)") o "Sin datos de lluvia de hoy: se muestra seco". Barra flex con km verde, amarillo y rojo de los tramos no pavimentados, y leyenda.
- Pie: "Umbrales de lluvia: hipótesis del modelo, se calibran con los reportes. Datos de ejemplo. Mapa © OpenStreetMap · OpenFreeMap · Ruteo Valhalla (FOSSGIS) · Lluvia Open-Meteo."
- En celular (< ~720 px) el panel es una hoja inferior con un asa (`.panel-asa`) que la sube y baja.

### Formatos (`lib/cliente/formato.ts`)
Con `Intl.NumberFormat('es-AR')`:
- `fKm` con un decimal ("5,8 km");
- `fMin` ("N min" o "H h M min");
- `fMas` con signo ("+12 min" y "−3 min", con el signo menos tipográfico);
- `fArs` en ARS sin decimales;
- `fMm` entero ("59 mm").

### Página
`app/layout.tsx` con `lang="es-AR"`, título "Transitar · ¿Llego hoy al acopio?" y `themeColor` `#f6f4ef`. `app/page.tsx` renderiza `<App />`. El cambio 09 le agrega el parámetro `demo`.

## Risks / Trade-offs

- [El geojson pesa 7,5 MB] → se sirve comprimido (~1,1 MB). Alcanza para un departamento.
- [Pedidos solapados] → se cancela siempre el anterior.
