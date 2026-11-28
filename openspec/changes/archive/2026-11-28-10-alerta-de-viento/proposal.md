## Why

Una ráfaga fuerte de costado puede volcar un camión, sobre todo vacío, que es justo el caso del viaje de vuelta del flete. Hoy Transitar mira solo el barro: puede decir "Hoy se llega" en una tarde con ráfagas de 80 km/h cruzadas a la ruta. Open-Meteo, que ya usamos para la lluvia, da el viento por hora para la misma grilla, así que el dato está a mano.

## What Changes

- Datos de viento por hora (velocidad, ráfagas y dirección) para la grilla de 5×5: pronóstico de Open-Meteo para "Hoy" y archivo histórico para los escenarios, con un script que los deja en archivos estáticos igual que la lluvia.
- Cálculo del **viento cruzado** sobre una ruta: la componente de la ráfaga perpendicular a cada tramo, según su orientación y la hora en que el camión pasa por ahí.
- **Alerta de viento** con tres niveles (sin alerta, aviso y peligro), con umbrales que son hipótesis a calibrar: aviso desde 60 km/h de ráfaga cruzada y peligro desde 80. Con el camión **vacío**, el aviso sube a peligro.
- **Próxima ventana** con menos viento: la primera hora de salida en la que todo el viaje queda por debajo del umbral de aviso.
- **Hora de salida** elegible en la interfaz, por defecto la hora actual, para evaluar el viento y para que la demo sea reproducible.
- Alertas en la ruta al acopio (camión cargado) y en el recorrido del flete de vuelta (vacío de A a O y de D a B, cargado de O a D), y las ráfagas máximas del día en el resumen del escenario.
- Si no hay datos de viento, la ruta y el flete se calculan igual y la interfaz dice "Sin datos de viento".

Fuera de alcance: el viento **no cambia la elección de la ruta** (etapa 3) ni se usa para **costos de combustible** (etapa 2, cuando exista el costo del viaje). Tampoco cambia el modelo de transitabilidad.

## Capabilities

### New Capabilities
- `viento`: los datos de viento por hora en la grilla (en vivo e históricos), el cálculo de viento cruzado sobre una ruta, los niveles de alerta y la próxima ventana de salida.

### Modified Capabilities
- `ruta-al-acopio`: el veredicto muestra la alerta de viento de la ruta elegida.
- `flete-de-vuelta`: el recorrido de una carga incluye km y minutos por pierna, y la tarjeta muestra la alerta de viento por pierna (vacío o cargado).
- `interfaz-mapa`: selector de hora de salida y ráfagas máximas del día en el resumen del escenario.

## Impact

- **Datos:** un script nuevo de viento y los archivos `public/viento/<fecha>.json` para los escenarios.
- **Servidor:** un módulo de datos de viento (con caché de una hora para "Hoy", como la lluvia) y el endpoint nuevo `GET /api/viento`. `POST /api/flete/recorrido` agrega km y minutos por pierna. `POST /api/ruta` no cambia.
- **Interfaz:** el cálculo de la alerta corre en el navegador, sobre la ruta que ya llegó, como los estados de los caminos. Así cambiar la hora de salida es instantáneo. Cambia `components/App.tsx`, con el selector de hora y las alertas en el veredicto y en la tarjeta de la carga.
- **Externos:** un pedido más a Open-Meteo por hora para "Hoy". No hay pedidos nuevos a Valhalla ni cambios en el respaldo congelado.
- **Compatibilidad:** solo se agregan campos a las respuestas; no se quita ni cambia ninguno.
