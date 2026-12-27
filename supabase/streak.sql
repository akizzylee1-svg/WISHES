-- New Year Vault: January streak calendar.
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- Claim once per day in January 2027 (Lagos time). Reward grows with
-- your consecutive-day streak: ₦50,000 x streak, capped at ₦1,000,000.
-- Miss a day and the streak resets to 1.

create table if not exists public.streak_claims (
  player_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  streak int not null,
  amount bigint not null,
  created_at timestamptz not null default now(),
  primary key (player_id, day)
);
alter table public.streak_claims enable row level security;
-- No client policies: only the functions below touch this table.

create or replace function public._streak_len(p_player uuid, p_until date)
returns int language plpgsql security definer set search_path = public as $$
declare n int := 0; d date := p_until;
begin
  while exists (select 1 from public.streak_claims where player_id = p_player and day = d) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end; $$;

create or replace function public.claim_streak()
returns jsonb language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Lagos')::date;
  streak int; amount bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if today < date '2027-01-01' then raise exception 'Streak calendar opens Jan 1.'; end if;
  if today > date '2027-01-31' then raise exception 'January streak don close.'; end if;
  if exists (select 1 from public.streak_claims where player_id = auth.uid() and day = today) then
    raise exception 'You don already claim today. Come back tomorrow.';
  end if;
  streak := public._streak_len(auth.uid(), today - 1) + 1;
  amount := least(50000::bigint * streak, 1000000::bigint);
  insert into public.streak_claims (player_id, day, streak, amount)
  values (auth.uid(), today, streak, amount);
  update public.profiles set balance = balance + amount where id = auth.uid();
  return jsonb_build_object('streak', streak, 'amount', amount);
end; $$;

create or replace function public.streak_status()
returns jsonb language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Lagos')::date;
  days jsonb; cur int; claimed_today boolean;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select coalesce(jsonb_agg(extract(day from day)::int order by day), '[]'::jsonb)
    into days from public.streak_claims
   where player_id = auth.uid()
     and day >= date '2027-01-01' and day <= date '2027-01-31';
  claimed_today := exists (select 1 from public.streak_claims
                            where player_id = auth.uid() and day = today);
  cur := case when claimed_today then public._streak_len(auth.uid(), today)
              else public._streak_len(auth.uid(), today - 1) end;
  return jsonb_build_object(
    'days', days,
    'streak', cur,
    'claimed_today', claimed_today,
    'today_reward', least(50000::bigint * (cur + case when claimed_today then 0 else 1 end), 1000000::bigint),
    'today', extract(day from today)::int,
    'in_january', today >= date '2027-01-01' and today <= date '2027-01-31'
  );
end; $$;

revoke all on function public._streak_len(uuid, date) from public, anon, authenticated;
revoke all on function public.claim_streak() from public, anon;
revoke all on function public.streak_status() from public, anon;
grant execute on function public.claim_streak() to authenticated;
grant execute on function public.streak_status() to authenticated;
