# Plan: la app del corredor (`/corredor`)

Este plan es autocontenido: se puede llevar a otra sesión o a otro repo con la
misma base (la app Transita del productor). Los nombres de archivos y funciones
son los del repo `transita`; **verificar que existan** antes de usarlos y, si
cambiaron, buscar el equivalente.

## 1. Contexto

Transita ya tiene una app para el productor: un mapa de transitabilidad de los
caminos rurales del departamento San Lorenzo (Santa Fe) según la lluvia de las
últimas 72 h, con la ruta campo → acopio que esquiva el barro, pins de "camino
cortado" y flete de vuelta.

El problema: así es "un Google Maps con más info". Además, justo después de una
tormenta toda la tierra queda en rojo y no hay ruta alternativa. El diferencial
no está en **por dónde** ir, sino en **cuándo** y **con quién**.

La nueva app es una **herramienta de gestión para el corredor de granos**, para
la hackathon (track Logística, área caminos rurales + flete). Le ayuda a cumplir
la mayor cantidad posible de solicitudes de entrega, a tiempo.

## 2. Decisiones cerradas

- **Es otra app, en el mismo repo.** Vive en `/corredor`, con su propio layout y
  sus componentes. Comparte solo el motor de `lib/`. **No es un monorepo.**
- **El corredor no acopia.** Si existe una solicitud, existe un lugar con
  capacidad para recibirla. No nos importa de quién es.
- **Un solo destino** para todos los viajes: el puerto de San Lorenzo (el mismo
  acopio-puerto de la demo actual).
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

## 3. Modelo de datos

| Entidad | Campos |
|---|---|
| **Solicitud** | id, exportador, grano, toneladas, ventana `desde` y `hasta` |
| **Lote** | id, productor, ubicación (lat, lon), grano, toneladas disponibles, humedad (%), confirmado (sí o no) |
| **Asignación** | id, solicitud, lote, toneladas, día de retiro, transportista, estado (`planificada`, `en_viaje`, `entregada`, `quitada`) |
| **Evento del transportista** | asignación, tipo (`sali`, `llegue`, `me_encaje`, `demorado`), momento, ubicación opcional |
| **Historial del productor** | entregas anteriores: fecha prometida vs real, toneladas prometidas vs reales |

Los datos de ejemplo van en `data/corredor.ts`, como hoy `data/demo.ts`: unas 6
a 10 solicitudes y 30 a 40 lotes repartidos por el departamento, con granos y
ventanas que generen casos verdes, amarillos y rojos.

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
   no sirve para cientos de cálculos. Valhalla queda solo para dibujar una ruta
   cuando alguien la pide.
4. **Un Dijkstra desde el destino.** Como todos van al mismo lugar, no correr uno
   por lote: correr **uno por (día, escenario) desde el destino** y leer el
   barro hasta cada lote. Con 7 días × ~30 escenarios son ~210 corridas en lugar
   de ~8.400. Es una función nueva al lado de `caminoConMenosBarro`, que no la
   reemplaza. Verificar que la red sea no dirigida (o invertir las aristas).
5. **"Sale sin barro"** = `barroM` ≤ una tolerancia. Decidir en el design: 0, o
   un margen chico para el acceso al campo (la app del productor usa 300 m en
   `ACCESO_CORTADO_KM` de `lib/flete.ts`).
6. **Demo reproducible.** El pronóstico real cambia cada hora y puede estar seco.
   Para la demo, armar un **escenario congelado**: tomar una fecha pasada con
   tormenta (por ejemplo, alrededor del 20/08/2025), usar como "pronóstico" la
   lluvia real de los 7 días siguientes (archivo histórico de Open-Meteo) y
   generar los escenarios del ensamble perturbándola. Guardarlo en un archivo
   como hoy `public/lluvia/<fecha>.json`. Modo "en vivo" y modo "demo", como los
   escenarios de la app actual.

## 5. Reglas de las sugerencias

1. **Fecha comprometible:** para cada lote, el primer día en que sale con una
   probabilidad igual o mayor al umbral (80 %, ajustable). Es la fecha que se
   propone y la que queda fija al aceptar.
2. **Prioridad:** vence antes, entre las que todavía se pueden cubrir completas.
3. **Humedad:** lotes secos para lo urgente. Si no queda otra, mostrar la merma
   estimada.
4. **Repartir el riesgo:** si una solicitud usa varios lotes, preferir zonas
   distintas (por ejemplo, celdas de lluvia distintas).
5. **Confiabilidad del productor:** correr la fecha según su atraso histórico.
6. **Explicación:** cada sugerencia dice por qué. Ejemplo: *"Traé a Pérez el
   martes: el miércoles llueve y su camino tarda 3 días en secarse"*.
7. **Plan B:** para las sugerencias con baja confianza, un lote de reemplazo.

Algoritmo inicial: greedy, ordenado por vencimiento. Un optimizador queda para
después si hace falta.

## 6. Las dos pantallas

**Sugerencias (lo que se podría hacer):**
- Semáforo de solicitudes: 🟢 se cubre con días firmes, 🟡 se cubre con días
  tentativos o baja confianza, 🔴 no se puede cubrir completa a tiempo.
- Plan sugerido por solicitud: lotes, toneladas, día, confianza y explicación.
- Aceptar, rechazar o editar cada sugerencia. Lo aceptado pasa a Planificación.
- Simulador "¿y si…?": cambiar la lluvia de un día o la fecha de un lote sin
  tocar lo comprometido.
- Horizonte: días 1 y 2 firmes, días 3 a 7 tentativos (marcados distinto).

**Planificación (lo que se acordó):**
- Solo lo aceptado, con fecha fija y estado.
- Se actualiza con el **clima** (si baja la confianza de una asignación) y con
  los **eventos del transportista**.
- Warnings (bajó la confianza, lluvia durante el viaje) y errores (camino
  cortado, transportista encajado, ya no llega a la ventana).
- Quitar una asignación es manual: el lote vuelve a estar disponible y aparece
  en Sugerencias.

**Indicadores:** solicitudes cubiertas a tiempo (cantidad y toneladas),
toneladas planificadas por día vs lo que piden las ventanas, solicitudes en
riesgo y confiabilidad por productor.

La pantalla está pensada para la computadora. El mapa es de apoyo (ver dónde
están los lotes y por qué uno no sale), no la vista principal.

## 7. Arquitectura

```
app/
  layout.tsx          mínimo (html, body, globals.css); cada app pone su título
  page.tsx            la app del productor, sin cambios de comportamiento
  corredor/           layout propio + Sugerencias + Planificación
  api/corredor/       sugerencias, asignaciones, eventos
components/corredor/  componentes nuevos
data/corredor.ts      solicitudes, lotes e historial de ejemplo
lib/                  motor compartido + lo nuevo:
  pronostico          lluvia pasada + 7 días + ensamble (servidor, caché 1 h)
  salida-por-dia      Dijkstra desde el destino, tabla lote × día
  sugerencias         reglas puras, testeables con Vitest
```

- Hoy `app/layout.tsx` tiene el título, la descripción y el `themeColor` de la
  app del productor. Hay que pasarlos a la página del productor para que
  `/corredor` no los herede.
- Las asignaciones y los eventos se guardan con el mismo patrón que los pins
  (`lib/server/almacen.ts`): en memoria y en `.data/*.json`, con Supabase
  opcional.
- La app del productor tiene que seguir andando igual: correr sus tests.

## 8. Cambios de OpenSpec sugeridos

Uno por cambio, en este orden. Cada uno con proposal, specs, design y tasks.

1. **`corredor-pronostico`**: la lluvia de 2 días pasados + 7 de pronóstico con
   ensamble, y el escenario congelado para la demo.
2. **`corredor-salida-por-dia`**: el Dijkstra desde el destino y la tabla
   `lote × día → probabilidad`, con la tolerancia de barro.
3. **`corredor-datos`**: el modelo, los datos de ejemplo y el almacén de
   asignaciones y eventos. Incluye el retoque del layout raíz.
4. **`corredor-sugerencias`**: las reglas, la API y la pantalla de Sugerencias,
   con el semáforo y el simulador.
5. **`corredor-planificacion`**: la pantalla de Planificación, los eventos del
   transportista (se pueden simular con botones en la demo) y los warnings.

## 9. Para la demo

- Arranca en el escenario congelado: el semáforo muestra al menos una solicitud
  de cada color.
- Aceptar una sugerencia la pasa a Planificación.
- En el simulador, sumar lluvia a un día cambia el semáforo y las fechas.
- Un evento "me encajé" o un pronóstico peor pone en warning o error una
  asignación ya planificada.
- Quitarla devuelve el lote a Sugerencias.

## 10. Fuera de alcance

Disponibilidad de camiones, tope diario en el destino (cupos), varios destinos,
prioridad por exportador o penalidades, y calibrar el secado de cada tramo con
los reportes de la app del productor.

## 11. Para validar con el equipo o alguien del rubro

- ¿Una entrega parcial sirve?
- ¿Qué pasa cuando no se cumple una solicitud?
- ¿Quién coordina los camiones en la práctica?
- La humedad base de cada grano y cómo se calcula la merma.
