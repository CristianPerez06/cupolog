# Pendientes de CupoLog

Temas abiertos de la app del corredor (CupoLog, en `/`). Cada uno dice por qué
está pendiente y qué habría que decidir antes de hacerlo.

## 1. Los cupos se juntan en uno o dos días (resuelto en el cambio 17)

Cada solicitud tiene ahora cupos por día (`cuposPorDia` en `data/corredor.ts`)
y el reparto llena los días de la ventana en orden hasta ese tope, así que los
cupos se ven en varios días. Queda abierto:

- **De dónde sale el tope en serio:** hoy es un dato de ejemplo de cada
  solicitud. Falta validar con el rubro si lo otorga el comprador, el puerto o
  ambos (un tope por puerto, compartido entre solicitudes, está fuera de
  alcance del cambio 17).
- **El paso de la tormenta del recorrido:** sigue afuera. En la solicitud del
  guion, del martes al jueves todos los lotes de soja tienen barro, así que esos
  días tienen 0 cupos y están deshabilitados aun con el tope.

## 2. Las solicitudes en rojo muestran el −/+ deshabilitado

**Qué pasa:** una solicitud que no llega a tiempo no tiene cupos sugeridos (la
regla es no gastar lotes en una que no llega), pero las filas del ranking
igual muestran el stepper −/+, deshabilitado, con "0".

**Qué hacer:** ocultar el stepper en las filas de una solicitud en rojo sin
nada confirmado, y dejar solo el motivo ("se juntan 4 de 6 cupos") y por qué no
carga cada lote. Es un ajuste chico en `components/corredor/RankingDia.tsx`.

**Actualización (cambio 16):** en la vista Por día ya no se ven esas filas: una
solicitud en rojo sin nada confirmado no tiene cupos en ningún día, así que
todos sus días quedan deshabilitados y se ve solo el motivo. Queda por ver si
hace falta algo en la vista Semana.

## Otros que quedaron anotados

- **El primer pedido tarda unos 5,5 s:** es el cálculo de las tablas de los 3
  puertos en frío (1,5 s cada uno); después responde desde la caché. Cada
  recompilación del servidor de desarrollo pierde la caché. Si molesta en la
  demo, se pueden precalcular las tablas al arrancar el servidor (ver el design
  archivado del cambio 12).
- **Cambio 15 postergado:** Planificación, eventos del transportista, alertas,
  indicadores y las pestañas. También quedaron afuera el simulador "¿y si…?",
  el deslizador del umbral y el aviso de la fuente del pronóstico. Antes de
  retomarlo hay que actualizarlo (ver la nota al principio de
  `openspec/changes/15-corredor-planificacion/proposal.md`).
- **Prorrateo:** el botón se muestra siempre deshabilitado ("Próximamente").
  No está definido cómo repartiría.
- **Umbrales sin calibrar:** los umbrales de lluvia por superficie y las
  velocidades del camión son hipótesis (`lib/transitabilidad.ts` y
  `lib/salida-por-dia.ts`). Lo mismo la humedad base y la merma
  (`data/corredor.ts`) y el cupo de 30 t.
