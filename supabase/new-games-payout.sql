-- Allow new mini-game payouts + Whot PvP. Run once in Supabase SQL Editor.
create table if not exists public.game_win_claims(
  player_id uuid not null, game text not null, day date not null,
  wins int not null default 0, primary key(player_id,game,day));
alter table public.game_win_claims enable row level security;

create or replace function public.claim_game_win(p_game text)
returns bigint language plpgsql security definer set search_path=public as $$
declare d date := (now() at time zone 'Africa/Lagos')::date; c int; amt bigint := 100000;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_game not in ('tictactoe','trivia','8ball','penalty','ayo','whot',
    'luckyenvelope','fireworkstap','ludo','birthday')
    then raise exception 'Unknown game.'; end if;
  insert into public.game_win_claims(player_id,game,day,wins)
  values(auth.uid(),p_game,d,1)
  on conflict(player_id,game,day) do update set wins=game_win_claims.wins+1
  returning wins into c;
  if c>3 then raise exception 'You don collect today win for this game finish. Come back tomorrow.'; end if;
  update public.profiles set balance=balance+amt,total_received=total_received+amt
  where id=auth.uid();
  return amt;
end $$;
revoke all on function public.claim_game_win(text) from public,anon;
grant execute on function public.claim_game_win(text) to authenticated;

alter table public.pvp_challenges drop constraint if exists pvp_challenges_game_check;
alter table public.pvp_challenges add constraint pvp_challenges_game_check
  check (game in ('dice','coin','rps','tictactoe','trivia','8ball','penalty','whot'));

create or replace function public.create_pvp_game(p_opponent text,p_game text,p_stake bigint,p_score int)
returns bigint language plpgsql security definer set search_path=public as $$
declare opp uuid; bal bigint; cid bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_game not in ('tictactoe','trivia','8ball','penalty','whot') then raise exception 'Game no dey.'; end if;
  if p_stake<10000 or p_stake>10000000 then raise exception 'Stake na 10k to 10M.'; end if;
  if p_score<0 or p_score>10 then raise exception 'Score no correct.'; end if;
  select id into opp from public.profiles where lower(username)=lower(trim(p_opponent));
  if opp is null then raise exception 'That player no dey vault.'; end if;
  if opp=auth.uid() then raise exception 'You no fit challenge yourself.'; end if;
  select balance into bal from public.profiles where id=auth.uid() for update;
  if bal<p_stake then raise exception 'Balance no reach.'; end if;
  update public.profiles set balance=balance-p_stake where id=auth.uid();
  insert into public.pvp_challenges(challenger,opponent,game,stake,challenger_choice)
  values(auth.uid(),opp,p_game,p_stake,p_score::text) returning id into cid;
  return cid;
end $$;
grant execute on function public.create_pvp_game(text,text,bigint,int) to authenticated;

create or replace function public.list_pvp_games()
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return coalesce((select jsonb_agg(row_to_json(t)) from (
    select c.id,c.game,c.stake,c.status,c.detail,c.created_at,
      cp.username challenger_name,op.username opponent_name,(c.challenger=auth.uid()) mine,
      case when c.status='done' or c.challenger=auth.uid() then c.challenger_choice else null end challenger_choice,
      case when c.status='done' then c.opponent_choice else null end opponent_choice,
      case when c.winner is null then null when c.winner=auth.uid() then 'me' else 'them' end winner_side
    from public.pvp_challenges c
    join public.profiles cp on cp.id=c.challenger join public.profiles op on op.id=c.opponent
    where (c.challenger=auth.uid() or c.opponent=auth.uid())
      and c.game in ('tictactoe','trivia','8ball','penalty','whot')
    order by (c.status='open') desc,c.created_at desc limit 20) t),'[]'::jsonb);
end $$;
grant execute on function public.list_pvp_games() to authenticated;
