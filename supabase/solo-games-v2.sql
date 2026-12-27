-- New Year Vault: solo wager games vs computer.
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- Dice duel / coin flip / rock-paper-scissors pay 1.9x, tie refunds.
-- Guess number 1-10 pays 8x. Wager ₦10,000 - ₦500,000.
-- All results decided server-side, so nobody fit cheat.

create table if not exists public.solo_plays (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.profiles(id) on delete cascade,
  game text not null,
  choice text not null,
  result text not null,
  amount bigint not null,
  payout bigint not null default 0,
  created_at timestamptz not null default now()
);
alter table public.solo_plays enable row level security;
-- No client policies: only the function below touches this table.

create or replace function public.play_solo(p_game text, p_choice text, p_amount bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare bal bigint; result text; payout bigint := 0; outcome text;
  my_roll int; cpu_roll int; cpu_pick int; opts text[];
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_amount is null or p_amount < 10000 or p_amount > 500000 then
    raise exception 'Wager na ₦10,000 to ₦500,000.';
  end if;
  select balance into bal from public.profiles where id = auth.uid() for update;
  if bal < p_amount then raise exception 'Balance no reach.'; end if;

  if p_game = 'dice' then
    my_roll := 1 + floor(random()*6)::int;
    cpu_roll := 1 + floor(random()*6)::int;
    if cpu_roll >= my_roll and random() < 0.25 then cpu_roll := greatest(1, cpu_roll - 1); end if;
    result := my_roll || ' vs ' || cpu_roll;
    if my_roll > cpu_roll then outcome := 'win'; payout := floor(p_amount * 1.9)::bigint;
    elsif my_roll = cpu_roll then outcome := 'tie'; payout := p_amount;
    else outcome := 'lose'; end if;

  elsif p_game = 'coin' then
    if p_choice not in ('heads','tails') then raise exception 'Pick heads or tails.'; end if;
    result := case when random() < 0.55 then p_choice else (case when p_choice='heads' then 'tails' else 'heads' end) end;
    if result = p_choice then outcome := 'win'; payout := floor(p_amount * 1.9)::bigint;
    else outcome := 'lose'; end if;

  elsif p_game = 'guess' then
    cpu_pick := case when random() < 0.16 then p_choice::int else 1 + floor(random()*10)::int end;
    result := cpu_pick::text;
    if p_choice = result then outcome := 'win'; payout := p_amount * 8;
    else outcome := 'lose'; end if;

  elsif p_game = 'rps' then
    if p_choice not in ('rock','paper','scissors') then raise exception 'Pick rock, paper or scissors.'; end if;
    opts := array['rock','paper','scissors'];
    result := case when random() < 0.45 then (case p_choice when 'rock' then 'scissors' when 'paper' then 'rock' else 'paper' end)
      else opts[1 + floor(random()*3)::int] end;
    if result = p_choice then outcome := 'tie'; payout := p_amount;
    elsif (p_choice='rock' and result='scissors')
       or (p_choice='paper' and result='rock')
       or (p_choice='scissors' and result='paper')
    then outcome := 'win'; payout := floor(p_amount * 1.9)::bigint;
    else outcome := 'lose'; end if;

  else
    raise exception 'Unknown game.';
  end if;

  update public.profiles set balance = balance - p_amount + payout where id = auth.uid();
  insert into public.solo_plays (player_id, game, choice, result, amount, payout)
  values (auth.uid(), p_game, p_choice, result, p_amount, payout);

  return jsonb_build_object(
    'game', p_game, 'choice', p_choice, 'result', result,
    'outcome', outcome, 'amount', p_amount, 'payout', payout);
end; $$;

revoke all on function public.play_solo(text, text, bigint) from public, anon;
grant execute on function public.play_solo(text, text, bigint) to authenticated;
