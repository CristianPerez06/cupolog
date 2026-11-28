## Why

En la tira de días, los días con 0 cupos se pueden elegir y muestran un ranking de lotes que no reciben nada ("Recibe cupo lun", "En fila para otro día", "Camino con barro"). Como cada solicitud junta sus cupos en uno o dos días (ver `docs/pendientes.md`, punto 1), la mayoría de los días son así, y una solicitud en rojo abre con 0 en todos los días. El corredor ve listas que no le sirven para repartir y tiene que deducir que ese día no hay nada que hacer.

## What Changes

- Los días dentro de la ventana con 0 cupos (ni confirmados ni sugeridos) aparecen deshabilitados en la tira de días y no se pueden elegir, igual que los días fuera de la ventana. Siguen mostrando "0 cupos" y la etiqueta que tienen hoy ("completo", "firme" o "tentativo").
- Al abrir una solicitud (desde el inicio, la barra de selección o al cambiar de solicitud), el día elegido es el primer día con cupos, en lugar del primer día de la ventana. Si el día elegido deja de tener cupos (por ejemplo, después de confirmar en otra solicitud), se pasa al primer día con cupos.
- Una solicitud sin cupos en ningún día (en rojo y sin nada confirmado) tiene todos los días deshabilitados y no tiene día elegido. En la vista Por día, en lugar del ranking y el mapa, se muestra solo el motivo del rojo ("Con los lotes que salen a tiempo se juntan 4 de 6 cupos"). La vista Semana no cambia.
- Se sacan del recorrido guiado de la demo los pasos "Cambiá de día" (tocar el martes, día de tormenta) y "Volvé al lunes": en la solicitud del guion el martes tiene 0 cupos y quedaría deshabilitado.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `corredor-sugerencias`: "Horizonte firme y tentativo" agrega los días sin cupos como deshabilitados y la elección automática del primer día con cupos; "Cupos del día y ranking" agrega qué se ve cuando la solicitud no tiene cupos en ningún día; "Recorrido guiado" ya no recorre el cambio de día.

## Impact

- `components/corredor/TiraDias.tsx`: deshabilitar los días con `cupos === 0`.
- `components/corredor/Corredor.tsx`: elegir el primer día con cupos al cambiar de solicitud y cuando el día elegido queda sin cupos; día elegido nulo si no hay ninguno.
- `components/corredor/Reparto.tsx`: sin día elegido, mostrar el motivo en lugar de `RankingDia` y `MapaRuta`.
- `components/corredor/seleccion.ts`: helper puro para el primer día con cupos, con su prueba.
- `components/corredor/Recorrido.tsx`: sacar los dos pasos del cambio de día.
- `data/corredor.ts`: actualizar el comentario con las cifras del guion del recorrido.
- Sin cambios en las reglas (`lib/sugerencias.ts`) ni en la API.
