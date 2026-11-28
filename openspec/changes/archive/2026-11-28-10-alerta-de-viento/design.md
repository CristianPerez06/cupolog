## Context

Ver proposal.md (Why). Hoy la lluvia se resuelve así: `lib/server/datos.ts` pide a Open-Meteo el pronóstico diario para las 25 celdas de `lib/grilla.ts`, con una hora de caché y respaldo "seco", y los escenarios históricos son archivos en `public/lluvia/` generados por `scripts/lluvia.mjs`. Los estados de los caminos se calculan con una función pura (`lib/caminos.ts`) que corre igual en el navegador y en el servidor.

La ruta llega al navegador con su línea y sus minutos (`ResumenRuta` de `lib/server/rutear.ts`). El recorrido del flete (`recorrido()` en `lib/server/flete.ts`) devuelve las líneas de las piernas, pero no los minutos de cada una.

Comprobado el 28/11/2026: Open-Meteo devuelve `wind_speed_10m`, `wind_gusts_10m` y `wind_direction_10m` por hora, en km/h y grados, tanto en el pronóstico como en el archivo histórico. El 20/08/2025, en el centro del departamento, hubo ráfagas de 70,6 km/h a las 0 h que bajaron a 15 km/h a la noche.

## Goals / Non-Goals

**Goals:**
- Que cambiar la hora de salida actualice la alerta al instante, sin volver a rutear.
- Que el cálculo de la alerta sea una función pura con tests, independiente de la red.
- No agregar pedidos a Valhalla ni tocar el respaldo congelado.

**Non-Goals:**
- Viento en la elección de la ruta o en el puntaje de las alternativas.
- Costo de combustible.
- Alertas en la lista de cargas sin elegir (exigiría el recorrido de las 14 cargas).
- Efecto del viento en el secado de los caminos.

## Decisions

### 1. La alerta se calcula en el navegador
El navegador ya tiene la ruta (línea y minutos) y va a tener la grilla de viento de `GET /api/viento`. Con eso, `lib/viento.ts` calcula la alerta como lo hace `lib/caminos.ts` con los estados.

- *Alternativa:* calcularla en `POST /api/ruta` con un `horaSalida`. Cada cambio de hora volvería a correr `rutear` (las respuestas de Valhalla están en caché, pero igual se mide el barro y aparecen el velo y la tarjeta de carga). Descartada.

### 2. Datos de viento separados de la lluvia
Un módulo nuevo, `lib/server/viento.ts`, con la misma estructura que la lluvia en `datos.ts`: caché de una hora, último valor bueno como respaldo y archivos estáticos para los escenarios.

- *Alternativa:* agregar `hourly=` al pedido de lluvia. Ahorra un pedido por hora, pero acopla los dos datos: si falla el parseo del viento, se pierde la lluvia. Descartada.

Formato de `public/viento/<fecha>.json` y de la respuesta de "Hoy":

```json
{ "fecha": "2025-08-20", "horas": ["2025-08-20T00:00", "..."],
  "celdas": { "r0c0": { "raf": [70.6, "..."], "vel": ["..."], "dir": ["..."] } } }
```

"Hoy" trae 48 horas (hoy y mañana) y los escenarios 24. `GET /api/viento` agrega la ráfaga máxima del departamento, con su hora y su dirección, para el resumen.

### 3. Viento cruzado por segmento
Para cada segmento de la línea de más de 5 m:
- el rumbo sale de las coordenadas en la proyección local de `lib/geo.ts` (`aXY`);
- la celda es la más cercana al punto medio;
- la hora es la de salida más `minutos × (distancia acumulada / largo total)`;
- el viento cruzado es `ráfaga × |sen(dirección − rumbo)|`.

La dirección meteorológica es de dónde viene el viento. Como se usa el valor absoluto del seno, da lo mismo de dónde viene y hacia dónde va, y el sentido en que circula el camión tampoco importa.

- *Alternativa:* usar la ráfaga a secas, sin orientación. Avisaría igual con viento de frente, que no vuelca. Descartada: es justo lo que el usuario pidió distinguir.

### 4. Niveles y carga
`nivel(cruzadoMax, vacio)` da `peligro` desde 80 km/h, `aviso` desde 60 y, si va vacío, `aviso` pasa a `peligro`. Las constantes van en `lib/viento.ts`, documentadas como hipótesis, igual que `UMBRALES` en `lib/transitabilidad.ts`.

- **Ruta al acopio:** el camión va cargado, porque el caso de uso es sacar la cosecha.
- **Flete:** A→O vacío, O→D cargado, D→B vacío. El nivel del recorrido es el peor de las tres piernas.

### 5. Próxima ventana
Se reevalúa el recorrido completo con cada hora de salida `h + 1, h + 2, …` hasta el final de los datos (48 h para "Hoy", 24 para un escenario). Es barato: una ruta tiene unos cientos de segmentos.

### 6. Hora de salida
Estado del navegador, por defecto la hora actual en `America/Argentina/Buenos_Aires` (con `Intl.DateTimeFormat`). En un escenario histórico se usa esa hora del día del escenario. No se guarda.

## Risks / Trade-offs

- **[Resolución gruesa]** La grilla es de 0,1° (~10 km) y el modelo de Open-Meteo puede suavizar las ráfagas locales de una tormenta. → La alerta se presenta como orientativa, con los umbrales marcados como hipótesis.
- **[Ráfaga a 10 m]** El viento sobre la caja del camión (~4 m) suele ser algo menor que a 10 m. → Juega a favor de la seguridad. Se revisa al calibrar.
- **[Umbrales sin calibrar]** 60 y 80 km/h son hipótesis. → Se documentan como tales, y antes de mostrarlo a usuarios reales se busca una referencia de Vialidad o de transportistas.
- **[Hora de paso estimada]** Se asume velocidad uniforme a lo largo de la ruta. → Alcanza para la resolución horaria de los datos.
- **[Ruta "cargada" asumida]** Un productor puede ir con el camión vacío a buscar algo. → Fuera de alcance. Si aparece el caso, se agrega un selector de carga.

## Migration Plan

Solo se agregan cosas. `public/viento/` se genera con el script nuevo y se commitea, como `public/lluvia/`. Sin datos de viento, la app sigue como antes y muestra "Sin datos de viento". Para volver atrás alcanza con revertir el commit.
