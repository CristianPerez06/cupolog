-- Esquema de Supabase para Transitar. Correr una vez en el SQL editor del proyecto.

create table if not exists public.pins (
  id uuid primary key default gen_random_uuid(),
  lat double precision not null,
  lon double precision not null,
  tipo text not null check (tipo in ('cortado', 'barro')),
  nota text,
  creado_en timestamptz not null default now()
);

-- Tablas para cargas y viajes (todavía sin uso: los datos están en data/demo.ts).
create table if not exists public.cargas (
  id text primary key,
  productor text not null,
  origen_lat double precision not null,
  origen_lon double precision not null,
  destino_lat double precision not null,
  destino_lon double precision not null,
  toneladas numeric not null,
  tipo text not null check (tipo in ('insumo', 'grano')),
  ventana_hasta text,
  tarifa_ars numeric
);

create table if not exists public.viajes (
  id text primary key,
  camion text not null,
  desde_acopio_id text not null,
  hasta_lat double precision not null,
  hasta_lon double precision not null
);

-- La demo no tiene login: la clave anon lee y escribe los pins.
-- Antes de tener usuarios reales, agregar auth o una RLS estricta.
alter table public.pins enable row level security;
create policy "pins abiertos" on public.pins for all to anon using (true) with check (true);

-- Realtime: el navegador se entera de los cambios sin recargar.
alter publication supabase_realtime add table public.pins;

-- App del corredor (CupoLog): asignaciones confirmadas y eventos del transportista,
-- separados por modo ('demo' o 'vivo'). Quitar una asignación cambia su estado a
-- 'quitada': no se borra.
create table if not exists public.corredor_asignaciones (
  id uuid primary key default gen_random_uuid(),
  modo text not null check (modo in ('demo', 'vivo')),
  solicitud_id text not null,
  lote_id text not null,
  toneladas numeric not null check (toneladas > 0),
  dia date not null,
  transportista text not null,
  estado text not null default 'planificada' check (estado in ('planificada', 'en_viaje', 'entregada', 'quitada')),
  prob_al_aceptar numeric not null check (prob_al_aceptar between 0 and 1),
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now()
);
create index if not exists corredor_asignaciones_modo on public.corredor_asignaciones (modo);

create table if not exists public.corredor_eventos (
  id uuid primary key default gen_random_uuid(),
  modo text not null check (modo in ('demo', 'vivo')),
  asignacion_id uuid not null references public.corredor_asignaciones (id) on delete cascade,
  tipo text not null check (tipo in ('sali', 'llegue', 'me_encaje', 'demorado')),
  momento timestamptz not null default now(),
  lat double precision,
  lon double precision
);
create index if not exists corredor_eventos_asignacion on public.corredor_eventos (asignacion_id);

-- Igual que los pins: la demo no tiene login y la clave anon lee y escribe.
-- Antes de tener usuarios reales, agregar auth o una RLS estricta.
alter table public.corredor_asignaciones enable row level security;
create policy "corredor asignaciones abiertas" on public.corredor_asignaciones for all to anon using (true) with check (true);
alter table public.corredor_eventos enable row level security;
create policy "corredor eventos abiertos" on public.corredor_eventos for all to anon using (true) with check (true);
