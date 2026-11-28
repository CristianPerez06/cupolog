## 1. Datos de viento

- [ ] 1.1 Crear `scripts/viento.mjs`, que baja del archivo histórico de Open-Meteo las 24 h de ráfaga, velocidad y dirección de cada escenario para las 25 celdas y escribe `public/viento/<fecha>.json`. Agregar `datos:viento` a package.json. Verificar que `public/viento/2025-08-20.json` tenga 24 horas por celda y una ráfaga de ~70 km/h en `r2c2` a las 0 h.
- [ ] 1.2 Generar `public/viento/2025-08-20.json` y `public/viento/2025-05-19.json`, y verificar que los dos existen con las 25 celdas.
- [ ] 1.3 Agregar los tipos `ArchivoViento` y `AlertaViento` en `lib/tipos.ts`, y verificar con `pnpm typecheck`.
- [ ] 1.4 Crear `lib/server/viento.ts` con `vientoDe(escenario)`: pronóstico de 48 h para "Hoy" con caché de una hora y el último valor como respaldo, y archivos estáticos para los escenarios. Devuelve null si no hay datos. Verificar llamándolo para los tres escenarios desde un script en `spike/`.
- [ ] 1.5 Crear `GET /api/viento?escenario=` con los datos y la ráfaga máxima del departamento (hora y dirección), con 400 para un escenario desconocido. Verificar con curl los tres escenarios y uno inválido.

## 2. Cálculo de la alerta

- [ ] 2.1 Crear `lib/viento.ts` con el viento cruzado de un segmento (`ráfaga × |sen(dirección − rumbo)|`) y verificar con tests de vitest los casos de frente (0) y de costado (100 %) del spec.
- [ ] 2.2 Agregar `evaluarPiernas(piernas, viento, horaSalida)`, que recorre cada pierna con su carga (vacío o cargado), estima la hora de paso por la distancia acumulada y devuelve nivel, cruzado máximo, hora, dirección, pierna y km en aviso y en peligro. Verificar con tests: cargado con 65 km/h da `aviso`, vacío con 65 km/h da `peligro`, 40 km/h da `ninguno`, y un viaje que cruza un cambio de hora usa las dos horas.
- [ ] 2.3 Agregar la búsqueda de la próxima ventana (hora por hora hasta el final de los datos) y verificar con tests los casos "afloja a las 18 h" y "sin ventana".
- [ ] 2.4 Manejar la falta de datos (`viento` null) devolviendo una alerta "sin datos" en lugar de `ninguno`, y verificarlo con un test.

## 3. Recorrido del flete

- [ ] 3.1 Agregar km y minutos por pierna a la respuesta de `recorrido()` en `lib/server/flete.ts` y a `POST /api/flete/recorrido`, sin quitar campos. Verificar con curl que el recorrido de `c01` trae tres piernas con línea, km y minutos.

## 4. Interfaz

- [ ] 4.1 Agregar en `components/App.tsx` el estado de la hora de salida (por defecto la hora actual en Argentina) y el selector "Salgo a las" de 0 a 23 h. Verificar en el navegador que arranca en la hora actual.
- [ ] 4.2 Pedir `/api/viento` por escenario y mostrar en el resumen la ráfaga máxima del día con su hora y su dirección, o "Sin datos de viento". Verificar en "Tormenta de agosto" que se ve la ráfaga del 20/08.
- [ ] 4.3 Calcular con `useMemo` la alerta de la ruta elegida (cargado) y mostrarla en el veredicto: amarillo para aviso, rojo para peligro, con el máximo, la hora, la dirección y la ventana. Verificar con `?demo=optimista` en "Tormenta de agosto" que a las 0 h (ráfagas de ~70 km/h) la alerta coincide con el viento cruzado calculado, y que a las 20 h (~15 km/h) no hay alerta.
- [ ] 4.4 Calcular la alerta del recorrido de la carga elegida (A→O vacío, O→D cargado, D→B vacío) y mostrarla en la tarjeta, con la pierna y si va vacío. Verificar en el navegador con una carga del escenario de tormenta.
- [ ] 4.5 Verificar que cambiar la hora de salida actualiza la alerta sin que aparezca el estado de carga ni se haga un `POST /api/ruta` nuevo (pestaña de red).
- [ ] 4.6 Agregar al pie que los umbrales de viento son hipótesis y el crédito de Open-Meteo para el viento, y verificarlo en pantalla.

## 5. Cierre

- [ ] 5.1 Correr `pnpm typecheck` y `pnpm test` y verificar que pasan todos.
- [ ] 5.2 Actualizar el README (datos de viento, umbrales como hipótesis) y `docs/presentacion.md` (el viento en "Cómo funciona"), y verificar que los dos mencionan el script `datos:viento`.
