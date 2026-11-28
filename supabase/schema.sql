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
