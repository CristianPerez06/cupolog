## Purpose
Definir el modelo de la app del corredor, sus datos de ejemplo y dónde se guardan las asignaciones y los eventos, y darle a `/corredor` un layout propio, separado de la app del productor.

## ADDED Requirements

### Requirement: Modelo del corredor
El sistema SHALL modelar solicitudes (exportador, grano, toneladas y ventana `desde`–`hasta`), lotes (productor, ubicación, grano, toneladas disponibles, humedad estimada y si está confirmado), asignaciones (solicitud, lote, toneladas, día de retiro, transportista, estado y probabilidad al aceptar), eventos del transportista (`sali`, `llegue`, `me_encaje`, `demorado`, con momento y ubicación opcional) y el historial de entregas por productor (fecha y toneladas prometidas contra las reales). El estado de una asignación MUST ser `planificada`, `en_viaje`, `entregada` o `quitada`.

#### Scenario: Estado inválido
- **WHEN** se intenta guardar una asignación con estado `cancelada`
- **THEN** el almacén lo rechaza

### Requirement: Datos de ejemplo
`data/corredor.ts` SHALL tener 8 solicitudes con ventanas relativas al día 1 del pronóstico, 36 lotes repartidos por el departamento (4 sin confirmar), el historial de entregas, los transportistas y la humedad base de cada grano. Todos los nombres MUST ser genéricos o llevar "(ejemplo)". Cada lote MUST estar a menos de 300 m de un tramo apto para camiones.

#### Scenario: Ventanas en el demo
- **WHEN** se resuelven las solicitudes para el modo demo
- **THEN** sus fechas se cuentan desde el 17/08/2025 como día 1

#### Scenario: Lotes sobre la red
- **WHEN** se corre el test de los datos con la red de `caminos.geojson`
- **THEN** los 36 lotes enganchan a un tramo apto a menos de 300 m

### Requirement: Solo lotes confirmados
Un lote con `confirmado: false` MUST NOT aparecer como opción para ninguna solicitud. Un lote confirmado se considera cosechado y listo.

#### Scenario: Lote sin confirmar
- **WHEN** se listan los lotes disponibles del modo
- **THEN** no aparecen los 4 sin confirmar

### Requirement: Almacén de asignaciones y eventos
Las asignaciones y los eventos SHALL guardarse en Supabase si está configurado y, si no, en memoria del servidor y en `.data/asignaciones.json` y `.data/eventos.json`. MUST estar separados por modo (`demo` o `vivo`). Quitar una asignación MUST cambiar su estado a `quitada`, sin borrarla. `reiniciar(modo)` MUST borrar las asignaciones y los eventos de ese modo, y solo de ese.

#### Scenario: Persistencia local
- **WHEN** sin Supabase se crea una asignación y se reinicia el servidor
- **THEN** la asignación sigue en la lista del mismo modo

#### Scenario: Modos separados
- **WHEN** se acepta una asignación en demo
- **THEN** no aparece al listar las del modo vivo

### Requirement: App separada en `/corredor`
`/corredor` SHALL tener su propio layout, con título "Transitar · Corredor", su propio color de tema y estilos que no afecten a la app del productor. El layout raíz MUST quedar mínimo (html, body y estilos globales), y la página del productor MUST conservar su título, su descripción y su `themeColor`. El modo se elige con `?modo=demo|vivo`, y por defecto es `demo`.

#### Scenario: Título del productor
- **WHEN** se abre `/`
- **THEN** el título es "Transitar · ¿Llego hoy al acopio?" y el `theme-color` es `#f6f4ef`

#### Scenario: Título del corredor
- **WHEN** se abre `/corredor`
- **THEN** el título es "Transitar · Corredor", se ve el encabezado con "Sugerencias" y "Planificación", y el modo es demo
