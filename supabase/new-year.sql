-- Santa's Vault: New Year money rain claim.
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.

create table if not exists public.new_year_claims (
  player_id uuid primary key references public.profiles (id) on delete cascade,
  amount bigint not null check (amount > 0),
  claimed_at timestamptz not null default now()
);

alter table public.new_year_claims enable row level security;
-- No client policies: only the function below (security definer) touches this table.

create or replace function public.claim_new_year()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prize bigint;
begin
  if uid is null then
    raise exception 'Sign in first.';
  end if;
  if now() < timestamptz '2027-01-01 00:00:00+01' then
    raise exception 'Money rain opens on Jan 1.';
  end if;
  if now() >= timestamptz '2027-01-08 00:00:00+01' then
    raise exception 'New Year money rain has closed.';
  end if;
  if exists (select 1 from public.new_year_claims where player_id = uid) then
    raise exception 'You already collected your money rain.';
  end if;

  -- Random prize: ₦250,000 to ₦1,000,000 in ₦50,000 steps.
  prize := 250000 + (floor(random() * 16)::bigint * 50000);

  insert into public.new_year_claims (player_id, amount) values (uid, prize);
  update public.profiles set balance = balance + prize where id = uid;
  if not found then
    raise exception 'Finish your profile first.';
  end if;

  return prize;
end;
$$;

revoke all on function public.claim_new_year() from public, anon;
grant execute on function public.claim_new_year() to authenticated;
