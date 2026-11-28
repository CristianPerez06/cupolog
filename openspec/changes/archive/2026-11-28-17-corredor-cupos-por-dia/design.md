## Context

- `planBase` (`lib/sugerencias.ts`) arma, para cada solicitud, una lista de candidatos con **un día por lote**: su primer día comprometible (`fechaComprometible`). Después elige con el greedy por `clave()` (celda distinta, seco si es urgente, día firme, probabilidad, confiabilidad, día). Antes de consumir lotes, suma los libres de los candidatos y, si no alcanza, la solicitud queda en rojo sin consumir.
- Los cupos del día (`cuposDia`) son los confirmados más el plan base, y `planConEdiciones` nunca pasa de ellos. Por eso, si el plan base respeta el tope, las ediciones también.
- `planB` busca el mejor lote libre no usado en su primer día comprometible, que puede caer en un día ya lleno.
- `POST /api/corredor/asignaciones` valida lote, grano, ventana, libres del lote y faltantes de la solicitud, pero no mira días.
- Las solicitudes salen solo de `data/corredor.ts` (`SOLICITUDES_BASE` → `solicitudesPara`), en demo y en vivo. No hay solicitudes en el almacén.

## Goals / Non-Goals

**Goals:**
- Sin tope, el plan da exactamente lo mismo que hoy: los tests actuales de `tests/sugerencias.test.ts` no cambian.
- Un solo greedy para los dos casos, no dos algoritmos.

**Non-Goals:**
- Un reparto óptimo: sigue siendo greedy, con sus casos no óptimos documentados.
- Repartir parejo en toda la ventana (por ejemplo 10 cupos en 6 días como 2, 2, 2, 2, 1, 1): se llena desde el primer día. Ver decisión 1.
- Un tope por puerto compartido entre solicitudes.
- Editar el tope desde la pantalla.

## Decisions

**1. Se llenan primero los días más tempranos.** Con 10 cupos y 3 por día quedan 3, 3, 3, 1. Entregar antes es lo que ya prefieren los criterios (día firme, día más temprano) y deja margen si llueve después. Alternativa descartada: repartir parejo en toda la ventana. Pone cupos en días tentativos sin necesidad, así que más solicitudes quedan en amarillo y con menos confianza.

**2. El candidato de cada lote es su primer día comprometible *con lugar*.** El greedy sigue igual (`clave()` y `comparar()`). Lo único que cambia es el día de cada candidato: el primer día comprometible en que la solicitud todavía tiene lugar bajo el tope, contando lo confirmado y lo que ya eligió el greedy. Cada vuelta se recalcula el día de los candidatos, y se toma `min(libres del lote, lo que falta, lugar del día)`. Si al lote le sobran cupos, en la vuelta siguiente vuelve a ser candidato con su próximo día con lugar. Sin tope, el lugar es infinito y el día es siempre el primero comprometible, igual que hoy. Alternativa descartada: recorrer día por día y llenar cada uno. Es más simple de leer, pero sin tope ya no es lo mismo que hoy (prefiere el día 1 aunque el lote del día 2 tenga más probabilidad) y rompería los tests actuales.

Se agrega `diasComprometibles(probs, desde, hasta, umbral, corrimiento): number[]` y `fechaComprometible` pasa a ser el primero de esa lista (sigue exportada y con sus tests).

**3. La factibilidad es el mismo greedy en seco.** Antes de consumir, se corre el greedy sobre una copia de los libres. Si no llega a lo que falta, la solicitud queda en rojo sin consumir, como hoy. El motivo:
- si los libres de los lotes con algún día comprometible no alcanzan: el de hoy, "Con los lotes que salen a tiempo se juntan X de N cupos";
- si alcanzan pero el greedy no llega: "Con T cupos por día, hasta el vencimiento entran X de N cupos", con X lo que llenó el greedy en seco.

Sin tope, el greedy en seco llega siempre que alcancen los lotes, así que el resultado es el de hoy.

**4. El plan B es del mismo día.** Busca los lotes no usados en la solicitud, con libres y sin `motivoFuera` ese día, con la misma clave. Cambiar un lote por otro el mismo día no mueve los cupos del día, así que nunca pasa el tope. Si no hay ninguno, no hay plan B.

**5. El tope va en `Solicitud`, opcional.** `cuposPorDia?: number` en `lib/tipos-corredor.ts`, y lo traen las 8 de `SOLICITUDES_BASE`. Opcional para no tocar los tests ni otras solicitudes. Llega a la pantalla dentro de `r.solicitud`, sin cambios en la API de sugerencias.

**6. Validación en el servidor.** En `POST /api/corredor/asignaciones`, se suman los cupos de los ítems por día, más las asignaciones activas (no `quitada`) de esa solicitud ese día. Si alguno pasa el tope, la respuesta es 409 sin guardar nada, igual que las otras validaciones de cantidad.

**7. Pantalla.** En el encabezado del reparto, junto a "Vence", va "**3** cupos por día" si la solicitud tiene tope. El estado en rojo acorta el motivo del tope igual que el de hoy ("entran 7 de 10 cupos").

**8. Los topes de la demo se eligen corriendo el plan.** Un script de una vez imprime, para cada solicitud, el color y los cupos por día con los topes candidatos. Se eligen valores que cumplan: cupos en al menos 2 días en la mayoría de las solicitudes, al menos una solicitud de cada color sin nada confirmado, el sorgo sigue en rojo (es el ejemplo del final del recorrido), y la soja de Agroexport (sol-04, la del guion) sigue con cupos el lunes 18, un lote en el recuadro con − habilitado y un lote apto para el +. Las cifras quedan en el comentario de `data/corredor.ts`, como hoy.

## Risks / Trade-offs

- [Con el tope, más solicitudes caen en días tentativos y pasan de verde a amarillo] → Es el comportamiento correcto. Los topes de la demo se eligen para que siga habiendo de los tres colores (decisión 8).
- [El greedy en seco puede dar rojo cuando un reparto mejor entraría, porque usa un lote un día en que otro también servía] → Igual que hoy, el greedy no es óptimo. Se agrega un test que lo documenta.
- [Los textos del recorrido citan cifras ("reparte 10 cupos entre 5 lotes")] → Se revisan después de fijar los topes (tarea de la demo).
- [Una solicitud con asignaciones confirmadas antes de que existiera el tope puede tener un día por encima del tope] → El lugar de ese día queda en 0 (nunca negativo) y el plan sigue con los otros días. En la demo no pasa, porque reiniciar la demo borra lo confirmado.
