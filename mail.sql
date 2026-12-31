create table if not exists public.singularity_contacts (
 team text primary key references public.singularity_teams(name),
 email text unique not null,
 encrypted_code text not null
);
create table if not exists public.singularity_mail (
 team text references public.singularity_contacts(team),
 fingerprint text not null,
 subject text not null,
 state text not null check (state in ('Sending','Sent','Check Gmail','Rejected')),
 updated_at timestamptz not null default now(),
 primary key(team,fingerprint)
);
alter table public.singularity_contacts enable row level security;
alter table public.singularity_mail enable row level security;
revoke all on public.singularity_contacts,public.singularity_mail from public,anon,authenticated;
