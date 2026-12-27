-- New Year Vault: partial cash out for single bets + accumulator slips.
-- Run once in Supabase SQL Editor (v2 project). Safe to re-run.
-- Value = potential payout x chance remaining legs win x 0.90 (house margin).
-- Cash out any fraction: that part pays now, remaining stake stays running.

alter table public.bets add column if not exists cashed_out bigint not null default 0;
alter table public.bet_slips add column if not exists cashed_out bigint not null default 0;

create or replace function public.cashout_bet(p_match bigint, p_fraction numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare b public.bets%rowtype; m public.bet_matches%rowtype; val bigint; pay bigint; rem bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_fraction is null or p_fraction <= 0 or p_fraction > 1 then
    raise exception 'Cash out fraction na 1% to 100%.'; end if;
  select * into m from public.bet_matches where id = p_match for update;
  if not found then raise exception 'Match not found.'; end if;
  if m.result is not null then raise exception 'Match don settle, cash out don close.'; end if;
  select * into b from public.bets
   where match_id = p_match and player_id = auth.uid() for update;
  if not found then raise exception 'You no get bet for this match.'; end if;
  if b.amount <= 0 then raise exception 'Nothing remain to cash out.'; end if;
  val := floor(b.amount * 0.90)::bigint;
  pay := floor(val * p_fraction)::bigint;
  rem := b.amount - floor(b.amount * p_fraction)::bigint;
  if p_fraction >= 1 then rem := 0; end if;
  update public.bets set amount = rem, cashed_out = cashed_out + pay,
         payout = case when rem = 0 then 0 else payout end
   where id = b.id;
  update public.profiles set balance = balance + pay where id = auth.uid();
  return jsonb_build_object('paid', pay, 'remaining_amount', rem, 'value', val);
end; $$;

create or replace function public.cashout_slip(p_slip bigint, p_fraction numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.bet_slips%rowtype; prob numeric := 1; val bigint; pay bigint; rem bigint; l record;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_fraction is null or p_fraction <= 0 or p_fraction > 1 then
    raise exception 'Cash out fraction na 1% to 100%.'; end if;
  select * into s from public.bet_slips
   where id = p_slip and player_id = auth.uid() for update;
  if not found then raise exception 'Slip not found.'; end if;
  if s.payout is not null then raise exception 'Slip don settle, cash out don close.'; end if;
  if s.amount <= 0 then raise exception 'Nothing remain to cash out.'; end if;
  for l in select l.pick, l.odds, m.result from public.slip_legs l
             join public.bet_matches m on m.id = l.match_id
            where l.slip_id = s.id loop
    if l.result is not null and l.result <> l.pick then
      raise exception 'One leg don cut, cash out no dey.'; end if;
    if l.result is null then prob := prob / l.odds; end if;
  end loop;
  val := floor(s.amount * s.total_odds * prob * 0.90)::bigint;
  pay := floor(val * p_fraction)::bigint;
  rem := s.amount - floor(s.amount * p_fraction)::bigint;
  if p_fraction >= 1 then rem := 0; end if;
  update public.bet_slips set amount = rem, cashed_out = cashed_out + pay,
         payout = case when rem = 0 then 0 else payout end
   where id = s.id;
  update public.profiles set balance = balance + pay where id = auth.uid();
  return jsonb_build_object('paid', pay, 'remaining_amount', rem, 'value', val);
end; $$;

revoke all on function public.cashout_bet(bigint,numeric) from public, anon;
revoke all on function public.cashout_slip(bigint,numeric) from public, anon;
grant execute on function public.cashout_bet(bigint,numeric) to authenticated;
grant execute on function public.cashout_slip(bigint,numeric) to authenticated;

-- Show cashed-out totals in slip/match lists
create or replace function public.my_slips()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return coalesce((select jsonb_agg(row_to_json(t)) from (
    select s.id, s.amount, s.total_odds, s.payout, s.cashed_out, s.created_at,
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
grant execute on function public.my_slips() to authenticated;
