-- New Year Vault: accumulator bet slips (many games, one stake).
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.

create table if not exists public.bet_slips (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.profiles(id) on delete cascade,
  amount bigint not null check (amount > 0),
  total_odds numeric not null,
  payout bigint,
  created_at timestamptz not null default now()
);
alter table public.bet_slips enable row level security;

create table if not exists public.slip_legs (
  slip_id bigint not null references public.bet_slips(id) on delete cascade,
  match_id bigint not null references public.bet_matches(id) on delete cascade,
  pick text not null check (pick in ('home','draw','away')),
  odds numeric not null,
  primary key (slip_id, match_id)
);
alter table public.slip_legs enable row level security;
-- No client policies: only the functions below touch these tables.

-- p_legs: [{"match":1,"pick":"home"}, ...] 2-20 legs
create or replace function public.place_slip(p_amount bigint, p_legs jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare bal bigint; slip bigint; leg jsonb; m public.bet_matches%rowtype;
        total numeric := 1; n int := 0; o numeric;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_amount is null or p_amount < 10000 or p_amount > 2000000 then
    raise exception 'Stake na ₦10,000 to ₦2,000,000.';
  end if;
  if jsonb_typeof(p_legs) <> 'array' or jsonb_array_length(p_legs) < 2
     or jsonb_array_length(p_legs) > 20 then
    raise exception 'Slip need 2 to 20 games.';
  end if;
  select balance into bal from public.profiles where id = auth.uid() for update;
  if bal < p_amount then raise exception 'Balance no reach.'; end if;
  insert into public.bet_slips (player_id, amount, total_odds)
  values (auth.uid(), p_amount, 1) returning id into slip;
  for leg in select * from jsonb_array_elements(p_legs) loop
    select * into m from public.bet_matches where id = (leg->>'match')::bigint for update;
    if not found then raise exception 'Match not found.'; end if;
    if m.result is not null or (m.kickoff is not null and now() >= m.kickoff) then
      raise exception 'One match don already end.';
    end if;
    if (leg->>'pick') not in ('home','draw','away') then raise exception 'Bad pick.'; end if;
    o := case leg->>'pick' when 'home' then m.odds_home
              when 'draw' then m.odds_draw else m.odds_away end;
    insert into public.slip_legs (slip_id, match_id, pick, odds)
    values (slip, m.id, leg->>'pick', o);
    total := total * o; n := n + 1;
  end loop;
  update public.bet_slips set total_odds = round(total, 2) where id = slip;
  update public.profiles set balance = balance - p_amount where id = auth.uid();
  return slip;
end; $$;

create or replace function public.my_slips()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return coalesce((select jsonb_agg(row_to_json(t)) from (
    select s.id, s.amount, s.total_odds, s.payout, s.created_at,
      (select jsonb_agg(jsonb_build_object(
          'home', m.home, 'away', m.away, 'pick', l.pick,
          'odds', l.odds, 'result', m.result))
         from public.slip_legs l join public.bet_matches m on m.id = l.match_id
        where l.slip_id = s.id) as legs
      from public.bet_slips s
     where s.player_id = auth.uid()
     order by s.created_at desc limit 10
  ) t), '[]'::jsonb);
end; $$;

-- Bot calls this after settling matches: pay slips whose legs all finished.
create or replace function public.bot_settle_slips(p_secret text)
returns int language plpgsql security definer set search_path = public as $$
declare s record; won boolean; pay bigint; done int := 0;
begin
  if not public._bot_ok(p_secret) then raise exception 'Bot secret wrong.'; end if;
  for s in select * from public.bet_slips where payout is null loop
    if exists (select 1 from public.slip_legs l
                 join public.bet_matches m on m.id = l.match_id
                where l.slip_id = s.id and m.result is null) then
      continue;
    end if;
    won := not exists (select 1 from public.slip_legs l
                         join public.bet_matches m on m.id = l.match_id
                        where l.slip_id = s.id and m.result <> l.pick);
    pay := case when won then floor(s.amount * s.total_odds)::bigint else 0 end;
    update public.bet_slips set payout = pay where id = s.id;
    if pay > 0 then
      update public.profiles set balance = balance + pay where id = s.player_id;
    end if;
    done := done + 1;
  end loop;
  return done;
end; $$;

revoke all on function public.place_slip(bigint,jsonb) from public, anon;
revoke all on function public.my_slips() from public, anon;
revoke all on function public.bot_settle_slips(text) from public;
grant execute on function public.place_slip(bigint,jsonb) to authenticated;
grant execute on function public.my_slips() to authenticated;
grant execute on function public.bot_settle_slips(text) to anon, authenticated;
