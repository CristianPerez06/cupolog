## Why

Hace falta la pantalla donde todo se ve: el mapa de transitabilidad, el selector de escenario y el panel con las dos herramientas. Este cambio arma el armazón de la interfaz y el mapa. Los cambios 06 y 08 completan el contenido de las pestañas "Ruta al acopio" y "Flete de vuelta".

## What Changes

- Mapa MapLibre con OpenFreeMap Positron, caminos pintados por estado y capas para rutas, recorridos, cortes, pins y marcadores (vacías hasta que las llenen los cambios siguientes).
- Barra superior con el selector de escenario, y panel con lluvia del centro, barra y leyenda de km por estado, pestañas, sección de reportes y pie con créditos.
- Piezas genéricas que usan los cambios siguientes: un hook de pedidos que cancela el anterior, la tarjeta de "calculando", el velo y la píldora sobre el mapa, la tarjeta de error con "Reintentar", el encuadre automático, la casilla "Mostrar dónde se corta el ruteo" y los formatos es-AR.
- Panel que se sube y baja en celular.

## Capabilities

### New Capabilities
- `interfaz-mapa`: la pantalla única de la app, con el mapa, el escenario, las pestañas, los estados de carga y error, el encuadre, el panel adaptable, los formatos y los créditos.

### Modified Capabilities

## Impact

- Archivos nuevos: `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `components/App.tsx`, `components/Mapa.tsx`, `lib/cliente/formato.ts` y `scripts/copy-maplibre-worker.mjs`.
- Dependencia nueva: `maplibre-gl` v6.
- Algunos escenarios del spec (pedir solo lo de la pestaña abierta, cancelar al cambiar de acopio, el error del primer pedido de ruta) se verifican del todo cuando existen los endpoints de los cambios 06 y 08.
