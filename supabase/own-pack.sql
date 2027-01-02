-- Own pack: buy houses/cars outright (ownership, not investment).
-- Run once in Supabase SQL Editor. Needs invest-pack.sql first.
create or replace function public.own_buy(p_asset text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare price numeric; bal bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_asset not in ('lekki','ikoyi','abuja','village',
                     'corolla','gwagon','range','keke')
    then raise exception 'Unknown property.'; end if;
  price := public.invest_price(p_asset);
  select balance into bal from public.profiles where id=auth.uid() for update;
  if bal is null or bal<price then raise exception 'Balance no reach.'; end if;
  update public.profiles set balance=balance-price::bigint where id=auth.uid();
  insert into public.investments(player_id,asset,qty,avg_price)
  values(auth.uid(),p_asset,1,price)
  on conflict(player_id,asset) do update set qty=investments.qty+1;
  return jsonb_build_object('asset',p_asset,'price',price,'balance',bal-price::bigint);
end $$;

create or replace function public.own_sell(p_asset text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare price numeric; held numeric; proceeds bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  price := public.invest_price(p_asset);
  select qty into held from public.investments
   where player_id=auth.uid() and asset=p_asset for update;
  if held is null or held<1 then raise exception 'You no own this property.'; end if;
  proceeds := floor(price*0.9)::bigint;
  update public.investments set qty=qty-1
   where player_id=auth.uid() and asset=p_asset;
  delete from public.investments
   where player_id=auth.uid() and asset=p_asset and qty<=0.00000001;
  update public.profiles
     set balance=balance+proceeds,total_received=total_received+proceeds
   where id=auth.uid();
  return jsonb_build_object('asset',p_asset,'proceeds',proceeds);
end $$;

grant execute on function public.own_buy(text) to authenticated;
grant execute on function public.own_sell(text) to authenticated;

-- Daily rent claim name (keeps every earlier game)
create or replace function public.claim_game_win(p_game text)
returns bigint language plpgsql security definer set search_path=public as $$
declare d date := (now() at time zone 'Africa/Lagos')::date; c int;
  amt bigint := 100000; cap int := 3;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_game not in ('tictactoe','trivia','8ball','penalty','ayo','whot',
    'luckyenvelope','fireworkstap','ludo','birthday',
    'botdrop','botgift','botchallenge','luckyhour','fudrop',
    'slots','jackpot','scratch','guesssong','flexwall','squad',
    'rainhour','predictor',
    'livequiz','treasure','memorymatch','snake','wordwahala','fortune',
    'ajo','admirer','dollarguess','winnerday','rent')
    then raise exception 'Unknown game.'; end if;
  if p_game='jackpot' then amt:=2000000; cap:=1; end if;
  if p_game in ('predictor','winnerday') then amt:=500000; cap:=1; end if;
  if p_game in ('rainhour','livequiz','dollarguess','rent')
    then amt:=250000; cap:=1; end if;
  if p_game in ('scratch','flexwall','squad','treasure','fortune','ajo','admirer')
    then cap:=1; end if;
  insert into public.game_win_claims(player_id,game,day,wins)
  values(auth.uid(),p_game,d,1)
  on conflict(player_id,game,day) do update set wins=game_win_claims.wins+1
  returning wins into c;
  if c>cap then raise exception 'You don collect today win for this game finish. Come back tomorrow.'; end if;
  update public.profiles set balance=balance+amt,total_received=total_received+amt
  where id=auth.uid();
  return amt;
end $$;
grant execute on function public.claim_game_win(text) to authenticated;
