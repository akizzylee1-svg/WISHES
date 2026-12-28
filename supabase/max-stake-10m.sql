create or replace function public.place_bet(p_match bigint, p_pick text, p_amount bigint)
returns void language plpgsql security definer set search_path = public as $$
declare m public.bet_matches%rowtype; bal bigint; odds numeric;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_pick not in ('home','draw','away') then raise exception 'Pick home, draw or away.'; end if;
  if p_amount is null or p_amount < 10000 or p_amount > 10000000 then
    raise exception 'Bet na ₦10,000 to ₦10,000,000.';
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

create or replace function public.place_slip(p_amount bigint, p_legs jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare bal bigint; slip bigint; leg jsonb; m public.bet_matches%rowtype;
        total numeric := 1; n int := 0; o numeric;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_amount is null or p_amount < 10000 or p_amount > 10000000 then
    raise exception 'Stake na ₦10,000 to ₦10,000,000.';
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
