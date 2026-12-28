create or replace function public.play_virtual(p_kind text, p_pick text, p_amount bigint)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare bal bigint; win text; odds numeric; pay bigint; r numeric;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_amount is null or p_amount < 10000 or p_amount > 10000000 then raise exception 'Stake na 10,000 to 10,000,000.'; end if;
  select balance into bal from public.profiles where id = auth.uid() for update;
  if bal is null or bal < p_amount then raise exception 'Balance no reach.'; end if;
  if p_kind in ('dog','horse') then
    win := (1 + floor(random()*6))::int::text; odds := 5;
  elsif p_kind = 'color' then
    r := random();
    if r < 0.42 then win := 'red'; odds := 1.9;
    elsif r < 0.84 then win := 'green'; odds := 1.9;
    elsif r < 0.95 then win := 'blue'; odds := 3;
    else win := 'gold'; odds := 8; end if;
    odds := case p_pick when 'red' then 1.9 when 'green' then 1.9 when 'blue' then 3 when 'gold' then 8 else 0 end;
    if odds = 0 then raise exception 'Pick red, green, blue or gold.'; end if;
  else raise exception 'Unknown game.'; end if;
  pay := case when win = p_pick then floor(p_amount * odds)::bigint else 0 end;
  update public.profiles set balance = balance - p_amount + pay where id = auth.uid();
  return jsonb_build_object('winner', win, 'pick', p_pick, 'odds', odds, 'payout', pay, 'won', win = p_pick);
end;
$fn$;
revoke all on function public.play_virtual(text,text,bigint) from public, anon;
grant execute on function public.play_virtual(text,text,bigint) to authenticated;
