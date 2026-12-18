-- Gives the API its own login that owns the bop schema and can't reach other schemas.
-- Run it as postgres in the Supabase SQL editor (see "Database" in the README). It's safe to
-- run again, and it must be: whatever postgres creates in bop belongs to postgres until this
-- script hands it over.
begin;

do $$
begin
  if not exists (select from pg_roles where rolname = 'bop_api') then
    create role bop_api login;
  end if;
end $$;

-- Lets the current user hand bop objects over to bop_api.
grant bop_api to current_user;

create schema if not exists bop;
alter schema bop owner to bop_api;
do $$
declare r record;
begin
  -- Changing a table's owner also moves its indexes and sequences.
  for r in select c.oid::regclass as name from pg_class c
           join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'bop' and c.relkind = 'r' loop
    execute format('alter table %s owner to bop_api', r.name);
  end loop;
  for r in select t.oid::regtype as name from pg_type t
           join pg_namespace n on n.oid = t.typnamespace
           where n.nspname = 'bop' and t.typtype = 'e' loop
    execute format('alter type %s owner to bop_api', r.name);
  end loop;
  for r in select p.oid::regprocedure as name from pg_proc p
           join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'bop' loop
    execute format('alter function %s owner to bop_api', r.name);
  end loop;
end $$;

-- bop_api gets nothing in auth: Supabase won't let postgres share auth.users. The foreign keys
-- to auth.users that postgres created keep working, including what deleting a user does to them.

commit;
