## Why

La pantalla marca los días 1 y 2 como "firme" y los días 3 a 7 como "tentativo" (rayados), además de "completo" en los días sin cupos. Para el corredor son estados confusos: en este tablero todo está pendiente. Con el cambio 16, el único estado de un día que importa es si se puede elegir o no (deshabilitado porque está fuera de la ventana o tiene 0 cupos).

## What Changes

- La tira de días y la vista Semana dejan de mostrar "firme", "tentativo" y el rayado de los días 3 a 7. La tira tampoco muestra "completo". Lo único que distingue a un día es si está deshabilitado. El aviso de cupos libres ("1 libre") se mantiene, porque es la respuesta a una edición, no un estado del día.
- Los textos del semáforo dejan de hablar de días firmes y tentativos: verde es "Se cubre", amarillo es "Se cubre, con menos confianza" y rojo sigue igual. La regla de los colores no cambia: los días 3 a 7 siguen contando como menos confianza, porque el pronóstico es menos seguro.
- El recorrido guiado deja de explicar los días rayados y los días firmes.
- La API de sugerencias y el plan dejan de devolver el campo `firme` de cada día y de cada sugerencia.
- Las reglas del reparto no cambian.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `corredor-sugerencias`: "Horizonte firme y tentativo" pasa a "Horizonte de 7 días", sin días firmes ni tentativos; "Semáforo de solicitudes" y "Criterios de elección de lotes" nombran los días por número y no como firmes o tentativos.

## Impact

- `components/corredor/TiraDias.tsx`, `VistaSemana.tsx`, `Reparto.tsx`, `Inicio.tsx`, `Recorrido.tsx`, `tipos.ts` y `corredor.module.css` (se va el estilo `.tent`).
- `lib/sugerencias.ts`: sin `firme` en `DiaPlan` ni en `Sugerencia`; `DIAS_FIRMES` sigue como constante interna de las reglas.
- `app/api/corredor/sugerencias/route.ts`: `dias` sin `firme`.
