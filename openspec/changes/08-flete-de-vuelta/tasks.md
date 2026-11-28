## 1. Fórmulas

- [x] 1.1 Crear `lib/flete.ts` (`desvio`, `estadoCarga` y constantes) con su test. Verificar los escenarios del spec: 10 + 20 + 40 − 60 da 10; base 4 y hoy 14 da `retirable`; acceso de 0,4 km da `cortado`; un desvío faltante da `cortado`.

## 2. Servidor

- [x] 2.1 Agregar `VIAJE` y `CARGAS` a `data/demo.ts` (los valores del diseño) y crear `lib/server/flete.ts` con `analizar`, `tiempos`, `calcularFlete` y `recorrido`. Verificar desde `spike/` que en `hoy` las 14 cargas tienen desvío y en `2025-08-20` hay cargas cortadas, y que ninguna matriz pasa de 100 celdas.
- [x] 2.2 Crear `lib/server/flete-cache.ts`, `POST /api/flete` y `POST /api/flete/recorrido` (400 si el pedido es inválido, 502 si Valhalla falla). Verificar con curl el orden de la lista en la tormenta y que el recorrido de `c13` trae tres piernas. Verificar también que el segundo pedido del flete responde en milisegundos.

## 3. Interfaz

- [x] 3.1 Completar la pestaña "Flete de vuelta" en `App.tsx` (viaje, resumen, lista, badges, recorrido, "Me interesa") con los estados de carga y error de las piezas del cambio 04, y la firma de pins en las dependencias. Verificar en el navegador que al tocar una carga se dibuja A→O→D→B con sus marcadores y que la pestaña de ruta no pide `/api/flete` (pestaña de red).
