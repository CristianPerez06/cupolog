## Why

La pregunta del producto: "¿llego hoy al acopio?". Valhalla elige la ruta más rápida sin saber del barro. Hay que medir cuánto barro tiene esa ruta y, si pasa por barro o por un camino reportado como cortado, buscar la alternativa con menos barro y decirlo claro.

## What Changes

- Medición del barro de una ruta sobre la red: solapes con tramos rojos y amarillos, sin contar la tierra paralela a un asfalto que la ruta ya recorre.
- Salida del campo y llegada al acopio hasta el primer cruce: su barro se informa aparte y no se corta.
- Búsqueda de alternativa cortando lo rojo (hasta 8 vueltas, con reintento por mitades), y un camino con menos barro calculado con Dijkstra sobre la red local como segunda opción.
- `POST /api/ruta` con cancelación (499) y registro en `.data/rutas.jsonl` en desarrollo.
- La pestaña "Ruta al acopio": campo de origen elegible en el mapa, selector de acopio, veredicto, tabla y rutas en el mapa.
- Lista de acopios en `data/demo.ts`, y un campo de origen inicial.

## Capabilities

### New Capabilities
- `ruta-al-acopio`: la ruta en camión del campo al acopio, la medición de barro, la búsqueda de la alternativa con menos barro y su veredicto.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/server/rutear.ts`, `lib/salida.ts` y `app/api/ruta/route.ts`.
- Archivos que cambian:
  - `lib/geo.ts`: suma `LineaIndexada`, `solapes` y `preferirPavimento`.
  - `lib/exclusiones.ts`: suma `cruces`, `extremos`, `enExtremos`, `cortable`, `puntosDeCorte` y `nuevosCortes`.
  - `data/demo.ts`: suma `ACOPIOS`.
  - `components/App.tsx` y `components/Mapa.tsx`.
- Usa `ruta()` del cambio 05 y `estadosDe()` del 03. Los pins (cambio 07) se reciben como parámetro, por ahora una lista vacía.
