## Why

Cada solicitud junta casi todos sus cupos en el primer día en que sus lotes salen (por ejemplo, la soja de Exportadora del Litoral pone los 6 cupos el domingo 17 y los demás días quedan en 0). Desde el cambio 16 esos días aparecen deshabilitados, así que la tira de días muestra un solo día con datos. En el diseño (`CupoLog.html`), el comprador otorga un número de cupos por día y el reparto se ve en varios días. Es el punto 1 de `docs/pendientes.md`.

## What Changes

- Cada solicitud tiene un tope de **cupos por día**: los camiones que el comprador recibe por día para esa solicitud. Es opcional; sin tope, el reparto funciona como hoy.
- El plan llena los días de la ventana en orden, desde el primero, hasta el tope de cada día (contando lo ya confirmado ese día), con los mejores lotes que pueden cargar ese día. Un lote ya no va solo a su primer día comprometible: puede ir a cualquier día de la ventana en que salga con el umbral y su entrega esperada caiga dentro.
- Una solicitud que no entra en la ventana por el tope queda en rojo con su propio motivo ("Con 3 cupos por día, hasta el vencimiento entran 7 de 10 cupos"), distinto del de los lotes que no alcanzan.
- El plan B de una sugerencia es un lote que puede cargar **el mismo día**, para que cambiarlo no pase el tope.
- El servidor rechaza una confirmación que pase el tope de algún día (409).
- La pantalla muestra el tope en el encabezado del reparto ("3 cupos por día").
- `data/corredor.ts`: cada una de las 8 solicitudes de ejemplo tiene su tope, elegido para que la demo muestre cupos en varios días, siga teniendo los tres colores y el recorrido guiado siga funcionando.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `corredor-datos`: el modelo de solicitud agrega los cupos por día (opcionales), y los datos de ejemplo los traen.
- `corredor-sugerencias`: "Fecha comprometible", "Prioridad por vencimiento", "Plan B" y "Confirmar el reparto" cambian por el tope diario; se agrega "Tope de cupos por día".

## Impact

- `lib/tipos-corredor.ts`: `Solicitud.cuposPorDia?: number`.
- `lib/sugerencias.ts`: el plan base por días con tope, el motivo del rojo por tope, el plan B del mismo día. `planConEdiciones` no cambia: los cupos del día ya salen del plan base.
- `app/api/corredor/asignaciones/route.ts`: validación del tope por día.
- `components/corredor/Reparto.tsx`: el tope en el encabezado y el motivo corto del nuevo rojo.
- `data/corredor.ts`: los topes de las 8 solicitudes y las cifras del demo en el comentario.
- `tests/sugerencias.test.ts`: casos nuevos; los existentes no tienen tope y no deberían cambiar.
- Cambian las cifras de la demo (colores y días de cada solicitud) y algunos textos del recorrido.
- Sin cambios en el almacén ni en la tabla de salida por día.
