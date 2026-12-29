-- PvP wager for Tic Tac Toe / Trivia / 8 Ball / Penalty. Score vs score, winner 1.9x.
alter table public.pvp_challenges drop constraint if exists pvp_challenges_game_check;
alter table public.pvp_challenges add constraint pvp_challenges_game_check
  check (game in ('dice','coin','rps','tictactoe','trivia','8ball','penalty'));

create or replace function public.create_pvp_game(p_opponent text,p_game text,p_stake bigint,p_score int)
returns bigint language plpgsql security definer set search_path=public as $$
declare opp uuid; bal bigint; cid bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_game not in ('tictactoe','trivia','8ball','penalty') then raise exception 'Game no dey.'; end if;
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
end; $$;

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
      and c.game in ('tictactoe','trivia','8ball','penalty')
    order by (c.status='open') desc,c.created_at desc limit 20) t),'[]'::jsonb);
end; $$;

create or replace function public.respond_pvp_game(p_id bigint,p_accept boolean,p_score int)
returns jsonb language plpgsql security definer set search_path=public as $$
declare c public.pvp_challenges%rowtype; bal bigint; win uuid; s1 int;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into c from public.pvp_challenges where id=p_id for update;
  if not found or c.opponent<>auth.uid() then raise exception 'Challenge not found.'; end if;
  if c.status<>'open' then raise exception 'Challenge don close.'; end if;
  if not p_accept then
    update public.pvp_challenges set status='declined' where id=c.id;
    update public.profiles set balance=balance+c.stake where id=c.challenger;
    return jsonb_build_object('status','declined');
  end if;
  if p_score<0 or p_score>10 then raise exception 'Score no correct.'; end if;
  select balance into bal from public.profiles where id=auth.uid() for update;
  if bal<c.stake then raise exception 'Balance no reach to accept.'; end if;
  update public.profiles set balance=balance-c.stake where id=auth.uid();
  s1:=c.challenger_choice::int;
  win:=case when s1>p_score then c.challenger when p_score>s1 then c.opponent else null end;
  update public.pvp_challenges set status='done',opponent_choice=p_score::text,winner=win,
    detail='Score '||s1||' vs '||p_score where id=c.id;
  if win is null then
    update public.profiles set balance=balance+c.stake where id in (c.challenger,c.opponent);
  else
    update public.profiles set balance=balance+floor(c.stake*1.9)::bigint where id=win;
  end if;
  return jsonb_build_object('status','done','detail','Score '||s1||' vs '||p_score,
    'winner_side',case when win is null then 'tie' when win=auth.uid() then 'me' else 'them' end);
end; $$;

revoke all on function public.create_pvp_game(text,text,bigint,int) from public,anon;
revoke all on function public.list_pvp_games() from public,anon;
revoke all on function public.respond_pvp_game(bigint,boolean,int) from public,anon;
grant execute on function public.create_pvp_game(text,text,bigint,int) to authenticated;
grant execute on function public.list_pvp_games() to authenticated;
grant execute on function public.respond_pvp_game(bigint,boolean,int) to authenticated;
