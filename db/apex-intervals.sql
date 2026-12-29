create table public.apex_intervals_connection (
 user_id uuid primary key references auth.users(id) on delete cascade,
 encrypted_key text not null check (length(encrypted_key) between 20 and 4096),
 snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(snapshot)='object'),
 synced_at timestamptz not null default now()
);
alter table public.apex_intervals_connection enable row level security;
revoke all on public.apex_intervals_connection from public, anon, authenticated;
grant select, insert, update, delete on public.apex_intervals_connection to service_role;
comment on table public.apex_intervals_connection is 'APEX Intervals read-only integration. Credentials are encrypted in Edge Function; accessible only through server role. No direct client access.';
