-- New Year Vault: football betting (demo chop money, not real money).
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- Admin creates matches with odds, players bet home/draw/away,
-- admin settles the result and winners get paid automatically.

create table if not exists public.bet_matches (
  id bigint generated always as identity primary key,
  home text not null,
  away text not null,
  kickoff timestamptz,
  odds_home numeric not null check (odds_home > 1),
  odds_draw numeric not null check (odds_draw > 1),
  odds_away numeric not null check (odds_away > 1),
  result text check (result in ('home','draw','away')),
  created_at timestamptz not null default now()
);
alter table public.bet_matches enable row level security;

create table if not exists public.bets (
  id bigint generated always as identity primary key,
  match_id bigint not null references public.bet_matches(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  pick text not null check (pick in ('home','draw','away')),
  amount bigint not null check (amount > 0),
  odds numeric not null,
  payout bigint,
  created_at timestamptz not null default now(),
  unique (match_id, player_id)
);
alter table public.bets enable row level security;
-- No client policies: only the functions below touch these tables.

create or replace function public.create_match(
  p_home text, p_away text, p_kickoff timestamptz,
  p_odds_home numeric, p_odds_draw numeric, p_odds_away numeric)
returns bigint language plpgsql security definer set search_path = public as $$
declare mid bigint;
begin
  if not public._is_admin() then raise exception 'Na only admin fit create match.'; end if;
  select id into mid from public.bet_matches
   where lower(home) = lower(trim(p_home)) and lower(away) = lower(trim(p_away))
     and kickoff is not distinct from p_kickoff limit 1;
  if mid is not null then return mid; end if;
  insert into public.bet_matches (home, away, kickoff, odds_home, odds_draw, odds_away)
  values (trim(p_home), trim(p_away), p_kickoff, p_odds_home, p_odds_draw, p_odds_away)
  returning id into mid;
  return mid;
end; $$;

create or replace function public.list_matches()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select m.id, m.home, m.away, m.kickoff,
             m.odds_home, m.odds_draw, m.odds_away, m.result,
             (select count(*) from public.bets b where b.match_id = m.id) as bettors,
             (select coalesce(sum(amount),0) from public.bets b where b.match_id = m.id) as pool,
             (select jsonb_build_object('pick', b.pick, 'amount', b.amount,
                                        'odds', b.odds, 'payout', b.payout)
                from public.bets b
               where b.match_id = m.id and b.player_id = auth.uid()) as my_bet
        from public.bet_matches m
       order by (m.result is null) desc, m.kickoff nulls last, m.created_at desc
       limit 30
    ) t
  ), '[]'::jsonb);
end; $$;

create or replace function public.place_bet(p_match bigint, p_pick text, p_amount bigint)
returns void language plpgsql security definer set search_path = public as $$
declare m public.bet_matches%rowtype; bal bigint; odds numeric;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_pick not in ('home','draw','away') then raise exception 'Pick home, draw or away.'; end if;
  if p_amount is null or p_amount < 10000 or p_amount > 2000000 then
    raise exception 'Bet na ₦10,000 to ₦2,000,000.';
  end if;
  select * into m from public.bet_matches where id = p_match for update;
  if not found then raise exception 'Match not found.'; end if;
  if m.result is not null then raise exception 'Match don already settle.'; end if;
  if m.kickoff is not null and now() >= m.kickoff then raise exception 'Betting don close, match don start.'; end if;
  if exists (select 1 from public.bets where match_id = p_match and player_id = auth.uid()) then
    raise exception 'You don already bet this match.';
  end if;
  select balance into bal from public.profiles where id = auth.uid() for update;
  if bal < p_amount then raise exception 'Balance no reach.'; end if;
  odds := case p_pick when 'home' then m.odds_home when 'draw' then m.odds_draw else m.odds_away end;
  update public.profiles set balance = balance - p_amount where id = auth.uid();
  insert into public.bets (match_id, player_id, pick, amount, odds)
  values (p_match, auth.uid(), p_pick, p_amount, odds);
end; $$;

create or replace function public.settle_match(p_match bigint, p_result text)
returns void language plpgsql security definer set search_path = public as $$
declare m public.bet_matches%rowtype; b record; pay bigint;
begin
  if not public._is_admin() then raise exception 'Na only admin fit settle match.'; end if;
  if p_result not in ('home','draw','away') then raise exception 'Result na home, draw or away.'; end if;
  select * into m from public.bet_matches where id = p_match for update;
  if not found then raise exception 'Match not found.'; end if;
  if m.result is not null then raise exception 'Match don already settle.'; end if;
  update public.bet_matches set result = p_result where id = p_match;
  for b in select * from public.bets where match_id = p_match loop
    pay := case when b.pick = p_result then floor(b.amount * b.odds)::bigint else 0 end;
    update public.bets set payout = pay where id = b.id;
    if pay > 0 then
      update public.profiles set balance = balance + pay where id = b.player_id;
    end if;
  end loop;
end; $$;

revoke all on function public.create_match(text,text,timestamptz,numeric,numeric,numeric) from public, anon;
revoke all on function public.list_matches() from public, anon;
revoke all on function public.place_bet(bigint,text,bigint) from public, anon;
revoke all on function public.settle_match(bigint,text) from public, anon;
grant execute on function public.create_match(text,text,timestamptz,numeric,numeric,numeric) to authenticated;
grant execute on function public.list_matches() to authenticated;
grant execute on function public.place_bet(bigint,text,bigint) to authenticated;
grant execute on function public.settle_match(bigint,text) to authenticated;
