-- Santa's Vault: bonus wheel with labelled prizes.
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- Segment prizes (must match WHEEL_PRIZES in index.html):
--   50k, 100k, 25k, 200k, 75k, 500k, 150k, 1M
-- Streak multiplier: 1.0x + 0.1x per streak day, capped at 2.0x.
-- Cooldown: 10 minutes.

create or replace function public.spin_wheel()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prizes bigint[] := array[50000,100000,25000,200000,75000,500000,150000,1000000];
  base bigint;
  prize bigint;
  mult numeric;
  last_at timestamptz;
  streak_days int;
begin
  if uid is null then
    raise exception 'Sign in first.';
  end if;

  select last_spin, coalesce(streak, 0) into last_at, streak_days
  from public.profiles where id = uid;
  if not found then
    raise exception 'Finish your profile first.';
  end if;
  if last_at is not null and now() - last_at < interval '10 minutes' then
    raise exception 'The wheel is still recharging.';
  end if;

  base := prizes[1 + floor(random() * 8)::int];
  mult := least(2.0, 1 + coalesce(streak_days, 0) * 0.1);
  prize := round(base * mult);

  update public.profiles
  set balance = balance + prize, last_spin = now()
  where id = uid;

  return prize;
end;
$$;

revoke all on function public.spin_wheel() from public, anon;
grant execute on function public.spin_wheel() to authenticated;
