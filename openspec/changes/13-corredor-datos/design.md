## Context

Ver proposal.md y `docs/plan-corredor.md` (secciones 2, 3 y 7). Lo que ya hay:

- `app/layout.tsx` exporta `metadata` (título "Transitar · ¿Llego hoy al acopio?" y descripción) y `viewport` (`themeColor: "#f6f4ef"`, `width`, `initialScale`).
- `app/globals.css` pone `html, body { height: 100%; overflow: hidden }` (la app del productor es un mapa a pantalla completa) y las variables de color (`--verde`, `--amarillo`, `--rojo`, etc.).
- `lib/server/almacen.ts`: pins en Supabase si `configSupabase()` da algo; si no, en memoria, con una promesa de carga perezosa y escritura a `.data/pins.json`. Si el disco es de solo lectura (Vercel), quedan en memoria y se avisa por consola. Lleva un contador `version`.
- `data/demo.ts`: `ACOPIOS`, con `puerto-sl` (Terminal portuaria San Lorenzo, −32,735, −60,722).

## Goals / Non-Goals

**Goals:** el modelo de la sección 3 del plan, datos de ejemplo que sirvan igual en demo y en vivo, persistencia simple, y `/corredor` independiente de la app del productor sin tocar su comportamiento.

**Non-Goals:** login o multiusuario, carga de datos desde la interfaz, camiones (siempre hay), cupos en el destino o más de un destino.

## Decisions

### Tipos (`lib/tipos-corredor.ts`)
```ts
export type Grano = "soja" | "maiz" | "trigo" | "girasol";

/** Fechas AAAA-MM-DD, ya resueltas para el modo (ver ventanas relativas). */
export type Solicitud = { id: string; exportador: string; grano: Grano; toneladas: number; desde: string; hasta: string };

export type Lote = {
  id: string; productor: string; lat: number; lon: number; grano: Grano;
  toneladas: number; humedad: number; confirmado: boolean;
};

export type EstadoAsignacion = "planificada" | "en_viaje" | "entregada" | "quitada";

export type Asignacion = {
  id: string; modo: ModoCorredor; solicitudId: string; loteId: string;
  toneladas: number;
  /** Día de retiro, AAAA-MM-DD: queda fijo al aceptar. */
  dia: string;
  transportista: string;
  estado: EstadoAsignacion;
  /** Probabilidad de salir ese día al aceptar, para detectar si baja (cambio 15). */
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
La asignación y el evento llevan `modo` para que lo que se acepta en la demo no aparezca en vivo, y al revés.

### Datos de ejemplo (`data/corredor.ts`)
- **Ventanas relativas:** `SOLICITUDES_BASE` guarda `desdeDia` y `hastaDia` (1 = día 1 del pronóstico). `solicitudesPara(fecha)` las resuelve a fechas. Así, el demo (día 1 = 17/08/2025) y el vivo (día 1 = hoy) usan los mismos datos.
- **8 solicitudes**, de exportadores genéricos ("Exportadora del Litoral (ejemplo)"), entre 60 y 300 t, de soja, maíz y trigo. Hay ventanas cortas que vencen en los días 2 y 3 (para que la tormenta las ponga en riesgo), ventanas medias (días 3 a 5) y largas (días 2 a 7), y una de girasol con pocos lotes, que queda en rojo a propósito.
- **36 lotes** repartidos en las 25 celdas (como mucho 3 por celda), de entre 25 y 120 t y con humedad de 11 a 18 %. 4 tienen `confirmado: false` y no aparecen como opción. Los productores son genéricos ("Establecimiento La Aurora (ejemplo)", "Pérez Hnos. (ejemplo)") y algunos tienen 2 o 3 lotes.
- **Coordenadas sobre la red:** `spike/lotes-corredor.ts` elige puntos a mitad de tramos de tierra y consolidado aptos para camiones, uno por celda y con distintas distancias al puerto, y los imprime para pegarlos en el archivo. `tests/corredor-datos.test.ts` verifica que todos enganchan a menos de 300 m.
- **Historial:** de 3 a 6 entregas por productor. La mayoría puntuales y completas; dos productores se atrasan 1 o 2 días y uno entrega un 10 % menos.
- **`TRANSPORTISTAS`:** 6 nombres "(ejemplo)". El sistema asigna uno por turno al aceptar y se puede cambiar (supuesto, ver abajo).
- **`HUMEDAD_BASE`** (supuesto, sección 11 del plan): soja 13,5 %, maíz 14,5 %, trigo 14 %, girasol 11 %.
- `DESTINO_ID = "puerto-sl"` y `destinoCorredor()`, que lo busca en `ACOPIOS`.
- Las cifras finales (toneladas y ventanas) se ajustan en el cambio 14 hasta que el demo dé al menos una solicitud de cada color.

### Almacén (`lib/server/almacen-corredor.ts`)
Es el mismo patrón que `almacen.ts`, con el mismo cliente de Supabase (`configSupabase()`) y la carga perezosa:
- `listarAsignaciones(modo)`, `crearAsignacion(nueva)`, `cambiarEstado(id, estado)`, `obtenerAsignacion(id)`.
- `listarEventos(modo, asignacionId?)` y `crearEvento(nuevo)`. Las reglas de qué estado sigue a cada evento quedan para el cambio 15.
- `reiniciar(modo)`: borra las asignaciones y eventos del modo, para volver a empezar la demo.
- `versionCorredor()`: sube con cada escritura, como `versionPins()`.
- Local: `.data/asignaciones.json` y `.data/eventos.json`, ya ignorados por `/.data/` en `.gitignore`. Si no se pueden escribir, quedan en memoria y se avisa por consola.
- Supabase: tablas `corredor_asignaciones` y `corredor_eventos` con columnas `snake_case` y `modo text check (modo in ('demo','vivo'))`, la misma RLS abierta que los pins y la misma advertencia en `supabase/schema.sql`. La conversión entre `snake_case` y `camelCase` vive solo en el almacén.
- **Quitar no borra:** cambia el estado a `quitada`. Las asignaciones quitadas no cuentan para las toneladas comprometidas, pero quedan para el historial.

### Layout raíz y `/corredor`
- `app/layout.tsx` queda con `html lang="es-AR"`, `body`, `globals.css` y `viewport = { width: "device-width", initialScale: 1 }`.
- `app/page.tsx` exporta el `metadata` actual y `viewport = { themeColor: "#f6f4ef" }`. En Next 16, `page.tsx` puede exportar `metadata` y `viewport` (ver `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-viewport.md`). Como se combina con el layout, la página del productor termina igual que antes.
- `app/corredor/layout.tsx` exporta `metadata = { title: "Transitar · Corredor", description: "Qué lotes traer qué día para cumplir las solicitudes antes de que venzan." }` y `viewport = { themeColor: "#ffffff" }`.
- **Estilos con CSS Modules** (`corredor.module.css`) y no con un CSS global: según la documentación de Next 16, los estilos globales no se descargan al navegar entre rutas y chocarían con los del productor. Las variables de color de `globals.css` se reusan.
- `globals.css` deja el `body` sin scroll, así que el layout del corredor envuelve todo en un contenedor `position: fixed; inset: 0; overflow: auto`.
- **Modo por URL:** `/corredor?modo=vivo`. Por defecto es `demo` (el plan dice que la demo arranca en el escenario congelado). El layout no recibe `searchParams`, así que cada página lee el modo y se lo pasa a `components/corredor/Encabezado.tsx`, que tiene el nombre de la app, las pestañas "Sugerencias" (`/corredor`) y "Planificación" (`/corredor/planificacion`), y el selector de modo, que conserva la pestaña.
- En este cambio, `app/corredor/page.tsx` es una página de servidor que lista las solicitudes (con sus fechas resueltas) y los lotes del modo. Sirve para verificar los datos.

## Supuestos (sección 11 del plan)

- **Quién coordina los camiones:** el sistema asigna un transportista de la lista y el corredor lo puede cambiar. No se modela disponibilidad.
- **Humedad base de cada grano:** los valores de arriba son orientativos y están marcados como supuesto en el código.

## Risks / Trade-offs

- [Lotes que dejan de enganchar si se regenera la red] → el test de enganche lo detecta. Se vuelve a correr el spike.
- [Ventanas relativas en vivo] → en vivo, las solicitudes "se mueven" con el día. Es intencional: son datos de ejemplo.
- [Vercel sin Supabase] → las asignaciones quedan en memoria por instancia, como los pins.
