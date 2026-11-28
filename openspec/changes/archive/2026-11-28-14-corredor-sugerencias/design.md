## Context

Ver proposal.md y `docs/plan-corredor.md` (secciones 2, 5 y 6). Lo que ya está:

- Cambio 11: `pronostico(modo)`, `medianaDelDia` y `archivoLluviaMediano`.
- Cambio 12: `tablaDe({ modo, destinoId, puntos, pins })` devuelve una `TablaSalida` de un destino, con `prob`, `barroM`, `largoM` y `minutos` por lote y día; `caminoDe({ modo, destinoId, punto, dia, pins })` devuelve el camino de un lote tramo por tramo.
- Cambio 13: `destinosCorredor()`, `solicitudesPara(fecha)` (con `destinoId`), `LOTES`, `HISTORIAL`, `TRANSPORTISTAS`, `HUMEDAD_BASE`, `TN_CAMION`, el almacén con `crearAsignaciones` (todas o ninguna) y `reiniciar`, y el sistema de diseño de CupoLog en `corredor.module.css`.
- `CupoLog.html`: la UI de la designer. Este cambio traduce sus pantallas a nuestro modelo.

### Cómo se traduce el diseño a nuestro modelo
| CupoLog.html | Acá |
|---|---|
| Contrato (destino, comprador, producto) | Solicitud (`destinoId`, exportador, grano). Hay una por combinación (cambio 13) |
| Vendedor | Lote (con su productor) |
| Cupos otorgados por día | **Cupos del día**: los que el plan sugerido pone ese día para la solicitud (no hay tope en el destino) |
| Puntaje (cercanía, clima, ruta, cumplimiento) | La clave del greedy (probabilidad de salir, días firmes, confiabilidad, etc.) |
| "Llueve en origen: no carga" | "Camino con barro: sale el {día}" (prob < umbral) |
| Tránsito por tramo (verde/amarillo/rojo) | Estado del camino por tramo (transitable/barro/cortado) |
| Prorrateo / Por puntaje | Solo "Por puntaje", que es nuestro greedy. Prorrateo, deshabilitado |
| "No llega al vencimiento: pedí N cupos más" | Semáforo rojo: "No llega: se juntan X de Y cupos" |

## Goals / Non-Goals

**Goals:** reglas puras y explicables, un reparto que el corredor entienda en segundos, que pueda ajustar a mano y confirmar de una vez, con la pantalla de `CupoLog.html`.

**Non-Goals:** un optimizador global, un tope de cupos en el destino, prioridad por exportador, penalidades o cambios automáticos. **Postergados por decisión con la designer:** el simulador "¿y si…?", el deslizador del umbral, el aviso de la fuente del pronóstico, las pestañas y Planificación (cambio 15). El modo Prorrateo.

## Decisions

### Constantes
`UMBRAL = 0.8` (fijo en la pantalla; la API lo acepta para los tests), `ALTA_CONFIANZA = 0.9`, `DIAS_FIRMES = 2` (los días 1 y 2 son firmes y del 3 al 7 son tentativos) y `DIAS_URGENTE = 3` (una solicitud es urgente si vence en el día 3 o antes).

### Unidad: cupos
Las reglas cuentan en **cupos** (`t / TN_CAMION`). Las toneladas de los datos son múltiplos de 30 (cambio 13), así que siempre son enteros. En pantalla se muestran cupos, y las toneladas como dato ("1.200 tn pendientes", "90 tn de mercadería").

### Entradas de `sugerir()`
```ts
/** Lo que el corredor cambió a mano: por solicitud, por día, los cupos de cada lote. */
type Ediciones = Record<string, Record<number, Record<string, number>>>;

type EntradaSugerencias = {
  fecha: string;                         // día 1
  solicitudes: Solicitud[];              // ya resueltas para el modo
  lotes: Lote[];                         // solo confirmados
  asignaciones: Asignacion[];            // activas del modo (no quitadas)
  tablas: Record<string, TablaSalida>;   // una por destino
  historial: EntregaHistorica[];
  umbral: number;
  ediciones: Ediciones;
};
```
Días como número del 1 al 7 dentro de las reglas; las fechas se resuelven solo para mostrar. Una ventana que empieza antes del día 1 se toma desde el día 1. Si termina después del día 7, solo se usan los días 1 a 7. La probabilidad de un lote para una solicitud sale de la tabla **del destino de la solicitud**.

### Disponibilidad
- **Libres de un lote** (en cupos) = cupos del lote − suma de sus asignaciones activas (cualquier solicitud).
- **Faltan de una solicitud** = cupos de la solicitud − suma de sus asignaciones activas.
- **Supuesto (sección 11): una entrega parcial no cuenta como cumplida.** Una solicitud cuenta como cubierta solo si `faltan = 0`.

### Confiabilidad del productor
`confiabilidad(historial, productor)` da `{ entregas, atrasoDias, cumplimiento, puntaje }`:
- `atrasoDias` es la media de `max(0, fechaReal − fechaPrometida)` en días.
- `cumplimiento` es la media de `min(1, reales / prometidas)`.
- `puntaje` es la proporción de entregas a tiempo y con al menos el 95 % de lo prometido. Es el "% de entregas cumplidas" de la fila.
- Sin historial: atraso 0 y puntaje 1, pero el texto dice "sin historial".

**Corrimiento** = `round(atrasoDias)`. La fecha que se le pide al productor no cambia (es el primer día en que sale el camino), pero la **entrega esperada** = día + corrimiento tiene que caer dentro de la ventana.

### Fecha comprometible
`fechaComprometible(salida, desdeDia, hastaDia, umbral, corrimiento)`: el primer día `d ≥ desdeDia` con `prob(d) ≥ umbral` y `d + corrimiento ≤ hastaDia`. Si no hay, el lote no sirve para esa solicitud.

### Merma por humedad (supuesto, sección 11)
`merma(grano, humedad)` en %: si `humedad ≤ HUMEDAD_BASE[grano]` da 0; si no, `100·(h − hb)/(100 − hb) + 0,25` (secado más manipuleo). Es **solo informativa**: no reduce los cupos que cubre un lote. El texto lo aclara.

### Greedy (el plan base)
1. Se ordenan las solicitudes con `faltan > 0` por `hasta` ascendente, y después por cupos descendente.
2. Para cada una, los **candidatos** son los lotes confirmados del mismo grano, con libres > 0, `enRed` hacia su destino y con fecha comprometible.
3. **¿Se puede cubrir completa?** Si la suma de libres de los candidatos es menor que `faltan`, la solicitud queda en **rojo**, con el motivo ("Con los lotes que salen a tiempo se juntan 4 de 6 cupos") y **sin consumir lotes**.
4. Si se puede, se eligen lotes uno a uno con esta clave, en orden:
   1. **Zona distinta:** 0 si la celda del lote no la usa ya otro lote de esta solicitud, 1 si la usa.
   2. Si la solicitud es **urgente**: seco primero (merma 0). Si no es urgente, este criterio no cuenta.
   3. Primero los **días firmes** (día ≤ 2).
   4. **Probabilidad** descendente.
   5. **Puntaje** del productor descendente.
   6. **Día** ascendente.
   7. `loteId`, para desempatar de forma estable.

   Del lote elegido se toman `min(libres, faltan)` cupos, en su fecha comprometible. Un lote se puede repartir entre solicitudes y una solicitud se cubre con varios lotes.
5. Por estar ordenadas por vencimiento, las urgentes consumen primero.

### Cupos del día
Para cada solicitud, `cuposDelDia[d]` = cupos confirmados con retiro el día `d` + cupos que el **plan base sin ninguna edición** le sugiere ese día. Es el "N cupos" de la tira de días y del recuadro, y **no cambia mientras el corredor edita**: así un − deja un cupo libre visible, como en el diseño. Una solicitud en rojo no tiene cupos sugeridos (solo los confirmados, si hay).

### Ediciones a mano
Es el stepper −/+ del diseño. Son cambios reales del reparto, que se confirman juntos (no son una simulación).
- Editar el día `d` de una solicitud guarda **el reparto completo de ese día** (`ediciones[solicitudId][d] = { loteId: cupos }`), como el `state.ov` del diseño.
- **−** saca un cupo a un lote ese día y lo deja **libre**. Bajar un lote sugerido a 0 equivale a rechazarlo para ese día: puede aparecer otro día ("En fila para otro día").
- **+** suma un cupo a un lote ese día, solo si hay cupos libres ese día (`asignados < cuposDelDia[d]`) y el lote puede cargar: tiene libres, `prob(d) ≥ umbral` y su entrega esperada cae en la ventana. Si no hay libres, el + está deshabilitado con "No hay cupos libres: quitale uno a otro lote".
- Los cupos confirmados no se editan.

`sugerir()` con ediciones:
1. Se recorren las solicitudes en el mismo orden del greedy.
2. En los **días editados**, el reparto es el editado, recortado a lo que se puede (libres del lote en ese momento, umbral, ventana, y un total de a lo sumo `cuposDelDia[d]`). Lo recortado se informa ("Ese lote no tiene más mercadería disponible").
3. En los **días sin editar**, se vuelve a llenar cada día, del primero al último, hasta `cuposDelDia[d]` con la misma clave del greedy y los libres que quedan. Es el "los días siguientes se recalcularon" del diseño: si una edición se llevó un lote que el plan base usaba otro día, ese día toma otro lote o queda con cupos libres.
4. `libres[d] = cuposDelDia[d] − asignados[d]`. La suma es lo que falta para cubrir la solicitud si se confirma así.

Las ediciones de una solicitud pueden dejar cupos libres en otra (si le sacan un lote). Se muestran igual, con la nota "Un cambio en otra solicitud usó este lote".

Las ediciones viven en el estado de la pantalla, por solicitud. "Volver a la sugerencia" borra las de la solicitud elegida. Cambiar de solicitud con los selects las conserva.

### Ranking del día
`rankingDelDia(resultado, dia)` ordena todos los lotes confirmados del grano para la solicitud y ese día:
1. Los que **reciben cupo** ese día (adentro del recuadro), por la clave del greedy.
2. Los que pueden cargar pero no reciben cupo ese día: "Recibe cupo el {día}" si lo tienen otro día, o "En fila para otro día". Si un edit le sacó el cupo: "Le quitaste el cupo".
3. Los que **no pueden cargar**, con el motivo: `barro` ("Camino con barro: sale el {día}" o "no sale esta semana"), `atraso` ("Con su atraso no llega a la ventana"), `sin_mercaderia` ("Sin mercadería disponible") o `lejos` ("Lejos de un camino apto").

Cada fila lleva su posición y el movimiento respecto del día anterior (las flechas ▲▼ del diseño).

### Semáforo
- **verde:** `faltan = 0` por lo ya confirmado, o todas sus sugerencias son firmes, con `prob ≥ 0,9` y corrimiento 0.
- **amarillo:** se cubre, pero alguna sugerencia es tentativa (día ≥ 3), tiene `prob < 0,9` o el productor se atrasa.
- **rojo:** no se puede cubrir completa a tiempo con los lotes que quedan.

Se calcula sobre el plan base. Si las ediciones dejan cupos libres, el estado de la pantalla lo muestra aparte (los cupos libres del pie y de la tira).

### Explicación
`explicar()` arma una lista de **motivos** con datos y una **frase** con el más importante:
- **Corte que viene:** si `prob(d + 1) < umbral` y la mediana de lluvia de la celda del lote el día `d + 1` es de 1 mm o más: "el {día+1} llueve {mm} mm y su camino tarda {k} días en secarse". `k` = días desde `d + 1` hasta el siguiente día con `prob ≥ umbral`; si no hay en la semana, "no vuelve a salir esta semana".
- **Espera:** si hay días anteriores dentro de la ventana con `prob < umbral`: "hasta el {día} su camino tiene barro".
- Atraso: "{productor} se atrasa {n} día(s) en promedio: la entrega esperada es el {día}".
- Merma: "humedad {h} %: merma estimada {m} %".
- Zona: "está en otra zona que {otro lote}: reparte el riesgo de lluvia".
- Confianza, distancia y tiempo: "{prob} % de los escenarios sin barro, {km} km y {minutos} hasta el puerto".

Frase: "Traé a {productor} el {día de la semana}: {motivo principal}". Ejemplo: *"Traé a Pérez Hnos. hoy: mañana llueve 22 mm y su camino tarda 3 días en secarse"*. Los días de la semana se escriben en es-AR y en la zona horaria de Argentina, y el día 1 se llama "hoy" y el 2, "mañana".

### Plan B
Para cada sugerencia de baja confianza (amarilla), el mejor candidato que **no se usó** en esa solicitud y que tiene libres, con la misma clave de orden. **No se consume:** es informativo. En la fila aparece "Plan B: {productor}, {día} · {prob} %". Para usarlo, el corredor le saca el cupo al sugerido (−) y se lo da al plan B (+) el mismo día, si puede cargar.

### Salida
```ts
type Sugerencia = {
  loteId: string; productor: string; cupos: number; dia: number; fecha: string;
  prob: number; firme: boolean; editada: boolean; celda: string;
  km: number | null; minutos: number | null; merma: number; entregaEsperada: number;
  frase: string; motivos: string[];
  planB: { loteId: string; productor: string; dia: number; prob: number; libres: number } | null;
};
type DiaPlan = {
  dia: number; fecha: string; firme: boolean; enVentana: boolean;
  cupos: number;                 // cuposDelDia
  confirmados: { loteId: string; cupos: number }[];
  sugeridas: Sugerencia[];       // ya con las ediciones
  libres: number; editado: boolean;
};
type ResultadoSolicitud = {
  solicitud: Solicitud; desdeDia: number; hastaDia: number;
  semaforo: "verde" | "amarillo" | "rojo"; confirmada: boolean;
  cupos: number; confirmadosCupos: number; faltan: number;
  dias: DiaPlan[]; motivo: string | null; avisos: string[];
};
```

### API
- `POST /api/corredor/sugerencias { modo, ediciones?, umbral? }` → `{ fecha, dias: { dia, fecha, firme }[], umbral, tnCamion, destinos: { id, nombre }[], clima: Record<celda, number[]>, solicitudes: ResultadoSolicitud[], lotes: (Lote & { libres, celda, salida: Record<destinoId, SalidaLote>, confiabilidad, merma })[] }`. `clima` es la mediana de mm por celda y día, para los íconos de clima. Arma una tabla por destino con solicitudes (cambio 12). Un cuerpo inválido da 400.
- `POST /api/corredor/asignaciones { modo, solicitudId, items: { loteId, dia, cupos }[] }` confirma **el reparto entero** de una solicitud. Valida que cada lote esté confirmado y sea del mismo grano, que la suma de cupos de cada lote no pase sus libres, que el total no pase lo que falta, y que cada día esté dentro de la ventana y del 1 al 7. Guarda `probAlAceptar` de la tabla de su destino y asigna transportistas de `TRANSPORTISTAS` por turno. Usa `crearAsignaciones` (todas o ninguna). Responde 201 con las asignaciones, o 400 o 409 con `{ error }` y sin guardar nada.
- `GET /api/corredor/ruta?modo=&loteId=&destinoId=&dia=` devuelve `caminoDe()` (cambio 12): los tramos con su nombre, estado, largo y coordenadas, más el total de km, el barro y los minutos. Es instantáneo y no usa Valhalla.
- `POST /api/corredor/reiniciar { modo: "demo" }` llama a `reiniciar("demo")` del almacén. Con otro modo da 400. Cuando se haga el cambio 15, se junta con su `POST /api/corredor/demo`.

### Pantalla (`/corredor`), tal como `CupoLog.html`
Todo con las clases y tokens del sistema de diseño (cambio 13). `Corredor.tsx` tiene el estado (vista, lugar, comprador, solicitud, vista por día o semana, día, lote elegido, ediciones y confirmadas) y pide `/api/corredor/sugerencias` con `useJson` cada vez que cambian el modo o las ediciones.

- **Inicio** (`Inicio.tsx`, la vista `inicio` del diseño): "¿Qué cupos querés repartir?", los selects **Lugar de entrega** (los 3 puertos) y **Comprador** (los que tienen solicitudes en ese lugar), los chips de **Producto** con el ícono de cada grano y un punto con el color del semáforo de esa solicitud, el dato "{n} cupos pendientes · vence el {día}" y "Ver reparto sugerido". Las opciones se encadenan como en el diseño.
- **Reparto** (`Reparto.tsx`, la vista `plan` del diseño):
  - **Barra de selección** (`BarraSeleccion.tsx`), debajo del encabezado: los mismos tres selects (Lugar de entrega, Comprador y Producto), compactos y en una fila. Al cambiar uno, el reparto se actualiza en el lugar, sin volver al inicio. Si la combinación nueva no existe, se toma el primer comprador del lugar y el primer producto del comprador. Se vuelve al primer día de la ventana y al primer lote del ranking.
  - **Encabezado del reparto:** el ícono del grano, "{Comprador} · {Lugar}", el grano, "{t} tn pendientes", "Vence {fecha}" y el estado: verde (`.status.ok`, "Se cubre en días firmes"), amarillo (variante `warn`, "Se cubre, con días tentativos o menos confianza"), rojo (variante nueva con `--bad` y `--bad-soft`, "No llega: se juntan X de Y cupos") o "Plan confirmado". El botón "Cambiar" vuelve al inicio.
  - **Barra de herramientas:** `.seg` "Por día / Semana", y `.seg` "Prorrateo / Por puntaje" con **Por puntaje** elegido y **Prorrateo siempre deshabilitado** (con el título "Próximamente").
  - **Tira de días** (`TiraDias.tsx`): los 7 días del horizonte con el día, la fecha y los cupos del día. Los días fuera de la ventana van como `.past` ("fuera de ventana"). Los días 1 y 2 dicen "firme" y del 3 al 7 "tentativo", con el rayado de `.cell.out` de fondo. Abajo: "{n} libres" en rojo, "completo" si ya se cubrió antes, o nada.
  - **Ranking del día** (`RankingDia.tsx`): el título con el día ("Martes 19/8") y "X de N cupos asignados", la **sugerencia del día** (`.sugbox`: "Te sugerimos este orden para el {día}. Repartimos X de N cupos entre k lotes, empezando por {productor}: {motivo principal}."), el **recuadro** "Reciben cupo · X de N cupos" con las barritas de cada cupo (rojo y punteado si hay libres) y una fila "Cupo libre: asignalo con + a un lote" por cada libre, y abajo "Sin cupo este día". Cada fila (`.rrow`) tiene la posición con su flecha, el productor, y la meta con **los datos que tenemos**: el clima del día en su celda (despejado si la mediana es menor a 1 mm, nublado de 1 a 10 mm y lluvia desde 10 mm), el punto con el estado de su camino (verde si `prob ≥ umbral`, amarillo si `prob ≥ 0,5`, rojo si es menos) con el tiempo de viaje, los km, el % de entregas cumplidas (con alerta si es menor a 70 %), la mercadería libre en tn y la humedad (con alerta y la merma si es mayor a la base). Debajo, el motivo si no carga, "En fila para otro día" o el plan B. A la derecha, el stepper −/+ con los cupos (en `--warn` si se editó, con el sugerido en el título). Las notas del día (`.dnotes`): lotes con barro que bajan al final, días editados y lo que falta.
  - **Mapa** (`MapaRuta.tsx`), al costado y fijo como en el diseño: el encabezado "{productor} → {Lugar}" con km, tiempo y clima del origen, el **mapa MapLibre** con la ruta del lote elegido ese día (`/api/corredor/ruta`), la leyenda, la lista de tramos (nombre del camino, km, estado y lluvia) y los motivos de la sugerencia de ese lote.
  - **Vista Semana** (`VistaSemana.tsx`): la tabla `.grid` de lotes × 7 días con los cupos de cada día (`.cell.has`, `.zero`, `.mod` si se editó, `.out` con el ícono de lluvia si tiene barro o "—" sin mercadería), las columnas tentativas marcadas y el total por lote. Tocar un lote abre la vista Por día con ese lote elegido.
  - **Pie** (`.foot`, fijo abajo): "{n} cupos en 7 días · {k} lotes · {l} libres", "Volver a la sugerencia" (habilitado si hay ediciones en esa solicitud) y "Confirmar y avisar". Con cupos libres, el primer clic avisa ("Quedan {l} cupos libres. Asignalos o confirmá igual.") y el botón pasa a "Confirmar igual" (`.btn.danger`). Con la solicitud ya confirmada, el botón queda deshabilitado.
- **Confirmación** (`Confirmado.tsx`, la vista `ok` del diseño): "Plan confirmado", "{n} cupos para {Comprador} en {Lugar}", "Cada productor recibe su cronograma de carga (simulado)", la tabla por lote con los días y cupos, y "Repartir otra solicitud" y "Ver el plan".
- **Mapa con MapLibre:** se usa MapLibre y no el SVG esquemático del diseño. Lleva el mismo `setWorkerUrl` y el mismo armado que `components/Mapa.tsx`, en un componente aparte porque las props son otras. Estilo: OpenFreeMap `positron` en claro y su estilo oscuro en oscuro (verificar el nombre del estilo al implementar), y si no sirve, `positron` con los colores de `--land`, `--water` y `--road` aplicados a sus capas. La ruta se pinta por tramo con `--t-green`, `--t-yellow` y `--t-red` según el estado, con el borde de `--surface`. Los pines de carga (`--accent`) y de entrega (`--bad`, con el pulso) son los del diseño, como `Marker` con HTML. El ícono de lluvia va en los tramos cuya celda tiene 10 mm o más ese día. El mapa se encuadra a la ruta. La leyenda usa las mismas etiquetas de estado que la app del productor.
- **Recorrido guiado** (`Recorrido.tsx`): el `coach` del diseño (fondo, foco, tarjeta, pasos que esperan una acción, "Salir del recorrido", Escape y el sacudón al tocar afuera). Se abre solo la primera vez (`localStorage` `cupolog-tour-v1`) y con el botón "Recorrido" del encabezado, **solo en modo demo**. Al empezar, llama a `/api/corredor/reiniciar` y vuelve el estado al inicio. Escucha el scroll del contenedor del corredor (cambio 13). Los pasos son los del diseño adaptados: bienvenida; lugar de entrega, comprador y producto (con la solicitud del guion); "Ver reparto sugerido"; el estado; la sugerencia del día; el recuadro de cupos; cambiar al día de la tormenta; el orden que cambió (los lotes con barro bajan al final); el mapa y sus colores; elegir otro lote; quitarle un cupo (−); "Volver a la sugerencia"; la vista Semana; confirmar; y el cierre, que invita a probar la solicitud de sorgo (que no llega). La solicitud y el día del guion son constantes en `Recorrido.tsx`, elegidas en la tarea 4.1.
- **Resto del diseño:** el toast, la animación FLIP del ranking al cambiar de día, `prefers-reduced-motion`, el foco visible y los cortes a 980 y 700 px.
- `lib/cliente/formato-corredor.ts`: día de la semana es-AR ("hoy", "mañana", "el jueves"), %, tn con separador de miles, km, minutos (reusa `fMin`) y el plural de cupo/cupos y libre/libres.

### Ajuste del demo
Con el escenario congelado (cambio 11) se ajustan las cifras de `data/corredor.ts` hasta que, sin nada confirmado:
- el semáforo muestre al menos una solicitud de cada color;
- la solicitud del guion tenga un día en que su primer lote no puede cargar por barro (para el paso "cambiá de día");
- y un − en la solicitud del guion deje un cupo libre que se pueda dar con + a otro lote.

Las cifras quedan anotadas en un comentario de `data/corredor.ts`, como en `DEMOS`.

## Risks / Trade-offs

- [El greedy no es óptimo] → puede dejar en rojo una solicitud que un optimizador cubriría reordenando. Se acepta: es explicable, y el corredor decide. Un test documenta un caso así.
- [Cupos del día fijos durante la edición] → el corredor no puede sumar cupos a un día que el plan no usaba, ni mover un cupo a otro día sin libres. Es el comportamiento del diseño (los cupos del día vienen dados). Si molesta, se puede agregar "pasar un cupo a otro día".
- [El rojo no se edita] → una solicitud que no llega no tiene cupos sugeridos para editar. Es la regla del plan ("no se gastan lotes en una que no llega"). La pantalla muestra igual el ranking de cada día, para ver por qué.
- [Ediciones que afectan otra solicitud] → el greedy es global: confirmar o editar una solicitud puede dejar cupos libres en otra. La nota de la fila lo explica.
- [Muchos pedidos al editar] → `useJson` cancela el anterior. Las tablas están en caché del servidor: solo cambia el greedy, que es barato.
- [Merma informativa] → si el rubro dice que la merma tiene que descontar toneladas, se cambia en `sugerir()` (sección 11).
- [Estilo oscuro del mapa] → si OpenFreeMap no tiene un estilo oscuro que sirva, se recolorean las capas de `positron`.

## Notas de implementación (antes del cambio 12)

La pantalla se adelantó al motor del cambio 12, para validarla con la designer:

- **Tabla provisoria:** `lib/server/corredor.ts` (`tablaProvisoria`) arma la `TablaSalida` de cada destino mirando solo la lluvia de la celda del lote, como si su acceso fuera de tierra (sale si no queda en rojo), y la distancia en línea recta por 1,3. La API responde `provisorio: true` y el mapa lo aclara. El cambio 12 la reemplaza por `tablaDe()` sin tocar el formato.
- **Ruta:** `GET /api/corredor/ruta` usa `caminoConMenosBarro` de `lib/salida.ts` con la mediana del día y parte la línea en tramos con su nombre y estado (un índice de pares de puntos de la red). El cambio 12 la pasa a `caminoDe()`.
- **Guion del recorrido:** la soja de Agroexport Rosario en Puerto Gral. San Martín (`sol-04`), con el lunes 18/08 antes de la tormenta y el martes 19/08 con barro. Con la tabla provisoria, `sol-03` empieza el día 4 para que haya un amarillo; las cifras finales se ajustan con el motor del 12 (tarea 4.1).
