-- Apply once to the existing project after backup and preflight inspection.
-- On any error the transaction rolls back; do not continue with deployment.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.singularity_teams, public.singularity_payments IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
 IF EXISTS (SELECT team FROM public.singularity_payments WHERE state IN ('Pending','Confirmed','Review') GROUP BY team HAVING count(*)>1) THEN
  RAISE EXCEPTION 'Multiple active payments for one team; reconcile before migrating';
 END IF;
 IF EXISTS (SELECT 1 FROM public.singularity_payments p JOIN public.singularity_teams t ON t.name=p.team WHERE (t.response->>'track' IS NOT NULL AND t.response->>'track' NOT IN ('Cyberwave AI Hardware Track','Health & Emergency Services','FinTech','Environmental')) OR (p.state!='Failed' AND t.response->>'track' IS NULL)) THEN
  RAISE EXCEPTION 'Missing or unknown payment track; reconcile before migrating';
 END IF;
 IF EXISTS (SELECT t.response->>'track' FROM public.singularity_payments p JOIN public.singularity_teams t ON t.name=p.team WHERE p.state!='Failed' GROUP BY t.response->>'track' HAVING count(*)>20) THEN
  RAISE EXCEPTION 'Track exceeds 20 active payments; reconcile before migrating';
 END IF;
END $$;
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
COMMIT;
