create table if not exists public.singularity_teams (
 name text primary key,
 original jsonb not null check(jsonb_typeof(original)='array' and jsonb_array_length(original) between 2 and 4),
 code_hash text not null unique,
 response jsonb,
 revision integer not null default 0,
 updated_at timestamptz,
 check(response is null or (jsonb_typeof(response->'members')='array' and jsonb_array_length(response->'members') between 2 and jsonb_array_length(original)))
);
alter table public.singularity_teams enable row level security;
revoke all on public.singularity_teams from public, anon, authenticated;
create table if not exists public.singularity_payments(
 id text primary key, team text not null references public.singularity_teams(name),
 state text not null default 'Pending' check(state in ('Pending','Confirmed','Failed','Review')),
 amount integer not null check(amount=1000), payment_id text unique, created timestamptz default now()
);
create unique index if not exists singularity_active on public.singularity_payments(team) where state in ('Pending','Confirmed');
alter table public.singularity_payments enable row level security;
revoke all on public.singularity_payments from public,anon,authenticated;
alter table public.singularity_teams
 add column if not exists failed_codes integer not null default 0,
 add column if not exists retry_after timestamptz;

-- Manual track payments migration (run before deploying the new flow).
create table if not exists public.singularity_tracks(track text primary key);
insert into public.singularity_tracks values ('Cyberwave AI Hardware Track'),('Health & Emergency Services'),('FinTech'),('Environmental') on conflict do nothing;
alter table public.singularity_tracks enable row level security;
revoke all on public.singularity_tracks from public,anon,authenticated;
alter table public.singularity_payments
 add column if not exists track text references public.singularity_tracks(track),
 add column if not exists method text,
 add column if not exists expires_at timestamptz,
 add column if not exists reviewed_by text,
 add column if not exists reviewed_at timestamptz;
update public.singularity_payments p set track=t.response->>'track' from public.singularity_teams t where p.team=t.name and p.track is null;
drop index if exists public.singularity_active;
create unique index singularity_active on public.singularity_payments(team) where state in ('Pending','Confirmed','Review');
