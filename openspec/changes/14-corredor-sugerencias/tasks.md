## 1. Reglas

- [ ] 1.1 Crear `lib/sugerencias.ts` con las constantes, `libres`/`faltan`, `confiabilidad`, `fechaComprometible`, `merma` (marcada como supuesto) y los tipos de salida.
- [ ] 1.2 Implementar `sugerir()`: orden por vencimiento, factibilidad sin consumir, clave de elección, reparto de lotes, semáforo, `explicar()` y plan B.
- [ ] 1.3 `tests/sugerencias.test.ts` con tablas armadas a mano: fecha comprometible (espera y atraso), rojo sin consumir, lote repartido, parcial que no cuenta, zona distinta, seco para lo urgente, los tres colores, la frase "antes de la lluvia", plan B sin consumir, fijado que pone en amarillo, rechazadas y un caso documentado en que el greedy no es óptimo.

## 2. API

- [ ] 2.1 Crear `POST /api/corredor/sugerencias` (validación, `tablaDe` con los lotes confirmados, asignaciones activas del modo, orden de salida y `simulacion`).
- [ ] 2.2 Crear `POST /api/corredor/asignaciones` con las validaciones (400 y 409), `probAlAceptar` sin ajustes y el transportista por turno.
- [ ] 2.3 Crear `GET /api/corredor/ruta` con `rutear()` y la mediana del día.
- [ ] 2.4 Verificar con curl: sugerencias en demo, con ajustes (`simulacion: true`) y con un cuerpo inválido (400); aceptar con toneladas de más (409) y aceptar bien (201).

## 3. Pantalla

- [ ] 3.1 `lib/cliente/formato-corredor.ts`: día de la semana es-AR ("hoy", "mañana", "el jueves"), %, t y minutos (reusa `fMin`).
- [ ] 3.2 `TarjetaSolicitud` con el semáforo, la ventana sobre el horizonte, las sugerencias, la frase, los motivos, el plan B, y aceptar, editar y rechazar.
- [ ] 3.3 `Simulador` (lluvia por día y celda, fijar lote, franja de simulación, aceptar deshabilitado, volver al pronóstico) y `TablaDias`.
- [ ] 3.4 `MapaLotes` con la mediana del día, los lotes por probabilidad, el destino y "Ver ruta".
- [ ] 3.5 `Sugerencias.tsx` con las dos columnas, el umbral, la fuente y el horizonte firme/tentativo, y `app/corredor/page.tsx` que lo usa con el modo de la URL.

## 4. Demo

- [ ] 4.1 Ajustar `data/corredor.ts` con el escenario congelado hasta tener los tres colores sin nada aceptado, y que +30 mm el día 2 cambie un color o una fecha. Anotar las cifras en un comentario.
- [ ] 4.2 Verificar en el navegador: los tres colores; aceptar una sugerencia (desaparece de las sugerencias y queda guardada); editar el día y aceptar; rechazar y deshacer; simular +30 mm el día 2 (cambia el semáforo y Aceptar se deshabilita); mapa en el día 3; `?modo=vivo`.
- [ ] 4.3 Correr `pnpm typecheck` y `pnpm test`, y verificar que `/` sigue igual.
