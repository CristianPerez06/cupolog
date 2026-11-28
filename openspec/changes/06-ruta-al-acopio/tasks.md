## 1. Medición

- [ ] 1.1 Agregar a `lib/geo.ts` `LineaIndexada`, `solapes` y `preferirPavimento`. Verificar con tests: una ruta que recorre 500 m de un tramo da un solape de ~500 m; un cruce en esquina (menos de 60 m) no da solape; una colectora de tierra paralela a un tramo pavimentado recorrido no cuenta.
- [ ] 1.2 Agregar a `lib/exclusiones.ts` `cruces`, `extremos`, `enExtremos`, `cortable`, `puntosDeCorte` y `nuevosCortes`. Verificar con tests: la salida termina en el primer cruce a 25 m o más; el barro de la salida no es cortable; un solape largo da un corte cada ~900 m; no se repiten cortes a menos de 100 m.

## 2. Búsqueda

- [ ] 2.1 Crear `lib/salida.ts` con `caminoConMenosBarro`. Verificar desde `spike/` que en la tormenta, desde el campo inicial a `puerto-sl`, devuelve un camino con pasos y con menos barro que la ruta normal.
- [ ] 2.2 Crear `lib/server/rutear.ts` con `medir` y `rutear`. Verificar desde `spike/` que en `hoy` la ruta del campo inicial a `puerto-sl` no tiene alternativa, y que en `2025-08-20` da `sinCaminoLimpio` con unos 5,8 km de barro en la normal y unos 2,8 en la mejor (los valores pueden variar algo si cambió OSM).

## 3. API e interfaz

- [ ] 3.1 Agregar `ACOPIOS` a `data/demo.ts` y crear `POST /api/ruta` (validación, 499, 502, registro en desarrollo, `maxDuration`). Verificar con curl un pedido válido, un `acopioId` inválido (400) y un pedido cortado con `--max-time 1` que no queda en `.data/rutas.jsonl`.
- [ ] 3.2 Completar la pestaña "Ruta al acopio" en `App.tsx` (desde/hasta, `VeredictoRuta`, tabla, avisos, detalle) y dibujar las rutas y marcadores en `Mapa.tsx`. Verificar en el navegador los veredictos "Hoy se llega" (en `hoy`) y "No se llega hoy sin pasar por barro" (en la tormenta), y que la tarjeta de "calculando" y el velo aparecen mientras se calcula.
- [ ] 3.3 Verificar en el navegador que "Cambiar" y un clic en el mapa mueven el campo y recalculan, que cambiar el acopio dos veces seguidas cancela el primer pedido (pestaña de red), y que la casilla de cortes dibuja los puntos donde se cortó.
