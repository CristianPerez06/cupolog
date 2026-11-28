# Pendientes de CupoLog

Temas abiertos de la app del corredor (CupoLog, en `/`). Cada uno dice por qué
está pendiente y qué habría que decidir antes de hacerlo.

## 1. Los cupos se juntan en uno o dos días

**Qué pasa:** en la tira de días, cada solicitud junta casi todos sus cupos en
el primer día en que sus lotes salen (por ejemplo, la soja de Agroexport pone
los 10 cupos el lunes y los demás días quedan en 0, "completo"). En
`CupoLog.html` los cupos están repartidos en varios días.

**Por qué:** en el diseño, el comprador otorga un número de cupos por día y se
reparten entre los vendedores. En nuestro modelo no hay tope diario en el
destino (está fuera de alcance en `docs/plan-corredor.md`, sección 10), así que
las reglas ponen cada lote en su fecha comprometible: el primer día en que sale
con el umbral. Como casi todos salen el día 1 o el 2, se amontonan.

**Qué decidir:** si agregamos un tope diario de cupos (por destino o por
solicitud) y de dónde sale (dato de la solicitud, del puerto o configurable).
Cambia las reglas del reparto (`lib/sugerencias.ts`), el semáforo y el motivo
del rojo ("el puerto no tiene lugar"), así que va como un cambio de OpenSpec
nuevo que modifique `corredor-sugerencias`.

**Mientras tanto (cambio 16):** los días sin cupos aparecen deshabilitados en
la tira de días y el día elegido es el primero con cupos. Por eso el recorrido
guiado ya no pasa por el martes de la tormenta (tiene 0 cupos en la solicitud
del guion). Con un tope diario, el martes volvería a tener cupos y ese paso se
puede recuperar.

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
