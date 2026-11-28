## 1. Regla del día elegido

- [x] 1.1 Agregar `tieneCupos(r, dia)` y `primerDiaConCupos(r): number | null` en `components/corredor/seleccion.ts` (día en ventana con `cupos > 0`, sin mirar ediciones) y probarlos en `tests/seleccion.test.ts`: primer día de la ventana con cupos, primer día con cupos después de días en 0, días fuera de ventana ignorados, solicitud sin cupos (`null`) y que una edición que deja un día sin lotes con cupo no lo cambia. Verificar con `pnpm test`.

## 2. Pantalla

- [x] 2.1 `Corredor.tsx`: calcular el día elegido al renderizar (decisión 3 de `design.md`), sacar el `useEffect` de "fuera de la ventana" y la corrección del prop `dia`, y usar `primerDiaConCupos` en `elegir()`. Verificar con `pnpm typecheck`.
- [x] 2.2 `TiraDias.tsx`: deshabilitar los días en ventana con 0 cupos (con `.past`, mostrando "0 cupos" y su etiqueta) y aceptar `dia: number | null`. Verificar en el navegador que tocar un día en 0 no cambia el día elegido.
- [x] 2.3 `Reparto.tsx`: aceptar `dia: number | null` y, sin día, mostrar en un `estilos.panel` el motivo completo en lugar de `RankingDia` y `MapaRuta`. Verificar en el navegador con el sorgo de Cerealera del Sur en Pto. Gral. San Martín (demo): todos los días deshabilitados, ninguno elegido y "Con los lotes que salen a tiempo se juntan 4 de 6 cupos".

## 3. Recorrido y datos

- [x] 3.1 `Recorrido.tsx`: sacar los pasos "Cambiá de día", "El orden cambió" y "Volvé al lunes". Verificar en el navegador que el recorrido completo en demo llega a "Listo" sin pedir tocar un día deshabilitado.
- [x] 3.2 `data/corredor.ts`: actualizar el comentario del guion del recorrido (el martes 19 queda deshabilitado; el recorrido ya no lo usa).
- [x] 3.3 `docs/pendientes.md`: en el punto 1, anotar que los días sin cupos quedan deshabilitados y que con un tope diario se puede recuperar el paso de la tormenta del recorrido; en el punto 2, anotar que en Por día ya no se ven las filas de una solicitud en rojo.

## 4. Verificación

- [x] 4.1 En el navegador, en demo y en vivo, en claro y oscuro: al abrir cada una de las 8 solicitudes el día elegido es el primero con cupos; cambiar de solicitud desde la barra lleva al primer día con cupos de la nueva; − hasta dejar el día sin lotes con cupo no deshabilita el día; confirmar una solicitud que comparte lotes con otra y volver a esa otra deja un día con cupos elegido; la vista Semana no cambia.
- [x] 4.2 Correr `pnpm typecheck`, `pnpm test` y `openspec validate 16-corredor-dias-sin-cupos --strict`.
