-- Teacher-only events and the private code. Safe to run again.
-- Run add-teachers.sql first. Existing events stay visible to everyone.

alter table public.calendar_events add column if not exists teachers_only boolean not null default false;

-- The private code (only a scrambled copy; never write the code itself in this file).
create table if not exists public.calendar_owner_code (
  id         smallint primary key default 1 check (id = 1),
  hash       text not null,
  updated_at timestamptz not null default now()
);
alter table public.calendar_owner_code enable row level security;
revoke all on public.calendar_owner_code from anon, authenticated;
grant select, insert, update, delete on public.calendar_owner_code to service_role;

-- The general 4-digit admin code, once changed from the private area. Empty = the server's ADMIN_PIN is used.
create table if not exists public.calendar_admin_code (
  id         smallint primary key default 1 check (id = 1),
  hash       text not null,
  updated_at timestamptz not null default now()
);
alter table public.calendar_admin_code enable row level security;
revoke all on public.calendar_admin_code from anon, authenticated;
grant select, insert, update, delete on public.calendar_admin_code to service_role;
