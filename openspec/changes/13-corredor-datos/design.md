## Context

Ver proposal.md y `docs/plan-corredor.md` (secciones 2, 3 y 7). Lo que ya hay:

- `app/layout.tsx` exporta `metadata` (título "Transitar · ¿Llego hoy al acopio?" y descripción) y `viewport` (`themeColor: "#f6f4ef"`, `width`, `initialScale`).
- `app/globals.css` pone `html, body { height: 100%; overflow: hidden }` (la app del productor es un mapa a pantalla completa) y las variables de color de Transitar (`--verde`, `--amarillo`, `--rojo`, etc.).
- `lib/server/almacen.ts`: pins en Supabase si `configSupabase()` da algo; si no, en memoria, con una promesa de carga perezosa y escritura a `.data/pins.json`. Si el disco es de solo lectura (Vercel), quedan en memoria y se avisa por consola. Lleva un contador `version`.
- `data/demo.ts`: `ACOPIOS`, con tres puertos: `puerto-sl` (Terminal portuaria San Lorenzo), `puerto-pgsm` (Terminal Puerto Gral. San Martín) y `puerto-timbues` (Terminal Timbúes).
- `CupoLog.html` (la UI propuesta por la designer): los tokens de color claro y oscuro, las fuentes Sora (títulos y números) e Inter (texto), y los componentes (`.panel`, `.btn`, `.seg`, `.status`, `.dbtn`, `.rrow`, etc.).

### Decisiones acordadas con la designer (que impactan este cambio)
- La app del corredor se llama **CupoLog**. La app del productor sigue siendo Transitar.
- Se usa **todo** el sistema de diseño de `CupoLog.html`, incluido el modo claro/oscuro, salvo el mapa (MapLibre, cambio 14).
- **Unidad: el cupo**, un camión de 30 t, como en el diseño.
- Hay que poder elegir **lugar de entrega, comprador y producto**: hacen falta varios destinos.
- Solo se muestran los datos que tenemos (sin tránsito ni viento por día).
- Planificación (cambio 15) queda postergada: no hay pestañas por ahora.

## Goals / Non-Goals

**Goals:** el modelo de la sección 3 del plan, datos de ejemplo que sirvan igual en demo y en vivo y que se puedan elegir por lugar, comprador y producto, persistencia simple, y `/corredor` con el sistema de diseño de CupoLog e independiente de la app del productor sin tocar su comportamiento.

**Non-Goals:** login o multiusuario, carga de datos desde la interfaz, camiones (siempre hay), un tope diario de cupos en el destino, o destinos fuera del departamento.

## Decisions

### Tipos (`lib/tipos-corredor.ts`)
```ts
export type Grano = "soja" | "maiz" | "trigo" | "sorgo";

/** Toneladas por cupo (un camión). Todas las toneladas de los datos de ejemplo son múltiplos. */
export const TN_CAMION = 30;

/** Fechas AAAA-MM-DD, ya resueltas para el modo (ver ventanas relativas). */
export type Solicitud = {
  id: string; destinoId: string; exportador: string; grano: Grano;
  toneladas: number; desde: string; hasta: string;
};

export type Lote = {
  id: string; productor: string; lat: number; lon: number; grano: Grano;
  toneladas: number; humedad: number; confirmado: boolean;
};

export type EstadoAsignacion = "planificada" | "en_viaje" | "entregada" | "quitada";

export type Asignacion = {
  id: string; modo: ModoCorredor; solicitudId: string; loteId: string;
  /** Cupos × TN_CAMION. */
  toneladas: number;
  /** Día de retiro, AAAA-MM-DD: queda fijo al confirmar. */
  dia: string;
  transportista: string;
  estado: EstadoAsignacion;
  /** Probabilidad de salir ese día al confirmar, para detectar si baja (cambio 15). */
  probAlAceptar: number;
  creadaEn: string;
  actualizadaEn: string;
};

export type TipoEvento = "sali" | "llegue" | "me_encaje" | "demorado";
export type EventoTransportista = {
  id: string; modo: ModoCorredor; asignacionId: string; tipo: TipoEvento;
  momento: string; lat: number | null; lon: number | null;
};

export type EntregaHistorica = {
  productor: string; fechaPrometida: string; fechaReal: string;
  toneladasPrometidas: number; toneladasReales: number;
};
```
La asignación y el evento llevan `modo` para que lo que se confirma en la demo no aparezca en vivo, y al revés. `cupos(t) = t / TN_CAMION`.

### Datos de ejemplo (`data/corredor.ts`)
- **Destinos:** `DESTINOS_CORREDOR = ["puerto-sl", "puerto-pgsm", "puerto-timbues"]` y `destinosCorredor()`, que los busca en `ACOPIOS`. Son los "Lugar de entrega" de la pantalla.
- **Ventanas relativas:** `SOLICITUDES_BASE` guarda `desdeDia` y `hastaDia` (1 = día 1 del pronóstico). `solicitudesPara(fecha)` las resuelve a fechas. Así, el demo (día 1 = 17/08/2025) y el vivo (día 1 = hoy) usan los mismos datos.
- **8 solicitudes**, de 60 a 300 t (2 a 10 cupos), **múltiplos de 30**, de soja, maíz, trigo y sorgo. Se reparten en los 3 puertos (3, 3 y 2). Hay **una sola por cada combinación de lugar, comprador y producto**, para que los tres selects de la pantalla identifiquen una solicitud. Al menos un comprador tiene dos productos en un mismo puerto, para que el selector de producto tenga más de una opción. Los compradores son genéricos ("Exportadora del Litoral (ejemplo)"). Hay ventanas cortas que vencen en los días 2 y 3 (para que la tormenta las ponga en riesgo), ventanas medias (días 3 a 5) y largas (días 2 a 7), y una de **sorgo** con pocos lotes, que queda en rojo a propósito.
- **36 lotes** repartidos en 22 celdas, uno o dos por celda (`r0c4`, `r1c4` y `r2c4` caen sobre el río o la ciudad y no tienen caminos rurales aptos), de **30 a 120 t (1 a 4 cupos), múltiplos de 30**, con humedad de 11 a 18 %. 4 tienen `confirmado: false` y no aparecen como opción. Los productores son genéricos ("Establecimiento La Aurora (ejemplo)", "Pérez Hnos. (ejemplo)") y algunos tienen 2 o 3 lotes. Un lote puede ir a cualquiera de los 3 puertos.
- **Coordenadas sobre la red:** `spike/lotes-corredor.ts` elige puntos a mitad de tramos rurales (`track`, `unclassified` o `tertiary`, sin avenidas ni calles) de tierra y consolidado aptos para camiones, dentro de la grilla, con distintas distancias a los puertos, y los imprime para pegarlos en el archivo. `tests/corredor-datos.test.ts` verifica que todos enganchan a menos de 300 m.
- **Historial:** de 3 a 6 entregas por productor. La mayoría puntuales y completas; dos productores se atrasan 1 o 2 días y uno entrega un 10 % menos.
- **`TRANSPORTISTAS`:** 6 nombres "(ejemplo)". El sistema asigna uno por turno al confirmar (supuesto, ver abajo).
- **`HUMEDAD_BASE`** (supuesto, sección 11 del plan): soja 13,5 %, maíz 14,5 %, trigo 14 %, sorgo 15 %.
- Las cifras finales (toneladas y ventanas) se ajustan en el cambio 14 hasta que el demo dé al menos una solicitud de cada color.

### Almacén (`lib/server/almacen-corredor.ts`)
Es el mismo patrón que `almacen.ts`, con el mismo cliente de Supabase (`configSupabase()`) y la carga perezosa:
- `listarAsignaciones(modo)`, `crearAsignaciones(nuevas[])` (todas o ninguna: si una falla la validación del esquema, no se guarda ninguna), `cambiarEstado(id, estado)`, `obtenerAsignacion(id)`.
- `listarEventos(modo, asignacionId?)` y `crearEvento(nuevo)`. Las reglas de qué estado sigue a cada evento quedan para el cambio 15.
- `reiniciar(modo)`: borra las asignaciones y eventos del modo, para volver a empezar la demo.
- `versionCorredor()`: sube con cada escritura, como `versionPins()`.
- Local: `.data/asignaciones.json` y `.data/eventos.json`, ya ignorados por `/.data/` en `.gitignore`. Si no se pueden escribir, quedan en memoria y se avisa por consola.
- Supabase: tablas `corredor_asignaciones` y `corredor_eventos` con columnas `snake_case` y `modo text check (modo in ('demo','vivo'))`, la misma RLS abierta que los pins y la misma advertencia en `supabase/schema.sql`. El alta de varias va en un solo `insert`. La conversión entre `snake_case` y `camelCase` vive solo en el almacén.
- **Quitar no borra:** cambia el estado a `quitada`. Las asignaciones quitadas no cuentan para las toneladas comprometidas, pero quedan para el historial.

### Layout raíz y `/corredor`
- `app/layout.tsx` queda con `html lang="es-AR"`, `body`, `globals.css` y `viewport = { width: "device-width", initialScale: 1 }`.
- `app/page.tsx` exporta el `metadata` actual y `viewport = { themeColor: "#f6f4ef" }`. En Next 16, `page.tsx` puede exportar `metadata` y `viewport` (ver `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-viewport.md`). Como se combina con el layout, la página del productor termina igual que antes.
- `app/corredor/layout.tsx` exporta `metadata = { title: "CupoLog", description: "A qué lotes darle los cupos de cada día para cumplir las solicitudes antes de que venzan." }` y `viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F3F6F4" }, { media: "(prefers-color-scheme: dark)", color: "#0E1411" }] }` (el `--bg` de cada tema).

### Sistema de diseño de CupoLog
- **Fuentes:** Sora (500, 600, 700) e Inter (400, 500, 600) con `next/font/google` en `app/corredor/layout.tsx` (ver `node_modules/next/dist/docs/01-app/03-api-reference/02-components/font.md`), expuestas como variables CSS `--f-display` y `--f-body`. No se usa el `<link>` a Google Fonts del HTML.
- **Tokens:** todos los de `CupoLog.html` (`--bg`, `--surface`, `--surface-2`, `--line`, `--fg`, `--muted`, `--accent`, `--accent-soft`, `--on-accent`, `--ok`, `--warn`, `--bad` y sus `-soft`, `--t-green`, `--t-yellow`, `--t-red`, `--rain`, `--sun`, `--wind`, `--hover`, `--land`, `--water`, `--road`, `--river`, `--scrim` y los de grano `--c-soja`, `--c-trigo`, `--c-maiz`, `--c-sorgo`), copiados tal cual.
- **CSS Modules, sin `:root`:** según la documentación de Next 16, los estilos globales no se descargan al navegar entre rutas y chocarían con los del productor, y un CSS Module no acepta selectores globales como `:root`. Por eso los tokens van en la clase del contenedor (`.corredor { --bg: …; }`), el modo oscuro en `.corredor[data-theme="dark"]` y en `@media (prefers-color-scheme: dark) { .corredor:not([data-theme="light"]) { … } }`, y las clases de componentes del HTML se traducen a clases del módulo con los mismos nombres. Las variables de Transitar de `globals.css` no se usan en el corredor.
- **Contenedor con scroll:** `globals.css` deja el `body` sin scroll, así que el contenedor `.corredor` es `position: fixed; inset: 0; overflow: auto` y es el que scrollea. Lo que en el HTML es `sticky` (el pie y el mapa) funciona igual dentro de él, y todo lo que en el HTML escucha el scroll de `window` (el recorrido guiado, cambio 14) escucha el del contenedor.
- **Claro/oscuro:** `components/corredor/tema.ts` lee y guarda la elección en `localStorage` (`cupolog-tema`) y la pone en `data-theme` del contenedor. Sin elección, sigue a `prefers-color-scheme`. Para no ver un parpadeo, el layout incluye un script en línea chico que pone `data-theme` antes de pintar.
- **Encabezado (`components/corredor/Encabezado.tsx`):** el `header.top` del diseño, con el logo de CupoLog (el camión sobre `--accent`), a la derecha la fecha del modo ("Demo · 17/08/2025" o "En vivo · {hoy}") y el botón claro/oscuro. El botón "Recorrido" lo agrega el cambio 14. **No hay pestañas** mientras Planificación esté postergada (cambio 15).
- **Modo por URL:** `/corredor?modo=vivo`. Por defecto es `demo` (el plan dice que la demo arranca en el escenario congelado). El layout no recibe `searchParams`, así que cada página lee el modo y se lo pasa al encabezado.
- En este cambio, `app/corredor/page.tsx` es una página de servidor que lista las solicitudes (con su lugar de entrega, sus fechas resueltas y sus cupos) y los lotes del modo, con los estilos del sistema (`.panel`). Sirve para verificar los datos y el tema.

## Supuestos (sección 11 del plan)

- **Quién coordina los camiones:** el sistema asigna un transportista de la lista. No se modela disponibilidad.
- **Humedad base de cada grano:** los valores de arriba son orientativos y están marcados como supuesto en el código.
- **Cupo de 30 t:** es la carga típica de un camión con acoplado y la del diseño. Si el rubro dice otra, se cambia `TN_CAMION` y las cifras del ejemplo.

## Risks / Trade-offs

- [Lotes que dejan de enganchar si se regenera la red] → el test de enganche lo detecta. Se vuelve a correr el spike.
- [Ventanas relativas en vivo] → en vivo, las solicitudes "se mueven" con el día. Es intencional: son datos de ejemplo.
- [Vercel sin Supabase] → las asignaciones quedan en memoria por instancia, como los pins.
- [Toneladas múltiplos de 30] → simplifica todo (los cupos siempre son enteros), pero es una restricción de los datos de ejemplo, no del modelo. Si llegan datos reales con otras cifras, el cambio 14 tiene que decidir cómo redondear el último camión.
