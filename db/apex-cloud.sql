create table public.apex_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 1 check (revision >= 1),
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and payload->>'format' = 'apex-cloud-v1' and jsonb_typeof(payload->'training') = 'object' and payload->'training'->>'schema' = '2'),
 updated_at timestamptz not null default now()
);
create table public.apex_history (
 user_id uuid not null references auth.users(id) on delete cascade,
 revision bigint not null,
 payload jsonb not null,
 updated_at timestamptz not null,
 primary key(user_id,revision)
);
alter table public.apex_state enable row level security;
alter table public.apex_history enable row level security;
revoke all on public.apex_state,public.apex_history from public,anon,authenticated;
grant select,insert,update on public.apex_state to authenticated;
grant select on public.apex_history to authenticated;
create policy apex_read_own on public.apex_state for select to authenticated using ((select auth.uid())=user_id);
create policy apex_insert_own on public.apex_state for insert to authenticated with check ((select auth.uid())=user_id and revision=1);
create policy apex_update_own on public.apex_state for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy apex_history_own on public.apex_history for select to authenticated using ((select auth.uid())=user_id);
create schema if not exists apex_private;
revoke all on schema apex_private from public,anon,authenticated;
create function apex_private.version_state() returns trigger language plpgsql security definer set search_path = '' as $fn$
begin
 if new.user_id <> old.user_id or new.revision <> old.revision+1 then raise exception 'Invalid APEX revision'; end if;
 insert into public.apex_history(user_id,revision,payload,updated_at) values(old.user_id,old.revision,old.payload,old.updated_at);
 delete from public.apex_history where user_id=old.user_id and revision <= new.revision-21;
 new.updated_at=now();
 return new;
end
$fn$;
revoke all on function apex_private.version_state() from public,anon,authenticated;
create trigger apex_save_history before update on public.apex_state for each row execute function apex_private.version_state();

alter table public.apex_state add constraint apex_payload_shape check (coalesce(jsonb_typeof(payload)='object' and payload->>'format'='apex-cloud-v1' and jsonb_typeof(payload->'training')='object' and payload->'training'->>'schema'='2' and jsonb_typeof(payload->'readings')='object',false));
