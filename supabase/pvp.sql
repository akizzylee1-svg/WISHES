-- New Year Vault: PvP wager vs friend (dice / coin / rock-paper-scissors).
-- Run once in Supabase SQL Editor (v2 project). Safe to re-run.
-- Challenger stake locked at challenge; opponent stake locked on accept.
-- Winner collects 1.9x stake (pot minus small house cut). Tie refunds both.

create table if not exists public.pvp_challenges (
  id bigint generated always as identity primary key,
  challenger uuid not null references public.profiles(id) on delete cascade,
  opponent uuid not null references public.profiles(id) on delete cascade,
  game text not null check (game in ('dice','coin','rps')),
  stake bigint not null check (stake > 0),
  challenger_choice text,
  opponent_choice text,
  status text not null default 'open' check (status in ('open','done','declined','cancelled')),
  winner uuid,
  detail text,
  created_at timestamptz not null default now()
);
alter table public.pvp_challenges enable row level security;

create or replace function public.create_pvp(p_opponent text, p_game text, p_stake bigint, p_choice text)
returns bigint language plpgsql security definer set search_path = public as $$
declare opp uuid; bal bigint; cid bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_game not in ('dice','coin','rps') then raise exception 'Game na dice, coin or rps.'; end if;
  if p_stake is null or p_stake < 10000 or p_stake > 2000000 then
    raise exception 'Stake na 10,000 to 2,000,000.'; end if;
  if p_game = 'coin' and p_choice not in ('heads','tails') then
    raise exception 'Pick heads or tails.'; end if;
  if p_game = 'rps' and p_choice not in ('rock','paper','scissors') then
    raise exception 'Pick rock, paper or scissors.'; end if;
  select id into opp from public.profiles where lower(username) = lower(trim(p_opponent));
  if opp is null then raise exception 'That player no dey vault.'; end if;
  if opp = auth.uid() then raise exception 'You no fit challenge yourself.'; end if;
  select balance into bal from public.profiles where id = auth.uid() for update;
  if bal < p_stake then raise exception 'Balance no reach.'; end if;
  update public.profiles set balance = balance - p_stake where id = auth.uid();
  insert into public.pvp_challenges (challenger, opponent, game, stake, challenger_choice)
  values (auth.uid(), opp, p_game, p_stake, case when p_game='dice' then null else p_choice end)
  returning id into cid;
  return cid;
end; $$;

create or replace function public.list_pvp()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return coalesce((select jsonb_agg(row_to_json(t)) from (
    select c.id, c.game, c.stake, c.status, c.detail, c.created_at,
      cp.username as challenger_name, op.username as opponent_name,
      (c.challenger = auth.uid()) as mine,
      case when c.status='done' then c.challenger_choice
           when c.challenger = auth.uid() then c.challenger_choice else null end as challenger_choice,
      c.opponent_choice,
      case when c.winner is null then null
           when c.winner = auth.uid() then 'me' else 'them' end as winner_side
      from public.pvp_challenges c
      join public.profiles cp on cp.id = c.challenger
      join public.profiles op on op.id = c.opponent
     where c.challenger = auth.uid() or c.opponent = auth.uid()
     order by (c.status='open') desc, c.created_at desc limit 20
  ) t), '[]'::jsonb);
end; $$;

create or replace function public.respond_pvp(p_id bigint, p_accept boolean, p_choice text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.pvp_challenges%rowtype; bal bigint; win uuid; det text;
        r1 int; r2 int; flip text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into c from public.pvp_challenges where id = p_id for update;
  if not found then raise exception 'Challenge not found.'; end if;
  if c.opponent <> auth.uid() then raise exception 'Na only the challenged player fit respond.'; end if;
  if c.status <> 'open' then raise exception 'Challenge don close.'; end if;
  if not p_accept then
    update public.pvp_challenges set status='declined' where id = c.id;
    update public.profiles set balance = balance + c.stake where id = c.challenger;
    return jsonb_build_object('status','declined');
  end if;
  if c.game = 'coin' and p_choice not in ('heads','tails') then
    raise exception 'Pick heads or tails.'; end if;
  if c.game = 'rps' and p_choice not in ('rock','paper','scissors') then
    raise exception 'Pick rock, paper or scissors.'; end if;
  select balance into bal from public.profiles where id = auth.uid() for update;
  if bal < c.stake then raise exception 'Balance no reach to accept.'; end if;
  update public.profiles set balance = balance - c.stake where id = auth.uid();
  if c.game = 'dice' then
    r1 := 1 + floor(random()*6)::int; r2 := 1 + floor(random()*6)::int;
    det := 'Dice ' || r1 || ' vs ' || r2;
    win := case when r1 > r2 then c.challenger when r2 > r1 then c.opponent else null end;
  elsif c.game = 'coin' then
    flip := case when random() < 0.5 then 'heads' else 'tails' end;
    det := 'Coin land ' || flip;
    win := case when c.challenger_choice = flip and p_choice <> flip then c.challenger
                when p_choice = flip and c.challenger_choice <> flip then c.opponent
                else null end;
  else
    det := c.challenger_choice || ' vs ' || p_choice;
    win := case
      when c.challenger_choice = p_choice then null
      when (c.challenger_choice='rock' and p_choice='scissors')
        or (c.challenger_choice='paper' and p_choice='rock')
        or (c.challenger_choice='scissors' and p_choice='paper') then c.challenger
      else c.opponent end;
  end if;
  update public.pvp_challenges
     set status='done', opponent_choice=p_choice, winner=win, detail=det
   where id = c.id;
  if win is null then
    update public.profiles set balance = balance + c.stake where id in (c.challenger, c.opponent);
  else
    update public.profiles set balance = balance + floor(c.stake * 1.9)::bigint where id = win;
  end if;
  return jsonb_build_object('status','done','detail',det,
    'winner_side', case when win is null then 'tie' when win = auth.uid() then 'me' else 'them' end,
    'payout', case when win is null then c.stake when win = auth.uid() then floor(c.stake*1.9)::bigint else 0 end);
end; $$;

create or replace function public.cancel_pvp(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare c public.pvp_challenges%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into c from public.pvp_challenges where id = p_id for update;
  if not found then raise exception 'Challenge not found.'; end if;
  if c.challenger <> auth.uid() then raise exception 'Na only challenger fit cancel.'; end if;
  if c.status <> 'open' then raise exception 'Challenge don close.'; end if;
  update public.pvp_challenges set status='cancelled' where id = c.id;
  update public.profiles set balance = balance + c.stake where id = c.challenger;
end; $$;

revoke all on function public.create_pvp(text,text,bigint,text) from public, anon;
revoke all on function public.list_pvp() from public, anon;
revoke all on function public.respond_pvp(bigint,boolean,text) from public, anon;
revoke all on function public.cancel_pvp(bigint) from public, anon;
grant execute on function public.create_pvp(text,text,bigint,text) to authenticated;
grant execute on function public.list_pvp() to authenticated;
grant execute on function public.respond_pvp(bigint,boolean,text) to authenticated;
grant execute on function public.cancel_pvp(bigint) to authenticated;
