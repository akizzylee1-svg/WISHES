-- New Year Vault: Sims mode (needs, actions, work, furniture).
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.

create table if not exists public.sim_state (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  hunger int not null default 80,
  energy int not null default 80,
  fun int not null default 80,
  hygiene int not null default 80,
  social int not null default 80,
  furniture jsonb not null default '[]'::jsonb,
  last_work timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.sim_state enable row level security;
-- No client policies: only the functions below touch this table.

create or replace function public._sim_decay(p uuid)
returns public.sim_state language plpgsql security definer set search_path = public as $$
declare s public.sim_state%rowtype; hrs numeric;
begin
  insert into public.sim_state (player_id) values (p) on conflict (player_id) do nothing;
  select * into s from public.sim_state where player_id = p for update;
  hrs := extract(epoch from (now() - s.updated_at)) / 3600.0;
  if hrs > 0.01 then
    update public.sim_state set
      hunger  = greatest(0, hunger  - floor(hrs * 6)::int),
      energy  = greatest(0, energy  - floor(hrs * 5)::int),
      fun     = greatest(0, fun     - floor(hrs * 5)::int),
      hygiene = greatest(0, hygiene - floor(hrs * 4)::int),
      social  = greatest(0, social  - floor(hrs * 4)::int),
      updated_at = now()
    where player_id = p returning * into s;
  end if;
  return s;
end; $$;

create or replace function public.sim_status()
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sim_state%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  s := public._sim_decay(auth.uid());
  return jsonb_build_object(
    'hunger', s.hunger, 'energy', s.energy, 'fun', s.fun,
    'hygiene', s.hygiene, 'social', s.social,
    'furniture', s.furniture,
    'mood', (s.hunger + s.energy + s.fun + s.hygiene + s.social) / 5,
    'work_ready', (s.last_work is null or s.last_work < now() - interval '4 hours'));
end; $$;

-- Actions: eat (cost 20k), sleep, party (cost 50k), bath, chat, work (earn, 4h cooldown)
create or replace function public.sim_action(p_action text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sim_state%rowtype; bal bigint; pay bigint := 0;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  s := public._sim_decay(auth.uid());
  select balance into bal from public.profiles where id = auth.uid() for update;

  if p_action = 'eat' then
    if bal < 20000 then raise exception 'You need ₦20,000 for food.'; end if;
    update public.profiles set balance = balance - 20000 where id = auth.uid();
    update public.sim_state set hunger = least(100, hunger + 45), hygiene = greatest(0, hygiene - 5) where player_id = auth.uid();
  elsif p_action = 'sleep' then
    update public.sim_state set energy = least(100, energy + 60), hunger = greatest(0, hunger - 10) where player_id = auth.uid();
  elsif p_action = 'party' then
    if bal < 50000 then raise exception 'Party ticket na ₦50,000.'; end if;
    update public.profiles set balance = balance - 50000 where id = auth.uid();
    update public.sim_state set fun = least(100, fun + 50), social = least(100, social + 30),
      energy = greatest(0, energy - 20), hygiene = greatest(0, hygiene - 15) where player_id = auth.uid();
  elsif p_action = 'bath' then
    update public.sim_state set hygiene = least(100, hygiene + 60) where player_id = auth.uid();
  elsif p_action = 'chat' then
    update public.sim_state set social = least(100, social + 40), fun = least(100, fun + 15) where player_id = auth.uid();
  elsif p_action = 'work' then
    if s.last_work is not null and s.last_work > now() - interval '4 hours' then
      raise exception 'Your Sim don work recently. Rest small (4 hours).';
    end if;
    if s.energy < 25 then raise exception 'Energy too low. Make your Sim sleep first.'; end if;
    pay := 150000 + floor(random() * 200000)::bigint;
    if (s.hunger + s.energy + s.fun + s.hygiene + s.social) / 5 >= 70 then
      pay := pay + 100000; -- happy Sim bonus
    end if;
    update public.profiles set balance = balance + pay where id = auth.uid();
    update public.sim_state set energy = greatest(0, energy - 35), hunger = greatest(0, hunger - 20),
      fun = greatest(0, fun - 15), last_work = now() where player_id = auth.uid();
  else
    raise exception 'Unknown action.';
  end if;

  return public.sim_status() || jsonb_build_object('pay', pay);
end; $$;

create or replace function public.sim_buy(p_item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sim_state%rowtype; price bigint; bal bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  price := case p_item
    when 'bed' then 300000 when 'tv' then 500000 when 'sofa' then 400000
    when 'fridge' then 350000 when 'plant' then 100000 when 'rug' then 150000
    when 'console' then 600000 when 'aquarium' then 800000 when 'piano' then 1200000
    when 'pool' then 2000000 else null end;
  if price is null then raise exception 'Item not found.'; end if;
  s := public._sim_decay(auth.uid());
  if s.furniture ? p_item then raise exception 'You don already get this one.'; end if;
  select balance into bal from public.profiles where id = auth.uid() for update;
  if bal < price then raise exception 'Balance no reach for this furniture.'; end if;
  update public.profiles set balance = balance - price where id = auth.uid();
  update public.sim_state set furniture = furniture || to_jsonb(p_item), fun = least(100, fun + 10)
   where player_id = auth.uid();
  return public.sim_status();
end; $$;

revoke all on function public._sim_decay(uuid) from public, anon, authenticated;
revoke all on function public.sim_status() from public, anon;
revoke all on function public.sim_action(text) from public, anon;
revoke all on function public.sim_buy(text) from public, anon;
grant execute on function public.sim_status() to authenticated;
grant execute on function public.sim_action(text) to authenticated;
grant execute on function public.sim_buy(text) to authenticated;
