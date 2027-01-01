-- Bot pack server functions. Run once in Supabase SQL Editor.
-- New claim names for bot features
create or replace function public.claim_game_win(p_game text)
returns bigint language plpgsql security definer set search_path=public as $$
declare d date := (now() at time zone 'Africa/Lagos')::date; c int; amt bigint := 100000;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_game not in ('tictactoe','trivia','8ball','penalty','ayo','whot',
    'luckyenvelope','fireworkstap','ludo','birthday',
    'botdrop','botgift','botchallenge','luckyhour','fudrop')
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
grant execute on function public.claim_game_win(text) to authenticated;

-- Bot announcer: posts to Players Lounge as admin profile with robot prefix
create or replace function public.bot_post_lounge(p_secret text,p_body text)
returns boolean language plpgsql security definer set search_path=public as $$
declare admin_id uuid;
begin
  if not public._bot_ok(p_secret) then raise exception 'Bot secret wrong.'; end if;
  select id into admin_id from public.profiles where lower(username)='akizzy' limit 1;
  if admin_id is null then return false; end if;
  insert into public.lounge_messages(player_id,body,kind)
  values(admin_id,'🎆 New Yearizzy: '||left(p_body,500),'text');
  return true;
end $$;
revoke all on function public.bot_post_lounge(text,text) from public,anon,authenticated;
grant execute on function public.bot_post_lounge(text,text) to anon;

-- Bot gifting: welcome gift to players bot never gift before
create table if not exists public.bot_gifted(player_id uuid primary key,gifted_at timestamptz default now());
alter table public.bot_gifted enable row level security;
create or replace function public.bot_gift_new(p_secret text)
returns int language plpgsql security definer set search_path=public as $$
declare n int := 0; r record;
begin
  if not public._bot_ok(p_secret) then raise exception 'Bot secret wrong.'; end if;
  for r in select p.id,p.username from public.profiles p
           left join public.bot_gifted g on g.player_id=p.id
           where g.player_id is null and lower(p.username)<>'akizzy' limit 20 loop
    update public.profiles set balance=balance+500000,total_received=total_received+500000 where id=r.id;
    insert into public.bot_gifted(player_id) values(r.id) on conflict do nothing;
    n := n+1;
  end loop;
  return n;
end $$;
revoke all on function public.bot_gift_new(text) from public,anon,authenticated;
grant execute on function public.bot_gift_new(text) to anon;
