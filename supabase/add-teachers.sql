-- Teacher access: run once in the Supabase SQL Editor. Safe to run again.
-- Adds two new tables and changes nothing in the existing ones.

-- Everyone who signed in on the teachers' page to add events.
create table if not exists public.calendar_teachers (
  id            uuid primary key,
  name          text not null check (char_length(name) between 2 and 60),
  name_key      text not null unique,
  created_at    timestamptz not null default now(),
  last_event_at timestamptz,
  events_added  integer not null default 0,
  sign_ins      integer not null default 1,
  revoked       boolean not null default false
);

-- The teachers' shared password (only a scrambled copy is kept).
create table if not exists public.calendar_teacher_password (
  id         smallint primary key default 1 check (id = 1),
  hash       text not null,
  updated_at timestamptz not null default now()
);

-- Only the server can read or change these.
alter table public.calendar_teachers enable row level security;
alter table public.calendar_teacher_password enable row level security;
revoke all on public.calendar_teachers, public.calendar_teacher_password from anon, authenticated;
grant select, insert, update, delete on public.calendar_teachers, public.calendar_teacher_password to service_role;
