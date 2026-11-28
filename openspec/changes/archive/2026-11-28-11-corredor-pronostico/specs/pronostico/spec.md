## Purpose
Dar, para cada celda de la grilla de lluvia, la lluvia diaria de los 2 días pasados y los 7 próximos en varios escenarios, en vivo o congelada para la demo, y pasarla al modelo de transitabilidad sin cambiarlo.

## ADDED Requirements

### Requirement: Serie de 9 días por escenario
El pronóstico SHALL tener, para cada una de las 25 celdas, una serie de 9 días (anteayer, ayer y los días 1 a 7, donde el día 1 es hoy) por cada escenario, en mm con un decimal. Los dos días pasados MUST ser iguales en todos los escenarios.

#### Scenario: Largo de las series
- **WHEN** se pide el pronóstico en cualquier modo
- **THEN** `dias` tiene 9 fechas consecutivas, con `dias[2]` igual a `fecha`, y cada celda tiene `escenarios` series de 9 valores

### Requirement: Ventana de lluvia de cada día
La lluvia que usa el modelo para el día `d` (1 a 7) SHALL ser la ventana de 3 días que termina en `d`, como `Lluvias` `[anteayer, ayer, hoy]`, evaluada con el mismo `indiceLluvia()` y `estadoTramo()` de la app del productor.

#### Scenario: El día 1 es lo de hoy
- **WHEN** la serie de una celda es `[5, 30, 0, 0, 12, 0, 0, 0, 0]`
- **THEN** el día 1 da `[5, 30, 0]` y el día 3 da `[0, 0, 12]`

#### Scenario: Reusar el estado de los tramos
- **WHEN** se arma el `ArchivoLluvia` del día 2 en el escenario 0 y se llama a `estados()`
- **THEN** cada tramo tiene el estado que daría `estadoTramo()` con la ventana de su celda

### Requirement: Pronóstico en vivo con ensamble
En modo `vivo`, el servidor SHALL pedir a Open-Meteo el pronóstico por ensamble (GFS 0,25°, lluvia por hora, 7 días, hora de Argentina), sumar la lluvia por día local y tomar los dos días pasados de la lluvia de hoy de la app del productor. El resultado MUST guardarse una hora en memoria, y los pedidos simultáneos MUST compartir la misma consulta.

#### Scenario: Segundo pedido en la misma hora
- **WHEN** se pide el pronóstico vivo dos veces con menos de una hora de diferencia
- **THEN** la segunda respuesta sale de memoria, sin pedir a Open-Meteo

#### Scenario: Falla el ensamble
- **WHEN** el servicio de ensamble no responde
- **THEN** se usa el pronóstico determinístico como un solo escenario y `fuente` es `sin-ensamble`

### Requirement: Escenario congelado para la demo
En modo `demo`, el pronóstico SHALL leerse de `public/pronostico/<fecha>.json`, generado por `pnpm datos:pronostico` a partir de la lluvia real de la fecha base y los 6 días siguientes (archivo histórico de Open-Meteo). El escenario 0 MUST ser la lluvia real, y los demás, perturbaciones generadas con una semilla fija, de modo que volver a correr el script dé el mismo archivo.

#### Scenario: Reproducible
- **WHEN** se corre `pnpm datos:pronostico 2025-08-17` dos veces
- **THEN** los dos archivos son idénticos

#### Scenario: El control es lo que pasó
- **WHEN** se lee el escenario 0 del archivo congelado de 2025-08-17
- **THEN** la lluvia de cada celda el 19/08/2025 es la del archivo histórico

### Requirement: Ajustes del simulador
`aplicarAjustes()` SHALL devolver una copia del pronóstico con `mm` sumados al día indicado en todos los escenarios, en una celda o en todas, sin dejar valores negativos y sin modificar el original.

#### Scenario: Sumar lluvia a un día
- **WHEN** se aplica `{ dia: 3, mm: 30 }`
- **THEN** en todas las celdas y escenarios, el día 3 tiene 30 mm más y el original queda igual

### Requirement: API del pronóstico
`GET /api/corredor/pronostico?modo=demo|vivo` SHALL devolver el pronóstico del modo (por defecto, `demo`). Un modo desconocido MUST responder 400 con `{ error: 'Modo desconocido' }`.

#### Scenario: Modo desconocido
- **WHEN** se hace `GET /api/corredor/pronostico?modo=otro`
- **THEN** la respuesta es 400 con `{ error: 'Modo desconocido' }`
