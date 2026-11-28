## Context

- `DiaPlan.cupos` (`lib/sugerencias.ts`) son los confirmados más los del plan base **sin ediciones**: no cambian al usar −/+. Por eso, si un día tiene cupos, sigue teniéndolos mientras el corredor edita, y la tira no se reacomoda bajo sus pies. Sí pueden cambiar cuando llega un plan nuevo (al confirmar otra solicitud que usaba los mismos lotes, al reiniciar la demo o al cambiar de modo).
- `Corredor.tsx` guarda el día elegido como `number` (`useState(1)`). Hoy lo corrige a `r.desdeDia` en tres lugares: en `elegir()`, en un `useEffect` cuando el día queda fuera de la ventana y en el `dia` que le pasa a `Reparto` (`r.dias[dia - 1]?.enVentana ? dia : r.desdeDia`).
- `Reparto.tsx` asume que siempre hay un `d = r.dias[p.dia - 1]` y se lo pasa a `RankingDia` y `MapaRuta`.
- En la demo, la solicitud del guion (sol-04, soja de Agroexport en Pto. Gral. San Martín) tiene `[–, 10, 0, 0, 0, 0, 0]`: su primer día de ventana ya es el día con cupos, así que el inicio del recorrido no cambia. El martes 19 (día 3), el que usa el paso "Cambiá de día", tiene 0 cupos.

## Goals / Non-Goals

**Goals:**
- Una sola regla para el día elegido, la misma en todos los caminos (abrir, cambiar de solicitud, plan nuevo).
- Que una solicitud sin cupos no rompa la vista Por día.

**Non-Goals:**
- Cambiar las reglas del reparto o el tope diario (`docs/pendientes.md`, punto 1).
- Cambiar la vista Semana: sigue mostrando los 7 días y los lotes, también para las solicitudes en rojo.
- Ocultar el −/+ deshabilitado de las filas en rojo (`docs/pendientes.md`, punto 2): con esta regla esas filas ya no se ven en Por día, pero el punto queda para la vista Semana si aplica.

## Decisions

**1. "Tiene cupos" = `d.enVentana && d.cupos > 0`.** Se usa `cupos` (confirmados + plan base) y no lo que queda después de editar, para que el −/+ nunca deshabilite el día elegido. Alternativa descartada: contar los cupos con ediciones (`ranking` con `cupos > 0`): sacarle el último cupo a un lote bloquearía el día en el que el corredor está editando y no podría devolverlo con +.

**2. Un helper puro `primerDiaConCupos(r): number | null` en `components/corredor/seleccion.ts`.** Ahí ya viven los helpers de selección del cliente, y se prueba con vitest sin montar componentes. Devuelve el número del primer día que cumple la decisión 1, o `null`.

**3. El día elegido se resuelve al renderizar, no con un efecto.** `Corredor` guarda el día que tocó el corredor y calcula `diaElegido = tieneCupos(r, dia) ? dia : primerDiaConCupos(r)`. Eso reemplaza el `useEffect` de "fuera de la ventana" y la corrección del prop: no hay un render intermedio con un día inválido y cubre el caso del plan nuevo sin código aparte. `elegir()` pone `primerDiaConCupos(nueva) ?? 1` para que al volver a una solicitud no quede el día de la anterior. El paso de la vista Semana al día (`onLote`) ya busca un día donde el lote tiene cupos, así que no cambia.

**4. Sin día elegido, `Reparto` no monta `RankingDia` ni `MapaRuta`.** Recibe `dia: number | null`; con `null` muestra un panel con el motivo (`r.motivo`, el texto completo, que el estado del encabezado acorta). `TiraDias` acepta `dia: number | null` y, con `null`, ningún botón queda `aria-pressed`. El panel usa las clases existentes (`estilos.panel`), sin estilos nuevos de diseño.

**5. Estilo del día deshabilitado: el mismo que fuera de ventana (`.past`, opacidad 0,5).** Se diferencia por el texto: muestra "0 cupos" y su etiqueta, mientras que fuera de ventana muestra "– fuera de ventana". Alternativa descartada: un estilo propio; agrega una variante visual que habría que validar con la designer sin ganar información.

**6. El recorrido saca los dos pasos del cambio de día.** Decisión del usuario. El paso siguiente ("El orden cambió", `#rlist`) también se va, porque explica el reorden del martes. El mensaje de la tormenta queda en las notas de los lotes ("Camino con barro: sale …") y en el mapa.

## Risks / Trade-offs

- [El recorrido pierde su momento más visual, el reorden por la tormenta] → Queda registrado en la nota del cambio; si se agrega el tope diario (`pendientes.md`, punto 1), el martes volvería a tener cupos y el paso se puede recuperar.
- [En una solicitud en rojo, Por día ya no explica por qué no carga cada lote] → Decisión del usuario; la vista Semana sigue marcando los lotes que no pueden cargar.
- [El escenario "Día de tormenta" del spec deja de verse en la demo] → Sigue valiendo para cualquier día con cupos y lo cubre `tests/sugerencias.test.ts` (ranking del día de tormenta), que no cambia.
- [Un plan nuevo puede mover al corredor de día sin que lo toque] → Solo pasa si el día elegido se quedó sin cupos, que es cuando no hay nada que hacer en él.
