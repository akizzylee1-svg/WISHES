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
       limit 100
    ) t
  ), '[]'::jsonb);
end; $$;
revoke all on function public.list_matches() from public, anon;
grant execute on function public.list_matches() to authenticated;
