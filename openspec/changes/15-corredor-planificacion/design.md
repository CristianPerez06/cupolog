## Context

Ver proposal.md y `docs/plan-corredor.md` (secciones 2, 6 y 9). Lo que ya está:

- Cambio 13: el almacén (`listarAsignaciones`, `cambiarEstado`, `listarEventos`, `crearEvento`, `reiniciar`), con quitar como cambio de estado.
- Cambio 14: `sugerir()`, `confiabilidad()`, `POST /api/corredor/asignaciones` con `probAlAceptar`, y el transportista por turno.
- Cambios 11 y 12: `pronostico(modo)`, `aplicarAjustes`, `medianaDelDia` y `tablaDe()`.

## Goals / Non-Goals

**Goals:** que cada asignación muestre si sigue en pie con el clima y los eventos de hoy; quitar como única acción correctiva, siempre manual; y los indicadores del plan.

**Non-Goals:** una app para el transportista (en la demo, los eventos se simulan con botones), reprogramar o reemplazar asignaciones de forma automática, notificaciones push, o seguimiento por GPS.

## Decisions

### Eventos y estados
| Evento | Desde | Estado nuevo |
|---|---|---|
| `sali` | `planificada` | `en_viaje` |
| `llegue` | `planificada`, `en_viaje` | `entregada` |
| `me_encaje` | `planificada`, `en_viaje` | `en_viaje` (queda la alerta) |
| `demorado` | `planificada`, `en_viaje` | sin cambio (queda la alerta) |

Con una asignación `entregada` o `quitada`, el evento se rechaza (409). `siguienteEstado(estado, tipo)` es una función pura. "Me encajé" se resuelve con un `sali` posterior (volvió a andar) o con `llegue`. Cada evento acepta `lat`/`lon` opcionales. En la demo, "Me encajé" usa un punto del camino del lote: el de mitad del recorrido de `caminoConMenosBarro`.

### Evaluación de una asignación
`evaluarAsignacion({ asignacion, eventos, salida, pronostico, solicitud, lote, historial, umbral })` → `{ probActual, entregaEsperada, alertas: Alerta[], nivel: "ok" | "warning" | "error" }`, con `Alerta = { nivel, tipo, texto }`. Solo se evalúan las `planificada` y `en_viaje`. La `entregada` queda "ok" y la `quitada` no se evalúa.

`probActual` es la probabilidad del día de retiro en la tabla de hoy (con el ajuste de la demo, si hay). Si el día de retiro ya quedó antes del día 1 (en vivo, con el paso del tiempo), se usa el día 1.

**Errores:**
- `camino_cortado`: `probActual < 0,2` y no está `en_viaje`. "Ya no sale el {día}: su camino tiene barro o está cortado en casi todos los escenarios". Si hay un pin `cortado` a menos de 150 m del camino del lote (`RADIO_PIN_RUTA_M`), el texto lo dice.
- `encajado`: el último evento es `me_encaje`. "{transportista} se encajó {hace cuánto}".
- `fuera_de_ventana`: `entregaEsperada > hasta`. La entrega esperada es el día de retiro más el atraso del productor, más 1 por cada `demorado`, o el día 1 si es `planificada` y su día ya pasó. "Ya no llega a la ventana (vence el {día})".

**Warnings:**
- `bajo_confianza`: `probActual < probAlAceptar − 0,1` o `probActual < umbral`, sin llegar al error. "La confianza bajó de {antes} % a {ahora} %".
- `lluvia_en_viaje`: estado `planificada` o `en_viaje` y mediana de lluvia del día de retiro de 2 mm o más en la celda del lote o del destino. "Llueve {mm} mm el día del viaje: el grano va con lona". Es solo un aviso, porque la humedad no cambia (decisión del plan).
- `demorado`: hay un evento `demorado` desde el último `sali`. "{transportista} avisó una demora".

`nivel` es el peor de sus alertas. **Nada cambia el estado ni las toneladas por su cuenta.** Cada alerta de error sugiere "Quitala para que el lote vuelva a Sugerencias", y la acción la hace el corredor.

### Actualización con el clima
- **En vivo:** `pronostico("vivo")` se renueva cada hora (cambio 11). La pantalla vuelve a pedir `/api/corredor/planificacion` cada 60 s y al recuperar el foco. Si cambió el pronóstico, cambió la firma, y la tabla se recalcula (cambio 12).
- **En demo:** `lib/server/demo-corredor.ts` guarda un `ajusteDemo: AjusteLluvia[]` en memoria y en `.data/corredor-demo.json`. `empeorar` agrega `{ dia: 3, mm: 40 }` y `{ dia: 4, mm: 25 }` en todo el departamento (cifras a ajustar para que una asignación de la demo pase a warning o error), y `mejorar` lo deja vacío. Se aplica con `aplicarAjustes` en **las dos pantallas**, porque es "el pronóstico de hoy" y no una hipótesis. Por eso Aceptar sigue habilitado, a diferencia del simulador del cambio 14. Sugerencias muestra "Pronóstico actualizado (demo)". `reiniciar` llama a `reiniciar("demo")` del almacén y vacía el ajuste.
- `POST /api/corredor/demo` con `modo` distinto de demo da 400.

### Quitar
`DELETE /api/corredor/asignaciones?id=` cambia a `quitada`. Una asignación `entregada` no se puede quitar (409). El lote recupera las toneladas: `libres` del cambio 14 ya ignora las quitadas, así que aparece en Sugerencias al volver a pedir. Las quitadas se listan aparte, plegadas, como historial.

### Indicadores
`indicadores({ solicitudes, evaluadas, historial, dias })`:
- **Cubiertas a tiempo:** solicitudes con asignaciones activas (no quitadas) que suman sus toneladas y que no tienen ninguna con error `fuera_de_ventana`. Se muestra la cantidad y las toneladas sobre el total ("3 de 8 · 420 de 1.150 t"). Supuesto: la parcial no cuenta.
- **Entregadas:** la cantidad y las toneladas de las asignaciones `entregada`.
- **Toneladas por día:** para los días 1 a 7, las **planificadas** (suma de asignaciones activas con ese día de retiro) contra la **demanda**, que reparte en partes iguales las toneladas de cada solicitud entre los días de su ventana dentro del horizonte. Son barras CSS simples, sin librería.
- **En riesgo:** solicitudes con alguna asignación en warning o error, o sin cubrir y que vencen en el día 2 o antes.
- **Confiabilidad por productor:** de `confiabilidad()`, el atraso medio, el cumplimiento y el puntaje, solo para los productores con lotes en el plan.

### Pantalla Planificación (`/corredor/planificacion`)
- El encabezado del cambio 13 y, en modo demo, una barra con "Pronóstico peor", "Pronóstico mejor" y "Reiniciar demo".
- La fila de `Indicadores`.
- La lista de `TarjetaAsignacion`, ordenada por nivel (error, warning, ok) y después por día de retiro. Cada una muestra la solicitud y el exportador, el lote y el productor, las toneladas, el día fijo (firme o tentativo), el transportista, el estado (chip), la probabilidad al aceptar y la actual, las alertas con su color, los últimos eventos con la hora, los botones "Salí", "Llegué", "Me encajé" y "Demorado" (con el título "Simular evento del transportista") según el estado, y "Quitar".
- Agrupada por solicitud, se puede plegar. "Quitadas" va al final, plegada.

## Supuestos (sección 11 del plan)

- **Entrega parcial:** no cuenta como cubierta en los indicadores.
- **Qué pasa cuando no se cumple una solicitud:** solo se marca (error `fuera_de_ventana` o rojo en Sugerencias). No hay penalidades (fuera de alcance).

## Risks / Trade-offs

- [El día pasa en vivo] → un `planificada` cuyo día ya pasó sin `sali` da `fuera_de_ventana` si ya no llega. Si todavía llega, solo se evalúa con el día 1. Se acepta.
- [Ajuste de la demo en memoria en Vercel] → cada instancia puede tener el suyo. Para la demo local alcanza. Si hace falta, se puede mover a Supabase.
- [Polling cada 60 s] → es barato: la tabla está en caché y la evaluación es pura.
