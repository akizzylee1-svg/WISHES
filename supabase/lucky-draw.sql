-- New Year Vault: Lucky 2027 daily draw.
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- Pick a number 1-100, ticket ₦50,000. Draw settles automatically
-- after midnight (Lagos) on the next visit: winners split the pot
-- plus a ₦500,000 house seed. No winner = pot rolls to next day.

create table if not exists public.lucky_entries (
  id bigint generated always as identity primary key,
  day date not null,
  player_id uuid not null references public.profiles(id) on delete cascade,
  number int not null check (number between 1 and 100),
  amount bigint not null default 50000,
  created_at timestamptz not null default now(),
  unique (day, player_id)
);
alter table public.lucky_entries enable row level security;

create table if not exists public.lucky_draws (
  day date primary key,
  winning_number int not null,
  pot bigint not null,
  winners int not null default 0,
  settled_at timestamptz not null default now()
);
alter table public.lucky_draws enable row level security;
-- No client policies: only the functions below touch these tables.

create or replace function public._lucky_settle()
returns void language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Africa/Lagos')::date;
  d date; win int; pot bigint; nwin int; rollover bigint;
begin
  for d in
    select distinct day from public.lucky_entries
     where day < today
       and day not in (select day from public.lucky_draws)
     order by day
  loop
    win := 1 + floor(random() * 100)::int;
    select coalesce(sum(amount),0) into pot from public.lucky_entries where day = d;
    -- Add rollover from previous unsettled-pot days already settled with no winners.
    select coalesce(pot,0) into rollover from public.lucky_draws
     where winners = 0 and day < d
       and day > coalesce((select max(day) from public.lucky_draws where winners > 0 and day < d), '1900-01-01'::date)
     order by day desc limit 1;
    rollover := coalesce(rollover, 0);
    pot := pot + greatest(500000, rollover);
    select count(*) into nwin from public.lucky_entries where day = d and number = win;
    insert into public.lucky_draws (day, winning_number, pot, winners)
    values (d, win, pot, nwin)
    on conflict (day) do nothing;
    if nwin > 0 then
      update public.profiles p
         set balance = p.balance + floor(pot::numeric / nwin)::bigint
        from public.lucky_entries e
       where e.day = d and e.number = win and p.id = e.player_id;
    end if;
  end loop;
end; $$;

create or replace function public.enter_lucky(p_number int)
returns void language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Lagos')::date; bal bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_number is null or p_number < 1 or p_number > 100 then raise exception 'Pick number 1 to 100.'; end if;
  perform public._lucky_settle();
  if exists (select 1 from public.lucky_entries where day = today and player_id = auth.uid()) then
    raise exception 'You don already enter today draw.';
  end if;
  select balance into bal from public.profiles where id = auth.uid() for update;
  if bal < 50000 then raise exception 'Ticket na ₦50,000 — balance no reach.'; end if;
  update public.profiles set balance = balance - 50000 where id = auth.uid();
  insert into public.lucky_entries (day, player_id, number) values (today, auth.uid(), p_number);
end; $$;

create or replace function public.lucky_status()
returns jsonb language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Lagos')::date;
  entries int; pot bigint; mine int; last jsonb; rollover bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  perform public._lucky_settle();
  select count(*), coalesce(sum(amount),0) into entries, pot
    from public.lucky_entries where day = today;
  select number into mine from public.lucky_entries where day = today and player_id = auth.uid();
  select coalesce(pot,0) into rollover from public.lucky_draws
   where winners = 0
     and day > coalesce((select max(day) from public.lucky_draws where winners > 0), '1900-01-01'::date)
   order by day desc limit 1;
  rollover := coalesce(rollover, 0);
  select jsonb_build_object('day', day, 'winning_number', winning_number,
                            'pot', pot, 'winners', winners)
    into last from public.lucky_draws order by day desc limit 1;
  return jsonb_build_object(
    'entries', entries,
    'pot', pot + greatest(500000, rollover),
    'my_number', mine,
    'last', last
  );
end; $$;

revoke all on function public._lucky_settle() from public, anon, authenticated;
revoke all on function public.enter_lucky(int) from public, anon;
revoke all on function public.lucky_status() from public, anon;
grant execute on function public.enter_lucky(int) to authenticated;
grant execute on function public.lucky_status() to authenticated;
