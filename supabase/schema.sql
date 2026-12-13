-- Ejecutar en Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  make text not null,
  model text not null,
  year integer not null,
  price numeric,
  mileage integer,
  fuel text,
  transmission text,
  description text,
  location text default 'Paraná, Entre Ríos',
  status text not null default 'available' check (status in ('available','reserved','sold')),
  featured boolean not null default false,
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  vehicle text,
  message text,
  created_at timestamptz not null default now()
);

alter table public.vehicles enable row level security;
alter table public.leads enable row level security;

-- Lectura pública solo de vehículos no vendidos.
create policy "Public can view non-sold vehicles"
on public.vehicles for select
to anon, authenticated
using (status <> 'sold');

-- Solo usuarios autenticados pueden gestionar vehículos.
create policy "Authenticated users manage vehicles"
on public.vehicles for all
to authenticated
using (true)
with check (true);

-- Visitantes pueden enviar consultas; no pueden leerlas.
create policy "Visitors can send leads"
on public.leads for insert
to anon, authenticated
with check (true);

create policy "Authenticated users read leads"
on public.leads for select
to authenticated
using (true);

-- Bucket público para imágenes de vehículos. Las cargas requieren sesión.
insert into storage.buckets (id, name, public)
values ('vehicle-photos', 'vehicle-photos', true)
on conflict (id) do nothing;

create policy "Public can view vehicle photos"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'vehicle-photos');

create policy "Authenticated users upload vehicle photos"
on storage.objects for insert
to authenticated
with check (bucket_id = 'vehicle-photos');

create policy "Authenticated users update vehicle photos"
on storage.objects for update
to authenticated
using (bucket_id = 'vehicle-photos')
with check (bucket_id = 'vehicle-photos');

create policy "Authenticated users delete vehicle photos"
on storage.objects for delete
to authenticated
using (bucket_id = 'vehicle-photos');
