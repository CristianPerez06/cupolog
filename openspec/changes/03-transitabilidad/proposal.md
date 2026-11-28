## Why

El corazón del producto: decir qué caminos están transitables hoy. Con la red (01) y la lluvia (02) se calcula el estado de cada tramo, y ese mismo cálculo lo usan el mapa, la ruta y el flete.

## What Changes

- Índice de lluvia de tres días y umbrales por clase de superficie.
- Estado verde, amarillo o rojo por tramo, con el efecto de los pins (`cortado` y `barro`) a 50 m o menos.
- Funciones puras, iguales en el navegador y en el servidor, y la carga de la red en el servidor.

## Capabilities

### New Capabilities
- `transitabilidad`: el estado de cada tramo según la lluvia, la superficie y los reportes, y el resumen de km por estado.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/transitabilidad.ts` y su test, `lib/geo.ts` (geometría plana) y `lib/caminos.ts`.
- `lib/server/datos.ts` suma `caminos()` y `estadosDe()`.
- El requerimiento "Resumen de km por estado" se ve en pantalla en el cambio 04. Acá se deja calculable.
