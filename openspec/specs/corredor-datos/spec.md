## Purpose
Definir el modelo de la app del corredor (CupoLog), sus datos de ejemplo y dónde se guardan las asignaciones y los eventos, y darle un layout y un sistema de diseño propios, separados de la app del productor. CupoLog es la app por defecto, en `/`, y la del productor (Transitar) está en `/transitar`.

## Requirements

### Requirement: Modelo del corredor
El sistema SHALL modelar solicitudes (lugar de entrega, comprador, grano, toneladas, ventana `desde`–`hasta` y, opcionalmente, los cupos por día que recibe el comprador), lotes (productor, ubicación, grano, toneladas disponibles, humedad estimada y si está confirmado), asignaciones (solicitud, lote, toneladas, día de retiro, transportista, estado y probabilidad al confirmar), eventos del transportista (`sali`, `llegue`, `me_encaje`, `demorado`, con momento y ubicación opcional) y el historial de entregas por productor (fecha y toneladas prometidas contra las reales). El estado de una asignación MUST ser `planificada`, `en_viaje`, `entregada` o `quitada`. Un cupo SHALL equivaler a un camión de 30 t. Los cupos por día, si están, MUST ser un entero mayor que 0; si no están, la solicitud no tiene tope diario.

#### Scenario: Estado inválido
- **WHEN** se intenta guardar una asignación con estado `cancelada`
- **THEN** el almacén lo rechaza

#### Scenario: Solicitud sin tope
- **WHEN** una solicitud no tiene cupos por día
- **THEN** el reparto no le pone tope diario

### Requirement: Datos de ejemplo
`data/corredor.ts` SHALL tener 8 solicitudes repartidas en los 3 puertos del departamento (San Lorenzo, Pto. Gral. San Martín y Timbúes), con ventanas relativas al día 1 del pronóstico, cupos por día y como mucho una por combinación de lugar de entrega, comprador y grano; 36 lotes repartidos por el departamento (4 sin confirmar); el historial de entregas, los transportistas y la humedad base de cada grano (soja, maíz, trigo y sorgo). Las toneladas de las solicitudes y de los lotes MUST ser múltiplos de 30. Todos los nombres MUST ser genéricos o llevar "(ejemplo)". Cada lote MUST estar a menos de 300 m de un tramo apto para camiones. Los cupos por día de cada solicitud MUST ser menores que sus cupos totales, para que el reparto use más de un día.

#### Scenario: Ventanas en el demo
- **WHEN** se resuelven las solicitudes para el modo demo
- **THEN** sus fechas se cuentan desde el 17/08/2025 como día 1

#### Scenario: Una solicitud por combinación
- **WHEN** se eligen un lugar de entrega, un comprador y un grano
- **THEN** hay como mucho una solicitud que coincide

#### Scenario: Cupos enteros
- **WHEN** se pasan a cupos las toneladas de cualquier solicitud o lote de ejemplo
- **THEN** el resultado es un número entero

#### Scenario: Lotes sobre la red
- **WHEN** se corre el test de los datos con la red de `caminos.geojson`
- **THEN** los 36 lotes enganchan a un tramo apto a menos de 300 m

#### Scenario: Tope menor que la solicitud
- **WHEN** se mira cualquier solicitud de ejemplo
- **THEN** tiene cupos por día, y son menos que sus cupos totales

### Requirement: Solo lotes confirmados
Un lote con `confirmado: false` MUST NOT aparecer como opción para ninguna solicitud. Un lote confirmado se considera cosechado y listo.

#### Scenario: Lote sin confirmar
- **WHEN** se listan los lotes disponibles del modo
- **THEN** no aparecen los 4 sin confirmar

### Requirement: Almacén de asignaciones y eventos
Las asignaciones y los eventos SHALL guardarse en Supabase si está configurado y, si no, en memoria del servidor y en `.data/asignaciones.json` y `.data/eventos.json`. MUST estar separados por modo (`demo` o `vivo`). Crear varias asignaciones juntas MUST guardar todas o ninguna. Quitar una asignación MUST cambiar su estado a `quitada`, sin borrarla. `reiniciar(modo)` MUST borrar las asignaciones y los eventos de ese modo, y solo de ese.

#### Scenario: Persistencia local
- **WHEN** sin Supabase se crea una asignación y se reinicia el servidor
- **THEN** la asignación sigue en la lista del mismo modo

#### Scenario: Modos separados
- **WHEN** se confirma una asignación en demo
- **THEN** no aparece al listar las del modo vivo

#### Scenario: Todas o ninguna
- **WHEN** se crean tres asignaciones juntas y la tercera es inválida
- **THEN** no se guarda ninguna de las tres

### Requirement: App separada en `/`
CupoLog SHALL ser la app por defecto, en `/`, con su propio layout, con título "CupoLog", el `theme-color` de su fondo en claro y en oscuro, y estilos que no afecten a la app del productor. El layout raíz MUST quedar mínimo (html, body y estilos globales), y la app del productor MUST estar en `/transitar` y conservar su título, su descripción y su `themeColor`. La dirección vieja `/corredor` MUST llevar a `/`, conservando el modo. El modo se elige con `?modo=demo|vivo`, y por defecto es `demo`.

#### Scenario: Título del productor
- **WHEN** se abre `/transitar`
- **THEN** el título es "Transitar · ¿Llego hoy al acopio?" y el `theme-color` es `#f6f4ef`

#### Scenario: Título del corredor
- **WHEN** se abre `/`
- **THEN** el título es "CupoLog", se ve el encabezado con el logo de CupoLog, "Demo · 17/08/2025" y el botón claro/oscuro, y el modo es demo

#### Scenario: Dirección vieja
- **WHEN** se abre `/corredor?modo=vivo`
- **THEN** lleva a `/?modo=vivo`

### Requirement: Sistema de diseño de CupoLog
`/corredor` SHALL usar los tokens de color, las tipografías (Sora e Inter) y los componentes de `CupoLog.html`, con modo claro y oscuro. El modo MUST seguir al del sistema operativo hasta que el usuario lo elija con el botón, y la elección MUST recordarse entre visitas.

#### Scenario: Modo oscuro
- **WHEN** el sistema está en modo claro y el usuario toca el botón claro/oscuro
- **THEN** la pantalla pasa a los colores oscuros del diseño y, al volver a abrir `/corredor`, sigue en oscuro

#### Scenario: Sin efecto en el productor
- **WHEN** se navega de `/` a `/transitar`
- **THEN** la app del productor conserva sus colores y tipografías de siempre
