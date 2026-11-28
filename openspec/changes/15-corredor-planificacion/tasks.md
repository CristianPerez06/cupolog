## 1. Reglas

- [ ] 1.1 Crear `lib/planificacion.ts` con `siguienteEstado`, `evaluarAsignacion` (los errores, los warnings, la entrega esperada y el nivel) e `indicadores`.
- [ ] 1.2 `tests/planificacion.test.ts`: la tabla de eventos (incluye el rechazo sobre entregada y quitada), cada alerta por separado, "me encajé" resuelto por `sali`, demorado fuera de la ventana, que ninguna evaluación cambia estado ni toneladas, cubierta a tiempo contra parcial, y la demanda por día repartida en la ventana.

## 2. API

- [ ] 2.1 Crear `GET /api/corredor/planificacion` (activas evaluadas, quitadas, indicadores y confiabilidad).
- [ ] 2.2 Crear `POST /api/corredor/eventos` (validación, 409, punto del camino para `me_encaje` en la demo) y agregar `DELETE` a `/api/corredor/asignaciones` (409 si está entregada).
- [ ] 2.3 Crear `lib/server/demo-corredor.ts` y `POST /api/corredor/demo` (`empeorar`, `mejorar`, `reiniciar`; 400 fuera de la demo). Aplicar el ajuste de la demo en `/api/corredor/sugerencias` y `/api/corredor/planificacion`.
- [ ] 2.4 Verificar con curl el ciclo: aceptar, `sali`, `me_encaje`, `sali`, `llegue`, intentar quitar (409); y aceptar otra, quitarla y ver sus toneladas libres en sugerencias.

## 3. Pantalla

- [ ] 3.1 `Indicadores` (cubiertas a tiempo, entregadas, barras de toneladas por día, en riesgo, confiabilidad).
- [ ] 3.2 `TarjetaAsignacion` (estado, probabilidades, alertas, eventos, botones según estado, Quitar) y `Planificacion.tsx` (orden por nivel, agrupado por solicitud, quitadas plegadas, barra de la demo y actualización cada 60 s y al recuperar el foco).
- [ ] 3.3 `app/corredor/planificacion/page.tsx` con el modo de la URL, y "Pronóstico actualizado (demo)" en Sugerencias.

## 4. Demo (sección 9 del plan)

- [ ] 4.1 Ajustar las cifras de `empeorar` para que, con las sugerencias aceptadas del guion, al menos una asignación pase a warning o error. Anotarlas en el design.
- [ ] 4.2 Verificar en el navegador el guion completo: arranca con los tres colores; aceptar lleva a Planificación; en el simulador, +lluvia cambia el semáforo y las fechas; "Me encajé" o "Pronóstico peor" ponen una asignación en warning o error; quitarla devuelve el lote a Sugerencias; "Reiniciar demo" vuelve al principio.
- [ ] 4.3 Correr `pnpm typecheck` y `pnpm test`, y verificar que `/` (la app del productor) sigue igual.
