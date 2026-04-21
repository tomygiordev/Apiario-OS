create extension if not exists "uuid-ossp";

create table productores (
  id uuid primary key default uuid_generate_v4(),
  nombre text not null,
  cuit text not null unique,
  email text,
  telefono text,
  direccion text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table salas_extraccion (
  id uuid primary key default uuid_generate_v4(),
  nombre text not null,
  cuit text not null unique,
  direccion text,
  capacidad_diaria_tambores integer not null default 100,
  precio_por_kilo numeric(10, 4) not null default 0,
  comision_porcentaje numeric(5, 2) not null default 10.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table apiarios (
  id uuid primary key default uuid_generate_v4(),
  productor_id uuid not null references productores(id) on delete cascade,
  nombre text not null,
  ubicacion text,
  cantidad_colmenas integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table turnos (
  id uuid primary key default uuid_generate_v4(),
  productor_id uuid not null references productores(id) on delete restrict,
  sala_id uuid not null references salas_extraccion(id) on delete restrict,
  fecha_inicio timestamptz not null,
  fecha_fin timestamptz,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'completado', 'cancelado')),
  observaciones text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table dtes (
  id uuid primary key default uuid_generate_v4(),
  productor_id uuid not null references productores(id) on delete restrict,
  turno_id uuid references turnos(id) on delete set null,
  numero_dte text not null unique,
  fecha_emision timestamptz not null,
  apiario_origen_id uuid references apiarios(id) on delete set null,
  estado text not null default 'borrador' check (estado in ('borrador', 'sincronizado', 'procesado')),
  payload_offline jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table tambores (
  id uuid primary key default uuid_generate_v4(),
  qr_code text not null unique,
  productor_id uuid not null references productores(id) on delete restrict,
  dte_id uuid references dtes(id) on delete set null,
  turno_id uuid references turnos(id) on delete set null,
  peso_bruto numeric(10, 3),
  tara numeric(10, 3),
  peso_neto numeric(10, 3) generated always as (
    case when peso_bruto is not null and tara is not null then peso_bruto - tara else null end
  ) stored,
  estado text not null default 'vacio' check (estado in ('vacio', 'lleno', 'en_sala', 'procesado')),
  fecha_ingreso_sala timestamptz,
  fecha_procesado timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table liquidaciones (
  id uuid primary key default uuid_generate_v4(),
  productor_id uuid not null references productores(id) on delete restrict,
  sala_id uuid not null references salas_extraccion(id) on delete restrict,
  fecha_desde timestamptz not null,
  fecha_hasta timestamptz not null,
  total_kilos numeric(10, 3) not null default 0,
  precio_por_kilo numeric(10, 4) not null,
  subtotal numeric(12, 2) not null default 0,
  comision_porcentaje numeric(5, 2) not null,
  monto_comision numeric(12, 2) not null default 0,
  total_a_pagar numeric(12, 2) not null default 0,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'pagada')),
  tambores_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_apiarios_productor_id on apiarios(productor_id);
create index idx_turnos_productor_id on turnos(productor_id);
create index idx_turnos_sala_id on turnos(sala_id);
create index idx_turnos_fecha_inicio on turnos(fecha_inicio);
create index idx_dtes_productor_id on dtes(productor_id);
create index idx_dtes_turno_id on dtes(turno_id);
create index idx_tambores_productor_id on tambores(productor_id);
create index idx_tambores_dte_id on tambores(dte_id);
create index idx_tambores_turno_id on tambores(turno_id);
create index idx_tambores_estado on tambores(estado);
create index idx_tambores_qr_code on tambores(qr_code);
create index idx_liquidaciones_productor_id on liquidaciones(productor_id);
create index idx_liquidaciones_estado on liquidaciones(estado);

create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_productores_updated_at before update on productores for each row execute function update_updated_at();
create trigger trg_salas_updated_at before update on salas_extraccion for each row execute function update_updated_at();
create trigger trg_apiarios_updated_at before update on apiarios for each row execute function update_updated_at();
create trigger trg_turnos_updated_at before update on turnos for each row execute function update_updated_at();
create trigger trg_dtes_updated_at before update on dtes for each row execute function update_updated_at();
create trigger trg_tambores_updated_at before update on tambores for each row execute function update_updated_at();
create trigger trg_liquidaciones_updated_at before update on liquidaciones for each row execute function update_updated_at();

alter table productores enable row level security;
alter table salas_extraccion enable row level security;
alter table apiarios enable row level security;
alter table turnos enable row level security;
alter table dtes enable row level security;
alter table tambores enable row level security;
alter table liquidaciones enable row level security;

create policy "productores_select_own" on productores
  for select using (auth.uid()::text = id::text);

create policy "productores_update_own" on productores
  for update using (auth.uid()::text = id::text);

create policy "salas_select_all" on salas_extraccion
  for select using (true);

create policy "apiarios_select_own" on apiarios
  for select using (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "apiarios_insert_own" on apiarios
  for insert with check (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "apiarios_update_own" on apiarios
  for update using (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "turnos_select_own" on turnos
  for select using (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "turnos_insert_own" on turnos
  for insert with check (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "dtes_select_own" on dtes
  for select using (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "dtes_insert_own" on dtes
  for insert with check (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "dtes_update_own" on dtes
  for update using (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "tambores_select_own" on tambores
  for select using (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "tambores_insert_own" on tambores
  for insert with check (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "tambores_update_own" on tambores
  for update using (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );

create policy "liquidaciones_select_own" on liquidaciones
  for select using (
    productor_id in (select id from productores where auth.uid()::text = id::text)
  );
