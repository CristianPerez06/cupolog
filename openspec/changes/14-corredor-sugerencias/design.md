## Context

Ver proposal.md y `docs/plan-corredor.md` (secciones 2, 5 y 6). Lo que ya está:

- Cambio 11: `pronostico(modo)`, `aplicarAjustes`, `medianaDelDia` y `archivoLluviaMediano`.
- Cambio 12: `tablaDe({ modo, puntos, ajustes, pins })` devuelve una `TablaSalida` con `prob`, `barroM` y `minutos` por lote y día.
- Cambio 13: `solicitudesPara(fecha)`, `LOTES`, `HISTORIAL`, `TRANSPORTISTAS`, `HUMEDAD_BASE`, `destinoCorredor()`, y el almacén de asignaciones por modo.
- `lib/server/rutear.ts`: `rutear(origen, destino, tramos, est, pins)`, la ruta de menos barro con Valhalla.

## Goals / Non-Goals

**Goals:** reglas puras y explicables, un plan sugerido que el corredor entienda en segundos, y un simulador que no toque lo comprometido.

**Non-Goals:** un optimizador global (queda para después, si hace falta), cupos en el destino, prioridad por exportador, penalidades o cambios automáticos.

## Decisions

### Constantes
`UMBRAL = 0.8` (ajustable desde la pantalla, entre 0,5 y 0,95), `ALTA_CONFIANZA = 0.9`, `DIAS_FIRMES = 2` (los días 1 y 2 son firmes y del 3 al 7 son tentativos) y `DIAS_URGENTE = 3` (una solicitud es urgente si vence en el día 3 o antes).

### Entradas de `sugerir()`
```ts
type EntradaSugerencias = {
  fecha: string;                       // día 1
  solicitudes: Solicitud[];            // ya resueltas para el modo
  lotes: Lote[];                       // solo confirmados
  asignaciones: Asignacion[];          // activas del modo (no quitadas)
  tabla: TablaSalida;
  historial: EntregaHistorica[];
  umbral: number;
  rechazadas: { solicitudId: string; loteId: string }[];
  fijados: Record<string, number>;     // simulador: loteId → día forzado
};
```
Días como número del 1 al 7 dentro de las reglas; las fechas se resuelven solo para mostrar. Una ventana que empieza antes del día 1 se toma desde el día 1. Si termina después del día 7, solo se usan los días 1 a 7, porque no hay pronóstico después.

### Disponibilidad
- **Libres de un lote** = toneladas − suma de sus asignaciones activas (cualquier solicitud).
- **Faltan de una solicitud** = toneladas − suma de sus asignaciones activas.
- **Supuesto (sección 11): una entrega parcial no cuenta como cumplida.** Una solicitud cuenta como cubierta solo si `faltan = 0`.

### Confiabilidad del productor
`confiabilidad(historial, productor)` da `{ entregas, atrasoDias, cumplimiento, puntaje }`:
- `atrasoDias` es la media de `max(0, fechaReal − fechaPrometida)` en días.
- `cumplimiento` es la media de `min(1, reales / prometidas)`.
- `puntaje` es la proporción de entregas a tiempo y con al menos el 95 % de lo prometido.
- Sin historial: atraso 0 y puntaje 1, pero el texto dice "sin historial".

**Corrimiento** = `round(atrasoDias)`. La fecha que se le pide al productor no cambia (es el primer día en que sale el camino), pero la **entrega esperada** = día + corrimiento tiene que caer dentro de la ventana.

### Fecha comprometible
`fechaComprometible(salida, desdeDia, hastaDia, umbral, corrimiento)`: el primer día `d ≥ desdeDia` con `prob(d) ≥ umbral` y `d + corrimiento ≤ hastaDia`. Si no hay, el lote no sirve para esa solicitud. Con un lote fijado en el simulador, se usa ese día aunque tenga menos que el umbral, y esa sugerencia queda con baja confianza.

### Merma por humedad (supuesto, sección 11)
`merma(grano, humedad)` en %: si `humedad ≤ HUMEDAD_BASE[grano]` da 0; si no, `100·(h − hb)/(100 − hb) + 0,25` (secado más manipuleo). Es **solo informativa**: no reduce las toneladas que cubre un lote. El texto lo aclara.

### Greedy
1. Se ordenan las solicitudes con `faltan > 0` por `hasta` ascendente, y después por toneladas descendente.
2. Para cada una, los **candidatos** son los lotes confirmados del mismo grano, con libres > 0, `enRed`, no rechazados para esa solicitud y con fecha comprometible.
3. **¿Se puede cubrir completa?** Si la suma de libres de los candidatos es menor que `faltan`, la solicitud queda en **rojo**, con el motivo ("Con los lotes que salen a tiempo se juntan 140 de 200 t") y **sin consumir lotes**. Es la regla "vence antes, entre las que todavía se pueden cubrir completas": no se gastan lotes en una que no llega.
4. Si se puede, se eligen lotes uno a uno con esta clave, en orden:
   1. **Zona distinta:** 0 si la celda del lote no la usa ya otro lote de esta solicitud, 1 si la usa.
   2. Si la solicitud es **urgente**: seco primero (merma 0). Si no es urgente, este criterio no cuenta, para dejar los lotes secos a las urgentes que vienen después.
   3. Primero los **días firmes** (día ≤ 2).
   4. **Probabilidad** descendente.
   5. **Puntaje** del productor descendente.
   6. **Día** ascendente.
   7. `loteId`, para desempatar de forma estable.

   Del lote elegido se toma `min(libres, faltan)`: un lote se puede repartir entre solicitudes y una solicitud se cubre con varios lotes. Se descuentan las libres y se sigue hasta cubrir.
5. Por estar ordenadas por vencimiento, las urgentes consumen primero.

### Semáforo
- **verde:** `faltan = 0` por lo ya aceptado ("planificada"), o todas sus sugerencias son firmes, con `prob ≥ 0,9`, corrimiento 0 y no fijadas.
- **amarillo:** se cubre, pero alguna sugerencia es tentativa (día ≥ 3), tiene `prob < 0,9`, el productor se atrasa o el lote está fijado a mano.
- **rojo:** no se puede cubrir completa a tiempo con los lotes que quedan.

### Explicación
`explicar()` arma una lista de **motivos** con datos y una **frase** con el más importante:
- **Corte que viene:** si `prob(d + 1) < umbral` y la mediana de lluvia de la celda del lote el día `d + 1` es de 1 mm o más: "el {día+1} llueve {mm} mm y su camino tarda {k} días en secarse". `k` = días desde `d + 1` hasta el siguiente día con `prob ≥ umbral`; si no hay en la semana, "no vuelve a salir esta semana".
- **Espera:** si hay días anteriores dentro de la ventana con `prob < umbral`: "hasta el {día} su camino tiene barro".
- Atraso: "{productor} se atrasa {n} día(s) en promedio: la entrega esperada es el {día}".
- Merma: "humedad {h} %: merma estimada {m} %".
- Zona: "está en otra zona que {otro lote}: reparte el riesgo de lluvia".
- Confianza y tiempo: "{prob} % de los escenarios sin barro, {minutos} hasta el puerto".

Frase: "Traé a {productor} el {día de la semana}: {motivo principal}". Ejemplo: *"Traé a Pérez Hnos. el lunes: el martes llueve 22 mm y su camino tarda 3 días en secarse"*. Los días de la semana se escriben en es-AR y en la zona horaria de Argentina, y el día 1 se llama "hoy" y el 2, "mañana".

### Plan B
Para cada sugerencia con baja confianza (amarilla), el mejor candidato que **no se usó** en esa solicitud y que tiene libres, con la misma clave de orden y preferencia por los que cubren todas las toneladas de la sugerencia. **No se consume:** es informativo, y otra solicitud puede terminar usándolo. Al aceptar el plan B, se edita la sugerencia y se cambia el lote.

### Salida
```ts
type Sugerencia = {
  id: string; solicitudId: string; loteId: string; productor: string;
  toneladas: number; dia: number; fecha: string; prob: number; firme: boolean;
  fijado: boolean; celda: string; minutos: number | null; merma: number;
  entregaEsperada: number; frase: string; motivos: string[];
  planB: { loteId: string; productor: string; dia: number; prob: number; libres: number } | null;
};
type ResultadoSolicitud = {
  solicitud: Solicitud; desdeDia: number; hastaDia: number;
  semaforo: "verde" | "amarillo" | "rojo"; planificada: boolean;
  aceptadas: number; faltan: number; sugerencias: Sugerencia[]; motivo: string | null;
};
```

### API
- `POST /api/corredor/sugerencias { modo, umbral?, ajustes?, fijados?, rechazadas? }` → `{ fecha, dias: { dia, fecha, firme }[], fuente, escenarios, umbral, simulacion: boolean, solicitudes: ResultadoSolicitud[], lotes: (Lote & { libres, salida: SalidaLote, confiabilidad })[] }`. `simulacion` es `true` si hay ajustes o fijados. Las solicitudes van ordenadas: rojo, amarillo, verde, y dentro de cada grupo por vencimiento. Un cuerpo inválido da 400.
- `POST /api/corredor/asignaciones { modo, solicitudId, loteId, toneladas, dia, transportista? }` valida que el lote esté confirmado y sea del mismo grano, que `0 < toneladas ≤ min(libres, faltan)` y que `desde ≤ día ≤ hasta` (y día 1 a 7). Guarda `probAlAceptar` con la tabla **sin ajustes**. Sin transportista, asigna el siguiente de `TRANSPORTISTAS` en turno. Responde 201 con la asignación, o 400 o 409 con `{ error }`.
- `GET /api/corredor/ruta?modo=&loteId=&dia=` corre `rutear()` del lote al destino con los estados de la mediana de ese día (`archivoLluviaMediano`) y los pins. Es solo para dibujar.

### Pantalla Sugerencias (`/corredor`)
Pensada para la computadora, en dos columnas:
- **Arriba:** el encabezado (cambio 13), la fuente del pronóstico ("Demo congelado: 17/08/2025" o "En vivo: ensamble de 31 escenarios", con un aviso si viene `sin-ensamble`), el umbral (deslizador) y el horizonte: 7 columnas con el día de la semana y la fecha. Los días 1 y 2 dicen "firme" y del 3 al 7 "tentativo", con fondo rayado.
- **Columna principal: semáforo.** Una tarjeta por solicitud (`TarjetaSolicitud`), con el color, el exportador, el grano, las toneladas (aceptadas, faltan) y la ventana sobre el horizonte. Adentro, las sugerencias: productor, toneladas, día, confianza, minutos, merma, la frase y los motivos (desplegables), el plan B si hay, y los botones **Aceptar**, **Editar** y **Rechazar**.
  - *Editar* abre un formulario en línea para cambiar las toneladas (hasta las libres), el día (solo días de la ventana, con la probabilidad de cada uno) y el lote (candidatos del mismo grano, con su prob). Después, Aceptar.
  - *Rechazar* agrega el par a `rechazadas`, que vive en el estado de la página, y se vuelve a pedir. "Deshacer rechazos" los limpia.
  - Al aceptar se llama a la API, se vuelve a pedir y se muestra "Pasó a Planificación".
- **Columna lateral:** el simulador, el mapa de apoyo y la tabla de lotes × días.
  - `Simulador`: agregar "+{mm} mm el {día} en {todo el departamento | celda}" y fijar "{lote} el {día}". Muestra la lista de ajustes con un botón para quitar cada uno. Con algún ajuste se muestra una franja "Simulación: no cambia lo planificado" y **Aceptar queda deshabilitado**, para no comprometer en base a una hipótesis. "Volver al pronóstico" limpia todo.
  - `MapaLotes`: MapLibre con el mismo estilo y `setWorkerUrl` que `components/Mapa.tsx`, en un componente aparte porque las props del de la app del productor son otras. Pinta los caminos con los estados de la mediana del día elegido, los lotes como círculos según su probabilidad ese día (verde ≥ umbral, amarillo ≥ 0,5, rojo menos) y el destino. Al hacer clic en un lote, se ve su fila y se puede pedir "Ver ruta" (`/api/corredor/ruta`).
  - `TablaDias`: lotes × 7 días con la probabilidad en %, coloreada, con las columnas tentativas marcadas, y por lote las libres, la humedad y la confiabilidad.
- Los datos se piden con `useJson` (POST), volviendo a pedir cuando cambian el modo, el umbral, los ajustes, los fijados o los rechazos.

### Ajuste del demo
Con el escenario congelado (cambio 11) se ajustan las toneladas y las ventanas de `data/corredor.ts` hasta que, sin nada aceptado, el semáforo muestre al menos una solicitud de cada color, y sumar 30 mm el día 2 cambie al menos un color y una fecha. Las cifras quedan anotadas en un comentario de `data/corredor.ts`, como en `DEMOS`.

## Risks / Trade-offs

- [El greedy no es óptimo] → puede dejar en rojo una solicitud que un optimizador cubriría reordenando. Se acepta: es explicable, y el corredor decide. Un test documenta un caso así.
- [Muchos pedidos mientras se mueve el deslizador] → `useJson` cancela el anterior. La tabla está en caché del servidor: solo cambia el greedy, que es barato. El umbral se aplica al soltar.
- [Merma informativa] → si el rubro dice que la merma tiene que descontar toneladas, se cambia en `sugerir()` (sección 11).
