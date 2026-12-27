-- Santa's Vault: invite links + referral bonus.
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- Inviter gets ₦500,000, new player gets ₦250,000, once per new player.
-- Only accounts created in the last 7 days can claim (stops old accounts
-- farming each other), and you cannot invite yourself.

create table if not exists public.referrals (
  referee_id uuid primary key references public.profiles(id) on delete cascade,
  inviter_id uuid not null references public.profiles(id) on delete cascade,
  inviter_bonus bigint not null default 500000,
  referee_bonus bigint not null default 250000,
  created_at timestamptz not null default now()
);
alter table public.referrals enable row level security;
-- No client policies: only the functions below touch this table.

create or replace function public.claim_referral(p_ref text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  inviter uuid;
  my_created timestamptz;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if p_ref is null or p_ref !~ '^[A-Za-z0-9_]{3,20}$' then return 0; end if;

  select id into inviter from public.profiles
  where lower(username) = lower(p_ref);
  if inviter is null or inviter = uid then return 0; end if;

  select created_at into my_created from public.profiles where id = uid;
  if my_created is null then return 0; end if;
  if my_created < now() - interval '7 days' then return 0; end if;

  insert into public.referrals (referee_id, inviter_id)
  values (uid, inviter)
  on conflict (referee_id) do nothing;
  if not found then return 0; end if;

  update public.profiles set balance = balance + 500000 where id = inviter;
  update public.profiles set balance = balance + 250000 where id = uid;
  return 250000;
end;
$$;

create or replace function public.referral_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  n int;
  earned bigint;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select count(*), coalesce(sum(inviter_bonus),0) into n, earned
  from public.referrals where inviter_id = uid;
  return jsonb_build_object('invited', n, 'earned', earned);
end;
$$;

revoke all on function public.claim_referral(text) from public, anon;
revoke all on function public.referral_stats() from public, anon;
grant execute on function public.claim_referral(text) to authenticated;
grant execute on function public.referral_stats() to authenticated;
