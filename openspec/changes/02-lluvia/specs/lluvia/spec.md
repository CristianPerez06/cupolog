## Purpose
Proveer la lluvia de los últimos tres días para cada celda de una grilla sobre el departamento San Lorenzo, en vivo ("Hoy") o para escenarios históricos fijos, como entrada del modelo de transitabilidad.

## ADDED Requirements

### Requirement: Grilla de lluvia
El sistema SHALL usar una grilla de 5×5 puntos separados 0,1°, con la fila 0 al norte (lat −32,575) y la columna 0 al oeste (lon −61,075). Cada celda se identifica como `r<fila>c<columna>`, y la misma grilla MUST usarse para asignar celdas a los tramos y para pedir la lluvia.

#### Scenario: Celda central
- **WHEN** se piden las celdas de la grilla
- **THEN** la celda `r2c2` está en lat −32,775 y lon −60,875

### Requirement: Escenarios de lluvia
El sistema SHALL ofrecer tres escenarios: `hoy` (en vivo), `2025-08-20` ("Tormenta de agosto", 86 mm el 19/08) y `2025-05-19` ("Lluvia de mayo", al día siguiente de 60 mm). Cualquier otro id de escenario MUST rechazarse.

#### Scenario: Escenario desconocido
- **WHEN** se hace `GET /api/lluvia?escenario=2024-01-01`
- **THEN** la respuesta es 400 con `{ error: 'Escenario desconocido' }`

#### Scenario: Sin escenario
- **WHEN** se hace `GET /api/lluvia` sin parámetro
- **THEN** se devuelve la lluvia de `hoy`

### Requirement: Lluvia en vivo
Para `hoy`, el servidor SHALL pedir a Open-Meteo (forecast, `past_days=2`, `forecast_days=1`, zona horaria America/Argentina/Buenos_Aires) la precipitación diaria de las 25 celdas, y guardarla en memoria durante una hora. Cada celda MUST quedar como `[anteayer, ayer, hoy]` en mm, redondeados a un decimal.

#### Scenario: Segundo pedido en la misma hora
- **WHEN** se pide la lluvia de hoy dos veces con menos de una hora de diferencia
- **THEN** la segunda respuesta sale de memoria, sin pedir a Open-Meteo

#### Scenario: Open-Meteo no responde
- **WHEN** Open-Meteo devuelve error o tarda más de 6 s
- **THEN** se devuelve la última lluvia guardada, o, si no hay ninguna, un archivo sin celdas (que el modelo trata como seco)

### Requirement: Lluvia histórica
Los escenarios históricos SHALL leerse de `public/lluvia/<fecha>.json`, generados con `scripts/lluvia.mjs` desde el archivo histórico de Open-Meteo, y guardarse en memoria tras la primera lectura.

#### Scenario: Tormenta de agosto
- **WHEN** se pide el escenario `2025-08-20`
- **THEN** se devuelve el contenido de `public/lluvia/2025-08-20.json`, con la fecha y las lluvias de cada celda
