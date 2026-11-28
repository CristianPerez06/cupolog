# Plan: la app del corredor, CupoLog (`/`)

Este plan es autocontenido: se puede llevar a otra sesión o a otro repo con la
misma base (la app Transitar del productor). Los nombres de archivos y funciones
son los del repo `transitar`; **verificar que existan** antes de usarlos y, si
cambiaron, buscar el equivalente.

## 1. Contexto

Transitar ya tiene una app para el productor: un mapa de transitabilidad de los
caminos rurales del departamento San Lorenzo (Santa Fe) según la lluvia de las
últimas 72 h, con la ruta campo → acopio que esquiva el barro, pins de "camino
cortado" y flete de vuelta.

El problema: así es "un Google Maps con más info". Además, justo después de una
tormenta toda la tierra queda en rojo y no hay ruta alternativa. El diferencial
no está en **por dónde** ir, sino en **cuándo** y **con quién**.

La nueva app es una **herramienta de gestión para el corredor de granos**, para
la hackathon (track Logística, área caminos rurales + flete). Le ayuda a cumplir
la mayor cantidad posible de solicitudes de entrega, a tiempo.

Se llama **CupoLog**. Su interfaz sigue la propuesta de la designer
(`CupoLog.html`): el sistema de diseño (tokens, Sora e Inter, modo claro y
oscuro) y las pantallas salen de ahí, salvo el mapa, que es MapLibre como en la
app del productor. La app del productor sigue llamándose Transitar.

## 2. Decisiones cerradas

- **Es otra app, en el mismo repo.** Es la app por defecto, en `/` (la del
  productor, Transitar, pasó a `/transitar`), con su propio layout y
  sus componentes. Comparte solo el motor de `lib/`. **No es un monorepo.**
- **El corredor no acopia.** Si existe una solicitud, existe un lugar con
  capacidad para recibirla. No nos importa de quién es.
- **Tres lugares de entrega**, los puertos del departamento que ya están en
  `ACOPIOS`: San Lorenzo, Pto. Gral. San Martín y Timbúes. Cada solicitud es
  para uno. En la pantalla se eligen lugar de entrega, comprador y producto, y
  hay una solicitud por combinación.
- **La unidad es el cupo**: un camión de 30 t, como en el diseño. Las toneladas
  de los datos de ejemplo son múltiplos de 30.
- **Siempre hay camión.** En una versión real sería una precondición más.
- **Un lote disponible ya está cosechado y confirmado por el productor.** Si no
  está confirmado, no aparece como opción. No modelamos la cosecha.
- **La humedad es un dato del lote** (estimado). La lluvia no la cambia: el grano
  viaja con lona. Si llueve durante el viaje, solo se muestra un aviso.
- **Alcanza con entregar dentro de la ventana.** Sin tope diario en el destino.
- **Una solicitud se cubre con uno o más lotes, y un lote se puede repartir**
  entre varias solicitudes.
- **Una entrega parcial no cuenta como cumplida** (supuesto, a validar).
- **Prioridad: la solicitud que vence antes, entre las que todavía se pueden
  cubrir completas.** Las que no llegan quedan en rojo para que decida el
  corredor.
- **Los cambios en la planificación son siempre manuales.** El sistema avisa
  pero no reemplaza nada solo.
- **El corredor puede ajustar el reparto a mano** (−/+ por lote y día) y lo
  confirma entero, de una vez, por solicitud.

## 3. Modelo de datos

| Entidad | Campos |
|---|---|
| **Solicitud** | id, lugar de entrega, exportador (comprador), grano, toneladas, ventana `desde` y `hasta` |
| **Lote** | id, productor, ubicación (lat, lon), grano, toneladas disponibles, humedad (%), confirmado (sí o no) |
| **Asignación** | id, solicitud, lote, toneladas, día de retiro, transportista, estado (`planificada`, `en_viaje`, `entregada`, `quitada`) |
| **Evento del transportista** | asignación, tipo (`sali`, `llegue`, `me_encaje`, `demorado`), momento, ubicación opcional |
| **Historial del productor** | entregas anteriores: fecha prometida vs real, toneladas prometidas vs reales |

Los datos de ejemplo van en `data/corredor.ts`, como hoy `data/demo.ts`: 8
solicitudes repartidas en los 3 puertos y 36 lotes repartidos por el
departamento, de soja, maíz, trigo y sorgo (los granos que tienen ícono en el
diseño), con ventanas que generen casos verdes, amarillos y rojos.

## 4. El motor: ¿sale este lote este día?

El resultado es una tabla `lote × día (próximos 7) → probabilidad de salir sin
barro`, más el tiempo de viaje de cada lote.

1. **Lluvia por día:** para cada celda de la grilla de lluvia (`lib/grilla.ts`,
   5×5), la serie de los 2 días pasados más los 7 de pronóstico. Para cada día
   futuro se toma la ventana de 3 días que termina ahí y se usa el mismo
   `indiceLluvia()` y `estadoTramo()` de `lib/transitabilidad.ts`. El tipo
   `Lluvias` (3 días) no cambia.
2. **Probabilidad:** con el pronóstico **por ensamble** de Open-Meteo (varios
   escenarios). La probabilidad de que un lote salga un día es la proporción de
   escenarios en los que llega al destino sin barro.
3. **Sin Valhalla para el cálculo masivo.** Se usa el Dijkstra sobre
   `caminos.geojson` (`caminoConMenosBarro` en `lib/salida.ts`, que ya devuelve
   `barroM`). FOSSGIS tiene límites duros (1 pedido/s, 75 cortes por pedido, 10
   puntos por ruta, 100 celdas por matriz) y la ruta con cortes tarda de 3 a 6 s:
   no sirve para cientos de cálculos. Tampoco se usa para dibujar: la ruta del
   mapa sale del mismo Dijkstra (`caminoDelLote()`), así aparece al instante al
   elegir un lote y coincide con lo que se calcula.
4. **Un Dijkstra desde el destino.** Como todos los viajes de una solicitud van
   al mismo lugar, no correr uno por lote: correr **uno por (destino, día,
   escenario) desde el destino** y leer el
   barro hasta cada lote. Con 7 días × ~30 escenarios son ~210 corridas por
   destino (~630 con los 3 puertos, antes de deduplicar) en lugar de ~25.000. Es una función nueva al lado de `caminoConMenosBarro`, que no la
   reemplaza. Verificar que la red sea no dirigida (o invertir las aristas).
5. **"Sale sin barro"** = menos de 300 m de barro en el camino, la misma
   tolerancia que `ACCESO_CORTADO_KM` de `lib/flete.ts` (decidido en el cambio
   12).
6. **Demo reproducible.** El pronóstico real cambia cada hora y puede estar seco.
   Para la demo, armar un **escenario congelado**: tomar una fecha pasada con
   tormenta (por ejemplo, alrededor del 20/08/2025), usar como "pronóstico" la
   lluvia real de los 7 días siguientes (archivo histórico de Open-Meteo) y
   generar los escenarios del ensamble perturbándola. Guardarlo en un archivo
   como hoy `public/lluvia/<fecha>.json`. Modo "en vivo" y modo "demo", como los
   escenarios de la app actual.

## 5. Reglas de las sugerencias

1. **Fecha comprometible:** para cada lote, el primer día en que sale con una
   probabilidad igual o mayor al umbral (80 %, fijo en la pantalla por ahora).
   Es la fecha que se propone y la que queda fija al confirmar.
2. **Prioridad:** vence antes, entre las que todavía se pueden cubrir completas.
3. **Humedad:** lotes secos para lo urgente. Si no queda otra, mostrar la merma
   estimada.
4. **Repartir el riesgo:** si una solicitud usa varios lotes, preferir zonas
   distintas (por ejemplo, celdas de lluvia distintas).
5. **Confiabilidad del productor:** correr la fecha según su atraso histórico.
6. **Explicación:** cada sugerencia dice por qué. Ejemplo: *"Traé a Pérez el
   martes: el miércoles llueve y su camino tarda 3 días en secarse"*.
7. **Plan B:** para las sugerencias con baja confianza, un lote de reemplazo.

8. **Cupos del día:** los que el plan sugerido pone cada día para una
   solicitud. No cambian mientras el corredor edita: un − deja un cupo libre y
   un + lo asigna a otro lote que pueda cargar ese día. Los días que no se
   editaron se recalculan.

Algoritmo inicial: greedy, ordenado por vencimiento, contado en cupos y global
(todas las solicitudes juntas, aunque la pantalla muestre una). Un optimizador
queda para después si hace falta.

## 6. Las pantallas

La interfaz es la de `CupoLog.html`. Los detalles están en el cambio 14.

**Inicio:** se eligen lugar de entrega, comprador y producto (con el color del
semáforo de cada solicitud), y "Ver reparto sugerido".

**Reparto (lo que se podría hacer):**
- Arriba, los mismos tres selects: al cambiar uno, el reparto se actualiza sin
  volver al inicio.
- El estado de la solicitud (semáforo): 🟢 se cubre con días firmes, 🟡 se cubre
  con días tentativos o baja confianza, 🔴 no se puede cubrir completa a tiempo.
- La tira de 7 días con los cupos de cada día. Días 1 y 2 firmes, días 3 a 7
  tentativos (marcados distinto), y los de fuera de la ventana deshabilitados.
- El ranking de lotes del día, con el recuadro de los que reciben cupo, el
  stepper −/+, los datos de cada lote (clima, estado del camino, tiempo, km,
  cumplimiento, mercadería y humedad), la sugerencia del día explicada y el
  plan B.
- El mapa (MapLibre) con la ruta del lote elegido, tramo por tramo según el
  estado del camino, y la lista de tramos.
- La vista Semana: lotes × días con los cupos.
- "Confirmar y avisar" confirma todo el reparto de la solicitud (con aviso si
  quedan cupos libres). "Volver a la sugerencia" descarta las ediciones.
- Prorrateo se muestra, pero siempre deshabilitado (solo "Por puntaje").
- Un recorrido guiado, en la demo.

**Postergado por decisión con la designer** (se retoma con el cambio 15):

- Simulador "¿y si…?": cambiar la lluvia de un día o la fecha de un lote sin
  tocar lo comprometido. Postergados también el deslizador del umbral y el
  aviso de la fuente del pronóstico.
- **Planificación (lo que se acordó):**
  - Solo lo confirmado, con fecha fija y estado.
  - Se actualiza con el **clima** (si baja la confianza de una asignación) y con
    los **eventos del transportista**.
  - Warnings (bajó la confianza, lluvia durante el viaje) y errores (camino
    cortado, transportista encajado, ya no llega a la ventana).
  - Quitar una asignación es manual: el lote vuelve a estar disponible y
    aparece en el reparto.
- **Indicadores:** solicitudes cubiertas a tiempo (cantidad y toneladas),
  toneladas planificadas por día vs lo que piden las ventanas, solicitudes en
  riesgo y confiabilidad por productor.
- Las pestañas Reparto / Planificación en el encabezado.

La pantalla está pensada para la computadora, con los cortes responsivos del
diseño. El mapa es de apoyo (ver por dónde va un lote y por qué no sale), no la
vista principal.

## 7. Arquitectura

```
app/
  layout.tsx          mínimo (html, body, globals.css); cada app pone su título
  (cupolog)/          CupoLog en "/": layout propio + reparto (Planificación, postergada)
  transitar/          la app del productor, en "/transitar"
  api/corredor/       sugerencias, asignaciones, ruta, reiniciar (eventos, postergado)
components/corredor/  componentes nuevos
data/corredor.ts      solicitudes, lotes e historial de ejemplo
lib/                  motor compartido + lo nuevo:
  pronostico          lluvia pasada + 7 días + ensamble (servidor, caché 1 h)
  salida-por-dia      Dijkstra desde cada destino, tabla lote × día y camino
                      para el mapa
  sugerencias         reglas puras, testeables con Vitest
```

- `app/layout.tsx` es mínimo: cada app pone su título, su descripción y su
  `themeColor`. CupoLog vive en `app/(cupolog)/` (un route group, en `/`) y la
  app del productor en `app/transitar/`. `/corredor` redirige a `/`.
- Los estilos de CupoLog van en un CSS Module, con los tokens en la clase del
  contenedor (un CSS Module no acepta `:root`), y las fuentes con `next/font`.
- Las asignaciones y los eventos se guardan con el mismo patrón que los pins
  (`lib/server/almacen.ts`): en memoria y en `.data/*.json`, con Supabase
  opcional.
- La app del productor tiene que seguir andando igual: correr sus tests.

## 8. Cambios de OpenSpec sugeridos

Uno por cambio, en este orden. Cada uno con proposal, specs, design y tasks.

1. **`corredor-pronostico`**: la lluvia de 2 días pasados + 7 de pronóstico con
   ensamble, y el escenario congelado para la demo.
2. **`corredor-salida-por-dia`**: el Dijkstra desde cada destino, la tabla
   `lote × día → probabilidad` con la tolerancia de barro, y el camino de un
   lote para el mapa.
3. **`corredor-datos`**: el modelo, los datos de ejemplo y el almacén de
   asignaciones y eventos. Incluye el retoque del layout raíz y el sistema de
   diseño de CupoLog.
4. **`corredor-sugerencias`**: las reglas, la API y la pantalla de reparto de
   CupoLog, con el semáforo, las ediciones a mano, la confirmación y el
   recorrido guiado.
5. **`corredor-planificacion`** (postergado): la pantalla de Planificación, los
   eventos del transportista (se pueden simular con botones en la demo) y los
   warnings. Antes de aplicarlo hay que actualizarlo con lo que cambió en los
   cambios 12 a 14.

## 9. Para la demo

El guion lo lleva el recorrido guiado:

- Arranca en el escenario congelado: entre las solicitudes hay al menos una de
  cada color.
- Se elige lugar de entrega, comprador y producto, y se ve el reparto sugerido.
- Al pasar al día de la tormenta, los lotes con barro bajan al final y el
  reparto cambia. El mapa muestra por qué.
- Un − deja un cupo libre, un + lo asigna a otro lote, y "Volver a la
  sugerencia" lo deshace.
- Confirmar muestra el cronograma de cada productor, y los cupos confirmados
  se descuentan del reparto de otras solicitudes.

Cuando se retome el cambio 15: un evento "me encajé" o un pronóstico peor pone
en warning o error una asignación ya planificada, y quitarla devuelve el lote
al reparto.

## 10. Fuera de alcance

Disponibilidad de camiones, tope diario en el destino (los cupos del día
salen del plan, no los otorga el comprador), destinos fuera del departamento,
prioridad por exportador o penalidades, el modo Prorrateo, tránsito y viento
por día, y calibrar el secado de cada tramo con los reportes de la app del
productor.

## 11. Para validar con el equipo o alguien del rubro

- ¿Una entrega parcial sirve?
- ¿Qué pasa cuando no se cumple una solicitud?
- ¿Quién coordina los camiones en la práctica?
- La humedad base de cada grano y cómo se calcula la merma.
- ¿El cupo de 30 t por camión es el que corresponde?
