-- Show pack payout names. Run once in Supabase SQL Editor.
-- Adds livequiz/treasure/memorymatch/snake/wordwahala/fortune/ajo/
-- admirer/dollarguess/winnerday; keeps every earlier game.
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
    'ajo','admirer','dollarguess','winnerday')
    then raise exception 'Unknown game.'; end if;
  if p_game='jackpot' then amt:=2000000; cap:=1; end if;
  if p_game='predictor' then amt:=500000; cap:=1; end if;
  if p_game='winnerday' then amt:=500000; cap:=1; end if;
  if p_game in ('rainhour','livequiz','dollarguess') then amt:=250000; cap:=1; end if;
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
