## 1. Reglas

- [x] 1.1 Crear `lib/sugerencias.ts` con las constantes, la conversión a cupos, `libres`/`faltan`, `confiabilidad`, `fechaComprometible`, `merma` (marcada como supuesto) y los tipos de salida.
- [x] 1.2 Implementar el plan base de `sugerir()`: orden por vencimiento, factibilidad sin consumir, clave de elección, reparto de lotes, tablas por destino, semáforo, `explicar()` y plan B.
- [x] 1.3 Agregar los cupos del día, las ediciones (días editados recortados a lo posible y días sin editar que se vuelven a llenar), los cupos libres y `rankingDelDia()` con los motivos y el movimiento respecto del día anterior.
- [x] 1.4 `tests/sugerencias.test.ts` con tablas armadas a mano: fecha comprometible (espera y atraso), rojo sin consumir, lote repartido, parcial que no cuenta, zona distinta, seco para lo urgente, los tres colores, la frase "antes de la lluvia", plan B sin consumir, dos destinos con probabilidades distintas, − que deja un cupo libre, + sin cupos libres, + sobre un lote con barro (no se aplica), días sin editar que se recalculan, una edición que deja cupos libres en otra solicitud, el ranking del día de tormenta y un caso documentado en que el greedy no es óptimo.

## 2. API

- [x] 2.1 Crear `POST /api/corredor/sugerencias` (validación, `tablaDe` por destino con los lotes confirmados, asignaciones activas del modo, ediciones y el clima por celda).
- [x] 2.2 Crear `POST /api/corredor/asignaciones` para confirmar el reparto de una solicitud, con las validaciones (400 y 409), `crearAsignaciones` (todas o ninguna), `probAlAceptar` y el transportista por turno.
- [x] 2.3 Crear `GET /api/corredor/ruta` con `caminoDe()` y `POST /api/corredor/reiniciar` (400 fuera de la demo).
- [x] 2.4 Verificar con curl: sugerencias en demo, con ediciones y con un cuerpo inválido (400); confirmar con cupos de más (409, sin guardar nada) y confirmar bien (201); la ruta de un lote; reiniciar en demo (200) y en vivo (400).

## 3. Pantalla

- [x] 3.1 `lib/cliente/formato-corredor.ts` (día de la semana es-AR con "hoy" y "mañana", %, tn, km, minutos, plurales) y `components/corredor/iconos.tsx` con los íconos de `CupoLog.html` (clima, km, tiempo, stock, ok, warn, día, semana, mano, rotar) y los de grano (soja, trigo, maíz, sorgo).
- [x] 3.2 `Corredor.tsx` (estado, pedidos y vistas), `Inicio.tsx` (selects encadenados y chips con el color del semáforo) y `BarraSeleccion.tsx` (los tres selects arriba del reparto, que actualizan en el lugar).
- [x] 3.3 `Reparto.tsx` con el encabezado y el estado en tres colores, la barra de herramientas (Prorrateo siempre deshabilitado), `TiraDias.tsx` (firme, tentativo y fuera de ventana) y el pie con "Volver a la sugerencia", "Confirmar y avisar" y "Confirmar igual".
- [x] 3.4 `RankingDia.tsx` con la sugerencia del día, el recuadro de cupos con las barritas y los cupos libres, las filas con los datos y el stepper −/+, las notas del día y la animación FLIP al cambiar de día.
- [x] 3.5 `MapaRuta.tsx` con MapLibre (estilo claro y oscuro), la ruta por tramo con los colores de estado, los pines del diseño, la lluvia por tramo, la leyenda, la lista de tramos y los motivos del lote.
- [x] 3.6 `VistaSemana.tsx` y `Confirmado.tsx`.
- [x] 3.7 `Recorrido.tsx` con el `coach` del diseño adaptado (solo en demo, reinicia al empezar, escucha el scroll del contenedor), el botón "Recorrido" en `Encabezado.tsx` y el toast.
- [x] 3.8 `app/corredor/page.tsx` que usa `Corredor.tsx` con el modo de la URL.

## 4. Demo

- [x] 4.1 Ajustar `data/corredor.ts` con el escenario congelado hasta tener los tres colores sin nada confirmado, un día de tormenta en la solicitud del guion que cambie el ranking, y un − que se pueda reasignar con +. Elegir la solicitud y el día del guion del recorrido y anotar las cifras en un comentario.
- [x] 4.2 Verificar en el navegador, en claro y en oscuro: el recorrido completo; los tres colores; cambiar lugar, comprador y producto desde la barra (el reparto se actualiza sin volver al inicio); el cambio de día con el reorden; la ruta en el mapa al elegir un lote; − y + con cupos libres; "Volver a la sugerencia"; la vista Semana; confirmar con cupos libres ("Confirmar igual") y sin; que lo confirmado se descuenta en otra solicitud que usaba el mismo lote; Prorrateo deshabilitado; `?modo=vivo` (sin recorrido).
- [x] 4.3 Correr `pnpm typecheck` y `pnpm test`, y verificar que `/` sigue igual.
