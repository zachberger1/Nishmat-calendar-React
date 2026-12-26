-- =====================================================================
--  Nishmat HaTorah calendar board - Supabase schema
--  Paste this whole file into Supabase -> SQL Editor -> Run.
--  It is safe to run more than once (it never deletes your data).
-- =====================================================================

-- ---------- Tables ----------------------------------------------------

create table if not exists public.calendar_events (
  id                text primary key check (char_length(id) between 1 and 120),
  category          text not null check (char_length(category) between 1 and 80),
  title             text not null check (char_length(title) between 1 and 300),
  start_date        date not null,
  end_date          date not null,
  hebrew_date_label text not null default '',
  time_of_day       text not null default 'כל היום',
  target_class      text not null default 'כלל הישיבה',
  sort_order        double precision,
  is_important      boolean not null default false,
  updated_at        timestamptz not null default now(),
  constraint calendar_events_date_order check (end_date >= start_date)
);
create index if not exists calendar_events_start_idx on public.calendar_events (start_date);

create table if not exists public.calendar_slides (
  id          text primary key check (char_length(id) between 1 and 120),
  sort_order  double precision not null default 0,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);

-- One row per setting: tickerMessage, themeSettings, emptyCellsConfig,
-- perSlotOverrides, slideshowConfig, autoRefreshMinutes.
create table if not exists public.calendar_settings (
  key         text primary key check (key in (
                'tickerMessage', 'themeSettings', 'emptyCellsConfig',
                'perSlotOverrides', 'slideshowConfig', 'autoRefreshMinutes')),
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- A single counter that goes up on every change. Screens listen to it
-- (Supabase Realtime) and reload when it changes.
create table if not exists public.calendar_revision (
  id          smallint primary key default 1 check (id = 1),
  revision    bigint not null default 0,
  updated_at  timestamptz not null default now()
);
insert into public.calendar_revision (id) values (1) on conflict (id) do nothing;

-- ---------- Revision bump on every change ----------------------------

create or replace function public.calendar_bump_revision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.calendar_revision
     set revision = revision + 1, updated_at = now()
   where id = 1;
  return null;
end;
$$;

drop trigger if exists calendar_events_bump on public.calendar_events;
create trigger calendar_events_bump
  after insert or update or delete on public.calendar_events
  for each statement execute function public.calendar_bump_revision();

drop trigger if exists calendar_slides_bump on public.calendar_slides;
create trigger calendar_slides_bump
  after insert or update or delete on public.calendar_slides
  for each statement execute function public.calendar_bump_revision();

drop trigger if exists calendar_settings_bump on public.calendar_settings;
create trigger calendar_settings_bump
  after insert or update or delete on public.calendar_settings
  for each statement execute function public.calendar_bump_revision();

-- ---------- Settings patch (merges objects so two admins don't clash) --

create or replace function public.calendar_patch_setting(p_key text, p_value jsonb, p_merge boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  insert into public.calendar_settings as s (key, value, updated_at)
  values (p_key, p_value, now())
  on conflict (key) do update
    set value = case
                  when p_merge
                   and jsonb_typeof(s.value) = 'object'
                   and jsonb_typeof(excluded.value) = 'object'
                  then s.value || excluded.value
                  else excluded.value
                end,
        updated_at = now()
  returning value into v;
  return v;
end;
$$;

-- ---------- Security --------------------------------------------------
-- All reads and writes go through the website's server (service_role key),
-- which checks the shared admin code before any write. The browser only
-- gets to read the revision counter, so it can listen for changes.

alter table public.calendar_events   enable row level security;
alter table public.calendar_slides   enable row level security;
alter table public.calendar_settings enable row level security;
alter table public.calendar_revision enable row level security;

drop policy if exists "Anyone can read the revision counter" on public.calendar_revision;
create policy "Anyone can read the revision counter"
  on public.calendar_revision for select
  to anon, authenticated
  using (true);

-- Explicit table privileges (newer Supabase projects no longer grant these automatically).
revoke all on public.calendar_events, public.calendar_slides, public.calendar_settings, public.calendar_revision from anon, authenticated;
grant select on public.calendar_revision to anon, authenticated;
grant select, insert, update, delete on public.calendar_events, public.calendar_slides, public.calendar_settings, public.calendar_revision to service_role;

revoke all on function public.calendar_patch_setting(text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.calendar_patch_setting(text, jsonb, boolean) to service_role;
revoke all on function public.calendar_bump_revision() from public, anon, authenticated;

-- ---------- Teacher access (same as add-teachers.sql) ----------------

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

-- ---------- Teacher-only events, private code (same as add-owner.sql) --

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

-- Turn on Realtime for the revision counter.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'calendar_revision') then
    alter publication supabase_realtime add table public.calendar_revision;
  end if;
end;
$$;

-- ---------- Storage for uploaded images / videos ----------------------
-- A public bucket: files can be viewed by anyone with the link, but only
-- the server (after the admin code) can upload or delete.

insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 52428800)
on conflict (id) do update set public = true;

-- ---------- First-time data (copied from the old site) ---------------
-- Only loads when the tables are empty, so re-running never overwrites
-- changes you made later.

insert into public.calendar_events
  (id, category, title, start_date, end_date, hebrew_date_label, time_of_day, target_class, sort_order, is_important)
select r.id, r.category, r.title, r.start_date, r.end_date, r.hebrew_date_label, r.time_of_day, r.target_class, r.sort_order, r.is_important
  from jsonb_to_recordset($seed$[{"id": "ev-1", "category": "ימים מיוחדים", "title": "ר\"ח חשוון", "start_date": "2026-10-12", "end_date": "2026-10-12", "hebrew_date_label": "א חשון", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-10", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור ג", "start_date": "2026-10-26", "end_date": "2026-10-26", "hebrew_date_label": "טו חשון", "time_of_day": "בוקר", "target_class": "שיעור ג", "sort_order": null, "is_important": false}, {"id": "ev-11", "category": "ימי שנה", "title": "יום פטירת הרב שך", "start_date": "2026-10-27", "end_date": "2026-10-27", "hebrew_date_label": "טז חשון", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-12", "category": "ימים מיוחדים", "title": "בחירות - סיום לימודים 14:30", "start_date": "2026-10-27", "end_date": "2026-10-27", "hebrew_date_label": "ט\"ז חשוון", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-14", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור א", "start_date": "2026-10-29", "end_date": "2026-10-29", "hebrew_date_label": "י\"ח חשוון", "time_of_day": "בוקר", "target_class": "שיעור א", "sort_order": 10, "is_important": false}, {"id": "ev-15", "category": "אירועים", "title": "מבצע \"מקדשים את המקום\"- הכרזת כיתה מנצחת", "start_date": "2026-11-01", "end_date": "2026-11-01", "hebrew_date_label": "כ\"א חשוון", "time_of_day": "צהרים", "target_class": "כלל הישיבה", "sort_order": 10, "is_important": false}, {"id": "ev-16", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור ד", "start_date": "2026-11-02", "end_date": "2026-11-02", "hebrew_date_label": "כ\"ב חשוון", "time_of_day": "בוקר", "target_class": "שיעור ד", "sort_order": 10, "is_important": false}, {"id": "ev-17", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור ב", "start_date": "2026-11-03", "end_date": "2026-11-03", "hebrew_date_label": "כג חשון", "time_of_day": "בוקר", "target_class": "שיעור ב", "sort_order": 10, "is_important": false}, {"id": "ev-18", "category": "יציאות וטיולים", "title": "שיעור א-סיום ב 18:30", "start_date": "2026-11-03", "end_date": "2026-11-03", "hebrew_date_label": "כ\"ג חשוון", "time_of_day": "ערב", "target_class": "שיעור א", "sort_order": 20, "is_important": false}, {"id": "ev-19", "category": "יציאות וטיולים", "title": "טורניר ספורט", "start_date": "2026-11-10", "end_date": "2026-11-10", "hebrew_date_label": "ל' חשוון", "time_of_day": "בוקר", "target_class": "כלל הישיבה", "sort_order": 20, "is_important": false}, {"id": "ev-2", "category": "ימים מיוחדים", "title": "תחילת זמן חורף", "start_date": "2026-10-12", "end_date": "2026-10-12", "hebrew_date_label": "א חשון", "time_of_day": "אחה\"צ", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-20", "category": "ימים מיוחדים", "title": "ר\"ח כסליו", "start_date": "2026-11-10", "end_date": "2026-11-11", "hebrew_date_label": "ל' חשוון", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": 10, "is_important": false}, {"id": "ev-21", "category": "יציאות וטיולים", "title": "שיעור א-סיום ב 18:30", "start_date": "2026-11-10", "end_date": "2026-11-10", "hebrew_date_label": "ל חשון", "time_of_day": "ערב", "target_class": "שיעור א", "sort_order": 30, "is_important": false}, {"id": "ev-22", "category": "אירועים", "title": "מבצע \"מקדשים את המקום\"- הכרזת כיתה מנצחת", "start_date": "2026-11-23", "end_date": "2026-11-23", "hebrew_date_label": "י\"ג כסלו", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": 10, "is_important": false}, {"id": "ev-23", "category": "יציאות וטיולים", "title": "שיעור א-סיום ב 18:30", "start_date": "2026-11-17", "end_date": "2026-11-17", "hebrew_date_label": "ז כסלו", "time_of_day": "ערב", "target_class": "שיעור א", "sort_order": null, "is_important": false}, {"id": "ev-24", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור ד", "start_date": "2026-11-19", "end_date": "2026-11-19", "hebrew_date_label": "ט כסלו", "time_of_day": "בוקר", "target_class": "שיעור ד", "sort_order": null, "is_important": false}, {"id": "ev-25", "category": "יציאות וטיולים", "title": "שיעור א-סיום ב 18:30", "start_date": "2026-11-24", "end_date": "2026-11-24", "hebrew_date_label": "יד כסלו", "time_of_day": "ערב", "target_class": "שיעור א", "sort_order": null, "is_important": false}, {"id": "ev-26", "category": "יציאות וטיולים", "title": "טיול אמצע", "start_date": "2026-11-26", "end_date": "2026-11-26", "hebrew_date_label": "טז כסלו", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-27", "category": "יציאות וטיולים", "title": "שיעור א-סיום ב 18:30", "start_date": "2026-12-01", "end_date": "2026-12-01", "hebrew_date_label": "כא כסלו", "time_of_day": "ערב", "target_class": "שיעור א", "sort_order": null, "is_important": false}, {"id": "ev-28", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור ג", "start_date": "2026-12-03", "end_date": "2026-12-03", "hebrew_date_label": "כג כסלו", "time_of_day": "בוקר", "target_class": "שיעור ג", "sort_order": null, "is_important": false}, {"id": "ev-29", "category": "אירועים", "title": "מבצע \"מקדשים את המקום\"- הכרזת כיתה מנצחת", "start_date": "2026-12-03", "end_date": "2026-12-03", "hebrew_date_label": "כג כסלו", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-3", "category": "ימים מיוחדים", "title": "ותן טל ומטר לברכה", "start_date": "2026-10-18", "end_date": "2026-10-18", "hebrew_date_label": "ז חשון", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-30", "category": "ימי שנה", "title": "יום פטירת הרב שטיינמן", "start_date": "2026-12-04", "end_date": "2026-12-04", "hebrew_date_label": "כד כסלו", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-31", "category": "ימים מיוחדים", "title": "חנוכה", "start_date": "2026-12-05", "end_date": "2026-12-07", "hebrew_date_label": "כה כסלו", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-32", "category": "אירועים", "title": "מסיבת חנוכה", "start_date": "2026-12-07", "end_date": "2026-12-07", "hebrew_date_label": "כז כסלו", "time_of_day": "בוקר", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-33", "category": "חגים וחופשות", "title": "חופשת חנוכה", "start_date": "2026-12-08", "end_date": "2026-12-12", "hebrew_date_label": "כח כסלו", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-34", "category": "ימים מיוחדים", "title": "רח טבת", "start_date": "2026-12-10", "end_date": "2026-12-11", "hebrew_date_label": "ל כסלו", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-35", "category": "ימים מיוחדים", "title": "חזרה מחופשת חנוכה", "start_date": "2026-12-13", "end_date": "2026-12-13", "hebrew_date_label": "ג טבת", "time_of_day": "בוקר", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-36", "category": "ימים מיוחדים", "title": "צום עשרה בטבת", "start_date": "2026-12-20", "end_date": "2026-12-20", "hebrew_date_label": "י טבת", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-37", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור א", "start_date": "2026-12-24", "end_date": "2026-12-24", "hebrew_date_label": "יד טבת", "time_of_day": "בוקר", "target_class": "שיעור א", "sort_order": null, "is_important": false}, {"id": "ev-38", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור ד", "start_date": "2026-12-31", "end_date": "2026-12-31", "hebrew_date_label": "כא טבת", "time_of_day": "בוקר", "target_class": "שיעור ד", "sort_order": null, "is_important": false}, {"id": "ev-39", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור ב", "start_date": "2027-01-07", "end_date": "2027-01-07", "hebrew_date_label": "כח טבת", "time_of_day": "בוקר", "target_class": "שיעור ב", "sort_order": null, "is_important": false}, {"id": "ev-4", "category": "ימי שנה", "title": "יום פטירת ר' מאיר שפירא מלובלין", "start_date": "2026-10-18", "end_date": "2026-10-18", "hebrew_date_label": "ז חשון", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-40", "category": "ימים מיוחדים", "title": "רח שבט", "start_date": "2027-01-09", "end_date": "2027-01-09", "hebrew_date_label": "א שבט", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-41", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור ג", "start_date": "2027-01-14", "end_date": "2027-01-14", "hebrew_date_label": "ו שבט", "time_of_day": "בוקר", "target_class": "שיעור ג", "sort_order": null, "is_important": false}, {"id": "ev-42", "category": "ימים מיוחדים", "title": "חלוקת תעודות", "start_date": "2027-01-21", "end_date": "2027-01-21", "hebrew_date_label": "יג שבט", "time_of_day": "בוקר", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-43", "category": "חגים וחופשות", "title": "חופשת סיום מחצית", "start_date": "2027-01-21", "end_date": "2027-01-21", "hebrew_date_label": "יג שבט", "time_of_day": "ערב", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-44", "category": "חגים וחופשות", "title": "חופשת סיום מחצית", "start_date": "2027-01-22", "end_date": "2027-01-23", "hebrew_date_label": "יד שבט", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-45", "category": "ימים מיוחדים", "title": "ט\"ו בשבט", "start_date": "2027-01-23", "end_date": "2027-01-23", "hebrew_date_label": "טו שבט", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-46", "category": "חגים וחופשות", "title": "חופשת סיום מחצית", "start_date": "2027-01-24", "end_date": "2027-01-24", "hebrew_date_label": "טז שבט", "time_of_day": "בוקר", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-47", "category": "ימים מיוחדים", "title": "חזרה מחופשת מחצית", "start_date": "2027-01-24", "end_date": "2027-01-24", "hebrew_date_label": "טז שבט", "time_of_day": "צהרים", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-48", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור א", "start_date": "2027-02-04", "end_date": "2027-02-04", "hebrew_date_label": "כז שבט", "time_of_day": "בוקר", "target_class": "שיעור א", "sort_order": null, "is_important": false}, {"id": "ev-49", "category": "ימים מיוחדים", "title": "רח אדר א", "start_date": "2027-02-07", "end_date": "2027-02-08", "hebrew_date_label": "ל שבט", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-5", "category": "יציאות וטיולים", "title": "שיעור א-סיום ב 18:30", "start_date": "2026-10-20", "end_date": "2026-10-20", "hebrew_date_label": "ט חשון", "time_of_day": "ערב", "target_class": "שיעור א", "sort_order": null, "is_important": false}, {"id": "ev-50", "category": "יציאות וטיולים", "title": "מסע פולין - שיעור ג' ושיעור ד'", "start_date": "2027-02-16", "end_date": "2027-02-23", "hebrew_date_label": "ט אדר א", "time_of_day": "כל היום", "target_class": "שיעור ג, שיעור ד", "sort_order": null, "is_important": false}, {"id": "ev-51", "category": "ימים מיוחדים", "title": "פורים קטן", "start_date": "2027-02-21", "end_date": "2027-02-21", "hebrew_date_label": "יד אדר א", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-52", "category": "יציאות וטיולים", "title": "יציאה כיתתית- שיעור ב", "start_date": "2027-02-25", "end_date": "2027-02-25", "hebrew_date_label": "יח אדר א", "time_of_day": "בוקר", "target_class": "שיעור ב", "sort_order": null, "is_important": false}, {"id": "ev-53", "category": "ימי שנה", "title": "יום פטירת הרב שלמה זלמן אוירבך", "start_date": "2027-02-27", "end_date": "2027-02-27", "hebrew_date_label": "כ אדר א", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-54", "category": "יציאות וטיולים", "title": "טורניר ספורט", "start_date": "2027-03-07", "end_date": "2027-03-07", "hebrew_date_label": "כח אדר א", "time_of_day": "בוקר", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-55", "category": "ימים מיוחדים", "title": "רח אדר ב", "start_date": "2027-03-09", "end_date": "2027-03-10", "hebrew_date_label": "ל אדר א", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-56", "category": "חגים וחופשות", "title": "תענית אסתר", "start_date": "2027-03-22", "end_date": "2027-03-22", "hebrew_date_label": "יג אדר ב", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-57", "category": "ימי שנה", "title": "יום פטירת הרב משה פיינשטיין", "start_date": "2027-03-22", "end_date": "2027-03-22", "hebrew_date_label": "יג אדר ב", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-58", "category": "חגים וחופשות", "title": "פורים דפרזין", "start_date": "2027-03-23", "end_date": "2027-03-23", "hebrew_date_label": "יד אדר ב", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-59", "category": "חגים וחופשות", "title": "פורים דמוקפין", "start_date": "2027-03-24", "end_date": "2027-03-24", "hebrew_date_label": "טו אדר ב", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-6", "category": "ימי שנה", "title": "יום פטירת רחל אימנו, יום פטירת הרב מרדכי אזרחי", "start_date": "2026-10-22", "end_date": "2026-10-22", "hebrew_date_label": "י\"א חשוון", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": 10, "is_important": false}, {"id": "ev-60", "category": "ימי שנה", "title": "יום פטירת הרב חיים קנייבסקי", "start_date": "2027-03-24", "end_date": "2027-03-24", "hebrew_date_label": "טו אדר ב", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-61", "category": "ימים מיוחדים", "title": "חזרה אחרי פורים", "start_date": "2027-03-25", "end_date": "2027-03-25", "hebrew_date_label": "טז אדר ב", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-62", "category": "יציאות וטיולים", "title": "טיול חורף", "start_date": "2027-03-31", "end_date": "2027-04-01", "hebrew_date_label": "כב אדר ב", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-63", "category": "חגים וחופשות", "title": "חופשה", "start_date": "2027-04-02", "end_date": "2027-04-02", "hebrew_date_label": "כד אדר ב", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-64", "category": "ימים מיוחדים", "title": "סוף זמן חורף", "start_date": "2027-04-07", "end_date": "2027-04-07", "hebrew_date_label": "כט אדר ב", "time_of_day": "צהרים", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-65", "category": "חגים וחופשות", "title": "בין הזמנים פסח", "start_date": "2027-04-08", "end_date": "2027-05-08", "hebrew_date_label": "א ניסן", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-66", "category": "ימים מיוחדים", "title": "ל\"ג בעומר", "start_date": "2027-05-25", "end_date": "2027-05-25", "hebrew_date_label": "יח אייר", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-67", "category": "בגרויות /מבחן מעבר", "title": "בגרות בגמרא", "start_date": "2027-07-06", "end_date": "2027-07-06", "hebrew_date_label": "א תמוז", "time_of_day": "בוקר", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-68", "category": "ימי שנה", "title": "יום פטירת הרב יהושע ישעיה נויבירט", "start_date": "2027-07-08", "end_date": "2027-07-08", "hebrew_date_label": "ג תמוז", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-69", "category": "יציאות וטיולים", "title": "קמפ קיץ", "start_date": "2027-07-27", "end_date": "2027-07-29", "hebrew_date_label": "כב תמוז", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-7", "category": "פעילות אחרת", "title": "אסיפה פדגוגית", "start_date": "2026-10-22", "end_date": "2026-10-22", "hebrew_date_label": "י\"א חשוון", "time_of_day": "ערב", "target_class": "צוות הישיבה", "sort_order": 20, "is_important": false}, {"id": "ev-8", "category": "פעילות אחרת", "title": "אסיפת הורים", "start_date": "2026-10-25", "end_date": "2026-10-25", "hebrew_date_label": "יד חשון", "time_of_day": "ערב", "target_class": "צוות הישיבה", "sort_order": null, "is_important": false}, {"id": "ev-9", "category": "ימי שנה", "title": "יום פטירת החזון אי\"ש", "start_date": "2026-10-26", "end_date": "2026-10-26", "hebrew_date_label": "טו חשון", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}, {"id": "ev_ai_1793275618046_0", "category": "אירועים", "title": "מפגש היכרות להורי מחזור תשפ\"ח", "start_date": "2026-10-30", "end_date": "2026-10-30", "hebrew_date_label": "י\"ט חשוון", "time_of_day": "כל היום", "target_class": "כלל הישיבה", "sort_order": null, "is_important": false}]$seed$::jsonb) as r(
       id text, category text, title text, start_date date, end_date date,
       hebrew_date_label text, time_of_day text, target_class text,
       sort_order double precision, is_important boolean)
 where not exists (select 1 from public.calendar_events);

insert into public.calendar_slides (id, sort_order, data)
select r.id, r.sort_order, r.data
  from jsonb_to_recordset($seed$[{"id": "slide_cal_1794128008223_felf", "sort_order": 150, "data": {"id": "slide_cal_1794128008223_felf", "type": "live_calendar", "title": "", "subtitle": "", "imageDataUrl": "", "websiteUrl": "", "refreshIntervalSeconds": 60, "videoUrl": "", "videoMuted": true, "calendarScope": "current_month", "transitionEffect": "fade", "durationSeconds": 15, "fitMode": "cover", "enabled": true, "sortOrder": 150}}, {"id": "slide_aiposter_1795979929153_75qk", "sort_order": 160, "data": {"id": "slide_aiposter_1795979929153_75qk", "type": "custom_slide", "title": "הודעה חשובה", "subtitle": "עדכונים והודעות מערכתיות", "imageDataUrl": "", "customSlideData": {"templateId": "announcement", "badgeText": "ישיבת נשמת התורה", "title": "הודעה חשובה", "subtitle": "עדכונים והודעות מערכתיות", "bodyLines": ["אנו מתכנסים לדיון בנושא: dsdsd", "נוכחותם של כלל בני הישיבה נדרשת", "ההשתתפות חשובה לקידום סדרי הישיבה"], "footerText": "נשמת התורה - עולים מעלה", "bgTheme": "royal_navy", "showLogo": true, "fontScalePercent": 100}, "durationSeconds": 10, "fitMode": "cover", "transitionEffect": "default", "sortOrder": 160}}, {"id": "slide_ai_1795979992694_a1i9", "sort_order": 170, "data": {"id": "slide_ai_1795979992694_a1i9", "type": "image", "enabled": true, "title": "", "imageDataUrl": "/seed/ai_art_1795979994100_4pq9.svg", "durationSeconds": 10, "fitMode": "cover", "transitionEffect": "kenburns", "sortOrder": 170}}]$seed$::jsonb) as r(id text, sort_order double precision, data jsonb)
 where not exists (select 1 from public.calendar_slides);

insert into public.calendar_settings (key, value)
select kv.key, kv.value
  from jsonb_each($seed${"tickerMessage": "מבצע \"מקדשים את המקום\" בעיצומו! תחרות כיתתית! ביום חמישי הקרוב הכרזת כיתה מנצחת!", "themeSettings": {"boardFontFamily": "Rubik", "headingFontFamily": "inherit", "boardFontWeight": "bold", "globalFontScalePercent": 100, "logoVisible": true, "logoHeightPx": 97, "customHeaderLogoUrl": "", "headerTitleMode": "custom", "headerCustomTitle": "לוח שנה", "headerSubtitle": "זמן חורף תשפ\"ז", "showHeaderFilterBar": false, "weekdayFormat": "short", "titleFontSizePx": 42, "titleTextColor": "#0F172A", "headerCardBgColor": "#FFFFFF", "clockVisible": true, "clockFontSizePx": 58, "clockTextColor": "#0F172A", "clockUse24Hour": true, "clockShowSeconds": true, "clockShowDate": true, "clockShowWeekday": true, "clockShowGregorian": true, "eventFontScalePercent": 145, "cellBorderRadiusPx": 12, "gridGapPx": 6, "eventCardStyle": "clean_border", "cellShowGregorian": true, "cellShowHolidays": true, "cellShowOmer": true, "cellShowShabbatZmanim": false, "eventShowTimeBadge": true, "eventShowClassBadge": false, "parashaFontSizePx": 34, "parashaTextColor": "#14532D", "parashaCentered": true, "parashaShowPrefix": true, "tickerVisible": true, "tickerScrolling": true, "tickerDirection": "ltr", "tickerShowBadge": false, "tickerBadgeText": "כרוז", "tickerSeparator": "✦", "tickerPauseOnHover": false, "tickerFontSizePx": 23, "tickerHeightPx": 42, "tickerSpeedSeconds": 26, "headerBarColor": "#1B3B2B", "weekdayTextColor": "#FFFFFF", "canvasBgColor": "#F1F5F2", "dayCellBgColor": "#FFFFFF", "todayBorderColor": "#15803D", "emptyCellBgColor": "#E1EAE4", "tickerBgColor": "#ECFDF5", "tickerTextColor": "#064E3B", "tickerBorderColor": "#6EE7B7", "colorFridayEnabled": false, "fridayBgColor": "#FEFCE8", "colorShabbatEnabled": true, "shabbatBgColor": "#ECFDF5", "categoryColors": {"ימים מיוחדים": "#FDE68A", "ימי שנה": "#F5D0A9", "אירועים": "#FBC4AB", "חגים וחופשות": "#BAE6FD", "פעילות אחרת": "#DDD6FE", "יציאות וטיולים": "#BBF7D0", "בגרויות /מבחן מעבר": "#FBCFE8"}, "customClasses": ["כלל הישיבה", "שיעור א", "שיעור ב", "שיעור ג", "שיעור ד", "צוות הישיבה"], "categoryLabels": {}, "a11yHighContrast": false, "a11yReducedMotion": false, "a11yBoldBorders": false, "a11yShowQuickButton": true, "boardTransitionStyle": "smooth", "enableDayClickInspector": true, "layoutMode": "standard", "sidePanelSide": "right", "sidePanelWidthPercent": 18, "sidePanelTitle": "לוח תמונות", "sidePanelShowHeader": true, "sidePanelStyle": "full_bleed", "sidePanelColumns": 1, "sidePanelBgColor": "#E3E9E5", "sidePanelAutoScroll": false, "showHolidayLabels": true, "showShabbatTimes": true, "zmanimCity": "jerusalem", "tefillahShacharit": "07:15", "tefillahMincha": "13:30", "tefillahMaariv": "20:00", "textColor": "#1C1C1E", "primaryAccentColor": "#1B365D", "secondaryAccentColor": "#B68D40", "gridLineColor": "#E5E0D8", "categoryIndicatorStyle": "bar", "tickerMode": "fade_rotation", "tickerIntervalSeconds": 6, "tickerShowClock": true, "tickerShowShabbatInfo": false, "tickerShowNextEvent": true, "showQrCode": true, "qrCustomUrl": "", "autoViewScheduleEnabled": false, "autoViewScheduledMode": "today", "autoViewFallbackMode": "month", "autoViewStartTime": "07:30", "autoViewEndTime": "16:30", "slideshowDefaultDurationSec": 8, "slideshowTransition": "slide", "slideshowFitMode": "cover", "slideshowScheduleEnabled": false, "slideshowStartTime": "13:30", "slideshowEndTime": "15:00", "slideshowDays": [0, 1, 2, 3, 4, 5]}, "emptyCellsConfig": {"mode": "official_logo", "customImageDataUrl": null, "fitMode": "contain", "scalePercent": 100, "opacityPercent": 20, "applyGlobalToEmptyDays": false, "showLogoOnEmptyShabbat": false, "blendLogoBg": true}, "perSlotOverrides": {}, "slideshowConfig": {"forceActive": false, "globalStopped": false, "commandTimestamp": 1795979936435, "kioskHardReloadMinutes": 15, "screenAutoFullscreen": true, "screenRefreshMode": "fullscreen_seamless", "screenForceReloadTs": 0, "screenHideCursor": true, "scheduleEnabled": false, "scheduleDaysMask": "1111110", "scheduleStartTime": "08:00", "scheduleEndTime": "22:00", "transitionEffect": "auto", "defaultDurationSeconds": 10, "showClockOverlay": true}, "autoRefreshMinutes": 2}$seed$::jsonb) as kv
on conflict (key) do nothing;
