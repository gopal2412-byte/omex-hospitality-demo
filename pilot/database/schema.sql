-- Omex shared database: DESIGN ONLY. Nothing here has been run. A new, separate project in a US region,
-- not the OMaaX database. Needs Gopal's cost approval before anything is created.
create extension if not exists pgcrypto;

create table hotels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tz text not null default 'America/Chicago',
  join_code text unique not null,            -- staff type this once to find their hotel
  created_at timestamptz not null default now()
);

create table people (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references hotels on delete cascade,
  auth_user_id uuid unique references auth.users on delete set null,
  name text not null,
  lang text not null default 'en' check (lang in ('en','es')),
  is_lead boolean not null default false,       -- the property lead: gets anything with no owner
  is_manager boolean not null default false,    -- sees the whole hotel and edits roles and tasks
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table roles (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references hotels on delete cascade,
  name_en text not null, name_es text,
  team text, icon text, shift text,
  backup_person_id uuid references people on delete set null,
  dashboard boolean not null default false,
  created_at timestamptz not null default now()
);

create table person_roles (
  person_id uuid references people on delete cascade,
  role_id uuid references roles on delete cascade,
  primary key (person_id, role_id)
);

-- One task belongs to a whole role OR to one person, never both.
create table tasks (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references hotels on delete cascade,
  role_id uuid references roles on delete cascade,
  person_id uuid references people on delete cascade,
  check ((role_id is null) <> (person_id is null)),
  title_en text not null, title_es text,
  when_slot text not null check (when_slot in ('start','during','end','weekly')),
  importance text not null check (importance in ('crit','high','norm')),
  locked_reason text,                        -- set by the trigger below, never by the app
  target_min int not null default 0,
  owner_person_id uuid references people on delete set null,
  steps jsonb not null default '[]',         -- the wizard renders these; no app update needed
  is_basic boolean not null default false,
  published boolean not null default true,
  version int not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references people
);
create index on tasks (hotel_id, role_id);
create index on tasks (hotel_id, person_id);

-- The safety word list lives here, not in the app, so it changes without an update.
create table lock_rules (
  id serial primary key,
  reason text not null,
  words text[] not null
);

create or replace function enforce_task_lock() returns trigger language plpgsql as $$
declare hit text;
begin
  select r.reason into hit from lock_rules r
   where exists (select 1 from unnest(r.words) w
                 where lower(new.title_en || ' ' || coalesce(new.steps::text,'')) like '%' || w || '%')
   limit 1;
  if new.is_basic then hit := coalesce(hit, 'Safety basics'); end if;
  new.locked_reason := hit;
  if hit is not null then new.importance := 'crit'; end if;
  new.updated_at := now();
  if tg_op = 'UPDATE' then new.version := old.version + 1; end if;
  return new;
end $$;
create trigger tasks_lock before insert or update on tasks for each row execute function enforce_task_lock();

create table task_runs (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references hotels on delete cascade,
  task_id uuid not null references tasks on delete cascade,
  person_id uuid not null references people on delete cascade,
  run_date date not null,
  status text not null check (status in ('done','missed')),
  proof jsonb,                               -- photos are stored in a private bucket; only paths here
  at timestamptz not null default now(),
  unique (task_id, person_id, run_date)
);

create table alerts (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references hotels on delete cascade,
  kind text not null,
  task_id uuid references tasks on delete set null,
  from_person_id uuid references people on delete set null,
  to_person_id uuid references people on delete set null,   -- routed: owner, then backup, then property lead
  detail jsonb,
  acked boolean not null default false,
  at timestamptz not null default now()
);

create table audit_log (
  id bigserial primary key,
  hotel_id uuid not null references hotels on delete cascade,
  person_id uuid references people,
  kind text not null, what text not null,
  at timestamptz not null default now()
);

-- Hiring (pilot has these locally): visible only to the hiring owner and managers.
create table jobs       (id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels on delete cascade, role_id uuid references roles, data jsonb not null, created_at timestamptz default now());
create table candidates (id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels on delete cascade, job_id uuid references jobs, data jsonb not null, created_at timestamptz default now());
create table drafts     (id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels on delete cascade, candidate_id uuid references candidates on delete cascade, approver_person_id uuid references people, status text not null default 'waiting', data jsonb not null, created_at timestamptz default now());

-- ---------- who sees what (row level security) ----------
create or replace function me() returns people language sql stable security definer set search_path = public as
$$ select p from people p where p.auth_user_id = auth.uid() and p.active limit 1 $$;
create or replace function my_hotel() returns uuid language sql stable security definer set search_path = public as
$$ select (me()).hotel_id $$;
create or replace function i_manage() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((me()).is_manager, false) $$;
create or replace function my_roles() returns setof uuid language sql stable security definer set search_path = public as
$$ select role_id from person_roles where person_id = (me()).id $$;

alter table hotels enable row level security;       alter table people enable row level security;
alter table roles enable row level security;        alter table person_roles enable row level security;
alter table tasks enable row level security;        alter table task_runs enable row level security;
alter table alerts enable row level security;       alter table audit_log enable row level security;
alter table jobs enable row level security;         alter table candidates enable row level security;
alter table drafts enable row level security;       alter table lock_rules enable row level security;

create policy hotels_read   on hotels for select using (id = my_hotel());
create policy people_read   on people for select using (hotel_id = my_hotel() and (i_manage() or id = (me()).id));
create policy people_write  on people for all    using (hotel_id = my_hotel() and i_manage()) with check (hotel_id = my_hotel() and i_manage());
create policy roles_read    on roles for select using (hotel_id = my_hotel());
create policy roles_write   on roles for all    using (hotel_id = my_hotel() and i_manage()) with check (hotel_id = my_hotel() and i_manage());
create policy pr_read       on person_roles for select using (i_manage() or person_id = (me()).id);
create policy pr_write      on person_roles for all    using (i_manage()) with check (i_manage());

-- Staff read only published tasks for their own roles, plus tasks given to them alone. Managers read and write all.
create policy tasks_staff   on tasks for select using (hotel_id = my_hotel() and published and (person_id = (me()).id or role_id in (select my_roles())));
create policy tasks_mgr     on tasks for all    using (hotel_id = my_hotel() and i_manage()) with check (hotel_id = my_hotel() and i_manage());

create policy runs_own      on task_runs for select using (person_id = (me()).id or (hotel_id = my_hotel() and i_manage()));
create policy runs_insert   on task_runs for insert with check (person_id = (me()).id and hotel_id = my_hotel());
create policy alerts_mine   on alerts for select using (to_person_id = (me()).id or (hotel_id = my_hotel() and i_manage()));
create policy alerts_insert on alerts for insert with check (hotel_id = my_hotel());
create policy alerts_ack    on alerts for update using (to_person_id = (me()).id or (hotel_id = my_hotel() and i_manage()));
create policy audit_mgr     on audit_log for select using (hotel_id = my_hotel() and i_manage());
create policy hiring_jobs   on jobs       for all using (hotel_id = my_hotel() and i_manage()) with check (hotel_id = my_hotel() and i_manage());
create policy hiring_cands  on candidates for all using (hotel_id = my_hotel() and i_manage()) with check (hotel_id = my_hotel() and i_manage());
create policy hiring_drafts on drafts     for all using (hotel_id = my_hotel() and i_manage()) with check (hotel_id = my_hotel() and i_manage());
create policy lock_read     on lock_rules for select using (true);

-- Live updates: a published task reaches phones that are open within seconds.
-- alter publication supabase_realtime add table tasks, roles, person_roles, alerts;

insert into lock_rules (reason, words) values
 ('Chemicals and PPE', '{chemical,químico,ppe,gloves,bleach}'),
 ('Fire and life safety', '{fire,extinguisher,alarm,sprinkler,exit}'),
 ('Food safety', '{"food temp",temperature,cooler,freezer,"food safety",allergen}'),
 ('Pool safety', '{pool,chlorine}'),
 ('Vehicle safety', '{van,vehicle,"seat belt",brakes,tires}'),
 ('Injury and bloodborne', '{injury,blood,needle,sharps}'),
 ('Maintenance safety', '{lockout,ladder,electrical}'),
 ('Emergency', '{sos,emergency}');
