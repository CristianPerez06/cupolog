## Context

Ver proposal.md. Los estados ya aceptan pins (cambio 03) y `rutear` también (cambio 06).

## Goals / Non-Goals

**Goals:** que un reporte desde el celular se vea en otra pantalla sin recargar.

**Non-Goals:** login, fotos, moderación o vencimiento de reportes.

## Decisions

### Esquema (`supabase/schema.sql`)
```sql
create table if not exists public.pins (
  id uuid primary key default gen_random_uuid(),
  lat double precision not null,
  lon double precision not null,
  tipo text not null check (tipo in ('cortado', 'barro')),
  nota text,
  creado_en timestamptz not null default now()
);
-- Tablas para cargas y viajes (todavía sin uso: los datos están en data/demo.ts).
create table if not exists public.cargas (id text primary key, productor text not null, origen_lat double precision not null, origen_lon double precision not null, destino_lat double precision not null, destino_lon double precision not null, toneladas numeric not null, tipo text not null check (tipo in ('insumo', 'grano')), ventana_hasta text, tarifa_ars numeric);
create table if not exists public.viajes (id text primary key, camion text not null, desde_acopio_id text not null, hasta_lat double precision not null, hasta_lon double precision not null);
alter table public.pins enable row level security;
create policy "pins abiertos" on public.pins for all to anon using (true) with check (true);
alter publication supabase_realtime add table public.pins;
```
La demo no tiene login: la clave anon lee y escribe los pins.

### Configuración (`lib/config-supabase.ts`)
`configSupabase()` devuelve `{ url, key }` o null, y la usan el servidor y el navegador.

Devuelve null si:
- falta la URL o la clave;
- la URL no es https y no es localhost;
- alguna de las dos coincide con `/your|tu-|xxx|<|>|placeholder|example|ejemplo|changeme/i`;
- la clave tiene menos de 20 caracteres.

**Lección:** con variables de ejemplo cargadas en Vercel, el servidor intentaba conectarse, fallaba, y la ruta quedaba girando para siempre.

### Servidor (`lib/server/almacen.ts`)
- `listarPins`, `crearPin`, `borrarPin` y `borrarTodos` usan Supabase si hay configuración.
- Sin Supabase, usan un array en memoria cargado de `.data/pins.json`. Escribir el archivo puede fallar en Vercel, donde el disco es de solo lectura, y en ese caso los pins quedan solo en memoria.
- `versionPins()` sube con cada cambio.
- `pinsParaCalcular()` envuelve `listarPins` en try/catch: si falla, loguea "No se pudieron leer los pins; se calcula sin ellos:" y devuelve `[]`. Lo usan `/api/ruta` y los endpoints del flete.
- `usaSupabase()` es para `/api/estado`.

### API
- `POST /api/pins`:
  - `lat` y `lon` tienen que ser números finitos, y `tipo` `cortado` o `barro`;
  - la nota se guarda sin espacios en los extremos, cortada a 200 caracteres, o null;
  - responde 201.
- `DELETE /api/pins?id=` borra uno y `?todos=1` borra todos; sin ninguno de los dos, 400 con "Falta id".

### Navegador (`lib/cliente/usePins.ts`)
- Las escrituras van siempre por `/api/pins`.
- Para enterarse de los cambios:
  - con Supabase, un canal `postgres_changes` sobre `public.pins` vuelve a leer;
  - sin Supabase, `setInterval` cada 3 s.
- La lista solo se actualiza si cambia la firma `id:tipo`. Sin red, se queda con la última que vio.
- Devuelve `{ pins, crear, borrar, borrarTodos }`.
- En `App.tsx`, la firma de pins entra en las dependencias de la ruta (y del flete en el cambio 08).

### Interfaz
- Botón "Marcar camino cortado", que pasa a modo `pin`. El clic en el mapa pone un borrador imantado.
- Hoja inferior con "Cortado" o "Con barro", la nota (máximo 200 caracteres), "Otro lugar" y "Guardar reporte". "Cancelar" vuelve al modo normal.
- "Borrar todos" aparece si hay pins, y el contador dice "N en el mapa" o "Ninguno todavía".
- Al tocar un pin en modo normal se ve:
  - "Camino cortado" o "Camino con barro";
  - la nota entre comillas;
  - "Reportado dd/mm hh:mm" (es-AR);
  - los botones "Cerrar" y "Ya se puede pasar".

## Risks / Trade-offs

- [Sin Supabase en Vercel, los pins no se comparten entre instancias] → conectar Supabase para la demo en vivo.
- [Clave anon con escritura abierta] → aceptable en la demo. Antes de usuarios reales, agregar auth o una RLS estricta.
